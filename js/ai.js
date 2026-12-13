// Pure ES Module — Chess AI Engine (Negamax, Alpha-Beta, Quiescence, Tapered PST, Opening Book)
// Zero DOM dependencies.

import {
  WHITE,
  BLACK,
  PAWN,
  KNIGHT,
  BISHOP,
  ROOK,
  QUEEN,
  KING,
  STARTING_FEN,
  PIECE_VALUES,
  oppositeColor,
  moveToUci
} from './engine.js';

export const MATE_SCORE = 30000;
export const MATE_THRESHOLD = 29000;

export const DIFFICULTY_ORDER = Object.freeze(['beginner', 'casual', 'club', 'tactical', 'master']);

export const DIFFICULTIES = Object.freeze({
  beginner: Object.freeze({
    id: 'beginner',
    label: 'Beginner',
    elo: '~600',
    description: 'Relaxed & forgiving — great for learning and practicing fundamentals.',
    depth: 1,
    quiescenceDepth: 1,
    timeLimitMs: 140,
    noiseCp: 160,
    suboptimalChance: 0.62,
    bookChance: 0.2,
    thinkDelayMs: Object.freeze([750, 1050])
  }),
  casual: Object.freeze({
    id: 'casual',
    label: 'Casual',
    elo: '~1000',
    description: 'Approachable everyday play that spots obvious threats.',
    depth: 2,
    quiescenceDepth: 2,
    timeLimitMs: 220,
    noiseCp: 45,
    suboptimalChance: 0.32,
    bookChance: 0.7,
    thinkDelayMs: Object.freeze([800, 1150])
  }),
  club: Object.freeze({
    id: 'club',
    label: 'Club',
    elo: '~1500',
    description: 'Solid opening theory and tactical awareness.',
    depth: 3,
    quiescenceDepth: 4,
    timeLimitMs: 380,
    noiseCp: 10,
    suboptimalChance: 0.08,
    bookChance: 0.9,
    thinkDelayMs: Object.freeze([850, 1200])
  }),
  tactical: Object.freeze({
    id: 'tactical',
    label: 'Tactical',
    elo: '~1850',
    description: 'Sharp calculation that punishes inaccuracies and hanging pieces.',
    depth: 4,
    quiescenceDepth: 6,
    timeLimitMs: 550,
    noiseCp: 0,
    suboptimalChance: 0,
    bookChance: 1.0,
    thinkDelayMs: Object.freeze([900, 1250])
  }),
  master: Object.freeze({
    id: 'master',
    label: 'Master',
    elo: '~2100',
    description: 'Deep search, strong endgame technique, and relentless precision.',
    depth: 5,
    quiescenceDepth: 7,
    timeLimitMs: 800,
    noiseCp: 0,
    suboptimalChance: 0,
    bookChance: 1.0,
    thinkDelayMs: Object.freeze([950, 1350])
  })
});

// Curated opening book lines (UCI sequences + ECO + name + concise strategic plan)
export const OPENING_LINES = [
  // King's Pawn Openings
  { eco: 'B00', name: "King's Pawn Opening", moves: ['e2e4'], plan: 'Seizes central space and opens diagonals for the queen and light-squared bishop.' },
  { eco: 'C20', name: 'Open Game', moves: ['e2e4', 'e7e5'], plan: 'Classical symmetrical fight for the center with rapid piece development.' },
  { eco: 'C40', name: "King's Knight Opening", moves: ['e2e4', 'e7e5', 'g1f3'], plan: 'Develops the knight with tempo, attacking Black’s e5 pawn.' },
  { eco: 'C42', name: "Petrov's Defense", moves: ['e2e4', 'e7e5', 'g1f3', 'g8f6'], plan: 'Solid counterattacking response mirroring White’s threat on the central pawn.' },
  { eco: 'C42', name: "Petrov's Defense: Classical", moves: ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6', 'e5f3', 'f6e4'], plan: 'Balances central pawn tension with symmetrical development.' },
  { eco: 'C44', name: 'Scotch Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4'], plan: 'Immediately challenges Black’s e5 stronghold to open lines for White’s pieces.' },
  { eco: 'C45', name: 'Scotch Game: Classical', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4', 'f8c5'], plan: 'Active piece play around the open central files.' },
  { eco: 'C47', name: 'Four Knights Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'b1c3', 'g8f6'], plan: 'Sound classical development of all four knights toward the center.' },
  { eco: 'C50', name: 'Italian Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'], plan: 'Targets the vulnerable f7 square while preparing rapid kingside castling.' },
  { eco: 'C50', name: 'Italian Game: Giuoco Piano', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'], plan: 'Balanced positional battle with plans for c3 and d4.' },
  { eco: 'C53', name: 'Italian Game: Giuoco Pianissimo', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'd2d3', 'g8f6', 'c2c3', 'd7d6'], plan: 'Slow, strategic maneuvering to build a strong pawn center and kingside attack.' },
  { eco: 'C54', name: 'Italian Game: Classical Center', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d4'], plan: 'Strikes directly in the center to claim space and open diagonals.' },
  { eco: 'C55', name: 'Italian Game: Two Knights Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6'], plan: 'Active counterattack on White’s e4 pawn, inviting sharp tactical play.' },
  { eco: 'C60', name: 'Ruy Lopez (Spanish Opening)', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'], plan: 'Applies long-term pressure on the defender of e5 and builds a classical center.' },
  { eco: 'C70', name: 'Ruy Lopez: Morphy Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4'], plan: 'Black asks the bishop to declare its intentions while maintaining flexibility.' },
  { eco: 'C78', name: 'Ruy Lopez: Closed Morphy', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7'], plan: 'Deep strategic struggle: White prepares Re1, c3, d4 while Black fortifies e5.' },
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6'], plan: 'Ultra-solid counterattack on e4 favored at the highest grandmaster level.' },
  { eco: 'C25', name: 'Vienna Game', moves: ['e2e4', 'e7e5', 'b1c3'], plan: 'Defends e4 flexibly while keeping the option of an aggressive f2-f4 break.' },
  { eco: 'C30', name: "King's Gambit", moves: ['e2e4', 'e7e5', 'f2f4'], plan: 'Offers a wing pawn to deflect Black’s center and open the f-file for attack.' },

  // Sicilian Defense
  { eco: 'B20', name: 'Sicilian Defense', moves: ['e2e4', 'c7c5'], plan: 'Fights for the d4 square asymmetrically to create dynamic winning chances.' },
  { eco: 'B22', name: 'Sicilian Defense: Alapin', moves: ['e2e4', 'c7c5', 'c2c3'], plan: 'Prepares a solid d2-d4 pawn center without allowing typical Sicilian counterplay.' },
  { eco: 'B23', name: 'Sicilian Defense: Closed', moves: ['e2e4', 'c7c5', 'b1c3'], plan: 'Steers into a slower positional battle with kingside fianchetto or f4 plans.' },
  { eco: 'B30', name: 'Sicilian Defense: Rossolimo / Old Sicilian', moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6'], plan: 'Develops actively while contesting the d4 square.' },
  { eco: 'B32', name: 'Sicilian Defense: Open', moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4'], plan: 'Opens the center: White gets rapid piece activity; Black gets the half-open c-file.' },
  { eco: 'B50', name: 'Sicilian Defense: d6 Variation', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6'], plan: 'Controls e5 and prepares Nf6 for the sharp Najdorf or Dragon setups.' },
  { eco: 'B54', name: 'Sicilian Defense: Open (d6)', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3'], plan: 'Mainline battleground leading to Najdorf, Dragon, or Classical structures.' },
  { eco: 'B90', name: 'Sicilian Defense: Najdorf', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6'], plan: 'Controls b5 and prepares queenside expansion with e5 or e6.' },
  { eco: 'B70', name: 'Sicilian Defense: Dragon', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'g7g6'], plan: 'Fianchettoes the dark-squared bishop to fire down the long h8-a1 diagonal.' },
  { eco: 'B40', name: 'Sicilian Defense: French / Pin', moves: ['e2e4', 'c7c5', 'g1f3', 'e7e6'], plan: 'Flexible setup keeping options for d5, Qc7, or Kan/Taimanov structures.' },

  // French, Caro-Kann, Scandinavian, Pirc
  { eco: 'C00', name: 'French Defense', moves: ['e2e4', 'e7e6'], plan: 'Prepares a resilient d7-d5 counterstrike against White’s central pawn.' },
  { eco: 'C01', name: 'French Defense: Exchange', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4d5', 'e6d5'], plan: 'Symmetrical structure leading to clean, open piece development.' },
  { eco: 'C02', name: 'French Defense: Advance', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4e5'], plan: 'White grabs kingside space; Black undermines the pawn chain with c5.' },
  { eco: 'C10', name: 'French Defense: Classical', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'g8f6'], plan: 'Maintains central tension while fighting for key central squares.' },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: ['e2e4', 'c7c6'], plan: 'Supports d7-d5 while keeping the light-squared bishop free to develop.' },
  { eco: 'B12', name: 'Caro-Kann: Advance Variation', moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4e5', 'c8f5'], plan: 'Black develops the bishop outside the pawn chain before playing e6.' },
  { eco: 'B13', name: 'Caro-Kann: Exchange Variation', moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4d5', 'c6d5'], plan: 'Creates a Carlsbad pawn structure with clear minority attack plans.' },
  { eco: 'B18', name: 'Caro-Kann: Classical', moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'c8f5'], plan: 'Solid structure aiming for clean piece trades and a healthy endgame.' },
  { eco: 'B01', name: 'Scandinavian Defense', moves: ['e2e4', 'd7d5'], plan: 'Immediately challenges the e4 pawn to open the d-file early.' },
  { eco: 'B01', name: 'Scandinavian Defense: Main Line', moves: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5'], plan: 'Black keeps a solid pawn chain while White gains a lead in development.' },
  { eco: 'B07', name: 'Pirc Defense', moves: ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6'], plan: 'Hypermodern defense inviting White to build a broad center to counterattack later.' },

  // Queen's Pawn Openings
  { eco: 'D00', name: "Queen's Pawn Opening", moves: ['d2d4'], plan: 'Claims central space with a pawn already protected by the queen.' },
  { eco: 'D02', name: 'London System', moves: ['d2d4', 'd7d5', 'c1f4'], plan: 'Develops the dark-squared bishop early before building a rock-solid e3-c3 pyramid.' },
  { eco: 'D02', name: 'London System: Main Setup', moves: ['d2d4', 'd7d5', 'g1f3', 'g8f6', 'c1f4'], plan: 'Reliable, harmonic development targeting the e5 outpost.' },
  { eco: 'D02', name: 'London System (vs Nf6)', moves: ['d2d4', 'g8f6', 'c1f4'], plan: 'Flexible London setup controlling e5 and preparing e3, Nf3, Bd3.' },
  { eco: 'D06', name: "Queen's Gambit", moves: ['d2d4', 'd7d5', 'c2c4'], plan: 'Offers the c-pawn to deflect Black’s central d5 pawn and gain central control.' },
  { eco: 'D20', name: "Queen's Gambit Accepted", moves: ['d2d4', 'd7d5', 'c2c4', 'd5c4'], plan: 'Black releases central tension temporarily in exchange for active piece play.' },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6'], plan: 'Classical defense maintaining a strong pawn foothold on d5.' },
  { eco: 'D35', name: "Queen's Gambit Declined: Orthodox", moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c1g5', 'f8e7'], plan: 'Solid positional struggle over central control and queenside breaks.' },
  { eco: 'D10', name: 'Slav Defense', moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6'], plan: 'Defends d5 without blocking the c8 light-squared bishop.' },
  { eco: 'D15', name: 'Slav Defense: Main Line', moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3'], plan: 'Rich strategic tension with options for dxc4 and Bf5.' },

  // Indian Defenses
  { eco: 'A45', name: 'Indian Defense', moves: ['d2d4', 'g8f6'], plan: 'Flexible knight development preventing immediate e2-e4.' },
  { eco: 'E60', name: "King's Indian Defense", moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6'], plan: 'Hypermodern counterattacking setup aiming for Bg7, O-O, and an e5 or c5 strike.' },
  { eco: 'E61', name: "King's Indian Defense: Classical", moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'g1f3', 'e8g8'], plan: 'White attacks on the queenside while Black launches a sharp kingside pawn storm.' },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4'], plan: 'Pins the c3 knight to control e4 and threaten doubled c-pawns.' },
  { eco: 'E00', name: 'Catalan Opening', moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g2g3'], plan: 'Combines Queen’s Gambit pressure with a powerful kingside fianchetto bishop.' },
  { eco: 'D80', name: 'Grünfeld Defense', moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5'], plan: 'Challenges White’s center dynamically with piece pressure on d4.' },
  { eco: 'A80', name: 'Dutch Defense', moves: ['d2d4', 'f7f5'], plan: 'Fights ambitiously for the e4 square and kingside attacking chances.' },

  // Flank Openings
  { eco: 'A10', name: 'English Opening', moves: ['c2c4'], plan: 'Controls d5 from the flank, often transposing into flexible positional setups.' },
  { eco: 'A20', name: 'English Opening: Reversed Sicilian', moves: ['c2c4', 'e7e5'], plan: 'White plays a Sicilian structure with an extra tempo.' },
  { eco: 'A30', name: 'English Opening: Symmetrical', moves: ['c2c4', 'c7c5'], plan: 'Strategic battle for control of the d4 and d5 central squares.' },
  { eco: 'A04', name: 'Réti Opening', moves: ['g1f3'], plan: 'Hypermodern flank opening developing the knight before committing central pawns.' },
  { eco: 'A09', name: 'Réti Opening: Main Line', moves: ['g1f3', 'd7d5', 'c2c4'], plan: 'Undermines Black’s d5 pawn from the flank while keeping the center fluid.' }
];

// Build prefix lookup map for O(1) opening book queries
const BOOK_NEXT_MOVES = new Map();
const EXACT_OPENING_MAP = new Map();

for (const line of OPENING_LINES) {
  const fullKey = line.moves.join(' ');
  EXACT_OPENING_MAP.set(fullKey, line);

  for (let i = 0; i < line.moves.length; i++) {
    const prefix = line.moves.slice(0, i).join(' ');
    const nextMove = line.moves[i];
    if (!BOOK_NEXT_MOVES.has(prefix)) {
      BOOK_NEXT_MOVES.set(prefix, new Map());
    }
    const counts = BOOK_NEXT_MOVES.get(prefix);
    counts.set(nextMove, (counts.get(nextMove) || 0) + 1);
  }
}

export function identifyOpening(uciMoves) {
  if (!uciMoves || uciMoves.length === 0) {
    const nextMap = BOOK_NEXT_MOVES.get('');
    return {
      eco: '',
      name: 'Starting Position',
      plan: 'Control the center, develop knights and bishops, and castle early.',
      inBook: true,
      bookMoves: nextMap ? Array.from(nextMap.keys()) : []
    };
  }

  let matched = null;
  let matchedDepth = 0;
  const maxCheck = Math.min(uciMoves.length, 14);

  for (let len = maxCheck; len >= 1; len--) {
    const key = uciMoves.slice(0, len).join(' ');
    if (EXACT_OPENING_MAP.has(key)) {
      matched = EXACT_OPENING_MAP.get(key);
      matchedDepth = len;
      break;
    }
  }

  const currentKey = uciMoves.join(' ');
  const nextMap = BOOK_NEXT_MOVES.get(currentKey);
  const inBook = matchedDepth === uciMoves.length || Boolean(nextMap);

  return {
    eco: matched ? matched.eco : '',
    name: matched ? matched.name : 'Custom Opening',
    plan: matched ? matched.plan : 'Develop pieces harmoniously and coordinate toward the center.',
    inBook,
    matchedDepth,
    bookMoves: nextMap ? Array.from(nextMap.keys()) : []
  };
}

export function getBookMove(uciHistory, engine) {
  if (engine && engine.initialFen !== STARTING_FEN) return null;
  const key = uciHistory.join(' ');
  const nextMap = BOOK_NEXT_MOVES.get(key);
  if (!nextMap || nextMap.size === 0) return null;

  const entries = [];
  let totalWeight = 0;
  for (const [uci, weight] of nextMap.entries()) {
    const legal = engine.findLegalMove(uci);
    if (legal) {
      // Slightly dampen over-represented prefixes while keeping mainlines popular
      const w = Math.sqrt(weight) + 0.5;
      entries.push({ move: legal, uci, weight: w });
      totalWeight += w;
    }
  }

  if (entries.length === 0) return null;

  let r = Math.random() * totalWeight;
  for (const entry of entries) {
    r -= entry.weight;
    if (r <= 0) return entry.move;
  }
  return entries[0].move;
}

// ============================================================================
// Tapered Evaluation: Midgame / Endgame Piece-Square Tables (from White's POV)
// Row 0 = rank 8, Row 7 = rank 1
// ============================================================================

const MG_VALUE = { p: 82, n: 337, b: 365, r: 477, q: 1025, k: 0 };
const EG_VALUE = { p: 94, n: 281, b: 297, r: 512, q: 936, k: 0 };
const PHASE_WEIGHT = { p: 0, n: 1, b: 1, r: 2, q: 4, k: 0 };

const MG_PST = {
  p: [
      0,   0,   0,   0,   0,   0,   0,   0,
     98, 134,  61,  95,  68, 126,  34, -11,
     -6,   7,  26,  31,  65,  56,  25, -20,
    -14,  13,   6,  21,  23,  12,  17, -23,
    -27,  -2,  -5,  12,  17,   6,  10, -25,
    -26,  -4,  -4, -10,   3,   3,  33, -12,
    -35,  -1, -20, -23, -15,  24,  38, -22,
      0,   0,   0,   0,   0,   0,   0,   0
  ],
  n: [
   -167, -89, -34, -49,  61, -97, -15,-107,
    -73, -41,  72,  36,  23,  62,   7, -17,
    -47,  60,  37,  65,  84, 129,  73,  44,
     -9,  17,  19,  53,  37,  69,  18,  22,
    -13,   4,  16,  13,  28,  19,  21,  -8,
    -23,  -9,  12,  10,  19,  17,  25, -16,
    -29, -53, -12,  -3,  -1,  18, -14, -19,
   -105, -21, -58, -33, -17, -28, -19, -23
  ],
  b: [
    -29,   4, -82, -37, -25, -42,   7,  -8,
    -26,  16, -18, -13,  30,  59,  18, -47,
    -16,  37,  43,  40,  35,  50,  37,  -2,
     -4,   5,  19,  50,  37,  37,   7,  -2,
     -6,  13,  13,  26,  34,  12,  10,   4,
      0,  15,  15,  15,  14,  27,  18,  10,
      4,  15,  16,   0,   7,  21,  33,   1,
    -33,  -3, -14, -21, -13, -12, -39, -21
  ],
  r: [
     32,  42,  32,  51,  63,   9,  31,  43,
     27,  32,  58,  62,  80,  67,  26,  44,
     -5,  19,  26,  36,  17,  45,  61,  16,
    -24, -11,   7,  26,  24,  35,  -8, -20,
    -36, -26, -12,  -1,   9,  -7,   6, -23,
    -45, -25, -16, -17,   3,   0,  -5, -33,
    -44, -16, -20,  -9,  -1,  11,  -6, -71,
    -19, -13,   1,  17,  16,   7, -37, -26
  ],
  q: [
    -28,   0,  29,  12,  59,  44,  43,  45,
    -24, -39,  -5,   1, -16,  57,  28,  54,
    -13, -17,   7,   8,  29,  56,  47,  57,
    -27, -27, -16, -16,  -1,  17,  -2,   1,
     -9, -26,  -9, -10,  -2,  -4,   3,  -3,
    -14,   2, -11,  -2,  -5,   2,  14,   5,
    -35,  -8,  11,   2,   8,  15,  -3,   1,
     -1, -18,  -9,  10, -15, -25, -31, -50
  ],
  k: [
    -65,  23,  16, -15, -56, -34,   2,  13,
     29,  -1, -20,  -7,  -8,  -4, -38, -29,
     -9,  24,   2, -16, -20,   6,  22, -22,
    -17, -20, -12, -27, -30, -25, -14, -36,
    -49,  -1, -27, -39, -46, -44, -33, -51,
    -14, -14, -22, -46, -44, -30, -15, -27,
      1,   7,  -8, -64, -43, -16,   9,   8,
    -15,  36,  12, -54,   8, -28,  24,  14
  ]
};

const EG_PST = {
  p: [
      0,   0,   0,   0,   0,   0,   0,   0,
    178, 173, 158, 134, 147, 132, 165, 187,
     94, 100,  85,  67,  56,  53,  82,  84,
     32,  24,  13,   5,  -2,   4,  17,  17,
     13,   9,  -3,  -7,  -7,  -8,   3,  -1,
      4,   7,  -6,   1,   0,  -5,  -1,  -8,
     13,   8,   8,  10,  13,   0,   2,  -7,
      0,   0,   0,   0,   0,   0,   0,   0
  ],
  n: [
    -58, -38, -13, -28, -31, -27, -63, -99,
    -25,  -8, -25,  -2,  -9, -25, -24, -52,
    -24, -20,  10,   9,  -1,  -9, -19, -41,
    -17,   3,  22,  22,  22,  11,   8, -18,
    -18,  -6,  16,  25,  16,  17,   4, -18,
    -23,  -3,  -1,  15,  10,  -3, -20, -22,
    -42, -20, -10,  -5,  -2, -20, -23, -44,
    -29, -51, -23, -15, -22, -18, -50, -64
  ],
  b: [
    -14, -21, -11,  -8,  -7,  -9, -17, -24,
     -8,  -4,   7, -12,  -3, -13,  -4, -14,
      2,  -8,   0,  -1,  -2,   6,   0,   4,
     -3,   9,  12,   9,  14,  10,   3,   2,
     -6,   3,  13,  19,   7,  10,  -3,  -9,
    -12,  -3,   8,  10,  13,   3,  -7, -15,
    -14, -18,  -7,  -1,   4,  -9, -15, -27,
    -23,  -9, -23,  -5,  -9, -16,  -5, -17
  ],
  r: [
     13,  10,  18,  15,  12,  12,   8,   5,
     11,  13,  13,  11,  -3,   3,   8,   3,
      7,   7,   7,   5,   4,  -3,  -5,  -3,
      4,   3,  13,   1,   2,   1,  -1,   2,
      3,   5,   8,   4,  -5,  -6,  -8, -11,
     -4,   0,  -5,  -1,  -7, -12,  -8, -16,
     -6,  -6,   0,   2,  -9,  -9, -11,  -3,
     -9,   2,   3,  -1,  -5, -13,   4, -20
  ],
  q: [
     -9,  22,  22,  27,  27,  19,  10,  20,
    -17,  20,  32,  41,  58,  25,  30,   0,
    -20,   6,   9,  49,  47,  35,  19,   9,
      3,  22,  24,  45,  57,  40,  57,  36,
    -18,  28,  19,  47,  31,  34,  39,  23,
    -16, -27,  15,   6,   9,  17,  10,   5,
    -22, -23, -30, -16, -16, -23, -36, -32,
    -33, -28, -22, -43,  -5, -32, -20, -41
  ],
  k: [
    -74, -35, -18, -18, -11,  15,   4, -17,
    -12,  17,  14,  17,  17,  38,  23,  11,
     10,  17,  23,  15,  20,  45,  44,  13,
     -8,  22,  24,  27,  26,  33,  26,   3,
    -18,  -4,  21,  24,  27,  23,   9, -11,
    -19,  -3,  11,  21,  23,  16,   7,  -9,
    -27, -11,   4,  13,  14,   4,  -5, -17,
    -53, -34, -21, -11, -28, -14, -24, -43
  ]
};

// Mirror square vertically for Black's perspective
function flipSquare(sq) {
  return sq ^ 56;
}

// Evaluate position in centipawns from White's perspective (+ = White better)
export function evaluatePosition(engine) {
  const board = engine.board;
  let mgWhite = 0;
  let mgBlack = 0;
  let egWhite = 0;
  let egBlack = 0;
  let phase = 0;

  let wBishops = 0;
  let bBishops = 0;

  const wPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
  const bPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
  const wPawns = [];
  const bPawns = [];
  const wRooks = [];
  const bRooks = [];

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const t = p.type;
    phase += PHASE_WEIGHT[t];

    if (p.color === WHITE) {
      mgWhite += MG_VALUE[t] + MG_PST[t][sq];
      egWhite += EG_VALUE[t] + EG_PST[t][sq];
      if (t === BISHOP) wBishops++;
      else if (t === PAWN) {
        wPawnFiles[sq & 7]++;
        wPawns.push(sq);
      } else if (t === ROOK) {
        wRooks.push(sq & 7);
      }
    } else {
      const fsq = flipSquare(sq);
      mgBlack += MG_VALUE[t] + MG_PST[t][fsq];
      egBlack += EG_VALUE[t] + EG_PST[t][fsq];
      if (t === BISHOP) bBishops++;
      else if (t === PAWN) {
        bPawnFiles[sq & 7]++;
        bPawns.push(sq);
      } else if (t === ROOK) {
        bRooks.push(sq & 7);
      }
    }
  }

  // Bishop pair bonus
  if (wBishops >= 2) { mgWhite += 28; egWhite += 40; }
  if (bBishops >= 2) { mgBlack += 28; egBlack += 40; }

  // Pawn structure: doubled, isolated, passed pawns
  for (let f = 0; f < 8; f++) {
    if (wPawnFiles[f] > 1) {
      const pen = (wPawnFiles[f] - 1) * 14;
      mgWhite -= pen;
      egWhite -= pen + 4;
    }
    if (bPawnFiles[f] > 1) {
      const pen = (bPawnFiles[f] - 1) * 14;
      mgBlack -= pen;
      egBlack -= pen + 4;
    }
    if (wPawnFiles[f] > 0) {
      const hasNeighbor = (f > 0 && wPawnFiles[f - 1] > 0) || (f < 7 && wPawnFiles[f + 1] > 0);
      if (!hasNeighbor) { mgWhite -= 12; egWhite -= 14; }
    }
    if (bPawnFiles[f] > 0) {
      const hasNeighbor = (f > 0 && bPawnFiles[f - 1] > 0) || (f < 7 && bPawnFiles[f + 1] > 0);
      if (!hasNeighbor) { mgBlack -= 12; egBlack -= 14; }
    }
  }

  // Passed pawn bonus
  const passedBonus = [0, 85, 55, 32, 18, 10, 5, 0];
  for (let i = 0; i < wPawns.length; i++) {
    const sq = wPawns[i];
    const r = sq >> 3;
    const c = sq & 7;
    let passed = true;
    for (let j = 0; j < bPawns.length; j++) {
      const bsq = bPawns[j];
      const br = bsq >> 3;
      const bc = bsq & 7;
      if (br < r && Math.abs(bc - c) <= 1) {
        passed = false;
        break;
      }
    }
    if (passed) {
      mgWhite += passedBonus[r] >> 1;
      egWhite += passedBonus[r];
    }
  }

  for (let i = 0; i < bPawns.length; i++) {
    const sq = bPawns[i];
    const r = sq >> 3;
    const c = sq & 7;
    let passed = true;
    for (let j = 0; j < wPawns.length; j++) {
      const wsq = wPawns[j];
      const wr = wsq >> 3;
      const wc = wsq & 7;
      if (wr > r && Math.abs(wc - c) <= 1) {
        passed = false;
        break;
      }
    }
    if (passed) {
      const adv = 7 - r;
      mgBlack += passedBonus[adv] >> 1;
      egBlack += passedBonus[adv];
    }
  }

  // Rook on open / semi-open file
  for (let i = 0; i < wRooks.length; i++) {
    const f = wRooks[i];
    if (wPawnFiles[f] === 0) {
      mgWhite += bPawnFiles[f] === 0 ? 22 : 11;
      egWhite += bPawnFiles[f] === 0 ? 12 : 6;
    }
  }
  for (let i = 0; i < bRooks.length; i++) {
    const f = bRooks[i];
    if (bPawnFiles[f] === 0) {
      mgBlack += wPawnFiles[f] === 0 ? 22 : 11;
      egBlack += wPawnFiles[f] === 0 ? 12 : 6;
    }
  }

  // Taper between midgame and endgame
  const mgPhase = Math.min(24, phase);
  const egPhase = 24 - mgPhase;
  const mgScore = mgWhite - mgBlack;
  const egScore = egWhite - egBlack;
  let total = ((mgScore * mgPhase) + (egScore * egPhase)) / 24;

  // Small tempo bonus for side to move
  total += engine.turn === WHITE ? 8 : -8;

  return Math.round(total);
}

// ============================================================================
// Zobrist Hashing (two 32-bit integers) for Transposition Table
// ============================================================================
const PIECE_INDEX = {
  wP: 0, wN: 1, wB: 2, wR: 3, wQ: 4, wK: 5,
  bP: 6, bN: 7, bB: 8, bR: 9, bQ: 10, bK: 11
};

function createPrng(seed) {
  let s = seed | 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return s >>> 0;
  };
}

const rng1 = createPrng(0x9e3779b9);
const rng2 = createPrng(0x243f6a88);

const ZOBRIST_PIECE_1 = new Uint32Array(12 * 64);
const ZOBRIST_PIECE_2 = new Uint32Array(12 * 64);
for (let i = 0; i < 12 * 64; i++) {
  ZOBRIST_PIECE_1[i] = rng1();
  ZOBRIST_PIECE_2[i] = rng2();
}
const ZOBRIST_CASTLE_1 = new Uint32Array(16);
const ZOBRIST_CASTLE_2 = new Uint32Array(16);
for (let i = 0; i < 16; i++) {
  ZOBRIST_CASTLE_1[i] = rng1();
  ZOBRIST_CASTLE_2[i] = rng2();
}
const ZOBRIST_EP_1 = new Uint32Array(65);
const ZOBRIST_EP_2 = new Uint32Array(65);
for (let i = 0; i < 65; i++) {
  ZOBRIST_EP_1[i] = rng1();
  ZOBRIST_EP_2[i] = rng2();
}
const ZOBRIST_TURN_1 = rng1();
const ZOBRIST_TURN_2 = rng2();

function computeZobristKey(engine) {
  let h1 = 0;
  let h2 = 0;
  const board = engine.board;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p) {
      const idx = PIECE_INDEX[p.code] * 64 + sq;
      h1 ^= ZOBRIST_PIECE_1[idx];
      h2 ^= ZOBRIST_PIECE_2[idx];
    }
  }
  h1 ^= ZOBRIST_CASTLE_1[engine.castling];
  h2 ^= ZOBRIST_CASTLE_2[engine.castling];
  const epIdx = engine.epSquare === -1 ? 64 : engine.epSquare;
  h1 ^= ZOBRIST_EP_1[epIdx];
  h2 ^= ZOBRIST_EP_2[epIdx];
  if (engine.turn === BLACK) {
    h1 ^= ZOBRIST_TURN_1;
    h2 ^= ZOBRIST_TURN_2;
  }
  return `${h1 >>> 0}_${h2 >>> 0}`;
}

// ============================================================================
// Move Ordering & Search (Negamax + Alpha-Beta + Quiescence)
// ============================================================================

const TT_EXACT = 0;
const TT_LOWER = 1;
const TT_UPPER = 2;

const CENTER_MASK = new Uint8Array(64);
for (const sq of [27, 28, 35, 36]) CENTER_MASK[sq] = 20; // d4, e4, d5, e5
for (const sq of [18, 19, 20, 21, 26, 29, 34, 37, 42, 43, 44, 45]) CENTER_MASK[sq] = 8;

function scoreMove(move, ttMoveUci, killers, ply) {
  const uci = moveToUci(move);
  if (ttMoveUci && uci === ttMoveUci) return 1000000;

  let score = 0;
  if (move.captured) {
    // MVV-LVA: Most Valuable Victim - Least Valuable Attacker
    score += 100000 + PIECE_VALUES[move.captured.type] * 10 - PIECE_VALUES[move.piece.type];
  }
  if (move.promotion) {
    score += 90000 + PIECE_VALUES[move.promotion];
  }
  if (!move.captured && killers && killers[ply]) {
    if (killers[ply][0] === uci) score += 80000;
    else if (killers[ply][1] === uci) score += 70000;
  }
  if (move.isCastle) score += 600;
  score += CENTER_MASK[move.to];
  return score;
}

function orderMoves(moves, ttMoveUci, killers, ply) {
  const scored = moves.map(m => ({ m, s: scoreMove(m, ttMoveUci, killers, ply) }));
  scored.sort((a, b) => b.s - a.s);
  return scored.map(x => x.m);
}

class SearchContext {
  constructor(timeLimitMs, maxQuiescenceDepth) {
    this.startTime = Date.now();
    this.timeLimitMs = timeLimitMs;
    this.maxQuiescenceDepth = maxQuiescenceDepth;
    this.nodes = 0;
    this.aborted = false;
    this.tt = new Map();
    this.killers = Array.from({ length: 32 }, () => [null, null]);
  }

  checkTime() {
    if ((this.nodes & 1023) === 0) {
      if (Date.now() - this.startTime >= this.timeLimitMs) {
        this.aborted = true;
      }
    }
    return this.aborted;
  }
}

function quiescence(engine, alpha, beta, qDepth, ctx) {
  ctx.nodes++;
  if (ctx.checkTime()) return 0;

  const evalWhite = evaluatePosition(engine);
  const standPat = engine.turn === WHITE ? evalWhite : -evalWhite;

  let bestScore = standPat;
  if (bestScore >= beta) return bestScore;
  if (bestScore > alpha) alpha = bestScore;
  if (qDepth <= 0) return bestScore;

  const captures = engine.generateLegalMoves(true);
  if (captures.length === 0) return bestScore;

  const ordered = orderMoves(captures, null, null, 0);

  for (let i = 0; i < ordered.length; i++) {
    const move = ordered[i];
    // Delta pruning: skip hopelessly losing captures when far below alpha
    const gain = (move.captured ? PIECE_VALUES[move.captured.type] : 0) + (move.promotion ? 800 : 0);
    if (standPat + gain + 200 < alpha && !move.promotion) {
      continue;
    }

    const undo = engine.makeMoveInternal(move);
    const score = -quiescence(engine, -beta, -alpha, qDepth - 1, ctx);
    engine.unmakeMoveInternal(undo);

    if (ctx.aborted) return 0;
    if (score > bestScore) {
      bestScore = score;
      if (score > alpha) {
        alpha = score;
        if (score >= beta) return bestScore;
      }
    }
  }

  return bestScore;
}

function negamax(engine, depth, alpha, beta, ply, ctx) {
  ctx.nodes++;
  if (ctx.checkTime()) return 0;

  // Draw detection (50-move rule or insufficient material)
  if (ply > 0 && (engine.halfMoveClock >= 100 || engine.isInsufficientMaterial())) {
    return 0;
  }

  const origAlpha = alpha;
  const key = computeZobristKey(engine);
  const ttEntry = ctx.tt.get(key);
  let ttMoveUci = null;

  if (ttEntry) {
    ttMoveUci = ttEntry.bestMoveUci;
    if (ttEntry.depth >= depth && ply > 0) {
      let ttScore = ttEntry.score;
      if (ttScore > MATE_THRESHOLD) ttScore -= ply;
      else if (ttScore < -MATE_THRESHOLD) ttScore += ply;

      if (ttEntry.flag === TT_EXACT) return ttScore;
      if (ttEntry.flag === TT_LOWER && ttScore > alpha) alpha = ttScore;
      else if (ttEntry.flag === TT_UPPER && ttScore < beta) beta = ttScore;
      if (alpha >= beta) return ttScore;
    }
  }

  const inCheck = engine.isInCheck(engine.turn);
  // Check extension at low remaining depth to catch tactical mates (bounded by ply)
  if (depth <= 0 && (!inCheck || ply >= 14)) {
    return quiescence(engine, alpha, beta, ctx.maxQuiescenceDepth, ctx);
  }
  const effectiveDepth = inCheck && depth <= 0 ? 1 : depth;

  const legalMoves = engine.generateLegalMoves();
  if (legalMoves.length === 0) {
    if (inCheck) return -MATE_SCORE + ply;
    return 0; // Stalemate
  }

  const ordered = orderMoves(legalMoves, ttMoveUci, ctx.killers, ply);
  let bestScore = -Infinity;
  let bestMoveUci = moveToUci(ordered[0]);

  for (let i = 0; i < ordered.length; i++) {
    const move = ordered[i];
    const undo = engine.makeMoveInternal(move);
    const score = -negamax(engine, effectiveDepth - 1, -beta, -alpha, ply + 1, ctx);
    engine.unmakeMoveInternal(undo);

    if (ctx.aborted) return 0;

    if (score > bestScore) {
      bestScore = score;
      bestMoveUci = moveToUci(move);
    }

    if (score > alpha) {
      alpha = score;
    }

    if (alpha >= beta) {
      // Store killer move for quiet cutoffs
      if (!move.captured && ply < ctx.killers.length) {
        const uci = moveToUci(move);
        if (ctx.killers[ply][0] !== uci) {
          ctx.killers[ply][1] = ctx.killers[ply][0];
          ctx.killers[ply][0] = uci;
        }
      }
      break;
    }
  }

  // Store in Transposition Table (keep size bounded)
  if (ctx.tt.size < 60000) {
    let storeScore = bestScore;
    if (storeScore > MATE_THRESHOLD) storeScore += ply;
    else if (storeScore < -MATE_THRESHOLD) storeScore -= ply;

    let flag = TT_EXACT;
    if (bestScore <= origAlpha) flag = TT_UPPER;
    else if (bestScore >= beta) flag = TT_LOWER;

    ctx.tt.set(key, {
      depth: effectiveDepth,
      score: storeScore,
      flag,
      bestMoveUci
    });
  }

  return bestScore;
}

function extractPv(engine, tt, maxLen = 6) {
  const pv = [];
  const clone = engine.clone();
  const seen = new Set();

  for (let i = 0; i < maxLen; i++) {
    const key = computeZobristKey(clone);
    if (seen.has(key)) break;
    seen.add(key);

    const entry = tt.get(key);
    if (!entry || !entry.bestMoveUci) break;
    const move = clone.findLegalMove(entry.bestMoveUci);
    if (!move) break;
    pv.push(entry.bestMoveUci);
    clone.makeMoveInternal(move);
  }

  return pv;
}

export function searchBestMove(engine, options = {}) {
  const preset = typeof options.difficulty === 'string'
    ? (DIFFICULTIES[options.difficulty] || DIFFICULTIES.club)
    : DIFFICULTIES.club;

  const maxDepth = options.depth ?? preset.depth;
  const timeLimitMs = options.timeLimitMs ?? preset.timeLimitMs;
  const maxQuiescenceDepth = options.quiescenceDepth ?? preset.quiescenceDepth;
  const useBook = options.useBook ?? true;
  const noiseCp = options.noiseCp ?? preset.noiseCp;
  const suboptimalChance = options.suboptimalChance ?? preset.suboptimalChance;
  const bookChance = options.bookChance ?? preset.bookChance;

  const legalMoves = engine.generateLegalMoves();
  if (legalMoves.length === 0) {
    return {
      move: null,
      score: engine.isInCheck() ? -MATE_SCORE : 0,
      scoreWhite: engine.isInCheck() ? (engine.turn === WHITE ? -MATE_SCORE : MATE_SCORE) : 0,
      pv: [],
      depth: 0,
      nodes: 0,
      book: false,
      openingName: ''
    };
  }

  // 1. Opening book lookup
  const uciHistory = engine.getUciHistory();
  if (useBook && uciHistory.length < 12 && Math.random() < bookChance) {
    const bookMove = getBookMove(uciHistory, engine);
    if (bookMove) {
      const nextOpening = identifyOpening([...uciHistory, moveToUci(bookMove)]);
      const staticEval = evaluatePosition(engine);
      return {
        move: bookMove,
        score: engine.turn === WHITE ? staticEval : -staticEval,
        scoreWhite: staticEval,
        pv: [moveToUci(bookMove)],
        depth: 0,
        nodes: 1,
        book: true,
        openingName: nextOpening.name
      };
    }
  }

  // Only one legal move? Still evaluate quickly if needed, or return immediately
  if (legalMoves.length === 1 && !options.forceEval) {
    const onlyMove = legalMoves[0];
    const clone = engine.clone();
    clone.makeMoveInternal(onlyMove);
    const evalW = evaluatePosition(clone);
    return {
      move: onlyMove,
      score: engine.turn === WHITE ? evalW : -evalW,
      scoreWhite: evalW,
      pv: [moveToUci(onlyMove)],
      depth: 1,
      nodes: 1,
      book: false,
      openingName: ''
    };
  }

  const work = engine.clone();
  const ctx = new SearchContext(timeLimitMs, maxQuiescenceDepth);

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;
  let completedDepth = 0;
  let rootResults = [];

  // When humanizing (noiseCp > 0) or analyzing second-best gap (forceEval), widen the root lower bound
  // so suboptimal moves fail low strictly below `alpha - rootWindowMargin` instead of clamping to `alpha`.
  const rootWindowMargin = (noiseCp > 0 || options.forceEval) ? Math.max(Math.ceil(noiseCp * 3), 160) : 0;

  // Iterative deepening
  for (let d = 1; d <= maxDepth; d++) {
    let alpha = -Infinity;
    const beta = Infinity;
    let iterBestMove = null;
    let iterBestScore = -Infinity;
    const iterScores = [];

    const ttKey = computeZobristKey(work);
    const ttMoveUci = ctx.tt.get(ttKey)?.bestMoveUci || (bestMove ? moveToUci(bestMove) : null);
    const ordered = orderMoves(legalMoves, ttMoveUci, ctx.killers, 0);

    for (let i = 0; i < ordered.length; i++) {
      const move = ordered[i];
      const undo = work.makeMoveInternal(move);

      // Avoid threefold repetition when ahead
      const posKey = work.getPositionKey();
      const repCount = work.positionCounts.get(posKey) || 0;
      let score;
      if (repCount >= 2) {
        score = 0;
      } else {
        const searchAlpha = rootWindowMargin > 0 && alpha > -Infinity ? alpha - rootWindowMargin : alpha;
        score = -negamax(work, d - 1, -beta, -searchAlpha, 1, ctx);
      }

      work.unmakeMoveInternal(undo);

      if (ctx.aborted) break;

      iterScores.push({ move, score });

      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = move;
      }
      if (score > alpha) {
        alpha = score;
      }
    }

    if (ctx.aborted) {
      // Keep previous completed iteration result (or partial if depth 1 had a move)
      if (completedDepth === 0 && iterBestMove) {
        bestMove = iterBestMove;
        bestScore = iterBestScore;
        rootResults = iterScores;
        completedDepth = 1;
      }
      break;
    }

    bestMove = iterBestMove;
    bestScore = iterBestScore;
    completedDepth = d;
    rootResults = iterScores;

    ctx.tt.set(ttKey, {
      depth: d,
      score: bestScore,
      flag: TT_EXACT,
      bestMoveUci: moveToUci(bestMove)
    });

    // Stop early if forced checkmate found
    if (Math.abs(bestScore) >= MATE_THRESHOLD) break;
  }

  // Difficulty humanization (only for Casual / slight variety for Club, never blunders mate)
  let chosenMove = bestMove;
  let chosenScore = bestScore;

  if (noiseCp > 0 && rootResults.length > 1 && Math.abs(bestScore) < MATE_THRESHOLD) {
    rootResults.sort((a, b) => b.score - a.score);
    if (Math.random() < suboptimalChance) {
      const candidates = rootResults.filter(r => r.score >= bestScore - noiseCp * 2.5);
      if (candidates.length > 1) {
        const pick = candidates[Math.min(candidates.length - 1, 1 + Math.floor(Math.random() * Math.min(2, candidates.length - 1)))];
        chosenMove = pick.move;
        chosenScore = pick.score;
      }
    } else {
      const noisy = rootResults.map(r => ({
        ...r,
        noisyScore: r.score + (Math.random() * 2 - 1) * noiseCp
      }));
      noisy.sort((a, b) => b.noisyScore - a.noisyScore);
      if (noisy[0].score >= bestScore - noiseCp * 2) {
        chosenMove = noisy[0].move;
        chosenScore = noisy[0].score;
      }
    }
  }

  const pv = extractPv(work, ctx.tt, 6);
  if (pv.length === 0 && chosenMove) pv.push(moveToUci(chosenMove));

  const scoreWhite = engine.turn === WHITE ? chosenScore : -chosenScore;

  return {
    move: chosenMove,
    score: chosenScore,
    scoreWhite,
    pv,
    depth: completedDepth,
    nodes: ctx.nodes,
    book: false,
    openingName: '',
    rootResults
  };
}

// Fast targeted evaluation of a specific move from `engineBefore` (from mover's POV)
export function evaluateMove(engineBefore, move, { depth = 2, timeLimitMs = 180, quiescenceDepth = 4 } = {}) {
  const clone = engineBefore.clone();
  const mover = clone.turn;
  const matched = clone.findLegalMove(move);
  if (!matched) return null;

  clone.makeMoveInternal(matched);

  const status = clone.getGameStatus();
  if (status.over) {
    let score = 0;
    if (status.reason === 'checkmate') {
      score = MATE_SCORE - 1;
    }
    return {
      score,
      scoreWhite: mover === WHITE ? score : -score,
      nodes: 1
    };
  }

  const ctx = new SearchContext(timeLimitMs, quiescenceDepth);
  const oppScore = negamax(clone, Math.max(1, depth - 1), -Infinity, Infinity, 1, ctx);
  const score = -oppScore;

  return {
    score,
    scoreWhite: mover === WHITE ? score : -score,
    nodes: ctx.nodes
  };
}

export function formatEval(scoreWhite) {
  if (scoreWhite === null || scoreWhite === undefined || Number.isNaN(scoreWhite)) {
    return '0.0';
  }
  if (Math.abs(scoreWhite) >= MATE_THRESHOLD) {
    const plies = Math.max(1, MATE_SCORE - Math.abs(scoreWhite));
    const moves = Math.max(1, Math.ceil(plies / 2));
    return (scoreWhite > 0 ? 'M' : '-M') + moves;
  }
  const pawns = scoreWhite / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return (pawns > 0 ? '+' : '') + pawns.toFixed(1);
}
