# Chess Studio — Play & Interactive Coach

A zero-dependency, production-ready web chess application and interactive coach built with vanilla HTML5, modern CSS3, and ES Modules. Designed for instant loading, offline capability, and seamless deployment under both standalone Vercel URLs and subpath routing (`https://sridharvanka.me/chess`).

## Features

- **Complete FIDE Chess Rules (`js/engine.js`)**
  - Legal move generation with full pin handling (including the en passant horizontal-pin edge case)
  - Castling (kingside & queenside, attack validation, automatic rook-capture right revocation)
  - En passant, pawn promotion (`Q / R / B / N`), check, checkmate, stalemate
  - Draw detection: 50-move rule, threefold repetition, and insufficient material
  - Full SAN generation with disambiguation, FEN load/export, PGN export, and Undo/Redo stack
- **Adaptive Chess AI (`js/ai.js`)**
  - Negamax with Alpha-Beta pruning, Quiescence search on captures/promotions, Zobrist transposition table, MVV-LVA & killer move ordering, and iterative deepening with a responsive time budget
  - Tapered midgame/endgame evaluation with PeSTO-style piece-square tables, pawn structure, bishop pair, and open-file rook scoring
  - Curated opening book covering major classical & hypermodern openings (Ruy Lopez, Italian, Sicilian, French, Caro-Kann, Queen's Gambit, London System, King's Indian, Scandinavian, English, and more)
  - Three presets: **Casual** (~1000), **Club** (~1500), and **Tactical** (~1950)
- **Interactive Coach (`js/coach.js`)**
  - Real-time opening identification with ECO code and strategic plan
  - Post-move evaluation classifying moves as `Brilliant`, `Best`, `Book`, `Good`, `Inaccuracy`, `Mistake`, or `Blunder`
  - Concrete human-readable explanations (hanging pieces, missed captures/forks, castling & king safety, opening development, endgame king activity)
  - Visual SVG board arrows for best-move review and tiered hints (**Tier 1**: Concept → **Tier 2**: Piece highlight → **Tier 3**: Full move & arrow)
  - Live session accuracy percentage and move quality breakdown
- **Polished Studio UI (`index.html`, `styles.css`, `js/pieces.js`, `js/main.js`)**
  - Crisp custom SVG Staunton chess pieces (zero Unicode glyphs or external images)
  - Click-to-move and smooth pointer drag-and-drop (desktop + touch)
  - Live vertical evaluation bar, captured pieces & material diff, synthesized Web Audio sounds, 3 board themes (Classic Walnut, Slate Emerald, Tournament Blue), keyboard shortcuts (`H` hint, `F` flip, `Cmd/Ctrl+Z` undo), and PGN/FEN tools

## Local Development

Run the included Python 3 dev server (mirrors Vercel's `/chess` subpath rewrites):

```bash
python3 scripts/dev_server.py 8080
```

Then open either:
- `http://127.0.0.1:8080/chess`
- `http://127.0.0.1:8080/`

## Architecture

```text
├── index.html          # Semantic app shell & modals
├── styles.css          # Dark editorial styling & 3 board themes
├── vercel.json         # cleanUrls, /chess rewrites & security headers
├── scripts/
│   └── dev_server.py   # Local static server mirroring /chess rewrites
└── js/
    ├── engine.js       # Pure ES module — FIDE chess engine (zero DOM)
    ├── ai.js           # Pure ES module — AI search, PST eval, opening book (zero DOM)
    ├── coach.js        # Pure ES module — move analysis, explanations, hints, stats (zero DOM)
    ├── pieces.js       # Custom SVG Staunton piece templates
    └── main.js         # Interactive board controller, SVG arrows, drag-and-drop, audio
```
