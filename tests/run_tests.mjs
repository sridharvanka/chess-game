// Automated QA & Verification Suite for Chess Studio (Engine, AI, Coach)
// Run with: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m tests/run_tests.mjs

import {
  ChessEngine,
  WHITE,
  BLACK,
  PAWN,
  KNIGHT,
  BISHOP,
  ROOK,
  QUEEN,
  KING,
  STARTING_FEN,
  CASTLE_WK,
  CASTLE_WQ,
  CASTLE_BK,
  CASTLE_BQ,
  algebraicToSquare,
  squareToAlgebraic,
  moveToUci
} from '../js/engine.js';

import {
  DIFFICULTIES,
  MATE_THRESHOLD,
  evaluatePosition,
  searchBestMove,
  identifyOpening
} from '../js/ai.js';

import {
  CLASSIFICATIONS,
  CoachSession,
  analyzePlayerMove,
  getHint,
  askCoach,
  buildCoachBoardContext,
  hydrateRemoteCoachAnswer
} from '../js/coach.js';

// Cross-runtime logger (JavaScriptCore `print` or Node `console.log`)
const log = typeof print === 'function' ? (...args) => print(args.join(' ')) : (...args) => console.log(...args);

let passed = 0;
let failed = 0;
const failures = [];
const perftSummary = [];
const timingSummary = {};

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message ? message + ' — ' : ''}expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function test(name, fn) {
  const t0 = Date.now();
  try {
    fn();
    const dt = Date.now() - t0;
    passed++;
    log(`  [PASS] ${name} (${dt}ms)`);
  } catch (err) {
    const dt = Date.now() - t0;
    failed++;
    const msg = err && err.message ? err.message : String(err);
    failures.push({ name, msg });
    log(`  [FAIL] ${name} (${dt}ms): ${msg}`);
  }
}

function section(title) {
  log(`\n=== ${title} ===`);
}

// Fast recursive perft using internal make/unmake
function perft(engine, depth) {
  if (depth === 0) return 1;
  const moves = engine.generateLegalMoves();
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (let i = 0; i < moves.length; i++) {
    const undo = engine.makeMoveInternal(moves[i]);
    nodes += perft(engine, depth - 1);
    engine.unmakeMoveInternal(undo);
  }
  return nodes;
}

const suiteStart = Date.now();

// ============================================================================
// 1. Perft Correctness
// ============================================================================
section('1. Perft Correctness');

test('Starting position Perft depth 1=20, 2=400, 3=8902 + state integrity', () => {
  const eng = new ChessEngine(STARTING_FEN);
  const beforeFen = eng.toFen();
  const beforeKey = eng.getPositionKey();

  const t1 = Date.now();
  const d1 = perft(eng, 1);
  const dt1 = Date.now() - t1;
  assertEqual(d1, 20, 'Start depth 1');

  const t2 = Date.now();
  const d2 = perft(eng, 2);
  const dt2 = Date.now() - t2;
  assertEqual(d2, 400, 'Start depth 2');

  const t3 = Date.now();
  const d3 = perft(eng, 3);
  const dt3 = Date.now() - t3;
  assertEqual(d3, 8902, 'Start depth 3');

  assertEqual(eng.toFen(), beforeFen, 'FEN preserved after perft');
  assertEqual(eng.getPositionKey(), beforeKey, 'Position key preserved after perft');
  perftSummary.push(`Start: d1=${d1} (${dt1}ms), d2=${d2} (${dt2}ms), d3=${d3} (${dt3}ms)`);
});

test('Kiwipete Perft depth 1=48, 2=2039', () => {
  const KIWIPETE = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
  const eng = new ChessEngine(KIWIPETE);
  const beforeFen = eng.toFen();

  const t1 = Date.now();
  const d1 = perft(eng, 1);
  const dt1 = Date.now() - t1;
  assertEqual(d1, 48, 'Kiwipete depth 1');

  const t2 = Date.now();
  const d2 = perft(eng, 2);
  const dt2 = Date.now() - t2;
  assertEqual(d2, 2039, 'Kiwipete depth 2');

  assertEqual(eng.toFen(), beforeFen, 'Kiwipete FEN preserved');
  perftSummary.push(`Kiwipete: d1=${d1} (${dt1}ms), d2=${d2} (${dt2}ms)`);
});

test('Position 3 (EP pin & promotions) Perft depth 1=14, 2=191, 3=2812', () => {
  const POS3 = '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1';
  const eng = new ChessEngine(POS3);
  const beforeFen = eng.toFen();

  const t1 = Date.now();
  const d1 = perft(eng, 1);
  const dt1 = Date.now() - t1;
  assertEqual(d1, 14, 'Pos3 depth 1');

  const t2 = Date.now();
  const d2 = perft(eng, 2);
  const dt2 = Date.now() - t2;
  assertEqual(d2, 191, 'Pos3 depth 2');

  const t3 = Date.now();
  const d3 = perft(eng, 3);
  const dt3 = Date.now() - t3;
  assertEqual(d3, 2812, 'Pos3 depth 3');

  assertEqual(eng.toFen(), beforeFen, 'Pos3 FEN preserved');
  perftSummary.push(`Pos3: d1=${d1} (${dt1}ms), d2=${d2} (${dt2}ms), d3=${d3} (${dt3}ms)`);
});

// ============================================================================
// 2. Castling Rules
// ============================================================================
section('2. Castling Rules');

test('Legal White & Black O-O and O-O-O execution, rook placement & SAN', () => {
  const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';

  // White O-O
  const e1 = new ChessEngine(fen);
  const recWK = e1.makeMove('e1g1');
  assert(recWK, 'White O-O should be legal');
  assertEqual(recWK.san, 'O-O', 'White O-O SAN');
  assertEqual(e1.getPiece('g1')?.code, 'wK', 'White king on g1');
  assertEqual(e1.getPiece('f1')?.code, 'wR', 'White rook on f1');
  assertEqual(e1.getPiece('h1'), null, 'h1 emptied');
  assertEqual(e1.castling & (CASTLE_WK | CASTLE_WQ), 0, 'White castling rights cleared');

  // Black O-O-O
  const recBQ = e1.makeMove('e8c8');
  assert(recBQ, 'Black O-O-O should be legal');
  assertEqual(recBQ.san, 'O-O-O', 'Black O-O-O SAN');
  assertEqual(e1.getPiece('c8')?.code, 'bK', 'Black king on c8');
  assertEqual(e1.getPiece('d8')?.code, 'bR', 'Black rook on d8');
  assertEqual(e1.getPiece('a8'), null, 'a8 emptied');
  assertEqual(e1.castling, 0, 'All castling rights cleared');

  // White O-O-O and Black O-O
  const e2 = new ChessEngine(fen);
  const recWQ = e2.makeMove('O-O-O');
  assert(recWQ && recWQ.san === 'O-O-O', 'White O-O-O by SAN');
  assertEqual(e2.getPiece('c1')?.code, 'wK', 'White king on c1');
  assertEqual(e2.getPiece('d1')?.code, 'wR', 'White rook on d1');
  const recBK = e2.makeMove('O-O');
  assert(recBK && recBK.san === 'O-O', 'Black O-O by SAN');
  assertEqual(e2.getPiece('g8')?.code, 'bK', 'Black king on g8');
  assertEqual(e2.getPiece('f8')?.code, 'bR', 'Black rook on f8');
});

test('Castling blocked by piece (including b1/b8 on queenside)', () => {
  // Knight on b1 blocks O-O-O; Bishop on f1 blocks O-O
  const e1 = new ChessEngine('r3k2r/8/8/8/8/8/8/RN2KB1R w KQkq - 0 1');
  assertEqual(e1.findLegalMove('e1g1'), null, 'O-O blocked by f1');
  assertEqual(e1.findLegalMove('e1c1'), null, 'O-O-O blocked by b1');

  // Black queenside blocked by b8
  const e2 = new ChessEngine('rn2k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1');
  assertEqual(e2.findLegalMove('e8c8'), null, 'Black O-O-O blocked by b8');
  assert(e2.findLegalMove('e8g8') !== null, 'Black O-O still legal');
});

test('Castling blocked when in check, through check, or into check; allowed if only b1 attacked', () => {
  // In check from e5 rook
  const inCheck = new ChessEngine('4k3/8/8/4r3/8/8/8/R3K2R w KQ - 0 1');
  assertEqual(inCheck.findLegalMove('e1g1'), null, 'Cannot castle O-O while in check');
  assertEqual(inCheck.findLegalMove('e1c1'), null, 'Cannot castle O-O-O while in check');

  // Through check: black rook on f5 attacks f1; black rook on d5 attacks d1
  const throughCheck = new ChessEngine('4k3/8/8/3r1r2/8/8/8/R3K2R w KQ - 0 1');
  assertEqual(throughCheck.findLegalMove('e1g1'), null, 'Cannot castle O-O through attacked f1');
  assertEqual(throughCheck.findLegalMove('e1c1'), null, 'Cannot castle O-O-O through attacked d1');

  // Into check: black rook on g5 attacks g1; black rook on c5 attacks c1
  const intoCheck = new ChessEngine('4k3/8/8/2r3r1/8/8/8/R3K2R w KQ - 0 1');
  assertEqual(intoCheck.findLegalMove('e1g1'), null, 'Cannot castle O-O into attacked g1');
  assertEqual(intoCheck.findLegalMove('e1c1'), null, 'Cannot castle O-O-O into attacked c1');

  // FIDE nuance: b1 attacked by black rook on b5 does NOT prevent O-O-O!
  const b1Attacked = new ChessEngine('4k3/8/8/1r6/8/8/8/R3K2R w KQ - 0 1');
  assert(b1Attacked.findLegalMove('e1c1') !== null, 'O-O-O IS legal when only b1 is attacked');
});

test('Castling rights revoked after king move, rook move, or rook capture', () => {
  // Rook h1 moves -> only K revoked, Q remains
  const e1 = new ChessEngine('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  e1.makeMove('h1h2');
  assertEqual(e1.castling & CASTLE_WK, 0, 'WK revoked after Rh1-h2');
  assert(Boolean(e1.castling & CASTLE_WQ), 'WQ preserved after Rh1-h2');
  e1.makeMove('e8e7');
  assertEqual(e1.castling & (CASTLE_BK | CASTLE_BQ), 0, 'Both Black rights revoked after Ke8-e7');

  // Rook captured on its home square h1 revokes WK
  const e2 = new ChessEngine('r3k2r/8/8/8/4b3/8/8/R3K2R b KQkq - 0 1');
  const cap = e2.makeMove('e4h1');
  assert(cap, 'Bxh1 should be legal');
  assertEqual(e2.castling & CASTLE_WK, 0, 'WK revoked when h1 rook is captured');
  assert(Boolean(e2.castling & CASTLE_WQ), 'WQ preserved when h1 rook is captured');
});

// ============================================================================
// 3. En Passant Rules
// ============================================================================
section('3. En Passant Rules');

test('Normal en passant capture removes pawn and sets SAN correctly', () => {
  const eng = new ChessEngine(STARTING_FEN);
  eng.makeMove('e2e4');
  eng.makeMove('a7a6');
  eng.makeMove('e4e5');
  eng.makeMove('d7d5');
  assertEqual(squareToAlgebraic(eng.epSquare), 'd6', 'EP square should be d6');

  const epRec = eng.makeMove('e5d6');
  assert(epRec, 'En passant e5d6 should be legal');
  assertEqual(epRec.san, 'exd6', 'EP SAN should be exd6');
  assert(epRec.move.isEnPassant, 'Move marked isEnPassant');
  assertEqual(eng.getPiece('d6')?.code, 'wP', 'White pawn on d6');
  assertEqual(eng.getPiece('d5'), null, 'Captured black pawn on d5 removed');
  assertEqual(eng.epSquare, -1, 'EP square cleared after capture');
});

test('En passant expires after 1 ply if not taken immediately', () => {
  const eng = new ChessEngine(STARTING_FEN);
  eng.makeMove('e2e4');
  eng.makeMove('a7a6');
  eng.makeMove('e4e5');
  eng.makeMove('d7d5');
  assertEqual(squareToAlgebraic(eng.epSquare), 'd6', 'EP square available');
  eng.makeMove('a2a3'); // White declines EP
  assertEqual(eng.epSquare, -1, 'EP square expired after 1 ply');
  eng.makeMove('h7h6');
  assertEqual(eng.findLegalMove('e5d6'), null, 'EP no longer legal after expiry');
});

test('En passant illegal when exposing own king horizontally (rank 5 & rank 4 pin)', () => {
  // White horizontal pin: K on a5, bP on d5, wP on e5, bR on h5, EP d6
  const wPin = new ChessEngine('4k3/8/8/K2pP2r/8/8/8/8 w - d6 0 1');
  assertEqual(wPin.findLegalMove('e5d6'), null, 'White EP must be illegal due to horizontal rank-5 pin');

  // Black horizontal pin: wR on a4, wP on d4, bP on e4, bK on h4, EP d3
  const bPin = new ChessEngine('8/8/8/8/R2Pp2k/8/8/4K3 b - d3 0 1');
  assertEqual(bPin.findLegalMove('e4d3'), null, 'Black EP must be illegal due to horizontal rank-4 pin');
});

// ============================================================================
// 4. Pawn Promotion & SAN Formatting
// ============================================================================
section('4. Pawn Promotion & SAN Formatting');

test('Quiet & capture promotions generate Q/R/B/N and format SAN with check/mate', () => {
  // White quiet promotion on e8 and capture promotion on d8
  const eng = new ChessEngine('3r2k1/4Pppp/8/8/8/8/8/6K1 w - - 0 1');
  const pawnMoves = eng.getLegalMovesForSquare('e7');
  assertEqual(pawnMoves.length, 8, '4 quiet + 4 capture promotions = 8 moves');

  const promosQuiet = pawnMoves.filter(m => squareToAlgebraic(m.to) === 'e8').map(m => m.promotion).sort();
  assertEqual(promosQuiet.join(','), 'b,n,q,r', 'All 4 quiet promotion pieces generated');

  const promosCap = pawnMoves.filter(m => squareToAlgebraic(m.to) === 'd8').map(m => m.promotion).sort();
  assertEqual(promosCap.join(','), 'b,n,q,r', 'All 4 capture promotion pieces generated');

  // Quiet promotion to Queen is back-rank checkmate! (e8=Q# because g8 king blocked by f7,g7,h7)
  // Wait: black rook on d8 can capture on e8! So e8=Q+ is check, exd8=Q# is checkmate!
  const qQuiet = eng.findLegalMove('e7e8q');
  assertEqual(eng.moveToSan(qQuiet), 'e8=Q+', 'Quiet promotion check SAN');

  const qCap = eng.findLegalMove('e7d8q');
  assertEqual(eng.moveToSan(qCap), 'exd8=Q#', 'Capture promotion checkmate SAN');

  const rCap = eng.findLegalMove('e7d8r');
  assertEqual(eng.moveToSan(rCap), 'exd8=R#', 'Rook capture promotion checkmate SAN');

  const nQuiet = eng.findLegalMove('e7e8n');
  assertEqual(eng.moveToSan(nQuiet), 'e8=N', 'Quiet knight underpromotion SAN');

  // Knight capture promotion giving check
  const eng2 = new ChessEngine('3r1k2/4P3/8/8/8/8/8/6K1 w - - 0 1');
  const nCapCheck = eng2.findLegalMove('e7d8n');
  assertEqual(eng2.moveToSan(nCapCheck), 'exd8=N', 'Knight capture promotion to d8 (not check on f8)');

  const eng3 = new ChessEngine('3r4/4P2k/8/8/8/8/8/6K1 w - - 0 1');
  // Knight on f8 checks king on h7!
  const eng4 = new ChessEngine('5r2/4P2k/8/8/8/8/8/6K1 w - - 0 1');
  const nCapCheck2 = eng4.findLegalMove('e7f8n');
  assertEqual(eng4.moveToSan(nCapCheck2), 'exf8=N+', 'Capture underpromotion with check SAN');
});

test('Black pawn promotion executes and updates piece correctly', () => {
  const eng = new ChessEngine('4k3/8/8/8/8/8/p7/1R2K3 b - - 0 1');
  const rec = eng.makeMove('a2b1q');
  assert(rec, 'Black capture promotion a2b1q legal');
  assertEqual(rec.san, 'axb1=Q+', 'Black capture promotion check SAN');
  assertEqual(eng.getPiece('b1')?.code, 'bQ', 'Promoted black queen on b1');
});

// ============================================================================
// 5. Game-Over Detection
// ============================================================================
section('5. Game-Over Detection');

test("Fool's Mate detection", () => {
  const eng = new ChessEngine();
  eng.makeMove('f2f3');
  eng.makeMove('e7e5');
  eng.makeMove('g2g4');
  const mate = eng.makeMove('d8h4');
  assertEqual(mate.san, 'Qh4#', "Fool's Mate SAN");
  assert(eng.isCheckmate(), 'isCheckmate() true');
  const status = eng.getGameStatus();
  assertEqual(status.over, true, 'Game over');
  assertEqual(status.reason, 'checkmate', 'Reason checkmate');
  assertEqual(status.result, '0-1', 'Result 0-1');
  assertEqual(status.winner, BLACK, 'Black wins');
});

test("Scholar's Mate detection", () => {
  const eng = new ChessEngine();
  for (const uci of ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7']) {
    assert(eng.makeMove(uci), `Move ${uci} should be legal`);
  }
  assertEqual(eng.history[eng.history.length - 1].san, 'Qxf7#', "Scholar's Mate SAN");
  const status = eng.getGameStatus();
  assertEqual(status.over, true, 'Game over');
  assertEqual(status.reason, 'checkmate', 'Reason checkmate');
  assertEqual(status.result, '1-0', 'Result 1-0');
  assertEqual(status.winner, WHITE, 'White wins');
});

test('Back-rank mate detection', () => {
  const eng = new ChessEngine('6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1');
  const rec = eng.makeMove('d1d8');
  assertEqual(rec.san, 'Rd8#', 'Back-rank mate SAN');
  assert(eng.isCheckmate(), 'isCheckmate() true');
  assertEqual(eng.getGameStatus().winner, WHITE, 'White wins');
});

test('Stalemate detection', () => {
  const eng = new ChessEngine('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert(eng.isStalemate(), 'isStalemate() true');
  assert(!eng.isCheckmate(), 'Not checkmate');
  const status = eng.getGameStatus();
  assertEqual(status.over, true, 'Game over');
  assertEqual(status.reason, 'stalemate', 'Reason stalemate');
  assertEqual(status.result, '1/2-1/2', 'Result draw');
  assertEqual(status.winner, null, 'No winner');
});

test('50-move rule draw detection & reset on pawn move', () => {
  const eng = new ChessEngine('4k3/8/8/8/8/8/4P3/4K2R w - - 99 60');
  assert(!eng.isFiftyMoveDraw(), 'Not yet 50-move draw at halfMoveClock=99');
  eng.makeMove('h1h2');
  assertEqual(eng.halfMoveClock, 100, 'halfMoveClock incremented to 100');
  assert(eng.isFiftyMoveDraw(), '50-move draw triggered at 100');
  assertEqual(eng.getGameStatus().reason, 'fifty-move', 'Status reason fifty-move');

  eng.undo();
  eng.makeMove('e2e4');
  assertEqual(eng.halfMoveClock, 0, 'Pawn move resets halfMoveClock to 0');
  assert(!eng.isFiftyMoveDraw(), 'No longer 50-move draw');
});

test('Threefold repetition detection & undo count restoration', () => {
  const eng = new ChessEngine();
  // Repeat starting position 3 times via knight shuffle
  const seq = ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'];
  for (let i = 0; i < seq.length - 1; i++) {
    eng.makeMove(seq[i]);
    assert(!eng.isThreefoldRepetition(), `Should not be threefold at ply ${i + 1}`);
  }
  eng.makeMove(seq[seq.length - 1]);
  assert(eng.isThreefoldRepetition(), 'Threefold repetition triggered on 3rd occurrence');
  assertEqual(eng.getGameStatus().reason, 'threefold', 'Status reason threefold');

  // Undo last move -> count drops back to 2
  eng.undo();
  assert(!eng.isThreefoldRepetition(), 'Undo clears threefold repetition');
});

test('Insufficient material detection (all FIDE cases)', () => {
  const drawFens = [
    '4k3/8/8/8/8/8/8/4K3 w - - 0 1',       // K vs K
    '4k3/8/8/8/8/8/8/4KB2 w - - 0 1',      // K+B vs K
    '4k3/8/8/8/8/8/8/4KN2 w - - 0 1',      // K+N vs K
    '2b1k3/8/8/8/8/8/8/4KB2 w - - 0 1'     // K+B(light f1) vs K+B(light c8) -> same color!
  ];
  for (const fen of drawFens) {
    const e = new ChessEngine(fen);
    assert(e.isInsufficientMaterial(), `Expected insufficient material for ${fen}`);
    assertEqual(e.getGameStatus().reason, 'insufficient-material', `Status for ${fen}`);
  }

  const nonDrawFens = [
    '5b2/4k3/8/8/8/8/8/4KB2 w - - 0 1',    // Opposite color bishops (f8 dark, f1 light)
    '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',     // K+P vs K
    '4k3/8/8/8/8/8/8/4KR2 w - - 0 1',      // K+R vs K
    '4k3/8/8/8/8/8/8/3NKN2 w - - 0 1'      // K+N+N vs K
  ];
  for (const fen of nonDrawFens) {
    const e = new ChessEngine(fen);
    assert(!e.isInsufficientMaterial(), `Expected sufficient material for ${fen}`);
  }
});

// ============================================================================
// 6. FEN Round-Trip & Undo/Redo Full State Integrity
// ============================================================================
section('6. FEN Round-Trip & Undo/Redo Integrity');

test('FEN round-trip accuracy across complex positions', () => {
  const fens = [
    STARTING_FEN,
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
    'r3k2r/8/8/3pP3/8/8/8/R3K2R w Kq d6 14 37',
    '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'
  ];
  for (const fen of fens) {
    const eng = new ChessEngine(fen);
    assertEqual(eng.toFen(), fen, `Round-trip FEN mismatch`);
  }
});

test('Undo/Redo restores board, castling, EP, halfmove, fullmove, kings, and position key', () => {
  const eng = new ChessEngine(STARTING_FEN);
  const moves = [
    'e2e4', 'c7c5', // double pushes setting EP
    'g1f3', 'd7d6',
    'f1b5', 'c8d7',
    'e1g1',         // castling
    'd7b5',         // capture
    'c2c4', 'b5c6',
    'e4e5', 'd6e5',
    'f3e5'
  ];

  const snapshot = () => ({
    fen: eng.toFen(),
    castling: eng.castling,
    epSquare: eng.epSquare,
    halfMoveClock: eng.halfMoveClock,
    fullMoveNumber: eng.fullMoveNumber,
    kingW: eng.kingSquares.w,
    kingB: eng.kingSquares.b,
    posKey: eng.getPositionKey(),
    posCount: eng.positionCounts.get(eng.getPositionKey()) || 0
  });

  const snapshots = [snapshot()];
  for (const uci of moves) {
    assert(eng.makeMove(uci), `Move ${uci} failed`);
    snapshots.push(snapshot());
  }

  // Undo all moves
  for (let i = moves.length - 1; i >= 0; i--) {
    assert(eng.undo(), `Undo at ply ${i + 1} failed`);
    const cur = snapshot();
    const exp = snapshots[i];
    assertEqual(cur.fen, exp.fen, `Undo FEN mismatch at ply ${i}`);
    assertEqual(cur.castling, exp.castling, `Undo castling mismatch at ply ${i}`);
    assertEqual(cur.epSquare, exp.epSquare, `Undo epSquare mismatch at ply ${i}`);
    assertEqual(cur.halfMoveClock, exp.halfMoveClock, `Undo halfMoveClock mismatch at ply ${i}`);
    assertEqual(cur.fullMoveNumber, exp.fullMoveNumber, `Undo fullMoveNumber mismatch at ply ${i}`);
    assertEqual(cur.kingW, exp.kingW, `Undo kingW mismatch at ply ${i}`);
    assertEqual(cur.kingB, exp.kingB, `Undo kingB mismatch at ply ${i}`);
    assertEqual(cur.posKey, exp.posKey, `Undo posKey mismatch at ply ${i}`);
    assertEqual(cur.posCount, exp.posCount, `Undo posCount mismatch at ply ${i}`);
  }

  // Redo all moves
  for (let i = 1; i <= moves.length; i++) {
    assert(eng.redo(), `Redo at ply ${i} failed`);
    const cur = snapshot();
    const exp = snapshots[i];
    assertEqual(cur.fen, exp.fen, `Redo FEN mismatch at ply ${i}`);
    assertEqual(cur.posKey, exp.posKey, `Redo posKey mismatch at ply ${i}`);
    assertEqual(cur.posCount, exp.posCount, `Redo posCount mismatch at ply ${i}`);
  }

  // Undo once then branch -> redoStack must clear
  eng.undo();
  assert(eng.redoStack.length === 1, 'Redo stack has 1 entry');
  eng.makeMove('d2d3');
  assertEqual(eng.redoStack.length, 0, 'New move clears redo stack');
});

// ============================================================================
// 7. AI Verification
// ============================================================================
section('7. AI Verification');

test('AI finds mate-in-1 across difficulties', () => {
  const mateFen = '6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1';
  for (const diff of ['casual', 'club', 'tactical']) {
    const eng = new ChessEngine(mateFen);
    const res = searchBestMove(eng, { difficulty: diff, useBook: false });
    assert(res.move, `AI (${diff}) returned no move`);
    assertEqual(moveToUci(res.move), 'd1d8', `AI (${diff}) should play Rd8# mate-in-1`);
    assert(res.score >= MATE_THRESHOLD, `AI (${diff}) should report mate score, got ${res.score}`);
  }
});

test('AI captures free hanging queen (deterministic + 10x casual stress)', () => {
  const hangFen = '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1';
  for (const diff of ['casual', 'club', 'tactical']) {
    const runs = diff === 'casual' ? 10 : 2;
    for (let r = 0; r < runs; r++) {
      const eng = new ChessEngine(hangFen);
      const res = searchBestMove(eng, { difficulty: diff, useBook: false });
      assert(res.move, `AI (${diff}) returned no move`);
      assertEqual(moveToUci(res.move), 'd2d5', `AI (${diff} run ${r + 1}) should capture hanging queen on d5`);
    }
  }
});

test('AI returns valid legal moves across casual / club / tactical', () => {
  const testFens = [
    STARTING_FEN,
    'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'
  ];
  for (const fen of testFens) {
    for (const diff of Object.keys(DIFFICULTIES)) {
      const eng = new ChessEngine(fen);
      const res = searchBestMove(eng, { difficulty: diff });
      assert(res.move, `Expected move for ${diff}`);
      const legal = eng.findLegalMove(res.move);
      assert(legal !== null, `AI (${diff}) returned illegal move ${moveToUci(res.move)}`);
    }
  }
});

test('AI vs AI 24-ply self-play completes cleanly with zero illegal moves', () => {
  const eng = new ChessEngine(STARTING_FEN);
  const t0 = Date.now();
  let plies = 0;

  while (plies < 24 && !eng.getGameStatus().over) {
    const diff = plies % 2 === 0 ? 'club' : 'casual';
    const res = searchBestMove(eng, { difficulty: diff });
    assert(res && res.move, `AI failed to produce move at ply ${plies + 1}`);
    const rec = eng.makeMove(res.move);
    assert(rec !== null, `AI produced illegal move ${moveToUci(res.move)} at ply ${plies + 1}`);
    assert(rec.san && rec.san.length > 0, `Empty SAN at ply ${plies + 1}`);
    plies++;
  }

  const dt = Date.now() - t0;
  timingSummary.selfPlay24PliesMs = dt;
  assert(plies === 24 || eng.getGameStatus().over, `Expected 24 plies or game over, got ${plies}`);
  assert(dt < 12000, `Self-play too slow: ${dt}ms`);
  log(`    (Self-play: ${plies} plies in ${dt}ms, avg ${Math.round(dt / Math.max(1, plies))}ms/ply, line: ${eng.getSanHistory().slice(0, 10).join(' ')}...)`);
});

test('All 5 bot strength tiers define valid pacing delays and monotonic search depth', () => {
  const expected = ['beginner', 'casual', 'club', 'tactical', 'master'];
  let prevDepth = 0;
  for (const id of expected) {
    const preset = DIFFICULTIES[id];
    assert(preset, `Missing difficulty preset ${id}`);
    assert(preset.depth >= prevDepth, `Expected monotonic depth for ${id}`);
    prevDepth = preset.depth;
    assert(Array.isArray(preset.thinkDelayMs) && preset.thinkDelayMs.length === 2, `Missing thinkDelayMs on ${id}`);
    const [minMs, maxMs] = preset.thinkDelayMs;
    assert(minMs >= 700 && maxMs > minMs && maxMs <= 1600, `Unexpected thinkDelayMs for ${id}: ${minMs}-${maxMs}`);
    assert(preset.description && preset.description.length > 10, `Missing description on ${id}`);
  }
});

// ============================================================================
// 8. Coach Verification
// ============================================================================
section('8. Coach Verification');

test('Coach opening detection recognizes Italian Game, Sicilian Defense, and Queen\'s Gambit', () => {
  const italian = identifyOpening(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4']);
  assert(italian.name.includes('Italian Game'), `Expected Italian Game, got ${italian.name}`);
  assertEqual(italian.eco, 'C50', 'Italian ECO');

  const sicilian = identifyOpening(['e2e4', 'c7c5']);
  assert(sicilian.name.includes('Sicilian Defense'), `Expected Sicilian Defense, got ${sicilian.name}`);
  assertEqual(sicilian.eco, 'B20', 'Sicilian ECO');

  const qg = identifyOpening(['d2d4', 'd7d5', 'c2c4']);
  assert(qg.name.includes("Queen's Gambit"), `Expected Queen's Gambit, got ${qg.name}`);
  assertEqual(qg.eco, 'D06', "Queen's Gambit ECO");
});

test('Coach distinguishes Book & Best moves from an obvious Queen Blunder', () => {
  // 1. Book move from start
  const eStart = new ChessEngine(STARTING_FEN);
  const bookRes = analyzePlayerMove(eStart, 'e2e4');
  assert(bookRes, 'Book analysis returned null');
  assertEqual(bookRes.classification, 'book', '1. e4 should be Book Move');
  assertEqual(bookRes.cpLoss, 0, 'Book move cpLoss should be 0');
  assert(bookRes.explanation.length > 10, 'Book explanation non-empty');

  // 2. Best move: capture hanging rook cleanly
  const eBest = new ChessEngine('4k3/8/8/3r4/8/8/3Q4/4K3 w - - 0 1');
  const bestRes = analyzePlayerMove(eBest, 'd2d5');
  assert(bestRes, 'Best analysis returned null');
  assert(bestRes.classification === 'best' || bestRes.classification === 'brilliant', `Qxd5 should be best, got ${bestRes.classification}`);
  assert(bestRes.cpLoss <= 15, `Best move cpLoss should be <=15, got ${bestRes.cpLoss}`);

  // 3. Obvious queen blunder: White pushes Queen to d5 where Black's c6 pawn takes it for free!
  const eBlunder = new ChessEngine('4k3/8/2p5/8/8/8/3Q4/4K3 w - - 0 1');
  const blunderRes = analyzePlayerMove(eBlunder, 'd2d5');
  assert(blunderRes, 'Blunder analysis returned null');
  assertEqual(blunderRes.classification, 'blunder', `Qd5?? dropping queen to c6 pawn should be blunder, got ${blunderRes.classification} (cpLoss=${blunderRes.cpLoss})`);
  assert(blunderRes.cpLoss >= 250, `Expected cpLoss >= 250 for queen blunder, got ${blunderRes.cpLoss}`);
  assert(blunderRes.bestArrow && blunderRes.bestArrow.from >= 0 && blunderRes.bestArrow.to >= 0, 'Blunder should include bestArrow');
  assert(blunderRes.explanation && blunderRes.explanation.length > 15, 'Blunder explanation should be descriptive');
  assert(Array.isArray(blunderRes.alternatives) && blunderRes.alternatives.length >= 1, 'Blunder should include ranked better alternatives');
  assert(blunderRes.alternatives[0].reason && blunderRes.alternatives[0].reason.length > 10, 'Alternative should explain why');

  // 4. Concrete explanation & candidate alternatives even for Best / Book moves (e.g. Nc3)
  const eNc3 = new ChessEngine('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3');
  const nc3Res = analyzePlayerMove(eNc3, 'b1c3', { ignoreBook: true });
  assert(nc3Res, 'Nc3 analysis returned null');
  assert(!nc3Res.explanation.includes('maintaining maximum pressure'), `Expected concrete explanation, got generic: ${nc3Res.explanation}`);
  assert(Array.isArray(nc3Res.alternatives) && nc3Res.alternatives.length >= 1, 'Nc3 should return other candidate options');
  assert(nc3Res.alternatives.every(a => a.san && a.evalText && a.deltaLabel && a.reason && a.from >= 0 && a.to >= 0), 'Every alternative must include SAN, eval, delta, reason, and arrow squares');
});

test('Tiered getHint() returns legal move, valid arrow coordinates, and non-empty text', () => {
  const positions = [
    { label: 'Opening', fen: STARTING_FEN },
    { label: 'Middlegame', fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7' },
    { label: 'Mate-in-1', fen: '6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1' }
  ];

  for (const pos of positions) {
    const eng = new ChessEngine(pos.fen);
    const hint = getHint(eng);
    assert(hint, `Hint null for ${pos.label}`);
    assert(eng.findLegalMove(hint.bestMove) !== null, `Hint move illegal for ${pos.label}`);
    assert(hint.arrow && hint.arrow.from === hint.bestMove.from && hint.arrow.to === hint.bestMove.to, `Hint arrow mismatch for ${pos.label}`);
    assert(hint.arrow.from >= 0 && hint.arrow.from <= 63 && hint.arrow.to >= 0 && hint.arrow.to <= 63, `Arrow out of bounds for ${pos.label}`);
    assert(typeof hint.concept === 'string' && hint.concept.length > 5, `Empty concept for ${pos.label}`);
    assert(typeof hint.pieceHint === 'string' && hint.pieceHint.length > 5, `Empty pieceHint for ${pos.label}`);
    assert(typeof hint.fullHint === 'string' && hint.fullHint.length > 5, `Empty fullHint for ${pos.label}`);
    assert(typeof hint.explanation === 'string' && hint.explanation.length > 5, `Empty explanation for ${pos.label}`);

    if (pos.label === 'Mate-in-1') {
      assertEqual(hint.bestUci, 'd1d8', 'Hint should recommend Rd8# for mate-in-1');
    }
  }
});

test('CoachSession tracks accuracy, classification breakdown, color filter, and truncation', () => {
  const session = new CoachSession();
  assertEqual(session.getStats().total, 0, 'Empty session total');
  assertEqual(session.getStats().accuracy, null, 'Empty session accuracy is null');

  session.recordAnalysis(1, { classification: 'book', cpLoss: 0, color: WHITE });
  session.recordAnalysis(2, { classification: 'best', cpLoss: 5, color: BLACK });
  session.recordAnalysis(3, { classification: 'blunder', cpLoss: 500, color: WHITE });

  const allStats = session.getStats();
  assertEqual(allStats.total, 3, 'Total 3 analyses');
  assertEqual(allStats.counts.book, 1, '1 book');
  assertEqual(allStats.counts.best, 1, '1 best');
  assertEqual(allStats.counts.blunder, 1, '1 blunder');
  assert(allStats.accuracy >= 0 && allStats.accuracy <= 100, `Accuracy in 0..100: ${allStats.accuracy}`);

  const wStats = session.getStats(WHITE);
  assertEqual(wStats.total, 2, 'White has 2 moves');
  assertEqual(wStats.counts.blunder, 1, 'White has 1 blunder');

  const bStats = session.getStats(BLACK);
  assertEqual(bStats.total, 1, 'Black has 1 move');
  assert(bStats.accuracy > wStats.accuracy, 'Black accuracy (best) > White accuracy (blunder)');

  session.truncateToPly(2);
  assertEqual(session.getStats().total, 2, 'Truncate removed ply 3');
  assertEqual(session.getAnalysis(3), null, 'Ply 3 deleted');

  session.reset();
  assertEqual(session.getStats().total, 0, 'Reset clears session');
});

test('askCoach() explains the board, plans, threats, candidate moves, squares, and last move', () => {
  // 1. Board overview in Italian Game
  const eng = new ChessEngine(STARTING_FEN);
  for (const uci of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5']) {
    eng.makeMove(uci);
  }
  const overview = askCoach(eng, 'Explain this board', { perspectiveColor: WHITE });
  assertEqual(overview.intent, 'explain_board', 'Explain board intent');
  assert(overview.headline.includes('Italian Game'), `Expected Italian Game in headline, got: ${overview.headline}`);
  assert(Array.isArray(overview.bullets) && overview.bullets.length >= 2, 'Overview should have concrete bullets');
  assert(Array.isArray(overview.moves) && overview.moves.length >= 1, 'Overview should include candidate moves');

  // 2. Plan / advice
  const plan = askCoach(eng, 'What is my best plan?', { perspectiveColor: WHITE });
  assertEqual(plan.intent, 'plan', 'Best plan intent');
  assert(plan.moves.length >= 1, 'Plan should recommend candidate moves');
  assert(plan.arrows.length >= 1, 'Plan should include a board arrow');

  // 3. Opponent threat check via null-move probe (Scholar's Mate threat Qxf7#!)
  const mateThreatEng = new ChessEngine(STARTING_FEN);
  for (const uci of ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4']) {
    mateThreatEng.makeMove(uci);
  }
  const threats = askCoach(mateThreatEng, 'What is my opponent threatening?', { perspectiveColor: BLACK });
  assertEqual(threats.intent, 'threats', 'Threat intent');
  assertEqual(threats.tone, 'crimson', `Expected crimson alert for mate threat, got ${threats.tone}`);
  assert(threats.headline.includes('Qxf7') || threats.bullets.some(b => b.includes('Qxf7')), `Expected Qxf7 mate threat detected, got: ${threats.headline} | ${threats.bullets.join(' ')}`);
  assert(threats.arrows.some(a => a.type === 'threat'), 'Mate threat should draw a threat arrow');

  // 4. "What if I play <move>?" live move check (blunder vs solid move + illegal move)
  const blunderPos = new ChessEngine('4k3/8/2p5/8/8/8/3Q4/4K3 w - - 0 1');
  const badCheck = askCoach(blunderPos, 'What if I play Qd5?', { perspectiveColor: WHITE });
  assertEqual(badCheck.intent, 'move_eval', 'Move eval intent for Qd5');
  assert(badCheck.headline.includes('Blunder'), `Expected Qd5 to rate as Blunder, got: ${badCheck.headline}`);
  assert(badCheck.bullets.some(b => b.includes('cxd5')), `Expected refutation cxd5 mentioned, got: ${badCheck.bullets.join(' ')}`);

  const illegalCheck = askCoach(blunderPos, 'What if I play Qh8?', { perspectiveColor: WHITE });
  assertEqual(illegalCheck.intent, 'move_eval', 'Illegal move still routed to move_eval');
  assert(illegalCheck.headline.includes('isn’t legal'), `Expected illegal move message, got: ${illegalCheck.headline}`);

  // 5. Square inspection ("Is e5 safe?" even if e5 could look like a pawn move)
  const sqCheck = askCoach(eng, 'Is e5 safe?', { perspectiveColor: WHITE });
  assertEqual(sqCheck.intent, 'square_inspect', 'Square inspect intent for e5');
  assert(sqCheck.headline.includes('e5'), `Expected e5 in headline, got: ${sqCheck.headline}`);
  assert(sqCheck.highlights.some(h => h.square === algebraicToSquare('e5')), 'Should highlight e5 square');

  // 6. Last move explanation (must not misroute "Why did Black play Bc5?" to move_eval!)
  const lastMv = askCoach(eng, 'Why did Black play Bc5?', { perspectiveColor: WHITE });
  assertEqual(lastMv.intent, 'last_move', 'Last move intent');
  assert(lastMv.headline.includes('Bc5'), `Expected Bc5 in headline, got: ${lastMv.headline}`);

  // 7. King safety, pawn structure, and game over
  const kingResp = askCoach(eng, 'How is my king safety?', { perspectiveColor: WHITE });
  assertEqual(kingResp.intent, 'king_safety', 'King safety intent');
  assert(kingResp.moves.some(m => m.san === 'O-O'), 'Should surface legal O-O option');

  const pawnResp = askCoach(eng, 'Explain the pawn structure', { perspectiveColor: WHITE });
  assertEqual(pawnResp.intent, 'pawns', 'Pawn structure intent');

  const mateOver = new ChessEngine('6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1');
  mateOver.makeMove('d1d8');
  const overResp = askCoach(mateOver, 'Explain this board', { perspectiveColor: WHITE });
  assertEqual(overResp.tag, 'Game Over', 'Game over tag');
  assert(overResp.headline.includes('Checkmate'), 'Game over headline mentions checkmate');
});

test('askCoach() handles natural-language moves, castling side, tactics, follow-ups, concepts, and honest fallback', () => {
  const eng = new ChessEngine(STARTING_FEN);
  for (const uci of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'd2d3', 'g8f6']) {
    eng.makeMove(uci);
  }

  // 1. Natural-language piece moves must NOT misparse as bare pawn moves
  const nc3 = askCoach(eng, 'Should I move my knight to c3?', { perspectiveColor: WHITE });
  assertEqual(nc3.intent, 'move_eval', 'Natural move intent for knight to c3');
  assert(nc3.headline.includes('Nc3'), `Expected Nc3 evaluated (not pawn c3), got: ${nc3.headline}`);

  const bg5 = askCoach(eng, 'What if I move my bishop to g5?', { perspectiveColor: WHITE });
  assertEqual(bg5.intent, 'move_eval', 'Natural move intent for bishop to g5');
  assert(bg5.headline.includes('Bg5'), `Expected Bg5 evaluated, got: ${bg5.headline}`);

  const sacF7 = askCoach(eng, 'Can I sacrifice on f7?', { perspectiveColor: WHITE });
  assertEqual(sacF7.intent, 'move_eval', 'Sacrifice on f7 resolves to Bxf7+');
  assert(sacF7.headline.includes('Bxf7+'), `Expected Bxf7+ evaluated, got: ${sacF7.headline}`);

  // 2. Explicit queenside castling must NOT silently substitute O-O
  const castleQ = askCoach(eng, 'Should I castle queenside?', { perspectiveColor: WHITE });
  assertEqual(castleQ.intent, 'move_eval', 'Castling queenside intent');
  assert(castleQ.headline.includes('O-O-O') && castleQ.headline.includes('isn’t legal'), `Expected O-O-O illegal explanation, got: ${castleQ.headline}`);
  assert(castleQ.bullets.some(b => b.includes('b1')), 'Should identify blocking queenside pieces');

  // 3. Dedicated intents no longer collapse into Board Overview
  assertEqual(askCoach(eng, 'How should I play this position?', { perspectiveColor: WHITE }).intent, 'plan', 'How should I play -> plan');
  assertEqual(askCoach(eng, 'How do I attack?', { perspectiveColor: WHITE }).intent, 'attack', 'How do I attack -> attack');
  assertEqual(askCoach(eng, 'How do I defend?', { perspectiveColor: WHITE }).intent, 'defense', 'How do I defend -> defense');
  assertEqual(askCoach(eng, 'Should I develop my pieces?', { perspectiveColor: WHITE }).intent, 'development', 'Develop -> development');
  assertEqual(askCoach(eng, 'Am I castled?', { perspectiveColor: WHITE }).intent, 'king_safety', 'Am I castled -> king_safety');
  assertEqual(askCoach(eng, 'What is a pin?', { perspectiveColor: WHITE }).intent, 'concept_help', 'What is a pin -> concept_help');

  // 4. Player's own last move even after opponent replied ("What did I miss?" / "Why was that a blunder?")
  const myLast = askCoach(eng, 'Why was that a blunder?', { perspectiveColor: WHITE });
  assertEqual(myLast.intent, 'my_last_move', 'Why was that a blunder -> my_last_move (not threats)');
  assert(myLast.headline.includes('d3'), `Expected White's last move d3 reviewed, got: ${myLast.headline}`);

  // 5. Tactics detection finds mate-in-1
  const matePos = new ChessEngine('6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1');
  const tac = askCoach(matePos, 'Can I checkmate?', { perspectiveColor: WHITE });
  assertEqual(tac.intent, 'tactics', 'Can I checkmate -> tactics');
  assert(tac.headline.includes('Rd8#'), `Expected Rd8# detected, got: ${tac.headline}`);

  // 6. Follow-up question uses askHistory context
  const firstPlan = askCoach(eng, 'What is my best plan?', { perspectiveColor: WHITE });
  const followup = askCoach(eng, 'Why?', {
    perspectiveColor: WHITE,
    askHistory: [{ question: 'What is my best plan?', answer: firstPlan }]
  });
  assertEqual(followup.intent, 'followup', 'Follow-up "Why?" uses prior answer');
  assert(followup.headline.includes(firstPlan.moves[0].san), `Expected follow-up to reference ${firstPlan.moves[0].san}, got: ${followup.headline}`);

  // 7. Honest unknown fallback (distinct from explain_board)
  const unknown = askCoach(eng, 'Tell me a joke about unicorns', { perspectiveColor: WHITE });
  assertEqual(unknown.intent, 'unknown', 'Unrecognized question -> unknown fallback');
  assertEqual(unknown.tag, 'Offline Coach', 'Honest offline fallback tag');

  // 8. "should i exchange knights at the center of the board or hold on?" must NOT misroute to pawns!
  const knightTradePos = new ChessEngine('r1bq1rk1/ppp2ppp/2p5/3pn3/3P4/2P2N2/PP3PPP/R1BQ1RK1 w - - 0 11');
  const tradeResp = askCoach(knightTradePos, 'should i exchange knights at the center of the board or hold on?', { perspectiveColor: WHITE });
  assertEqual(tradeResp.intent, 'trades_endgame', 'Exchange knights at center -> trades_endgame (not pawns)');
  assert(tradeResp.headline.includes('Nxe5') || tradeResp.bullets.some(b => b.includes('Nxe5')), `Expected concrete knight exchange Nxe5 evaluated, got: ${tradeResp.headline}`);
});

test('buildCoachBoardContext() & hydrateRemoteCoachAnswer() ground and validate AI responses', () => {
  const eng = new ChessEngine(STARTING_FEN);
  for (const uci of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5']) {
    eng.makeMove(uci);
  }

  const ctx = buildCoachBoardContext(eng, 'What if I move my knight to c3?', { perspectiveColor: WHITE });
  assertEqual(ctx.fen, eng.toFen(), 'Context FEN matches engine');
  assertEqual(ctx.opening.name, 'Italian Game: Giuoco Piano', 'Context opening recognized');
  assert(Array.isArray(ctx.topCandidates) && ctx.topCandidates.length >= 1, 'Context has top candidates');
  assert(Array.isArray(ctx.legalMoves) && ctx.legalMoves.includes('Nc3'), 'Context includes legal moves list');
  assert(ctx.mentionedMoveCheck && ctx.mentionedMoveCheck.san === 'Nc3' && ctx.mentionedMoveCheck.legal === true, 'Context includes ground-truth move check for Nc3');

  // Hydrator keeps valid legal moves and silently filters out hallucinated illegal moves
  const hydrated = hydrateRemoteCoachAnswer(eng, {
    tag: 'Strategy',
    tone: 'emerald',
    headline: 'Develop your knight with Nc3 or castle kingside.',
    bullets: ['Nc3 protects e4 and develops toward the center.', 'O-O secures your king.'],
    suggestedMoves: [
      { san: 'Nc3', label: 'Develop', arrowType: 'best', reason: 'Develops knight and guards e4.' },
      { san: 'Qh8#', label: 'Hallucinated illegal move', arrowType: 'alt', reason: 'Illegal!' }
    ],
    highlightSquares: [
      { square: 'c3', kind: 'good' },
      { square: 'z9', kind: 'danger' }
    ],
    followUpSuggestions: ['What if Black plays Nf6?']
  });

  assert(hydrated, 'Hydrated answer should not be null');
  assertEqual(hydrated.source, 'ai', 'Hydrated answer marked source=ai');
  assertEqual(hydrated.moves.length, 1, 'Illegal move Qh8# must be filtered out');
  assertEqual(hydrated.moves[0].san, 'Nc3', 'Legal move Nc3 preserved');
  assertEqual(hydrated.arrows.length, 1, 'Arrow created for legal Nc3');
  assertEqual(hydrated.highlights.length, 1, 'Invalid square z9 filtered out');
  assertEqual(hydrated.highlights[0].square, algebraicToSquare('c3'), 'Valid highlight c3 preserved');
});

// ============================================================================
// Final Summary
// ============================================================================
const totalMs = Date.now() - suiteStart;
log('\n========================================');
log(`JS TEST SUITE SUMMARY: ${passed} passed, ${failed} failed (${totalMs}ms)`);
for (const line of perftSummary) {
  log(`  Perft | ${line}`);
}
if (failures.length > 0) {
  log('\nFailures:');
  for (const f of failures) {
    log(`  - ${f.name}: ${f.msg}`);
  }
  throw new Error(`${failed} test(s) failed`);
}
log('ALL JS TESTS PASSED!');
