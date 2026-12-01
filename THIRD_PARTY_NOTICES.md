# Third-party sources and notices

The Remorse Chess website software is licensed under GPL-3.0-or-later. This notice records the terms that apply to upstream material and separate site assets.

| Material | Source and terms | Use in Remorse Chess |
| --- | --- | --- |
| Board annotations | [Lichess Chessground 10.5.0, GPL-3.0-or-later](https://github.com/lichess-org/chessground/tree/b4f605018e1043640c917e82a74b214cb58e4a05) | The arrow shaft, marker geometry, circle sizing, and brush colors in `src/board-annotations.js` are adapted from [the SVG renderer](https://github.com/lichess-org/chessground/blob/b4f605018e1043640c917e82a74b214cb58e4a05/src/svg.ts) and [brush defaults](https://github.com/lichess-org/chessground/blob/b4f605018e1043640c917e82a74b214cb58e4a05/src/state.ts). The adapter maps the geometry to the Remorse Chess board and uses its existing input controls. |
| Opening names, ECO codes, and move lines | [Lichess chess-openings, CC0-1.0](https://github.com/lichess-org/chess-openings) | Reference data for the opening explorer. The opening pages link to the source revision. Remorse-specific lessons and descriptions are part of this repository. |
| Engraved chess pieces | [Sam Trenholme’s Chess Tepoztlan, described by the author as public domain](https://github.com/samboy/ChessGraphics#tepoztlan) | SVG chess pieces in `public/after-hours/`, used with the site’s colors. The artwork notice is kept alongside the files. |
| Country flags | [Panayiotis Lipiridis’s flag-icons, MIT](https://github.com/lipis/flag-icons) | The site uses a flag atlas and includes the [original MIT notice](public/flag-icons-license.txt). |
| Fonts | [Chakra Petch](https://github.com/google/fonts/tree/main/ofl/chakrapetch) and [IBM Plex Mono](https://github.com/google/fonts/tree/main/ofl/ibmplexmono), SIL Open Font License 1.1 | The browser requests the fonts from Google Fonts. |
| JavaScript packages | [Locked package versions, integrity hashes, and registry URLs](package-lock.json) | The production build publishes [dependency notices](https://remorsechess.com/source/dependencies.txt). Packages retain their own license terms. |
| Variant design | [Bardelo Bardalini](https://www.tiktok.com/@bardelo_bardalini) | The [history page](https://remorsechess.com/history/) credits the creator. The software license does not grant rights to videos or other creator-owned material. |

The site’s [Art Disclaimer](https://remorsechess.com/) identifies its use of AI-generated art. The horse branding, scientist portraits, other raster artwork and site marks have incomplete file-level provenance in the repository. The software license does not make a separate reuse grant for those assets.

Cloudflare and Resend are hosted services. Advertising and analytics scripts served by Google or an ad network are governed by their providers’ terms. The repository licenses the Remorse Chess integration code and identifies the services separately.
