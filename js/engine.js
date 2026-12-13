// Pure ES Module — Complete FIDE Chess Rules Engine (zero DOM dependencies)

export const WHITE = 'w';
export const BLACK = 'b';

export const PAWN = 'p';
export const KNIGHT = 'n';
export const BISHOP = 'b';
export const ROOK = 'r';
export const QUEEN = 'q';
export const KING = 'k';

export const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const PIECE_VALUES = Object.freeze({
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000
});

// Castling right bitmasks
export const CASTLE_WK = 1;
export const CASTLE_WQ = 2;
export const CASTLE_BK = 4;
export const CASTLE_BQ = 8;

const FILES = 'abcdefgh';
const RANKS = '87654321';

// Pooled immutable piece objects to minimize GC allocations during search
export const PIECES = Object.freeze({
  wP: Object.freeze({ color: WHITE, type: PAWN, code: 'wP' }),
  wN: Object.freeze({ color: WHITE, type: KNIGHT, code: 'wN' }),
  wB: Object.freeze({ color: WHITE, type: BISHOP, code: 'wB' }),
  wR: Object.freeze({ color: WHITE, type: ROOK, code: 'wR' }),
  wQ: Object.freeze({ color: WHITE, type: QUEEN, code: 'wQ' }),
  wK: Object.freeze({ color: WHITE, type: KING, code: 'wK' }),
  bP: Object.freeze({ color: BLACK, type: PAWN, code: 'bP' }),
  bN: Object.freeze({ color: BLACK, type: KNIGHT, code: 'bN' }),
  bB: Object.freeze({ color: BLACK, type: BISHOP, code: 'bB' }),
  bR: Object.freeze({ color: BLACK, type: ROOK, code: 'bR' }),
  bQ: Object.freeze({ color: BLACK, type: QUEEN, code: 'bQ' }),
  bK: Object.freeze({ color: BLACK, type: KING, code: 'bK' })
});

const FEN_TO_PIECE = {
  P: PIECES.wP, N: PIECES.wN, B: PIECES.wB, R: PIECES.wR, Q: PIECES.wQ, K: PIECES.wK,
  p: PIECES.bP, n: PIECES.bN, b: PIECES.bB, r: PIECES.bR, q: PIECES.bQ, k: PIECES.bK
};

const PIECE_TO_FEN = {
  wP: 'P', wN: 'N', wB: 'B', wR: 'R', wQ: 'Q', wK: 'K',
  bP: 'p', bN: 'n', bB: 'b', bR: 'r', bQ: 'q', bK: 'k'
};

export function getPieceObject(color, type) {
  return PIECES[color + type.toUpperCase()] || null;
}

export function oppositeColor(color) {
  return color === WHITE ? BLACK : WHITE;
}

export function squareToCoords(sq) {
  return { row: sq >> 3, col: sq & 7 };
}

export function coordsToSquare(row, col) {
  return (row << 3) | col;
}

export function squareToAlgebraic(sq) {
  if (sq < 0 || sq > 63) return '-';
  return FILES[sq & 7] + RANKS[sq >> 3];
}

export function algebraicToSquare(alg) {
  if (!alg || alg.length !== 2) return -1;
  const col = FILES.indexOf(alg[0]);
  const row = RANKS.indexOf(alg[1]);
  if (col === -1 || row === -1) return -1;
  return (row << 3) | col;
}

export function moveToUci(move) {
  if (!move) return '';
  return squareToAlgebraic(move.from) + squareToAlgebraic(move.to) + (move.promotion || '');
}

const KNIGHT_OFFSETS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1]
];

const KING_OFFSETS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1]
];

const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const QUEEN_DIRS = [...BISHOP_DIRS, ...ROOK_DIRS];

// Castling mask table: bit cleared when a move originates from or lands on these squares
const CASTLE_SQUARE_MASK = new Uint8Array(64).fill(15);
CASTLE_SQUARE_MASK[0] = 15 & ~CASTLE_BQ;  // a8
CASTLE_SQUARE_MASK[4] = 15 & ~(CASTLE_BK | CASTLE_BQ); // e8
CASTLE_SQUARE_MASK[7] = 15 & ~CASTLE_BK;  // h8
CASTLE_SQUARE_MASK[56] = 15 & ~CASTLE_WQ; // a1
CASTLE_SQUARE_MASK[60] = 15 & ~(CASTLE_WK | CASTLE_WQ); // e1
CASTLE_SQUARE_MASK[63] = 15 & ~CASTLE_WK; // h1

export class ChessEngine {
  constructor(fen = STARTING_FEN) {
    this.board = new Array(64).fill(null);
    this.turn = WHITE;
    this.castling = 15;
    this.epSquare = -1;
    this.halfMoveClock = 0;
    this.fullMoveNumber = 1;
    this.kingSquares = { w: 60, b: 4 };
    this.initialFen = fen;
    this.history = [];
    this.redoStack = [];
    this.positionCounts = new Map();
    this.loadFen(fen);
  }

  reset() {
    this.loadFen(STARTING_FEN);
  }

  loadFen(fen) {
    const trimmed = (fen || '').trim();
    const parts = trimmed.split(/\s+/);
    if (parts.length < 4) {
      throw new Error(`Invalid FEN: "${fen}"`);
    }

    const [placement, activeColor, castlingStr, epStr, halfStr, fullStr] = parts;
    const ranks = placement.split('/');
    if (ranks.length !== 8) {
      throw new Error(`Invalid FEN rank count: "${placement}"`);
    }

    const newBoard = new Array(64).fill(null);
    const kings = { w: -1, b: -1 };

    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of ranks[r]) {
        if (ch >= '1' && ch <= '8') {
          c += Number(ch);
        } else {
          const piece = FEN_TO_PIECE[ch];
          if (!piece) throw new Error(`Invalid FEN piece: "${ch}"`);
          if (c > 7) throw new Error(`FEN rank overflow at rank ${8 - r}`);
          const sq = (r << 3) | c;
          newBoard[sq] = piece;
          if (piece.type === KING) {
            kings[piece.color] = sq;
          }
          c++;
        }
      }
      if (c !== 8) {
        throw new Error(`Invalid FEN rank width at rank ${8 - r}`);
      }
    }

    if (kings.w === -1 || kings.b === -1) {
      throw new Error('FEN must contain both white and black kings');
    }

    if (activeColor !== WHITE && activeColor !== BLACK) {
      throw new Error(`Invalid active color: "${activeColor}"`);
    }

    let castling = 0;
    if (castlingStr !== '-') {
      for (const ch of castlingStr) {
        if (ch === 'K') castling |= CASTLE_WK;
        else if (ch === 'Q') castling |= CASTLE_WQ;
        else if (ch === 'k') castling |= CASTLE_BK;
        else if (ch === 'q') castling |= CASTLE_BQ;
        else throw new Error(`Invalid castling flag: "${ch}"`);
      }
    }

    let epSquare = -1;
    if (epStr && epStr !== '-') {
      epSquare = algebraicToSquare(epStr);
      if (epSquare === -1) throw new Error(`Invalid en passant square: "${epStr}"`);
    }

    const halfMove = halfStr !== undefined ? parseInt(halfStr, 10) : 0;
    const fullMove = fullStr !== undefined ? parseInt(fullStr, 10) : 1;
    if (Number.isNaN(halfMove) || halfMove < 0 || Number.isNaN(fullMove) || fullMove < 1) {
      throw new Error('Invalid move clocks in FEN');
    }

    this.board = newBoard;
    this.turn = activeColor;
    this.castling = castling;
    this.epSquare = epSquare;
    this.halfMoveClock = halfMove;
    this.fullMoveNumber = fullMove;
    this.kingSquares = kings;
    this.history = [];
    this.redoStack = [];
    this.positionCounts = new Map();
    this.initialFen = this.toFen();
    this._incrementPositionCount(this.getPositionKey());
    return true;
  }

  toFen() {
    let placement = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const piece = this.board[(r << 3) | c];
        if (!piece) {
          empty++;
        } else {
          if (empty > 0) {
            placement += empty;
            empty = 0;
          }
          placement += PIECE_TO_FEN[piece.code];
        }
      }
      if (empty > 0) placement += empty;
      if (r < 7) placement += '/';
    }

    let castlingStr = '';
    if (this.castling & CASTLE_WK) castlingStr += 'K';
    if (this.castling & CASTLE_WQ) castlingStr += 'Q';
    if (this.castling & CASTLE_BK) castlingStr += 'k';
    if (this.castling & CASTLE_BQ) castlingStr += 'q';
    if (!castlingStr) castlingStr = '-';

    const epStr = this.epSquare === -1 ? '-' : squareToAlgebraic(this.epSquare);
    return `${placement} ${this.turn} ${castlingStr} ${epStr} ${this.halfMoveClock} ${this.fullMoveNumber}`;
  }

  // Position key for threefold repetition (FIDE: placement + turn + castling + capturable ep)
  getPositionKey() {
    let key = '';
    for (let i = 0; i < 64; i++) {
      const p = this.board[i];
      key += p ? PIECE_TO_FEN[p.code] : '.';
    }
    let epKey = '-';
    if (this.epSquare !== -1 && this._hasLegalEnPassantCapture()) {
      epKey = String(this.epSquare);
    }
    return `${key}|${this.turn}|${this.castling}|${epKey}`;
  }

  _hasLegalEnPassantCapture() {
    if (this.epSquare === -1) return false;
    const epR = this.epSquare >> 3;
    const epC = this.epSquare & 7;
    const mover = this.turn;
    const pawnRow = mover === WHITE ? epR + 1 : epR - 1;
    if (pawnRow < 0 || pawnRow > 7) return false;

    for (const dc of [-1, 1]) {
      const c = epC + dc;
      if (c < 0 || c > 7) continue;
      const from = (pawnRow << 3) | c;
      const p = this.board[from];
      if (p && p.color === mover && p.type === PAWN) {
        const move = { from, to: this.epSquare, piece: p, captured: getPieceObject(oppositeColor(mover), PAWN), isEnPassant: true };
        const undo = this.makeMoveInternal(move);
        const legal = !this.isInCheck(mover);
        this.unmakeMoveInternal(undo);
        if (legal) return true;
      }
    }
    return false;
  }

  _incrementPositionCount(key) {
    this.positionCounts.set(key, (this.positionCounts.get(key) || 0) + 1);
  }

  _decrementPositionCount(key) {
    const count = (this.positionCounts.get(key) || 0) - 1;
    if (count <= 0) this.positionCounts.delete(key);
    else this.positionCounts.set(key, count);
  }

  clone() {
    const copy = Object.create(ChessEngine.prototype);
    copy.board = this.board.slice();
    copy.turn = this.turn;
    copy.castling = this.castling;
    copy.epSquare = this.epSquare;
    copy.halfMoveClock = this.halfMoveClock;
    copy.fullMoveNumber = this.fullMoveNumber;
    copy.kingSquares = { w: this.kingSquares.w, b: this.kingSquares.b };
    copy.initialFen = this.initialFen;
    copy.history = this.history.slice();
    copy.redoStack = this.redoStack.slice();
    copy.positionCounts = new Map(this.positionCounts);
    return copy;
  }

  getPiece(sq) {
    if (typeof sq === 'string') sq = algebraicToSquare(sq);
    if (sq < 0 || sq > 63) return null;
    return this.board[sq];
  }

  // Fast attack detection: is `sq` attacked by any piece of `byColor`?
  isSquareAttacked(sq, byColor) {
    const r = sq >> 3;
    const c = sq & 7;

    // 1. Pawn attacks
    // A white pawn attacks diagonally upward (row - 1), so if checking white attacks on (r, c), look at (r + 1, c ± 1)
    const pawnSourceRow = byColor === WHITE ? r + 1 : r - 1;
    if (pawnSourceRow >= 0 && pawnSourceRow <= 7) {
      if (c > 0) {
        const p = this.board[(pawnSourceRow << 3) | (c - 1)];
        if (p && p.color === byColor && p.type === PAWN) return true;
      }
      if (c < 7) {
        const p = this.board[(pawnSourceRow << 3) | (c + 1)];
        if (p && p.color === byColor && p.type === PAWN) return true;
      }
    }

    // 2. Knight attacks
    for (let i = 0; i < 8; i++) {
      const nr = r + KNIGHT_OFFSETS[i][0];
      const nc = c + KNIGHT_OFFSETS[i][1];
      if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        const p = this.board[(nr << 3) | nc];
        if (p && p.color === byColor && p.type === KNIGHT) return true;
      }
    }

    // 3. King attacks
    for (let i = 0; i < 8; i++) {
      const kr = r + KING_OFFSETS[i][0];
      const kc = c + KING_OFFSETS[i][1];
      if (kr >= 0 && kr <= 7 && kc >= 0 && kc <= 7) {
        const p = this.board[(kr << 3) | kc];
        if (p && p.color === byColor && p.type === KING) return true;
      }
    }

    // 4. Diagonal sliders (Bishop / Queen)
    for (let d = 0; d < 4; d++) {
      const dr = BISHOP_DIRS[d][0];
      const dc = BISHOP_DIRS[d][1];
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        const p = this.board[(nr << 3) | nc];
        if (p) {
          if (p.color === byColor && (p.type === BISHOP || p.type === QUEEN)) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    // 5. Orthogonal sliders (Rook / Queen)
    for (let d = 0; d < 4; d++) {
      const dr = ROOK_DIRS[d][0];
      const dc = ROOK_DIRS[d][1];
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        const p = this.board[(nr << 3) | nc];
        if (p) {
          if (p.color === byColor && (p.type === ROOK || p.type === QUEEN)) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    return false;
  }

  // Returns all pieces of `byColor` attacking `sq` (used by Coach for hanging piece & tactic detection)
  getAttackers(sq, byColor) {
    const attackers = [];
    const r = sq >> 3;
    const c = sq & 7;

    const pawnSourceRow = byColor === WHITE ? r + 1 : r - 1;
    if (pawnSourceRow >= 0 && pawnSourceRow <= 7) {
      for (const dc of [-1, 1]) {
        const nc = c + dc;
        if (nc >= 0 && nc <= 7) {
          const s = (pawnSourceRow << 3) | nc;
          const p = this.board[s];
          if (p && p.color === byColor && p.type === PAWN) attackers.push({ square: s, piece: p });
        }
      }
    }

    for (const [dr, dc] of KNIGHT_OFFSETS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        const s = (nr << 3) | nc;
        const p = this.board[s];
        if (p && p.color === byColor && p.type === KNIGHT) attackers.push({ square: s, piece: p });
      }
    }

    for (const [dr, dc] of KING_OFFSETS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        const s = (nr << 3) | nc;
        const p = this.board[s];
        if (p && p.color === byColor && p.type === KING) attackers.push({ square: s, piece: p });
      }
    }

    for (const [dr, dc] of BISHOP_DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        const s = (nr << 3) | nc;
        const p = this.board[s];
        if (p) {
          if (p.color === byColor && (p.type === BISHOP || p.type === QUEEN)) {
            attackers.push({ square: s, piece: p });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    for (const [dr, dc] of ROOK_DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        const s = (nr << 3) | nc;
        const p = this.board[s];
        if (p) {
          if (p.color === byColor && (p.type === ROOK || p.type === QUEEN)) {
            attackers.push({ square: s, piece: p });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    return attackers;
  }

  isInCheck(color = this.turn) {
    const kingSq = this.kingSquares[color];
    if (kingSq === -1) return false;
    return this.isSquareAttacked(kingSq, oppositeColor(color));
  }

  generatePseudoLegalMoves(capturesOnly = false) {
    const moves = [];
    const us = this.turn;
    const them = oppositeColor(us);

    for (let sq = 0; sq < 64; sq++) {
      const piece = this.board[sq];
      if (!piece || piece.color !== us) continue;

      const r = sq >> 3;
      const c = sq & 7;

      if (piece.type === PAWN) {
        const dir = us === WHITE ? -1 : 1;
        const startRow = us === WHITE ? 6 : 1;
        const promoRow = us === WHITE ? 0 : 7;
        const nextR = r + dir;

        if (nextR >= 0 && nextR <= 7) {
          // Forward 1 (included in capturesOnly if promotion!)
          const fwdSq = (nextR << 3) | c;
          if (!this.board[fwdSq]) {
            if (nextR === promoRow) {
              for (const promo of [QUEEN, ROOK, BISHOP, KNIGHT]) {
                moves.push({ from: sq, to: fwdSq, piece, captured: null, promotion: promo });
              }
            } else if (!capturesOnly) {
              moves.push({ from: sq, to: fwdSq, piece, captured: null });
              // Forward 2 from starting rank
              if (r === startRow) {
                const dblSq = ((r + dir * 2) << 3) | c;
                if (!this.board[dblSq]) {
                  moves.push({ from: sq, to: dblSq, piece, captured: null, isDoublePawnPush: true });
                }
              }
            }
          }

          // Diagonal captures & en passant
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (nc < 0 || nc > 7) continue;
            const capSq = (nextR << 3) | nc;
            const target = this.board[capSq];
            if (target && target.color === them) {
              if (nextR === promoRow) {
                for (const promo of [QUEEN, ROOK, BISHOP, KNIGHT]) {
                  moves.push({ from: sq, to: capSq, piece, captured: target, promotion: promo });
                }
              } else {
                moves.push({ from: sq, to: capSq, piece, captured: target });
              }
            } else if (capSq === this.epSquare) {
              const capturedPawn = this.board[(r << 3) | nc];
              if (capturedPawn && capturedPawn.color === them && capturedPawn.type === PAWN) {
                moves.push({ from: sq, to: capSq, piece, captured: capturedPawn, isEnPassant: true });
              }
            }
          }
        }
      } else if (piece.type === KNIGHT) {
        for (let i = 0; i < 8; i++) {
          const nr = r + KNIGHT_OFFSETS[i][0];
          const nc = c + KNIGHT_OFFSETS[i][1];
          if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
          const to = (nr << 3) | nc;
          const target = this.board[to];
          if (!target) {
            if (!capturesOnly) moves.push({ from: sq, to, piece, captured: null });
          } else if (target.color === them) {
            moves.push({ from: sq, to, piece, captured: target });
          }
        }
      } else if (piece.type === BISHOP || piece.type === ROOK || piece.type === QUEEN) {
        const dirs = piece.type === BISHOP ? BISHOP_DIRS : piece.type === ROOK ? ROOK_DIRS : QUEEN_DIRS;
        for (let d = 0; d < dirs.length; d++) {
          const dr = dirs[d][0];
          const dc = dirs[d][1];
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
            const to = (nr << 3) | nc;
            const target = this.board[to];
            if (!target) {
              if (!capturesOnly) moves.push({ from: sq, to, piece, captured: null });
            } else {
              if (target.color === them) {
                moves.push({ from: sq, to, piece, captured: target });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (piece.type === KING) {
        for (let i = 0; i < 8; i++) {
          const nr = r + KING_OFFSETS[i][0];
          const nc = c + KING_OFFSETS[i][1];
          if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
          const to = (nr << 3) | nc;
          const target = this.board[to];
          if (!target) {
            if (!capturesOnly) moves.push({ from: sq, to, piece, captured: null });
          } else if (target.color === them) {
            moves.push({ from: sq, to, piece, captured: target });
          }
        }

        // Castling (not generated in capturesOnly)
        if (!capturesOnly) {
          if (us === WHITE && sq === 60) {
            // Kingside: e1(60) -> g1(62), rook h1(63) -> f1(61)
            if (
              (this.castling & CASTLE_WK) &&
              !this.board[61] && !this.board[62] &&
              this.board[63] === PIECES.wR &&
              !this.isSquareAttacked(60, BLACK) &&
              !this.isSquareAttacked(61, BLACK) &&
              !this.isSquareAttacked(62, BLACK)
            ) {
              moves.push({ from: 60, to: 62, piece, captured: null, isCastle: 'K' });
            }
            // Queenside: e1(60) -> c1(58), rook a1(56) -> d1(59), b1(57) empty
            if (
              (this.castling & CASTLE_WQ) &&
              !this.board[59] && !this.board[58] && !this.board[57] &&
              this.board[56] === PIECES.wR &&
              !this.isSquareAttacked(60, BLACK) &&
              !this.isSquareAttacked(59, BLACK) &&
              !this.isSquareAttacked(58, BLACK)
            ) {
              moves.push({ from: 60, to: 58, piece, captured: null, isCastle: 'Q' });
            }
          } else if (us === BLACK && sq === 4) {
            // Kingside: e8(4) -> g8(6), rook h8(7) -> f8(5)
            if (
              (this.castling & CASTLE_BK) &&
              !this.board[5] && !this.board[6] &&
              this.board[7] === PIECES.bR &&
              !this.isSquareAttacked(4, WHITE) &&
              !this.isSquareAttacked(5, WHITE) &&
              !this.isSquareAttacked(6, WHITE)
            ) {
              moves.push({ from: 4, to: 6, piece, captured: null, isCastle: 'K' });
            }
            // Queenside: e8(4) -> c8(2), rook a8(0) -> d8(3), b8(1) empty
            if (
              (this.castling & CASTLE_BQ) &&
              !this.board[3] && !this.board[2] && !this.board[1] &&
              this.board[0] === PIECES.bR &&
              !this.isSquareAttacked(4, WHITE) &&
              !this.isSquareAttacked(3, WHITE) &&
              !this.isSquareAttacked(2, WHITE)
            ) {
              moves.push({ from: 4, to: 2, piece, captured: null, isCastle: 'Q' });
            }
          }
        }
      }
    }

    return moves;
  }

  generateLegalMoves(capturesOnly = false) {
    const pseudo = this.generatePseudoLegalMoves(capturesOnly);
    const legal = [];
    const us = this.turn;

    for (let i = 0; i < pseudo.length; i++) {
      const move = pseudo[i];
      const undo = this.makeMoveInternal(move);
      if (!this.isInCheck(us)) {
        legal.push(move);
      }
      this.unmakeMoveInternal(undo);
    }

    return legal;
  }

  getLegalMovesForSquare(sq) {
    if (typeof sq === 'string') sq = algebraicToSquare(sq);
    return this.generateLegalMoves().filter(m => m.from === sq);
  }

  // Fast internal make/unmake used by legality checks & AI search (no history/SAN overhead)
  makeMoveInternal(move) {
    const prevCastling = this.castling;
    const prevEpSquare = this.epSquare;
    const prevHalfMoveClock = this.halfMoveClock;
    const prevFullMoveNumber = this.fullMoveNumber;
    const prevKingW = this.kingSquares.w;
    const prevKingB = this.kingSquares.b;

    const { from, to, piece, promotion, isEnPassant, isCastle, isDoublePawnPush } = move;
    let capturedPiece = this.board[to];
    let epCaptureSq = -1;

    this.board[from] = null;

    if (isEnPassant) {
      const capRow = from >> 3;
      const capCol = to & 7;
      epCaptureSq = (capRow << 3) | capCol;
      capturedPiece = this.board[epCaptureSq];
      this.board[epCaptureSq] = null;
    }

    const placedPiece = promotion ? getPieceObject(piece.color, promotion) : piece;
    this.board[to] = placedPiece;

    if (piece.type === KING) {
      this.kingSquares[piece.color] = to;
      if (isCastle === 'K') {
        if (piece.color === WHITE) {
          this.board[63] = null;
          this.board[61] = PIECES.wR;
        } else {
          this.board[7] = null;
          this.board[5] = PIECES.bR;
        }
      } else if (isCastle === 'Q') {
        if (piece.color === WHITE) {
          this.board[56] = null;
          this.board[59] = PIECES.wR;
        } else {
          this.board[0] = null;
          this.board[3] = PIECES.bR;
        }
      }
    }

    // Update castling rights (handles both moving & capturing rooks/kings)
    this.castling &= CASTLE_SQUARE_MASK[from] & CASTLE_SQUARE_MASK[to];

    // Update en passant square
    if (isDoublePawnPush) {
      this.epSquare = (from + to) >> 1;
    } else {
      this.epSquare = -1;
    }

    // Half-move clock resets on pawn move or capture
    if (piece.type === PAWN || capturedPiece) {
      this.halfMoveClock = 0;
    } else {
      this.halfMoveClock++;
    }

    if (this.turn === BLACK) {
      this.fullMoveNumber++;
    }

    this.turn = oppositeColor(this.turn);

    return {
      move,
      capturedPiece,
      epCaptureSq,
      prevCastling,
      prevEpSquare,
      prevHalfMoveClock,
      prevFullMoveNumber,
      prevKingW,
      prevKingB
    };
  }

  unmakeMoveInternal(undo) {
    const {
      move,
      capturedPiece,
      epCaptureSq,
      prevCastling,
      prevEpSquare,
      prevHalfMoveClock,
      prevFullMoveNumber,
      prevKingW,
      prevKingB
    } = undo;

    this.turn = oppositeColor(this.turn);
    this.castling = prevCastling;
    this.epSquare = prevEpSquare;
    this.halfMoveClock = prevHalfMoveClock;
    this.fullMoveNumber = prevFullMoveNumber;
    this.kingSquares.w = prevKingW;
    this.kingSquares.b = prevKingB;

    const { from, to, piece, isEnPassant, isCastle } = move;
    this.board[from] = piece;

    if (isEnPassant) {
      this.board[to] = null;
      this.board[epCaptureSq] = capturedPiece;
    } else {
      this.board[to] = capturedPiece;
    }

    if (isCastle === 'K') {
      if (piece.color === WHITE) {
        this.board[61] = null;
        this.board[63] = PIECES.wR;
      } else {
        this.board[5] = null;
        this.board[7] = PIECES.bR;
      }
    } else if (isCastle === 'Q') {
      if (piece.color === WHITE) {
        this.board[59] = null;
        this.board[56] = PIECES.wR;
      } else {
        this.board[3] = null;
        this.board[0] = PIECES.bR;
      }
    }
  }

  // Compute SAN string for a legal move BEFORE applying it to `this`
  moveToSan(move, allLegalMoves = null) {
    const legalMoves = allLegalMoves || this.generateLegalMoves();
    let san = '';

    if (move.isCastle === 'K') {
      san = 'O-O';
    } else if (move.isCastle === 'Q') {
      san = 'O-O-O';
    } else {
      const isCapture = Boolean(move.captured || move.isEnPassant);
      if (move.piece.type === PAWN) {
        if (isCapture) {
          san += FILES[move.from & 7] + 'x';
        }
        san += squareToAlgebraic(move.to);
        if (move.promotion) {
          san += '=' + move.promotion.toUpperCase();
        }
      } else {
        san += move.piece.type.toUpperCase();
        // Check for disambiguation among other legal moves of the same piece type to the same square
        const ambiguous = legalMoves.filter(
          m => m.from !== move.from && m.to === move.to && m.piece.type === move.piece.type
        );
        if (ambiguous.length > 0) {
          const fromFile = move.from & 7;
          const fromRank = move.from >> 3;
          const sameFile = ambiguous.some(m => (m.from & 7) === fromFile);
          const sameRank = ambiguous.some(m => (m.from >> 3) === fromRank);
          if (!sameFile) {
            san += FILES[fromFile];
          } else if (!sameRank) {
            san += RANKS[fromRank];
          } else {
            san += squareToAlgebraic(move.from);
          }
        }
        if (isCapture) san += 'x';
        san += squareToAlgebraic(move.to);
      }
    }

    // Check / Checkmate suffix
    const undo = this.makeMoveInternal(move);
    if (this.isInCheck(this.turn)) {
      const oppLegal = this.generateLegalMoves();
      san += oppLegal.length === 0 ? '#' : '+';
    }
    this.unmakeMoveInternal(undo);

    return san;
  }

  // Find a matching legal move from a move object, UCI string ('e2e4', 'e7e8q'), or SAN string ('Nf3', 'O-O')
  findLegalMove(input) {
    const legal = this.generateLegalMoves();
    if (!input) return null;

    if (typeof input === 'string') {
      const trimmed = input.trim();
      // Check UCI match first (e.g. e2e4, e7e8q)
      const lower = trimmed.toLowerCase();
      if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(lower)) {
        const from = algebraicToSquare(lower.slice(0, 2));
        const to = algebraicToSquare(lower.slice(2, 4));
        const promo = lower[4] || undefined;
        return legal.find(m => m.from === from && m.to === to && (m.promotion || undefined) === promo) || null;
      }
      // Check SAN match (normalize check/mate symbols & castling zeroes)
      const norm = trimmed.replace(/[+#?!]+$/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O');
      for (const m of legal) {
        const san = this.moveToSan(m, legal).replace(/[+#]+$/g, '');
        if (san === norm) return m;
      }
      return null;
    }

    const from = typeof input.from === 'string' ? algebraicToSquare(input.from) : input.from;
    const to = typeof input.to === 'string' ? algebraicToSquare(input.to) : input.to;
    const promo = input.promotion ? input.promotion.toLowerCase() : undefined;

    return legal.find(
      m => m.from === from && m.to === to && (m.promotion || undefined) === promo
    ) || null;
  }

  // Play a validated legal move, updating history, SAN, repetition map, and clearing redoStack
  makeMove(moveInput, { clearRedo = true } = {}) {
    const legalMoves = this.generateLegalMoves();
    let matched = null;

    if (typeof moveInput === 'string') {
      matched = this.findLegalMove(moveInput);
    } else if (moveInput && typeof moveInput === 'object') {
      const from = typeof moveInput.from === 'string' ? algebraicToSquare(moveInput.from) : moveInput.from;
      const to = typeof moveInput.to === 'string' ? algebraicToSquare(moveInput.to) : moveInput.to;
      const promo = moveInput.promotion ? moveInput.promotion.toLowerCase() : undefined;
      matched = legalMoves.find(
        m => m.from === from && m.to === to && (m.promotion || undefined) === promo
      ) || null;
    }

    if (!matched) return null;

    const fenBefore = this.toFen();
    const san = this.moveToSan(matched, legalMoves);
    const uci = moveToUci(matched);
    const undo = this.makeMoveInternal(matched);
    const posKey = this.getPositionKey();
    this._incrementPositionCount(posKey);

    const record = {
      move: matched,
      san,
      uci,
      color: matched.piece.color,
      undo,
      fenBefore,
      fenAfter: this.toFen(),
      positionKey: posKey
    };

    this.history.push(record);
    if (clearRedo) {
      this.redoStack = [];
    }

    return record;
  }

  undo() {
    if (this.history.length === 0) return null;
    const record = this.history.pop();
    this._decrementPositionCount(record.positionKey);
    this.unmakeMoveInternal(record.undo);
    this.redoStack.push(record.uci);
    return record;
  }

  redo() {
    if (this.redoStack.length === 0) return null;
    const uci = this.redoStack.pop();
    const record = this.makeMove(uci, { clearRedo: false });
    return record;
  }

  isCheckmate() {
    return this.isInCheck(this.turn) && this.generateLegalMoves().length === 0;
  }

  isStalemate() {
    return !this.isInCheck(this.turn) && this.generateLegalMoves().length === 0;
  }

  isFiftyMoveDraw() {
    return this.halfMoveClock >= 100;
  }

  isThreefoldRepetition() {
    return (this.positionCounts.get(this.getPositionKey()) || 0) >= 3;
  }

  isInsufficientMaterial() {
    const minors = [];
    for (let sq = 0; sq < 64; sq++) {
      const p = this.board[sq];
      if (!p || p.type === KING) continue;
      if (p.type === PAWN || p.type === ROOK || p.type === QUEEN) return false;
      minors.push({ sq, piece: p });
    }

    if (minors.length <= 1) return true; // K vs K, K+B vs K, K+N vs K

    // If all remaining minor pieces are bishops on the same square color -> insufficient material
    if (minors.every(m => m.piece.type === BISHOP)) {
      const firstColor = ((minors[0].sq >> 3) + (minors[0].sq & 7)) & 1;
      if (minors.every(m => (((m.sq >> 3) + (m.sq & 7)) & 1) === firstColor)) {
        return true;
      }
    }

    return false;
  }

  getGameStatus() {
    const inCheck = this.isInCheck(this.turn);
    const legalMoves = this.generateLegalMoves();

    if (legalMoves.length === 0) {
      if (inCheck) {
        const winner = oppositeColor(this.turn);
        return {
          over: true,
          result: winner === WHITE ? '1-0' : '0-1',
          reason: 'checkmate',
          winner,
          inCheck: true
        };
      }
      return {
        over: true,
        result: '1/2-1/2',
        reason: 'stalemate',
        winner: null,
        inCheck: false
      };
    }

    if (this.isFiftyMoveDraw()) {
      return { over: true, result: '1/2-1/2', reason: 'fifty-move', winner: null, inCheck };
    }
    if (this.isThreefoldRepetition()) {
      return { over: true, result: '1/2-1/2', reason: 'threefold', winner: null, inCheck };
    }
    if (this.isInsufficientMaterial()) {
      return { over: true, result: '1/2-1/2', reason: 'insufficient-material', winner: null, inCheck };
    }

    return { over: false, result: '*', reason: null, winner: null, inCheck };
  }

  getUciHistory() {
    return this.history.map(h => h.uci);
  }

  getSanHistory() {
    return this.history.map(h => h.san);
  }

  getMaterialSummary() {
    const startCounts = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const counts = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0 }
    };
    let whiteMat = 0;
    let blackMat = 0;

    for (let sq = 0; sq < 64; sq++) {
      const p = this.board[sq];
      if (!p || p.type === KING) continue;
      counts[p.color][p.type]++;
      if (p.color === WHITE) whiteMat += PIECE_VALUES[p.type];
      else blackMat += PIECE_VALUES[p.type];
    }

    // Captured by White = missing Black pieces; Captured by Black = missing White pieces
    const order = [QUEEN, ROOK, BISHOP, KNIGHT, PAWN];
    const capturedByWhite = [];
    const capturedByBlack = [];

    for (const type of order) {
      const missingB = Math.max(0, startCounts[type] - counts.b[type]);
      for (let i = 0; i < missingB; i++) capturedByWhite.push('b' + type.toUpperCase());

      const missingW = Math.max(0, startCounts[type] - counts.w[type]);
      for (let i = 0; i < missingW; i++) capturedByBlack.push('w' + type.toUpperCase());
    }

    return {
      whiteMaterial: whiteMat,
      blackMaterial: blackMat,
      diff: Math.round((whiteMat - blackMat) / 100),
      diffCp: whiteMat - blackMat,
      capturedByWhite,
      capturedByBlack
    };
  }

  toPgn(headers = {}) {
    const status = this.getGameStatus();
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    const tags = {
      Event: headers.Event || 'Chess Studio Game',
      Site: headers.Site || 'https://sridharvanka.me/chess',
      Date: headers.Date || today,
      Round: headers.Round || '-',
      White: headers.White || 'White',
      Black: headers.Black || 'Black',
      Result: status.result
    };

    if (this.initialFen !== STARTING_FEN) {
      tags.SetUp = '1';
      tags.FEN = this.initialFen;
    }

    const headerLines = Object.entries(tags).map(([k, v]) => `[${k} "${v}"]`);
    const tokens = [];

    // Determine initial move number & turn from initialFen
    const fenParts = this.initialFen.split(/\s+/);
    let moveNum = parseInt(fenParts[5] || '1', 10);
    let side = fenParts[1] || WHITE;

    for (let i = 0; i < this.history.length; i++) {
      const rec = this.history[i];
      if (side === WHITE) {
        tokens.push(`${moveNum}. ${rec.san}`);
      } else {
        if (i === 0) tokens.push(`${moveNum}... ${rec.san}`);
        else tokens.push(rec.san);
        moveNum++;
      }
      side = oppositeColor(side);
    }

    tokens.push(status.result);
    return headerLines.join('\n') + '\n\n' + tokens.join(' ');
  }
}
