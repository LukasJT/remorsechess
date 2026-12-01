# Remorse Chess website change log

Git records the complete file-by-file history. This log records released behavior and source or license changes. Add an entry for each release and record any added or modified upstream material in [Third-party sources and notices](THIRD_PARTY_NOTICES.md).

## 2026-12-01

- Expanded each leaderboard to a top 100 with a 1350 Elo minimum. Labeled bots fill only the places that qualifying players leave open.
- Added a number axis and grid lines to the admin signup chart, and combined all players into one admin list and total.
- Known static files now skip the Worker, so they no longer use up the daily Worker request limit.
- Rules v7 uses the new developer rulebook for new games. Capture Reactions now return on later captures. Berserkers earn an optional extra move with their second capture. Absolution and Shame take one full turn, and Bishops must stay still. Shame also works diagonally. En Passant triggers no reaction. Kings can be captured on a second move. Saved games keep their original rules.
- Added a small switch under Live and Daily for two optional modes where Bishops can capture. Capturing a Bishop causes Devastation in the middle mode and is an ordinary capture in the right one. Players are matched only within the same mode.
- Replaced the homepage and rules text. Replaced the homepage guide and tutorial with Learn With a Bot, a practice game with lessons and move-by-move pointers.

## 2026-11-30

- Released the website software under GPL-3.0-or-later. Added the license, provenance notices, and a `/source/` page that links to the corresponding source for the published build.
- Adapted the board’s arrows, circle marks, and colors from Lichess Chessground 10.5.0 at commit `b4f605018e1043640c917e82a74b214cb58e4a05`. The adapter retains the existing mouse, touch, and keyboard controls.
- Removed the unverified historical Chess.com rating transcription. The site continues to show its own rating data and links to Lichess’s published distributions.
- [Rules v6](https://github.com/LukasJT/remorsechess/commit/47a74fdff180e8b66fa22874ea4c633f6d5ea8f8) delays bishop absolution until the opponent completes a full turn. Updated the rulebook and tutorial.
- [Match clocks](https://github.com/LukasJT/remorsechess/commit/ff17d88b441b9c92552e1fb1b06189adb57ffd8d) now stay visible in a sticky bar while players scroll.
- Added the homepage [Art Disclaimer](https://github.com/LukasJT/remorsechess/commit/8078d04eedbdd0342c6ce8bbf389e0c070a62eee) and [reduced its button size](https://github.com/LukasJT/remorsechess/commit/2d6621998724774e53cc6c9989435c36b770aa6b).

For earlier changes, see the [website branch’s commit history](https://github.com/LukasJT/remorsechess/commits/codex/after-hours/).
