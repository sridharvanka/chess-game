import {
  ChessEngine,
  WHITE,
  BLACK,
  QUEEN,
  ROOK,
  BISHOP,
  KNIGHT,
  STARTING_FEN,
  oppositeColor,
  squareToCoords,
  squareToAlgebraic,
  moveToUci
} from './engine.js';

import {
  DIFFICULTIES,
  MATE_THRESHOLD,
  evaluatePosition,
  searchBestMove,
  identifyOpening,
  formatEval
} from './ai.js';

import {
  CLASSIFICATIONS,
  CoachSession,
  analyzePlayerMove,
  getHint,
  askCoach,
  buildCoachBoardContext,
  hydrateRemoteCoachAnswer
} from './coach.js';

import { getPieceSvg, getPieceLabel } from './pieces.js';

// ============================================================================
// Subtle Web Audio Synthesizer (Zero External Audio Files)
// ============================================================================
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'triangle', gainVal = 0.08, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.65), now + duration);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playMove() {
    this._tone(210, 0.065, 'triangle', 0.085);
  }

  playCapture() {
    this._tone(160, 0.08, 'sawtooth', 0.06);
    this._tone(290, 0.055, 'triangle', 0.065, 0.018);
  }

  playCheck() {
    this._tone(520, 0.11, 'sine', 0.075);
    this._tone(680, 0.12, 'sine', 0.06, 0.05);
  }

  playGameOver() {
    this._tone(392, 0.16, 'triangle', 0.07, 0);
    this._tone(494, 0.16, 'triangle', 0.07, 0.1);
    this._tone(587, 0.28, 'triangle', 0.08, 0.2);
  }
}

// ============================================================================
// Application State & Controller
// ============================================================================

const engine = new ChessEngine();
const coachSession = new CoachSession();
const sound = new SoundFX();

const state = {
  mode: 'w', // 'w' (human White vs AI), 'b' (human Black vs AI), '2p' (local 2-player)
  difficulty: 'casual',
  flipped: false,
  autoCoach: true,
  selectedSquare: -1,
  legalTargets: [],
  pendingPromotion: null, // { from, to, color }
  aiThinking: false,
  lastBotMove: null, // { from, to, san, ply }
  animateBotSq: -1,
  gameGeneration: 0,
  evalScoreWhite: 0,
  currentHint: null, // cached hint object for current FEN
  hintFen: '',
  hintTier: 0, // 0 = hidden, 1 = concept, 2 = piece, 3 = full arrow
  bestArrow: null, // { from, to, type: 'best' }
  previewArrow: null, // { from, to, type: 'alt' } when hovering/selecting an alternative option
  pinnedPreviewUci: null,
  coachArrows: [], // arrows drawn by Ask Coach Q&A answers
  coachHighlights: [], // { square, kind: 'focus' | 'danger' | 'good' }
  askHistory: [], // { question, answer, contextLabel }
  askThreadCollapsed: false,
  aiCoachUnavailable: false,
  showBestArrow: true,
  lastCoachAnalysis: null,
  drag: {
    active: false,
    started: false,
    from: -1,
    pieceCode: '',
    startX: 0,
    startY: 0,
    pointerId: null,
    overSquare: -1
  }
};

// DOM References
const el = {
  board: document.getElementById('chessboard'),
  arrowLayer: document.getElementById('arrow-layer'),
  dragGhost: document.getElementById('drag-ghost'),
  evalBar: document.getElementById('eval-bar'),
  evalFillWhite: document.getElementById('eval-fill-white'),
  evalScoreTop: document.getElementById('eval-score-top'),
  evalScoreBottom: document.getElementById('eval-score-bottom'),
  topStrip: document.getElementById('top-player-strip'),
  bottomStrip: document.getElementById('bottom-player-strip'),
  topAvatar: document.getElementById('top-avatar'),
  bottomAvatar: document.getElementById('bottom-avatar'),
  topName: document.getElementById('top-player-name'),
  bottomName: document.getElementById('bottom-player-name'),
  topBadge: document.getElementById('top-player-badge'),
  bottomBadge: document.getElementById('bottom-player-badge'),
  topStrengthSelect: document.getElementById('top-strength-select'),
  bottomStrengthSelect: document.getElementById('bottom-strength-select'),
  topThinking: document.getElementById('top-thinking'),
  bottomThinking: document.getElementById('bottom-thinking'),
  topLastMove: document.getElementById('top-last-move'),
  bottomLastMove: document.getElementById('bottom-last-move'),
  topCaptured: document.getElementById('top-captured'),
  bottomCaptured: document.getElementById('bottom-captured'),
  topTurnPill: document.getElementById('top-turn-pill'),
  bottomTurnPill: document.getElementById('bottom-turn-pill'),
  openingEco: document.getElementById('opening-eco'),
  openingName: document.getElementById('opening-name'),
  autoCoachToggle: document.getElementById('auto-coach-toggle'),
  coachBadge: document.getElementById('coach-badge'),
  coachMoveMeta: document.getElementById('coach-move-meta'),
  coachMessage: document.getElementById('coach-message'),
  coachAlternatives: document.getElementById('coach-alternatives'),
  coachAlternativesTitle: document.getElementById('coach-alternatives-title'),
  coachAlternativesList: document.getElementById('coach-alternatives-list'),
  coachFollowup: document.getElementById('coach-followup'),
  coachSubactions: document.getElementById('coach-subactions'),
  btnRetryMove: document.getElementById('btn-retry-move'),
  btnToggleBestArrow: document.getElementById('btn-toggle-best-arrow'),
  hintCard: document.getElementById('hint-card'),
  hintTitle: document.getElementById('hint-title'),
  hintDots: document.getElementById('hint-dots'),
  hintText: document.getElementById('hint-text'),
  hintTierPill: document.getElementById('hint-tier-pill'),
  btnNextHint: document.getElementById('btn-next-hint'),
  btnClearHint: document.getElementById('btn-clear-hint'),
  coachChatThread: document.getElementById('coach-chat-thread'),
  coachAskPill: document.getElementById('coach-ask-pill'),
  coachAskForm: document.getElementById('coach-ask-form'),
  coachAskInput: document.getElementById('coach-ask-input'),
  btnAskSubmit: document.getElementById('btn-ask-submit'),
  btnAskClear: document.getElementById('btn-ask-clear'),
  btnAskToggle: document.getElementById('btn-ask-toggle'),
  statAccuracy: document.getElementById('stat-accuracy'),
  statBest: document.getElementById('stat-best'),
  statGood: document.getElementById('stat-good'),
  statInaccuracy: document.getElementById('stat-inaccuracy'),
  statMistake: document.getElementById('stat-mistake'),
  statBlunder: document.getElementById('stat-blunder'),
  moveList: document.getElementById('move-list'),
  btnNewGame: document.getElementById('btn-new-game'),
  btnHint: document.getElementById('btn-hint'),
  btnUndo: document.getElementById('btn-undo'),
  btnRedo: document.getElementById('btn-redo'),
  btnFlip: document.getElementById('btn-flip'),
  btnCopyPgn: document.getElementById('btn-copy-pgn'),
  btnCopyFen: document.getElementById('btn-copy-fen'),
  btnToggleFen: document.getElementById('btn-toggle-fen'),
  fenLoader: document.getElementById('fen-loader'),
  fenInput: document.getElementById('fen-input'),
  btnLoadFen: document.getElementById('btn-load-fen'),
  difficultyRow: document.getElementById('difficulty-row'),
  strengthEloPill: document.getElementById('strength-elo-pill'),
  strengthDesc: document.getElementById('strength-desc'),
  promoModal: document.getElementById('promotion-modal'),
  promoOptions: document.getElementById('promotion-options'),
  gameoverModal: document.getElementById('gameover-modal'),
  gameoverIcon: document.getElementById('gameover-icon'),
  gameoverTitle: document.getElementById('gameover-title'),
  gameoverSubtitle: document.getElementById('gameover-subtitle'),
  gameoverStats: document.getElementById('gameover-stats'),
  gameoverNewBtn: document.getElementById('gameover-new-btn'),
  gameoverDismissBtn: document.getElementById('gameover-dismiss-btn'),
  soundToggle: document.getElementById('sound-toggle'),
  soundIcon: document.getElementById('sound-icon'),
  toast: document.getElementById('toast')
};

let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.classList.add('hidden');
  }, 2400);
}

function isHumanTurn() {
  if (state.mode === '2p') return true;
  return engine.turn === state.mode;
}

function isAiTurn() {
  return state.mode !== '2p' && engine.turn !== state.mode;
}

function clearHint() {
  state.currentHint = null;
  state.hintFen = '';
  state.hintTier = 0;
  el.hintCard.classList.add('hidden');
  el.hintTierPill.classList.add('hidden');
}

function clearSelection() {
  state.selectedSquare = -1;
  state.legalTargets = [];
}

function clearCoachOverlays() {
  state.coachArrows = [];
  state.coachHighlights = [];
}

// ============================================================================
// Rendering
// ============================================================================

function renderAll() {
  renderBoard();
  renderArrows();
  renderPlayerStrips();
  renderEvalBar();
  renderOpening();
  renderMoveList();
  renderCoachStats();
  updateButtons();
}

function renderBoard() {
  const status = engine.getGameStatus();
  const checkedKingSq = status.inCheck ? engine.kingSquares[engine.turn] : -1;
  const lastRecord = engine.history.length > 0 ? engine.history[engine.history.length - 1] : null;
  const legalToMap = new Map();
  for (const m of state.legalTargets) {
    legalToMap.set(m.to, m);
  }
  const hintSourceSq = state.hintTier >= 2 && state.currentHint ? state.currentHint.fromSquare : -1;
  const coachHlMap = new Map();
  for (const hl of state.coachHighlights) {
    if (hl && hl.square >= 0 && hl.square <= 63) {
      coachHlMap.set(hl.square, hl.kind || 'focus');
    }
  }

  const frag = document.createDocumentFragment();
  const files = 'abcdefgh';
  const ranks = '87654321';

  for (let dr = 0; dr < 8; dr++) {
    for (let dc = 0; dc < 8; dc++) {
      const r = state.flipped ? 7 - dr : dr;
      const c = state.flipped ? 7 - dc : dc;
      const sq = (r << 3) | c;
      const isLight = ((r + c) & 1) === 0;

      const sqEl = document.createElement('div');
      sqEl.className = `square ${isLight ? 'light' : 'dark'}`;
      sqEl.dataset.sq = String(sq);
      sqEl.setAttribute('role', 'gridcell');
      sqEl.setAttribute('aria-label', squareToAlgebraic(sq));

      if (lastRecord) {
        if (lastRecord.move.from === sq) sqEl.classList.add('last-from');
        if (lastRecord.move.to === sq) sqEl.classList.add('last-to');
      }
      if (state.selectedSquare === sq) sqEl.classList.add('selected');
      if (checkedKingSq === sq) sqEl.classList.add('in-check');
      if (hintSourceSq === sq) sqEl.classList.add('hint-source');
      const coachHlKind = coachHlMap.get(sq);
      if (coachHlKind) sqEl.classList.add(`coach-hl-${coachHlKind}`);
      if (state.drag.active && state.drag.overSquare === sq) sqEl.classList.add('drag-over');

      // Edge coordinates on left file and bottom rank
      if (dc === 0) {
        const rankSpan = document.createElement('span');
        rankSpan.className = 'coord-rank';
        rankSpan.textContent = ranks[r];
        sqEl.appendChild(rankSpan);
      }
      if (dr === 7) {
        const fileSpan = document.createElement('span');
        fileSpan.className = 'coord-file';
        fileSpan.textContent = files[c];
        sqEl.appendChild(fileSpan);
      }

      const piece = engine.board[sq];
      if (piece) {
        const pieceWrap = document.createElement('div');
        pieceWrap.className = 'piece-wrap';
        if (state.drag.active && state.drag.from === sq) {
          pieceWrap.classList.add('dragging-origin');
        }
        if (state.animateBotSq === sq) {
          pieceWrap.classList.add('bot-just-moved');
        }
        pieceWrap.setAttribute('aria-label', getPieceLabel(piece));
        pieceWrap.innerHTML = getPieceSvg(piece);
        sqEl.appendChild(pieceWrap);
      }

      const legalMove = legalToMap.get(sq);
      if (legalMove) {
        const indicator = document.createElement('span');
        indicator.className = (piece || legalMove.isEnPassant) ? 'legal-capture-ring' : 'legal-dot';
        sqEl.appendChild(indicator);
      }

      frag.appendChild(sqEl);
    }
  }

  el.board.innerHTML = '';
  el.board.appendChild(frag);
}

function squareCenterSvg(sq) {
  const { row, col } = squareToCoords(sq);
  const dr = state.flipped ? 7 - row : row;
  const dc = state.flipped ? 7 - col : col;
  return { x: dc * 100 + 50, y: dr * 100 + 50 };
}

function renderArrows() {
  el.arrowLayer.innerHTML = '';
  const arrows = [];
  const seenKeys = new Set();
  const pushArrow = (arr) => {
    if (!arr || arr.from === undefined || arr.to === undefined) return;
    const key = `${arr.from}-${arr.to}-${arr.type}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    arrows.push(arr);
  };

  if (state.bestArrow && state.showBestArrow) {
    pushArrow(state.bestArrow);
  }
  if (!state.previewArrow && state.coachArrows.length > 0) {
    for (const ca of state.coachArrows) pushArrow(ca);
  }
  if (state.previewArrow) {
    pushArrow(state.previewArrow);
  }
  if (state.hintTier >= 3 && state.currentHint && state.currentHint.arrow) {
    pushArrow(state.currentHint.arrow);
  }

  for (const arr of arrows) {
    const start = squareCenterSvg(arr.from);
    const end = squareCenterSvg(arr.to);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) continue;

    // Trim ends slightly so arrow sits neatly centered inside squares
    const ux = dx / len;
    const uy = dy / len;
    const x1 = start.x + ux * 16;
    const y1 = start.y + uy * 16;
    const x2 = end.x - ux * 24;
    const y2 = end.y - uy * 24;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1.toFixed(1));
    line.setAttribute('y1', y1.toFixed(1));
    line.setAttribute('x2', x2.toFixed(1));
    line.setAttribute('y2', y2.toFixed(1));
    line.setAttribute('stroke-width', '14');
    const cls = arr.type === 'best'
      ? 'board-arrow-best'
      : arr.type === 'alt'
        ? 'board-arrow-alt'
        : arr.type === 'threat'
          ? 'board-arrow-threat'
          : 'board-arrow-hint';
    const marker = arr.type === 'best'
      ? 'url(#arrow-head-best)'
      : arr.type === 'alt'
        ? 'url(#arrow-head-alt)'
        : arr.type === 'threat'
          ? 'url(#arrow-head-threat)'
          : 'url(#arrow-head-hint)';
    line.setAttribute('class', `board-arrow-line ${cls}`);
    line.setAttribute('marker-end', marker);
    el.arrowLayer.appendChild(line);
  }
}

function renderCaptured(container, pieces, materialAdvantage) {
  container.innerHTML = '';
  for (const code of pieces) {
    const span = document.createElement('span');
    span.className = 'captured-piece';
    span.innerHTML = getPieceSvg(code);
    container.appendChild(span);
  }
  if (materialAdvantage > 0) {
    const diffEl = document.createElement('span');
    diffEl.className = 'material-diff';
    diffEl.textContent = `+${materialAdvantage}`;
    container.appendChild(diffEl);
  }
}

function renderDifficultyControls() {
  const diffPreset = DIFFICULTIES[state.difficulty] || DIFFICULTIES.casual;
  el.topStrengthSelect.value = diffPreset.id;
  el.bottomStrengthSelect.value = diffPreset.id;
  el.strengthEloPill.textContent = `${diffPreset.label} · ${diffPreset.elo}`;
  el.strengthDesc.textContent = diffPreset.description;
  document.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.diff === diffPreset.id);
  });
}

function renderPlayerStrips() {
  const bottomColor = state.flipped ? BLACK : WHITE;
  const topColor = oppositeColor(bottomColor);
  const diffPreset = DIFFICULTIES[state.difficulty] || DIFFICULTIES.casual;
  const mat = engine.getMaterialSummary();
  const status = engine.getGameStatus();
  const showLastBotMove = Boolean(
    state.mode !== '2p' &&
    !state.aiThinking &&
    state.lastBotMove &&
    state.lastBotMove.ply === engine.history.length
  );

  const describeSide = (color) => {
    const isHuman = state.mode === '2p' || state.mode === color;
    const isBot = state.mode !== '2p' && !isHuman;
    return {
      isBot,
      avatar: color === WHITE ? '♔' : '♚',
      name: state.mode === '2p' ? (color === WHITE ? 'White Player' : 'Black Player') : (isHuman ? 'You' : 'Chess Studio AI'),
      badge: state.mode === '2p' ? (color === WHITE ? 'White' : 'Black') : (isHuman ? (color === WHITE ? 'White' : 'Black') : `${diffPreset.label} ${diffPreset.elo}`),
      captured: color === WHITE ? mat.capturedByWhite : mat.capturedByBlack,
      adv: color === WHITE ? Math.max(0, mat.diff) : Math.max(0, -mat.diff),
      thinking: isBot && state.aiThinking,
      botMoveSan: isBot && showLastBotMove ? state.lastBotMove.san : '',
      active: !status.over && engine.turn === color
    };
  };

  const top = describeSide(topColor);
  const bot = describeSide(bottomColor);

  el.topAvatar.textContent = top.avatar;
  el.topName.textContent = top.name;
  el.topBadge.textContent = top.badge;
  el.topBadge.classList.toggle('hidden', top.isBot);
  el.topStrengthSelect.classList.toggle('hidden', !top.isBot);
  el.topThinking.classList.toggle('hidden', !top.thinking);
  el.topLastMove.textContent = top.botMoveSan ? `Played ${top.botMoveSan}` : '';
  el.topLastMove.classList.toggle('hidden', !top.botMoveSan);
  el.topStrip.classList.toggle('active-turn', top.active);
  el.topTurnPill.textContent = top.active ? (top.thinking ? '' : 'To move') : '';
  renderCaptured(el.topCaptured, top.captured, top.adv);

  el.bottomAvatar.textContent = bot.avatar;
  el.bottomName.textContent = bot.name;
  el.bottomBadge.textContent = bot.badge;
  el.bottomBadge.classList.toggle('hidden', bot.isBot);
  el.bottomStrengthSelect.classList.toggle('hidden', !bot.isBot);
  el.bottomThinking.classList.toggle('hidden', !bot.thinking);
  el.bottomLastMove.textContent = bot.botMoveSan ? `Played ${bot.botMoveSan}` : '';
  el.bottomLastMove.classList.toggle('hidden', !bot.botMoveSan);
  el.bottomStrip.classList.toggle('active-turn', bot.active);
  el.bottomTurnPill.textContent = bot.active ? (state.mode === '2p' ? 'To move' : (isHumanTurn() ? 'Your turn' : '')) : '';
  renderCaptured(el.bottomCaptured, bot.captured, bot.adv);

  renderDifficultyControls();
}

function renderEvalBar() {
  const scoreW = state.evalScoreWhite;
  let whitePct = 50;

  if (Math.abs(scoreW) >= MATE_THRESHOLD) {
    whitePct = scoreW > 0 ? 100 : 0;
  } else {
    const clamped = Math.max(-1200, Math.min(1200, scoreW));
    const winProb = 50 + 50 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1);
    whitePct = Math.max(4, Math.min(96, winProb));
  }

  el.evalBar.classList.toggle('flipped', state.flipped);
  el.evalFillWhite.style.height = `${whitePct.toFixed(1)}%`;

  const text = formatEval(scoreW);
  const whiteLeading = scoreW >= 0;

  if (!state.flipped) {
    el.evalScoreBottom.textContent = whiteLeading ? text : '';
    el.evalScoreTop.textContent = !whiteLeading ? text : '';
  } else {
    el.evalScoreTop.textContent = whiteLeading ? text : '';
    el.evalScoreBottom.textContent = !whiteLeading ? text : '';
  }
}

function renderOpening() {
  if (engine.initialFen !== STARTING_FEN) {
    el.openingEco.textContent = 'FEN';
    el.openingName.textContent = 'Custom Position';
    return;
  }
  const op = identifyOpening(engine.getUciHistory());
  el.openingEco.textContent = op.eco || '—';
  el.openingName.textContent = op.name;
}

function renderMoveList() {
  if (engine.history.length === 0) {
    el.moveList.innerHTML = '<div class="move-list-empty">No moves yet. Make your first move to begin.</div>';
    return;
  }

  const frag = document.createDocumentFragment();
  const totalPlies = engine.history.length;

  for (let i = 0; i < totalPlies; i += 2) {
    const row = document.createElement('div');
    row.className = 'move-row';

    const num = document.createElement('span');
    num.className = 'move-num';
    num.textContent = `${(i >> 1) + 1}.`;
    row.appendChild(num);

    for (let offset = 0; offset < 2; offset++) {
      const idx = i + offset;
      const cell = document.createElement('span');
      cell.className = 'move-cell';
      if (idx < totalPlies) {
        const rec = engine.history[idx];
        const ply = idx + 1;
        if (idx === totalPlies - 1) cell.classList.add('latest');

        const analysis = coachSession.getAnalysis(ply);
        if (analysis) {
          const dot = document.createElement('span');
          dot.className = `move-qdot ${analysis.classification}`;
          dot.title = `${analysis.meta.label}${analysis.cpLoss > 0 ? ` (-${(analysis.cpLoss / 100).toFixed(1)})` : ''}`;
          cell.appendChild(dot);
        }

        const sanText = document.createElement('span');
        sanText.textContent = rec.san;
        cell.appendChild(sanText);
      }
      row.appendChild(cell);
    }

    frag.appendChild(row);
  }

  el.moveList.innerHTML = '';
  el.moveList.appendChild(frag);
  el.moveList.scrollTop = el.moveList.scrollHeight;
}

function renderCoachStats() {
  const filterColor = state.mode === '2p' ? null : state.mode;
  const stats = coachSession.getStats(filterColor);

  el.statAccuracy.textContent = stats.accuracy !== null ? `${stats.accuracy}%` : '—';
  el.statBest.textContent = String(stats.counts.best + stats.counts.brilliant);
  el.statGood.textContent = String(stats.counts.good + stats.counts.book);
  el.statInaccuracy.textContent = String(stats.counts.inaccuracy);
  el.statMistake.textContent = String(stats.counts.mistake);
  el.statBlunder.textContent = String(stats.counts.blunder);
}

function renderCoachFeedback(analysis) {
  state.previewArrow = null;
  state.pinnedPreviewUci = null;

  if (!analysis) {
    el.coachBadge.className = 'class-badge tone-neutral';
    el.coachBadge.textContent = 'Ready';
    el.coachMoveMeta.textContent = engine.history.length === 0 ? 'Make your opening move' : 'Coach standby';
    el.coachMessage.textContent =
      'Play a move on the board and I’ll analyze accuracy, explain why it works or slips, and show other candidate moves to consider.';
    el.coachAlternatives.classList.add('hidden');
    el.coachAlternativesList.innerHTML = '';
    el.coachFollowup.classList.add('hidden');
    el.coachFollowup.textContent = '';
    el.coachSubactions.classList.add('hidden');
    return;
  }

  const { meta, playedSan, cpLoss, evalText, explanation, bestArrow, bestSan, alternatives, alternativesHeading, followUp } = analysis;
  el.coachBadge.className = `class-badge tone-${meta.tone}`;
  el.coachBadge.textContent = `${meta.symbol} ${meta.label}`;

  const cpText = cpLoss > 15 ? ` · -${(cpLoss / 100).toFixed(1)}` : (evalText ? ` · ${evalText}` : '');
  el.coachMoveMeta.textContent = `${playedSan}${cpText}`;
  el.coachMessage.textContent = explanation;

  // Render candidate alternatives with concrete "why" explanations & interactive arrow preview
  el.coachAlternativesList.innerHTML = '';
  if (alternatives && alternatives.length > 0) {
    el.coachAlternativesTitle.textContent = alternativesHeading || 'Other strong options';
    el.coachAlternatives.classList.remove('hidden');

    for (const alt of alternatives) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'coach-alt-item';
      btn.title = `Preview ${alt.san} on the board`;

      const top = document.createElement('div');
      top.className = 'coach-alt-top';

      const left = document.createElement('div');
      left.className = 'coach-alt-left';

      const sanEl = document.createElement('span');
      sanEl.className = 'coach-alt-san';
      sanEl.textContent = alt.san;

      const evalEl = document.createElement('span');
      evalEl.className = 'coach-alt-eval';
      evalEl.textContent = alt.evalText;

      left.append(sanEl, evalEl);

      const deltaEl = document.createElement('span');
      deltaEl.className = `coach-alt-delta rel-${alt.relation}`;
      deltaEl.textContent = alt.deltaLabel;

      top.append(left, deltaEl);

      const reasonEl = document.createElement('span');
      reasonEl.className = 'coach-alt-reason';
      reasonEl.textContent = alt.reason;

      btn.append(top, reasonEl);

      const showPreview = () => {
        state.previewArrow = { from: alt.from, to: alt.to, type: 'alt' };
        renderArrows();
      };
      const restorePreview = () => {
        if (state.pinnedPreviewUci) {
          const pinned = alternatives.find(a => a.uci === state.pinnedPreviewUci);
          state.previewArrow = pinned ? { from: pinned.from, to: pinned.to, type: 'alt' } : null;
        } else {
          state.previewArrow = null;
        }
        renderArrows();
      };

      btn.addEventListener('mouseenter', showPreview);
      btn.addEventListener('mouseleave', restorePreview);
      btn.addEventListener('click', () => {
        if (state.pinnedPreviewUci === alt.uci) {
          state.pinnedPreviewUci = null;
          state.previewArrow = null;
        } else {
          state.pinnedPreviewUci = alt.uci;
          state.previewArrow = { from: alt.from, to: alt.to, type: 'alt' };
        }
        el.coachAlternativesList.querySelectorAll('.coach-alt-item').forEach(node => {
          node.classList.toggle('is-previewing', node === btn && state.pinnedPreviewUci === alt.uci);
        });
        renderArrows();
      });

      el.coachAlternativesList.appendChild(btn);
    }
  } else {
    el.coachAlternatives.classList.add('hidden');
  }

  // Render actionable follow-up / watch-for callout
  if (followUp && followUp.text) {
    el.coachFollowup.textContent = followUp.text;
    el.coachFollowup.className = `coach-followup${followUp.kind === 'warning' ? ' is-warning' : ''}`;
  } else {
    el.coachFollowup.className = 'coach-followup hidden';
    el.coachFollowup.textContent = '';
  }

  if (bestArrow) {
    el.coachSubactions.classList.remove('hidden');
    el.btnToggleBestArrow.textContent = state.showBestArrow
      ? `Hide ${bestSan} arrow`
      : `Show ${bestSan} arrow`;
  } else {
    el.coachSubactions.classList.add('hidden');
  }
}

function updateButtons() {
  const status = engine.getGameStatus();
  el.btnUndo.disabled = engine.history.length === 0;
  el.btnRedo.disabled = engine.redoStack.length === 0 || state.aiThinking;
  el.btnHint.disabled = status.over || state.aiThinking || !isHumanTurn();
  el.difficultyRow.classList.toggle('hidden', state.mode === '2p');
}

// ============================================================================
// Game Flow: Human Move, Coaching, AI Reply, Game Over
// ============================================================================

function attemptHumanMove(from, to) {
  if (state.aiThinking || !isHumanTurn() || engine.getGameStatus().over) return false;

  const matching = engine.generateLegalMoves().filter(m => m.from === from && m.to === to);
  if (matching.length === 0) return false;

  // Check if pawn promotion choice is required
  if (matching.length > 1 && matching.some(m => m.promotion)) {
    openPromotionModal(from, to, engine.turn);
    return true;
  }

  executeHumanMove(matching[0]);
  return true;
}

function executeHumanMove(move) {
  const engineBefore = engine.clone();
  const record = engine.makeMove(move);
  if (!record) return;

  clearSelection();
  clearHint();
  clearCoachOverlays();
  state.bestArrow = null;
  state.previewArrow = null;
  state.pinnedPreviewUci = null;
  state.showBestArrow = true;
  state.lastBotMove = null;
  state.animateBotSq = -1;

  // Play tactile sound
  const status = engine.getGameStatus();
  if (status.over) sound.playGameOver();
  else if (status.inCheck) sound.playCheck();
  else if (record.move.captured) sound.playCapture();
  else sound.playMove();

  // Instant static eval update before deep coach/AI eval arrives
  state.evalScoreWhite = evaluatePosition(engine);
  renderAll();

  const gen = state.gameGeneration;
  const ply = engine.history.length;

  // Run Coach analysis if enabled (short setTimeout lets board paint instantaneously first)
  if (state.autoCoach) {
    setTimeout(() => {
      if (gen !== state.gameGeneration) return;
      const analysis = analyzePlayerMove(engineBefore, record.move, { depth: 3, timeLimitMs: 220 });
      if (analysis) {
        coachSession.recordAnalysis(ply, analysis);
        state.lastCoachAnalysis = analysis;
        state.evalScoreWhite = analysis.scoreWhite;
        if (analysis.bestArrow) {
          state.bestArrow = analysis.bestArrow;
        }
        renderCoachFeedback(analysis);
        renderEvalBar();
        renderCoachStats();
        renderMoveList();
        renderArrows();
      }

      if (status.over) {
        showGameOverModal(status);
      } else if (isAiTurn()) {
        triggerAiMove(gen);
      }
    }, 24);
  } else {
    if (status.over) {
      showGameOverModal(status);
    } else if (isAiTurn()) {
      triggerAiMove(gen);
    }
  }
}

function triggerAiMove(gen) {
  if (gen !== state.gameGeneration || engine.getGameStatus().over || !isAiTurn()) return;

  const preset = DIFFICULTIES[state.difficulty] || DIFFICULTIES.casual;
  const [minDelay, maxDelay] = preset.thinkDelayMs || [800, 1150];
  const targetDelayMs = minDelay + Math.floor(Math.random() * Math.max(1, maxDelay - minDelay + 1));
  const startedAt = Date.now();

  state.aiThinking = true;
  renderPlayerStrips();
  updateButtons();

  // Yield briefly so the player's move and the "Thinking…" indicator paint cleanly first
  setTimeout(() => {
    if (gen !== state.gameGeneration) return;

    const result = searchBestMove(engine, { difficulty: state.difficulty });
    const elapsed = Date.now() - startedAt;
    const remainingDelay = Math.max(0, targetDelayMs - elapsed);

    const commitBotMove = () => {
      if (gen !== state.gameGeneration) return;

      state.aiThinking = false;

      if (!result || !result.move) {
        renderAll();
        return;
      }

      const record = engine.makeMove(result.move);
      if (!record) {
        renderAll();
        return;
      }

      clearCoachOverlays();
      state.evalScoreWhite = result.scoreWhite;
      state.lastBotMove = {
        from: record.move.from,
        to: record.move.to,
        san: record.san,
        ply: engine.history.length
      };
      state.animateBotSq = record.move.to;

      const status = engine.getGameStatus();

      if (status.over) sound.playGameOver();
      else if (status.inCheck) sound.playCheck();
      else if (record.move.captured) sound.playCapture();
      else sound.playMove();

      renderAll();

      setTimeout(() => {
        if (gen !== state.gameGeneration) return;
        if (state.animateBotSq === record.move.to) {
          state.animateBotSq = -1;
        }
      }, 500);

      if (status.over) {
        showGameOverModal(status);
      }
    };

    if (remainingDelay > 0) {
      setTimeout(commitBotMove, remainingDelay);
    } else {
      commitBotMove();
    }
  }, 45);
}

// ============================================================================
// Promotion & Game Over Modals
// ============================================================================

function openPromotionModal(from, to, color) {
  state.pendingPromotion = { from, to, color };
  el.promoOptions.innerHTML = '';

  for (const type of [QUEEN, ROOK, BISHOP, KNIGHT]) {
    const code = color + type.toUpperCase();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'promo-choice';
    btn.title = getPieceLabel(code);
    btn.innerHTML = getPieceSvg(code);
    btn.addEventListener('click', () => {
      const pending = state.pendingPromotion;
      closePromotionModal();
      if (pending) {
        const move = engine.findLegalMove({ from: pending.from, to: pending.to, promotion: type });
        if (move) executeHumanMove(move);
      }
    });
    el.promoOptions.appendChild(btn);
  }

  el.promoModal.classList.remove('hidden');
}

function closePromotionModal() {
  state.pendingPromotion = null;
  el.promoModal.classList.add('hidden');
}

function showGameOverModal(status) {
  let icon = '½';
  let title = 'Draw';
  let subtitle = 'Game ended in a draw';

  if (status.reason === 'checkmate') {
    icon = status.winner === WHITE ? '♔' : '♚';
    title = 'Checkmate';
    subtitle = status.winner === WHITE ? 'White wins the game' : 'Black wins the game';
  } else if (status.reason === 'stalemate') {
    title = 'Stalemate';
    subtitle = 'No legal moves available — draw';
  } else if (status.reason === 'threefold') {
    title = 'Draw by Repetition';
    subtitle = 'Position repeated three times';
  } else if (status.reason === 'fifty-move') {
    title = '50-Move Draw';
    subtitle = '50 moves without capture or pawn push';
  } else if (status.reason === 'insufficient-material') {
    title = 'Insufficient Material';
    subtitle = 'Neither side can force checkmate';
  }

  const filterColor = state.mode === '2p' ? null : state.mode;
  const stats = coachSession.getStats(filterColor);

  el.gameoverIcon.textContent = icon;
  el.gameoverTitle.textContent = title;
  el.gameoverSubtitle.textContent = subtitle;
  el.gameoverStats.innerHTML = `
    <span>Moves: <strong>${engine.history.length}</strong></span>
    <span>Accuracy: <strong>${stats.accuracy !== null ? stats.accuracy + '%' : '—'}</strong></span>
  `;

  el.gameoverModal.classList.remove('hidden');
}

// ============================================================================
// Tiered Coach Hint UI
// ============================================================================

function requestHint() {
  if (state.aiThinking || !isHumanTurn() || engine.getGameStatus().over) return;

  const currentFen = engine.toFen();
  if (state.hintFen !== currentFen || !state.currentHint) {
    state.currentHint = getHint(engine, { depth: 3, timeLimitMs: 280 });
    state.hintFen = currentFen;
    state.hintTier = 1;
  } else {
    state.hintTier = Math.min(3, state.hintTier + 1);
  }

  if (!state.currentHint) return;
  renderHintDrawer();
  renderBoard();
  renderArrows();
}

function renderHintDrawer() {
  const hint = state.currentHint;
  if (!hint || state.hintTier === 0) {
    el.hintCard.classList.add('hidden');
    el.hintTierPill.classList.add('hidden');
    return;
  }

  el.hintCard.classList.remove('hidden');
  el.hintTierPill.classList.remove('hidden');
  el.hintTierPill.textContent = `${state.hintTier}/3`;

  const dots = el.hintDots.querySelectorAll('.hdot');
  dots.forEach((dot, i) => dot.classList.toggle('active', i < state.hintTier));

  if (state.hintTier === 1) {
    el.hintTitle.textContent = 'Coach Hint · Strategy';
    el.hintText.textContent = hint.concept;
    el.btnNextHint.textContent = 'Reveal piece →';
    el.btnNextHint.classList.remove('hidden');
  } else if (state.hintTier === 2) {
    el.hintTitle.textContent = 'Coach Hint · Piece';
    el.hintText.textContent = `${hint.pieceHint} ${hint.concept}`;
    el.btnNextHint.textContent = 'Show best move →';
    el.btnNextHint.classList.remove('hidden');
  } else {
    el.hintTitle.textContent = `Coach Hint · Best Move (${hint.bestSan})`;
    el.hintText.textContent = hint.explanation;
    el.btnNextHint.classList.add('hidden');
  }
}

// ============================================================================
// Pointer Drag-and-Drop + Click-to-Move Input Handling
// ============================================================================

function getSquareFromPoint(clientX, clientY) {
  const target = document.elementFromPoint(clientX, clientY);
  const sqEl = target?.closest?.('.square');
  if (!sqEl) return -1;
  return parseInt(sqEl.dataset.sq, 10);
}

el.board.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  if (state.aiThinking || !isHumanTurn() || engine.getGameStatus().over) return;

  const sqEl = e.target.closest('.square');
  if (!sqEl) return;
  const sq = parseInt(sqEl.dataset.sq, 10);
  const piece = engine.board[sq];

  // If clicking a legal target for the currently selected square, execute immediately
  if (state.selectedSquare !== -1 && state.legalTargets.some(m => m.to === sq)) {
    attemptHumanMove(state.selectedSquare, sq);
    return;
  }

  // Start potential drag if square contains active player's piece
  if (piece && piece.color === engine.turn) {
    const wasAlreadySelected = state.selectedSquare === sq;
    state.selectedSquare = sq;
    state.legalTargets = engine.getLegalMovesForSquare(sq);
    state.bestArrow = null; // clear old best-move review arrow once player starts next move

    state.drag = {
      active: false,
      started: true,
      from: sq,
      pieceCode: piece.code,
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      overSquare: sq,
      wasAlreadySelected
    };

    try {
      el.board.setPointerCapture(e.pointerId);
    } catch (_) {}

    renderBoard();
    renderArrows();
  } else {
    clearSelection();
    renderBoard();
  }
});

window.addEventListener('pointermove', (e) => {
  if (!state.drag.started || e.pointerId !== state.drag.pointerId) return;

  const dx = e.clientX - state.drag.startX;
  const dy = e.clientY - state.drag.startY;

  if (!state.drag.active && Math.hypot(dx, dy) > 5) {
    state.drag.active = true;
    el.dragGhost.innerHTML = getPieceSvg(state.drag.pieceCode);
    el.dragGhost.classList.remove('hidden');
    renderBoard();
  }

  if (state.drag.active) {
    el.dragGhost.style.left = `${e.clientX}px`;
    el.dragGhost.style.top = `${e.clientY}px`;

    const overSq = getSquareFromPoint(e.clientX, e.clientY);
    if (overSq !== state.drag.overSquare) {
      state.drag.overSquare = overSq;
      renderBoard();
    }
  }
});

function finishPointerDrag(e) {
  if (!state.drag.started || e.pointerId !== state.drag.pointerId) return;

  const { active, from, wasAlreadySelected } = state.drag;
  state.drag.started = false;
  state.drag.active = false;
  state.drag.overSquare = -1;
  el.dragGhost.classList.add('hidden');

  if (active) {
    const dropSq = getSquareFromPoint(e.clientX, e.clientY);
    if (dropSq !== -1 && dropSq !== from) {
      const moved = attemptHumanMove(from, dropSq);
      if (!moved) {
        renderBoard();
      }
      return;
    }
    renderBoard();
  } else if (wasAlreadySelected) {
    // Clicking the already-selected piece a second time without dragging deselects it
    clearSelection();
    renderBoard();
  }
}

window.addEventListener('pointerup', finishPointerDrag);
window.addEventListener('pointercancel', finishPointerDrag);

// ============================================================================
// Ask the Coach Q&A Controller (Mid-Game Advice & Board Explanations)
// ============================================================================

function getAskContextLabel() {
  const status = engine.getGameStatus();
  if (status.over) return 'Game Over';
  if (engine.history.length === 0) return 'Start';
  const moveNum = Math.ceil(engine.history.length / 2);
  const turnLabel = engine.turn === WHITE ? 'White' : 'Black';
  return `Move ${moveNum} · ${turnLabel}`;
}

async function fetchRemoteCoachAnswer(question, boardContext, priorHistory) {
  if (state.aiCoachUnavailable || typeof fetch !== 'function') {
    return null;
  }

  const compactHistory = priorHistory
    .filter(item => item && item.answer)
    .slice(-6)
    .map(item => ({
      question: item.question,
      headline: item.answer.headline || '',
      bullets: Array.isArray(item.answer.bullets) ? item.answer.bullets.slice(0, 3) : []
    }));

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;

  try {
    const resp = await fetch('/chess/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        boardContext,
        history: compactHistory
      }),
      signal: controller ? controller.signal : undefined
    });

    const data = await resp.json().catch(() => null);
    if (resp.status === 503 && data && (data.reason === 'ai_not_configured' || data.reason === 'static_dev_server')) {
      state.aiCoachUnavailable = true;
      return null;
    }
    if (!resp.ok || !data || !data.ok || !data.answer) {
      return null;
    }
    return data.answer;
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

function handleAskCoach(questionText) {
  const trimmed = (questionText || '').trim();
  if (!trimmed) return;

  state.askThreadCollapsed = false;
  el.coachAskInput.value = '';

  const gen = state.gameGeneration;
  const perspectiveColor = state.mode === '2p' ? engine.turn : state.mode;
  const contextLabel = getAskContextLabel();
  const engineSnapshot = engine.clone();
  const fenAtAsk = engineSnapshot.toFen();
  const lastAnalysisSnapshot = state.lastCoachAnalysis;
  const priorHistory = state.askHistory.filter(item => item && item.answer).slice(-8);

  const entry = {
    question: trimmed,
    contextLabel,
    answer: null
  };
  state.askHistory.push(entry);
  if (state.askHistory.length > 20) {
    state.askHistory.shift();
  }

  renderCoachChatThread();

  setTimeout(async () => {
    if (gen !== state.gameGeneration) return;

    let answer = null;
    if (!state.aiCoachUnavailable) {
      const boardContext = buildCoachBoardContext(engineSnapshot, trimmed, {
        perspectiveColor,
        lastCoachAnalysis: lastAnalysisSnapshot,
        askHistory: priorHistory
      });
      const remotePayload = await fetchRemoteCoachAnswer(trimmed, boardContext, priorHistory);
      if (gen !== state.gameGeneration) return;
      if (remotePayload) {
        answer = hydrateRemoteCoachAnswer(engineSnapshot, remotePayload);
      }
    }

    if (answer) {
      if (el.coachAskPill) el.coachAskPill.textContent = 'AI Coach';
    } else {
      answer = askCoach(engineSnapshot, trimmed, {
        perspectiveColor,
        lastCoachAnalysis: lastAnalysisSnapshot,
        askHistory: priorHistory
      });
      if (el.coachAskPill) el.coachAskPill.textContent = 'Local Engine';
    }

    entry.answer = answer;

    // Only draw arrows/highlights if the board is still on the same position
    if (engine.toFen() === fenAtAsk) {
      state.previewArrow = null;
      state.pinnedPreviewUci = null;
      state.coachArrows = Array.isArray(answer.arrows) ? answer.arrows.slice() : [];
      state.coachHighlights = Array.isArray(answer.highlights) ? answer.highlights.slice() : [];
    }

    renderCoachChatThread();
    renderBoard();
    renderArrows();
  }, 16);
}

function clearAskCoachHistory() {
  state.askHistory = [];
  state.askThreadCollapsed = false;
  clearCoachOverlays();
  state.previewArrow = null;
  state.pinnedPreviewUci = null;
  renderCoachChatThread();
  renderBoard();
  renderArrows();
}

function renderCoachChatThread() {
  const hasHistory = state.askHistory.length > 0;
  el.btnAskClear.classList.toggle('hidden', !hasHistory);
  el.btnAskToggle.classList.toggle('hidden', !hasHistory);
  el.btnAskToggle.textContent = state.askThreadCollapsed ? `Show (${state.askHistory.length})` : 'Hide';
  el.btnAskToggle.setAttribute('aria-expanded', String(!state.askThreadCollapsed));

  if (!hasHistory || state.askThreadCollapsed) {
    el.coachChatThread.classList.add('hidden');
    if (!hasHistory) el.coachChatThread.innerHTML = '';
    return;
  }

  el.coachChatThread.classList.remove('hidden');
  const frag = document.createDocumentFragment();

  for (const item of state.askHistory) {
    const userBubble = document.createElement('div');
    userBubble.className = 'coach-msg-user';
    userBubble.textContent = item.question;
    frag.appendChild(userBubble);

    const botCard = document.createElement('div');
    botCard.className = 'coach-msg-bot';

    if (!item.answer) {
      const loading = document.createElement('p');
      loading.className = 'coach-msg-headline';
      loading.textContent = 'Analyzing position…';
      botCard.appendChild(loading);
      frag.appendChild(botCard);
      continue;
    }

    const ans = item.answer;

    const top = document.createElement('div');
    top.className = 'coach-msg-top';

    const tag = document.createElement('span');
    tag.className = `coach-msg-tag tone-${ans.tone || 'neutral'}`;
    tag.textContent = ans.tag || 'Coach';

    const ctx = document.createElement('span');
    ctx.className = 'coach-msg-ctx';
    ctx.textContent = item.contextLabel;

    top.append(tag, ctx);
    botCard.appendChild(top);

    const headline = document.createElement('p');
    headline.className = 'coach-msg-headline';
    headline.textContent = ans.headline;
    botCard.appendChild(headline);

    if (ans.bullets && ans.bullets.length > 0) {
      const ul = document.createElement('ul');
      ul.className = 'coach-chat-bullets';
      for (const b of ans.bullets) {
        const li = document.createElement('li');
        li.textContent = b;
        ul.appendChild(li);
      }
      botCard.appendChild(ul);
    }

    if (ans.moves && ans.moves.length > 0) {
      const movesRow = document.createElement('div');
      movesRow.className = 'coach-chat-moves';

      for (const mv of ans.moves) {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `coach-move-pill${mv.arrowType === 'threat' ? ' pill-threat' : ''}`;
        pill.title = mv.reason ? `${mv.label || mv.san}: ${mv.reason}` : `Preview ${mv.san} on board`;

        const sanSpan = document.createElement('span');
        sanSpan.textContent = mv.san;
        pill.appendChild(sanSpan);

        if (mv.evalText) {
          const evSpan = document.createElement('span');
          evSpan.className = 'coach-move-pill-eval';
          evSpan.textContent = mv.evalText;
          pill.appendChild(evSpan);
        }

        const arrowType = mv.arrowType || 'alt';
        const showMovePreview = () => {
          state.previewArrow = { from: mv.from, to: mv.to, type: arrowType };
          renderArrows();
        };
        const restoreMovePreview = () => {
          if (state.pinnedPreviewUci) {
            const pinned = (ans.moves || []).find(m => m.uci === state.pinnedPreviewUci);
            state.previewArrow = pinned ? { from: pinned.from, to: pinned.to, type: pinned.arrowType || 'alt' } : null;
          } else {
            state.previewArrow = null;
          }
          renderArrows();
        };

        pill.addEventListener('mouseenter', showMovePreview);
        pill.addEventListener('mouseleave', restoreMovePreview);
        pill.addEventListener('click', () => {
          if (state.pinnedPreviewUci === mv.uci) {
            state.pinnedPreviewUci = null;
            state.previewArrow = null;
          } else {
            state.pinnedPreviewUci = mv.uci;
            state.previewArrow = { from: mv.from, to: mv.to, type: arrowType };
          }
          el.coachChatThread.querySelectorAll('.coach-move-pill').forEach((n) => {
            n.classList.toggle('is-previewing', n === pill && state.pinnedPreviewUci === mv.uci);
          });
          renderArrows();
        });

        movesRow.appendChild(pill);
      }

      botCard.appendChild(movesRow);
    }

    if (ans.followUpSuggestions && ans.followUpSuggestions.length > 0 && item === state.askHistory[state.askHistory.length - 1]) {
      const followRow = document.createElement('div');
      followRow.className = 'coach-chat-followups';
      for (const prompt of ans.followUpSuggestions) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'coach-followup-chip';
        chip.textContent = prompt;
        chip.addEventListener('click', () => handleAskCoach(prompt));
        followRow.appendChild(chip);
      }
      botCard.appendChild(followRow);
    }

    frag.appendChild(botCard);
  }

  el.coachChatThread.innerHTML = '';
  el.coachChatThread.appendChild(frag);
  el.coachChatThread.scrollTop = el.coachChatThread.scrollHeight;
}

// ============================================================================
// Control Actions: New Game, Undo, Redo, Flip, Mode, Difficulty, Theme, Export
// ============================================================================

function startNewGame({ customFen = null } = {}) {
  state.gameGeneration++;
  state.aiThinking = false;
  state.lastBotMove = null;
  state.animateBotSq = -1;
  clearSelection();
  clearHint();
  clearCoachOverlays();
  state.askHistory = [];
  state.askThreadCollapsed = false;
  closePromotionModal();
  el.gameoverModal.classList.add('hidden');

  if (customFen) {
    engine.loadFen(customFen);
  } else {
    engine.reset();
  }

  coachSession.reset();
  state.bestArrow = null;
  state.previewArrow = null;
  state.pinnedPreviewUci = null;
  state.showBestArrow = true;
  state.lastCoachAnalysis = null;
  state.evalScoreWhite = evaluatePosition(engine);

  if (state.mode === 'b') state.flipped = true;
  else if (state.mode === 'w') state.flipped = false;

  renderCoachFeedback(null);
  renderCoachChatThread();
  renderAll();

  if (isAiTurn() && !engine.getGameStatus().over) {
    triggerAiMove(state.gameGeneration);
  }
}

function undoMove() {
  if (engine.history.length === 0) return;
  const wasThinking = state.aiThinking;
  state.gameGeneration++;
  state.aiThinking = false;
  state.lastBotMove = null;
  state.animateBotSq = -1;
  el.gameoverModal.classList.add('hidden');
  clearSelection();
  clearHint();
  clearCoachOverlays();
  state.bestArrow = null;
  state.previewArrow = null;
  state.pinnedPreviewUci = null;

  // Against AI, undo back to the human player's turn (1 ply if bot was still thinking, else 2 plies)
  if (state.mode !== '2p') {
    engine.undo();
    if (!wasThinking && engine.history.length > 0 && engine.turn !== state.mode) {
      engine.undo();
    }
  } else {
    engine.undo();
  }

  coachSession.truncateToPly(engine.history.length);
  const lastAnalysis = coachSession.getAnalysis(engine.history.length);
  state.lastCoachAnalysis = lastAnalysis;
  state.evalScoreWhite = lastAnalysis ? lastAnalysis.scoreWhite : evaluatePosition(engine);
  renderCoachFeedback(lastAnalysis);
  renderAll();

  // If playing Black and undid all moves back to move 0, let AI open again
  if (isAiTurn() && engine.history.length === 0) {
    triggerAiMove(state.gameGeneration);
  }
}

function redoMove() {
  if (state.aiThinking || engine.redoStack.length === 0) return;
  clearSelection();
  clearHint();
  clearCoachOverlays();
  state.bestArrow = null;
  state.previewArrow = null;
  state.pinnedPreviewUci = null;

  engine.redo();
  if (state.mode !== '2p' && engine.redoStack.length > 0 && engine.turn !== state.mode) {
    engine.redo();
  }

  state.evalScoreWhite = evaluatePosition(engine);
  renderAll();
}

async function copyToClipboard(text, label) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`${label} copied to clipboard`);
  } catch (_) {
    showToast(`Could not copy ${label}`);
  }
}

// ============================================================================
// Wire Up Event Listeners
// ============================================================================

el.btnNewGame.addEventListener('click', () => startNewGame());
el.gameoverNewBtn.addEventListener('click', () => startNewGame());
el.gameoverDismissBtn.addEventListener('click', () => el.gameoverModal.classList.add('hidden'));
el.promoModal.addEventListener('click', (e) => {
  if (e.target === el.promoModal) closePromotionModal();
});

el.btnUndo.addEventListener('click', undoMove);
el.btnRedo.addEventListener('click', redoMove);
el.btnRetryMove.addEventListener('click', undoMove);

el.btnFlip.addEventListener('click', () => {
  state.flipped = !state.flipped;
  renderBoard();
  renderArrows();
  renderPlayerStrips();
  renderEvalBar();
});

el.btnHint.addEventListener('click', requestHint);
el.btnNextHint.addEventListener('click', requestHint);
el.btnClearHint.addEventListener('click', () => {
  clearHint();
  renderBoard();
  renderArrows();
});

el.btnToggleBestArrow.addEventListener('click', () => {
  state.showBestArrow = !state.showBestArrow;
  if (state.lastCoachAnalysis) renderCoachFeedback(state.lastCoachAnalysis);
  renderArrows();
});

el.autoCoachToggle.addEventListener('change', (e) => {
  state.autoCoach = e.target.checked;
  showToast(state.autoCoach ? 'Auto-Coach enabled' : 'Auto-Coach paused');
});

// Ask the Coach Q&A listeners
el.coachAskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleAskCoach(el.coachAskInput.value);
});

document.querySelectorAll('[data-ask-prompt]').forEach((btn) => {
  btn.addEventListener('click', () => handleAskCoach(btn.dataset.askPrompt));
});

el.btnAskClear.addEventListener('click', clearAskCoachHistory);
el.btnAskToggle.addEventListener('click', () => {
  state.askThreadCollapsed = !state.askThreadCollapsed;
  renderCoachChatThread();
});

el.soundToggle.addEventListener('click', () => {
  sound.enabled = !sound.enabled;
  el.soundIcon.textContent = sound.enabled ? '🔊' : '🔇';
  el.soundToggle.setAttribute('aria-pressed', String(sound.enabled));
  el.soundToggle.classList.toggle('active', sound.enabled);
});

// Board Theme Switcher
document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const theme = btn.dataset.themeBtn;
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelectorAll('[data-theme-btn]').forEach(b => b.classList.toggle('active', b === btn));
    try {
      localStorage.setItem('chess-studio-theme', theme);
    } catch {
      // ignore storage errors
    }
  });
});

// Side / Mode Selector
document.querySelectorAll('[data-side]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const side = btn.dataset.side;
    if (side === state.mode) return;
    state.mode = side;
    document.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('active', b === btn));
    startNewGame();
  });
});

// Bot Strength Selector (synced across sidebar buttons & board player strip dropdowns)
function setDifficulty(diff) {
  if (!DIFFICULTIES[diff] || diff === state.difficulty) return;
  state.difficulty = diff;
  renderPlayerStrips();
  const preset = DIFFICULTIES[diff];
  showToast(`Bot strength set to ${preset.label} (${preset.elo})`);
}

document.querySelectorAll('[data-diff]').forEach((btn) => {
  btn.addEventListener('click', () => setDifficulty(btn.dataset.diff));
});

el.topStrengthSelect.addEventListener('change', (e) => setDifficulty(e.target.value));
el.bottomStrengthSelect.addEventListener('change', (e) => setDifficulty(e.target.value));

// PGN / FEN Utilities
el.btnCopyPgn.addEventListener('click', () => {
  const diffLabel = DIFFICULTIES[state.difficulty]?.label || 'Club';
  const whiteName = state.mode === 'w' ? 'Player' : state.mode === '2p' ? 'White' : `Chess Studio AI (${diffLabel})`;
  const blackName = state.mode === 'b' ? 'Player' : state.mode === '2p' ? 'Black' : `Chess Studio AI (${diffLabel})`;
  copyToClipboard(engine.toPgn({ White: whiteName, Black: blackName }), 'PGN');
});

el.btnCopyFen.addEventListener('click', () => {
  copyToClipboard(engine.toFen(), 'FEN');
});

el.btnToggleFen.addEventListener('click', () => {
  el.fenLoader.classList.toggle('hidden');
  if (!el.fenLoader.classList.contains('hidden')) {
    el.fenInput.value = engine.toFen();
    el.fenInput.focus();
    el.fenInput.select();
  }
});

el.btnLoadFen.addEventListener('click', () => {
  const fen = el.fenInput.value.trim();
  if (!fen) return;
  try {
    startNewGame({ customFen: fen });
    el.fenLoader.classList.add('hidden');
    showToast('Custom FEN loaded');
  } catch (err) {
    showToast(err.message || 'Invalid FEN string');
  }
});

el.fenInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') el.btnLoadFen.click();
});

// Keyboard shortcuts (Ctrl/Cmd+Z undo, H for hint, F to flip)
window.addEventListener('keydown', (e) => {
  if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undoMove();
  } else if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey) {
    requestHint();
  } else if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey) {
    el.btnFlip.click();
  }
});

// Initial Boot — restore persisted theme and optional ?fen= deep-link
try {
  const savedTheme = localStorage.getItem('chess-studio-theme');
  if (savedTheme && ['walnut', 'emerald', 'tournament'].includes(savedTheme)) {
    document.documentElement.setAttribute('data-theme', savedTheme);
    document.querySelectorAll('[data-theme-btn]').forEach(b => {
      b.classList.toggle('active', b.dataset.themeBtn === savedTheme);
    });
  }
} catch {
  // ignore storage errors
}

const urlParams = new URLSearchParams(window.location.search);
const initialFen = urlParams.get('fen');
if (initialFen) {
  try {
    state.mode = '2p';
    document.querySelectorAll('[data-side]').forEach(b => {
      b.classList.toggle('active', b.dataset.side === '2p');
    });
    startNewGame({ customFen: initialFen });
    showToast('Loaded position for interactive analysis (2-Player)');
  } catch {
    renderCoachFeedback(null);
    renderAll();
  }
} else {
  renderCoachFeedback(null);
  renderAll();
}
