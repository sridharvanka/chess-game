// ============================================================================
// FIDE World Chess Championship 2026 — Sindarov vs. Gukesh
// Official game moves, Stockfish evaluations, broadcast clocks, and analysis.
// Zero external dependencies. Auto-verified against official FIDE/Lichess PGNs.
// ============================================================================

export const WCC_MATCH = {
  "title": "FIDE World Chess Championship 2026",
  "subtitle": "Javokhir Sindarov vs. Gukesh Dommaraju",
  "venue": "Fondation Martin Bodmer · Cologny, Geneva, Switzerland",
  "dates": "November 24 – December 10, 2026",
  "format": "Best of 14 classical games (first to 7.5 points)",
  "timeControl": "120 min / 40 moves + 30 min rest + 30s/move from move 41",
  "champion": "Javokhir Sindarov",
  "finalScore": {
    "sindarov": 7.5,
    "gukesh": 5.5
  },
  "players": {
    "sindarov": {
      "name": "Javokhir Sindarov",
      "short": "Sindarov",
      "country": "Uzbekistan",
      "code": "UZB",
      "title": "GM",
      "elo": 2782,
      "rank": "World #4",
      "role": "Challenger · 2026 Candidates Winner",
      "outcome": "19th Undisputed World Chess Champion",
      "wins": 3,
      "draws": 9,
      "losses": 1,
      "score": 7.5
    },
    "gukesh": {
      "name": "Gukesh Dommaraju",
      "short": "Gukesh",
      "country": "India",
      "code": "IND",
      "title": "GM",
      "elo": 2710,
      "rank": "18th World Champion",
      "role": "Defending Champion",
      "outcome": "Runner-Up (5.5 / 13)",
      "wins": 1,
      "draws": 9,
      "losses": 3,
      "score": 5.5
    }
  },
  "phases": [
    {
      "id": "opening-sparring",
      "range": "Games 1–4",
      "score": "2.0 – 2.0",
      "title": "Opening Sparring",
      "summary": "Four spotless, machine-accurate draws across the Berlin, London, and Petrov. Neither player committed a single engine inaccuracy as both probed each other's preparation."
    },
    {
      "id": "double-blow",
      "range": "Games 5–6",
      "score": "4.0 – 2.0",
      "title": "The Geneva Double-Blow",
      "summary": "Sindarov seized control in 48 hours: converting Gukesh's 31...Qd2?? rook-endgame blunder in Game 5, then detonating the immortal 13...Rxf3! exchange sacrifice in Game 6 to win in 25 moves with Black."
    },
    {
      "id": "grinding-defense",
      "range": "Games 7–10",
      "score": "6.0 – 4.0",
      "title": "Resilience & Escapes",
      "summary": "Sindarov guarded his two-point cushion with ice-cold defense — surviving Gukesh's Modern fireworks (Game 9) and bold 17.Ng5! exchange sacrifice (Game 10) while bleeding the match clock down."
    },
    {
      "id": "late-drama",
      "range": "Games 11–13",
      "score": "7.5 – 5.5",
      "title": "Comeback, Birthday Shock & Coronation",
      "summary": "Gukesh roared back with a 68-move Game 11 win, only for Sindarov to answer on his 21st birthday with the stunning 33...Qe2+! queen sacrifice in Game 12 before holding a five-hour Game 13 draw for the crown."
    }
  ]
};

export const WCC_GAMES = [
  {
    "round": 1,
    "date": "2026-11-24",
    "dateLabel": "Nov 24, 2026",
    "white": "Javokhir Sindarov",
    "black": "Gukesh Dommaraju",
    "whiteShort": "Sindarov",
    "blackShort": "Gukesh",
    "whiteElo": 2782,
    "blackElo": 2710,
    "result": "1/2-1/2",
    "resultDisplay": "½–½",
    "winner": "draw",
    "scoreAfter": {
      "sindarov": 0.5,
      "gukesh": 0.5
    },
    "eco": "C67",
    "opening": "Ruy Lopez: Berlin Defense, l'Hermet Variation, Berlin Wall Defense",
    "shortOpening": "Ruy Lopez · Berlin Wall",
    "movesCount": 38,
    "pliesCount": 76,
    "phase": "opening-sparring",
    "badge": "Berlin Wall",
    "headline": "Gukesh survives a 36-minute think and a claim drama in the Berlin",
    "summary": "Sindarov opened the match by testing Gukesh's trademark Berlin Wall endgame. After burning 36 minutes on 17...Bb4, Gukesh navigated a tight clock to reach a move-38 repetition.",
    "analysis": {
      "opening": "Sindarov steered straight into the classical Berlin Endgame (8.Qxd8+ Kxd8 9.Rd1+ Ke8), signaling early confidence in outplaying the defending champion in a queenless structure.",
      "turningPoint": "Gukesh sank 36 minutes into 17...Bb4 to blunt White's queenside bind, then sacrificed a tempo to liquidate with 23...Nxe5 and 26...gxf5. Once White captured 32.Bxh6+, the perpetual rook checks on g5 and h5 forced a clean draw.",
      "psychology": "A quirky arbiter moment spiced up the finish: Sindarov claimed a threefold repetition one move early before 37.Rg5+, awarding Gukesh an extra two minutes on the clock (jumping from 4:44 to 6:38) before the actual repetition occurred on move 38."
    },
    "keyMoments": [
      {
        "ply": 34,
        "label": "17...Bb4",
        "tag": "Deep Think",
        "note": "Gukesh spends 36 minutes (1:04:54 → 0:28:40) to stabilize the queenside and challenge White's rook coordination."
      },
      {
        "ply": 46,
        "label": "23...Nxe5",
        "tag": "Liquidation",
        "note": "Black grabs the e5-pawn at the right moment, triggering tactical simplifications that dissolve White's slight edge."
      },
      {
        "ply": 63,
        "label": "32.Bxh6+",
        "tag": "Perpetual",
        "note": "White forces the Black king into the h7/g8 shuttle; neither side can deviate safely."
      },
      {
        "ply": 73,
        "label": "37.Rg5+",
        "tag": "Clock Drama",
        "note": "Following Sindarov's premature repetition claim, Gukesh received a 2-minute arbiter bonus before the draw was confirmed on move 38."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-1/xLgOJ6cb/j7pdr7s2",
    "moves": [
      [
        "e4",
        "0.18",
        "1:59:50"
      ],
      [
        "e5",
        "0.22",
        "1:59:52"
      ],
      [
        "Nf3",
        "0.18",
        "1:59:37"
      ],
      [
        "Nc6",
        "0.22",
        "1:59:45"
      ],
      [
        "Bb5",
        "0.15",
        "1:59:20"
      ],
      [
        "Nf6",
        "0.17",
        "1:59:36"
      ],
      [
        "O-O",
        "0.11",
        "1:58:09"
      ],
      [
        "Nxe4",
        "0.14",
        "1:59:29"
      ],
      [
        "d4",
        "0.14",
        "1:57:56"
      ],
      [
        "Nd6",
        "0.16",
        "1:59:20"
      ],
      [
        "Bxc6",
        "0.07",
        "1:57:44"
      ],
      [
        "dxc6",
        "0.17",
        "1:59:12"
      ],
      [
        "dxe5",
        "0.05",
        "1:57:38"
      ],
      [
        "Nf5",
        "0.17",
        "1:59:07"
      ],
      [
        "Qxd8+",
        "0.09",
        "1:57:29"
      ],
      [
        "Kxd8",
        "0.17",
        "1:59:02"
      ],
      [
        "Rd1+",
        "0.07",
        "1:57:22"
      ],
      [
        "Ke8",
        "0.15",
        "1:57:37"
      ],
      [
        "Nc3",
        "0.15",
        "1:57:14"
      ],
      [
        "Ne7",
        "0.19",
        "1:54:15"
      ],
      [
        "h3",
        "0.11",
        "1:56:59"
      ],
      [
        "Ng6",
        "0.12",
        "1:47:17"
      ],
      [
        "Be3",
        "0.04",
        "1:56:37"
      ],
      [
        "Be7",
        "0.1",
        "1:34:45"
      ],
      [
        "Ne4",
        "0.15",
        "1:54:43"
      ],
      [
        "Bd7",
        "0.06",
        "1:19:13"
      ],
      [
        "c4",
        "-0.04",
        "1:31:51"
      ],
      [
        "a5",
        "0.06",
        "1:16:37"
      ],
      [
        "Rd2",
        "0.12",
        "1:23:12"
      ],
      [
        "a4",
        "0.34",
        "1:07:23"
      ],
      [
        "Rad1",
        "0.29",
        "1:19:14"
      ],
      [
        "Be6",
        "0.3",
        "1:04:54"
      ],
      [
        "b3",
        "0.39",
        "1:18:08"
      ],
      [
        "Bb4",
        "0.36",
        "0:28:40"
      ],
      [
        "Re2",
        "0.23",
        "1:15:48"
      ],
      [
        "h6",
        "0.36",
        "0:23:30"
      ],
      [
        "Ng3",
        "0.26",
        "0:57:11"
      ],
      [
        "c5",
        "0.28",
        "0:16:29"
      ],
      [
        "Nh5",
        "0.29",
        "0:55:56"
      ],
      [
        "Rg8",
        "0.3",
        "0:16:18"
      ],
      [
        "g4",
        "0.0",
        "0:47:20"
      ],
      [
        "Ke7",
        "0.12",
        "0:15:51"
      ],
      [
        "Ne1",
        "0.0",
        "0:27:41"
      ],
      [
        "axb3",
        "0.09",
        "0:15:46"
      ],
      [
        "axb3",
        "0.07",
        "0:27:22"
      ],
      [
        "Nxe5",
        "0.1",
        "0:11:06"
      ],
      [
        "f4",
        "-0.02",
        "0:27:10"
      ],
      [
        "g6",
        "-0.02",
        "0:10:22"
      ],
      [
        "Ng3",
        "0.0",
        "0:27:00"
      ],
      [
        "Nc6",
        "0.0",
        "0:09:26"
      ],
      [
        "f5",
        "0.0",
        "0:25:48"
      ],
      [
        "gxf5",
        "0.0",
        "0:09:20"
      ],
      [
        "Nxf5+",
        "0.0",
        "0:25:31"
      ],
      [
        "Kf6",
        "0.0",
        "0:08:39"
      ],
      [
        "Rf2",
        "0.0",
        "0:20:12"
      ],
      [
        "Rgd8",
        "0.0",
        "0:08:16"
      ],
      [
        "Nd3",
        "0.0",
        "0:19:17"
      ],
      [
        "Bxf5",
        "0.0",
        "0:07:13"
      ],
      [
        "Rxf5+",
        "0.0",
        "0:19:02"
      ],
      [
        "Kg7",
        "0.0",
        "0:07:09"
      ],
      [
        "Rh5",
        "0.0",
        "0:18:53"
      ],
      [
        "Bc3",
        "0.0",
        "0:05:42"
      ],
      [
        "Bxh6+",
        "0.0",
        "0:17:20"
      ],
      [
        "Kg8",
        "0.0",
        "0:05:30"
      ],
      [
        "Rg5+",
        "0.0",
        "0:16:54"
      ],
      [
        "Kh7",
        "0.0",
        "0:05:24"
      ],
      [
        "Rh5",
        "0.0",
        "0:16:51"
      ],
      [
        "Kg8",
        "0.0",
        "0:04:49"
      ],
      [
        "Rg5+",
        "0.0",
        "0:16:22"
      ],
      [
        "Kh7",
        "0.0",
        "0:04:44"
      ],
      [
        "Rh5",
        "0.0",
        "0:16:16"
      ],
      [
        "Kg8",
        "0.0",
        "0:04:40"
      ],
      [
        "Rg5+",
        "0.0",
        "0:16:03"
      ],
      [
        "Kh7",
        "0.0",
        "0:06:38"
      ],
      [
        "Rh5",
        "0.0",
        "0:15:51"
      ],
      [
        "Kg8",
        "0.0",
        "0:06:32"
      ]
    ]
  },
  {
    "round": 2,
    "date": "2026-11-25",
    "dateLabel": "Nov 25, 2026",
    "white": "Gukesh Dommaraju",
    "black": "Javokhir Sindarov",
    "whiteShort": "Gukesh",
    "blackShort": "Sindarov",
    "whiteElo": 2710,
    "blackElo": 2782,
    "result": "1/2-1/2",
    "resultDisplay": "½–½",
    "winner": "draw",
    "scoreAfter": {
      "sindarov": 1.0,
      "gukesh": 1.0
    },
    "eco": "D02",
    "opening": "Queen's Pawn Game: London System",
    "shortOpening": "London System",
    "movesCount": 20,
    "pliesCount": 40,
    "phase": "opening-sparring",
    "badge": "20-Move Draw",
    "headline": "Sindarov neutralizes Gukesh's London System in 20 effortless moves",
    "summary": "With his first White game, Gukesh chose the restrained London System. Sindarov answered with clinical preparation and still had 1 hour 21 minutes left when they repeated moves on move 20.",
    "analysis": {
      "opening": "Gukesh surprised many by avoiding sharp 1.e4 lines in favor of 1.d4 d5 2.Nf3 Nf6 3.Bf4, aiming for a low-risk middlegame squeeze with 7.Ne5 and 10.a4.",
      "turningPoint": "Sindarov calmly pulled his queen back with 11...Qd8 and rerouted 13...Be8 and 14...Nd7, meeting White's kingside setup with 15...f5. Seeing no constructive break, Gukesh repeated with 17.Be5 Nd7 18.Bg3 Nf6.",
      "psychology": "The clock told the story of Game 2: Sindarov finished with 1:21:26 remaining to Gukesh's 0:42:13 — the shortest game of the entire match and a clear warning that the challenger's Black repertoire was airtight."
    },
    "keyMoments": [
      {
        "ply": 13,
        "label": "7.Ne5",
        "tag": "Opening",
        "note": "Gukesh stakes out the e5 outpost early in his first White game of the match."
      },
      {
        "ply": 30,
        "label": "15...f5",
        "tag": "Neutralizer",
        "note": "Sindarov clamps down on the e4-square with over 1h 26m on the clock, leaving White with no easy pawn break."
      },
      {
        "ply": 33,
        "label": "17.Be5",
        "tag": "Repetition",
        "note": "White initiates the Be5–Bg3 shuttle; Black happily mirrors with Nd7–Nf6 to split the point in 20 moves."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-2/L3j03TZq/p6HX9bPF",
    "moves": [
      [
        "d4",
        "0.15",
        "1:59:53"
      ],
      [
        "d5",
        "0.27",
        "1:59:34"
      ],
      [
        "Nf3",
        "0.08",
        "1:59:44"
      ],
      [
        "Nf6",
        "0.11",
        "1:59:15"
      ],
      [
        "Bf4",
        "0.04",
        "1:59:37"
      ],
      [
        "c5",
        "0.08",
        "1:58:24"
      ],
      [
        "e3",
        "0.02",
        "1:59:29"
      ],
      [
        "e6",
        "0.14",
        "1:57:49"
      ],
      [
        "Nbd2",
        "0.14",
        "1:58:38"
      ],
      [
        "Nc6",
        "0.1",
        "1:56:20"
      ],
      [
        "c3",
        "0.14",
        "1:58:22"
      ],
      [
        "Be7",
        "0.15",
        "1:56:06"
      ],
      [
        "Ne5",
        "0.16",
        "1:58:11"
      ],
      [
        "Qb6",
        "0.11",
        "1:54:18"
      ],
      [
        "Rb1",
        "0.16",
        "1:52:01"
      ],
      [
        "Nxe5",
        "0.16",
        "1:53:21"
      ],
      [
        "Bxe5",
        "0.1",
        "1:48:42"
      ],
      [
        "Bd7",
        "0.13",
        "1:52:41"
      ],
      [
        "a4",
        "0.17",
        "1:47:29"
      ],
      [
        "O-O",
        "0.1",
        "1:52:10"
      ],
      [
        "Bd3",
        "0.03",
        "1:43:15"
      ],
      [
        "Qd8",
        "0.15",
        "1:49:29"
      ],
      [
        "O-O",
        "0.17",
        "1:29:18"
      ],
      [
        "Rc8",
        "0.14",
        "1:38:46"
      ],
      [
        "Ra1",
        "0.12",
        "1:22:39"
      ],
      [
        "Be8",
        "0.28",
        "1:34:15"
      ],
      [
        "Qe2",
        "0.12",
        "1:20:18"
      ],
      [
        "Nd7",
        "0.16",
        "1:26:23"
      ],
      [
        "Bg3",
        "0.19",
        "1:19:13"
      ],
      [
        "f5",
        "0.18",
        "1:26:08"
      ],
      [
        "f3",
        "0.08",
        "0:49:44"
      ],
      [
        "Nf6",
        "0.16",
        "1:23:38"
      ],
      [
        "Be5",
        "0.03",
        "0:46:03"
      ],
      [
        "Nd7",
        "0.12",
        "1:22:09"
      ],
      [
        "Bg3",
        "0.03",
        "0:45:03"
      ],
      [
        "Nf6",
        "0.12",
        "1:21:53"
      ],
      [
        "Be5",
        "0.0",
        "0:42:32"
      ],
      [
        "Nd7",
        "0.0",
        "1:21:37"
      ],
      [
        "Bg3",
        "0.0",
        "0:42:13"
      ],
      [
        "Nf6",
        "0.16",
        "1:21:26"
      ]
    ]
  },
  {
    "round": 3,
    "date": "2026-11-26",
    "dateLabel": "Nov 26, 2026",
    "white": "Javokhir Sindarov",
    "black": "Gukesh Dommaraju",
    "whiteShort": "Sindarov",
    "blackShort": "Gukesh",
    "whiteElo": 2782,
    "blackElo": 2710,
    "result": "1/2-1/2",
    "resultDisplay": "½–½",
    "winner": "draw",
    "scoreAfter": {
      "sindarov": 1.5,
      "gukesh": 1.5
    },
    "eco": "C67",
    "opening": "Ruy Lopez: Berlin Defense, Cordel Variation",
    "shortOpening": "Ruy Lopez · Berlin Cordel",
    "movesCount": 60,
    "pliesCount": 120,
    "phase": "opening-sparring",
    "badge": "8-Second Escape",
    "headline": "Sindarov survives down to 8 seconds in a 60-move Berlin marathon",
    "summary": "Returning to the Berlin, Gukesh switched to the 5...Be7 Cordel (Rio de Janeiro) line and pushed for 60 moves. Sindarov dropped to 8 seconds before move 40 yet never let the evaluation slip.",
    "analysis": {
      "opening": "After 5.d4 Be7 6.Qe2 Nd6 7.Bxc6 bxc6 8.dxe5 Nf5, Gukesh invited an asymmetrical structure with 9...g6 and 11...d5, achieving a clean queen trade by move 16.",
      "turningPoint": "Gukesh's active king march (31...Kf5) and central break (33...c5 34.Bxc5 d4) tested Sindarov in ferocious time trouble. With just 8 seconds left on move 39, Sindarov calmly played 39.Bb4 and later liquidated via 48.f5+ into a dead-drawn opposite-colored bishop ending.",
      "psychology": "This was the first time Sindarov felt acute clock pressure (0:00:08 at move 39), yet his evaluation stayed rock-solid at 0.00 throughout the scramble — demonstrating ice-cold nerve under fire."
    },
    "keyMoments": [
      {
        "ply": 22,
        "label": "11...d5",
        "tag": "Novel Setup",
        "note": "Gukesh locks in a sturdy center in the Cordel Berlin with 1:58 on the clock."
      },
      {
        "ply": 67,
        "label": "34.Bxc5",
        "tag": "Tension Peak",
        "note": "Gukesh unleashes 33...c5 and 34...d4 to create a passed d-pawn as Sindarov's clock dips to 3:36."
      },
      {
        "ply": 77,
        "label": "39.Bb4",
        "tag": "8 Seconds Left!",
        "note": "Sindarov makes the critical move with just 0:00:08 on his clock to reach the move-40 time control intact."
      },
      {
        "ply": 95,
        "label": "48.f5+",
        "tag": "Fortress",
        "note": "A precise pawn sacrifice simplifying into a textbook drawn opposite-colored bishop endgame."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-3/fnmEB1kH/RD8sbYw1",
    "moves": [
      [
        "e4",
        "0.18",
        "1:59:49"
      ],
      [
        "e5",
        "0.22",
        "1:59:53"
      ],
      [
        "Nf3",
        "0.18",
        "1:59:43"
      ],
      [
        "Nc6",
        "0.22",
        "1:59:47"
      ],
      [
        "Bb5",
        "0.15",
        "1:59:34"
      ],
      [
        "Nf6",
        "0.17",
        "1:59:39"
      ],
      [
        "O-O",
        "0.11",
        "1:59:21"
      ],
      [
        "Nxe4",
        "0.14",
        "1:59:34"
      ],
      [
        "d4",
        "0.14",
        "1:59:10"
      ],
      [
        "Be7",
        "0.35",
        "1:59:18"
      ],
      [
        "Qe2",
        "0.34",
        "1:55:27"
      ],
      [
        "Nd6",
        "0.43",
        "1:59:11"
      ],
      [
        "Bxc6",
        "0.37",
        "1:54:10"
      ],
      [
        "bxc6",
        "0.3",
        "1:59:05"
      ],
      [
        "dxe5",
        "0.49",
        "1:54:05"
      ],
      [
        "Nf5",
        "0.5",
        "1:58:59"
      ],
      [
        "Qe4",
        "0.61",
        "1:47:40"
      ],
      [
        "g6",
        "0.65",
        "1:58:52"
      ],
      [
        "Nd4",
        "0.49",
        "1:38:30"
      ],
      [
        "Nxd4",
        "0.52",
        "1:58:20"
      ],
      [
        "Qxd4",
        "0.26",
        "1:38:24"
      ],
      [
        "d5",
        "0.26",
        "1:58:16"
      ],
      [
        "Nc3",
        "0.22",
        "1:29:15"
      ],
      [
        "Be6",
        "0.26",
        "1:58:09"
      ],
      [
        "Na4",
        "0.42",
        "1:25:15"
      ],
      [
        "Qb8",
        "0.53",
        "1:58:03"
      ],
      [
        "a3",
        "0.11",
        "1:18:15"
      ],
      [
        "Qb5",
        "0.19",
        "1:57:56"
      ],
      [
        "Be3",
        "0.12",
        "1:18:06"
      ],
      [
        "Qc4",
        "0.1",
        "1:57:48"
      ],
      [
        "b3",
        "0.04",
        "1:03:01"
      ],
      [
        "Qxd4",
        "0.07",
        "1:46:48"
      ],
      [
        "Bxd4",
        "0.06",
        "1:02:53"
      ],
      [
        "Bf5",
        "0.09",
        "1:46:07"
      ],
      [
        "Ra2",
        "0.09",
        "1:01:10"
      ],
      [
        "a5",
        "0.11",
        "1:44:30"
      ],
      [
        "f3",
        "0.08",
        "0:52:41"
      ],
      [
        "h5",
        "0.07",
        "1:29:58"
      ],
      [
        "Re1",
        "-0.07",
        "0:51:12"
      ],
      [
        "g5",
        "0.01",
        "1:22:29"
      ],
      [
        "c3",
        "-0.1",
        "0:35:06"
      ],
      [
        "Kd7",
        "-0.06",
        "1:08:58"
      ],
      [
        "Nc5+",
        "-0.07",
        "0:29:03"
      ],
      [
        "Bxc5",
        "-0.1",
        "1:08:47"
      ],
      [
        "Bxc5",
        "-0.13",
        "0:29:01"
      ],
      [
        "Rhb8",
        "0.0",
        "0:57:29"
      ],
      [
        "b4",
        "0.0",
        "0:27:40"
      ],
      [
        "axb4",
        "0.0",
        "0:49:51"
      ],
      [
        "cxb4",
        "0.0",
        "0:27:19"
      ],
      [
        "Ra4",
        "0.0",
        "0:49:44"
      ],
      [
        "Raa1",
        "0.0",
        "0:19:40"
      ],
      [
        "Ke6",
        "0.15",
        "0:42:04"
      ],
      [
        "Bd4",
        "0.12",
        "0:17:06"
      ],
      [
        "Bd3",
        "0.1",
        "0:41:24"
      ],
      [
        "Re3",
        "0.12",
        "0:13:12"
      ],
      [
        "Bc4",
        "0.19",
        "0:35:32"
      ],
      [
        "f4",
        "0.0",
        "0:12:47"
      ],
      [
        "gxf4",
        "0.0",
        "0:19:41"
      ],
      [
        "Rf3",
        "0.03",
        "0:12:43"
      ],
      [
        "Rba8",
        "0.03",
        "0:15:55"
      ],
      [
        "h3",
        "0.04",
        "0:07:05"
      ],
      [
        "Kf5",
        "0.08",
        "0:13:26"
      ],
      [
        "g3",
        "0.05",
        "0:06:44"
      ],
      [
        "Ke6",
        "0.12",
        "0:13:12"
      ],
      [
        "Kg2",
        "0.0",
        "0:04:14"
      ],
      [
        "c5",
        "0.0",
        "0:11:32"
      ],
      [
        "Bxc5",
        "0.0",
        "0:03:36"
      ],
      [
        "d4",
        "0.0",
        "0:11:15"
      ],
      [
        "Rxf4",
        "0.0",
        "0:03:29"
      ],
      [
        "Bd5+",
        "0.0",
        "0:10:39"
      ],
      [
        "Kf2",
        "0.01",
        "0:03:19"
      ],
      [
        "d3",
        "0.05",
        "0:07:47"
      ],
      [
        "b5",
        "-0.1",
        "0:01:20"
      ],
      [
        "Rxf4+",
        "-0.01",
        "0:06:52"
      ],
      [
        "gxf4",
        "-0.04",
        "0:01:16"
      ],
      [
        "Bc4",
        "0.0",
        "0:06:51"
      ],
      [
        "Bb4",
        "0.0",
        "0:00:08"
      ],
      [
        "Bxb5",
        "0.0",
        "0:04:48"
      ],
      [
        "Rc1",
        "0.0",
        "0:30:36"
      ],
      [
        "c6",
        "0.0",
        "0:34:05"
      ],
      [
        "Ke3",
        "-0.05",
        "0:28:54"
      ],
      [
        "Rg8",
        "-0.08",
        "0:29:39"
      ],
      [
        "Ke4",
        "-0.07",
        "0:27:42"
      ],
      [
        "f5+",
        "0.0",
        "0:16:55"
      ],
      [
        "exf6",
        "-0.05",
        "0:28:00"
      ],
      [
        "Rg2",
        "0.0",
        "0:16:49"
      ],
      [
        "Bc3",
        "0.0",
        "0:21:01"
      ],
      [
        "Re2+",
        "0.0",
        "0:16:45"
      ],
      [
        "Kf3",
        "0.0",
        "0:18:59"
      ],
      [
        "c5",
        "0.0",
        "0:15:18"
      ],
      [
        "Re1",
        "0.0",
        "0:16:58"
      ],
      [
        "Bc6+",
        "0.0",
        "0:15:43"
      ],
      [
        "Kg3",
        "0.0",
        "0:17:24"
      ],
      [
        "Rxe1",
        "0.0",
        "0:15:33"
      ],
      [
        "f5+",
        "0.0",
        "0:16:35"
      ],
      [
        "Kxf5",
        "0.0",
        "0:15:13"
      ],
      [
        "Bxe1",
        "0.0",
        "0:16:16"
      ],
      [
        "Kxf6",
        "0.0",
        "0:15:14"
      ],
      [
        "Kf4",
        "0.0",
        "0:16:40"
      ],
      [
        "Ke6",
        "0.0",
        "0:14:08"
      ],
      [
        "Ke3",
        "0.0",
        "0:17:03"
      ],
      [
        "Bb5",
        "0.0",
        "0:14:26"
      ],
      [
        "a4",
        "0.0",
        "0:17:11"
      ],
      [
        "Ba6",
        "0.0",
        "0:14:44"
      ],
      [
        "Kd2",
        "0.0",
        "0:17:19"
      ],
      [
        "Ke5",
        "0.0",
        "0:14:41"
      ],
      [
        "Bf2",
        "0.0",
        "0:16:49"
      ],
      [
        "Kf4",
        "0.0",
        "0:14:51"
      ],
      [
        "h4",
        "0.0",
        "0:12:30"
      ],
      [
        "Kg4",
        "0.0",
        "0:15:17"
      ],
      [
        "Kc3",
        "0.0",
        "0:12:32"
      ],
      [
        "Kf3",
        "0.0",
        "0:15:39"
      ],
      [
        "Be1",
        "0.0",
        "0:12:59"
      ],
      [
        "Ke2",
        "0.0",
        "0:16:04"
      ],
      [
        "Bd2",
        "0.0",
        "0:13:19"
      ],
      [
        "Kf3",
        "0.0",
        "0:16:21"
      ],
      [
        "Bg5",
        "0.0",
        "0:13:43"
      ],
      [
        "Ke2",
        "0.0",
        "0:16:47"
      ],
      [
        "Bd2",
        "0.0",
        "0:14:07"
      ],
      [
        "Kf3",
        "0.0",
        "0:16:46"
      ]
    ]
  },
  {
    "round": 4,
    "date": "2026-11-28",
    "dateLabel": "Nov 28, 2026",
    "white": "Gukesh Dommaraju",
    "black": "Javokhir Sindarov",
    "whiteShort": "Gukesh",
    "blackShort": "Sindarov",
    "whiteElo": 2710,
    "blackElo": 2782,
    "result": "1/2-1/2",
    "resultDisplay": "½–½",
    "winner": "draw",
    "scoreAfter": {
      "sindarov": 2.0,
      "gukesh": 2.0
    },
    "eco": "C43",
    "opening": "Petrov's Defense: Modern Attack",
    "shortOpening": "Petrov's Defense · Modern",
    "movesCount": 34,
    "pliesCount": 67,
    "phase": "opening-sparring",
    "badge": "Perpetual Check",
    "headline": "Petrov debut ends in a crisp queen-endgame perpetual",
    "summary": "Coming off the first rest day, Sindarov unveiled the Petrov Defense that would anchor his Black strategy for the rest of the match. Gukesh's 9.Qb1 novelty led to liquidations and a 34-move perpetual check.",
    "analysis": {
      "opening": "Gukesh turned to 1.e4 for the first time and tested Sindarov's Petrov with the Modern Attack (3.d4 Nxe4 4.dxe5 d5) and the rare 9.Qb1, accepting doubled c-pawns to contest the b-file.",
      "turningPoint": "After mass rook trades on the e-file, Sindarov snatched the c2-pawn (23...Bxc2), inviting 24.Bxd5+ Kf8. Once bishops came off on e4, White's queen infiltrated on c7 and delivered a clean perpetual via c8 and b7.",
      "psychology": "Four games, four high-precision draws (0.00 across every endgame), leaving the match locked at 2–2. Neither player had yet made a single engine-flagged inaccuracy — the calm right before Geneva's storm."
    },
    "keyMoments": [
      {
        "ply": 17,
        "label": "9.Qb1",
        "tag": "Preparation",
        "note": "Gukesh sidesteps main theory with a sharp queen retreat, provoking 9...Nxc3 10.bxc3."
      },
      {
        "ply": 46,
        "label": "23...Bxc2",
        "tag": "Pawn Grab",
        "note": "Sindarov takes the poisoned-looking c2-pawn, accurately calculating that Black's king stays safe after 24.Bxd5+."
      },
      {
        "ply": 47,
        "label": "24.Bxd5+",
        "tag": "Counterplay",
        "note": "Gukesh immediately regains full dynamic compensation and targets Black's exposed king."
      },
      {
        "ply": 67,
        "label": "34.Qc8+",
        "tag": "Perpetual",
        "note": "Queen checks on c8 and b7 seal the fourth consecutive draw of the match."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-4/wIwJtPqz/IriXvwPw",
    "moves": [
      [
        "e4",
        "0.18",
        "1:59:53"
      ],
      [
        "e5",
        "0.22",
        "1:59:43"
      ],
      [
        "Nf3",
        "0.18",
        "1:59:45"
      ],
      [
        "Nf6",
        "0.34",
        "1:59:18"
      ],
      [
        "d4",
        "0.32",
        "1:58:35"
      ],
      [
        "Nxe4",
        "0.22",
        "1:58:39"
      ],
      [
        "dxe5",
        "0.0",
        "1:57:37"
      ],
      [
        "d5",
        "0.15",
        "1:58:04"
      ],
      [
        "Be2",
        "0.0",
        "1:57:30"
      ],
      [
        "Nc6",
        "0.0",
        "1:40:06"
      ],
      [
        "O-O",
        "0.03",
        "1:57:20"
      ],
      [
        "a6",
        "0.1",
        "1:36:55"
      ],
      [
        "Nc3",
        "0.13",
        "1:51:36"
      ],
      [
        "Be6",
        "0.13",
        "1:25:48"
      ],
      [
        "Be3",
        "0.15",
        "1:45:26"
      ],
      [
        "Be7",
        "0.07",
        "1:23:17"
      ],
      [
        "Qb1",
        "0.05",
        "1:45:19"
      ],
      [
        "Nxc3",
        "0.08",
        "1:15:33"
      ],
      [
        "bxc3",
        "0.08",
        "1:45:13"
      ],
      [
        "Qc8",
        "0.13",
        "1:15:23"
      ],
      [
        "a4",
        "0.12",
        "1:19:54"
      ],
      [
        "b6",
        "0.13",
        "1:03:54"
      ],
      [
        "h3",
        "0.17",
        "1:10:32"
      ],
      [
        "O-O",
        "0.15",
        "1:02:59"
      ],
      [
        "Re1",
        "0.0",
        "1:07:08"
      ],
      [
        "f6",
        "0.0",
        "0:49:14"
      ],
      [
        "exf6",
        "0.0",
        "1:05:42"
      ],
      [
        "Bxf6",
        "0.0",
        "0:49:09"
      ],
      [
        "Nd4",
        "0.0",
        "0:58:42"
      ],
      [
        "Nxd4",
        "0.1",
        "0:46:56"
      ],
      [
        "Bxd4",
        "0.12",
        "0:56:46"
      ],
      [
        "Qd7",
        "0.19",
        "0:44:26"
      ],
      [
        "a5",
        "0.16",
        "0:48:22"
      ],
      [
        "b5",
        "0.19",
        "0:38:57"
      ],
      [
        "Qb4",
        "0.12",
        "0:48:06"
      ],
      [
        "Bf5",
        "0.23",
        "0:31:02"
      ],
      [
        "Bf3",
        "0.21",
        "0:43:10"
      ],
      [
        "Bxd4",
        "0.15",
        "0:28:45"
      ],
      [
        "cxd4",
        "0.14",
        "0:41:58"
      ],
      [
        "Rae8",
        "0.38",
        "0:28:33"
      ],
      [
        "Rxe8",
        "0.11",
        "0:27:20"
      ],
      [
        "Rxe8",
        "0.13",
        "0:28:12"
      ],
      [
        "Re1",
        "0.0",
        "0:27:01"
      ],
      [
        "Rxe1+",
        "0.0",
        "0:25:41"
      ],
      [
        "Qxe1",
        "0.03",
        "0:27:00"
      ],
      [
        "Bxc2",
        "0.11",
        "0:25:08"
      ],
      [
        "Bxd5+",
        "0.0",
        "0:12:25"
      ],
      [
        "Kf8",
        "0.17",
        "0:24:58"
      ],
      [
        "Qb4+",
        "0.0",
        "0:12:19"
      ],
      [
        "Qe7",
        "0.0",
        "0:24:29"
      ],
      [
        "Qc3",
        "0.0",
        "0:09:51"
      ],
      [
        "Be4",
        "0.0",
        "0:22:52"
      ],
      [
        "Bxe4",
        "0.0",
        "0:09:23"
      ],
      [
        "Qxe4",
        "0.0",
        "0:22:48"
      ],
      [
        "Qxc7",
        "0.0",
        "0:09:08"
      ],
      [
        "Qxd4",
        "0.0",
        "0:19:26"
      ],
      [
        "g3",
        "0.0",
        "0:07:34"
      ],
      [
        "Qf6",
        "0.0",
        "0:18:36"
      ],
      [
        "Qc8+",
        "0.0",
        "0:07:16"
      ],
      [
        "Kf7",
        "0.0",
        "0:18:33"
      ],
      [
        "Qb7+",
        "0.0",
        "0:06:42"
      ],
      [
        "Kf8",
        "0.0",
        "0:18:28"
      ],
      [
        "Qc8+",
        "0.0",
        "0:06:39"
      ],
      [
        "Kf7",
        "0.0",
        "0:18:23"
      ],
      [
        "Qb7+",
        "0.0",
        "0:06:35"
      ],
      [
        "Kf8",
        "0.0",
        "0:18:17"
      ],
      [
        "Qc8+",
        "0.0",
        "0:06:31"
      ]
    ]
  },
  {
    "round": 5,
    "date": "2026-11-29",
    "dateLabel": "Nov 29, 2026",
    "white": "Javokhir Sindarov",
    "black": "Gukesh Dommaraju",
    "whiteShort": "Sindarov",
    "blackShort": "Gukesh",
    "whiteElo": 2782,
    "blackElo": 2710,
    "result": "1-0",
    "resultDisplay": "1–0",
    "winner": "sindarov",
    "scoreAfter": {
      "sindarov": 3.0,
      "gukesh": 2.0
    },
    "eco": "A05",
    "opening": "King's Indian Attack",
    "shortOpening": "King's Indian Attack",
    "movesCount": 47,
    "pliesCount": 93,
    "phase": "double-blow",
    "badge": "First Blood",
    "headline": "Gukesh blunders 31...Qd2?? into a lost rook ending; Sindarov strikes first",
    "summary": "After 30 moves of dead-equal maneuvering in a King's Indian Attack, Gukesh traded queens under time pressure with 31...Qd2??. Sindarov converted the rook endgame with surgical precision to take a 3–2 lead.",
    "analysis": {
      "opening": "Switching to 1.Nf3 and a patient King's Indian Attack (2.g3, 3.Bg2, 5.d3, 7.e4), Sindarov avoided Gukesh's deep 1.e4 preparation and steered into a rich, maneuvering middlegame where White gradually expanded on the kingside with h4–h5–h6.",
      "turningPoint": "The position was dead equal (0.00) at move 31, where 31...a5 held comfortably. With under 8 minutes left, Gukesh played the fatal 31...Qd2?? (+0.00 → +4.55), assuming the rook endgame would be an easy hold. After 32.Qxd2 Rxd2 33.axb5 axb5 34.Ra8+, Gukesh erred again with 34...Ke7?? (instead of 34...Rd8), allowing 35.Rh8 and the decisive kingside break 39.f5!.",
      "psychology": "Breaking the deadlock in Game 5 flipped the entire match dynamic. For the first time, the defending champion was forced to chase from behind — and the psychological shock spilled straight into Game 6."
    },
    "keyMoments": [
      {
        "ply": 23,
        "label": "12.Bf4",
        "tag": "Initiative",
        "note": "Sindarov builds harmonious pressure in the King's Indian Attack, seizing space on the kingside."
      },
      {
        "ply": 62,
        "label": "31...Qd2??",
        "tag": "Match Blunder",
        "note": "Eval rockets from 0.00 to +4.55. Low on time (7:57), Gukesh trades queens into a technically lost rook ending; 31...a5 kept equality."
      },
      {
        "ply": 68,
        "label": "34...Ke7??",
        "tag": "Decisive Error",
        "note": "With 3:59 left, Gukesh misses his last practical try 34...Rd8, letting White's rook invade via Rh8–Rxh7."
      },
      {
        "ply": 77,
        "label": "39.f5!",
        "tag": "Breakthrough",
        "note": "Sindarov rips open the kingside pawns (39...gxf5 40.g6!) to create an unstoppable passed e-pawn."
      },
      {
        "ply": 93,
        "label": "47.e7",
        "tag": "Resignation",
        "note": "White's e-pawn queens decisively; Gukesh resigns and Sindarov leads 3–2."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-5/ueVpeXxW/qF0qEop5",
    "moves": [
      [
        "Nf3",
        "0.1",
        "1:59:56"
      ],
      [
        "d5",
        "0.18",
        "1:59:47"
      ],
      [
        "g3",
        "0.13",
        "1:59:46"
      ],
      [
        "Nf6",
        "0.1",
        "1:49:50"
      ],
      [
        "Bg2",
        "0.13",
        "1:59:35"
      ],
      [
        "c5",
        "0.17",
        "1:49:42"
      ],
      [
        "O-O",
        "0.07",
        "1:59:19"
      ],
      [
        "g6",
        "0.16",
        "1:49:37"
      ],
      [
        "d3",
        "0.0",
        "1:58:04"
      ],
      [
        "Bg7",
        "0.0",
        "1:49:24"
      ],
      [
        "Nbd2",
        "-0.15",
        "1:57:26"
      ],
      [
        "O-O",
        "0.0",
        "1:48:46"
      ],
      [
        "e4",
        "-0.08",
        "1:57:15"
      ],
      [
        "Nc6",
        "-0.06",
        "1:48:38"
      ],
      [
        "c3",
        "-0.14",
        "1:57:08"
      ],
      [
        "dxe4",
        "0.08",
        "1:47:22"
      ],
      [
        "dxe4",
        "0.0",
        "1:57:01"
      ],
      [
        "Qc7",
        "0.15",
        "1:47:10"
      ],
      [
        "Qe2",
        "-0.08",
        "1:55:48"
      ],
      [
        "Rd8",
        "0.24",
        "1:21:30"
      ],
      [
        "Nc4",
        "0.39",
        "1:30:13"
      ],
      [
        "b5",
        "0.57",
        "1:18:28"
      ],
      [
        "Bf4",
        "0.61",
        "1:25:51"
      ],
      [
        "Qb7",
        "0.41",
        "1:17:46"
      ],
      [
        "e5",
        "0.46",
        "1:21:41"
      ],
      [
        "Nd5",
        "0.79",
        "0:45:01"
      ],
      [
        "Ne3",
        "0.81",
        "1:20:32"
      ],
      [
        "Be6",
        "0.7",
        "0:42:01"
      ],
      [
        "Rfd1",
        "0.4",
        "1:07:43"
      ],
      [
        "Nxf4",
        "0.35",
        "0:34:32"
      ],
      [
        "gxf4",
        "0.32",
        "1:07:13"
      ],
      [
        "Bh6",
        "0.29",
        "0:34:23"
      ],
      [
        "Ng5",
        "0.37",
        "0:46:02"
      ],
      [
        "Bxg5",
        "0.22",
        "0:34:17"
      ],
      [
        "fxg5",
        "0.18",
        "0:45:59"
      ],
      [
        "Qb6",
        "0.39",
        "0:34:00"
      ],
      [
        "h4",
        "0.35",
        "0:41:19"
      ],
      [
        "c4",
        "0.34",
        "0:30:02"
      ],
      [
        "Nd5",
        "0.0",
        "0:38:22"
      ],
      [
        "Bxd5",
        "0.0",
        "0:24:09"
      ],
      [
        "Bxd5",
        "0.0",
        "0:37:56"
      ],
      [
        "e6",
        "0.0",
        "0:24:04"
      ],
      [
        "Bg2",
        "0.0",
        "0:32:28"
      ],
      [
        "Qc5",
        "0.18",
        "0:17:18"
      ],
      [
        "h5",
        "0.0",
        "0:30:30"
      ],
      [
        "Rac8",
        "0.0",
        "0:13:53"
      ],
      [
        "Bxc6",
        "0.0",
        "0:30:17"
      ],
      [
        "Qxc6",
        "0.0",
        "0:13:52"
      ],
      [
        "h6",
        "0.0",
        "0:30:07"
      ],
      [
        "Kf8",
        "0.0",
        "0:13:17"
      ],
      [
        "Kh2",
        "0.0",
        "0:27:02"
      ],
      [
        "Ke8",
        "0.0",
        "0:12:59"
      ],
      [
        "Qe3",
        "0.0",
        "0:25:10"
      ],
      [
        "a6",
        "0.0",
        "0:11:46"
      ],
      [
        "Kg3",
        "0.0",
        "0:23:34"
      ],
      [
        "Rd5",
        "0.0",
        "0:11:33"
      ],
      [
        "Rxd5",
        "0.0",
        "0:22:10"
      ],
      [
        "Qxd5",
        "0.0",
        "0:11:28"
      ],
      [
        "a4",
        "0.0",
        "0:21:46"
      ],
      [
        "Rd8",
        "0.0",
        "0:10:32"
      ],
      [
        "f3",
        "0.0",
        "0:21:28"
      ],
      [
        "Qd2",
        "4.55",
        "0:07:57",
        "??",
        "Blunder. a5 was best."
      ],
      [
        "Qxd2",
        "4.1",
        "0:19:51"
      ],
      [
        "Rxd2",
        "4.72",
        "0:07:56"
      ],
      [
        "axb5",
        "4.63",
        "0:19:16"
      ],
      [
        "axb5",
        "4.26",
        "0:07:55"
      ],
      [
        "Ra8+",
        "2.25",
        "0:19:10"
      ],
      [
        "Ke7",
        "4.75",
        "0:03:59",
        "??",
        "Blunder. Rd8 was best."
      ],
      [
        "Rh8",
        "4.85",
        "0:18:32"
      ],
      [
        "Rd8",
        "5.24",
        "0:02:37"
      ],
      [
        "Rxh7",
        "5.18",
        "0:18:22"
      ],
      [
        "Rb8",
        "5.24",
        "0:02:05"
      ],
      [
        "f4",
        "5.23",
        "0:17:30"
      ],
      [
        "Rd8",
        "5.91",
        "0:00:51"
      ],
      [
        "Rg7",
        "5.7",
        "0:12:40"
      ],
      [
        "Kf8",
        "5.46",
        "0:00:51"
      ],
      [
        "f5",
        "5.07",
        "0:12:34"
      ],
      [
        "gxf5",
        "5.42",
        "0:00:31"
      ],
      [
        "g6",
        "5.71",
        "0:39:11"
      ],
      [
        "fxg6",
        "5.46",
        "0:30:54"
      ],
      [
        "Rxg6",
        "5.08",
        "0:31:20"
      ],
      [
        "Kf7",
        "6.24",
        "0:23:50"
      ],
      [
        "Rf6+",
        "6.09",
        "0:30:45"
      ],
      [
        "Kg8",
        "6.5",
        "0:23:32"
      ],
      [
        "Rxe6",
        "6.34",
        "0:30:35"
      ],
      [
        "Rd2",
        "6.89",
        "0:23:14"
      ],
      [
        "Re7",
        "6.67",
        "0:30:24"
      ],
      [
        "Rxb2",
        "7.19",
        "0:23:32"
      ],
      [
        "e6",
        "7.24",
        "0:30:00"
      ],
      [
        "Re2",
        "#24",
        "0:23:05",
        "?",
        "Checkmate is now unavoidable. f4+ was best."
      ],
      [
        "Rg7+",
        "#23",
        "0:29:53"
      ],
      [
        "Kh8",
        "#23",
        "0:23:29"
      ],
      [
        "e7",
        "#22",
        "0:30:16"
      ]
    ]
  },
  {
    "round": 6,
    "date": "2026-11-30",
    "dateLabel": "Nov 30, 2026",
    "white": "Gukesh Dommaraju",
    "black": "Javokhir Sindarov",
    "whiteShort": "Gukesh",
    "blackShort": "Sindarov",
    "whiteElo": 2710,
    "blackElo": 2782,
    "result": "0-1",
    "resultDisplay": "0–1",
    "winner": "sindarov",
    "scoreAfter": {
      "sindarov": 4.0,
      "gukesh": 2.0
    },
    "eco": "B27",
    "opening": "Sicilian Defense: Hyperaccelerated Dragon",
    "shortOpening": "Sicilian · Hyperaccelerated Dragon",
    "movesCount": 25,
    "pliesCount": 50,
    "phase": "double-blow",
    "badge": "13...Rxf3! Brilliancy",
    "headline": "The Geneva Brilliancy: Sindarov's 13...Rxf3! demolishes Gukesh in 25 moves",
    "summary": "Holding a 3–2 lead with Black, Sindarov stunned the chess world by unveiling the Hyperaccelerated Dragon and sacrificing the exchange with 13...Rxf3!. Gukesh crumbled under the tactical avalanche, resigning on move 25.",
    "analysis": {
      "opening": "Instead of nursing his lead with the Petrov, Sindarov threw a haymaker: 1.e4 c5 2.Nf3 g6 3.d4 cxd4 4.Qxd4 Nf6 5.e5 Nc6 6.Qa4 Nd5, followed by the lightning-fast 10...f6! against Gukesh's queenside castling.",
      "turningPoint": "On move 13, Sindarov unleashed the immortal exchange sacrifice 13...Rxf3! 14.Qxf3 d4, trading a rook for absolute dark-square domination and a ferocious queenside attack. Objectively balanced if White plays with computer precision (21.Rhe1, 23.h4), the position proved unplayable over the board: Gukesh faltered with 21.Qe2? (-1.25) and blundered fatally with 23.Qg4?? (-6.37), allowing 23...Na4! 24.Re2 Naxb2 25.Bxc4 Qxc4.",
      "psychology": "Back-to-back wins gave Sindarov a commanding 4–2 lead and sent shockwaves across the chess world (drawing open awe from Magnus Carlsen on broadcast). Winning in 25 moves with Black cemented Game 6 as the signature game of the 2026 championship."
    },
    "keyMoments": [
      {
        "ply": 20,
        "label": "10...f6!",
        "tag": "Home Prep",
        "note": "Played in seconds (1:58:02 on clock), immediately undermining White's center against 10.O-O-O."
      },
      {
        "ply": 26,
        "label": "13...Rxf3!",
        "tag": "Brilliancy",
        "note": "Sindarov's audacious exchange sacrifice shatters White's coordination and activates Black's Dragon bishop and knights."
      },
      {
        "ply": 41,
        "label": "21.Qe2?",
        "tag": "First Slip",
        "note": "Gukesh misses the precise 21.Rhe1; Black's knights swarm toward c4 and a4."
      },
      {
        "ply": 45,
        "label": "23.Qg4??",
        "tag": "Collapse",
        "note": "Eval plunges from -1.11 to -6.37 (23.h4 was necessary). Black's 23...Na4! breaks open the b2-fortress."
      },
      {
        "ply": 50,
        "label": "25...Qxc4",
        "tag": "Knockout",
        "note": "With unstoppable mating threats around b2 and a2, Gukesh resigns after just 25 moves. Sindarov leads 4–2."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-6/b0ACq4LF/q6Dz7E8d",
    "moves": [
      [
        "e4",
        "0.18",
        "1:59:55"
      ],
      [
        "c5",
        "0.32",
        "1:59:54"
      ],
      [
        "Nf3",
        "0.2",
        "1:59:42"
      ],
      [
        "g6",
        "0.34",
        "1:59:48"
      ],
      [
        "d4",
        "0.43",
        "1:57:38"
      ],
      [
        "cxd4",
        "0.47",
        "1:59:39"
      ],
      [
        "Qxd4",
        "0.29",
        "1:57:31"
      ],
      [
        "Nf6",
        "0.3",
        "1:59:25"
      ],
      [
        "e5",
        "0.13",
        "1:57:24"
      ],
      [
        "Nc6",
        "0.21",
        "1:59:16"
      ],
      [
        "Qa4",
        "0.05",
        "1:57:18"
      ],
      [
        "Nd5",
        "0.16",
        "1:58:59"
      ],
      [
        "Bd2",
        "0.0",
        "1:57:10"
      ],
      [
        "Bg7",
        "0.14",
        "1:58:45"
      ],
      [
        "Nc3",
        "0.08",
        "1:56:50"
      ],
      [
        "Nb6",
        "0.0",
        "1:58:19"
      ],
      [
        "Qf4",
        "0.0",
        "1:56:07"
      ],
      [
        "O-O",
        "0.0",
        "1:58:12"
      ],
      [
        "O-O-O",
        "0.0",
        "1:55:45"
      ],
      [
        "f6",
        "0.05",
        "1:58:02"
      ],
      [
        "exf6",
        "0.03",
        "1:31:14"
      ],
      [
        "Rxf6",
        "0.0",
        "1:57:26"
      ],
      [
        "Qg3",
        "0.0",
        "1:26:42"
      ],
      [
        "d5",
        "0.0",
        "1:39:40"
      ],
      [
        "Be3",
        "0.0",
        "1:21:31"
      ],
      [
        "Rxf3",
        "0.0",
        "1:26:30"
      ],
      [
        "Qxf3",
        "-0.22",
        "0:59:51"
      ],
      [
        "d4",
        "-0.32",
        "1:26:15"
      ],
      [
        "Ne4",
        "-0.83",
        "0:43:28"
      ],
      [
        "Be6",
        "-0.74",
        "1:11:12"
      ],
      [
        "Bf4",
        "-1.03",
        "0:38:25"
      ],
      [
        "Bd5",
        "0.0",
        "0:48:54",
        "?!",
        "Inaccuracy. Rc8 was best."
      ],
      [
        "a3",
        "0.0",
        "0:37:03"
      ],
      [
        "Qd7",
        "0.0",
        "0:46:44"
      ],
      [
        "Nc5",
        "-0.05",
        "0:34:55"
      ],
      [
        "Qc8",
        "-0.03",
        "0:42:34"
      ],
      [
        "Ne4",
        "0.0",
        "0:27:39"
      ],
      [
        "Na5",
        "0.0",
        "0:34:01"
      ],
      [
        "Bd3",
        "0.0",
        "0:23:25"
      ],
      [
        "Qc6",
        "0.0",
        "0:33:39"
      ],
      [
        "Qe2",
        "-1.25",
        "0:22:36",
        "?",
        "Mistake. Rhe1 was best."
      ],
      [
        "Nac4",
        "-0.55",
        "0:32:16",
        "?!",
        "Inaccuracy. Rc8 was best."
      ],
      [
        "Rde1",
        "-0.82",
        "0:19:17"
      ],
      [
        "Rc8",
        "-1.11",
        "0:27:49"
      ],
      [
        "Qg4",
        "-6.37",
        "0:09:04",
        "??",
        "Blunder. h4 was best."
      ],
      [
        "Na4",
        "-6.53",
        "0:26:21"
      ],
      [
        "Re2",
        "-7.16",
        "0:06:46"
      ],
      [
        "Naxb2",
        "-6.63",
        "0:25:24"
      ],
      [
        "Bxc4",
        "-10.12",
        "0:06:36",
        "?!",
        "Inaccuracy. Rd1 was best."
      ],
      [
        "Qxc4",
        "-9.66",
        "0:23:58"
      ]
    ]
  },
  {
    "round": 7,
    "date": "2026-12-02",
    "dateLabel": "Dec 2, 2026",
    "white": "Javokhir Sindarov",
    "black": "Gukesh Dommaraju",
    "whiteShort": "Sindarov",
    "blackShort": "Gukesh",
    "whiteElo": 2782,
    "blackElo": 2710,
    "result": "1/2-1/2",
    "resultDisplay": "½–½",
    "winner": "draw",
    "scoreAfter": {
      "sindarov": 4.5,
      "gukesh": 2.5
    },
    "eco": "C01",
    "opening": "French Defense: Exchange Variation",
    "shortOpening": "French · Exchange Variation",
    "movesCount": 48,
    "pliesCount": 96,
    "phase": "grinding-defense",
    "badge": "Exchange French",
    "headline": "Solid Exchange French stabilizes Sindarov's two-point cushion",
    "summary": "Following a crucial rest day after back-to-back defeats, Gukesh tested the French Defense and Sindarov answered with a pragmatic Exchange setup. Both players dropped below two minutes before move 40 in a balanced 48-move draw.",
    "analysis": {
      "opening": "With a 4–2 lead, Sindarov happily entered the French Exchange (3.exd5 exd5) and opposite-side castling wasn't even on the table once both kings tucked away on the queenside (10...O-O-O 11.O-O-O).",
      "turningPoint": "Gukesh fought actively with the knight maneuver Nge7–Ng6 and later probed on the queenside after 27.dxc5. Despite a brief mutual time scramble (Sindarov 1:44, Gukesh 2:05 at move 39), neither side ever allowed the evaluation beyond ±0.40.",
      "psychology": "After two bruising losses, simply halting the bleeding with a clean, controlled draw was essential for Gukesh — while every drawn game brought Sindarov one step closer to 7.5."
    },
    "keyMoments": [
      {
        "ply": 20,
        "label": "10...O-O-O",
        "tag": "Symmetry",
        "note": "Both sides castle queenside into a maneuvering battle where White keeps a risk-free structure."
      },
      {
        "ply": 53,
        "label": "27.dxc5",
        "tag": "Liquidation",
        "note": "White releases central tension cleanly, preventing Black from building an unbalanced counterattack."
      },
      {
        "ply": 77,
        "label": "39.Nxf8",
        "tag": "Time Scramble",
        "note": "Both players navigate the move-40 threshold under 2 minutes with 0.00 accuracy."
      },
      {
        "ply": 96,
        "label": "48...Nf4",
        "tag": "Draw Agreed",
        "note": "Rook-and-knight repetition preserves Sindarov's 4.5–2.5 lead."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-7/OZYNuhhF/sD9adieq",
    "moves": [
      [
        "e4",
        "0.18",
        "1:59:55"
      ],
      [
        "e6",
        "0.22",
        "1:59:54"
      ],
      [
        "d4",
        "0.29",
        "1:59:10"
      ],
      [
        "d5",
        "0.38",
        "1:59:47"
      ],
      [
        "exd5",
        "0.13",
        "1:58:54"
      ],
      [
        "exd5",
        "0.14",
        "1:59:40"
      ],
      [
        "Nf3",
        "0.1",
        "1:58:14"
      ],
      [
        "Nc6",
        "0.13",
        "1:59:34"
      ],
      [
        "Nc3",
        "0.17",
        "1:57:40"
      ],
      [
        "Nge7",
        "0.15",
        "1:59:26"
      ],
      [
        "h3",
        "0.09",
        "1:54:41"
      ],
      [
        "Ng6",
        "0.16",
        "1:47:01"
      ],
      [
        "a3",
        "0.14",
        "1:34:26"
      ],
      [
        "Bf5",
        "0.21",
        "1:46:19"
      ],
      [
        "Bd3",
        "0.12",
        "1:31:53"
      ],
      [
        "Qd7",
        "0.17",
        "1:45:58"
      ],
      [
        "Qe2+",
        "0.16",
        "1:25:45"
      ],
      [
        "Be7",
        "0.14",
        "1:45:15"
      ],
      [
        "Be3",
        "0.02",
        "1:25:32"
      ],
      [
        "O-O-O",
        "0.18",
        "1:31:54"
      ],
      [
        "O-O-O",
        "0.18",
        "1:24:35"
      ],
      [
        "h5",
        "0.2",
        "1:30:57"
      ],
      [
        "Bxf5",
        "0.12",
        "1:17:28"
      ],
      [
        "Qxf5",
        "0.14",
        "1:30:51"
      ],
      [
        "Qd3",
        "-0.12",
        "1:17:20"
      ],
      [
        "Qd7",
        "0.22",
        "1:26:49"
      ],
      [
        "Kb1",
        "0.25",
        "1:14:10"
      ],
      [
        "h4",
        "0.27",
        "1:21:48"
      ],
      [
        "Rde1",
        "0.16",
        "1:07:45"
      ],
      [
        "Bf6",
        "0.31",
        "1:13:27"
      ],
      [
        "Nh2",
        "0.29",
        "1:01:28"
      ],
      [
        "Nf8",
        "0.33",
        "1:00:49"
      ],
      [
        "Ng4",
        "0.36",
        "0:57:20"
      ],
      [
        "Be7",
        "0.4",
        "1:00:40"
      ],
      [
        "f4",
        "-0.08",
        "0:47:51"
      ],
      [
        "f5",
        "-0.02",
        "0:59:22"
      ],
      [
        "Ne5",
        "0.0",
        "0:47:23"
      ],
      [
        "Nxe5",
        "-0.05",
        "0:59:17"
      ],
      [
        "fxe5",
        "-0.08",
        "0:47:20"
      ],
      [
        "g6",
        "0.09",
        "0:58:29"
      ],
      [
        "Ne2",
        "0.04",
        "0:47:08"
      ],
      [
        "Qc6",
        "0.07",
        "0:44:28"
      ],
      [
        "Reg1",
        "0.04",
        "0:38:05"
      ],
      [
        "Qc4",
        "0.09",
        "0:36:28"
      ],
      [
        "Qxc4",
        "0.03",
        "0:37:13"
      ],
      [
        "dxc4",
        "0.13",
        "0:36:25"
      ],
      [
        "g4",
        "0.02",
        "0:37:01"
      ],
      [
        "hxg3",
        "0.02",
        "0:36:08"
      ],
      [
        "Rxg3",
        "0.01",
        "0:36:57"
      ],
      [
        "Rh4",
        "0.02",
        "0:35:01"
      ],
      [
        "Rf1",
        "0.01",
        "0:35:16"
      ],
      [
        "c5",
        "0.06",
        "0:32:55"
      ],
      [
        "dxc5",
        "-0.16",
        "0:33:25"
      ],
      [
        "Rd5",
        "0.0",
        "0:32:24"
      ],
      [
        "e6",
        "0.0",
        "0:14:00"
      ],
      [
        "Re5",
        "-0.05",
        "0:31:09"
      ],
      [
        "Nc3",
        "-0.03",
        "0:13:10"
      ],
      [
        "a6",
        "0.0",
        "0:21:49"
      ],
      [
        "Ka2",
        "0.04",
        "0:10:25"
      ],
      [
        "Kd8",
        "0.04",
        "0:17:00"
      ],
      [
        "Rd1+",
        "0.03",
        "0:07:44"
      ],
      [
        "Ke8",
        "0.0",
        "0:16:20"
      ],
      [
        "Nd5",
        "0.0",
        "0:07:09"
      ],
      [
        "Nxe6",
        "0.0",
        "0:15:46"
      ],
      [
        "Rxg6",
        "0.0",
        "0:06:09"
      ],
      [
        "Rxh3",
        "0.0",
        "0:15:45"
      ],
      [
        "Bg1",
        "0.0",
        "0:05:15"
      ],
      [
        "Rh1",
        "0.0",
        "0:10:43"
      ],
      [
        "Rg8+",
        "0.0",
        "0:03:50"
      ],
      [
        "Bf8",
        "0.0",
        "0:10:03"
      ],
      [
        "Rg2",
        "0.0",
        "0:02:25"
      ],
      [
        "f4",
        "0.0",
        "0:06:28"
      ],
      [
        "Nf6+",
        "0.0",
        "0:01:53"
      ],
      [
        "Kf7",
        "0.0",
        "0:06:19"
      ],
      [
        "Nd7",
        "0.0",
        "0:01:50"
      ],
      [
        "Rf5",
        "0.0",
        "0:02:20"
      ],
      [
        "Nxf8",
        "0.0",
        "0:01:44"
      ],
      [
        "Nxf8",
        "0.02",
        "0:02:05"
      ],
      [
        "Rg4",
        "0.0",
        "0:30:38"
      ],
      [
        "f3",
        "0.16",
        "0:31:17"
      ],
      [
        "Rdd4",
        "0.0",
        "0:25:55"
      ],
      [
        "f2",
        "0.0",
        "0:14:52"
      ],
      [
        "Bxf2",
        "0.0",
        "0:26:04"
      ],
      [
        "Rxf2",
        "0.0",
        "0:14:37"
      ],
      [
        "Rxc4",
        "0.0",
        "0:26:31"
      ],
      [
        "Ne6",
        "0.08",
        "0:12:50"
      ],
      [
        "c6",
        "0.0",
        "0:26:15"
      ],
      [
        "bxc6",
        "0.0",
        "0:12:42"
      ],
      [
        "Rxc6",
        "0.0",
        "0:26:30"
      ],
      [
        "a5",
        "0.0",
        "0:11:53"
      ],
      [
        "Re4",
        "0.0",
        "0:24:49"
      ],
      [
        "Nf4",
        "0.0",
        "0:12:05"
      ],
      [
        "Rec4",
        "0.0",
        "0:23:27"
      ],
      [
        "Ne6",
        "0.0",
        "0:10:51"
      ],
      [
        "Re4",
        "0.06",
        "0:23:04"
      ],
      [
        "Nf4",
        "0.05",
        "0:10:32"
      ]
    ]
  },
  {
    "round": 8,
    "date": "2026-12-03",
    "dateLabel": "Dec 3, 2026",
    "white": "Gukesh Dommaraju",
    "black": "Javokhir Sindarov",
    "whiteShort": "Gukesh",
    "blackShort": "Sindarov",
    "whiteElo": 2710,
    "blackElo": 2782,
    "result": "1/2-1/2",
    "resultDisplay": "½–½",
    "winner": "draw",
    "scoreAfter": {
      "sindarov": 5.0,
      "gukesh": 3.0
    },
    "eco": "A30",
    "opening": "English Opening: Symmetrical Variation",
    "shortOpening": "English · Symmetrical",
    "movesCount": 41,
    "pliesCount": 81,
    "phase": "grinding-defense",
    "badge": "Symmetrical English",
    "headline": "Sindarov blunts Gukesh's English with an hour to spare on the clock",
    "summary": "Seeking fresh territory with White, Gukesh opened 1.c4 c5 2.b3. Sindarov immediately traded his light-squared bishop on f3, neutralized all play effortlessly, and coasted to a 41-move draw with over an hour remaining.",
    "analysis": {
      "opening": "Gukesh tried a hypermodern fianchetto English (1.c4 c5 2.b3 b6 3.Bb2 Bb7 4.Nf3 Nf6 5.g3), hoping to drag Sindarov into uncharted positional waters.",
      "turningPoint": "Sindarov's pragmatic 5...Bxf3 6.exf3 gave up the bishop pair to saddle White with doubled f-pawns and instant clarity. Gukesh briefly slipped with 20.Bf3?! (-0.72), but Sindarov chose the ultra-safe 20...e6?! (missing 20...Bd2) to keep everything under iron lock and key.",
      "psychology": "Ending move 39 with 1:04:41 on his clock while nursing a 5–3 lead underscored Sindarov's clinical match strategy: take zero unnecessary risks with Black and let the remaining rounds dwindle."
    },
    "keyMoments": [
      {
        "ply": 10,
        "label": "5...Bxf3",
        "tag": "Pragmatic Choice",
        "note": "Sindarov immediately trades his fianchettoed bishop to damage White's pawn structure and simplify the game."
      },
      {
        "ply": 39,
        "label": "20.Bf3?!",
        "tag": "Brief Chance",
        "note": "White's sole inaccuracy (-0.72); 20...Bd2 would have pressed, but Sindarov keeps it solid with 20...e6?!."
      },
      {
        "ply": 81,
        "label": "41.Bg8",
        "tag": "Smooth Draw",
        "note": "Opposite-colored bishops seal a painless draw; Sindarov stretches his lead to 5.0–3.0."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-8/K9grUNXr/mnKMvPYn",
    "moves": [
      [
        "c4",
        "0.11",
        "1:59:56"
      ],
      [
        "c5",
        "0.19",
        "1:59:32"
      ],
      [
        "b3",
        "0.0",
        "1:59:47"
      ],
      [
        "b6",
        "0.07",
        "1:55:23"
      ],
      [
        "Bb2",
        "0.03",
        "1:59:22"
      ],
      [
        "Bb7",
        "0.06",
        "1:54:14"
      ],
      [
        "Nf3",
        "0.07",
        "1:59:13"
      ],
      [
        "Nf6",
        "0.12",
        "1:53:06"
      ],
      [
        "g3",
        "0.04",
        "1:59:06"
      ],
      [
        "Bxf3",
        "0.07",
        "1:46:55"
      ],
      [
        "exf3",
        "0.11",
        "1:59:00"
      ],
      [
        "Nc6",
        "0.08",
        "1:46:51"
      ],
      [
        "Bg2",
        "0.0",
        "1:53:00"
      ],
      [
        "g6",
        "0.0",
        "1:41:36"
      ],
      [
        "Na3",
        "0.06",
        "1:41:10"
      ],
      [
        "Bg7",
        "0.0",
        "1:39:14"
      ],
      [
        "Nc2",
        "0.02",
        "1:40:24"
      ],
      [
        "O-O",
        "0.04",
        "1:32:04"
      ],
      [
        "d4",
        "0.0",
        "1:30:50"
      ],
      [
        "cxd4",
        "0.0",
        "1:27:56"
      ],
      [
        "Nxd4",
        "0.0",
        "1:28:13"
      ],
      [
        "Nxd4",
        "-0.04",
        "1:27:33"
      ],
      [
        "Qxd4",
        "0.0",
        "1:25:25"
      ],
      [
        "d5",
        "-0.05",
        "1:24:45"
      ],
      [
        "cxd5",
        "-0.07",
        "1:03:24"
      ],
      [
        "Qxd5",
        "-0.04",
        "1:23:17"
      ],
      [
        "O-O-O",
        "-0.43",
        "0:56:18"
      ],
      [
        "Rac8+",
        "-0.46",
        "1:15:40"
      ],
      [
        "Kb1",
        "-0.55",
        "0:55:56"
      ],
      [
        "Rfd8",
        "-0.16",
        "1:15:34"
      ],
      [
        "Qxd5",
        "-0.07",
        "0:51:20"
      ],
      [
        "Nxd5",
        "0.0",
        "1:15:24"
      ],
      [
        "f4",
        "0.0",
        "0:50:48"
      ],
      [
        "Nc3+",
        "-0.01",
        "1:14:41"
      ],
      [
        "Bxc3",
        "-0.07",
        "0:50:43"
      ],
      [
        "Bxc3",
        "0.0",
        "1:14:38"
      ],
      [
        "Bb7",
        "-0.03",
        "0:49:43"
      ],
      [
        "Rb8",
        "0.0",
        "1:14:12"
      ],
      [
        "Bf3",
        "-0.72",
        "0:48:58",
        "?!",
        "Inaccuracy. Rxd8+ was best."
      ],
      [
        "e6",
        "-0.08",
        "1:13:35",
        "?!",
        "Inaccuracy. Bd2 was best."
      ],
      [
        "Kc2",
        "-0.35",
        "0:46:16"
      ],
      [
        "Bd4",
        "-0.06",
        "1:12:57"
      ],
      [
        "Rd2",
        "-0.07",
        "0:46:05"
      ],
      [
        "Rbc8+",
        "-0.08",
        "1:12:50"
      ],
      [
        "Kb1",
        "-0.18",
        "0:45:55"
      ],
      [
        "Bc3",
        "0.0",
        "1:12:04"
      ],
      [
        "Rxd8+",
        "0.0",
        "0:36:47"
      ],
      [
        "Rxd8",
        "0.0",
        "1:11:48"
      ],
      [
        "Rc1",
        "0.0",
        "0:36:24"
      ],
      [
        "Bb4",
        "0.0",
        "1:11:29"
      ],
      [
        "Rc2",
        "0.0",
        "0:34:00"
      ],
      [
        "Ba3",
        "0.0",
        "1:10:35"
      ],
      [
        "Re2",
        "0.0",
        "0:31:40"
      ],
      [
        "Rc8",
        "0.0",
        "1:08:42"
      ],
      [
        "Rc2",
        "0.0",
        "0:31:20"
      ],
      [
        "Rc5",
        "0.0",
        "1:08:37"
      ],
      [
        "h3",
        "0.0",
        "0:29:16"
      ],
      [
        "Kg7",
        "0.0",
        "1:08:18"
      ],
      [
        "g4",
        "0.0",
        "0:26:55"
      ],
      [
        "f5",
        "0.0",
        "1:07:08"
      ],
      [
        "Rxc5",
        "0.0",
        "0:25:09"
      ],
      [
        "Bxc5",
        "0.0",
        "1:06:48"
      ],
      [
        "gxf5",
        "0.0",
        "0:24:01"
      ],
      [
        "exf5",
        "0.0",
        "1:05:52"
      ],
      [
        "Kc2",
        "0.0",
        "0:23:55"
      ],
      [
        "Bxf2",
        "0.0",
        "1:05:38"
      ],
      [
        "Kd3",
        "0.0",
        "0:23:48"
      ],
      [
        "Bc5",
        "0.0",
        "1:05:32"
      ],
      [
        "Bd5",
        "0.0",
        "0:23:36"
      ],
      [
        "b5",
        "0.0",
        "1:05:25"
      ],
      [
        "a4",
        "0.0",
        "0:23:05"
      ],
      [
        "b4",
        "0.0",
        "1:05:01"
      ],
      [
        "Ke2",
        "0.0",
        "0:22:48"
      ],
      [
        "Bd6",
        "0.0",
        "1:04:54"
      ],
      [
        "Kf3",
        "0.0",
        "0:22:43"
      ],
      [
        "Kf6",
        "0.0",
        "1:04:49"
      ],
      [
        "Bg8",
        "0.0",
        "0:22:36"
      ],
      [
        "a5",
        "0.0",
        "1:04:41"
      ],
      [
        "Bc4",
        "0.0",
        "0:52:57"
      ],
      [
        "Bc7",
        "0.0",
        "1:35:05"
      ],
      [
        "Bg8",
        "0.0",
        "0:52:41"
      ]
    ]
  },
  {
    "round": 9,
    "date": "2026-12-04",
    "dateLabel": "Dec 4, 2026",
    "white": "Javokhir Sindarov",
    "black": "Gukesh Dommaraju",
    "whiteShort": "Sindarov",
    "blackShort": "Gukesh",
    "whiteElo": 2782,
    "blackElo": 2710,
    "result": "1/2-1/2",
    "resultDisplay": "½–½",
    "winner": "draw",
    "scoreAfter": {
      "sindarov": 5.5,
      "gukesh": 3.5
    },
    "eco": "B06",
    "opening": "Modern Defense",
    "shortOpening": "Modern Defense",
    "movesCount": 41,
    "pliesCount": 81,
    "phase": "grinding-defense",
    "badge": "Wild Time Scramble",
    "headline": "Mutual fireworks in the Modern: Sindarov misses 32.Qc4! in time trouble",
    "summary": "Trailing by two with six games left, Gukesh rolled the dice with the Tiger's Modern Defense. In a chaotic mutual time scramble, Gukesh blundered with 27...Nxd2+?? only for Sindarov to return the favor with 32.e5??.",
    "analysis": {
      "opening": "Desperate for unbalanced positions, Gukesh unleashed 1.e4 g6 2.d4 d6 3.Nc3 a6 4.Be3 Bg7 5.Qd2 b5, provoking opposite-side castling after Sindarov's ambitious 13.O-O-O?!.",
      "turningPoint": "Both clocks melted under the wild complications (below 1:30 each at move 39). After Gukesh erred with 20...Kd7? and blundered with 27...Nxd2+?? (+2.13), Sindarov reached a crushing +2.73 after 31.Bxg5 exd4. Just one move away from sealing a virtually insurmountable 3-point lead, Sindarov played 32.e5?? (+2.66 → +0.17) instead of the winning 32.Qc4!, allowing 32...dxe5 33.Qc4 Qe6 and a miraculous Black escape.",
      "psychology": "Game 9 was the wildest tactical brawl of the match — 12 engine-flagged swings in 20 moves. Gukesh breathed a huge sigh of relief to stay within two points at 5.5–3.5."
    },
    "keyMoments": [
      {
        "ply": 25,
        "label": "13.O-O-O?!",
        "tag": "Sharp Battle",
        "note": "Sindarov castles straight into Black's b5–b4 pawn storm, igniting a fierce mutual attack."
      },
      {
        "ply": 40,
        "label": "20...Kd7?",
        "tag": "King Drift",
        "note": "Black's king steps into central drafts (+1.24); 20...g5 was the engine's counterattacking resource."
      },
      {
        "ply": 54,
        "label": "27...Nxd2+??",
        "tag": "Big Blunder",
        "note": "Eval spikes to +2.13 (27...Rc8 kept equality). White's pieces pour into Black's camp."
      },
      {
        "ply": 61,
        "label": "31.Bxg5",
        "tag": "Peak +2.73",
        "note": "Sindarov stands on the brink of a 6–3 knockout lead with 4:03 left on his clock."
      },
      {
        "ply": 63,
        "label": "32.e5??",
        "tag": "Missed Kill",
        "note": "A dramatic reversal (+2.66 → +0.17). Winning was 32.Qc4!; after 32...dxe5, Gukesh forces queens off and escapes."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-9/gBI5kKDi/ACwXN5MX",
    "moves": [
      [
        "e4",
        "0.18",
        "1:59:57"
      ],
      [
        "g6",
        "0.55",
        "1:59:54"
      ],
      [
        "d4",
        "0.48",
        "1:59:38"
      ],
      [
        "d6",
        "0.52",
        "1:59:48"
      ],
      [
        "Nc3",
        "0.46",
        "1:59:21"
      ],
      [
        "a6",
        "0.58",
        "1:59:41"
      ],
      [
        "Be3",
        "0.53",
        "1:56:34"
      ],
      [
        "Bg7",
        "0.5",
        "1:58:20"
      ],
      [
        "Qd2",
        "0.51",
        "1:55:37"
      ],
      [
        "b5",
        "0.59",
        "1:56:56"
      ],
      [
        "f3",
        "0.5",
        "1:52:38"
      ],
      [
        "Nd7",
        "0.6",
        "1:55:45"
      ],
      [
        "h4",
        "0.55",
        "1:48:24"
      ],
      [
        "h6",
        "0.83",
        "1:52:50"
      ],
      [
        "g4",
        "0.67",
        "1:44:13"
      ],
      [
        "Bb7",
        "0.72",
        "1:49:47"
      ],
      [
        "Nge2",
        "0.35",
        "1:38:27"
      ],
      [
        "c5",
        "0.32",
        "1:46:17"
      ],
      [
        "a3",
        "0.12",
        "1:35:23"
      ],
      [
        "Ngf6",
        "0.41",
        "1:20:21"
      ],
      [
        "Rh3",
        "0.22",
        "1:13:30"
      ],
      [
        "Nb6",
        "0.16",
        "1:02:23"
      ],
      [
        "Ng3",
        "-0.35",
        "1:00:24"
      ],
      [
        "Qc7",
        "0.29",
        "0:57:32",
        "?!",
        "Inaccuracy. h5 was best."
      ],
      [
        "O-O-O",
        "-0.44",
        "0:49:18",
        "?!",
        "Inaccuracy. h5 was best."
      ],
      [
        "b4",
        "-0.06",
        "0:49:28"
      ],
      [
        "axb4",
        "0.0",
        "0:49:07"
      ],
      [
        "cxb4",
        "-0.01",
        "0:49:23"
      ],
      [
        "Na2",
        "-0.23",
        "0:48:59"
      ],
      [
        "a5",
        "-0.08",
        "0:46:16"
      ],
      [
        "h5",
        "-0.07",
        "0:43:25"
      ],
      [
        "Ba6",
        "0.06",
        "0:32:24"
      ],
      [
        "Bxa6",
        "0.0",
        "0:34:15"
      ],
      [
        "Rxa6",
        "0.0",
        "0:32:23"
      ],
      [
        "Qd3",
        "0.04",
        "0:32:19"
      ],
      [
        "Nc4",
        "0.13",
        "0:28:40"
      ],
      [
        "Kb1",
        "-0.51",
        "0:31:12",
        "?!",
        "Inaccuracy. hxg6 was best."
      ],
      [
        "a4",
        "0.14",
        "0:20:21",
        "?!",
        "Inaccuracy. Nxe3 was best."
      ],
      [
        "Rc1",
        "0.1",
        "0:26:57"
      ],
      [
        "Kd7",
        "1.24",
        "0:15:15",
        "?",
        "Mistake. g5 was best."
      ],
      [
        "hxg6",
        "1.48",
        "0:25:53"
      ],
      [
        "fxg6",
        "1.37",
        "0:15:03"
      ],
      [
        "g5",
        "1.68",
        "0:23:58"
      ],
      [
        "hxg5",
        "1.77",
        "0:13:58"
      ],
      [
        "Rxh8",
        "1.75",
        "0:23:52"
      ],
      [
        "Bxh8",
        "1.73",
        "0:13:56"
      ],
      [
        "Nf1",
        "0.96",
        "0:21:16",
        "?!",
        "Inaccuracy. Nxb4 was best."
      ],
      [
        "Ra5",
        "1.56",
        "0:11:26",
        "?!",
        "Inaccuracy. Rb6 was best."
      ],
      [
        "Bd2",
        "0.18",
        "0:20:43",
        "?",
        "Mistake. Nxb4 was best."
      ],
      [
        "Nh5",
        "0.83",
        "0:09:39",
        "?!",
        "Inaccuracy. Nxd2+ was best."
      ],
      [
        "Bxb4",
        "0.15",
        "0:07:07",
        "?!",
        "Inaccuracy. Nxb4 was best."
      ],
      [
        "Ra8",
        "0.48",
        "0:08:42"
      ],
      [
        "Nd2",
        "0.17",
        "0:06:24"
      ],
      [
        "Nxd2+",
        "2.13",
        "0:08:41",
        "??",
        "Blunder. Rc8 was best."
      ],
      [
        "Bxd2",
        "2.08",
        "0:06:18"
      ],
      [
        "Qb6",
        "1.98",
        "0:08:35"
      ],
      [
        "c3",
        "2.06",
        "0:05:35"
      ],
      [
        "a3",
        "2.05",
        "0:06:31"
      ],
      [
        "b4",
        "2.05",
        "0:05:29"
      ],
      [
        "e5",
        "2.51",
        "0:06:30"
      ],
      [
        "Bxg5",
        "2.73",
        "0:04:03"
      ],
      [
        "exd4",
        "2.66",
        "0:06:22"
      ],
      [
        "e5",
        "0.17",
        "0:03:53",
        "??",
        "Blunder. Qc4 was best."
      ],
      [
        "dxe5",
        "0.24",
        "0:06:00"
      ],
      [
        "Qc4",
        "0.04",
        "0:02:24"
      ],
      [
        "Qe6",
        "0.0",
        "0:04:23"
      ],
      [
        "Qb5+",
        "0.01",
        "0:02:24"
      ],
      [
        "Qc6",
        "-0.01",
        "0:04:14"
      ],
      [
        "Qxc6+",
        "-0.04",
        "0:02:22"
      ],
      [
        "Kxc6",
        "-0.01",
        "0:04:13"
      ],
      [
        "cxd4+",
        "-0.01",
        "0:02:21"
      ],
      [
        "Kd6",
        "0.0",
        "0:03:47"
      ],
      [
        "dxe5+",
        "0.01",
        "0:02:09"
      ],
      [
        "Bxe5",
        "-0.02",
        "0:03:45"
      ],
      [
        "Kc2",
        "-0.05",
        "0:02:02"
      ],
      [
        "Ng7",
        "-0.02",
        "0:01:53"
      ],
      [
        "Be3",
        "-0.05",
        "0:01:29"
      ],
      [
        "Ne6",
        "0.0",
        "0:01:25"
      ],
      [
        "Rd1+",
        "0.0",
        "0:31:46"
      ],
      [
        "Ke7",
        "0.02",
        "0:31:05"
      ],
      [
        "Rd3",
        "0.0",
        "0:29:23"
      ]
    ]
  },
  {
    "round": 10,
    "date": "2026-12-06",
    "dateLabel": "Dec 6, 2026",
    "white": "Gukesh Dommaraju",
    "black": "Javokhir Sindarov",
    "whiteShort": "Gukesh",
    "blackShort": "Sindarov",
    "whiteElo": 2710,
    "blackElo": 2782,
    "result": "1/2-1/2",
    "resultDisplay": "½–½",
    "winner": "draw",
    "scoreAfter": {
      "sindarov": 6.0,
      "gukesh": 4.0
    },
    "eco": "C42",
    "opening": "Petrov's Defense: Nimzowitsch Attack",
    "shortOpening": "Petrov · Nimzowitsch Attack",
    "movesCount": 43,
    "pliesCount": 85,
    "phase": "grinding-defense",
    "badge": "Exchange Sac Drama",
    "headline": "Gukesh sacrifices an exchange with 17.Ng5!, but Sindarov escapes again",
    "summary": "Needing a breakthrough with White, Gukesh launched a bold exchange sacrifice with 17.Ng5! against Sindarov's Petrov. Reaching +1.18 on move 24, Gukesh missed 25.a4! in rising time pressure as Sindarov survived a 43-move thriller.",
    "analysis": {
      "opening": "Facing Sindarov's trusty Petrov (5.Nc3 Nxc3 6.dxc3 Be7), Gukesh castled queenside and threw his h-pawn up the board (10.h4) to generate direct kingside play.",
      "turningPoint": "After 16...Bf6?!, Gukesh struck brilliantly with 17.Ng5! Bxd1 18.Rxd1, giving up the exchange to shatter Black's dark squares (19.Nxh7 Qxh4 20.Nxf6+ Qxf6 21.Rh1). Following 24...Re8 (+1.18), the precise 25.a4! would have kept Black tied down; instead 25.f4?! and 27.a4?! (missing 27.Bxc6) allowed Sindarov to evacuate his king to c7 and force a dramatic queen-and-rook draw on move 43.",
      "psychology": "Down to 1:00 at move 39, Gukesh watched his best winning chance of the first ten games slip away. Yet his fighting spirit showed he was finally breaking through Sindarov's shell — foreshadowing Game 11."
    },
    "keyMoments": [
      {
        "ply": 33,
        "label": "17.Ng5!",
        "tag": "Exchange Sac",
        "note": "Gukesh sacrifices the d1-rook to tear open Black's kingside and unleash his bishop pair."
      },
      {
        "ply": 37,
        "label": "19.Nxh7",
        "tag": "Full Attack",
        "note": "White strips Black's kingside shelter, forcing Black's king out to f8 after 21.Rh1."
      },
      {
        "ply": 48,
        "label": "24...Re8",
        "tag": "White's Peak (+1.18)",
        "note": "Gukesh reaches his highest evaluation of the match so far; 25.a4! would have preserved serious winning chances."
      },
      {
        "ply": 49,
        "label": "25.f4?!",
        "tag": "Slip",
        "note": "Choosing f4 over 25.a4 lets Black's king flee via Ke7–Kd7–Kc7, easing the bind."
      },
      {
        "ply": 85,
        "label": "43.Qxe8",
        "tag": "Draw Saved",
        "note": "A tactical liquidation ends in equality; Sindarov holds a 6.0–4.0 lead with four games left."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-10/NhfhTSep/nC4lSdLF",
    "moves": [
      [
        "e4",
        "0.18",
        "1:59:56"
      ],
      [
        "e5",
        "0.22",
        "1:59:54"
      ],
      [
        "Nf3",
        "0.18",
        "1:59:49"
      ],
      [
        "Nf6",
        "0.34",
        "1:59:49"
      ],
      [
        "Nxe5",
        "0.29",
        "1:59:42"
      ],
      [
        "d6",
        "0.3",
        "1:59:40"
      ],
      [
        "Nf3",
        "0.31",
        "1:59:37"
      ],
      [
        "Nxe4",
        "0.27",
        "1:59:35"
      ],
      [
        "Nc3",
        "0.17",
        "1:59:32"
      ],
      [
        "Nxc3",
        "0.24",
        "1:59:12"
      ],
      [
        "dxc3",
        "0.18",
        "1:59:26"
      ],
      [
        "Be7",
        "0.11",
        "1:58:51"
      ],
      [
        "Be3",
        "0.13",
        "1:59:20"
      ],
      [
        "Nc6",
        "0.21",
        "1:58:40"
      ],
      [
        "Qe2",
        "0.08",
        "1:57:03"
      ],
      [
        "O-O",
        "0.06",
        "1:54:19"
      ],
      [
        "O-O-O",
        "0.03",
        "1:56:57"
      ],
      [
        "Rb8",
        "0.04",
        "1:48:54"
      ],
      [
        "h4",
        "0.07",
        "1:33:55"
      ],
      [
        "Bg4",
        "0.12",
        "1:43:52"
      ],
      [
        "Qc4",
        "-0.06",
        "1:27:43"
      ],
      [
        "Qd7",
        "-0.1",
        "1:31:52"
      ],
      [
        "Qf4",
        "-0.3",
        "1:16:24"
      ],
      [
        "Qf5",
        "0.0",
        "1:21:32"
      ],
      [
        "Qg3",
        "0.05",
        "1:15:48"
      ],
      [
        "Bh5",
        "0.0",
        "1:19:50"
      ],
      [
        "Bd3",
        "0.06",
        "1:11:39"
      ],
      [
        "Qg4",
        "0.07",
        "1:19:35"
      ],
      [
        "Qh2",
        "0.06",
        "1:11:17"
      ],
      [
        "Qa4",
        "0.23",
        "1:15:56"
      ],
      [
        "Kb1",
        "0.14",
        "1:07:04"
      ],
      [
        "Bf6",
        "0.7",
        "1:14:51",
        "?!",
        "Inaccuracy. Rbe8 was best."
      ],
      [
        "Ng5",
        "0.44",
        "0:48:52"
      ],
      [
        "Bxd1",
        "0.5",
        "1:07:21"
      ],
      [
        "Rxd1",
        "0.38",
        "0:48:47"
      ],
      [
        "Rfe8",
        "0.43",
        "0:38:37"
      ],
      [
        "Nxh7",
        "0.5",
        "0:47:01"
      ],
      [
        "Qxh4",
        "0.36",
        "0:34:20"
      ],
      [
        "Nxf6+",
        "0.55",
        "0:46:22"
      ],
      [
        "Qxf6",
        "0.4",
        "0:34:19"
      ],
      [
        "Rh1",
        "0.45",
        "0:44:18"
      ],
      [
        "Kf8",
        "0.38",
        "0:32:07"
      ],
      [
        "Qg3",
        "0.4",
        "0:43:05"
      ],
      [
        "Rxe3",
        "0.44",
        "0:29:35"
      ],
      [
        "Qxe3",
        "0.67",
        "0:41:31"
      ],
      [
        "Qe5",
        "1.17",
        "0:28:14"
      ],
      [
        "Be4",
        "1.14",
        "0:36:24"
      ],
      [
        "Re8",
        "1.18",
        "0:22:34"
      ],
      [
        "f4",
        "0.55",
        "0:21:27",
        "?!",
        "Inaccuracy. a4 was best."
      ],
      [
        "Qe6",
        "0.8",
        "0:22:26"
      ],
      [
        "f5",
        "0.56",
        "0:15:10"
      ],
      [
        "Qe5",
        "1.09",
        "0:22:14"
      ],
      [
        "a4",
        "0.11",
        "0:14:57",
        "?!",
        "Inaccuracy. Bxc6 was best."
      ],
      [
        "Ke7",
        "0.2",
        "0:20:01"
      ],
      [
        "Qf3",
        "0.13",
        "0:13:14"
      ],
      [
        "Kd7",
        "0.05",
        "0:19:22"
      ],
      [
        "Bd5",
        "0.08",
        "0:13:12"
      ],
      [
        "Nd8",
        "0.26",
        "0:18:42"
      ],
      [
        "Bc4",
        "0.02",
        "0:08:43"
      ],
      [
        "c6",
        "0.07",
        "0:16:56"
      ],
      [
        "Bd3",
        "0.0",
        "0:08:30"
      ],
      [
        "Kc7",
        "0.05",
        "0:16:00"
      ],
      [
        "Qg4",
        "0.0",
        "0:08:26"
      ],
      [
        "d5",
        "0.14",
        "0:11:10"
      ],
      [
        "Rh7",
        "0.0",
        "0:07:45"
      ],
      [
        "c5",
        "0.0",
        "0:10:44"
      ],
      [
        "Ka2",
        "-0.32",
        "0:02:39"
      ],
      [
        "c4",
        "-0.36",
        "0:09:40"
      ],
      [
        "Bf1",
        "-0.54",
        "0:02:37"
      ],
      [
        "Qe4",
        "-0.59",
        "0:08:20"
      ],
      [
        "Qg3+",
        "-0.45",
        "0:02:19"
      ],
      [
        "Kd7",
        "-0.53",
        "0:05:06"
      ],
      [
        "Qf2",
        "-0.48",
        "0:01:47"
      ],
      [
        "Qe1",
        "-0.71",
        "0:04:16"
      ],
      [
        "Qf3",
        "-0.58",
        "0:01:31"
      ],
      [
        "Qd2",
        "0.0",
        "0:03:47",
        "?!",
        "Inaccuracy. Re5 was best."
      ],
      [
        "f6",
        "-0.1",
        "0:01:00"
      ],
      [
        "gxf6",
        "0.0",
        "0:02:01"
      ],
      [
        "Rh4",
        "-0.16",
        "0:30:48"
      ],
      [
        "Nc6",
        "0.0",
        "0:30:57"
      ],
      [
        "Qxf6",
        "0.0",
        "0:14:04"
      ],
      [
        "Qxc2",
        "0.0",
        "0:29:25"
      ],
      [
        "Qxf7+",
        "0.0",
        "0:14:30"
      ],
      [
        "Kd6",
        "0.0",
        "0:29:42"
      ],
      [
        "Qxe8",
        "0.0",
        "0:14:29"
      ]
    ]
  },
  {
    "round": 11,
    "date": "2026-12-07",
    "dateLabel": "Dec 7, 2026",
    "white": "Javokhir Sindarov",
    "black": "Gukesh Dommaraju",
    "whiteShort": "Sindarov",
    "blackShort": "Gukesh",
    "whiteElo": 2782,
    "blackElo": 2710,
    "result": "0-1",
    "resultDisplay": "0–1",
    "winner": "gukesh",
    "scoreAfter": {
      "sindarov": 6.0,
      "gukesh": 5.0
    },
    "eco": "A05",
    "opening": "King's Indian Attack",
    "shortOpening": "King's Indian Attack",
    "movesCount": 68,
    "pliesCount": 136,
    "phase": "late-drama",
    "badge": "Gukesh Strikes Back",
    "headline": "Gukesh grinds out a 68-move masterpiece to roar back into the match",
    "summary": "Facing elimination territory with Black, Gukesh outlasted Sindarov in a tense 68-move King's Indian Attack battle. When Sindarov blundered 54.Rc4?? in the rook endgame, Gukesh converted ruthlessly to close the gap to 6–5.",
    "analysis": {
      "opening": "Sindarov repeated his Game 5 weapon (1.Nf3 d5 2.g3), but this time Gukesh came armed with a combative 3...c6 4.d3 Bf5 and the bold kingside expansion 11...g5 14...h5, refusing to play passively.",
      "turningPoint": "After a razor-sharp middlegame where both players reached move 40 with under 2:10 left (Gukesh down to 0:42 on move 39!), Sindarov mistimed the queen trade with 42.Qxb7?! (-0.58). Still holding a defensible rook ending, Sindarov cracked on move 54 with 54.Rc4?? (-0.98 → -3.94, missing 54.Kf2!), handing Black an unstoppable passed a-pawn and active king infiltration (66...Kf3 68...Kf4).",
      "psychology": "Gukesh's first and only victory of the match sent electric energy into the Geneva hall. Suddenly trailing only 6–5 with White in Game 12, the defending champion seemed poised to level the match."
    },
    "keyMoments": [
      {
        "ply": 63,
        "label": "32.d4",
        "tag": "Central Break",
        "note": "Sindarov pushes d4–d5–d6 to create a menacing passed pawn, sparking huge complications."
      },
      {
        "ply": 83,
        "label": "42.Qxb7?!",
        "tag": "Endgame Edge",
        "note": "Instead of 42.Qe6, trading queens lets Black's king activate cleanly to e6."
      },
      {
        "ply": 107,
        "label": "54.Rc4??",
        "tag": "Decisive Blunder",
        "note": "Eval crashes from -0.98 to -3.94. White needed 54.Kf2; after 54...Rd5! Black wins the a-pawn race decisively."
      },
      {
        "ply": 132,
        "label": "66...Kf3",
        "tag": "King Invasion",
        "note": "Black's king marches in with the a3-pawn poised to queen."
      },
      {
        "ply": 136,
        "label": "68...Kf4",
        "tag": "Comeback Win",
        "note": "Sindarov resigns after 68 moves; Gukesh trims the deficit to 6.0–5.0!"
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-11/bAU22Apj/JCsNRDzc",
    "moves": [
      [
        "Nf3",
        "0.1",
        "1:59:56"
      ],
      [
        "d5",
        "0.18",
        "1:59:52"
      ],
      [
        "g3",
        "0.13",
        "1:59:51"
      ],
      [
        "Nf6",
        "0.1",
        "1:59:27"
      ],
      [
        "Bg2",
        "0.13",
        "1:59:38"
      ],
      [
        "c6",
        "0.25",
        "1:59:15"
      ],
      [
        "d3",
        "0.07",
        "1:50:31"
      ],
      [
        "Bf5",
        "0.18",
        "1:59:05"
      ],
      [
        "O-O",
        "0.26",
        "1:47:26"
      ],
      [
        "Nbd7",
        "0.33",
        "1:59:01"
      ],
      [
        "Nc3",
        "0.0",
        "1:43:45"
      ],
      [
        "h6",
        "0.34",
        "1:54:17"
      ],
      [
        "Qe1",
        "0.0",
        "1:34:20"
      ],
      [
        "e5",
        "0.0",
        "1:52:21"
      ],
      [
        "e4",
        "0.0",
        "1:33:47"
      ],
      [
        "dxe4",
        "0.0",
        "1:52:01"
      ],
      [
        "Nxe4",
        "-0.13",
        "1:33:03"
      ],
      [
        "Nxe4",
        "0.0",
        "1:50:20"
      ],
      [
        "dxe4",
        "-0.02",
        "1:32:56"
      ],
      [
        "Be6",
        "-0.02",
        "1:50:14"
      ],
      [
        "b3",
        "-0.04",
        "1:30:49"
      ],
      [
        "g5",
        "0.16",
        "1:35:50"
      ],
      [
        "Qc3",
        "0.09",
        "1:25:16"
      ],
      [
        "f6",
        "0.18",
        "1:30:36"
      ],
      [
        "Be3",
        "0.26",
        "1:24:00"
      ],
      [
        "Bd6",
        "0.18",
        "1:27:06"
      ],
      [
        "Ne1",
        "0.0",
        "1:10:24"
      ],
      [
        "h5",
        "0.0",
        "1:24:16"
      ],
      [
        "h3",
        "-0.15",
        "1:10:07"
      ],
      [
        "Bc7",
        "-0.03",
        "1:08:07"
      ],
      [
        "Nd3",
        "-0.12",
        "1:05:50"
      ],
      [
        "Bb6",
        "-0.03",
        "1:06:44"
      ],
      [
        "b4",
        "-0.16",
        "1:01:17"
      ],
      [
        "Bxe3",
        "-0.16",
        "0:59:17"
      ],
      [
        "fxe3",
        "-0.19",
        "0:59:23"
      ],
      [
        "Qe7",
        "-0.07",
        "0:59:11"
      ],
      [
        "a4",
        "-0.17",
        "0:55:13"
      ],
      [
        "O-O",
        "-0.13",
        "0:29:14"
      ],
      [
        "a5",
        "-0.15",
        "0:54:27"
      ],
      [
        "Rac8",
        "0.0",
        "0:27:51"
      ],
      [
        "Rfd1",
        "-0.3",
        "0:50:46"
      ],
      [
        "Rc7",
        "0.09",
        "0:25:48"
      ],
      [
        "Nc5",
        "0.0",
        "0:49:42"
      ],
      [
        "Nxc5",
        "0.0",
        "0:24:58"
      ],
      [
        "bxc5",
        "0.0",
        "0:49:36"
      ],
      [
        "Rd8",
        "0.0",
        "0:24:36"
      ],
      [
        "Rd3",
        "0.0",
        "0:49:16"
      ],
      [
        "Rcd7",
        "0.0",
        "0:22:33"
      ],
      [
        "Rad1",
        "0.0",
        "0:48:15"
      ],
      [
        "Kf8",
        "0.0",
        "0:21:44"
      ],
      [
        "Kh2",
        "0.0",
        "0:46:55"
      ],
      [
        "Kg7",
        "0.0",
        "0:19:28"
      ],
      [
        "Qb4",
        "0.0",
        "0:45:56"
      ],
      [
        "Rxd3",
        "0.12",
        "0:18:28"
      ],
      [
        "cxd3",
        "0.09",
        "0:45:23"
      ],
      [
        "Qc7",
        "0.0",
        "0:18:22"
      ],
      [
        "Rd2",
        "0.06",
        "0:42:42"
      ],
      [
        "Rd7",
        "0.14",
        "0:18:06"
      ],
      [
        "Kg1",
        "0.15",
        "0:33:20"
      ],
      [
        "Rf7",
        "0.07",
        "0:17:33"
      ],
      [
        "Qc3",
        "0.0",
        "0:31:52"
      ],
      [
        "b6",
        "0.0",
        "0:15:40"
      ],
      [
        "d4",
        "0.0",
        "0:30:47"
      ],
      [
        "bxc5",
        "0.0",
        "0:12:10"
      ],
      [
        "d5",
        "0.0",
        "0:30:32"
      ],
      [
        "cxd5",
        "0.0",
        "0:10:26"
      ],
      [
        "exd5",
        "0.0",
        "0:30:27"
      ],
      [
        "Bd7",
        "0.0",
        "0:09:21"
      ],
      [
        "d6",
        "0.0",
        "0:28:46"
      ],
      [
        "Qc8",
        "0.0",
        "0:08:49"
      ],
      [
        "Bd5",
        "0.0",
        "0:13:55"
      ],
      [
        "Be6",
        "0.0",
        "0:08:19"
      ],
      [
        "Qc4",
        "-0.04",
        "0:12:33"
      ],
      [
        "Bxd5",
        "-0.01",
        "0:08:14"
      ],
      [
        "Qxd5",
        "-0.26",
        "0:12:30"
      ],
      [
        "Rd7",
        "0.0",
        "0:06:14"
      ],
      [
        "g4",
        "-0.09",
        "0:02:09"
      ],
      [
        "hxg4",
        "0.0",
        "0:00:42"
      ],
      [
        "hxg4",
        "0.0",
        "0:32:17"
      ],
      [
        "c4",
        "0.0",
        "0:30:59"
      ],
      [
        "Rh2",
        "0.0",
        "0:20:00"
      ],
      [
        "Qb7",
        "0.0",
        "0:05:15"
      ],
      [
        "Qxb7",
        "-0.58",
        "0:14:43",
        "?!",
        "Inaccuracy. Qe6 was best."
      ],
      [
        "Rxb7",
        "-0.67",
        "0:05:44"
      ],
      [
        "Rc2",
        "-0.74",
        "0:14:19"
      ],
      [
        "Kf7",
        "-0.81",
        "0:05:08"
      ],
      [
        "Rxc4",
        "-0.43",
        "0:14:18"
      ],
      [
        "Ke6",
        "-0.38",
        "0:05:35"
      ],
      [
        "Rc6",
        "-0.55",
        "0:11:47"
      ],
      [
        "Rd7",
        "-0.61",
        "0:05:15"
      ],
      [
        "Kf2",
        "-0.67",
        "0:12:08"
      ],
      [
        "Rxd6",
        "-0.47",
        "0:05:20"
      ],
      [
        "Rc5",
        "-0.53",
        "0:12:32"
      ],
      [
        "Rd5",
        "-0.61",
        "0:03:00"
      ],
      [
        "Rc6+",
        "-0.6",
        "0:12:57"
      ],
      [
        "Rd6",
        "-0.58",
        "0:03:27"
      ],
      [
        "Rc5",
        "-0.24",
        "0:13:24"
      ],
      [
        "e4",
        "-0.27",
        "0:03:19"
      ],
      [
        "Ke2",
        "-0.37",
        "0:12:51"
      ],
      [
        "a6",
        "0.0",
        "0:03:16"
      ],
      [
        "Ke1",
        "-0.49",
        "0:07:33"
      ],
      [
        "Rd5",
        "0.0",
        "0:03:35"
      ],
      [
        "Rc6+",
        "0.0",
        "0:07:57"
      ],
      [
        "Rd6",
        "-0.12",
        "0:04:02"
      ],
      [
        "Rc5",
        "-0.88",
        "0:08:24",
        "?!",
        "Inaccuracy. Rc8 was best."
      ],
      [
        "Kd7",
        "-0.98",
        "0:04:21"
      ],
      [
        "Rc4",
        "-3.94",
        "0:08:40",
        "??",
        "Blunder. Kf2 was best."
      ],
      [
        "Rd5",
        "-3.94",
        "0:03:30"
      ],
      [
        "Rxe4",
        "-3.99",
        "0:09:03"
      ],
      [
        "Rxa5",
        "-2.89",
        "0:03:55"
      ],
      [
        "Rd4+",
        "-4.59",
        "0:09:26",
        "?",
        "Mistake. Ke2 was best."
      ],
      [
        "Kc6",
        "-4.38",
        "0:02:56"
      ],
      [
        "e4",
        "-4.44",
        "0:06:34"
      ],
      [
        "Ra2",
        "-4.28",
        "0:03:10"
      ],
      [
        "Kf1",
        "-5.6",
        "0:06:37",
        "?!",
        "Inaccuracy. Kd1 was best."
      ],
      [
        "a5",
        "-5.47",
        "0:01:37"
      ],
      [
        "Rc4+",
        "-6.61",
        "0:02:14"
      ],
      [
        "Kd6",
        "-5.63",
        "0:01:19"
      ],
      [
        "Rd4+",
        "-6.5",
        "0:02:43"
      ],
      [
        "Kc6",
        "-5.41",
        "0:01:26"
      ],
      [
        "Rc4+",
        "-6.45",
        "0:00:58"
      ],
      [
        "Kd6",
        "-6.91",
        "0:01:26"
      ],
      [
        "Rd4+",
        "-6.66",
        "0:01:23"
      ],
      [
        "Ke5",
        "-6.69",
        "0:01:52"
      ],
      [
        "Rd5+",
        "-7.08",
        "0:01:51"
      ],
      [
        "Kxe4",
        "-6.7",
        "0:02:08"
      ],
      [
        "Rf5",
        "-8.83",
        "0:02:17"
      ],
      [
        "a4",
        "-8.27",
        "0:02:17"
      ],
      [
        "Rxf6",
        "-11.1",
        "0:02:00"
      ],
      [
        "a3",
        "-10.98",
        "0:02:27"
      ],
      [
        "Ra6",
        "-10.83",
        "0:01:15"
      ],
      [
        "Kf3",
        "-7.53",
        "0:02:51"
      ],
      [
        "Kg1",
        "-89.34",
        "0:01:39",
        "?!",
        "Inaccuracy. Ke1 was best."
      ],
      [
        "Kxg4",
        "-14.58",
        "0:03:02"
      ],
      [
        "Ra5",
        "-13.01",
        "0:01:58"
      ],
      [
        "Kf4",
        "-12.2",
        "0:03:16"
      ]
    ]
  },
  {
    "round": 12,
    "date": "2026-12-08",
    "dateLabel": "Dec 8, 2026",
    "white": "Gukesh Dommaraju",
    "black": "Javokhir Sindarov",
    "whiteShort": "Gukesh",
    "blackShort": "Sindarov",
    "whiteElo": 2710,
    "blackElo": 2782,
    "result": "0-1",
    "resultDisplay": "0–1",
    "winner": "sindarov",
    "scoreAfter": {
      "sindarov": 7.0,
      "gukesh": 5.0
    },
    "eco": "C42",
    "opening": "Petrov's Defense: Nimzowitsch Attack",
    "shortOpening": "Petrov · Nimzowitsch Attack",
    "movesCount": 33,
    "pliesCount": 66,
    "phase": "late-drama",
    "badge": "Birthday 33...Qe2+!",
    "headline": "Sindarov's 21st-birthday queen sacrifice 33...Qe2+! puts him on match point",
    "summary": "Playing on his 21st birthday right after his first loss, Sindarov absorbed Gukesh's ambitious 8.Qd5 Petrov attack, punished 26.Kd2??, and delivered the breathtaking queen sacrifice 33...Qe2+! to surge ahead 7–5.",
    "analysis": {
      "opening": "Riding momentum from Game 11 and desperate to equalize the match, Gukesh pressed with the aggressive novelty 8.Qd5 against Sindarov's 6...Nc6 7...Bf5 Petrov setup. Sindarov replied with calm perfection (8...Qd7, 13...O-O-O), neutralizing White's early initiative.",
      "turningPoint": "Unwilling to accept equality, Gukesh overpushed on the kingside (21.g4) and abandoned the e-file with 23.Reg1. Then came the fateful king walk: 25.Kc1?! and 26.Kd2?? (-0.61 → -2.44, instead of 26.Kb1), leaving White's monarch stranded in the center. After 31.Rg7? and 32.Qg2?? (-7.75), Black smashed through with 32...c5! and crowned his 21st birthday with the immortal queen sacrifice 33...Qe2+! (if 34.Bxe2 Rxe2+ leads to forced mate or ruinous losses).",
      "psychology": "Just like classic world championship swings of the past, a player trying to press immediately after a comeback win overextended — and Sindarov's cold-blooded counterpunch on his 21st birthday virtually decided the championship at 7–5."
    },
    "keyMoments": [
      {
        "ply": 15,
        "label": "8.Qd5",
        "tag": "Ambitious Push",
        "note": "Gukesh aims straight for the throat with White, trying to level the match score at 6–6."
      },
      {
        "ply": 45,
        "label": "23.Reg1",
        "tag": "Losing the Thread",
        "note": "White voluntarily concedes the open e-file in pursuit of a kingside attack that isn't there."
      },
      {
        "ply": 51,
        "label": "26.Kd2??",
        "tag": "Fatal King Walk",
        "note": "Eval drops from -0.61 to -2.44 (26.Kb1 was mandatory). White's king steps straight into Black's bishop and rook crossfire."
      },
      {
        "ply": 63,
        "label": "32.Qg2??",
        "tag": "Collapse",
        "note": "Missing 32.b4, White allows the crushing pawn break 32...c5!."
      },
      {
        "ply": 66,
        "label": "33...Qe2+!",
        "tag": "Birthday Brilliancy",
        "note": "An unforgettable queen sacrifice on Sindarov's 21st birthday! Gukesh resigns immediately — Sindarov leads 7.0–5.0."
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-12/vRbnvNEi/AiVxfFne",
    "moves": [
      [
        "e4",
        "0.18",
        "1:59:56"
      ],
      [
        "e5",
        "0.22",
        "1:59:55"
      ],
      [
        "Nf3",
        "0.18",
        "1:59:49"
      ],
      [
        "Nf6",
        "0.34",
        "1:59:50"
      ],
      [
        "Nxe5",
        "0.29",
        "1:59:44"
      ],
      [
        "d6",
        "0.3",
        "1:59:44"
      ],
      [
        "Nf3",
        "0.31",
        "1:59:38"
      ],
      [
        "Nxe4",
        "0.27",
        "1:59:39"
      ],
      [
        "Nc3",
        "0.17",
        "1:59:34"
      ],
      [
        "Nxc3",
        "0.24",
        "1:59:34"
      ],
      [
        "dxc3",
        "0.18",
        "1:59:29"
      ],
      [
        "Nc6",
        "0.13",
        "1:59:23"
      ],
      [
        "Be3",
        "0.24",
        "1:57:35"
      ],
      [
        "Bf5",
        "0.18",
        "1:59:13"
      ],
      [
        "Qd5",
        "0.29",
        "1:53:14"
      ],
      [
        "Qd7",
        "0.21",
        "1:58:26"
      ],
      [
        "O-O-O",
        "0.21",
        "1:52:27"
      ],
      [
        "Be7",
        "0.29",
        "1:53:00"
      ],
      [
        "h4",
        "0.17",
        "1:50:56"
      ],
      [
        "a6",
        "0.23",
        "1:41:21"
      ],
      [
        "Kb1",
        "0.13",
        "1:30:51"
      ],
      [
        "h6",
        "0.18",
        "1:36:46"
      ],
      [
        "Re1",
        "0.07",
        "1:28:32"
      ],
      [
        "Be6",
        "0.07",
        "1:34:55"
      ],
      [
        "Qd2",
        "0.0",
        "1:26:42"
      ],
      [
        "O-O-O",
        "0.13",
        "1:33:32"
      ],
      [
        "Nd4",
        "0.0",
        "1:17:46"
      ],
      [
        "Nxd4",
        "0.0",
        "1:33:13"
      ],
      [
        "Bxd4",
        "0.0",
        "1:17:36"
      ],
      [
        "Rhg8",
        "0.0",
        "1:31:56"
      ],
      [
        "c4",
        "0.0",
        "1:15:41"
      ],
      [
        "h5",
        "0.0",
        "1:28:00"
      ],
      [
        "b3",
        "0.0",
        "1:04:50"
      ],
      [
        "g6",
        "0.07",
        "1:27:03"
      ],
      [
        "f3",
        "0.0",
        "1:01:07"
      ],
      [
        "Rde8",
        "0.0",
        "1:26:01"
      ],
      [
        "Qf2",
        "0.0",
        "0:54:49"
      ],
      [
        "Kb8",
        "0.0",
        "1:19:23"
      ],
      [
        "Be2",
        "0.0",
        "0:52:03"
      ],
      [
        "Qd8",
        "0.0",
        "1:14:48"
      ],
      [
        "g4",
        "0.0",
        "0:43:40"
      ],
      [
        "Bf6",
        "0.0",
        "1:14:06"
      ],
      [
        "Bd3",
        "0.0",
        "0:35:40"
      ],
      [
        "Bd7",
        "0.0",
        "1:09:01"
      ],
      [
        "Reg1",
        "-0.14",
        "0:35:34"
      ],
      [
        "Bc6",
        "-0.23",
        "1:04:09"
      ],
      [
        "Rh3",
        "-0.2",
        "0:35:24"
      ],
      [
        "Qe7",
        "-0.08",
        "1:02:09"
      ],
      [
        "Kc1",
        "-0.65",
        "0:31:27",
        "?!",
        "Inaccuracy. g5 was best."
      ],
      [
        "Qe6",
        "-0.61",
        "0:59:31"
      ],
      [
        "Kd2",
        "-2.44",
        "0:24:33",
        "??",
        "Blunder. Kb1 was best."
      ],
      [
        "Be5",
        "-2.57",
        "0:57:47"
      ],
      [
        "c3",
        "-2.58",
        "0:22:14"
      ],
      [
        "Bf4+",
        "-1.88",
        "0:52:19",
        "?!",
        "Inaccuracy. hxg4 was best."
      ],
      [
        "Kc2",
        "-1.78",
        "0:21:51"
      ],
      [
        "Re7",
        "-1.86",
        "0:52:03"
      ],
      [
        "Rhh1",
        "-1.99",
        "0:16:59"
      ],
      [
        "Rge8",
        "-2.04",
        "0:46:59"
      ],
      [
        "gxh5",
        "-1.88",
        "0:14:19"
      ],
      [
        "gxh5",
        "-1.84",
        "0:46:41"
      ],
      [
        "Rg7",
        "-3.88",
        "0:13:45",
        "?",
        "Mistake. Ba7+ was best."
      ],
      [
        "Bd7",
        "-3.37",
        "0:36:52"
      ],
      [
        "Qg2",
        "-7.75",
        "0:07:55",
        "??",
        "Blunder. b4 was best."
      ],
      [
        "c5",
        "-7.46",
        "0:36:08"
      ],
      [
        "Bf2",
        "-9.02",
        "0:07:45"
      ],
      [
        "Qe2+",
        "-8.87",
        "0:31:24"
      ]
    ]
  },
  {
    "round": 13,
    "date": "2026-12-10",
    "dateLabel": "Dec 10, 2026",
    "white": "Javokhir Sindarov",
    "black": "Gukesh Dommaraju",
    "whiteShort": "Sindarov",
    "blackShort": "Gukesh",
    "whiteElo": 2782,
    "blackElo": 2710,
    "result": "1/2-1/2",
    "resultDisplay": "½–½",
    "winner": "draw",
    "scoreAfter": {
      "sindarov": 7.5,
      "gukesh": 5.5
    },
    "eco": "B22",
    "opening": "Sicilian Defense: Alapin Variation",
    "shortOpening": "Sicilian · Alapin Variation",
    "movesCount": 69,
    "pliesCount": 137,
    "phase": "late-drama",
    "badge": "Title Clincher",
    "headline": "Five hours of iron defense: Sindarov draws Game 13 to become 19th World Champion",
    "summary": "Needing only half a point with White, Sindarov met Gukesh's must-win Sicilian with the Alapin. Gukesh fought relentlessly for 69 moves and even promoted a d-pawn, but Sindarov's tactical defense (48.Nd8!) secured the draw and the 7.5–5.5 world title.",
    "analysis": {
      "opening": "In a do-or-die Black game, Gukesh abandoned his Berlin and Petrov for the fighting Sicilian Defense. Sindarov responded practically with the Alapin (2.c3 Nf6 3.e5 Nd5), steering into a structured middlegame where 18.Qe2?! gave Gukesh active counterplay and a slight edge (-0.57).",
      "turningPoint": "Gukesh pressed for over five hours, sacrificing material to push his passed d-pawn all the way to promotion (45...d4 47...d3 49...d2 54...d1=Q). Sindarov defended like a fortress with razor-sharp counterplay — 43.Qb5! 45.Qd7! and the crucial knight leap 48.Nd8! — forcing Black to concede counter-chances. After Sindarov's sole late scare 55.Nxg5+?! (-0.83, instead of 55.Qxd1), Gukesh's 56...Qe4+?! (missing the tenacious 56...Bf8!) allowed White to consolidate and force a queen-endgame perpetual on move 69.",
      "psychology": "When 69.Kf2 sealed the threefold repetition, 21-year-old Javokhir Sindarov became the 19th undisputed World Chess Champion with a game to spare (7.5–5.5), capping the youngest World Championship match in chess history."
    },
    "keyMoments": [
      {
        "ply": 35,
        "label": "18.Qe2?!",
        "tag": "Black's Hope",
        "note": "White's slight inaccuracy (-0.57) gives Gukesh the fighting imbalances he desperately needs with Black."
      },
      {
        "ply": 85,
        "label": "43.Qb5",
        "tag": "Counterplay",
        "note": "With the championship on the line, Sindarov activates his queen to keep Black's king tethered."
      },
      {
        "ply": 95,
        "label": "48.Nd8!",
        "tag": "Iron Defense",
        "note": "A clutch defensive resource neutralizing Black's advancing d-pawn just as it reaches d2."
      },
      {
        "ply": 108,
        "label": "54...d1=Q",
        "tag": "Queen Promotion",
        "note": "Gukesh promotes his passed pawn in a final bid to break White's fortress."
      },
      {
        "ply": 109,
        "label": "55.Nxg5+?!",
        "tag": "Last Scare",
        "note": "White briefly slips (-0.83; 55.Qxd1 was cleanest), but after 56...Qe4+?! (missing 56...Bf8!) White consolidates."
      },
      {
        "ply": 137,
        "label": "69.Kf2",
        "tag": "Coronation!",
        "note": "Perpetual check seals the 69-move draw and a 7.5–5.5 victory — Javokhir Sindarov is the 19th World Chess Champion!"
      }
    ],
    "lichessUrl": "https://lichess.org/broadcast/fide-world-chess-championship-2026/game-13/S4C6oJ1k/KZhwFyVX",
    "moves": [
      [
        "e4",
        "0.18",
        "1:59:58"
      ],
      [
        "c5",
        "0.32",
        "1:59:54"
      ],
      [
        "c3",
        "0.0",
        "1:59:53"
      ],
      [
        "Nf6",
        "0.02",
        "1:59:47"
      ],
      [
        "e5",
        "0.07",
        "1:59:41"
      ],
      [
        "Nd5",
        "0.07",
        "1:59:40"
      ],
      [
        "Nf3",
        "0.09",
        "1:58:33"
      ],
      [
        "Nc6",
        "0.11",
        "1:59:34"
      ],
      [
        "d4",
        "0.0",
        "1:58:28"
      ],
      [
        "d6",
        "0.18",
        "1:59:28"
      ],
      [
        "Bc4",
        "0.08",
        "1:55:53"
      ],
      [
        "Nb6",
        "0.06",
        "1:59:20"
      ],
      [
        "Bb5",
        "0.0",
        "1:55:42"
      ],
      [
        "cxd4",
        "0.03",
        "1:59:13"
      ],
      [
        "cxd4",
        "-0.03",
        "1:55:32"
      ],
      [
        "a6",
        "0.24",
        "1:59:07"
      ],
      [
        "Bxc6+",
        "0.33",
        "1:54:06"
      ],
      [
        "bxc6",
        "0.36",
        "1:59:01"
      ],
      [
        "O-O",
        "0.39",
        "1:52:49"
      ],
      [
        "Bg4",
        "0.36",
        "1:58:57"
      ],
      [
        "h3",
        "0.26",
        "1:50:31"
      ],
      [
        "Bh5",
        "0.3",
        "1:58:51"
      ],
      [
        "Nc3",
        "0.12",
        "1:43:53"
      ],
      [
        "e6",
        "0.12",
        "1:57:54"
      ],
      [
        "Ne4",
        "0.12",
        "1:36:30"
      ],
      [
        "d5",
        "0.52",
        "1:50:02"
      ],
      [
        "Ng3",
        "0.3",
        "1:35:56"
      ],
      [
        "Bg6",
        "0.42",
        "1:48:32"
      ],
      [
        "Bg5",
        "0.49",
        "1:32:53"
      ],
      [
        "Qd7",
        "0.34",
        "1:40:58"
      ],
      [
        "Rc1",
        "0.0",
        "1:32:23"
      ],
      [
        "h6",
        "0.0",
        "1:40:30"
      ],
      [
        "Be3",
        "0.0",
        "1:22:50"
      ],
      [
        "Nc4",
        "0.0",
        "1:38:58"
      ],
      [
        "Qe2",
        "-0.57",
        "1:21:46",
        "?!",
        "Inaccuracy. Nh4 was best."
      ],
      [
        "Be7",
        "-0.67",
        "1:37:57"
      ],
      [
        "b3",
        "-0.66",
        "1:04:00"
      ],
      [
        "Nxe3",
        "-0.62",
        "1:37:33"
      ],
      [
        "Qxe3",
        "-0.52",
        "1:03:47"
      ],
      [
        "O-O",
        "-0.58",
        "1:36:54"
      ],
      [
        "Ne2",
        "-0.53",
        "1:03:24"
      ],
      [
        "Rfc8",
        "-0.56",
        "1:24:23"
      ],
      [
        "Nf4",
        "-0.48",
        "1:02:57"
      ],
      [
        "Bh7",
        "-0.57",
        "1:23:47"
      ],
      [
        "Nd3",
        "-0.41",
        "0:56:07"
      ],
      [
        "Bxd3",
        "-0.38",
        "1:20:21"
      ],
      [
        "Qxd3",
        "-0.47",
        "0:56:05"
      ],
      [
        "c5",
        "-0.5",
        "1:19:42"
      ],
      [
        "dxc5",
        "-0.48",
        "0:55:42"
      ],
      [
        "Bxc5",
        "-0.54",
        "1:19:37"
      ],
      [
        "Rc2",
        "-0.56",
        "0:50:52"
      ],
      [
        "Ba3",
        "-0.51",
        "1:14:13"
      ],
      [
        "Rxc8+",
        "-0.37",
        "0:47:12"
      ],
      [
        "Qxc8",
        "-0.46",
        "1:14:08"
      ],
      [
        "g4",
        "-0.7",
        "0:43:54"
      ],
      [
        "g6",
        "-0.57",
        "0:34:20"
      ],
      [
        "Re1",
        "-0.69",
        "0:38:31"
      ],
      [
        "a5",
        "-0.35",
        "0:26:20"
      ],
      [
        "Kg2",
        "-0.61",
        "0:31:41"
      ],
      [
        "Bf8",
        "-0.5",
        "0:18:02"
      ],
      [
        "Re2",
        "-0.39",
        "0:29:26"
      ],
      [
        "Ra7",
        "-0.41",
        "0:17:25"
      ],
      [
        "Rc2",
        "-0.32",
        "0:28:18"
      ],
      [
        "Rc7",
        "-0.37",
        "0:17:21"
      ],
      [
        "Rxc7",
        "-0.32",
        "0:25:40"
      ],
      [
        "Qxc7",
        "-0.2",
        "0:17:20"
      ],
      [
        "Qb5",
        "-0.27",
        "0:24:53"
      ],
      [
        "Bb4",
        "-0.28",
        "0:16:20"
      ],
      [
        "Qe2",
        "-0.36",
        "0:21:53"
      ],
      [
        "Kg7",
        "-0.5",
        "0:15:18"
      ],
      [
        "Nd4",
        "-0.5",
        "0:20:13"
      ],
      [
        "g5",
        "-0.19",
        "0:10:39"
      ],
      [
        "Nb5",
        "-0.07",
        "0:08:38"
      ],
      [
        "Qc6",
        "-0.08",
        "0:07:44"
      ],
      [
        "a4",
        "-0.08",
        "0:08:02"
      ],
      [
        "Kg8",
        "-0.05",
        "0:06:03"
      ],
      [
        "Qf3",
        "-0.14",
        "0:07:46"
      ],
      [
        "Bf8",
        "-0.03",
        "0:05:29"
      ],
      [
        "Qe3",
        "-0.07",
        "0:36:35"
      ],
      [
        "Bg7",
        "0.0",
        "0:33:52"
      ],
      [
        "Nd6",
        "-0.07",
        "0:31:49"
      ],
      [
        "Qc7",
        "0.0",
        "0:28:13"
      ],
      [
        "Qe2",
        "0.0",
        "0:29:53"
      ],
      [
        "Qc3",
        "0.0",
        "0:16:09"
      ],
      [
        "Qb5",
        "0.0",
        "0:23:17"
      ],
      [
        "Qxe5",
        "0.0",
        "0:16:24"
      ],
      [
        "Qe8+",
        "0.0",
        "0:23:43"
      ],
      [
        "Kh7",
        "0.0",
        "0:16:51"
      ],
      [
        "Qd7",
        "0.0",
        "0:24:07"
      ],
      [
        "d4",
        "0.0",
        "0:14:03"
      ],
      [
        "Nxf7",
        "0.0",
        "0:23:12"
      ],
      [
        "Qe4+",
        "0.0",
        "0:14:25"
      ],
      [
        "Kg1",
        "0.0",
        "0:23:04"
      ],
      [
        "d3",
        "0.0",
        "0:11:03"
      ],
      [
        "Nd8",
        "0.0",
        "0:22:18"
      ],
      [
        "Qe1+",
        "0.0",
        "0:10:04"
      ],
      [
        "Kg2",
        "0.0",
        "0:22:13"
      ],
      [
        "d2",
        "0.0",
        "0:09:44"
      ],
      [
        "Nxe6",
        "0.0",
        "0:22:07"
      ],
      [
        "Qe4+",
        "0.0",
        "0:09:47"
      ],
      [
        "Kh2",
        "0.0",
        "0:18:01"
      ],
      [
        "Qe5+",
        "0.0",
        "0:10:12"
      ],
      [
        "Kg2",
        "0.0",
        "0:18:27"
      ],
      [
        "Qe4+",
        "0.0",
        "0:09:41"
      ],
      [
        "Kh2",
        "0.0",
        "0:18:48"
      ],
      [
        "Qe5+",
        "0.0",
        "0:10:10"
      ],
      [
        "Kg2",
        "0.0",
        "0:19:11"
      ],
      [
        "d1=Q",
        "0.0",
        "0:10:34"
      ],
      [
        "Nxg5+",
        "-0.83",
        "0:19:21",
        "?!",
        "Inaccuracy. Qxd1 was best."
      ],
      [
        "hxg5",
        "-0.85",
        "0:10:59"
      ],
      [
        "Qxd1",
        "-0.86",
        "0:19:46"
      ],
      [
        "Qe4+",
        "-0.26",
        "0:11:17",
        "?!",
        "Inaccuracy. Bf8 was best."
      ],
      [
        "f3",
        "-0.08",
        "0:18:26"
      ],
      [
        "Qd4",
        "0.0",
        "0:10:54"
      ],
      [
        "Qc2+",
        "-0.32",
        "0:17:12"
      ],
      [
        "Kh6",
        "0.0",
        "0:11:14"
      ],
      [
        "h4",
        "0.0",
        "0:13:38"
      ],
      [
        "gxh4",
        "0.0",
        "0:10:56"
      ],
      [
        "Qc1+",
        "0.0",
        "0:12:26"
      ],
      [
        "Kh7",
        "0.0",
        "0:10:30"
      ],
      [
        "Qg5",
        "0.0",
        "0:12:20"
      ],
      [
        "Bf6",
        "0.0",
        "0:07:07"
      ],
      [
        "Qxa5",
        "0.0",
        "0:11:36"
      ],
      [
        "Be5",
        "0.0",
        "0:06:49"
      ],
      [
        "Qe1",
        "0.0",
        "0:04:50"
      ],
      [
        "Qb2+",
        "0.0",
        "0:07:15"
      ],
      [
        "Kf1",
        "0.0",
        "0:05:17"
      ],
      [
        "Qh2",
        "0.0",
        "0:06:31"
      ],
      [
        "Qe4+",
        "0.0",
        "0:04:38"
      ],
      [
        "Kg7",
        "0.0",
        "0:06:43"
      ],
      [
        "f4",
        "0.0",
        "0:05:02"
      ],
      [
        "Qh3+",
        "0.0",
        "0:03:55"
      ],
      [
        "Kf2",
        "0.0",
        "0:03:41"
      ],
      [
        "Qg3+",
        "0.0",
        "0:03:48"
      ],
      [
        "Kf1",
        "-0.01",
        "0:04:09"
      ],
      [
        "Qh3+",
        "0.0",
        "0:02:20"
      ],
      [
        "Kf2",
        "0.0",
        "0:04:34"
      ]
    ]
  }
];
