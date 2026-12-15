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
