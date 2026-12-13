// Pure ES Module — Interactive Chess Coach (Opening Recognition, Move Analysis, Explanations, Tiered Hints, Stats)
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
  squareToAlgebraic,
  moveToUci
} from './engine.js';

import {
  MATE_SCORE,
  MATE_THRESHOLD,
  evaluatePosition,
  searchBestMove,
  evaluateMove,
  identifyOpening,
  getBookMove,
  formatEval
} from './ai.js';

export const CLASSIFICATIONS = Object.freeze({
  brilliant: Object.freeze({ id: 'brilliant', label: 'Brilliant', symbol: '!!', tone: 'cyan' }),
  best: Object.freeze({ id: 'best', label: 'Best Move', symbol: '★', tone: 'emerald' }),
  book: Object.freeze({ id: 'book', label: 'Book Move', symbol: '📖', tone: 'indigo' }),
  good: Object.freeze({ id: 'good', label: 'Good', symbol: '✓', tone: 'green' }),
  inaccuracy: Object.freeze({ id: 'inaccuracy', label: 'Inaccuracy', symbol: '?!', tone: 'amber' }),
  mistake: Object.freeze({ id: 'mistake', label: 'Mistake', symbol: '?', tone: 'orange' }),
  blunder: Object.freeze({ id: 'blunder', label: 'Blunder', symbol: '??', tone: 'crimson' })
});

const PIECE_NAMES = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king'
};

function capFirst(str) {
  return str ? str[0].toUpperCase() + str.slice(1) : '';
}

const CENTER_SQUARES = new Set([27, 28, 35, 36]); // d4, e4, d5, e5
const EXTENDED_CENTER = new Set([18, 19, 20, 21, 26, 27, 28, 29, 34, 35, 36, 37, 42, 43, 44, 45]);

function isEndgame(engine) {
  let nonPawnMaterial = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = engine.board[sq];
    if (p && p.type !== PAWN && p.type !== KING) {
      nonPawnMaterial += PIECE_VALUES[p.type];
    }
  }
  return nonPawnMaterial <= 2600;
}

function findHangingPieces(engine, color) {
  const opp = oppositeColor(color);
  const hanging = [];

  for (let sq = 0; sq < 64; sq++) {
    const p = engine.board[sq];
    if (!p || p.color !== color || p.type === KING) continue;

    const attackers = engine.getAttackers(sq, opp);
    if (attackers.length === 0) continue;

    const defenders = engine.getAttackers(sq, color);
    const pieceVal = PIECE_VALUES[p.type];
    const minAttackerVal = Math.min(...attackers.map(a => PIECE_VALUES[a.piece.type]));

    // Undefended non-pawn piece, OR attacked by strictly lower-value piece, OR outnumbered
    if (p.type !== PAWN && (defenders.length === 0 || minAttackerVal < pieceVal || attackers.length > defenders.length)) {
      hanging.push({
        square: sq,
        alg: squareToAlgebraic(sq),
        piece: p,
        value: pieceVal,
        undefended: defenders.length === 0,
        lowerAttacker: minAttackerVal < pieceVal
      });
    }
  }

  hanging.sort((a, b) => b.value - a.value);
  return hanging;
}

function detectForkTargets(engineAfter, movedSq, moverColor) {
  const opp = oppositeColor(moverColor);
  const movedPiece = engineAfter.board[movedSq];
  if (!movedPiece || movedPiece.color !== moverColor) return [];

  const movedVal = PIECE_VALUES[movedPiece.type];
  const targets = [];

  for (let sq = 0; sq < 64; sq++) {
    const p = engineAfter.board[sq];
    if (!p || p.color !== opp || p.type === PAWN) continue;
    const attackers = engineAfter.getAttackers(sq, moverColor);
    if (attackers.some(a => a.square === movedSq)) {
      const defenders = engineAfter.getAttackers(sq, opp);
      if (p.type === KING || PIECE_VALUES[p.type] > movedVal || defenders.length === 0) {
        targets.push({ square: sq, alg: squareToAlgebraic(sq), piece: p });
      }
    }
  }

  return targets;
}

function countUndevelopedMinors(engine, color) {
  const backRow = color === WHITE ? 7 : 0;
  let count = 0;
  for (const col of [1, 2, 5, 6]) {
    const p = engine.board[(backRow << 3) | col];
    if (p && p.color === color && (p.type === KNIGHT || p.type === BISHOP)) {
      count++;
    }
  }
  return count;
}

function isKingUncastledInCenter(engine, color) {
  const ksq = engine.kingSquares[color];
  return (color === WHITE && ksq === 60) || (color === BLACK && ksq === 4);
}

// Convert centipawns into winning chances (0..100) for fair evaluation loss when already winning
function cpToWinPercent(cp) {
  if (cp >= MATE_THRESHOLD) return 100;
  if (cp <= -MATE_THRESHOLD) return 0;
  const clamped = Math.max(-1500, Math.min(1500, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

function effectiveCpLoss(bestScore, playedScore) {
  // Handle forced mate transitions
  if (bestScore >= MATE_THRESHOLD && playedScore >= MATE_THRESHOLD) {
    return 0;
  }
  if (bestScore <= -MATE_THRESHOLD && playedScore <= -MATE_THRESHOLD) {
    return 0;
  }
  if (bestScore >= MATE_THRESHOLD && playedScore < MATE_THRESHOLD) {
    // Missed forced mate: huge loss unless still totally crushing
    return playedScore >= 600 ? 110 : 450;
  }
  if (playedScore <= -MATE_THRESHOLD && bestScore > -MATE_THRESHOLD) {
    return 600;
  }

  const rawLoss = Math.max(0, bestScore - playedScore);
  // Dampen raw loss when position was already completely won/lost (> 600cp)
  const bestWin = cpToWinPercent(bestScore);
  const playedWin = cpToWinPercent(playedScore);
  const winDrop = Math.max(0, bestWin - playedWin);

  if (Math.abs(bestScore) > 550 && Math.abs(playedScore) > 450 && Math.sign(bestScore) === Math.sign(playedScore)) {
    return Math.round(Math.min(rawLoss, winDrop * 12));
  }

  return Math.round(rawLoss);
}

function describeMoveQualityReason(engineBefore, engineAfter, playedMove, playedSan, bestMove, bestSan, classification, cpLoss, scores) {
  const mover = playedMove.piece.color;
  const opp = oppositeColor(mover);
  const oppName = opp === WHITE ? 'White' : 'Black';
  const pieceName = PIECE_NAMES[playedMove.piece.type];
  const toAlg = squareToAlgebraic(playedMove.to);
  const ply = engineBefore.history.length;
  const endgame = isEndgame(engineAfter);

  const afterStatus = engineAfter.getGameStatus();
  if (afterStatus.over && afterStatus.reason === 'checkmate') {
    return `Checkmate with ${playedSan}! You sealed the game cleanly.`;
  }

  // Mate missed or blundered
  if (scores.playedScore <= -MATE_THRESHOLD && scores.bestScore > -MATE_THRESHOLD) {
    return `${playedSan} walks into a forced checkmate! ${bestSan} was required to stay in the game.`;
  }
  if (scores.bestScore >= MATE_THRESHOLD && scores.playedScore < MATE_THRESHOLD) {
    return `Missed a forced checkmate! ${bestSan} starts a mating attack.`;
  }

  const hangingAfter = findHangingPieces(engineAfter, mover);
  const hangingBefore = findHangingPieces(engineBefore, mover);
  const newlyHanging = hangingAfter.filter(
    h => !hangingBefore.some(b => b.square === h.square && b.piece.code === h.piece.code)
  );
  const forkTargets = detectForkTargets(engineAfter, playedMove.to, mover);
  const bestForkTargets = (() => {
    if (!bestMove) return [];
    const tmp = engineBefore.clone();
    tmp.makeMoveInternal(bestMove);
    return detectForkTargets(tmp, bestMove.to, mover);
  })();

  // Suboptimal moves: explain concrete tactical/positional reason
  if (classification === 'blunder' || classification === 'mistake' || classification === 'inaccuracy') {
    const reasons = [];

    // 1. Moved piece itself landed en prise or another piece was left hanging
    const movedHanging = hangingAfter.find(h => h.square === playedMove.to);
    if (movedHanging && cpLoss >= 120) {
      reasons.push(
        `Moving your ${pieceName} to ${toAlg} leaves it ${movedHanging.undefended ? 'undefended' : 'vulnerable to a cheaper piece'} where ${oppName} can win it.`
      );
    } else if (newlyHanging.length > 0 && cpLoss >= 100) {
      const h = newlyHanging[0];
      reasons.push(
        `Leaves your ${PIECE_NAMES[h.piece.type]} on ${h.alg} ${h.undefended ? 'undefended' : 'exposed'} to capture.`
      );
    } else if (hangingBefore.length > 0 && hangingAfter.some(h => h.square === hangingBefore[0].square) && cpLoss >= 120) {
      const h = hangingBefore[0];
      reasons.push(
        `Your ${PIECE_NAMES[h.piece.type]} on ${h.alg} remained under attack and needed attention.`
      );
    }

    // 2. Missed tactical opportunity with bestMove
    if (reasons.length === 0 && bestMove) {
      if (bestForkTargets.length >= 2) {
        const names = bestForkTargets.slice(0, 2).map(t => `${PIECE_NAMES[t.piece.type]} on ${t.alg}`).join(' and ');
        reasons.push(`Missed a tactical fork with ${bestSan}, attacking the ${names}.`);
      } else if (bestMove.captured && PIECE_VALUES[bestMove.captured.type] >= 300) {
        const capName = PIECE_NAMES[bestMove.captured.type];
        reasons.push(`You had a strong capture available — ${bestSan} wins the ${capName} on ${squareToAlgebraic(bestMove.to)}.`);
      } else if (bestMove.promotion) {
        reasons.push(`Missed a pawn promotion with ${bestSan}.`);
      } else if (bestMove.isCastle) {
        reasons.push(`Castling (${bestSan}) would have secured your king and connected your rooks.`);
      } else if (ply <= 14 && playedMove.piece.type === QUEEN && countUndevelopedMinors(engineBefore, mover) >= 2) {
        reasons.push(`Bringing the queen out early can lose tempo; prioritize developing knights and bishops first.`);
      } else if (ply <= 14 && bestMove.piece.type !== PAWN && (bestMove.piece.type === KNIGHT || bestMove.piece.type === BISHOP)) {
        reasons.push(`Developing actively with ${bestSan} improves piece coordination and central control.`);
      } else if (endgame && bestMove.piece.type === KING) {
        reasons.push(`In the endgame, activating your king with ${bestSan} is critical.`);
      }
    }

    if (reasons.length === 0) {
      if (classification === 'blunder') {
        reasons.push(`${playedSan} concedes a decisive tactical advantage to ${oppName}.`);
      } else if (classification === 'mistake') {
        reasons.push(`${playedSan} weakens your position and gives ${oppName} strong counterplay.`);
      } else {
        reasons.push(`${playedSan} is slightly passive and cedes a small edge.`);
      }
    }

    if (bestSan && bestSan !== playedSan) {
      reasons.push(`Better was ${bestSan}.`);
    }
    return reasons.join(' ');
  }

  // Positive moves: Brilliant, Best, Good
  if (classification === 'brilliant') {
    if (forkTargets.length >= 2) {
      return `Brilliant tactic! ${playedSan} sacrifices or risks material to fork ${oppName}'s pieces decisively.`;
    }
    return `Brilliant move! ${playedSan} finds a sharp tactical sacrifice that keeps the initiative.`;
  }

  if (playedMove.isCastle) {
    return `${playedSan} tucks your king safely behind its pawn shield and activates the rook.`;
  }

  if (playedMove.promotion) {
    return `Strong promotion with ${playedSan}, converting your passed pawn into decisive firepower.`;
  }

  if (forkTargets.length >= 2) {
    const names = forkTargets.slice(0, 2).map(t => `${PIECE_NAMES[t.piece.type]} on ${t.alg}`).join(' and ');
    return `Sharp double attack! ${playedSan} simultaneously threatens the ${names}.`;
  }

  if (playedMove.captured) {
    const capName = PIECE_NAMES[playedMove.captured.type];
    if (PIECE_VALUES[playedMove.captured.type] > PIECE_VALUES[playedMove.piece.type]) {
      return `Clean tactical win — ${playedSan} captures a more valuable ${capName}.`;
    }
    return `Accurate capture with ${playedSan}, keeping the balance in your favor.`;
  }

  if (engineAfter.isInCheck(opp)) {
    return `Active check with ${playedSan}, seizing the initiative and forcing ${oppName} to respond.`;
  }

  if (endgame && playedMove.piece.type === KING && EXTENDED_CENTER.has(playedMove.to)) {
    return `Great endgame technique — centralizing your king with ${playedSan} helps control key squares.`;
  }

  if (ply <= 14) {
    const backRow = mover === WHITE ? 7 : 0;
    if ((playedMove.piece.type === KNIGHT || playedMove.piece.type === BISHOP) && (playedMove.from >> 3) === backRow) {
      return `Sound development — ${playedSan} brings your ${pieceName} into play toward the center.`;
    }
    if (playedMove.piece.type === PAWN && CENTER_SQUARES.has(playedMove.to)) {
      return `Claims vital central space with ${playedSan}, opening lines for your pieces.`;
    }
  }

  if (classification === 'best') {
    return `Spot-on! ${playedSan} is the top engine choice, maintaining maximum pressure.`;
  }

  return `Solid move — ${playedSan} keeps your position healthy and well-coordinated.`;
}

// ============================================================================
// Main Coaching Analysis API
// ============================================================================

export function analyzePlayerMove(engineBefore, playedMoveInput, options = {}) {
  const matched = engineBefore.findLegalMove(playedMoveInput);
  if (!matched) return null;

  const mover = engineBefore.turn;
  const playedSan = engineBefore.moveToSan(matched);
  const playedUci = moveToUci(matched);

  const engineAfter = engineBefore.clone();
  engineAfter.makeMove(matched);

  const uciAfter = engineAfter.getUciHistory();
  const isStandardStart = engineBefore.initialFen === STARTING_FEN;
  const openingAfter = isStandardStart
    ? identifyOpening(uciAfter)
    : { eco: '', name: 'Custom Position', plan: '', inBook: false, bookMoves: [] };
  const plyAfter = uciAfter.length;

  // 1. Opening Book Move?
  if (isStandardStart && plyAfter <= 12 && openingAfter.inBook && !options.ignoreBook) {
    const staticEvalWhite = evaluatePosition(engineAfter);
    const meta = CLASSIFICATIONS.book;
    return {
      classification: meta.id,
      meta,
      playedMove: matched,
      playedSan,
      playedUci,
      bestMove: matched,
      bestSan: playedSan,
      bestUci: playedUci,
      bestArrow: null,
      cpLoss: 0,
      scoreWhite: staticEvalWhite,
      evalText: formatEval(staticEvalWhite),
      opening: openingAfter,
      explanation: `${openingAfter.name}: ${openingAfter.plan}`,
      color: mover
    };
  }

  // 2. Search best move from position BEFORE player's move
  const analysisDepth = options.depth ?? 3;
  const search = searchBestMove(engineBefore, {
    depth: analysisDepth,
    timeLimitMs: options.timeLimitMs ?? 240,
    quiescenceDepth: 4,
    useBook: false,
    noiseCp: 0,
    suboptimalChance: 0,
    forceEval: true
  });

  const bestMove = search.move || matched;
  const bestUci = moveToUci(bestMove);
  const bestSan = engineBefore.moveToSan(bestMove);
  const bestScore = search.score;

  let playedScore = bestScore;
  let scoreWhiteAfter = search.scoreWhite;

  if (playedUci !== bestUci) {
    const evalPlayed = evaluateMove(engineBefore, matched, {
      depth: Math.max(2, search.depth),
      timeLimitMs: 170,
      quiescenceDepth: 4
    });
    if (evalPlayed) {
      playedScore = evalPlayed.score;
      scoreWhiteAfter = evalPlayed.scoreWhite;
    }
  } else {
    // Re-express score from White's POV after move
    scoreWhiteAfter = mover === WHITE ? playedScore : -playedScore;
  }

  const cpLoss = playedUci === bestUci ? 0 : effectiveCpLoss(bestScore, playedScore);

  // Determine classification
  let classId = 'best';

  // Check Brilliant criteria: near-best tactical sacrifice / only move
  const isSacrifice = (() => {
    if (playedMoveInput && matched.piece.type === PAWN) return false;
    const opp = oppositeColor(mover);
    const attackers = engineAfter.getAttackers(matched.to, opp);
    if (attackers.length === 0) return false;
    const minAtt = Math.min(...attackers.map(a => PIECE_VALUES[a.piece.type]));
    const movedVal = PIECE_VALUES[matched.piece.type];
    const capVal = matched.captured ? PIECE_VALUES[matched.captured.type] : 0;
    return (minAtt < movedVal && capVal < movedVal) || (engineAfter.getAttackers(matched.to, mover).length === 0 && capVal < movedVal);
  })();

  let secondBestGap = 0;
  if (search.rootResults && search.rootResults.length > 1) {
    const sorted = [...search.rootResults].sort((a, b) => b.score - a.score);
    secondBestGap = sorted[0].score - sorted[1].score;
  }

  if (cpLoss <= 15 && isSacrifice && playedScore >= 120 && secondBestGap >= 110 && !engineBefore.isInCheck(mover)) {
    classId = 'brilliant';
  } else if (playedUci === bestUci || cpLoss <= 15) {
    classId = 'best';
  } else if (cpLoss <= 55) {
    classId = 'good';
  } else if (cpLoss <= 125) {
    classId = 'inaccuracy';
  } else if (cpLoss <= 250) {
    classId = 'mistake';
  } else {
    classId = 'blunder';
  }

  const meta = CLASSIFICATIONS[classId];
  const explanation = describeMoveQualityReason(
    engineBefore,
    engineAfter,
    matched,
    playedSan,
    bestMove,
    bestSan,
    classId,
    cpLoss,
    { bestScore, playedScore }
  );

  const showBestArrow = (classId === 'inaccuracy' || classId === 'mistake' || classId === 'blunder') && bestUci !== playedUci;

  return {
    classification: classId,
    meta,
    playedMove: matched,
    playedSan,
    playedUci,
    bestMove,
    bestSan,
    bestUci,
    bestArrow: showBestArrow ? { from: bestMove.from, to: bestMove.to, type: 'best' } : null,
    cpLoss,
    scoreWhite: scoreWhiteAfter,
    evalText: formatEval(scoreWhiteAfter),
    opening: openingAfter,
    explanation,
    color: mover
  };
}

// ============================================================================
// Tiered Hint System
// ============================================================================

function buildHintConcept(engine, bestMove, openingInfo) {
  const mover = engine.turn;
  const ply = engine.history.length;
  const after = engine.clone();
  after.makeMoveInternal(bestMove);

  const status = after.getGameStatus();
  if (status.over && status.reason === 'checkmate') {
    return 'You have a checkmate in one move — look closely at the enemy king!';
  }

  if (engine.isInCheck(mover)) {
    return 'Your king is in check — find the cleanest way to escape, block, or capture the attacker.';
  }

  const forkTargets = detectForkTargets(after, bestMove.to, mover);
  if (forkTargets.length >= 2) {
    return 'There is a tactical double attack available that threatens two targets at once.';
  }

  if (bestMove.promotion) {
    return 'Push your passed pawn to promote and gain decisive material.';
  }

  if (bestMove.captured && PIECE_VALUES[bestMove.captured.type] >= 300) {
    return 'Look for a favorable capture that wins material or removes a key defender.';
  }

  if (bestMove.isCastle) {
    return 'Prioritize king safety — get your king out of the center and activate a rook.';
  }

  const hanging = findHangingPieces(engine, mover);
  if (hanging.length > 0 && (bestMove.from === hanging[0].square || !findHangingPieces(after, mover).some(h => h.square === hanging[0].square))) {
    return 'One of your pieces is under threat — rescue it, defend it, or counterattack.';
  }

  if (after.isInCheck(oppositeColor(mover))) {
    return 'Look for a forcing check that seizes the initiative.';
  }

  if (isEndgame(engine) && bestMove.piece.type === KING) {
    return 'In the endgame, bring your king actively toward the center to support your pawns.';
  }

  if (ply <= 12) {
    if (openingInfo && openingInfo.inBook && openingInfo.name !== 'Starting Position') {
      return `Follow ${openingInfo.name} principles: ${openingInfo.plan}`;
    }
    if (bestMove.piece.type === KNIGHT || bestMove.piece.type === BISHOP) {
      return 'Develop a minor piece toward active central squares.';
    }
    if (bestMove.piece.type === PAWN && CENTER_SQUARES.has(bestMove.to)) {
      return 'Fight for central control with a central pawn advance.';
    }
  }

  if (isKingUncastledInCenter(engine, mover) && ply >= 8 && ply <= 20) {
    return 'Prepare to complete development and connect your rooks for king safety.';
  }

  return 'Improve your piece activity and coordinate your pieces toward the opponent’s weaknesses.';
}

export function getHint(engine, options = {}) {
  const legalMoves = engine.generateLegalMoves();
  if (legalMoves.length === 0) return null;

  const uciHistory = engine.getUciHistory();
  const isStandardStart = engine.initialFen === STARTING_FEN;
  const openingInfo = isStandardStart
    ? identifyOpening(uciHistory)
    : { eco: '', name: 'Custom Position', plan: '', inBook: false, bookMoves: [] };

  let bestMove = null;
  let scoreWhite = evaluatePosition(engine);
  let pv = [];
  let isBook = false;

  if (isStandardStart && uciHistory.length < 10) {
    const bookMove = getBookMove(uciHistory, engine);
    if (bookMove) {
      bestMove = bookMove;
      pv = [moveToUci(bookMove)];
      isBook = true;
    }
  }

  if (!bestMove) {
    const search = searchBestMove(engine, {
      depth: options.depth ?? 3,
      timeLimitMs: options.timeLimitMs ?? 280,
      quiescenceDepth: 4,
      useBook: false,
      noiseCp: 0,
      suboptimalChance: 0,
      forceEval: true
    });
    bestMove = search.move || legalMoves[0];
    scoreWhite = search.scoreWhite;
    pv = search.pv;
  }

  const bestSan = engine.moveToSan(bestMove);
  const fromAlg = squareToAlgebraic(bestMove.from);
  const toAlg = squareToAlgebraic(bestMove.to);
  const pieceName = PIECE_NAMES[bestMove.piece.type];

  const concept = buildHintConcept(engine, bestMove, openingInfo);
  const pieceHint = bestMove.isCastle
    ? `Look at your king on ${fromAlg} — consider castling.`
    : `Consider moving your ${capFirst(pieceName)} on ${fromAlg}.`;

  let explanation = `Play ${bestSan} (${fromAlg} → ${toAlg}). `;
  if (isBook) {
    const nextOp = identifyOpening([...uciHistory, moveToUci(bestMove)]);
    explanation += `Standard book line in the ${nextOp.name}.`;
  } else {
    explanation += concept;
  }

  return {
    concept,
    pieceHint,
    fullHint: explanation,
    bestMove,
    bestSan,
    bestUci: moveToUci(bestMove),
    fromSquare: bestMove.from,
    arrow: { from: bestMove.from, to: bestMove.to, type: 'hint' },
    explanation,
    scoreWhite,
    evalText: formatEval(scoreWhite),
    pv,
    openingName: openingInfo.name
  };
}

// ============================================================================
// Session Coach Tracker (Accuracy % & Move Quality Breakdown)
// ============================================================================

export class CoachSession {
  constructor() {
    this.analyses = new Map(); // ply (1-based) -> analysis object
  }

  reset() {
    this.analyses.clear();
  }

  recordAnalysis(ply, analysis) {
    if (analysis) {
      this.analyses.set(ply, analysis);
    }
  }

  getAnalysis(ply) {
    return this.analyses.get(ply) || null;
  }

  truncateToPly(maxPly) {
    for (const ply of Array.from(this.analyses.keys())) {
      if (ply > maxPly) {
        this.analyses.delete(ply);
      }
    }
  }

  getStats(filterColor = null) {
    const counts = {
      brilliant: 0,
      best: 0,
      book: 0,
      good: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0
    };

    let total = 0;
    let totalCpLoss = 0;

    for (const analysis of this.analyses.values()) {
      if (filterColor && analysis.color !== filterColor) continue;
      if (counts[analysis.classification] !== undefined) {
        counts[analysis.classification]++;
      }
      total++;
      totalCpLoss += Math.min(400, analysis.cpLoss || 0);
    }

    if (total === 0) {
      return {
        total: 0,
        accuracy: null,
        averageCpLoss: 0,
        counts
      };
    }

    const avgCpl = totalCpLoss / total;
    // Smooth accuracy formula inspired by standard chess analysis curves
    const rawAcc = 103.1668 * Math.exp(-0.004354 * avgCpl) - 3.1669;
    const accuracy = Math.round(Math.max(0, Math.min(100, rawAcc)));

    return {
      total,
      accuracy,
      averageCpLoss: Math.round(avgCpl),
      counts
    };
  }
}
