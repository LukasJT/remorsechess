# Remorse Chess

A chess variant where capturing can change how a piece plays. Bishops absolve and shame, kings rally friendly pieces, and Berserkers can earn a bonus move.

## Open source

Copyright © Remorse Chess contributors. The website software is available under the [GNU General Public License, version 3 or later](LICENSE). See the [third-party source and artwork notices](THIRD_PARTY_NOTICES.md), the [change log](CHANGELOG.md), and the [source for the deployed version](https://remorsechess.com/source/).

When building outside a clean checkout for deployment, set `REMORSE_SOURCE_COMMIT` to the published Git revision before `npm run build`. For each release, update the change log and document the source and license of any new or modified third-party material.

## Run locally

Use Node.js 24.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:8787. Use two independent browser profiles for online play. Tabs in the same browser profile share a seat cookie. No external database or third-party account is needed for local play or casual development games.

```sh
npm run check
npm test
npm run build
node tests/smoke.mjs
```

Run the smoke test against an already running Worker. Set `REMORSE_TEST_URL` to test a different environment. The smoke test creates and finishes casual rooms.

## Rules and implementation

- [Current online rules](public/rules/index.html) · [Classic rules reference](docs/rules.md)
- The pure rules engine lives in `src/rules.ts`. Use an injected die function to reproduce a capture.
- `src/match.ts` applies commands and clock deadlines. Online rooms use Cloudflare Durable Objects with persisted snapshots, repeatable die events, and WebSocket update signals.
- The server writes event history before it announces a new version. A client can recover by fetching that version after reconnecting.
- `src/rating.ts` implements Glicko-2 independently from the published algorithm. It starts each pool at 1500, uses one game per rating period, and inflates deviation for inactivity. This implementation has no color adjustment. [Algorithm specification](https://www.glicko.net/glicko/glicko2.pdf) · [Lichess rating reference](https://lichess.org/page/rating-systems)
- The playable client, pixel sprites, generated audio, and settings are in `src/client.ts`. Color and layout live in `src/style.css`.
- Account sessions, matchmaking, ratings, and game indexes are stored in the lobby's SQLite Durable Object. Individual game state lives in separate room objects. Deploy load testing is required before advertising a capacity target.
- Matchmaking prioritizes human opponents. Quick Play can fall back to a browser opponent after eight seconds. Ranked can fall back to a server-run opponent after 20 seconds. Ranked fallback clocks start when the player opens the match.
- Ranked bot games with a starting clock of at least 60 seconds can move a new player's rating by up to 36 points. In each pool, that cap drops by two points per rated game until it reaches 12. At most three ranked bot games count per UTC day across all pools. The bot uses a fixed 1500 reference and bot results do not lower rating deviation or count toward leaderboard eligibility. Human-vs-human games use the normal Glicko-2 update, where early games have more impact and smaller changes follow as rating deviation falls.
- Daily games are unrated human matches at 1, 2, 3, 5, 7, 10, or 14 days per turn. Sign in to keep ongoing games and a pending random search in your Daily list. Invitation links and unmatched requests last 14 days. Bonus moves share the current turn’s deadline.
- The lobby counts connected visitors through hibernating WebSockets. Multiple tabs using the same session count once. Queue bots have no presence connection.

## Cloudflare deployment

Build and validate the Cloudflare bundle before publishing.

```sh
npm ci
npm run build
npx wrangler deploy --dry-run
```

To stage, use a separate Worker name, such as `npx wrangler deploy --name remorse-chess-staging`. This starts a separate storage namespace. Enable a staging hostname in the Cloudflare account as needed.

For production, verify you are in the Cloudflare account that owns `remorsechess.com`. After checking existing DNS records for conflicts, run:

```sh
npm run deploy
```

Alternatively deploy the Worker and attach both hostnames under **Workers & Pages → remorse-chess → Settings → Domains & Routes → Custom Domain**. Custom Domains can serve an otherwise empty zone. The Worker redirects www to the apex. The deploy script attaches both hostnames as Custom Domains.

Check `/api/health` over HTTPS. Confirm WebSocket updates and reconnect behavior across two browsers. Inspect the Worker logs for exceptions, close codes, and finalization failures. Keep the prior Worker version available for rollback. Roll back application code through Cloudflare Deployments and keep stored event formats forward compatible. Export critical data before shipping migrations. Reference: [Cloudflare custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

### Ranked accounts

Passkey registration and sign-in are available on the production apex and localhost. Users register a unique public handle and sign in with a device or password manager. A synced passkey is needed to carry the account to a new device. GitHub sign-in remains an optional legacy configuration, with its existing Worker secrets and callback. Email sign-in activates when the Worker holds a domain-scoped Resend sending key in the secret `RESEND_API_KEY`. Resend must verify `auth.remorsechess.com`, the sender domain. Existing players can add email sign-in from their profile without changing accounts. Email links can be opened on another device and ask for confirmation before signing in. Supabase is not used.

`node tests/ranked.mjs` verifies passkey registration and sign-in with ephemeral keys, a rated pairing, and exactly one rating update per player. It defaults to local development.

Set the Worker's `ADMIN_EMAIL` secret to the administrator's email address. The account with that verified email can open **Profile → Users** to browse registered usernames, sign-up methods, and available registration dates. The directory is read-only. Accounts created before registration dates were recorded display an unavailable date.

### Bots

Rookie, Tactician, and Grandmaster run on the player's device in a browser worker. The bot searches under the same rules as a human, including all die outcomes, bishop rescues, mandatory bonus moves when legal, and captures that force a reply. No paid inference API or remote training service is used.

The version 7 bots use a separately trained evaluator for each Bishop mode. Each model used 4,096 seeded self-play games with a game-disjoint validation split. The trainer supports resumable checkpoints and writes candidate weights separately for benchmarking.

| Bishop mode | Training seed | Finished self-play games | Tactical benchmark against version 4 weights |
| --- | ---: | ---: | --- |
| Standard | 78104513 | 3,577 | 16 wins, 17 losses, 7 draws, 8 unfinished |
| Devastate | 78104519 | 3,783 | 22 wins, 18 losses, 8 draws |
| Ordinary | 78104531 | 3,726 | 20 wins, 19 losses, 2 draws, 7 unfinished |

```sh
mkdir -p test-results
node scripts/train-bot.mjs 4096 --bishops standard --seed 78104513 --checkpoint test-results/v7-standard --output test-results/v7-standard.mjs
node scripts/bench-bot.mjs champion 48 tactical mixed --bishops standard --seed 80643119 --plies 180 --candidate test-results/v7-standard.mjs
```

Use `--bishops devastate` or `--bishops ordinary` with the corresponding training seed and a separate checkpoint. The paired-color benchmark estimates relative performance under matched openings and dice seeds. Its uncertainty spans an even score for all three modes.

#### Second version 7 training pass

The second pass used another 4,096 games per mode and a search teacher on selected turns. Training seeds were 98580341 (Standard), 98580349 (Devastate), and 98580361 (Ordinary). The refinement reduced held-out error in each mode. We retained the Standard evaluator after its challenger scored below 50% and selected the Devastate and Ordinary challengers after their small leads.

| Bishop mode | Finished self-play games | Candidate wins | Losses | Draws | Unfinished | Expected-score estimate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard | 3,534 | 17 | 20 | 7 | 4 | 46.9% |
| Devastate | 3,690 | 20 | 19 | 7 | 2 | 51.0% |
| Ordinary | 3,732 | 23 | 20 | 5 | 0 | 53.1% |

The playing-strength test used paired colors at Tactician depth. These samples are too small to establish a clear increase in strength.

```sh
node scripts/train-bot.mjs 4096 --bishops standard --seed 98580341 --incumbent --refine --output test-results/standard-refit.mjs
node scripts/bench-bot.mjs incumbent 48 tactical mixed --bishops standard --seed 97100921 --plies 180 --candidate test-results/standard-refit.mjs
```

#### Practice rating calibration

The custom engine accepts every integer target from 100 through 2400. The Elite policy at the upper end searches up to six turns. Practice labels are target Elo. The comparison panel reports a theoretical Elo expected score and the target's percentile range in the selected active Remorse Chess rating pool.

The 150 target was originally scoring much too high against 100. After lowering its search frequency, we checked the adjustment on 768 fresh games per mode with the release weights. A nominal 50-point Elo gap predicts an expected score of 57.1%.

| Bishop mode | 150 wins | 100 wins | Draws | Unfinished at 240 actions | 150 expected-score estimate |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standard | 279 | 148 | 21 | 320 | 58.5% |
| Devastate | 243 | 140 | 58 | 327 | 56.7% |
| Ordinary | 264 | 140 | 40 | 324 | 58.1% |

The estimates award half a point for draws and unfinished games. The samples are bot-vs-bot checks. They do not establish human Elo or human win probabilities.

```sh
node scripts/bench-bot.mjs 100 768 150 mixed --practice --bishops standard --seed 44123421 --plies 240
```

The other seeds for this check are 53184009 (Devastate) and 53184023 (Ordinary).

The 200 and 300 targets also use mode-specific search frequencies. The following scores are against 100 in 384 fresh games per cell. A 100-point Elo gap predicts 64.0%, and a 200-point gap predicts 76.0%.

| Bishop mode | 200 expected-score estimate | 300 expected-score estimate |
| --- | ---: | ---: |
| Standard | 66.0% | 77.9% |
| Devastate | 65.4% | 75.7% |
| Ordinary | 64.2% | 72.3% |

The seeds are 38163821, 38163829, and 38163831 for 200. Add 50 to each seed for 300. All six runs used mixed openings and a 240-action limit.

For a longer benchmark, add `--checkpoint test-results/benchmark-name`. Each checkpoint file contains a completed color pair. Reuse the directory with the same engine sources, seed and match settings to resume. You can increase the game count or change the number of workers without repeating pairs.

The search shares one legal-move preview across all outcomes of a die roll. A comparison on 36 opening and midgame positions produced identical moves while using roughly 9–15% less CPU across the three Bishop modes.

A 32-game trial in each mode compared the previous Tactician search with a larger search budget. The challenger went 14–12 in Standard, 11–11 in Devastate, and 14–15 in Ordinary, with draws and unfinished games making up the rest. The larger Standard budget is active. In a separate 18-position timing check, it used about the same CPU as the previous engine. The 32-game samples leave considerable uncertainty about strength.

Benchmark output reports the known-game score, the bounds imposed by unfinished games, and a conservative interval across seed pairs. A half-point estimate for unfinished games is available for comparison with the earlier runs.

#### Queen and rook endgames

Tactician and stronger policies use a solved lookup for eligible version 7 king-and-queen and king-and-rook endings. The lookup finds the quickest forced mate, draws when a defensive move can hold, and otherwise delays mate. It has 81,920 symmetry-reduced slots per piece. The generator uses the game's legal moves and checks every solved position against its successors.

The first conversion improvement used an evaluation bonus for driving the defending king toward the edge and bringing the attacking king closer. In each mode, both versions of Tactician attacked the same 128 seeded three-piece positions against the same Rookie defender. A win had to occur within 70 actions.

| Bishop mode | Previous wins | Updated wins |
| --- | ---: | ---: |
| Standard | 6/128 | 123/128 |
| Devastate | 7/128 | 125/128 |
| Ordinary | 20/128 | 127/128 |

The benchmark uses `scripts/bench-endgame.mjs`. With a reference checkout of commit `f5e6b96` in `../remorse-tier-reference`, run:

```sh
node scripts/bench-endgame.mjs ../../remorse-tier-reference/src/bot.ts standard 773221 128
```

Use seed 773229 for Devastate and 773231 for Ordinary. To reproduce these historical results, run from commit `b1df70b`.

The solved lookup was compared with the previous engine in 2,304 games. Per mode, each engine attacked the same 192 starts against Rookie and another 192 starts against a defender using the solved lookup.

| Bishop mode | Mates against Rookie | Mates against best defense | Mean actions to mate against best defense |
| --- | ---: | ---: | ---: |
| Standard | 188 → 192 | 187 → 192 | 29.31 → 14.84 |
| Devastate | 184 → 192 | 186 → 192 | 27.97 → 14.31 |
| Ordinary | 192 → 192 | 190 → 192 | 26.87 → 13.82 |

The benchmark checks that the new engine mates in the solved minimum against the strongest defense. The average includes completed mates. The previous engine's other games reached the 70-action limit. Regenerate the lookup with `node scripts/build-major-endgame.mjs`. To reproduce the comparison with commit `34200be` checked out in `../remorse-major-reference`:

```sh
node scripts/bench-endgame.mjs ../../remorse-major-reference/src/bot.ts standard 558192 192 major
node scripts/bench-endgame.mjs ../../remorse-major-reference/src/bot.ts standard 570563 192 major-optimal
```

Add 997 to the seeds for Devastate and 1,994 for Ordinary.

#### King and pawn endgames

Tactician and stronger policies use a precomputed lookup for eligible king-and-pawn positions under version 7. It finds a route to a safe queen or rook promotion against the defender’s best replies, or a move that preserves a draw. The lookup has 196,608 mirrored position slots. The generator uses the game’s legal moves and verifies each solved position against its successors.

Each Bishop mode was tested on 128 positions with a forced promotion and 128 drawable positions with the defender to move. Each position was played with both versions of the bot. Games had a 70-action limit.

| Bishop mode | Checkmates from winning positions | Checkmates allowed in drawable positions |
| --- | ---: | ---: |
| Standard | 121 → 125 | 46 → 0 |
| Devastate | 119 → 125 | 46 → 0 |
| Ordinary | 121 → 123 | 34 → 0 |

The updated bot promoted the pawn in all 384 winning starts. As defender it drew 373 games, with 11 still in progress at the action limit. These samples test the three-piece endgame.

Regenerate the data with `node scripts/build-pawn-endgame.mjs`. To reproduce the attack benchmark with commit `b1df70b` checked out in `../remorse-pawn-reference`:

```sh
node scripts/bench-endgame.mjs ../../remorse-pawn-reference/src/bot.ts standard 786601 128 pawn
node scripts/bench-endgame.mjs ../../remorse-pawn-reference/src/bot.ts standard 883641 128 pawn-defense
```

The corresponding seeds are 786609 and 883649 for Devastate, and 786613 and 883653 for Ordinary.

### Banner placement

Adsterra banners are on by default and can be turned off per device under **Settings → Sponsor banners**. Desktop lobbies and matches show a 728×90 footer banner. Mobile browsers show one dismissible 320×50 footer banner in the lobby, bot selection, tournaments and completed games. Dismissal lasts for the tab session. Wide match screens also show a 160×300 banner on the left and a 160×600 banner on the right. The banners load in sandboxed iframes outside the board and move log. The tutorial has no banners.

The Adsterra code runs on a separate, ad-only Workers origin with no game bindings. Use `npm run deploy:banners` when the banner codes or their wrapper change. The live site is the only origin allowed to embed the wrappers.

## Launch status

Casual rooms, quick matchmaking, local play, tutorial, bots, Daily correspondence, and replay are covered by the playable implementation. The Cloudflare production site uses the same rules and smoke-tested ranked flow. Tournaments are a separate milestone.

### Rating and study data

Bullet, Blitz and Rapid have separate ten-game placements. The new, private placement prior is 600 with broad uncertainty. Existing pool records remain on their earned rating and carry forward their recorded results. Where older records lack dated individual ratings, the profile shows the carried-forward total and records individual rating points from the first new settlement. Daily remains unrated.

Practice thresholds remain selectable while human calibration is pending. The rating distribution displays Remorse Chess data and links to Lichess’s own distributions. Rated fallback uses the existing 1500/RD90 anchor with opponent-adjusted result updates and an established-player cap of 12 points. The existing Study and puzzle collections retain the classic rules used to author them. The Lichess CC0 reference revision is linked on each opening page.

Initial untimed self-play checks used paired colors and die seeds from the initial position. Rookie scored 4–8 against Tactician over 12 games. Grandmaster scored 14–8 against Tactician with two further games still unfinished at the action limit. Neither sample supplies human percentiles or proves performance at a particular clock. To reproduce, run `node --experimental-strip-types scripts/bench-bot.mjs tactical 12 rookie initial` and `node --experimental-strip-types scripts/bench-bot.mjs tactical 24 expert initial`.
