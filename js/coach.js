// Pure ES Module — Interactive Chess Coach (Opening Recognition, Move Analysis, Explanations, Tiered Hints, Stats)
// Zero DOM dependencies.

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
  PIECE_VALUES,
  CASTLE_WK,
  CASTLE_WQ,
  CASTLE_BK,
  CASTLE_BQ,
  oppositeColor,
  algebraicToSquare,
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

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function getPieceSquareLabel(piece, sq) {
  return `${PIECE_NAMES[piece.type]} on ${squareToAlgebraic(sq)}`;
}

function isFileOpenForColor(engine, col, color) {
  let ownPawns = 0;
  let oppPawns = 0;
  for (let row = 0; row < 8; row++) {
    const p = engine.board[(row << 3) | col];
    if (p && p.type === PAWN) {
      if (p.color === color) ownPawns++;
      else oppPawns++;
    }
  }
  if (ownPawns === 0 && oppPawns === 0) return 'open';
  if (ownPawns === 0 && oppPawns > 0) return 'half-open';
  return 'closed';
}

function isPassedPawn(engine, sq, color) {
  const row = sq >> 3;
  const col = sq & 7;
  const opp = oppositeColor(color);
  const step = color === WHITE ? -1 : 1;
  for (let r = row + step; r >= 0 && r < 8; r += step) {
    for (let dc = -1; dc <= 1; dc++) {
      const c = col + dc;
      if (c < 0 || c > 7) continue;
      const p = engine.board[(r << 3) | c];
      if (p && p.color === opp && p.type === PAWN) return false;
    }
  }
  return true;
}

function detectPinByMovedPiece(engineAfter, movedSq, mover) {
  const piece = engineAfter.board[movedSq];
  if (!piece || piece.color !== mover) return null;
  if (piece.type !== BISHOP && piece.type !== ROOK && piece.type !== QUEEN) return null;

  const opp = oppositeColor(mover);
  const dirs = [];
  if (piece.type === BISHOP || piece.type === QUEEN) dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  if (piece.type === ROOK || piece.type === QUEEN) dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);

  const r0 = movedSq >> 3;
  const c0 = movedSq & 7;

  for (const [dr, dc] of dirs) {
    let r = r0 + dr;
    let c = c0 + dc;
    let firstEnemy = null;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const sq = (r << 3) | c;
      const p = engineAfter.board[sq];
      if (p) {
        if (p.color === mover) break;
        if (!firstEnemy) {
          if (p.type === KING) break;
          firstEnemy = { square: sq, piece: p };
        } else {
          // Meaningful pin: non-pawn pinned to King/Queen/higher piece, or pawn pinned directly to King
          const validPin = firstEnemy.piece.type === PAWN
            ? p.type === KING
            : (p.type === KING || p.type === QUEEN || PIECE_VALUES[p.type] > PIECE_VALUES[firstEnemy.piece.type]);
          if (validPin) {
            return {
              pinned: firstEnemy,
              behind: { square: sq, piece: p }
            };
          }
          break;
        }
      }
      r += dr;
      c += dc;
    }
  }
  return null;
}

function getNewThreatsByMovedPiece(engineAfter, movedSq, mover) {
  const opp = oppositeColor(mover);
  const movedPiece = engineAfter.board[movedSq];
  if (!movedPiece || movedPiece.color !== mover) return [];
  const movedVal = PIECE_VALUES[movedPiece.type];
  const threats = [];

  for (let sq = 0; sq < 64; sq++) {
    const p = engineAfter.board[sq];
    if (!p || p.color !== opp || p.type === KING) continue;
    const attackers = engineAfter.getAttackers(sq, mover);
    if (!attackers.some(a => a.square === movedSq)) continue;

    const defenders = engineAfter.getAttackers(sq, opp);
    const val = PIECE_VALUES[p.type];
    const undefended = defenders.length === 0;
    const valuableTarget = val >= 300 || val > movedVal || (p.type === PAWN && CENTER_SQUARES.has(sq));

    if (undefended || valuableTarget) {
      threats.push({ square: sq, alg: squareToAlgebraic(sq), piece: p, value: val, undefended });
    }
  }

  threats.sort((a, b) => (b.undefended ? 400 : 0) + b.value - ((a.undefended ? 400 : 0) + a.value));
  return threats;
}

function getNewlyDefendedAllies(engineBefore, engineAfter, movedSq, mover) {
  const opp = oppositeColor(mover);
  const backRow = mover === WHITE ? 7 : 0;
  const defended = [];

  for (let sq = 0; sq < 64; sq++) {
    if (sq === movedSq) continue;
    const p = engineAfter.board[sq];
    if (!p || p.color !== mover || p.type === KING) continue;

    const nowDefendedByMoved = engineAfter.getAttackers(sq, mover).some(a => a.square === movedSq);
    if (!nowDefendedByMoved) continue;

    const oppAttackers = engineAfter.getAttackers(sq, opp);
    const prevDefenders = engineBefore.getAttackers(sq, mover).length;
    const nowDefenders = engineAfter.getAttackers(sq, mover).length;
    const isCentralPawn = p.type === PAWN && CENTER_SQUARES.has(sq);
    const isSafeBackRankPiece = (sq >> 3) === backRow && oppAttackers.length === 0;

    if (nowDefenders > prevDefenders && !isSafeBackRankPiece && (oppAttackers.length > 0 || isCentralPawn || p.type !== PAWN)) {
      const priority = (oppAttackers.length > 0 ? 1000 : 0) + (isCentralPawn ? 600 : PIECE_VALUES[p.type]);
      defended.push({
        square: sq,
        alg: squareToAlgebraic(sq),
        piece: p,
        underAttack: oppAttackers.length > 0,
        priority
      });
    }
  }

  defended.sort((a, b) => b.priority - a.priority);
  return defended;
}

function getControlledCenterSquares(engineAfter, movedSq, mover) {
  const squares = [];
  for (const csq of CENTER_SQUARES) {
    if (csq === movedSq) continue;
    if (engineAfter.getAttackers(csq, mover).some(a => a.square === movedSq)) {
      squares.push(squareToAlgebraic(csq));
    }
  }
  return squares;
}

function describeConcreteMoveIdea(engineBefore, move, { includeVerb = true, openingName = '' } = {}) {
  const mover = move.piece.color;
  const opp = oppositeColor(mover);
  const oppName = opp === WHITE ? 'White' : 'Black';
  const pieceName = PIECE_NAMES[move.piece.type];
  const fromAlg = squareToAlgebraic(move.from);
  const toAlg = squareToAlgebraic(move.to);
  const ply = engineBefore.history.length;

  const engineAfter = engineBefore.clone();
  engineAfter.makeMoveInternal(move);

  const afterStatus = engineAfter.getGameStatus();
  if (afterStatus.over && afterStatus.reason === 'checkmate') {
    return includeVerb ? 'Delivers immediate checkmate.' : 'delivers immediate checkmate';
  }

  const hangingBefore = findHangingPieces(engineBefore, mover);
  const hangingAfter = findHangingPieces(engineAfter, mover);
  const forkTargets = detectForkTargets(engineAfter, move.to, mover);
  const pinInfo = detectPinByMovedPiece(engineAfter, move.to, mover);
  const newThreats = getNewThreatsByMovedPiece(engineAfter, move.to, mover);
  const newlyDefended = getNewlyDefendedAllies(engineBefore, engineAfter, move.to, mover);
  const centerControlled = getControlledCenterSquares(engineAfter, move.to, mover);
  const inCheckOpp = engineAfter.isInCheck(opp);
  const endgame = isEndgame(engineAfter);
  const backRow = mover === WHITE ? 7 : 0;

  const clauses = [];

  if (move.promotion) {
    clauses.push(`promotes the pawn on ${toAlg} to a ${PIECE_NAMES[move.promotion]}`);
  }

  if (move.isCastle) {
    const side = (move.to & 7) === 6 ? 'kingside' : 'queenside';
    clauses.push(`castles ${side}, securing your king and activating the rook`);
  }

  if (forkTargets.length >= 2) {
    const names = forkTargets.slice(0, 2).map(t => getPieceSquareLabel(t.piece, t.square)).join(' and ');
    clauses.push(`forks ${oppName}'s ${names}`);
  }

  if (move.captured) {
    const capName = PIECE_NAMES[move.captured.type];
    const capVal = PIECE_VALUES[move.captured.type];
    const movedVal = PIECE_VALUES[move.piece.type];
    const wasUndefended = engineBefore.getAttackers(move.to, opp).length === 0;
    if (capVal > movedVal) {
      clauses.push(`wins the higher-value ${capName} on ${toAlg}`);
    } else if (wasUndefended) {
      clauses.push(`captures the undefended ${capName} on ${toAlg}`);
    } else {
      clauses.push(`trades into ${toAlg}, capturing the ${capName}`);
    }
  }

  // Did this rescue an attacked piece or defend a hanging ally?
  if (hangingBefore.length > 0 && clauses.length < 2) {
    const rescued = hangingBefore.find(h => h.square === move.from && !hangingAfter.some(a => a.square === move.to));
    const savedOther = hangingBefore.find(h => h.square !== move.from && !hangingAfter.some(a => a.square === h.square));
    if (rescued) {
      clauses.push(`moves your threatened ${pieceName} from ${fromAlg} to safety on ${toAlg}`);
    } else if (savedOther) {
      clauses.push(`defends your threatened ${getPieceSquareLabel(savedOther.piece, savedOther.square)}`);
    }
  }

  if (inCheckOpp && clauses.length < 2) {
    clauses.push(`gives check to seize the initiative`);
  }

  // Development off the back rank
  if ((move.piece.type === KNIGHT || move.piece.type === BISHOP) && (move.from >> 3) === backRow && clauses.length < 2) {
    const targetDesc = EXTENDED_CENTER.has(move.to) ? `toward the center (${toAlg})` : `to ${toAlg}`;
    clauses.push(`develops the ${pieceName} ${targetDesc}`);
  }

  // Pinning an enemy piece (e.g., Bg5 pinning Nf6 to Qd8, Bb5 pinning Nc6 to Ke8)
  if (pinInfo && clauses.length < 2) {
    clauses.push(`pins ${oppName}'s ${getPieceSquareLabel(pinInfo.pinned.piece, pinInfo.pinned.square)} to the ${PIECE_NAMES[pinInfo.behind.piece.type]}`);
  }

  // Rook to open/half-open file
  if (move.piece.type === ROOK && clauses.length < 2) {
    const fileStatus = isFileOpenForColor(engineAfter, move.to & 7, mover);
    if (fileStatus === 'open' || fileStatus === 'half-open') {
      clauses.push(`places the rook on the ${fileStatus} ${FILES[move.to & 7]}-file`);
    }
  }

  // Central pawn push or passed pawn advance
  if (move.piece.type === PAWN && clauses.length < 2) {
    if (isPassedPawn(engineAfter, move.to, mover) && ((mover === WHITE && (move.to >> 3) <= 3) || (mover === BLACK && (move.to >> 3) >= 4))) {
      clauses.push(`pushes your passed pawn to ${toAlg}`);
    } else if (CENTER_SQUARES.has(move.to)) {
      clauses.push(`claims central space on ${toAlg}, opening lines for your pieces`);
    } else if (EXTENDED_CENTER.has(move.to)) {
      clauses.push(`supports your central pawn structure from ${toAlg}`);
    } else if (ply <= 16 && ((mover === WHITE && (move.to === 41 || move.to === 46)) || (mover === BLACK && (move.to === 17 || move.to === 22)))) {
      clauses.push(`prepares to fianchetto the bishop on the long diagonal`);
    }
  }

  // Newly defended friendly piece or central pawn (e.g., Nc3 defending e4!)
  if (newlyDefended.length > 0 && clauses.length < 2) {
    const ally = newlyDefended[0];
    const verb = ally.underAttack ? 'protects your attacked' : 'reinforces your';
    clauses.push(`${verb} ${getPieceSquareLabel(ally.piece, ally.square)}`);
  }

  // New tactical pressure on enemy piece/central pawn
  if (newThreats.length > 0 && forkTargets.length < 2 && !pinInfo && clauses.length < 2) {
    const target = newThreats[0];
    const qual = target.undefended ? 'undefended ' : '';
    clauses.push(`pressures ${oppName}'s ${qual}${getPieceSquareLabel(target.piece, target.square)}`);
  }

  // Central square control (especially great for Nc3, Nf3, Bc4, etc.)
  if (centerControlled.length > 0 && clauses.length < 2 && !move.isCastle) {
    const sqText = centerControlled.slice(0, 2).join(' and ');
    clauses.push(`fights for control of ${sqText}`);
  }

  // Endgame king centralization
  if (endgame && move.piece.type === KING && EXTENDED_CENTER.has(move.to) && clauses.length < 2) {
    clauses.push(`centralizes the king for the endgame`);
  }

  // Opening name tie-in if available and short
  if (openingName && clauses.length < 2) {
    clauses.push(`steers into the ${openingName}`);
  }

  // Concrete fallback based on piece repositioning (never generic fluff)
  if (clauses.length === 0) {
    if (move.piece.type === PAWN) {
      clauses.push(`gains space on ${toAlg} and adjusts the pawn structure`);
    } else if (move.piece.type === KING) {
      clauses.push(`improves king safety on ${toAlg}`);
    } else if (EXTENDED_CENTER.has(move.to)) {
      clauses.push(`repositions the ${pieceName} to an active central square (${toAlg})`);
    } else {
      clauses.push(`improves ${pieceName} coordination from ${fromAlg} to ${toAlg}`);
    }
  }

  const combined = clauses.length === 1
    ? clauses[0]
    : `${clauses[0]} and ${clauses[1]}`;

  return includeVerb ? `${capFirst(combined)}.` : combined;
}

function buildFollowUpAdvice(engineAfter, mover, playedMove, classification) {
  const status = engineAfter.getGameStatus();
  if (status.over) return null;

  const opp = oppositeColor(mover);
  const oppName = opp === WHITE ? 'White' : 'Black';
  const ply = engineAfter.history.length;

  // 1. Immediate hanging/attacked piece warning
  const hanging = findHangingPieces(engineAfter, mover);
  if (hanging.length > 0) {
    const top = hanging[0];
    return {
      kind: 'warning',
      text: `Watch out: your ${getPieceSquareLabel(top.piece, top.square)} is ${top.undefended ? 'undefended' : 'under fire'} — plan to defend or move it next.`
    };
  }

  // 2. Check if any central pawn is attacked and undefended
  for (const csq of CENTER_SQUARES) {
    const p = engineAfter.board[csq];
    if (p && p.color === mover && p.type === PAWN) {
      const att = engineAfter.getAttackers(csq, opp);
      const def = engineAfter.getAttackers(csq, mover);
      if (att.length > def.length) {
        return {
          kind: 'warning',
          text: `Watch for ${oppName} targeting your ${squareToAlgebraic(csq)} pawn — keep an eye on defending or advancing it.`
        };
      }
    }
  }

  // 3. Uncastled king reminder in opening/early middlegame
  if (ply >= 8 && ply <= 22 && isKingUncastledInCenter(engineAfter, mover)) {
    const undeveloped = countUndevelopedMinors(engineAfter, mover);
    if (undeveloped === 0) {
      return {
        kind: 'plan',
        text: 'Next priority: castle to tuck your king away and connect your rooks.'
      };
    }
    return {
      kind: 'plan',
      text: `Next priority: finish developing your remaining minor piece${undeveloped > 1 ? 's' : ''} and prepare to castle.`
    };
  }

  // 4. Opening development reminder
  if (ply <= 12) {
    const undeveloped = countUndevelopedMinors(engineAfter, mover);
    if (undeveloped >= 2 && !playedMove.isCastle) {
      return {
        kind: 'plan',
        text: `Next idea: develop your remaining knights and bishops toward the center before launching an attack.`
      };
    }
  }

  // 5. Endgame king activity or passed pawn plan
  if (isEndgame(engineAfter)) {
    const ksq = engineAfter.kingSquares[mover];
    if (!EXTENDED_CENTER.has(ksq)) {
      return {
        kind: 'plan',
        text: 'Endgame tip: march your king toward the center to support your pawns and restrict enemy pieces.'
      };
    }
    for (let sq = 0; sq < 64; sq++) {
      const p = engineAfter.board[sq];
      if (p && p.color === mover && p.type === PAWN && isPassedPawn(engineAfter, sq, mover)) {
        return {
          kind: 'plan',
          text: `Endgame plan: support and advance your passed pawn on ${squareToAlgebraic(sq)}.`
        };
      }
    }
  }

  // 6. Suboptimal move encouragement
  if (classification === 'mistake' || classification === 'blunder') {
    return {
      kind: 'warning',
      text: 'Tip: hover any suggested option above to preview its arrow on the board, or undo and retry the position.'
    };
  }

  return null;
}

function buildAlternativesList(engineBefore, playedMove, playedScore, candidates, mover, classification) {
  const playedUci = moveToUci(playedMove);
  const isStandardStart = engineBefore.initialFen === STARTING_FEN;
  const uciBefore = engineBefore.getUciHistory();
  const isSuboptimal = classification === 'inaccuracy' || classification === 'mistake' || classification === 'blunder';

  const seen = new Set([playedUci]);
  const deduped = [];
  for (const item of candidates) {
    if (!item || !item.move) continue;
    const uci = moveToUci(item.move);
    if (seen.has(uci)) continue;
    seen.add(uci);
    deduped.push({ ...item, uci });
  }

  deduped.sort((a, b) => b.score - a.score);

  const selected = [];
  for (const cand of deduped) {
    if (selected.length >= 3) break;
    const deltaCp = cand.score - playedScore;

    // When the player already played well, only surface genuinely viable alternatives (within 1.5 pawns)
    if (!isSuboptimal && deltaCp < -150 && selected.length >= 1) continue;
    // When the player blundered/erred, focus on moves that clearly outperform the played move
    if (isSuboptimal && deltaCp < 20 && selected.length >= 1) continue;

    const san = engineBefore.moveToSan(cand.move);
    const scoreWhite = mover === WHITE ? cand.score : -cand.score;
    const evalText = formatEval(scoreWhite);

    let openingTag = '';
    if (isStandardStart && uciBefore.length < 10) {
      const op = identifyOpening([...uciBefore, cand.uci]);
      if (op.inBook && op.name && op.name !== 'Starting Position') {
        openingTag = op.name;
      }
    }

    let relation = 'equal';
    let deltaLabel = '≈ equal';
    if (cand.score >= MATE_THRESHOLD && playedScore < MATE_THRESHOLD) {
      relation = 'better';
      deltaLabel = 'Forces mate';
    } else if (deltaCp >= 30) {
      relation = 'better';
      deltaLabel = `+${(deltaCp / 100).toFixed(1)} better`;
    } else if (deltaCp <= -30) {
      relation = 'playable';
      deltaLabel = `${(deltaCp / 100).toFixed(1)}`;
    }

    const idea = describeConcreteMoveIdea(engineBefore, cand.move, {
      includeVerb: true,
      openingName: openingTag
    });

    selected.push({
      san,
      uci: cand.uci,
      from: cand.move.from,
      to: cand.move.to,
      scoreWhite,
      evalText,
      deltaCp: Math.round(deltaCp),
      relation,
      deltaLabel,
      reason: idea
    });
  }

  return selected;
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
  const bestForkTargets = (() => {
    if (!bestMove) return [];
    const tmp = engineBefore.clone();
    tmp.makeMoveInternal(bestMove);
    return detectForkTargets(tmp, bestMove.to, mover);
  })();

  // Suboptimal moves: explain concrete tactical/positional drawback + why bestMove is stronger
  if (classification === 'blunder' || classification === 'mistake' || classification === 'inaccuracy') {
    const reasons = [];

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

    if (bestMove && bestSan && bestSan !== playedSan && !reasons[0].includes(bestSan)) {
      const bestWhy = describeConcreteMoveIdea(engineBefore, bestMove, { includeVerb: false });
      reasons.push(`${bestSan} was stronger — it ${bestWhy}.`);
    }
    return reasons.join(' ');
  }

  // Positive moves: Brilliant, Best, Good — always explain concretely what the move achieves
  const concreteIdea = describeConcreteMoveIdea(engineBefore, playedMove, { includeVerb: false });

  if (classification === 'brilliant') {
    return `Brilliant move! ${playedSan} risks material tactically and ${concreteIdea}.`;
  }

  if (classification === 'best') {
    return `Top choice! ${playedSan} ${concreteIdea}.`;
  }

  // Good move: note what it achieves + mention if bestSan was slightly sharper
  if (bestMove && bestSan && bestSan !== playedSan && cpLoss >= 25) {
    const bestWhy = describeConcreteMoveIdea(engineBefore, bestMove, { includeVerb: false });
    return `Solid move — ${playedSan} ${concreteIdea}. (${bestSan} was slightly sharper: it ${bestWhy}.)`;
  }

  return `Solid move — ${playedSan} ${concreteIdea}.`;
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

  const uciBefore = engineBefore.getUciHistory();
  const uciAfter = engineAfter.getUciHistory();
  const isStandardStart = engineBefore.initialFen === STARTING_FEN;
  const openingBefore = isStandardStart
    ? identifyOpening(uciBefore)
    : { eco: '', name: 'Custom Position', plan: '', inBook: false, bookMoves: [] };
  const openingAfter = isStandardStart
    ? identifyOpening(uciAfter)
    : { eco: '', name: 'Custom Position', plan: '', inBook: false, bookMoves: [] };
  const plyAfter = uciAfter.length;

  // 1. Opening Book Move? Still surface sibling book / top engine alternatives & concrete why!
  if (isStandardStart && plyAfter <= 12 && openingAfter.inBook && !options.ignoreBook) {
    const staticEvalWhite = evaluatePosition(engineAfter);
    const playedScoreMover = mover === WHITE ? staticEvalWhite : -staticEvalWhite;
    const meta = CLASSIFICATIONS.book;

    const bookCandidates = [];
    for (const uci of (openingBefore.bookMoves || [])) {
      if (uci === playedUci) continue;
      const altMove = engineBefore.findLegalMove(uci);
      if (!altMove) continue;
      const altAfter = engineBefore.clone();
      altAfter.makeMoveInternal(altMove);
      const altEvalW = evaluatePosition(altAfter);
      bookCandidates.push({
        move: altMove,
        score: mover === WHITE ? altEvalW : -altEvalW
      });
    }

    // If fewer than 2 sibling book moves exist, run a quick lightweight depth-2 probe for sound alternatives
    if (bookCandidates.length < 2) {
      const quickSearch = searchBestMove(engineBefore, {
        depth: 2,
        timeLimitMs: 80,
        quiescenceDepth: 2,
        useBook: false,
        noiseCp: 0,
        suboptimalChance: 0,
        forceEval: true
      });
      for (const r of (quickSearch.rootResults || [])) {
        bookCandidates.push(r);
      }
    }

    const alternatives = buildAlternativesList(engineBefore, matched, playedScoreMover, bookCandidates, mover, meta.id);
    const concreteIdea = describeConcreteMoveIdea(engineBefore, matched, { includeVerb: false });
    const followUp = buildFollowUpAdvice(engineAfter, mover, matched, meta.id);

    const bookExplanation = openingAfter.plan
      ? `${openingAfter.name}: ${openingAfter.plan}`
      : `${openingAfter.name} — ${playedSan} ${concreteIdea}.`;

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
      explanation: bookExplanation,
      alternatives,
      alternativesHeading: 'Other opening options',
      followUp,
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

  // Build ranked candidate alternatives with concrete reasons
  const candidatePool = [
    ...(bestUci !== playedUci ? [{ move: bestMove, score: bestScore }] : []),
    ...(search.rootResults || [])
  ];
  const alternatives = buildAlternativesList(engineBefore, matched, playedScore, candidatePool, mover, classId);
  const isSuboptimal = classId === 'inaccuracy' || classId === 'mistake' || classId === 'blunder';
  const alternativesHeading = isSuboptimal ? 'Better options to consider' : 'Other strong options';
  const followUp = buildFollowUpAdvice(engineAfter, mover, matched, classId);

  const showBestArrow = isSuboptimal && bestUci !== playedUci;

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
    alternatives,
    alternativesHeading,
    followUp,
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

// ============================================================================
// Mid-Game Interactive Coach Q&A ("Ask the Coach" — 100% Client-Side Engine)
// ============================================================================

function colorName(color) {
  return color === WHITE ? 'White' : 'Black';
}

function describeAdvantage(scoreWhite, perspectiveColor) {
  const evalText = formatEval(scoreWhite);
  if (Math.abs(scoreWhite) >= MATE_THRESHOLD) {
    const winner = scoreWhite > 0 ? 'White' : 'Black';
    const plies = Math.max(1, MATE_SCORE - Math.abs(scoreWhite));
    const moves = Math.max(1, Math.ceil(plies / 2));
    return {
      summary: `${winner} has a forced checkmate in ${moves} (${evalText})`,
      tone: (scoreWhite > 0) === (perspectiveColor === WHITE) ? 'emerald' : 'crimson',
      evalText
    };
  }

  const abs = Math.abs(scoreWhite);
  const leader = scoreWhite >= 0 ? 'White' : 'Black';
  const isUserAhead = (scoreWhite >= 0 && perspectiveColor === WHITE) || (scoreWhite <= 0 && perspectiveColor === BLACK);

  if (abs < 35) {
    return { summary: `The position is balanced (${evalText})`, tone: 'neutral', evalText };
  }
  if (abs < 110) {
    return {
      summary: `${leader} has a slight edge (${evalText})`,
      tone: isUserAhead ? 'emerald' : 'amber',
      evalText
    };
  }
  if (abs < 260) {
    return {
      summary: `${leader} holds a clear advantage (${evalText})`,
      tone: isUserAhead ? 'emerald' : 'amber',
      evalText
    };
  }
  return {
    summary: `${leader} has a decisive advantage (${evalText})`,
    tone: isUserAhead ? 'emerald' : 'crimson',
    evalText
  };
}

function getGamePhase(engine) {
  if (isEndgame(engine)) return 'endgame';
  if (engine.history.length <= 14 && engine.initialFen === STARTING_FEN) return 'opening';
  return 'middlegame';
}

function countMaterialImbalances(engine) {
  const counts = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 }
  };
  for (let sq = 0; sq < 64; sq++) {
    const p = engine.board[sq];
    if (!p || p.type === KING) continue;
    counts[p.color][p.type]++;
  }
  const mat = engine.getMaterialSummary();
  const notes = [];
  if (counts.w.b >= 2 && counts.b.b < 2) notes.push('White has the bishop pair');
  if (counts.b.b >= 2 && counts.w.b < 2) notes.push('Black has the bishop pair');
  return { counts, mat, notes };
}

function analyzeKingSafety(engine, color) {
  const opp = oppositeColor(color);
  const ksq = engine.kingSquares[color];
  const kr = ksq >> 3;
  const kc = ksq & 7;
  const inCheck = engine.isInCheck(color);
  const homeRow = color === WHITE ? 7 : 0;
  const uncastledCenter = isKingUncastledInCenter(engine, color);
  const castledKingside = kr === homeRow && kc >= 6;
  const castledQueenside = kr === homeRow && kc <= 2;
  const castled = castledKingside || castledQueenside;

  const canCastleK = Boolean(engine.castling & (color === WHITE ? CASTLE_WK : CASTLE_BK));
  const canCastleQ = Boolean(engine.castling & (color === WHITE ? CASTLE_WQ : CASTLE_BQ));

  // Count friendly pawn shield directly in front of king
  let shieldPawns = 0;
  const shieldRow = color === WHITE ? kr - 1 : kr + 1;
  if (shieldRow >= 0 && shieldRow <= 7) {
    for (let dc = -1; dc <= 1; dc++) {
      const c = kc + dc;
      if (c < 0 || c > 7) continue;
      const p = engine.board[(shieldRow << 3) | c];
      if (p && p.color === color && p.type === PAWN) shieldPawns++;
    }
  }

  // Count distinct enemy pieces attacking squares adjacent to the king
  const ringAttackers = new Set();
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = kr + dr;
      const c = kc + dc;
      if (r < 0 || r > 7 || c < 0 || c > 7) continue;
      const sq = (r << 3) | c;
      const atts = engine.getAttackers(sq, opp);
      for (const a of atts) {
        if (a.piece.type !== KING) ringAttackers.add(a.square);
      }
    }
  }

  const fileStatus = isFileOpenForColor(engine, kc, color);
  const exposed = inCheck || ringAttackers.size >= 3 || (uncastledCenter && engine.history.length >= 10) || (fileStatus === 'open' && !isEndgame(engine));

  let summary;
  if (inCheck) {
    summary = `${colorName(color)}'s king on ${squareToAlgebraic(ksq)} is in check right now`;
  } else if (castled) {
    const side = castledKingside ? 'kingside' : 'queenside';
    if (ringAttackers.size >= 3) {
      summary = `${colorName(color)} is castled ${side} (${squareToAlgebraic(ksq)}), but ${ringAttackers.size} enemy pieces are eyeing the king`;
    } else if (shieldPawns <= 1 && !isEndgame(engine)) {
      summary = `${colorName(color)} is castled ${side} (${squareToAlgebraic(ksq)}), though its pawn shield is thin`;
    } else {
      summary = `${colorName(color)}'s king is safely tucked away on ${squareToAlgebraic(ksq)}`;
    }
  } else if (uncastledCenter) {
    if (canCastleK || canCastleQ) {
      summary = `${colorName(color)}'s king is still in the center on ${squareToAlgebraic(ksq)} (castling still available)`;
    } else {
      summary = `${colorName(color)}'s king is stuck in the center on ${squareToAlgebraic(ksq)} without castling rights`;
    }
  } else {
    summary = `${colorName(color)}'s king stands on ${squareToAlgebraic(ksq)}`;
  }

  return {
    ksq,
    alg: squareToAlgebraic(ksq),
    inCheck,
    castled,
    uncastledCenter,
    canCastleK,
    canCastleQ,
    shieldPawns,
    ringAttackerCount: ringAttackers.size,
    fileStatus,
    exposed,
    summary
  };
}

function analyzePawnStructure(engine, color) {
  const pawnsByFile = Array.from({ length: 8 }, () => []);
  const passed = [];
  const centerPawns = [];

  for (let sq = 0; sq < 64; sq++) {
    const p = engine.board[sq];
    if (!p || p.color !== color || p.type !== PAWN) continue;
    const col = sq & 7;
    pawnsByFile[col].push(sq);
    if (CENTER_SQUARES.has(sq)) centerPawns.push(squareToAlgebraic(sq));
    if (isPassedPawn(engine, sq, color)) passed.push(squareToAlgebraic(sq));
  }

  const doubledFiles = [];
  const isolatedFiles = [];
  for (let c = 0; c < 8; c++) {
    if (pawnsByFile[c].length >= 2) doubledFiles.push(FILES[c]);
    if (pawnsByFile[c].length > 0) {
      const left = c > 0 ? pawnsByFile[c - 1].length : 0;
      const right = c < 7 ? pawnsByFile[c + 1].length : 0;
      if (left === 0 && right === 0) isolatedFiles.push(FILES[c]);
    }
  }

  return { centerPawns, passed, doubledFiles, isolatedFiles };
}

function findActivePins(engine, attackerColor) {
  const pins = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = engine.board[sq];
    if (!p || p.color !== attackerColor) continue;
    if (p.type !== BISHOP && p.type !== ROOK && p.type !== QUEEN) continue;
    const pin = detectPinByMovedPiece(engine, sq, attackerColor);
    if (pin) {
      pins.push({ pinnerSq: sq, pinner: p, ...pin });
    }
  }
  return pins;
}

function getTopCandidates(engine, { depth = 3, timeLimitMs = 200, maxCount = 3 } = {}) {
  const legalMoves = engine.generateLegalMoves();
  if (legalMoves.length === 0) return { search: null, candidates: [] };

  const mover = engine.turn;
  const search = searchBestMove(engine, {
    depth,
    timeLimitMs,
    quiescenceDepth: 4,
    useBook: false,
    noiseCp: 0,
    suboptimalChance: 0,
    forceEval: true
  });

  const pool = [];
  if (search.move) {
    pool.push({ move: search.move, score: search.score });
  }
  for (const r of (search.rootResults || [])) {
    pool.push(r);
  }

  const seen = new Set();
  const deduped = [];
  for (const item of pool) {
    if (!item || !item.move) continue;
    const uci = moveToUci(item.move);
    if (seen.has(uci)) continue;
    seen.add(uci);
    deduped.push({ ...item, uci });
  }
  deduped.sort((a, b) => b.score - a.score);

  const uciHistory = engine.getUciHistory();
  const isStandardStart = engine.initialFen === STARTING_FEN;
  const topScore = deduped.length > 0 ? deduped[0].score : 0;
  const candidates = [];

  for (let i = 0; i < deduped.length && candidates.length < maxCount; i++) {
    const item = deduped[i];
    if (i > 0 && topScore - item.score > 160 && candidates.length >= 1) continue;

    const san = engine.moveToSan(item.move);
    const scoreWhite = mover === WHITE ? item.score : -item.score;
    let openingTag = '';
    if (isStandardStart && uciHistory.length < 10) {
      const op = identifyOpening([...uciHistory, item.uci]);
      if (op.inBook && op.name && op.name !== 'Starting Position') {
        openingTag = op.name;
      }
    }

    candidates.push({
      move: item.move,
      san,
      uci: item.uci,
      from: item.move.from,
      to: item.move.to,
      score: item.score,
      scoreWhite,
      evalText: formatEval(scoreWhite),
      label: i === 0 ? 'Top choice' : `Option ${i + 1}`,
      arrowType: i === 0 ? 'best' : 'alt',
      reason: describeConcreteMoveIdea(engine, item.move, { includeVerb: true, openingName: openingTag })
    });
  }

  return { search, candidates };
}

function detectOpponentThreats(engine, defenderColor) {
  const opp = oppositeColor(defenderColor);
  const hanging = findHangingPieces(engine, defenderColor);
  const attackedCenterPawns = [];

  for (const csq of CENTER_SQUARES) {
    const p = engine.board[csq];
    if (p && p.color === defenderColor && p.type === PAWN) {
      const att = engine.getAttackers(csq, opp);
      const def = engine.getAttackers(csq, defenderColor);
      if (att.length > def.length) {
        attackedCenterPawns.push({ square: csq, alg: squareToAlgebraic(csq), attackers: att.length, defenders: def.length });
      }
    }
  }

  let tacticalThreat = null;
  const status = engine.getGameStatus();

  if (!status.over) {
    const probe = engine.clone();
    let canProbe = false;

    if (probe.turn === opp) {
      canProbe = true;
    } else if (!probe.isInCheck(defenderColor) && !probe.isInCheck(opp)) {
      // Null-move probe: see what opponent would do if given a free move right now
      probe.turn = opp;
      probe.epSquare = -1;
      canProbe = true;
    }

    if (canProbe) {
      const baselineW = evaluatePosition(engine);
      const baselineOpp = opp === WHITE ? baselineW : -baselineW;
      const threatSearch = searchBestMove(probe, {
        depth: 2,
        timeLimitMs: 130,
        quiescenceDepth: 3,
        useBook: false,
        noiseCp: 0,
        suboptimalChance: 0
      });

      if (threatSearch && threatSearch.move) {
        const tm = threatSearch.move;
        const afterThreat = probe.clone();
        afterThreat.makeMoveInternal(tm);
        const afterStatus = afterThreat.getGameStatus();
        const isMate = afterStatus.over && afterStatus.reason === 'checkmate';
        const isFork = detectForkTargets(afterThreat, tm.to, opp).length >= 2;
        const isWinningCap = Boolean(tm.captured && (
          PIECE_VALUES[tm.captured.type] >= PIECE_VALUES[tm.piece.type] ||
          probe.getAttackers(tm.to, defenderColor).length === 0
        ));
        const swing = threatSearch.score - baselineOpp;

        if (isMate || threatSearch.score >= MATE_THRESHOLD || isFork || isWinningCap || tm.promotion || swing >= 130) {
          tacticalThreat = {
            move: tm,
            san: probe.moveToSan(tm),
            uci: moveToUci(tm),
            from: tm.from,
            to: tm.to,
            isMate: isMate || threatSearch.score >= MATE_THRESHOLD,
            isFork,
            swing: Math.round(swing),
            description: describeConcreteMoveIdea(probe, tm, { includeVerb: false })
          };
        }
      }
    }
  }

  const enemyPins = findActivePins(engine, opp);
  return { hanging, attackedCenterPawns, tacticalThreat, enemyPins };
}

const PIECE_WORD_TO_TYPE = {
  pawn: PAWN,
  knight: KNIGHT,
  horse: KNIGHT,
  bishop: BISHOP,
  rook: ROOK,
  castle: ROOK,
  queen: QUEEN,
  king: KING
};

const CHESS_CONCEPTS = {
  fork: {
    name: 'Fork',
    summary: 'A fork is a single move that attacks two or more enemy pieces at the same time, forcing the opponent to lose material.',
    tip: 'Knights are especially dangerous forkers because they jump over pieces and cannot be blocked.'
  },
  pin: {
    name: 'Pin',
    summary: 'A pin restricts an enemy piece from moving because doing so would expose a more valuable piece (or the king, in an absolute pin) behind it.',
    tip: 'Attack a pinned piece again ("pile up on the pinned piece") rather than trading immediately.'
  },
  skewer: {
    name: 'Skewer',
    summary: 'A skewer is the reverse of a pin: a sliding piece attacks a high-value piece (like a king or queen) so when it moves, a piece behind it is won.',
    tip: 'Look for kings and queens lined up along the same rank, file, or diagonal as rooks or bishops.'
  },
  'discovered attack': {
    name: 'Discovered Attack',
    summary: 'A discovered attack happens when moving one piece uncovers an attack from a bishop, rook, or queen sitting behind it.',
    tip: 'A discovered check is especially strong because the moving piece gets a "free" move while the opponent must answer the check.'
  },
  'en passant': {
    name: 'En Passant',
    summary: 'When an enemy pawn advances two squares from its starting rank and lands directly beside your pawn, you may capture it on the very next turn as if it had moved only one square.',
    tip: 'The right to capture en passant expires immediately if you do not take it on that exact turn.'
  },
  castling: {
    name: 'Castling',
    summary: 'Castling moves your king two squares toward a rook and jumps that rook over the king in one turn—tucking your king away while connecting your rooks.',
    tip: 'You cannot castle if the king or rook has moved, if pieces are in between, if you are in check, or if the king passes through or lands on an attacked square.'
  },
  fianchetto: {
    name: 'Fianchetto',
    summary: 'A fianchetto develops a bishop onto the long diagonal (b2/g2 for White, b7/g7 for Black) after pushing the knight pawn one square.',
    tip: 'A fianchettoed bishop exerts strong long-range pressure on the center and shields a kingside-castled king.'
  },
  outpost: {
    name: 'Outpost',
    summary: 'An outpost is a square (usually on the 4th–6th rank) protected by your own pawn that no enemy pawn can ever attack.',
    tip: 'Knights thrive on central outposts because they cannot be chased away by pawns.'
  },
  'passed pawn': {
    name: 'Passed Pawn',
    summary: 'A passed pawn has no enemy pawns left on its own file or adjacent files to stop it from marching to promotion.',
    tip: 'Passed pawns must be pushed! Place rooks behind passed pawns (either to support yours or stop your opponent’s).'
  },
  'isolated pawn': {
    name: 'Isolated Pawn',
    summary: 'An isolated pawn has no friendly pawns on the neighboring files, so it can only be defended by pieces.',
    tip: 'If you have an isolated queen pawn, use its open lines for piece activity; if playing against one, blockade the square directly in front of it.'
  },
  'doubled pawn': {
    name: 'Doubled Pawns',
    summary: 'Doubled pawns are two pawns of the same color stacked on the same file after a capture.',
    tip: 'They cannot protect each other and can become targets in an endgame, though they sometimes open useful rook files.'
  },
  'back rank': {
    name: 'Back-Rank Mate',
    summary: 'A back-rank mate occurs when a rook or queen delivers checkmate on the 1st or 8th rank because the enemy king is trapped behind its own unmoved pawns.',
    tip: 'Creating "luft" (pushing h3/g3 or h6/g6) gives your king an escape square once rooks enter the game.'
  },
  tempo: {
    name: 'Tempo',
    summary: 'A tempo is a single turn or "unit of time" in chess—gaining a tempo means making a useful move that forces your opponent to waste a turn responding.',
    tip: 'Developing a piece while attacking an opponent’s queen or loose piece gains a valuable tempo.'
  },
  zugzwang: {
    name: 'Zugzwang',
    summary: 'Zugzwang is a position where any legal move a player makes worsens their position—they would prefer to pass their turn, but chess rules forbid passing.',
    tip: 'Zugzwang is most common in king-and-pawn endgames; opposition often decides who falls into it.'
  },
  gambit: {
    name: 'Gambit',
    summary: 'A gambit is an opening sacrifice (usually a pawn) made to gain rapid development, open lines, or strong central control.',
    tip: 'When playing a gambit, play energetically—never let your opponent consolidate their extra material for free.'
  },
  stalemate: {
    name: 'Stalemate',
    summary: 'Stalemate is an immediate draw that occurs when the side to move is NOT in check yet has zero legal moves.',
    tip: 'When winning big, always check that the enemy king still has a square (or give checks) so you do not accidentally stalemate.'
  },
  checkmate: {
    name: 'Checkmate',
    summary: 'Checkmate ends the game immediately: the king is in check and has no legal way to escape, block, or capture the checking piece.',
    tip: 'Coordinate at least two pieces (or a queen/rook backed by a king or helper) to take away all escape squares.'
  }
};

function tryResolveSanToken(engine, token) {
  if (!token) return null;
  const cleaned = token.replace(/^[("'[]+|[)"'.,!?;:\]]+$/g, '');
  if (!cleaned) return null;

  // Must resemble SAN or UCI move (avoids matching plain English words)
  const moveShape = /^(?:O-O-O|O-O|0-0-0|0-0|[KQRBNkqrbn]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBNqrbn])?[+#?!]*|[a-h][1-8][a-h][1-8][qrbn]?)$/;
  if (!moveShape.test(cleaned)) return null;

  // Direct exact lookup first
  const direct = engine.findLegalMove(cleaned);
  if (direct) return { move: direct, token: cleaned };

  // Normalize lowercase piece letters like "nf3", "bxe5", "qd5", "o-o"
  const upperCastle = cleaned.toUpperCase();
  if (upperCastle === 'O-O' || upperCastle === 'O-O-O' || upperCastle === '0-0' || upperCastle === '0-0-0') {
    const castleMove = engine.findLegalMove(upperCastle);
    if (castleMove) return { move: castleMove, token: upperCastle };
  }

  if (/^[kqrbn][a-h]?[1-8]?x?[a-h][1-8]/.test(cleaned)) {
    const normalized = cleaned[0].toUpperCase() + cleaned.slice(1).replace(/=([qrbn])$/i, (_, p) => '=' + p.toUpperCase());
    const move = engine.findLegalMove(normalized);
    if (move) return { move, token: normalized };
  }

  return { move: null, token: cleaned };
}

function tryResolveNaturalMove(engine, lower, raw, moveAskCue) {
  const legalMoves = engine.generateLegalMoves();

  // 1. "<piece> to/takes/captures/on <square>" (e.g. "move my knight to c3", "bishop takes f7")
  const pieceToSq = lower.match(/\b(pawn|knight|horse|bishop|rook|queen|king)\s+(?:to|takes|take|captures|capture|x|on|onto|at)\s+([a-h][1-8])\b/);
  if (pieceToSq) {
    const pieceWord = pieceToSq[1];
    const sqAlg = pieceToSq[2];
    const sq = algebraicToSquare(sqAlg);
    const pieceType = PIECE_WORD_TO_TYPE[pieceWord];
    const usedOn = /\b(?:on|at)\s+[a-h][1-8]\b/.test(pieceToSq[0]);
    const occupant = engine.board[sq];

    // If the user wrote "knight on f3" and that piece is ALREADY sitting on f3 without a move cue, inspect it instead
    if (usedOn && !moveAskCue && occupant && occupant.type === pieceType) {
      return { intent: 'square_inspect', square: sq };
    }

    const wantCapture = /\b(?:takes|take|captures|capture|x)\b/.test(pieceToSq[0]);
    const matches = legalMoves.filter(m => m.piece.type === pieceType && m.to === sq);
    const preferred = wantCapture ? (matches.find(m => m.captured) || matches[0]) : matches[0];
    if (preferred) {
      return {
        intent: 'move_eval',
        move: preferred,
        token: engine.moveToSan(preferred, legalMoves),
        square: sq
      };
    }

    return {
      intent: 'move_eval',
      move: null,
      token: `${PIECE_NAMES[pieceType]} to ${sqAlg}`,
      square: sq,
      requestedPieceType: pieceType
    };
  }

  // 2. "take/capture/sacrifice on <square>" (e.g. "Can I sacrifice on f7?", "What if I take on e5?")
  const capOnSq = lower.match(/\b(?:take|takes|capture|captures|sac|sacrifice)\s+(?:on\s+|the\s+(?:pawn|knight|bishop|rook|queen)\s+on\s+)?([a-h][1-8])\b/);
  if (capOnSq) {
    const sqAlg = capOnSq[1];
    const sq = algebraicToSquare(sqAlg);
    const capMoves = legalMoves.filter(m => m.to === sq && m.captured);
    if (capMoves.length > 0) {
      // Pick the most forcing / best-scoring capture on that square
      let bestCap = capMoves[0];
      if (capMoves.length > 1) {
        let bestScore = -Infinity;
        for (const cm of capMoves) {
          const ev = evaluateMove(engine, cm, { depth: 2, timeLimitMs: 40, quiescenceDepth: 2 });
          if (ev && ev.score > bestScore) {
            bestScore = ev.score;
            bestCap = cm;
          }
        }
      }
      return {
        intent: 'move_eval',
        move: bestCap,
        token: engine.moveToSan(bestCap, legalMoves),
        square: sq
      };
    }
    return {
      intent: 'move_eval',
      move: null,
      token: `capture on ${sqAlg}`,
      square: sq
    };
  }

  // 3. "push/advance the <file> pawn" (e.g. "Should I push the f pawn?")
  const pushFilePawn = lower.match(/\b(?:push|advance|move)\s+(?:my\s+|the\s+)?([a-h])[\s-]?pawn\b/);
  if (pushFilePawn) {
    const fileIdx = pushFilePawn[1].charCodeAt(0) - 97;
    const pawnMoves = legalMoves.filter(m => m.piece.type === PAWN && (m.from & 7) === fileIdx && !m.captured);
    if (pawnMoves.length > 0) {
      // Prefer the 2-square advance or highest-scoring push
      const chosen = pawnMoves[pawnMoves.length - 1];
      return {
        intent: 'move_eval',
        move: chosen,
        token: engine.moveToSan(chosen, legalMoves),
        square: chosen.to
      };
    }
    return {
      intent: 'move_eval',
      move: null,
      token: `${pushFilePawn[1]}-pawn push`,
      square: -1,
      requestedPieceType: PAWN
    };
  }

  // 4. Natural-language castling ("should I castle queenside?", "can I castle?", "what if I castle?")
  if (/\bcastl(?:e|ing)\b/i.test(lower)) {
    const wantQ = /\b(?:queen\s*-?\s*side|long|o-o-o|0-0-0)\b/i.test(lower);
    const wantK = /\b(?:king\s*-?\s*side|short|o-o|0-0)\b/i.test(lower);
    const askToCastle = moveAskCue || /\b(?:should|can|could|may|would|if)\s+i\s+castle\b/i.test(lower) || wantQ || wantK;
    if (askToCastle) {
      if (wantQ && !wantK) {
        const qMove = engine.findLegalMove('O-O-O');
        return {
          intent: 'move_eval',
          move: qMove,
          token: 'O-O-O',
          square: -1,
          requestedCastleSide: 'queenside'
        };
      }
      if (wantK && !wantQ) {
        const kMove = engine.findLegalMove('O-O');
        return {
          intent: 'move_eval',
          move: kMove,
          token: 'O-O',
          square: -1,
          requestedCastleSide: 'kingside'
        };
      }
      const anyCastle = engine.findLegalMove('O-O') || engine.findLegalMove('O-O-O');
      if (anyCastle) {
        return {
          intent: 'move_eval',
          move: anyCastle,
          token: engine.moveToSan(anyCastle, legalMoves),
          square: anyCastle.to
        };
      }
      return { intent: 'king_safety' };
    }
  }

  return null;
}

function matchChessConcept(lower) {
  const askDefinition = /^(?:what(?:'s|\s+is|\s+are)\s+(?:a|an|the)?\s*|define\s+|explain\s+(?:the\s+concept\s+of\s+|what\s+(?:a|an)\s+)?|how\s+does\s+)/i.test(lower) ||
    /\b(?:mean|means|definition)\b/i.test(lower);
  if (!askDefinition) return null;

  for (const key of Object.keys(CHESS_CONCEPTS)) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}s?\\b`, 'i');
    if (re.test(lower)) {
      return key;
    }
  }
  return null;
}

function parseCoachQuestion(question, engine, options = {}) {
  const raw = (question || '').trim();
  const lower = raw.toLowerCase();

  // 1. Chess concept definitions ("What is a pin?", "How does en passant work?")
  const conceptKey = matchChessConcept(lower);
  if (conceptKey) {
    return { intent: 'concept_help', conceptKey };
  }

  // 2. Conversational follow-ups when there is prior chat history ("Why?", "Tell me more", "What if they take?")
  const askHistory = Array.isArray(options.askHistory) ? options.askHistory : [];
  const prevAnswered = [...askHistory].reverse().find(item => item && item.answer);
  if (prevAnswered) {
    const isShortFollowup = /^(?:why|why\?|how\s+so|explain\s+why|explain\s+more|tell\s+me\s+more|more\s+details?|elaborate|and\s+then|then\s+what|what\s+next|what\s+happens\s+next|after\s+that|continue)\??$/i.test(lower);
    const isRecaptureFollowup = /\b(?:what\s+if\s+(?:they|he|she|black|white|opponent|the\s+bot|bot|ai)\s+(?:take|takes|capture|captures|accept|accepts)|if\s+they\s+take|and\s+if\s+they\s+take)\b/i.test(lower);
    const isAltOptionFollowup = /\b(?:other\s+option|second\s+option|alternative|other\s+move|what\s+about\s+the\s+other|instead)\b/i.test(lower) && raw.split(/\s+/).length <= 8;
    if (isShortFollowup || isRecaptureFollowup || isAltOptionFollowup) {
      return {
        intent: 'followup',
        mode: isAltOptionFollowup ? 'alternative' : isRecaptureFollowup ? 'continuation' : 'elaborate',
        previousAnswer: prevAnswered.answer,
        previousQuestion: prevAnswered.question
      };
    }
  }

  // 3. Player's own last move / mistake / blunder questions ("Why was that a mistake?", "What did I miss?")
  if (/\b(?:why\s+was\s+(?:that|my\s+(?:last\s+)?move)\s+(?:a\s+)?(?:bad|wrong|mistake|blunder|inaccuracy|weak)|did\s+i\s+(?:blunder|make\s+a\s+mistake|miss)|what\s+did\s+i\s+miss|what\s+went\s+wrong|was\s+my\s+(?:last\s+)?move\s+(?:good|bad|okay|ok|a\s+mistake|a\s+blunder)|explain\s+my\s+(?:last\s+)?move|how\s+was\s+my\s+(?:last\s+)?move)\b/i.test(lower)) {
    return { intent: 'my_last_move' };
  }

  // 4. Explicit last-move questions before move_eval so "Why did Black play c5?" doesn't misroute
  if (/\b(last\s+move|previous\s+move|just\s+played|just\s+moved|why\s+did\s+(?:he|she|it|they|the\s+bot|bot|ai|black|white|opponent|you)\s+(?:play|move)|what\s+did\s+(?:black|white|bot|ai|opponent)\s+(?:just\s+)?(?:do|play|move))\b/i.test(lower)) {
    return { intent: 'last_move' };
  }

  // Detect square inspection vs move evaluation phrasing (fixed trailing \b bug!)
  const squareInspectCue = /\b(safe|square|control|controls|controlling|defend|defends|defended|attacked|attacking|on\s+[a-h][1-8]|about\s+[a-h][1-8]|piece\s+on|doing\s+on|weak\s+on)\b/i.test(raw);
  const moveAskCue = /\b(what\s+if|if\s+i|should\s+i|can\s+i|could\s+i|play|try|move|push|advance|capture|take|sacrifice|sac|what\s+about)\b|\bis\s+\S+\s+(?:good|bad|okay|ok|legal|strong|best|a\s+blunder|a\s+mistake|safe)\b/i.test(raw);

  // 5. Natural-language moves BEFORE bare-square token scanning ("move my knight to c3", "bishop to g5", "castle queenside")
  const naturalMove = tryResolveNaturalMove(engine, lower, raw, moveAskCue);
  if (naturalMove) {
    return naturalMove;
  }

  // 6. Extract explicit SAN/UCI move or square tokens
  const tokens = raw.split(/\s+/).filter(Boolean);
  let matchedLegalMove = null;
  let mentionedMoveToken = null;
  let mentionedSquare = -1;

  for (const tok of tokens) {
    const cleanSq = tok.replace(/^[("'[]+|[)"'.,!?;:\]]+$/g, '').toLowerCase();
    if (/^[a-h][1-8]$/.test(cleanSq) && mentionedSquare === -1) {
      mentionedSquare = algebraicToSquare(cleanSq);
    }

    const res = tryResolveSanToken(engine, tok);
    if (res) {
      if (res.move && !matchedLegalMove) {
        matchedLegalMove = res.move;
        mentionedMoveToken = res.token;
      } else if (!mentionedMoveToken) {
        mentionedMoveToken = res.token;
      }
    }
  }

  // Decide between move_eval vs square_inspect when a bare square like "e5" matches a legal pawn move
  const isBareSquareToken = mentionedMoveToken && /^[a-h][1-8]$/.test(mentionedMoveToken);
  if (matchedLegalMove && !(isBareSquareToken && squareInspectCue && !moveAskCue)) {
    return { intent: 'move_eval', move: matchedLegalMove, token: mentionedMoveToken, square: mentionedSquare };
  }

  if (mentionedMoveToken && !isBareSquareToken && (moveAskCue || tokens.length <= 2)) {
    return { intent: 'move_eval', move: null, token: mentionedMoveToken, square: mentionedSquare };
  }

  if (mentionedSquare !== -1 && (squareInspectCue || !moveAskCue)) {
    return { intent: 'square_inspect', square: mentionedSquare };
  }

  if (mentionedMoveToken && moveAskCue) {
    return { intent: 'move_eval', move: null, token: mentionedMoveToken, square: mentionedSquare };
  }

  // 7. Tactics, checkmates, forks, pins, sacrifices
  if (/\b(tactic|tactics|tactical|fork|forks|pin|pins|pinned|skewer|discovered|checkmate|mate\s+in|can\s+i\s+mate|is\s+there\s+a\s+mate|sacrifice|sac|combination|combo|winning\s+move|free\s+piece)\b/i.test(lower)) {
    return { intent: 'tactics' };
  }

  // 8. Opponent threats & danger
  if (/\b(threat|threats|threatening|danger|hanging|undefended|watch\s+out|under\s+attack|trap|mate\s+threat|attacking\s+me|what\s+is\s+(?:black|white|opponent|the\s+bot|bot|ai)\s+(?:planning|threatening|trying))\b/i.test(lower)) {
    return { intent: 'threats' };
  }

  // 9. Defense / survival
  if (/\b(how\s+do\s+i\s+defend|how\s+to\s+defend|defend|defensive|protect|save\s+my|survive|stop\s+the\s+threat|in\s+trouble|under\s+pressure)\b/i.test(lower)) {
    return { intent: 'defense' };
  }

  // 10. Attacking plans / targets
  if (/\b(how\s+do\s+i\s+attack|how\s+to\s+attack|attack|attacking|aggressiv|push\s+forward|breakthrough|target|targets|weakness|weaknesses|exploit|counterplay)\b/i.test(lower)) {
    return { intent: 'attack' };
  }

  // 11. Piece development & activity
  if (/\b(develop|development|undeveloped|where\s+should\s+my\s+pieces\s+go|piece\s+activity|active\s+pieces|worst\s+piece|inactive|coordinate|activate)\b/i.test(lower)) {
    return { intent: 'development' };
  }

  // 12. Best plan / next move / hint
  if (/\b(what\s+should\s+i\s+do|how\s+should\s+i\s+play|what\s+do\s+i\s+do|best\s+move|best\s+plan|my\s+plan|plan|advice|recommend|suggest|next\s+move|which\s+move|what\s+move|how\s+do\s+i\s+win|strategy|what\s+now|stuck|help\s+me\s+find|idea|ideas|hint|give\s+me\s+a\s+hint)\b/i.test(lower) || /^(?:help|help\s+me)[!?.]*$/i.test(lower)) {
    return { intent: 'plan' };
  }

  // 13. Opening / theory
  if (/\b(opening|eco|theory|book|variation|gambit|defense|defence)\b/i.test(lower)) {
    return { intent: 'opening' };
  }

  // 14. King safety / castling (now matches "castled" too!)
  if (/\b(king|castl(?:e|ed|ing)|pawn\s+shield|back\s+rank)\b/i.test(lower)) {
    return { intent: 'king_safety' };
  }

  // 15. Trades, exchanges & endgame (checked BEFORE pawns so "exchange knights in the center" doesn't misroute!)
  if (/\b(trade|trades|trading|exchange|exchanging|swap|swapping|simplify|endgame|promote|promotion|keep\s+(?:the\s+)?tension|hold\s+(?:the\s+)?tension)\b/i.test(lower)) {
    const tradePieceMatch = lower.match(/\b(queen|rook|bishop|knight|pawn)s?\b/);
    const tradePieceMap = { queen: QUEEN, rook: ROOK, bishop: BISHOP, knight: KNIGHT, pawn: PAWN };
    return {
      intent: 'trades_endgame',
      pieceType: tradePieceMatch ? tradePieceMap[tradePieceMatch[1]] : null
    };
  }

  // 16. Pawn structure / center
  if (/\b(pawn|pawns|structure|passed|isolated|doubled|center|centre|space)\b/i.test(lower)) {
    return { intent: 'pawns' };
  }

  // 17. Specific piece type inspection
  const pieceMatch = lower.match(/\b(queen|rook|bishop|knight)s?\b/);
  if (pieceMatch) {
    const map = { queen: QUEEN, rook: ROOK, bishop: BISHOP, knight: KNIGHT };
    return { intent: 'piece_type', pieceType: map[pieceMatch[1]] };
  }

  // 18. Explicit board overview / evaluation
  if (/\b(explain\s+(?:this\s+|the\s+)?board|board\s+overview|who'?s\s+winning|who\s+is\s+winning|am\s+i\s+winning|winning|losing|ahead|better|score|eval|evaluate|status|summary|overview|material|going\s+on|happening|analyze|analyse|explain\s+this\s+position|why\s+is\s+this\s+position)\b/i.test(lower)) {
    return { intent: 'explain_board' };
  }

  return { intent: 'unknown', raw };
}

function answerGameOver(engine, perspectiveColor, status) {
  let headline = 'The game has ended in a draw.';
  let tone = 'neutral';
  if (status.reason === 'checkmate') {
    const winName = colorName(status.winner);
    headline = `Checkmate — ${winName} won the game (${status.result}).`;
    tone = status.winner === perspectiveColor ? 'emerald' : 'crimson';
  } else if (status.reason === 'stalemate') {
    headline = 'Stalemate — no legal moves remain (½–½).';
  } else if (status.reason === 'threefold') {
    headline = 'Draw by threefold repetition (½–½).';
  } else if (status.reason === 'fifty-move') {
    headline = 'Draw by the 50-move rule (½–½).';
  } else if (status.reason === 'insufficient-material') {
    headline = 'Draw by insufficient checkmating material (½–½).';
  }

  const bullets = [];
  const lastRec = engine.history.length > 0 ? engine.history[engine.history.length - 1] : null;
  if (lastRec) {
    bullets.push(`Final move played: ${lastRec.san} (total ${engine.history.length} plies).`);
  }
  const mat = engine.getMaterialSummary();
  if (mat.diff === 0) {
    bullets.push('Final material count finished even.');
  } else {
    const leader = mat.diff > 0 ? 'White' : 'Black';
    bullets.push(`${leader} finished ahead by +${Math.abs(mat.diff)} in material.`);
  }
  bullets.push('Click Undo to step back and explore different lines, or start a New Game.');

  return {
    intent: 'explain_board',
    tag: 'Game Over',
    tone,
    headline,
    bullets,
    moves: [],
    arrows: lastRec ? [{ from: lastRec.move.from, to: lastRec.move.to, type: 'alt' }] : [],
    highlights: [],
    followUpSuggestions: []
  };
}

function answerExplainBoard(engine, perspectiveColor, { isGeneralFallback = false } = {}) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const opp = oppositeColor(perspectiveColor);
  const { search, candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 180, maxCount: 2 });
  const scoreWhite = search ? search.scoreWhite : evaluatePosition(engine);
  const adv = describeAdvantage(scoreWhite, perspectiveColor);
  const phase = getGamePhase(engine);
  const uciHistory = engine.getUciHistory();
  const isStandardStart = engine.initialFen === STARTING_FEN;
  const opening = isStandardStart
    ? identifyOpening(uciHistory)
    : { eco: '', name: 'Custom Position', plan: '', inBook: false };

  const { mat, notes } = countMaterialImbalances(engine);
  const myKing = analyzeKingSafety(engine, perspectiveColor);
  const oppKing = analyzeKingSafety(engine, opp);
  const myHanging = findHangingPieces(engine, perspectiveColor);
  const oppHanging = findHangingPieces(engine, opp);
  const myPawns = analyzePawnStructure(engine, perspectiveColor);
  const oppPawns = analyzePawnStructure(engine, opp);

  const phaseLabel = phase === 'opening' && opening.name && opening.name !== 'Starting Position' && opening.name !== 'Custom Opening'
    ? ` in the ${opening.name}${opening.eco ? ` (${opening.eco})` : ''}`
    : ` (${capFirst(phase)})`;

  const turnNote = `${colorName(engine.turn)} to move`;
  const headline = `${adv.summary}${phaseLabel} — ${turnNote}.`;

  const bullets = [];
  if (mat.diff === 0) {
    bullets.push(`Material is equal${notes.length ? ` (${notes.join('; ')})` : ''}.`);
  } else {
    const leader = mat.diff > 0 ? 'White' : 'Black';
    bullets.push(`${leader} is up +${Math.abs(mat.diff)} in material${notes.length ? ` (${notes.join('; ')})` : ''}.`);
  }

  // King safety summary
  if (myKing.inCheck || oppKing.inCheck) {
    bullets.push(myKing.inCheck ? `${myKing.summary}.` : `${oppKing.summary}.`);
  } else {
    bullets.push(`${myKing.summary}; ${oppKing.summary.charAt(0).toLowerCase() + oppKing.summary.slice(1)}.`);
  }

  // Concrete board features: hanging pieces, development, passed pawns, or opening plan
  const highlights = [];
  if (myHanging.length > 0) {
    const h = myHanging[0];
    bullets.push(`Immediate alert: your ${getPieceSquareLabel(h.piece, h.square)} is ${h.undefended ? 'undefended' : 'under pressure'}.`);
    highlights.push({ square: h.square, kind: 'danger' });
  } else if (oppHanging.length > 0) {
    const h = oppHanging[0];
    bullets.push(`Tactical target: ${colorName(opp)}'s ${getPieceSquareLabel(h.piece, h.square)} is ${h.undefended ? 'undefended' : 'vulnerable'}.`);
    highlights.push({ square: h.square, kind: 'good' });
  } else if (phase === 'opening') {
    const myUndev = countUndevelopedMinors(engine, perspectiveColor);
    const oppUndev = countUndevelopedMinors(engine, opp);
    if (opening.plan && uciHistory.length > 0) {
      bullets.push(`Opening theme: ${opening.plan}`);
    } else if (myUndev > 0 || oppUndev > 0) {
      bullets.push(`Development: ${colorName(perspectiveColor)} has ${4 - myUndev}/4 minor pieces developed vs. ${4 - oppUndev}/4 for ${colorName(opp)}.`);
    }
  } else if (myPawns.passed.length > 0 || oppPawns.passed.length > 0) {
    const parts = [];
    if (myPawns.passed.length > 0) parts.push(`${colorName(perspectiveColor)} has a passed pawn on ${myPawns.passed[0]}`);
    if (oppPawns.passed.length > 0) parts.push(`${colorName(opp)} has a passed pawn on ${oppPawns.passed[0]}`);
    bullets.push(`Pawn factor: ${parts.join(' while ')}.`);
  } else {
    // Center control note
    const centerPieces = [];
    for (const csq of CENTER_SQUARES) {
      const p = engine.board[csq];
      if (p) centerPieces.push(`${colorName(p.color)} ${PIECE_NAMES[p.type]} on ${squareToAlgebraic(csq)}`);
    }
    if (centerPieces.length > 0) {
      bullets.push(`Center occupation: ${centerPieces.slice(0, 3).join(', ')}.`);
    }
  }

  if (isGeneralFallback) {
    bullets.push('Tip: ask about any move (e.g. "What if Nf3?"), square ("Is e5 safe?"), threats, or your best plan.');
  }

  return {
    intent: isGeneralFallback ? 'general' : 'explain_board',
    tag: isGeneralFallback ? 'Coach Overview' : 'Board Overview',
    tone: adv.tone,
    headline,
    bullets,
    moves: candidates,
    arrows: candidates.length > 0 ? [{ from: candidates[0].from, to: candidates[0].to, type: 'alt' }] : [],
    highlights,
    followUpSuggestions: ['My plan', 'Threats?', 'King safety']
  };
}

function answerPlanAndAdvice(engine, perspectiveColor) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const opp = oppositeColor(perspectiveColor);
  const { search, candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 220, maxCount: 3 });
  const scoreWhite = search ? search.scoreWhite : evaluatePosition(engine);
  const adv = describeAdvantage(scoreWhite, perspectiveColor);
  const phase = getGamePhase(engine);
  const isTurn = engine.turn === perspectiveColor;

  const bullets = [];
  const highlights = [];
  const threats = detectOpponentThreats(engine, perspectiveColor);

  if (!isTurn) {
    bullets.push(`It is currently ${colorName(engine.turn)}'s turn to move — here are their strongest likely replies to anticipate.`);
  }

  if (engine.isInCheck(perspectiveColor)) {
    bullets.push('Priority #1: answer the check safely — block, capture the checker, or move your king to a secure square.');
    highlights.push({ square: engine.kingSquares[perspectiveColor], kind: 'danger' });
  } else if (threats.tacticalThreat && threats.tacticalThreat.isMate) {
    bullets.push(`Urgent defense: stop ${colorName(opp)}'s checkmate threat (${threats.tacticalThreat.san}) before attacking.`);
  } else if (threats.hanging.length > 0) {
    const h = threats.hanging[0];
    bullets.push(`First check safety: your ${getPieceSquareLabel(h.piece, h.square)} is ${h.undefended ? 'undefended' : 'under attack'} — rescue, defend, or counterattack.`);
    highlights.push({ square: h.square, kind: 'danger' });
  }

  if (candidates.length > 0) {
    const top = candidates[0];
    bullets.push(`Main recommendation: ${top.san} (${top.evalText}) — ${top.reason.charAt(0).toLowerCase() + top.reason.slice(1)}`);
  }

  // Strategic guidance by game phase
  const myKing = analyzeKingSafety(engine, perspectiveColor);
  const myUndev = countUndevelopedMinors(engine, perspectiveColor);
  const myPawns = analyzePawnStructure(engine, perspectiveColor);

  if (phase === 'opening') {
    if (myUndev >= 2) {
      bullets.push(`Strategic goal: develop your ${myUndev} remaining minor pieces toward central squares and prepare to castle.`);
    } else if (myKing.uncastledCenter && (myKing.canCastleK || myKing.canCastleQ)) {
      bullets.push('Strategic goal: castle soon to connect your rooks and keep your king out of central files.');
    } else {
      bullets.push('Strategic goal: connect your rooks, contest the center, and place pieces on active diagonals and open files.');
    }
  } else if (phase === 'endgame') {
    if (myPawns.passed.length > 0) {
      bullets.push(`Endgame plan: support and advance your passed pawn on ${myPawns.passed[0]} with your king and remaining pieces.`);
    } else {
      bullets.push('Endgame plan: activate your king toward the center, target weak enemy pawns, and create a passed pawn.');
    }
  } else {
    // Middlegame
    const openFiles = [];
    for (let c = 0; c < 8; c++) {
      if (isFileOpenForColor(engine, c, perspectiveColor) === 'open') openFiles.push(FILES[c]);
    }
    if (openFiles.length > 0) {
      bullets.push(`Positional idea: fight for the open ${openFiles[0]}-file with your rooks and improve your least active piece.`);
    } else {
      bullets.push('Positional idea: look for pawn breaks to open lines, improve your least active piece, and watch for tactics on loose pieces.');
    }
  }

  const headline = isTurn && candidates.length > 0
    ? `Best plan for ${colorName(perspectiveColor)}: consider ${candidates[0].san} (${adv.evalText}).`
    : `Strategic plan (${adv.summary}).`;

  return {
    intent: 'plan',
    tag: 'Best Plan',
    tone: adv.tone === 'neutral' ? 'cyan' : adv.tone,
    headline,
    bullets,
    moves: candidates,
    arrows: candidates.length > 0 ? [{ from: candidates[0].from, to: candidates[0].to, type: 'best' }] : [],
    highlights,
    followUpSuggestions: ['Threats?', 'Explain board', 'King safety']
  };
}

function answerThreats(engine, perspectiveColor) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const opp = oppositeColor(perspectiveColor);
  const oppName = colorName(opp);
  const threats = detectOpponentThreats(engine, perspectiveColor);
  const bullets = [];
  const arrows = [];
  const highlights = [];
  const moves = [];
  let tone = 'emerald';
  let headline = `No immediate tactical alarms — ${colorName(perspectiveColor)}'s position looks solid.`;

  if (engine.isInCheck(perspectiveColor)) {
    tone = 'crimson';
    headline = `You are in check! Address the threat to your king on ${squareToAlgebraic(engine.kingSquares[perspectiveColor])}.`;
    highlights.push({ square: engine.kingSquares[perspectiveColor], kind: 'danger' });
  }

  if (threats.tacticalThreat) {
    const t = threats.tacticalThreat;
    tone = t.isMate ? 'crimson' : 'amber';
    if (!engine.isInCheck(perspectiveColor)) {
      headline = t.isMate
        ? `Danger! ${oppName} is threatening checkmate with ${t.san}.`
        : `Watch out for ${oppName}'s threat: ${t.san}.`;
    }
    bullets.push(`If given a free move, ${oppName} wants ${t.san}, which ${t.description}.`);
    arrows.push({ from: t.from, to: t.to, type: 'threat' });
    highlights.push({ square: t.to, kind: 'danger' });
    moves.push({
      san: t.san,
      uci: t.uci,
      from: t.from,
      to: t.to,
      evalText: t.isMate ? 'Mate!' : 'Threat',
      label: `${oppName} threat`,
      arrowType: 'threat',
      reason: capFirst(t.description) + '.'
    });
  }

  if (threats.hanging.length > 0) {
    if (tone === 'emerald') {
      tone = 'amber';
      headline = `${threats.hanging.length} of your piece${threats.hanging.length > 1 ? 's need' : ' needs'} attention.`;
    }
    for (const h of threats.hanging.slice(0, 2)) {
      bullets.push(`Your ${getPieceSquareLabel(h.piece, h.square)} is ${h.undefended ? 'completely undefended' : 'attacked by a cheaper piece or outnumbered'}.`);
      highlights.push({ square: h.square, kind: 'danger' });
    }
  }

  if (threats.attackedCenterPawns.length > 0) {
    const p = threats.attackedCenterPawns[0];
    bullets.push(`Your central pawn on ${p.alg} is under pressure (${p.attackers} attacker${p.attackers > 1 ? 's' : ''} vs. ${p.defenders} defender${p.defenders !== 1 ? 's' : ''}).`);
    highlights.push({ square: p.square, kind: 'danger' });
  }

  if (threats.enemyPins.length > 0) {
    const pin = threats.enemyPins[0];
    bullets.push(`Pin alert: ${oppName}'s ${getPieceSquareLabel(pin.pinner, pin.pinnerSq)} pins your ${getPieceSquareLabel(pin.pinned.piece, pin.pinned.square)} to your ${PIECE_NAMES[pin.behind.piece.type]}.`);
    highlights.push({ square: pin.pinned.square, kind: 'focus' });
  }

  if (bullets.length === 0) {
    bullets.push(`None of your pieces are currently hanging, and ${oppName} has no immediate winning tactic.`);
    bullets.push('You have a free hand to pursue your own plan — develop, improve piece activity, or seize space.');
  } else if (engine.turn === perspectiveColor) {
    // Also suggest the best defensive move!
    const { candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 160, maxCount: 1 });
    if (candidates.length > 0) {
      const def = candidates[0];
      bullets.push(`Best response: ${def.san} — ${def.reason.charAt(0).toLowerCase() + def.reason.slice(1)}`);
      moves.push({ ...def, label: 'Best defense', arrowType: 'best' });
    }
  }

  return {
    intent: 'threats',
    tag: 'Threat Check',
    tone,
    headline,
    bullets,
    moves,
    arrows,
    highlights,
    followUpSuggestions: ['My plan', 'King safety', 'Explain board']
  };
}

function answerMoveEval(engine, perspectiveColor, parsed) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const token = parsed.token || '';
  if (!parsed.move) {
    const turnStr = colorName(engine.turn);
    const legalMoves = engine.generateLegalMoves();
    const moves = [];
    const arrows = [];
    const hintBullets = [];

    if (parsed.requestedCastleSide) {
      const side = parsed.requestedCastleSide;
      const myKing = analyzeKingSafety(engine, engine.turn);
      const hasRight = side === 'queenside' ? myKing.canCastleQ : myKing.canCastleK;
      const otherSan = side === 'queenside' ? 'O-O' : 'O-O-O';
      const otherLabel = side === 'queenside' ? 'kingside' : 'queenside';
      const otherMove = engine.findLegalMove(otherSan);

      if (engine.isInCheck(engine.turn)) {
        hintBullets.push(`You cannot castle ${side} while your king is in check.`);
      } else if (!hasRight) {
        hintBullets.push(`${turnStr} no longer has ${side} castling rights (the king or ${side} rook has already moved or been captured).`);
      } else {
        const homeRow = engine.turn === WHITE ? 7 : 0;
        const betweenCols = side === 'queenside' ? [1, 2, 3] : [5, 6];
        const blockers = [];
        for (const col of betweenCols) {
          const sq = (homeRow << 3) | col;
          const p = engine.board[sq];
          if (p) blockers.push(`${PIECE_NAMES[p.type]} on ${squareToAlgebraic(sq)}`);
        }
        if (blockers.length > 0) {
          hintBullets.push(`Pieces are still in the way for ${side} castling: clear ${blockers.join(', ')} first.`);
        } else {
          hintBullets.push(`Your king would pass through or land on an attacked square if castling ${side}.`);
        }
      }

      if (otherMove) {
        const ev = evaluateMove(engine, otherMove, { depth: 2, timeLimitMs: 80, quiescenceDepth: 3 });
        hintBullets.push(`However, ${otherLabel} castling (${otherSan}) IS legal right now.`);
        arrows.push({ from: otherMove.from, to: otherMove.to, type: 'alt' });
        moves.push({
          san: otherSan,
          uci: moveToUci(otherMove),
          from: otherMove.from,
          to: otherMove.to,
          evalText: ev ? formatEval(ev.scoreWhite) : '',
          label: `Castle ${otherLabel}`,
          arrowType: 'alt',
          reason: describeConcreteMoveIdea(engine, otherMove, { includeVerb: true })
        });
      }

      return {
        intent: 'move_eval',
        tag: `Castling · ${token}`,
        tone: 'amber',
        headline: `Castling ${side} (${token}) isn’t legal right now.`,
        bullets: hintBullets,
        moves,
        arrows,
        highlights: [{ square: engine.kingSquares[engine.turn], kind: 'focus' }],
        followUpSuggestions: otherMove ? [`What if I play ${otherSan}?`, 'How is my king safety?'] : ['How is my king safety?', 'What is my best plan?']
      };
    }

    hintBullets.push(
      `It is currently ${turnStr}'s turn, and "${token}" is not a legal move in this position.`
    );

    // If user typed a square like "e5" that has a piece or can be reached, give helpful suggestions
    if (parsed.square >= 0) {
      const targetAlg = squareToAlgebraic(parsed.square);
      const toSquareMoves = legalMoves.filter(m => m.to === parsed.square);
      if (toSquareMoves.length > 0) {
        const sans = toSquareMoves.slice(0, 4).map(m => engine.moveToSan(m, legalMoves));
        hintBullets.push(`Legal moves to ${targetAlg} right now: ${sans.join(', ')}.`);
      } else {
        hintBullets.push(`No ${turnStr} piece can legally move to ${targetAlg} on this turn.`);
      }
    } else if (parsed.requestedPieceType) {
      const pName = PIECE_NAMES[parsed.requestedPieceType];
      const pieceMoves = legalMoves.filter(m => m.piece.type === parsed.requestedPieceType);
      if (pieceMoves.length > 0) {
        const sans = pieceMoves.slice(0, 5).map(m => engine.moveToSan(m, legalMoves));
        hintBullets.push(`Legal ${pName} moves right now: ${sans.join(', ')}.`);
      } else {
        hintBullets.push(`None of your ${pName}s have a legal move on this turn.`);
      }
    } else {
      hintBullets.push('Try notation like "Nf3", "Bxe5", "O-O", or natural phrasing like "knight to c3".');
    }

    return {
      intent: 'move_eval',
      tag: 'Move Check',
      tone: 'amber',
      headline: `"${token}" isn’t legal right now.`,
      bullets: hintBullets,
      moves: [],
      arrows: [],
      highlights: parsed.square >= 0 ? [{ square: parsed.square, kind: 'focus' }] : [],
      followUpSuggestions: ['What is my best plan?', 'Explain this board']
    };
  }

  const move = parsed.move;
  const san = engine.moveToSan(move);
  const analysis = analyzePlayerMove(engine, move, { depth: 3, timeLimitMs: 220 });
  if (!analysis) {
    return answerExplainBoard(engine, perspectiveColor);
  }

  const after = engine.clone();
  after.makeMove(move);

  const bullets = [analysis.explanation];
  const arrows = [{ from: move.from, to: move.to, type: analysis.cpLoss <= 55 ? 'best' : 'hint' }];
  const moves = [
    {
      san,
      uci: analysis.playedUci,
      from: move.from,
      to: move.to,
      evalText: analysis.evalText,
      label: `${analysis.meta.symbol} ${analysis.meta.label}`,
      arrowType: analysis.cpLoss <= 55 ? 'best' : 'hint',
      reason: describeConcreteMoveIdea(engine, move, { includeVerb: true })
    }
  ];

  // Find opponent's strongest reply after this hypothetical move
  if (!after.getGameStatus().over) {
    const replySearch = searchBestMove(after, {
      depth: 2,
      timeLimitMs: 130,
      quiescenceDepth: 3,
      useBook: false,
      noiseCp: 0,
      suboptimalChance: 0
    });
    if (replySearch && replySearch.move) {
      const replySan = after.moveToSan(replySearch.move);
      const replyIdea = describeConcreteMoveIdea(after, replySearch.move, { includeVerb: false });
      const oppName = colorName(after.turn);
      const prefix = analysis.cpLoss >= 100 ? `Watch out — ${oppName} can punish it with` : `Expected reply: ${oppName} will likely play`;
      bullets.push(`${prefix} ${replySan}, which ${replyIdea}.`);
      if (analysis.cpLoss >= 100) {
        arrows.push({ from: replySearch.move.from, to: replySearch.move.to, type: 'threat' });
      }
    }
  }

  // If a strictly better move exists, surface it as an interactive pill
  if (analysis.bestMove && analysis.bestUci !== analysis.playedUci && analysis.cpLoss > 30) {
    const bestAlt = analysis.alternatives.find(a => a.uci === analysis.bestUci);
    moves.push({
      san: analysis.bestSan,
      uci: analysis.bestUci,
      from: analysis.bestMove.from,
      to: analysis.bestMove.to,
      evalText: bestAlt ? bestAlt.evalText : '',
      label: 'Better option',
      arrowType: 'best',
      reason: bestAlt ? bestAlt.reason : describeConcreteMoveIdea(engine, analysis.bestMove, { includeVerb: true })
    });
  }

  const cpText = analysis.cpLoss > 20 ? ` (-${(analysis.cpLoss / 100).toFixed(1)} vs. best)` : '';
  const headline = `${san} rates as ${analysis.meta.label} (${analysis.evalText}${cpText}).`;

  return {
    intent: 'move_eval',
    tag: `Move Check · ${san}`,
    tone: analysis.meta.tone === 'green' ? 'emerald' : analysis.meta.tone,
    headline,
    bullets,
    moves,
    arrows,
    highlights: [{ square: move.to, kind: analysis.cpLoss >= 120 ? 'danger' : 'good' }],
    followUpSuggestions: ['My plan', 'Threats?']
  };
}

function answerSquareInspect(engine, perspectiveColor, sq) {
  const alg = squareToAlgebraic(sq);
  const piece = engine.board[sq];
  const whiteAttackers = engine.getAttackers(sq, WHITE);
  const blackAttackers = engine.getAttackers(sq, BLACK);
  const formatList = (list) => list.map(a => `${PIECE_NAMES[a.piece.type]} on ${squareToAlgebraic(a.square)}`).join(', ');

  const bullets = [];
  const moves = [];
  const arrows = [];
  const highlights = [{ square: sq, kind: 'focus' }];
  let tone = 'cyan';
  let headline;

  if (!piece) {
    headline = `Square ${alg} is currently empty.`;
    bullets.push(
      whiteAttackers.length > 0
        ? `White controls ${alg} ${whiteAttackers.length}x (${formatList(whiteAttackers)}).`
        : `White has no pieces attacking ${alg}.`
    );
    bullets.push(
      blackAttackers.length > 0
        ? `Black controls ${alg} ${blackAttackers.length}x (${formatList(blackAttackers)}).`
        : `Black has no pieces attacking ${alg}.`
    );
    const diff = whiteAttackers.length - blackAttackers.length;
    if (diff > 0) bullets.push(`White has stronger control of ${alg}.`);
    else if (diff < 0) bullets.push(`Black has stronger control of ${alg}.`);
    else bullets.push(`Control of ${alg} is evenly contested.`);
  } else {
    const owner = piece.color;
    const opp = oppositeColor(owner);
    const defenders = owner === WHITE ? whiteAttackers : blackAttackers;
    const attackers = owner === WHITE ? blackAttackers : whiteAttackers;
    const pName = PIECE_NAMES[piece.type];

    headline = `${colorName(owner)}'s ${pName} on ${alg}: ${attackers.length === 0 ? 'currently safe' : `attacked ${attackers.length}x, defended ${defenders.length}x`}.`;

    if (attackers.length > 0) {
      const minAtt = Math.min(...attackers.map(a => PIECE_VALUES[a.piece.type]));
      const vulnerable = piece.type !== KING && (defenders.length === 0 || minAtt < PIECE_VALUES[piece.type] || attackers.length > defenders.length);
      if (vulnerable) {
        tone = owner === perspectiveColor ? 'crimson' : 'emerald';
        highlights[0].kind = owner === perspectiveColor ? 'danger' : 'good';
      }
      bullets.push(`Attacked by ${colorName(opp)}: ${formatList(attackers)}.`);
      bullets.push(defenders.length > 0 ? `Defended by ${colorName(owner)}: ${formatList(defenders)}.` : `Warning: it has no defenders!`);
    } else {
      bullets.push(defenders.length > 0 ? `Not under attack and backed up by ${formatList(defenders)}.` : 'Not currently attacked (though unguarded if targeted later).');
    }

    // What is this piece doing?
    const legalFromHere = owner === engine.turn ? engine.getLegalMovesForSquare(sq) : [];
    if (owner === engine.turn) {
      if (legalFromHere.length === 0) {
        bullets.push(`This ${pName} has no legal moves right now (blocked or pinned).`);
      } else {
        // Score its legal moves briefly to suggest its best square
        let bestPieceMove = null;
        let bestPieceScore = -Infinity;
        for (const m of legalFromHere.slice(0, 14)) {
          const ev = evaluateMove(engine, m, { depth: 2, timeLimitMs: 35, quiescenceDepth: 2 });
          if (ev && ev.score > bestPieceScore) {
            bestPieceScore = ev.score;
            bestPieceMove = { move: m, score: ev.score, scoreWhite: ev.scoreWhite };
          }
        }
        bullets.push(`Mobility: ${legalFromHere.length} legal move${legalFromHere.length === 1 ? '' : 's'} available.`);
        if (bestPieceMove) {
          const san = engine.moveToSan(bestPieceMove.move);
          const idea = describeConcreteMoveIdea(engine, bestPieceMove.move, { includeVerb: false });
          bullets.push(`Most active option for this ${pName}: ${san} (${idea}).`);
          arrows.push({ from: bestPieceMove.move.from, to: bestPieceMove.move.to, type: 'alt' });
          moves.push({
            san,
            uci: moveToUci(bestPieceMove.move),
            from: bestPieceMove.move.from,
            to: bestPieceMove.move.to,
            evalText: formatEval(bestPieceMove.scoreWhite),
            label: `Best ${pName} move`,
            arrowType: 'alt',
            reason: capFirst(idea) + '.'
          });
        }
      }
    }
  }

  return {
    intent: 'square_inspect',
    tag: `Square · ${alg}`,
    tone,
    headline,
    bullets,
    moves,
    arrows,
    highlights,
    followUpSuggestions: ['My plan', 'Threats?']
  };
}

function answerLastMove(engine, perspectiveColor, lastCoachAnalysis) {
  if (engine.history.length === 0) {
    return {
      intent: 'last_move',
      tag: 'Last Move',
      tone: 'neutral',
      headline: 'No moves have been played yet.',
      bullets: ['You are at the starting position — make your first move or ask "What should I do?" for opening ideas.'],
      moves: [],
      arrows: [],
      highlights: [],
      followUpSuggestions: ['My plan', 'Explain board']
    };
  }

  const lastRec = engine.history[engine.history.length - 1];
  const mover = lastRec.color;
  const moverName = colorName(mover);
  const engineBefore = new ChessEngine(lastRec.fenBefore);
  const matchedBefore = engineBefore.findLegalMove(lastRec.uci);

  const bullets = [];
  const arrows = [{ from: lastRec.move.from, to: lastRec.move.to, type: 'alt' }];
  const highlights = [{ square: lastRec.move.to, kind: 'focus' }];
  const moves = [];

  if (matchedBefore) {
    const idea = describeConcreteMoveIdea(engineBefore, matchedBefore, { includeVerb: true });
    bullets.push(`Purpose of ${lastRec.san}: ${idea}`);

    // If this was the player's own move and we already have coach analysis for it
    if (lastCoachAnalysis && lastCoachAnalysis.playedUci === lastRec.uci && lastCoachAnalysis.color === mover) {
      bullets.push(`Rating: ${lastCoachAnalysis.meta.label} — ${lastCoachAnalysis.explanation}`);
    } else {
      // Check new threats created by the opponent's last move
      const newThreats = getNewThreatsByMovedPiece(engine, lastRec.move.to, mover);
      const pinInfo = detectPinByMovedPiece(engine, lastRec.move.to, mover);
      if (pinInfo) {
        bullets.push(`New pin: it pins ${colorName(oppositeColor(mover))}'s ${getPieceSquareLabel(pinInfo.pinned.piece, pinInfo.pinned.square)} to the ${PIECE_NAMES[pinInfo.behind.piece.type]}.`);
      } else if (newThreats.length > 0) {
        const t = newThreats[0];
        bullets.push(`Watch out: ${lastRec.san} now attacks your ${t.undefended ? 'undefended ' : ''}${getPieceSquareLabel(t.piece, t.square)}.`);
        highlights.push({ square: t.square, kind: 'danger' });
      }
    }
  }

  if (!engine.getGameStatus().over && engine.turn === perspectiveColor) {
    const { candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 160, maxCount: 2 });
    if (candidates.length > 0) {
      bullets.push(`Good response: ${candidates[0].san} — ${candidates[0].reason.charAt(0).toLowerCase() + candidates[0].reason.slice(1)}`);
      moves.push(...candidates);
    }
  }

  const moveNum = Math.ceil(engine.history.length / 2);
  const moveLabel = mover === WHITE ? `${moveNum}. ${lastRec.san}` : `${moveNum}... ${lastRec.san}`;
  const headline = `${moverName} just played ${moveLabel}.`;

  return {
    intent: 'last_move',
    tag: `Last Move · ${lastRec.san}`,
    tone: 'indigo',
    headline,
    bullets,
    moves,
    arrows,
    highlights,
    followUpSuggestions: ['Threats?', 'My plan']
  };
}

function answerOpening(engine, perspectiveColor) {
  const uciHistory = engine.getUciHistory();
  const isStandardStart = engine.initialFen === STARTING_FEN;
  if (!isStandardStart) {
    return {
      intent: 'opening',
      tag: 'Opening',
      tone: 'indigo',
      headline: 'Custom FEN position — outside standard opening book.',
      bullets: ['Focus on concrete piece activity, king safety, and tactical threats rather than memorized theory.'],
      moves: [],
      arrows: [],
      highlights: [],
      followUpSuggestions: ['Explain board', 'My plan']
    };
  }

  const opening = identifyOpening(uciHistory);
  const bullets = [];
  const moves = [];

  if (opening.plan) {
    bullets.push(`Typical plan: ${opening.plan}`);
  }
  if (opening.bookMoves && opening.bookMoves.length > 0) {
    const bookSans = [];
    for (const uci of opening.bookMoves.slice(0, 3)) {
      const m = engine.findLegalMove(uci);
      if (!m) continue;
      const san = engine.moveToSan(m);
      bookSans.push(san);
      moves.push({
        san,
        uci,
        from: m.from,
        to: m.to,
        evalText: 'Book',
        label: 'Book line',
        arrowType: 'alt',
        reason: describeConcreteMoveIdea(engine, m, { includeVerb: true })
      });
    }
    if (bookSans.length > 0) {
      bullets.push(`Main book continuations here: ${bookSans.join(', ')}.`);
    }
  } else {
    bullets.push('The game has left our opening book — play by opening principles: develop minor pieces, control the center, and castle early.');
    const { candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 160, maxCount: 2 });
    moves.push(...candidates);
  }

  const undev = countUndevelopedMinors(engine, perspectiveColor);
  if (undev > 0) {
    bullets.push(`Development check: you still have ${undev} minor piece${undev > 1 ? 's' : ''} on the back rank.`);
  }

  return {
    intent: 'opening',
    tag: opening.eco ? `Opening · ${opening.eco}` : 'Opening',
    tone: 'indigo',
    headline: `${opening.name}${opening.eco ? ` (${opening.eco})` : ''}.`,
    bullets,
    moves,
    arrows: moves.length > 0 ? [{ from: moves[0].from, to: moves[0].to, type: 'alt' }] : [],
    highlights: [],
    followUpSuggestions: ['My plan', 'King safety']
  };
}

function answerKingSafety(engine, perspectiveColor) {
  const opp = oppositeColor(perspectiveColor);
  const myKing = analyzeKingSafety(engine, perspectiveColor);
  const oppKing = analyzeKingSafety(engine, opp);
  const bullets = [
    `${myKing.summary}.`,
    `${oppKing.summary}.`
  ];
  const moves = [];
  const arrows = [];
  const highlights = [{ square: myKing.ksq, kind: myKing.exposed ? 'danger' : 'good' }];

  // Check if castling is legal right now
  if (engine.turn === perspectiveColor) {
    const castleK = engine.findLegalMove('O-O');
    const castleQ = engine.findLegalMove('O-O-O');
    for (const cm of [castleK, castleQ].filter(Boolean)) {
      const ev = evaluateMove(engine, cm, { depth: 2, timeLimitMs: 90, quiescenceDepth: 3 });
      const san = engine.moveToSan(cm);
      moves.push({
        san,
        uci: moveToUci(cm),
        from: cm.from,
        to: cm.to,
        evalText: ev ? formatEval(ev.scoreWhite) : '',
        label: 'Castle option',
        arrowType: 'best',
        reason: describeConcreteMoveIdea(engine, cm, { includeVerb: true })
      });
    }
    if (moves.length > 0) {
      bullets.push(`Castling is legal right now (${moves.map(m => m.san).join(' / ')}) — hover below to preview.`);
      arrows.push({ from: moves[0].from, to: moves[0].to, type: 'best' });
    } else if (myKing.uncastledCenter && (myKing.canCastleK || myKing.canCastleQ)) {
      bullets.push('Clear the pieces between your king and rook so you can castle soon.');
    }
  }

  if (oppKing.exposed && !isEndgame(engine)) {
    bullets.push(`Attacking cue: ${colorName(opp)}'s king looks vulnerable — look to open lines toward ${oppKing.alg}.`);
    highlights.push({ square: oppKing.ksq, kind: 'focus' });
  }

  const tone = myKing.inCheck ? 'crimson' : myKing.exposed ? 'amber' : 'emerald';
  const headline = myKing.exposed
    ? `Your king on ${myKing.alg} needs attention.`
    : `Your king on ${myKing.alg} is reasonably secure.`;

  return {
    intent: 'king_safety',
    tag: 'King Safety',
    tone,
    headline,
    bullets,
    moves,
    arrows,
    highlights,
    followUpSuggestions: ['Threats?', 'My plan']
  };
}

function answerPawnStructure(engine, perspectiveColor) {
  const opp = oppositeColor(perspectiveColor);
  const myPawns = analyzePawnStructure(engine, perspectiveColor);
  const oppPawns = analyzePawnStructure(engine, opp);
  const bullets = [];
  const highlights = [];

  if (myPawns.centerPawns.length > 0 || oppPawns.centerPawns.length > 0) {
    bullets.push(
      `Center pawns: ${colorName(perspectiveColor)} occupies ${myPawns.centerPawns.length ? myPawns.centerPawns.join(', ') : 'none'}; ${colorName(opp)} occupies ${oppPawns.centerPawns.length ? oppPawns.centerPawns.join(', ') : 'none'}.`
    );
  } else {
    bullets.push('The central squares (d4, e4, d5, e5) have no pawns occupying them — open lines favor active pieces.');
  }

  if (myPawns.passed.length > 0) {
    bullets.push(`Asset: you have a passed pawn on ${myPawns.passed.join(', ')} — support its advance!`);
    highlights.push({ square: algebraicToSquare(myPawns.passed[0]), kind: 'good' });
  }
  if (oppPawns.passed.length > 0) {
    bullets.push(`Caution: ${colorName(opp)} has a passed pawn on ${oppPawns.passed.join(', ')} — blockade it before it rolls.`);
    highlights.push({ square: algebraicToSquare(oppPawns.passed[0]), kind: 'danger' });
  }

  const weaknesses = [];
  if (myPawns.doubledFiles.length > 0) weaknesses.push(`doubled pawns on the ${myPawns.doubledFiles.join(', ')}-file`);
  if (myPawns.isolatedFiles.length > 0) weaknesses.push(`isolated pawn${myPawns.isolatedFiles.length > 1 ? 's' : ''} on ${myPawns.isolatedFiles.join(', ')}`);
  if (weaknesses.length > 0) {
    bullets.push(`Your structural weaknesses: ${weaknesses.join(' and ')}.`);
  } else {
    bullets.push('Your pawn structure is healthy with no doubled or isolated pawns.');
  }

  const oppWeak = [];
  if (oppPawns.doubledFiles.length > 0) oppWeak.push(`doubled pawns on ${oppPawns.doubledFiles.join(', ')}`);
  if (oppPawns.isolatedFiles.length > 0) oppWeak.push(`isolated pawns on ${oppPawns.isolatedFiles.join(', ')}`);
  if (oppWeak.length > 0) {
    bullets.push(`Targets to pressure: ${colorName(opp)} has ${oppWeak.join(' and ')}.`);
  }

  return {
    intent: 'pawns',
    tag: 'Pawn Structure',
    tone: 'cyan',
    headline: myPawns.passed.length > 0
      ? `Key pawn theme: push your passed pawn on ${myPawns.passed[0]}.`
      : 'Pawn structure & center breakdown:',
    bullets,
    moves: [],
    arrows: [],
    highlights,
    followUpSuggestions: ['My plan', 'Explain board']
  };
}

function answerTradesAndEndgame(engine, perspectiveColor, requestedPieceType = null) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const mat = engine.getMaterialSummary();
  const userDiff = perspectiveColor === WHITE ? mat.diff : -mat.diff;
  const endgame = isEndgame(engine);
  const bullets = [];
  const moves = [];
  const arrows = [];
  const highlights = [];
  let headline;
  let tone = 'cyan';

  const { candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 180, maxCount: 3 });
  const bestOverall = candidates[0] || null;
  const bestHold = candidates.find(c => !c.move.captured) || null;

  // Look for concrete legal exchanges on the board (prioritizing any requested piece type like "knights")
  let bestTrade = null;
  if (engine.turn === perspectiveColor) {
    const legalMoves = engine.generateLegalMoves();
    const captures = legalMoves.filter(m => m.captured);
    let tradePool = [];
    if (requestedPieceType) {
      // Same-type exchange first (e.g., Knight takes Knight), then any capture by or of that piece type
      tradePool = captures.filter(m => m.piece.type === requestedPieceType && m.captured.type === requestedPieceType);
      if (tradePool.length === 0) {
        tradePool = captures.filter(m => m.piece.type === requestedPieceType || m.captured.type === requestedPieceType);
      }
    } else {
      tradePool = captures.filter(m => m.piece.type !== PAWN || m.captured.type !== PAWN);
      if (tradePool.length === 0) tradePool = captures;
    }

    for (const cm of tradePool.slice(0, 6)) {
      const ev = evaluateMove(engine, cm, { depth: 2, timeLimitMs: 55, quiescenceDepth: 3 });
      if (!ev) continue;
      if (!bestTrade || ev.score > bestTrade.score) {
        bestTrade = {
          move: cm,
          san: engine.moveToSan(cm, legalMoves),
          uci: moveToUci(cm),
          from: cm.from,
          to: cm.to,
          score: ev.score,
          scoreWhite: ev.scoreWhite,
          evalText: formatEval(ev.scoreWhite),
          reason: describeConcreteMoveIdea(engine, cm, { includeVerb: true })
        };
      }
    }
  }

  const reqLabel = requestedPieceType ? `${PIECE_NAMES[requestedPieceType]}s` : 'pieces';

  if (bestTrade) {
    const compareBase = bestHold || bestOverall;
    const diffCp = compareBase ? (bestTrade.score - compareBase.score) : 0;

    if (!compareBase || bestTrade.uci === compareBase.uci || diffCp >= -25) {
      tone = 'emerald';
      headline = `Yes — exchanging with ${bestTrade.san} (${bestTrade.evalText}) is strong here.`;
      bullets.push(`${bestTrade.san} (${bestTrade.evalText}): ${bestTrade.reason}`);
      if (bestHold && bestHold.uci !== bestTrade.uci) {
        bullets.push(`Holding tension with ${bestHold.san} (${bestHold.evalText}) is also playable, though trading is at least as strong.`);
      }
      arrows.push({ from: bestTrade.from, to: bestTrade.to, type: 'best' });
      highlights.push({ square: bestTrade.to, kind: 'good' });
      moves.push({ ...bestTrade, label: 'Trade option', arrowType: 'best' });
      if (bestHold && bestHold.uci !== bestTrade.uci) {
        moves.push({ ...bestHold, label: 'Hold tension', arrowType: 'alt' });
      }
    } else {
      const gapPawns = (Math.abs(diffCp) / 100).toFixed(1);
      tone = 'amber';
      headline = `Better to hold off — ${compareBase.san} (${compareBase.evalText}) beats trading with ${bestTrade.san} (${bestTrade.evalText}).`;
      bullets.push(`Holding tension with ${compareBase.san} keeps roughly +${gapPawns} more advantage: ${compareBase.reason}`);
      bullets.push(`If you exchange right away with ${bestTrade.san} (${bestTrade.evalText}), it helps your opponent ease their position.`);
      arrows.push({ from: compareBase.from, to: compareBase.to, type: 'best' });
      highlights.push({ square: bestTrade.to, kind: 'focus' });
      moves.push({ ...compareBase, label: 'Hold tension', arrowType: 'best' });
      moves.push({ ...bestTrade, label: 'Trade option', arrowType: 'alt' });
    }
  } else if (requestedPieceType) {
    headline = `No immediate ${PIECE_NAMES[requestedPieceType]} exchange is legal on this turn.`;
    bullets.push(`None of your ${reqLabel} can trade directly right now.`);
    if (bestOverall) {
      bullets.push(`Instead, consider ${bestOverall.san} (${bestOverall.evalText}) — ${bestOverall.reason.charAt(0).toLowerCase() + bestOverall.reason.slice(1)}`);
      arrows.push({ from: bestOverall.from, to: bestOverall.to, type: 'best' });
      moves.push(...candidates.slice(0, 2));
    }
  } else if (userDiff >= 2) {
    headline = `You're up +${userDiff} in material — trading pieces favors you!`;
    tone = 'emerald';
    bullets.push('When ahead in material, trade pieces (especially queens) to simplify into a won endgame, while avoiding unnecessary pawn trades.');
    moves.push(...candidates.slice(0, 2));
  } else if (userDiff <= -2) {
    headline = `You're down ${userDiff} in material — avoid equal piece trades.`;
    tone = 'amber';
    bullets.push('Keep pieces (especially queens and knights) on the board to create counterplay and tactical chances.');
    moves.push(...candidates.slice(0, 2));
  } else {
    headline = 'Material is roughly even — only trade when it improves your structure or activity.';
    bullets.push('Good trades remove your opponent’s most active piece, damage their pawn structure, or leave you with a superior minor piece.');
    moves.push(...candidates.slice(0, 2));
  }

  if (userDiff >= 2 && bestTrade) {
    bullets.push(`Material context: you're up +${userDiff}, so favorable simplifications generally help you convert.`);
  } else if (userDiff <= -2 && bestTrade) {
    bullets.push(`Material context: you're down ${userDiff}, so prefer keeping pieces on the board unless a trade wins material or fixes a threat.`);
  }

  if (endgame) {
    bullets.push('Endgame focus: centralize your king actively and race to create or push a passed pawn.');
  }

  return {
    intent: 'trades_endgame',
    tag: endgame ? 'Endgame' : (requestedPieceType ? `Trade · ${capFirst(PIECE_NAMES[requestedPieceType])}s` : 'Trades'),
    tone,
    headline,
    bullets,
    moves,
    arrows,
    highlights,
    followUpSuggestions: ['What is my best plan?', 'What is my opponent threatening?']
  };
}

function answerPieceType(engine, perspectiveColor, pieceType) {
  const squares = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = engine.board[sq];
    if (p && p.color === perspectiveColor && p.type === pieceType) {
      squares.push(sq);
    }
  }

  const pName = PIECE_NAMES[pieceType];
  if (squares.length === 0) {
    return {
      intent: 'piece_type',
      tag: capFirst(pName),
      tone: 'neutral',
      headline: `You no longer have a ${pName} on the board.`,
      bullets: ['Ask "Explain board" or "My plan" to see how to coordinate your remaining pieces.'],
      moves: [],
      arrows: [],
      highlights: [],
      followUpSuggestions: ['My plan', 'Explain board']
    };
  }

  if (squares.length === 1) {
    return answerSquareInspect(engine, perspectiveColor, squares[0]);
  }

  const opp = oppositeColor(perspectiveColor);
  const bullets = [];
  const highlights = [];
  for (const sq of squares) {
    const alg = squareToAlgebraic(sq);
    const att = engine.getAttackers(sq, opp).length;
    const def = engine.getAttackers(sq, perspectiveColor).length;
    const legalCount = engine.turn === perspectiveColor ? engine.getLegalMovesForSquare(sq).length : null;
    const statusStr = att > 0 ? `attacked ${att}x, defended ${def}x` : 'safe';
    const mobStr = legalCount !== null ? ` · ${legalCount} legal move${legalCount === 1 ? '' : 's'}` : '';
    bullets.push(`${capFirst(pName)} on ${alg}: ${statusStr}${mobStr}.`);
    highlights.push({ square: sq, kind: att > def ? 'danger' : 'focus' });
  }

  return {
    intent: 'piece_type',
    tag: `Your ${capFirst(pName)}s`,
    tone: 'cyan',
    headline: `Status of your ${squares.length} ${pName}s (${squares.map(squareToAlgebraic).join(' & ')}):`,
    bullets,
    moves: [],
    arrows: [],
    highlights,
    followUpSuggestions: ['My plan', 'Threats?']
  };
}

function answerConceptHelp(engine, perspectiveColor, conceptKey) {
  const entry = CHESS_CONCEPTS[conceptKey];
  if (!entry) {
    return answerUnknownFallback(engine, perspectiveColor, conceptKey);
  }

  const opp = oppositeColor(perspectiveColor);
  const bullets = [entry.summary, `Practical tip: ${entry.tip}`];
  const highlights = [];

  // Tie the concept directly to the live board when applicable
  if (conceptKey === 'pin') {
    const myPins = findActivePins(engine, perspectiveColor);
    const oppPins = findActivePins(engine, opp);
    if (myPins.length > 0) {
      const p = myPins[0];
      bullets.push(`On your board right now: your ${getPieceSquareLabel(p.pinner, p.pinnerSq)} pins ${colorName(opp)}'s ${getPieceSquareLabel(p.pinned.piece, p.pinned.square)} to the ${PIECE_NAMES[p.behind.piece.type]}.`);
      highlights.push({ square: p.pinned.square, kind: 'good' });
    } else if (oppPins.length > 0) {
      const p = oppPins[0];
      bullets.push(`On your board right now: ${colorName(opp)}'s ${getPieceSquareLabel(p.pinner, p.pinnerSq)} pins your ${getPieceSquareLabel(p.pinned.piece, p.pinned.square)} to your ${PIECE_NAMES[p.behind.piece.type]}.`);
      highlights.push({ square: p.pinned.square, kind: 'danger' });
    }
  } else if (conceptKey === 'passed pawn') {
    const myPawns = analyzePawnStructure(engine, perspectiveColor);
    if (myPawns.passed.length > 0) {
      bullets.push(`On your board right now: you have a passed pawn on ${myPawns.passed.join(', ')}.`);
      highlights.push({ square: algebraicToSquare(myPawns.passed[0]), kind: 'good' });
    }
  } else if (conceptKey === 'castling') {
    const myKing = analyzeKingSafety(engine, perspectiveColor);
    bullets.push(`In your game: ${myKing.summary}.`);
    highlights.push({ square: myKing.ksq, kind: myKing.exposed ? 'danger' : 'focus' });
  } else if (conceptKey === 'en passant' && engine.epSquare >= 0) {
    bullets.push(`Right now an en passant target square is active on ${squareToAlgebraic(engine.epSquare)}!`);
    highlights.push({ square: engine.epSquare, kind: 'focus' });
  }

  return {
    intent: 'concept_help',
    tag: `Concept · ${entry.name}`,
    tone: 'indigo',
    headline: `${entry.name} in chess`,
    bullets,
    moves: [],
    arrows: [],
    highlights,
    followUpSuggestions: ['Are there any tactics?', 'What is my best plan?', 'Explain this board']
  };
}

function answerMyLastMove(engine, perspectiveColor, lastCoachAnalysis) {
  if (engine.history.length === 0) {
    return {
      intent: 'my_last_move',
      tag: 'Your Last Move',
      tone: 'neutral',
      headline: 'You haven’t made a move yet.',
      bullets: ['Play your opening move or ask "What is my best plan?" for recommendations.'],
      moves: [],
      arrows: [],
      highlights: [],
      followUpSuggestions: ['What is my best plan?', 'Explain this board']
    };
  }

  // Find the player's most recent move in history (even if the AI already replied after it)
  let playerRecIndex = -1;
  for (let i = engine.history.length - 1; i >= 0; i--) {
    if (engine.history[i].color === perspectiveColor) {
      playerRecIndex = i;
      break;
    }
  }

  if (playerRecIndex === -1) {
    return answerLastMove(engine, perspectiveColor, lastCoachAnalysis);
  }

  const rec = engine.history[playerRecIndex];
  const moveNum = Math.ceil((playerRecIndex + 1) / 2);
  const moveLabel = rec.color === WHITE ? `${moveNum}. ${rec.san}` : `${moveNum}... ${rec.san}`;

  let analysis = null;
  if (
    lastCoachAnalysis &&
    lastCoachAnalysis.playedUci === rec.uci &&
    lastCoachAnalysis.color === rec.color
  ) {
    analysis = lastCoachAnalysis;
  } else {
    const beforeEng = new ChessEngine(rec.fenBefore);
    const legalRecMove = beforeEng.findLegalMove(rec.uci);
    if (legalRecMove) {
      analysis = analyzePlayerMove(beforeEng, legalRecMove, { depth: 3, timeLimitMs: 180 });
    }
  }

  const bullets = [];
  const highlights = [{ square: rec.move.to, kind: 'focus' }];
  const arrows = [{ from: rec.move.from, to: rec.move.to, type: 'alt' }];
  const moves = [];
  let tone = 'indigo';
  let headline = `Reviewing your move ${moveLabel}.`;

  if (analysis) {
    tone = analysis.meta.tone === 'green' ? 'emerald' : analysis.meta.tone;
    const cpNote = analysis.cpLoss > 20 ? ` (-${(analysis.cpLoss / 100).toFixed(1)} vs. best)` : '';
    headline = `Your move ${moveLabel} was rated ${analysis.meta.label}${cpNote}.`;
    bullets.push(analysis.explanation);

    if (analysis.cpLoss >= 60 && analysis.bestSan && analysis.bestUci !== analysis.playedUci) {
      const bestAlt = (analysis.alternatives || []).find(a => a.uci === analysis.bestUci);
      bullets.push(
        `What you missed: ${analysis.bestSan}${bestAlt && bestAlt.reason ? ` — ${bestAlt.reason.charAt(0).toLowerCase() + bestAlt.reason.slice(1)}` : ' was stronger in that position.'}`
      );
      if (analysis.bestMove) {
        arrows.push({ from: analysis.bestMove.from, to: analysis.bestMove.to, type: 'best' });
      }
      highlights[0].kind = analysis.cpLoss >= 180 ? 'danger' : 'focus';
    } else if (analysis.cpLoss <= 25) {
      bullets.push('You didn’t miss a better tactic on that move—solid choice.');
      highlights[0].kind = 'good';
    }
  } else {
    bullets.push(`You played ${moveLabel}.`);
  }

  // If the opponent has already replied since your move, mention their reply and your best next move
  if (playerRecIndex < engine.history.length - 1) {
    const oppRec = engine.history[engine.history.length - 1];
    bullets.push(`${colorName(oppRec.color)} replied with ${oppRec.san}.`);
    if (!engine.getGameStatus().over && engine.turn === perspectiveColor) {
      const { candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 150, maxCount: 2 });
      if (candidates.length > 0) {
        bullets.push(`Best move from here: ${candidates[0].san} — ${candidates[0].reason.charAt(0).toLowerCase() + candidates[0].reason.slice(1)}`);
        moves.push(...candidates);
      }
    }
  }

  return {
    intent: 'my_last_move',
    tag: `Your Move · ${rec.san}`,
    tone,
    headline,
    bullets,
    moves,
    arrows,
    highlights,
    followUpSuggestions: ['What is my best plan?', 'What is my opponent threatening?']
  };
}

function buildShortPv(engine, firstMove, maxPlies = 3) {
  const sim = engine.clone();
  const sans = [];
  const m0 = sim.findLegalMove(firstMove);
  if (!m0) return sans;

  sans.push(sim.moveToSan(m0));
  sim.makeMove(m0);

  for (let ply = 1; ply < maxPlies; ply++) {
    if (sim.getGameStatus().over) break;
    const s = searchBestMove(sim, {
      depth: 2,
      timeLimitMs: 70,
      quiescenceDepth: 2,
      useBook: false,
      noiseCp: 0,
      suboptimalChance: 0
    });
    if (!s || !s.move) break;
    sans.push(sim.moveToSan(s.move));
    sim.makeMove(s.move);
  }
  return sans;
}

function answerFollowup(engine, perspectiveColor, parsed) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const prev = parsed.previousAnswer;
  const prevMoves = Array.isArray(prev && prev.moves) ? prev.moves : [];

  // Resolve a relevant move from the previous answer that is still legal right now
  let focusItem = null;
  if (parsed.mode === 'alternative' && prevMoves.length >= 2) {
    focusItem = prevMoves[1];
  } else if (prevMoves.length >= 1) {
    focusItem = prevMoves[0];
  }

  const legalFocus = focusItem ? engine.findLegalMove(focusItem.uci || focusItem.san) : null;
  if (legalFocus) {
    const san = engine.moveToSan(legalFocus);
    const after = engine.clone();
    after.makeMove(legalFocus);

    const bullets = [];
    const arrows = [{ from: legalFocus.from, to: legalFocus.to, type: 'best' }];
    const highlights = [{ square: legalFocus.to, kind: 'good' }];
    const moves = [
      {
        san,
        uci: moveToUci(legalFocus),
        from: legalFocus.from,
        to: legalFocus.to,
        evalText: focusItem.evalText || '',
        label: parsed.mode === 'alternative' ? 'Alternative' : 'Focus move',
        arrowType: 'best',
        reason: describeConcreteMoveIdea(engine, legalFocus, { includeVerb: true })
      }
    ];

    bullets.push(`Why ${san} works: ${describeConcreteMoveIdea(engine, legalFocus, { includeVerb: true })}`);

    // If user asked "what if they take?", check legal captures on the destination square first
    if (parsed.mode === 'continuation' && !after.getGameStatus().over) {
      const oppCaptures = after.generateLegalMoves().filter(m => m.to === legalFocus.to && m.captured);
      if (oppCaptures.length > 0) {
        const cap = oppCaptures[0];
        const capSan = after.moveToSan(cap);
        const afterCap = after.clone();
        afterCap.makeMove(cap);
        const reply = !afterCap.getGameStatus().over
          ? searchBestMove(afterCap, { depth: 2, timeLimitMs: 110, quiescenceDepth: 3, useBook: false, noiseCp: 0, suboptimalChance: 0 })
          : null;
        if (reply && reply.move) {
          const replySan = afterCap.moveToSan(reply.move);
          const replyIdea = describeConcreteMoveIdea(afterCap, reply.move, { includeVerb: false });
          bullets.push(`If ${colorName(after.turn)} captures with ${capSan}, you reply ${replySan} (${formatEval(reply.scoreWhite)}), which ${replyIdea}.`);
          arrows.push({ from: cap.from, to: cap.to, type: 'threat' });
        } else {
          bullets.push(`If ${colorName(after.turn)} takes with ${capSan}, check your recaptures on ${squareToAlgebraic(legalFocus.to)}.`);
        }
      } else {
        bullets.push(`${colorName(after.turn)} cannot even capture on ${squareToAlgebraic(legalFocus.to)} immediately.`);
      }
    }

    const pv = buildShortPv(engine, legalFocus, 3);
    if (pv.length >= 2) {
      bullets.push(`Expected continuation: ${pv.join(' → ')}.`);
    }

    if (prevMoves.length >= 2 && parsed.mode !== 'alternative') {
      const alt = prevMoves[1];
      bullets.push(`Alternative option: ${alt.san}${alt.evalText ? ` (${alt.evalText})` : ''} if you prefer a different structure.`);
    }

    return {
      intent: 'followup',
      tag: `Follow-Up · ${san}`,
      tone: 'cyan',
      headline: parsed.mode === 'alternative'
        ? `Looking closer at the alternative ${san}:`
        : `Deeper look at ${san}:`,
      bullets,
      moves,
      arrows,
      highlights,
      followUpSuggestions: prevMoves.length >= 2 && parsed.mode !== 'alternative'
        ? ['What about the other option?', 'What is my opponent threatening?']
        : ['What is my opponent threatening?', 'Explain this board']
    };
  }

  // Otherwise, compute top candidates and explain the concrete continuation
  const { candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 180, maxCount: 2 });
  if (candidates.length > 0) {
    const pv = buildShortPv(engine, candidates[0].move, 3);
    return {
      intent: 'followup',
      tag: 'Follow-Up',
      tone: 'cyan',
      headline: `Concrete continuation from this position: ${candidates[0].san}.`,
      bullets: [
        `${candidates[0].san} (${candidates[0].evalText}): ${candidates[0].reason}`,
        pv.length >= 2 ? `Likely next moves: ${pv.join(' → ')}.` : 'Hover the move pill below to preview it on the board.'
      ],
      moves: candidates,
      arrows: [{ from: candidates[0].from, to: candidates[0].to, type: 'best' }],
      highlights: [],
      followUpSuggestions: ['What is my opponent threatening?', 'Are there any tactics?']
    };
  }

  return answerPlanAndAdvice(engine, perspectiveColor);
}

function answerTactics(engine, perspectiveColor) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const opp = oppositeColor(perspectiveColor);
  const oppName = colorName(opp);
  const bullets = [];
  const moves = [];
  const arrows = [];
  const highlights = [];
  let tone = 'cyan';
  let headline = 'No immediate forced tactic — build pressure first.';

  const legalMoves = engine.turn === perspectiveColor ? engine.generateLegalMoves() : [];
  let mateMove = null;
  let forkMove = null;
  let pinMove = null;
  let winningCap = null;

  for (const m of legalMoves) {
    const after = engine.clone();
    after.makeMoveInternal(m);
    const st = after.getGameStatus();
    if (st.over && st.reason === 'checkmate') {
      mateMove = m;
      break;
    }
    if (!forkMove) {
      const fTargets = detectForkTargets(after, m.to, perspectiveColor);
      if (fTargets.length >= 2) {
        // Ensure the forking piece isn't immediately hanging for nothing unless it's a check/capture
        const ev = evaluateMove(engine, m, { depth: 2, timeLimitMs: 45, quiescenceDepth: 2 });
        const baseW = evaluatePosition(engine);
        const baseMe = perspectiveColor === WHITE ? baseW : -baseW;
        if (ev && ev.score >= baseMe + 80) {
          forkMove = { move: m, targets: fTargets, ev };
        }
      }
    }
    if (!pinMove && (m.piece.type === BISHOP || m.piece.type === ROOK || m.piece.type === QUEEN)) {
      const pin = detectPinByMovedPiece(after, m.to, perspectiveColor);
      if (pin && PIECE_VALUES[pin.behind.piece.type] > PIECE_VALUES[pin.pinned.piece.type]) {
        const ev = evaluateMove(engine, m, { depth: 2, timeLimitMs: 40, quiescenceDepth: 2 });
        const baseW = evaluatePosition(engine);
        const baseMe = perspectiveColor === WHITE ? baseW : -baseW;
        if (ev && ev.score >= baseMe - 20) {
          pinMove = { move: m, pin, ev };
        }
      }
    }
    if (!winningCap && m.captured) {
      const capVal = PIECE_VALUES[m.captured.type];
      const moverVal = PIECE_VALUES[m.piece.type];
      const undefended = engine.getAttackers(m.to, opp).length === 0;
      if (undefended || capVal > moverVal) {
        const ev = evaluateMove(engine, m, { depth: 2, timeLimitMs: 40, quiescenceDepth: 2 });
        const baseW = evaluatePosition(engine);
        const baseMe = perspectiveColor === WHITE ? baseW : -baseW;
        if (ev && ev.score >= baseMe + 70) {
          winningCap = { move: m, ev };
        }
      }
    }
  }

  if (mateMove) {
    const san = engine.moveToSan(mateMove);
    tone = 'emerald';
    headline = `Checkmate in 1 is available: ${san}!`;
    bullets.push(`${san} delivers immediate checkmate on ${squareToAlgebraic(mateMove.to)}.`);
    arrows.push({ from: mateMove.from, to: mateMove.to, type: 'best' });
    highlights.push({ square: mateMove.to, kind: 'good' });
    moves.push({
      san,
      uci: moveToUci(mateMove),
      from: mateMove.from,
      to: mateMove.to,
      evalText: 'Mate!',
      label: 'Checkmate',
      arrowType: 'best',
      reason: 'Delivers immediate checkmate.'
    });
  } else {
    const { search, candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 200, maxCount: 2 });
    const scoreMe = search ? (perspectiveColor === WHITE ? search.scoreWhite : -search.scoreWhite) : 0;

    if (engine.turn === perspectiveColor && scoreMe >= MATE_THRESHOLD && candidates.length > 0) {
      tone = 'emerald';
      headline = `Forced checkmate sequence starting with ${candidates[0].san}!`;
      bullets.push(`Start with ${candidates[0].san} (${candidates[0].evalText}) — ${candidates[0].reason.charAt(0).toLowerCase() + candidates[0].reason.slice(1)}`);
      arrows.push({ from: candidates[0].from, to: candidates[0].to, type: 'best' });
      moves.push(...candidates);
    }

    if (forkMove) {
      const san = engine.moveToSan(forkMove.move);
      const tNames = forkMove.targets.slice(0, 2).map(t => getPieceSquareLabel(t.piece, t.square)).join(' and ');
      tone = 'emerald';
      if (headline.startsWith('No immediate')) headline = `Tactical fork available: ${san}!`;
      bullets.push(`Fork idea: ${san} attacks ${oppName}'s ${tNames} simultaneously.`);
      arrows.push({ from: forkMove.move.from, to: forkMove.move.to, type: 'best' });
      highlights.push({ square: forkMove.move.to, kind: 'good' });
      if (!moves.some(m => m.san === san)) {
        moves.push({
          san,
          uci: moveToUci(forkMove.move),
          from: forkMove.move.from,
          to: forkMove.move.to,
          evalText: formatEval(forkMove.ev.scoreWhite),
          label: 'Fork',
          arrowType: 'best',
          reason: `Forks ${oppName}'s ${tNames}.`
        });
      }
    }

    if (winningCap) {
      const san = engine.moveToSan(winningCap.move);
      tone = 'emerald';
      if (headline.startsWith('No immediate')) headline = `Winning material capture available: ${san}.`;
      bullets.push(`Material win: ${san} captures ${oppName}'s ${getPieceSquareLabel(winningCap.move.captured, winningCap.move.to)}.`);
      if (arrows.length === 0) arrows.push({ from: winningCap.move.from, to: winningCap.move.to, type: 'best' });
      highlights.push({ square: winningCap.move.to, kind: 'good' });
      if (!moves.some(m => m.san === san)) {
        moves.push({
          san,
          uci: moveToUci(winningCap.move),
          from: winningCap.move.from,
          to: winningCap.move.to,
          evalText: formatEval(winningCap.ev.scoreWhite),
          label: 'Material win',
          arrowType: 'best',
          reason: describeConcreteMoveIdea(engine, winningCap.move, { includeVerb: true })
        });
      }
    }

    if (pinMove) {
      const san = engine.moveToSan(pinMove.move);
      if (headline.startsWith('No immediate')) headline = `Pinning motif available: ${san}.`;
      bullets.push(`Pin idea: ${san} pins ${oppName}'s ${getPieceSquareLabel(pinMove.pin.pinned.piece, pinMove.pin.pinned.square)} to the ${PIECE_NAMES[pinMove.pin.behind.piece.type]}.`);
      highlights.push({ square: pinMove.pin.pinned.square, kind: 'focus' });
      if (!moves.some(m => m.san === san)) {
        moves.push({
          san,
          uci: moveToUci(pinMove.move),
          from: pinMove.move.from,
          to: pinMove.move.to,
          evalText: formatEval(pinMove.ev.scoreWhite),
          label: 'Pin',
          arrowType: 'alt',
          reason: describeConcreteMoveIdea(engine, pinMove.move, { includeVerb: true })
        });
      }
    }

    const oppHanging = findHangingPieces(engine, opp);
    if (oppHanging.length > 0 && !winningCap) {
      const h = oppHanging[0];
      bullets.push(`Target on the board: ${oppName}'s ${getPieceSquareLabel(h.piece, h.square)} is ${h.undefended ? 'undefended' : 'vulnerable'}.`);
      highlights.push({ square: h.square, kind: 'good' });
    }

    const activePins = findActivePins(engine, perspectiveColor);
    if (activePins.length > 0) {
      const p = activePins[0];
      bullets.push(`Active pin: your ${getPieceSquareLabel(p.pinner, p.pinnerSq)} already pins ${oppName}'s ${getPieceSquareLabel(p.pinned.piece, p.pinned.square)} — try adding another attacker to it.`);
    }

    if (bullets.length === 0) {
      bullets.push('There is no forced checkmate, fork, or free material capture on this turn.');
      if (candidates.length > 0) {
        bullets.push(`Instead, build tension with ${candidates[0].san} (${candidates[0].evalText}) — ${candidates[0].reason.charAt(0).toLowerCase() + candidates[0].reason.slice(1)}`);
        moves.push(candidates[0]);
        arrows.push({ from: candidates[0].from, to: candidates[0].to, type: 'alt' });
      }
      bullets.push('Check opponent threats too before committing to an attack.');
    }
  }

  return {
    intent: 'tactics',
    tag: 'Tactics Scan',
    tone,
    headline,
    bullets,
    moves,
    arrows,
    highlights,
    followUpSuggestions: ['What is my opponent threatening?', 'What is my best plan?']
  };
}

function answerAttack(engine, perspectiveColor) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const opp = oppositeColor(perspectiveColor);
  const oppName = colorName(opp);
  const oppKing = analyzeKingSafety(engine, opp);
  const oppHanging = findHangingPieces(engine, opp);
  const oppPawns = analyzePawnStructure(engine, opp);
  const { candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 190, maxCount: 2 });

  const bullets = [];
  const highlights = [];
  const arrows = [];
  let tone = 'cyan';
  let headline = `How to build an attack against ${oppName}:`;

  if (oppHanging.length > 0) {
    const h = oppHanging[0];
    tone = 'emerald';
    headline = `Immediate target: pressure ${oppName}'s ${getPieceSquareLabel(h.piece, h.square)}.`;
    bullets.push(`${oppName}'s ${getPieceSquareLabel(h.piece, h.square)} is ${h.undefended ? 'undefended' : 'under pressure'} — look for forcing moves that hit it.`);
    highlights.push({ square: h.square, kind: 'good' });
  } else if (oppKing.exposed) {
    tone = 'emerald';
    headline = `Target ${oppName}'s exposed king on ${oppKing.alg}!`;
    bullets.push(`${oppKing.summary} — open central files or diagonals aiming at ${oppKing.alg} and bring another attacker into the fight.`);
    highlights.push({ square: oppKing.ksq, kind: 'focus' });
  } else {
    bullets.push(`${oppName}'s king on ${oppKing.alg} is currently sheltered, so start by improving piece activity and creating weaknesses rather than launching a premature sacrifice.`);
  }

  const weakFiles = [...new Set([...oppPawns.isolatedFiles, ...oppPawns.doubledFiles])];
  if (weakFiles.length > 0) {
    bullets.push(`Structural target: ${oppName} has weak pawns on the ${weakFiles.join(', ')}-file(s) you can attack with rooks and minor pieces.`);
  }

  if (candidates.length > 0) {
    const top = candidates[0];
    bullets.push(`Best proactive move: ${top.san} (${top.evalText}) — ${top.reason.charAt(0).toLowerCase() + top.reason.slice(1)}`);
    arrows.push({ from: top.from, to: top.to, type: 'best' });
  }

  return {
    intent: 'attack',
    tag: 'Attack Plan',
    tone,
    headline,
    bullets,
    moves: candidates,
    arrows,
    highlights,
    followUpSuggestions: ['Are there any tactics?', 'What is my opponent threatening?']
  };
}

function answerDefense(engine, perspectiveColor) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const opp = oppositeColor(perspectiveColor);
  const threats = detectOpponentThreats(engine, perspectiveColor);
  const { candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 190, maxCount: 2 });
  const bullets = [];
  const highlights = [];
  const arrows = [];
  const moves = [];
  let tone = 'emerald';
  let headline = 'Your position is stable — no urgent defensive emergency.';

  if (engine.isInCheck(perspectiveColor)) {
    tone = 'crimson';
    headline = `Defend your king on ${squareToAlgebraic(engine.kingSquares[perspectiveColor])} first!`;
    highlights.push({ square: engine.kingSquares[perspectiveColor], kind: 'danger' });
  } else if (threats.tacticalThreat) {
    tone = threats.tacticalThreat.isMate ? 'crimson' : 'amber';
    headline = `Priority defense: stop ${colorName(opp)}'s ${threats.tacticalThreat.san}.`;
    bullets.push(`Main danger: ${colorName(opp)} threatens ${threats.tacticalThreat.san}, which ${threats.tacticalThreat.description}.`);
    arrows.push({ from: threats.tacticalThreat.from, to: threats.tacticalThreat.to, type: 'threat' });
    highlights.push({ square: threats.tacticalThreat.to, kind: 'danger' });
  } else if (threats.hanging.length > 0) {
    const h = threats.hanging[0];
    tone = 'amber';
    headline = `Protect or relocate your ${getPieceSquareLabel(h.piece, h.square)}.`;
    bullets.push(`Your ${getPieceSquareLabel(h.piece, h.square)} is ${h.undefended ? 'undefended' : 'outnumbered'}.`);
    highlights.push({ square: h.square, kind: 'danger' });
  } else {
    bullets.push('None of your pieces are hanging right now and there is no immediate winning tactic against you.');
  }

  if (candidates.length > 0 && engine.turn === perspectiveColor) {
    const top = candidates[0];
    bullets.push(`Best defensive/consolidating move: ${top.san} (${top.evalText}) — ${top.reason.charAt(0).toLowerCase() + top.reason.slice(1)}`);
    arrows.push({ from: top.from, to: top.to, type: 'best' });
    moves.push(...candidates);
  }

  return {
    intent: 'defense',
    tag: 'Defense',
    tone,
    headline,
    bullets,
    moves,
    arrows,
    highlights,
    followUpSuggestions: ['What is my opponent threatening?', 'How is my king safety?']
  };
}

function answerDevelopment(engine, perspectiveColor) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const backRow = perspectiveColor === WHITE ? 7 : 0;
  const undeveloped = [];
  const pieceMobility = [];

  for (let sq = 0; sq < 64; sq++) {
    const p = engine.board[sq];
    if (!p || p.color !== perspectiveColor) continue;
    if ((p.type === KNIGHT || p.type === BISHOP) && (sq >> 3) === backRow) {
      undeveloped.push({ piece: p, square: sq });
    }
    if (p.type !== PAWN && p.type !== KING && engine.turn === perspectiveColor) {
      const legalCount = engine.getLegalMovesForSquare(sq).length;
      pieceMobility.push({ piece: p, square: sq, mobility: legalCount });
    }
  }

  const myKing = analyzeKingSafety(engine, perspectiveColor);
  const { candidates } = getTopCandidates(engine, { depth: 3, timeLimitMs: 180, maxCount: 2 });
  const bullets = [];
  const highlights = [];
  const arrows = [];
  let headline;

  if (undeveloped.length > 0) {
    const labels = undeveloped.map(u => getPieceSquareLabel(u.piece, u.square));
    headline = `You still have ${undeveloped.length} undeveloped minor piece${undeveloped.length > 1 ? 's' : ''}: ${labels.join(', ')}.`;
    bullets.push(`Bring ${labels.join(' and ')} off the back rank toward central squares before launching side attacks.`);
    for (const u of undeveloped.slice(0, 2)) {
      highlights.push({ square: u.square, kind: 'focus' });
    }
  } else {
    headline = 'All of your minor pieces are developed!';
    pieceMobility.sort((a, b) => a.mobility - b.mobility);
    if (pieceMobility.length > 0) {
      const worst = pieceMobility[0];
      bullets.push(`Least active piece: your ${getPieceSquareLabel(worst.piece, worst.square)} currently has only ${worst.mobility} legal move${worst.mobility === 1 ? '' : 's'} — look to improve it.`);
      highlights.push({ square: worst.square, kind: 'focus' });
    }
  }

  if (myKing.uncastledCenter && (myKing.canCastleK || myKing.canCastleQ)) {
    bullets.push('King coordination: castle soon so your rooks can connect on the back rank.');
  }

  if (candidates.length > 0) {
    bullets.push(`Recommended activating move: ${candidates[0].san} (${candidates[0].evalText}) — ${candidates[0].reason.charAt(0).toLowerCase() + candidates[0].reason.slice(1)}`);
    arrows.push({ from: candidates[0].from, to: candidates[0].to, type: 'best' });
  }

  return {
    intent: 'development',
    tag: 'Development',
    tone: 'cyan',
    headline,
    bullets,
    moves: candidates,
    arrows,
    highlights,
    followUpSuggestions: ['How is my king safety?', 'What is my best plan?']
  };
}

function answerUnknownFallback(engine, perspectiveColor, rawQuestion) {
  const status = engine.getGameStatus();
  if (status.over) return answerGameOver(engine, perspectiveColor, status);

  const scoreWhite = evaluatePosition(engine);
  const adv = describeAdvantage(scoreWhite, perspectiveColor);
  const threats = detectOpponentThreats(engine, perspectiveColor);
  const suggestions = [];

  if (threats.tacticalThreat || threats.hanging.length > 0) {
    suggestions.push('What is my opponent threatening?');
  }
  suggestions.push('What is my best plan?');
  suggestions.push('Are there any tactics?');
  if (engine.history.length > 0) {
    suggestions.push('Explain the last move');
  } else {
    suggestions.push('Explain this board');
  }

  const trimmedQ = (rawQuestion || '').trim();
  const shortQ = trimmedQ.length > 48 ? trimmedQ.slice(0, 45) + '…' : trimmedQ;

  return {
    intent: 'unknown',
    tag: 'Offline Coach',
    tone: 'neutral',
    headline: `I didn’t recognize "${shortQ}" in offline mode — try a more specific chess question.`,
    bullets: [
      `Quick board pulse: ${adv.summary} (${colorName(engine.turn)} to move).`,
      'You can ask about any move ("What if Nf3?", "Should I move my knight to c3?"), any square ("Is e5 safe?"), tactics, threats, your last move, development, or chess concepts ("What is a pin?").'
    ],
    moves: [],
    arrows: [],
    highlights: [],
    followUpSuggestions: suggestions.slice(0, 3)
  };
}

export function askCoach(engine, question, options = {}) {
  const perspectiveColor = options.perspectiveColor || engine.turn;
  const parsed = parseCoachQuestion(question, engine, options);

  switch (parsed.intent) {
    case 'concept_help':
      return answerConceptHelp(engine, perspectiveColor, parsed.conceptKey);
    case 'followup':
      return answerFollowup(engine, perspectiveColor, parsed);
    case 'my_last_move':
      return answerMyLastMove(engine, perspectiveColor, options.lastCoachAnalysis || null);
    case 'move_eval':
      return answerMoveEval(engine, perspectiveColor, parsed);
    case 'square_inspect':
      return answerSquareInspect(engine, perspectiveColor, parsed.square);
    case 'last_move':
      return answerLastMove(engine, perspectiveColor, options.lastCoachAnalysis || null);
    case 'tactics':
      return answerTactics(engine, perspectiveColor);
    case 'threats':
      return answerThreats(engine, perspectiveColor);
    case 'defense':
      return answerDefense(engine, perspectiveColor);
    case 'attack':
      return answerAttack(engine, perspectiveColor);
    case 'development':
      return answerDevelopment(engine, perspectiveColor);
    case 'plan':
      return answerPlanAndAdvice(engine, perspectiveColor);
    case 'opening':
      return answerOpening(engine, perspectiveColor);
    case 'king_safety':
      return answerKingSafety(engine, perspectiveColor);
    case 'pawns':
      return answerPawnStructure(engine, perspectiveColor);
    case 'trades_endgame':
      return answerTradesAndEndgame(engine, perspectiveColor, parsed.pieceType || null);
    case 'piece_type':
      return answerPieceType(engine, perspectiveColor, parsed.pieceType);
    case 'explain_board':
      return answerExplainBoard(engine, perspectiveColor);
    default:
      return answerUnknownFallback(engine, perspectiveColor, parsed.raw || question);
  }
}

// ============================================================================
// Hybrid AI Coach Context Builder & Response Validator (for /api/coach)
// ============================================================================

export function buildCoachBoardContext(engine, question, options = {}) {
  const perspectiveColor = options.perspectiveColor || engine.turn;
  const opp = oppositeColor(perspectiveColor);
  const status = engine.getGameStatus();
  const phase = getGamePhase(engine);
  const uciHistory = engine.getUciHistory();
  const isStandardStart = engine.initialFen === STARTING_FEN;
  const opening = isStandardStart
    ? identifyOpening(uciHistory)
    : { eco: '', name: 'Custom Position', plan: '', inBook: false };

  const { search, candidates } = status.over
    ? { search: null, candidates: [] }
    : getTopCandidates(engine, { depth: 3, timeLimitMs: 180, maxCount: 3 });

  const scoreWhite = search ? search.scoreWhite : evaluatePosition(engine);
  const adv = describeAdvantage(scoreWhite, perspectiveColor);
  const { mat, notes } = countMaterialImbalances(engine);
  const myKing = analyzeKingSafety(engine, perspectiveColor);
  const oppKing = analyzeKingSafety(engine, opp);
  const myPawns = analyzePawnStructure(engine, perspectiveColor);
  const oppPawns = analyzePawnStructure(engine, opp);
  const threats = status.over
    ? { hanging: [], attackedCenterPawns: [], tacticalThreat: null, enemyPins: [] }
    : detectOpponentThreats(engine, perspectiveColor);
  const oppHanging = findHangingPieces(engine, opp);
  const myPins = findActivePins(engine, perspectiveColor);

  // Recent move list (last 16 plies) in readable PGN-like notation
  const recentPlies = engine.history.slice(-16);
  const startPlyIdx = engine.history.length - recentPlies.length;
  const recentMoves = recentPlies.map((rec, idx) => {
    const plyNum = startPlyIdx + idx + 1;
    const moveNum = Math.ceil(plyNum / 2);
    return rec.color === WHITE ? `${moveNum}. ${rec.san}` : `${moveNum}... ${rec.san}`;
  });

  const topCandidates = candidates.map((c) => ({
    san: c.san,
    uci: c.uci,
    evalText: c.evalText,
    reason: c.reason,
    line: buildShortPv(engine, c.move, 3)
  }));

  // If the user's question mentions a specific move or square, include exact engine ground truth
  const parsed = parseCoachQuestion(question, engine, options);
  let mentionedMoveCheck = null;
  let mentionedSquareCheck = null;

  if (parsed.intent === 'move_eval') {
    if (parsed.move) {
      const ev = analyzePlayerMove(engine, parsed.move, { depth: 3, timeLimitMs: 160 });
      if (ev) {
        mentionedMoveCheck = {
          requested: parsed.token,
          san: engine.moveToSan(parsed.move),
          legal: true,
          rating: ev.meta.label,
          evalText: ev.evalText,
          cpLoss: ev.cpLoss,
          explanation: ev.explanation,
          bestSan: ev.bestSan || null,
          line: buildShortPv(engine, parsed.move, 3)
        };
      }
    } else {
      mentionedMoveCheck = {
        requested: parsed.token,
        legal: false,
        requestedCastleSide: parsed.requestedCastleSide || null
      };
    }
  } else if (parsed.intent === 'square_inspect' && parsed.square >= 0) {
    const sq = parsed.square;
    const p = engine.board[sq];
    mentionedSquareCheck = {
      square: squareToAlgebraic(sq),
      occupant: p ? `${colorName(p.color)} ${PIECE_NAMES[p.type]}` : 'empty',
      whiteAttackers: engine.getAttackers(sq, WHITE).map(a => `${PIECE_NAMES[a.piece.type]}@${squareToAlgebraic(a.square)}`),
      blackAttackers: engine.getAttackers(sq, BLACK).map(a => `${PIECE_NAMES[a.piece.type]}@${squareToAlgebraic(a.square)}`)
    };
  }

  // Last move & player's last analyzed move
  const lastRec = engine.history.length > 0 ? engine.history[engine.history.length - 1] : null;
  const lastCoach = options.lastCoachAnalysis || null;
  const legalMoves = status.over ? [] : engine.generateLegalMoves().map(m => engine.moveToSan(m));

  return {
    fen: engine.toFen(),
    turn: colorName(engine.turn),
    userSide: colorName(perspectiveColor),
    moveNumber: Math.max(1, Math.ceil(engine.history.length / 2)),
    phase,
    gameStatus: status,
    opening: {
      eco: opening.eco || '',
      name: opening.name || '',
      plan: opening.plan || ''
    },
    evaluation: {
      scoreWhiteCp: Math.round(scoreWhite),
      evalText: adv.evalText,
      summary: adv.summary
    },
    material: {
      whiteAdvantage: mat.diff,
      notes
    },
    kingSafety: {
      user: myKing.summary,
      opponent: oppKing.summary,
      userCanCastleKingside: Boolean(engine.findLegalMove('O-O') && engine.turn === perspectiveColor),
      userCanCastleQueenside: Boolean(engine.findLegalMove('O-O-O') && engine.turn === perspectiveColor)
    },
    pawnStructure: {
      user: myPawns,
      opponent: oppPawns
    },
    threats: {
      userInCheck: engine.isInCheck(perspectiveColor),
      opponentTacticalThreat: threats.tacticalThreat
        ? { san: threats.tacticalThreat.san, isMate: threats.tacticalThreat.isMate, description: threats.tacticalThreat.description }
        : null,
      userHangingPieces: threats.hanging.map(h => `${getPieceSquareLabel(h.piece, h.square)}${h.undefended ? ' (undefended)' : ' (outnumbered)'}`),
      opponentHangingPieces: oppHanging.map(h => `${getPieceSquareLabel(h.piece, h.square)}${h.undefended ? ' (undefended)' : ' (vulnerable)'}`),
      userActivePins: myPins.map(p => `${getPieceSquareLabel(p.pinner, p.pinnerSq)} pins ${getPieceSquareLabel(p.pinned.piece, p.pinned.square)} to ${PIECE_NAMES[p.behind.piece.type]}`),
      opponentActivePins: threats.enemyPins.map(p => `${getPieceSquareLabel(p.pinner, p.pinnerSq)} pins ${getPieceSquareLabel(p.pinned.piece, p.pinned.square)} to ${PIECE_NAMES[p.behind.piece.type]}`)
    },
    recentMoves,
    lastMove: lastRec ? { san: lastRec.san, mover: colorName(lastRec.color) } : null,
    lastPlayerMoveAnalysis: lastCoach ? {
      san: lastCoach.playedSan,
      rating: lastCoach.meta ? lastCoach.meta.label : lastCoach.classification,
      cpLoss: lastCoach.cpLoss,
      explanation: lastCoach.explanation,
      bestSan: lastCoach.bestSan || null
    } : null,
    topCandidates,
    mentionedMoveCheck,
    mentionedSquareCheck,
    legalMoves
  };
}

const VALID_TONES = new Set(['emerald', 'cyan', 'indigo', 'amber', 'crimson', 'neutral']);
const VALID_ARROW_TYPES = new Set(['best', 'alt', 'hint', 'threat']);
const VALID_HIGHLIGHT_KINDS = new Set(['focus', 'danger', 'good']);

export function hydrateRemoteCoachAnswer(engine, payload) {
  if (!payload || typeof payload !== 'object' || typeof payload.headline !== 'string' || !payload.headline.trim()) {
    return null;
  }

  const legalMoves = engine.generateLegalMoves();
  const tone = VALID_TONES.has(payload.tone) ? payload.tone : 'cyan';
  const tag = typeof payload.tag === 'string' && payload.tag.trim() ? payload.tag.trim().slice(0, 32) : 'AI Coach';
  const headline = payload.headline.trim();
  const bullets = Array.isArray(payload.bullets)
    ? payload.bullets.filter(b => typeof b === 'string' && b.trim()).map(b => b.trim()).slice(0, 5)
    : [];

  const moves = [];
  const arrows = [];
  const seenUci = new Set();

  if (Array.isArray(payload.suggestedMoves)) {
    for (const item of payload.suggestedMoves.slice(0, 4)) {
      if (!item || typeof item.san !== 'string') continue;
      const resolved = tryResolveSanToken(engine, item.san.trim());
      const move = resolved && resolved.move ? resolved.move : engine.findLegalMove(item.san.trim());
      if (!move) continue;
      const uci = moveToUci(move);
      if (seenUci.has(uci)) continue;
      seenUci.add(uci);

      const san = engine.moveToSan(move, legalMoves);
      const arrowType = VALID_ARROW_TYPES.has(item.arrowType) ? item.arrowType : (moves.length === 0 ? 'best' : 'alt');
      moves.push({
        san,
        uci,
        from: move.from,
        to: move.to,
        evalText: typeof item.evalText === 'string' ? item.evalText.slice(0, 12) : '',
        label: typeof item.label === 'string' && item.label.trim() ? item.label.trim().slice(0, 24) : (moves.length === 0 ? 'Suggested' : 'Option'),
        arrowType,
        reason: typeof item.reason === 'string' && item.reason.trim()
          ? item.reason.trim()
          : describeConcreteMoveIdea(engine, move, { includeVerb: true })
      });
      if (arrows.length < 2) {
        arrows.push({ from: move.from, to: move.to, type: arrowType });
      }
    }
  }

  const highlights = [];
  const seenSq = new Set();
  if (Array.isArray(payload.highlightSquares)) {
    for (const hl of payload.highlightSquares.slice(0, 4)) {
      if (!hl || typeof hl.square !== 'string') continue;
      const clean = hl.square.trim().toLowerCase();
      if (!/^[a-h][1-8]$/.test(clean)) continue;
      const sq = algebraicToSquare(clean);
      if (sq < 0 || seenSq.has(sq)) continue;
      seenSq.add(sq);
      highlights.push({
        square: sq,
        kind: VALID_HIGHLIGHT_KINDS.has(hl.kind) ? hl.kind : 'focus'
      });
    }
  }

  const followUpSuggestions = Array.isArray(payload.followUpSuggestions)
    ? payload.followUpSuggestions.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim().slice(0, 48)).slice(0, 3)
    : [];

  return {
    intent: 'ai_coach',
    source: 'ai',
    tag,
    tone,
    headline,
    bullets,
    moves,
    arrows,
    highlights,
    followUpSuggestions
  };
}
