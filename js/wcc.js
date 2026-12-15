import {
  ChessEngine,
  WHITE,
  BLACK,
  STARTING_FEN,
  squareToCoords
} from './engine.js';

import { getPieceSvg } from './pieces.js';
import { WCC_MATCH, WCC_GAMES } from './wcc-data.js';

// ============================================================================
// State & Helpers
// ============================================================================

const state = {
  activeRound: 6, // Start on Game 6 (13...Rxf3! Geneva Brilliancy) by default
  ply: 0,
  flipped: false,
  filter: 'all',
  autoplayTimer: null,
  positions: [], // Precomputed states for active game (index 0 = start pos, 1..N = after ply i)
  toastTimer: null
};

const el = {
  scoreChartWrap: document.getElementById('score-chart-wrap'),
  phasesGrid: document.getElementById('phases-grid'),
  resultsTbody: document.getElementById('results-tbody'),
  gameSelectorStrip: document.getElementById('game-selector-strip'),

  evalFill: document.getElementById('wcc-eval-fill'),
  evalTop: document.getElementById('wcc-eval-top'),
  evalBottom: document.getElementById('wcc-eval-bottom'),

  topAvatar: document.getElementById('wcc-top-avatar'),
  topName: document.getElementById('wcc-top-name'),
  topElo: document.getElementById('wcc-top-elo'),
  topClock: document.getElementById('wcc-top-clock'),

  bottomAvatar: document.getElementById('wcc-bottom-avatar'),
  bottomName: document.getElementById('wcc-bottom-name'),
  bottomElo: document.getElementById('wcc-bottom-elo'),
  bottomClock: document.getElementById('wcc-bottom-clock'),

  board: document.getElementById('wcc-board'),

  btnFirst: document.getElementById('btn-first'),
  btnPrev: document.getElementById('btn-prev'),
  btnAutoplay: document.getElementById('btn-autoplay'),
  btnNext: document.getElementById('btn-next'),
  btnLast: document.getElementById('btn-last'),
  btnFlip: document.getElementById('btn-wcc-flip'),
  btnCopyPgn: document.getElementById('btn-wcc-copy-pgn'),
  btnOpenStudio: document.getElementById('btn-open-studio'),

  activeRound: document.getElementById('wcc-active-round'),
  activeResult: document.getElementById('wcc-active-result'),
  activeHeadline: document.getElementById('wcc-active-headline'),
  activeEco: document.getElementById('wcc-active-eco'),
  activeOpening: document.getElementById('wcc-active-opening'),
  activeMoments: document.getElementById('wcc-active-moments'),

  plyLabel: document.getElementById('wcc-ply-label'),
  evalGraph: document.getElementById('wcc-eval-graph'),
  noteTag: document.getElementById('wcc-note-tag'),
  noteMove: document.getElementById('wcc-note-move'),
  noteText: document.getElementById('wcc-note-text'),
  lichessLink: document.getElementById('wcc-lichess-link'),
  moveList: document.getElementById('wcc-move-list'),

  analysisFeed: document.getElementById('analysis-feed'),
  toast: document.getElementById('wcc-toast')
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function getGame(round) {
  return WCC_GAMES.find(g => g.round === round) || WCC_GAMES[0];
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatScoreNum(n) {
  return Number.isInteger(n) ? `${n}.0` : String(n);
}

function parseEvalNumeric(evalStr) {
  if (!evalStr) return 0;
  if (evalStr.startsWith('#')) {
    return evalStr.startsWith('#-') ? -10 : 10;
  }
  const n = Number.parseFloat(evalStr);
  return Number.isFinite(n) ? n : 0;
}

function formatEvalLabel(evalStr) {
  if (!evalStr) return '0.0';
  if (evalStr.startsWith('#')) {
    const num = evalStr.slice(1);
    return num.startsWith('-') ? `-M${num.slice(1)}` : `M${num}`;
  }
  const n = Number.parseFloat(evalStr);
  if (!Number.isFinite(n)) return '0.0';
  if (Math.abs(n) < 0.05) return '0.0';
  return `${n > 0 ? '+' : ''}${n.toFixed(1)}`;
}

function evalToWhitePercent(evalStr) {
  if (!evalStr) return 50;
  if (evalStr.startsWith('#')) {
    return evalStr.startsWith('#-') ? 3 : 97;
  }
  const n = Number.parseFloat(evalStr);
  if (!Number.isFinite(n)) return 50;
  // Smooth sigmoid-like mapping clamped to [4, 96]
  const clamped = Math.max(-8, Math.min(8, n));
  const pct = 50 + (50 * (2 / (1 + Math.exp(-0.55 * clamped)) - 1));
  return Math.max(4, Math.min(96, pct));
}

function isLowClock(clkStr) {
  if (!clkStr) return false;
  const parts = clkStr.split(':').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return false;
  const secs = parts[0] * 3600 + parts[1] * 60 + parts[2];
  return secs <= 300; // <= 5 minutes
}

function showToast(msg) {
  if (!el.toast) return;
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2400);
}

function resultPillClass(winner) {
  if (winner === 'sindarov') return 'result-sindarov';
  if (winner === 'gukesh') return 'result-gukesh';
  return 'result-draw';
}

function moveLabelForPly(ply, san) {
  const moveNum = Math.ceil(ply / 2);
  return ply % 2 === 1 ? `${moveNum}.${san}` : `${moveNum}...${san}`;
}

// ============================================================================
// Precompute Positions for Active Game (0ms Scrubbing)
// ============================================================================

function computeGamePositions(game) {
  const eng = new ChessEngine();
  const positions = [{
    ply: 0,
    fen: STARTING_FEN,
    board: eng.board.slice(),
    turn: WHITE,
    inCheckKingSq: -1,
    from: -1,
    to: -1,
    san: '',
    nag: '',
    evalStr: '0.0',
    engineNote: '',
    whiteClk: '2:00:00',
    blackClk: '2:00:00'
  }];

  let lastWhiteClk = '2:00:00';
  let lastBlackClk = '2:00:00';

  for (let i = 0; i < game.moves.length; i++) {
    const entry = game.moves[i];
    const san = entry[0];
    const evalStr = entry[1] || '';
    const clkStr = entry[2] || '';
    const nag = entry[3] || '';
    const engineNote = entry[4] || '';

    const isWhiteMove = (i % 2 === 0);
    if (clkStr) {
      if (isWhiteMove) lastWhiteClk = clkStr;
      else lastBlackClk = clkStr;
    }

    const rec = eng.makeMove(san);
    if (!rec) break;

    let inCheckKingSq = -1;
    if (eng.isInCheck(eng.turn)) {
      inCheckKingSq = eng.kingSquares[eng.turn];
    }

    positions.push({
      ply: i + 1,
      fen: rec.fenAfter,
      board: eng.board.slice(),
      turn: eng.turn,
      inCheckKingSq,
      from: rec.move.from,
      to: rec.move.to,
      san: rec.san,
      nag,
      evalStr: evalStr || positions[positions.length - 1].evalStr,
      engineNote,
      whiteClk: lastWhiteClk,
      blackClk: lastBlackClk
    });
  }

  return positions;
}

// ============================================================================
// Match Progression SVG Chart & 4-Phase Cards
// ============================================================================

function renderScoreChart() {
  const width = 920;
  const height = 230;
  const padL = 44;
  const padR = 30;
  const padT = 26;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxScore = 8.0;

  const xFor = (r) => padL + (r / 13) * plotW;
  const yFor = (s) => padT + plotH - (s / maxScore) * plotH;

  const sindarovPts = [[0, 0], ...WCC_GAMES.map(g => [g.round, g.scoreAfter.sindarov])];
  const gukeshPts = [[0, 0], ...WCC_GAMES.map(g => [g.round, g.scoreAfter.gukesh])];

  const toPath = (pts) => pts
    .map(([r, s], i) => `${i === 0 ? 'M' : 'L'} ${xFor(r).toFixed(1)} ${yFor(s).toFixed(1)}`)
    .join(' ');

  const yTicks = [0, 2, 4, 6, 7.5];
  const gridLines = yTicks.map(val => {
    const y = yFor(val).toFixed(1);
    const isTarget = val === 7.5;
    return `
      <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}"
        stroke="${isTarget ? 'rgba(16,185,129,0.55)' : 'rgba(255,255,255,0.07)'}"
        stroke-width="${isTarget ? '1.5' : '1'}"
        ${isTarget ? 'stroke-dasharray="5 5"' : ''} />
      <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end"
        fill="${isTarget ? '#10b981' : '#6c7689'}" font-size="11" font-family="var(--font-mono)">${val}</text>
    `;
  }).join('');

  const xLabels = WCC_GAMES.map(g => {
    const x = xFor(g.round).toFixed(1);
    const isDecisive = g.winner !== 'draw';
    return `
      <text x="${x}" y="${height - 10}" text-anchor="middle"
        fill="${isDecisive ? '#f3f5f8' : '#6c7689'}" font-size="11" font-weight="${isDecisive ? '700' : '500'}"
        font-family="var(--font-mono)">G${g.round}</text>
    `;
  }).join('');

  const sindarovDots = WCC_GAMES.map(g => {
    const x = xFor(g.round).toFixed(1);
    const y = yFor(g.scoreAfter.sindarov).toFixed(1);
    const isWin = g.winner === 'sindarov';
    const isClinch = g.round === 13;
    const r = isWin || isClinch ? 5.5 : 3.4;
    const label = isWin ? `G${g.round} (+1)` : isClinch ? '7.5 Crown' : '';
    return `
      <g class="chart-dot-group" data-chart-round="${g.round}" style="cursor:pointer">
        <circle cx="${x}" cy="${y}" r="${r}" fill="#f59e0b" stroke="#0c0f14" stroke-width="2" />
        ${label ? `<text x="${x}" y="${Number(y) - 10}" text-anchor="middle" fill="#f59e0b" font-size="10.5" font-weight="700" font-family="var(--font-mono)">${label}</text>` : ''}
      </g>
    `;
  }).join('');

  const gukeshDots = WCC_GAMES.map(g => {
    const x = xFor(g.round).toFixed(1);
    const y = yFor(g.scoreAfter.gukesh).toFixed(1);
    const isWin = g.winner === 'gukesh';
    const r = isWin ? 5.5 : 3.2;
    return `
      <g class="chart-dot-group" data-chart-round="${g.round}" style="cursor:pointer">
        <circle cx="${x}" cy="${y}" r="${r}" fill="#22d3ee" stroke="#0c0f14" stroke-width="2" />
        ${isWin ? `<text x="${x}" y="${Number(y) + 17}" text-anchor="middle" fill="#22d3ee" font-size="10.5" font-weight="700" font-family="var(--font-mono)">G11 (+1)</text>` : ''}
      </g>
    `;
  }).join('');

  el.scoreChartWrap.innerHTML = `
    <svg class="score-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Cumulative match score chart: Sindarov 7.5 to Gukesh 5.5 over 13 games">
      ${gridLines}
      ${xLabels}
      <path d="${toPath(gukeshPts)}" fill="none" stroke="#22d3ee" stroke-width="2.5" stroke-linejoin="round" />
      <path d="${toPath(sindarovPts)}" fill="none" stroke="#f59e0b" stroke-width="3" stroke-linejoin="round" />
      ${gukeshDots}
      ${sindarovDots}
    </svg>
  `;

  el.scoreChartWrap.querySelectorAll('[data-chart-round]').forEach(node => {
    node.addEventListener('click', () => {
      selectGame(Number(node.dataset.chartRound), 0, true);
    });
  });
}

function renderPhases() {
  el.phasesGrid.innerHTML = WCC_MATCH.phases.map(p => `
    <article class="phase-card">
      <div class="phase-top">
        <span class="phase-range">${escapeHtml(p.range)}</span>
        <span class="phase-score">${escapeHtml(p.score)}</span>
      </div>
      <h3 class="phase-title">${escapeHtml(p.title)}</h3>
      <p class="phase-summary">${escapeHtml(p.summary)}</p>
    </article>
  `).join('');
}

// ============================================================================
// Game-by-Game Results Table
// ============================================================================

function renderResultsTable() {
  const filtered = WCC_GAMES.filter(g => {
    if (state.filter === 'decisive') return g.winner !== 'draw';
    if (state.filter === 'draw') return g.winner === 'draw';
    if (state.filter === 'sindarov') return g.winner === 'sindarov';
    if (state.filter === 'gukesh') return g.winner === 'gukesh';
    return true;
  });

  el.resultsTbody.innerHTML = filtered.map(g => {
    const isActive = g.round === state.activeRound;
    const isDecisive = g.winner !== 'draw';
    const whiteWon = g.result === '1-0';
    const blackWon = g.result === '0-1';

    return `
      <tr data-round="${g.round}" class="${isActive ? 'row-active' : ''} ${isDecisive ? 'row-decisive' : ''}">
        <td class="td-round">G${g.round}</td>
        <td class="td-date">${escapeHtml(g.dateLabel.replace(', 2026', ''))}</td>
        <td class="td-player ${whiteWon ? 'winner-name' : ''}">
          <span class="piece-dot piece-dot-w" aria-hidden="true"></span>${escapeHtml(g.whiteShort)}
        </td>
        <td class="td-player ${blackWon ? 'winner-name' : ''}">
          <span class="piece-dot piece-dot-b" aria-hidden="true"></span>${escapeHtml(g.blackShort)}
        </td>
        <td class="td-opening">
          <span class="eco-tag">${escapeHtml(g.eco)}</span>${escapeHtml(g.shortOpening)}
        </td>
        <td class="td-moves">${g.movesCount}</td>
        <td><span class="result-pill ${resultPillClass(g.winner)}">${escapeHtml(g.resultDisplay)}</span></td>
        <td class="td-score">${formatScoreNum(g.scoreAfter.sindarov)}–${formatScoreNum(g.scoreAfter.gukesh)}</td>
        <td><span class="highlight-pill ${isDecisive ? 'is-decisive' : ''}">${escapeHtml(g.badge)}</span></td>
      </tr>
    `;
  }).join('');

  el.resultsTbody.querySelectorAll('tr[data-round]').forEach(row => {
    row.addEventListener('click', () => {
      const round = Number(row.dataset.round);
      const game = getGame(round);
      // Jump straight to the primary turning point for decisive games, or start for draws
      const initialPly = game.winner !== 'draw' && game.keyMoments.length > 1
        ? game.keyMoments[1].ply
        : 0;
      selectGame(round, initialPly, true);
    });
  });
}

// ============================================================================
// Game Selector Strip (G1..G13)
// ============================================================================

function renderGameSelector() {
  el.gameSelectorStrip.innerHTML = WCC_GAMES.map(g => {
    const winCls = g.winner === 'sindarov' ? 'win-sindarov' : g.winner === 'gukesh' ? 'win-gukesh' : '';
    const active = g.round === state.activeRound ? 'active' : '';
    return `
      <button type="button" class="game-tab ${winCls} ${active}" role="tab"
        aria-selected="${g.round === state.activeRound ? 'true' : 'false'}"
        data-select-round="${g.round}" title="Game ${g.round}: ${escapeHtml(g.whiteShort)} vs ${escapeHtml(g.blackShort)} (${g.resultDisplay})">
        <span class="game-tab-num">G${g.round}</span>
        <span class="game-tab-res">${escapeHtml(g.resultDisplay)}</span>
      </button>
    `;
  }).join('');

  el.gameSelectorStrip.querySelectorAll('[data-select-round]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectGame(Number(btn.dataset.selectRound), 0, false);
    });
  });
}

// ============================================================================
// Interactive Replayer Board, Clocks, Eval Bar, Eval Graph & Notation
// ============================================================================

function renderBoard() {
  const pos = state.positions[state.ply] || state.positions[0];
  if (!pos) return;

  const frag = document.createDocumentFragment();
  for (let visualRow = 0; visualRow < 8; visualRow++) {
    for (let visualCol = 0; visualCol < 8; visualCol++) {
      const r = state.flipped ? 7 - visualRow : visualRow;
      const c = state.flipped ? 7 - visualCol : visualCol;
      const sq = r * 8 + c;
      const isLight = (r + c) % 2 === 0;

      const sqEl = document.createElement('div');
      sqEl.className = `square ${isLight ? 'light' : 'dark'}`;
      if (sq === pos.from) sqEl.classList.add('last-from');
      if (sq === pos.to) sqEl.classList.add('last-to');
      if (sq === pos.inCheckKingSq) sqEl.classList.add('in-check');

      if (visualCol === 0) {
        const rankCoord = document.createElement('span');
        rankCoord.className = 'coord coord-rank';
        rankCoord.textContent = String(8 - r);
        sqEl.appendChild(rankCoord);
      }
      if (visualRow === 7) {
        const fileCoord = document.createElement('span');
        fileCoord.className = 'coord coord-file';
        fileCoord.textContent = FILES[c];
        sqEl.appendChild(fileCoord);
      }

      const piece = pos.board[sq];
      if (piece) {
        const pieceEl = document.createElement('div');
        pieceEl.className = 'piece';
        pieceEl.innerHTML = getPieceSvg(piece);
        sqEl.appendChild(pieceEl);
      }

      frag.appendChild(sqEl);
    }
  }

  el.board.innerHTML = '';
  el.board.appendChild(frag);
}

function renderPlayerStripsAndEval() {
  const game = getGame(state.activeRound);
  const pos = state.positions[state.ply] || state.positions[0];
  if (!pos) return;

  const topIsWhite = state.flipped;
  el.topAvatar.textContent = topIsWhite ? '♔' : '♚';
  el.topName.textContent = topIsWhite ? game.white : game.black;
  el.topElo.textContent = String(topIsWhite ? game.whiteElo : game.blackElo);
  const topClk = topIsWhite ? pos.whiteClk : pos.blackClk;
  el.topClock.textContent = topClk;
  el.topClock.classList.toggle('clock-low', isLowClock(topClk));

  el.bottomAvatar.textContent = topIsWhite ? '♚' : '♔';
  el.bottomName.textContent = topIsWhite ? game.black : game.white;
  el.bottomElo.textContent = String(topIsWhite ? game.blackElo : game.whiteElo);
  const botClk = topIsWhite ? pos.blackClk : pos.whiteClk;
  el.bottomClock.textContent = botClk;
  el.bottomClock.classList.toggle('clock-low', isLowClock(botClk));

  // Eval bar
  const whitePct = evalToWhitePercent(pos.evalStr);
  const fillPct = state.flipped ? (100 - whitePct) : whitePct;
  el.evalFill.style.height = `${fillPct.toFixed(1)}%`;

  const evalText = formatEvalLabel(pos.evalStr);
  const whiteAhead = parseEvalNumeric(pos.evalStr) >= 0;
  const labelOnBottom = state.flipped ? !whiteAhead : whiteAhead;
  el.evalTop.textContent = labelOnBottom ? '' : evalText;
  el.evalBottom.textContent = labelOnBottom ? evalText : '';

  // Studio deep-link with current FEN
  el.btnOpenStudio.href = `/chess?fen=${encodeURIComponent(pos.fen)}`;
}

function renderEvalGraph() {
  const game = getGame(state.activeRound);
  const total = state.positions.length - 1;
  if (total <= 0) return;

  const w = 420;
  const h = 82;
  const midY = h / 2;

  const points = state.positions.map((p, idx) => {
    const x = (idx / total) * w;
    const clamped = Math.max(-7, Math.min(7, parseEvalNumeric(p.evalStr)));
    const y = midY - (clamped / 7) * (midY - 6);
    return [x, y];
  });

  const linePath = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const areaPath = `M 0 ${midY} ` + points.map(([x, y]) => `L ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') + ` L ${w} ${midY} Z`;

  const curX = ((state.ply / total) * w).toFixed(1);
  const curY = points[state.ply] ? points[state.ply][1].toFixed(1) : midY;

  const keyMarkers = game.keyMoments.map(km => {
    if (!points[km.ply]) return '';
    const [kx, ky] = points[km.ply];
    return `<circle cx="${kx.toFixed(1)}" cy="${ky.toFixed(1)}" r="3.2" fill="#f59e0b" stroke="#0d1118" stroke-width="1.2" />`;
  }).join('');

  el.evalGraph.innerHTML = `
    <svg class="eval-graph-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <rect x="0" y="0" width="${w}" height="${midY}" fill="rgba(255,255,255,0.05)" />
      <line x1="0" y1="${midY}" x2="${w}" y2="${midY}" stroke="rgba(255,255,255,0.16)" stroke-width="1" />
      <path d="${areaPath}" fill="rgba(245,158,11,0.22)" />
      <path d="${linePath}" fill="none" stroke="#f59e0b" stroke-width="1.8" />
      ${keyMarkers}
      <line x1="${curX}" y1="0" x2="${curX}" y2="${h}" stroke="#f3f5f8" stroke-width="1.4" stroke-dasharray="3 2" />
      <circle cx="${curX}" cy="${curY}" r="4.2" fill="#f3f5f8" stroke="#0c0f14" stroke-width="1.5" />
    </svg>
  `;
}

function renderMoveNote() {
  const game = getGame(state.activeRound);
  const pos = state.positions[state.ply] || state.positions[0];
  if (!pos) return;

  const total = state.positions.length - 1;
  if (state.ply === 0) {
    el.plyLabel.textContent = `Start · 0 / ${total} plies`;
    el.noteTag.textContent = `Game ${game.round} Overview`;
    el.noteTag.className = 'class-badge tone-neutral';
    el.noteMove.textContent = `${game.whiteShort} vs. ${game.blackShort} (${game.resultDisplay})`;
    el.noteText.textContent = game.summary;
    return;
  }

  const label = moveLabelForPly(state.ply, pos.san) + (pos.nag || '');
  const evalDisp = formatEvalLabel(pos.evalStr);
  el.plyLabel.textContent = `Ply ${state.ply} / ${total} · Eval ${evalDisp}`;
  el.noteMove.textContent = `${label} · Eval ${evalDisp}`;

  const matchedKey = game.keyMoments.find(km => km.ply === state.ply);
  if (matchedKey) {
    el.noteTag.textContent = matchedKey.tag;
    el.noteTag.className = pos.nag.includes('??')
      ? 'class-badge tone-blunder'
      : pos.nag.includes('?')
        ? 'class-badge tone-mistake'
        : 'class-badge tone-best';
    const extra = pos.engineNote ? ` (Engine: ${pos.engineNote})` : '';
    el.noteText.textContent = matchedKey.note + extra;
  } else if (pos.engineNote) {
    el.noteTag.textContent = pos.nag === '??' ? 'Blunder' : pos.nag === '?' ? 'Mistake' : 'Inaccuracy';
    el.noteTag.className = pos.nag === '??'
      ? 'class-badge tone-blunder'
      : pos.nag === '?'
        ? 'class-badge tone-mistake'
        : 'class-badge tone-inaccuracy';
    el.noteText.textContent = pos.engineNote;
  } else {
    el.noteTag.textContent = state.ply <= 16 ? 'Opening' : state.ply >= total - 6 ? 'Endgame' : 'Middlegame';
    el.noteTag.className = 'class-badge tone-neutral';
    el.noteText.textContent = `${game.shortOpening} — click any gold key-moment chip above or scrub the evaluation timeline to inspect critical turning points.`;
  }

  // Highlight active key moment chip
  el.activeMoments.querySelectorAll('[data-jump-ply]').forEach(chip => {
    chip.classList.toggle('active', Number(chip.dataset.jumpPly) === state.ply);
  });
}

function renderMoveList() {
  const game = getGame(state.activeRound);
  const keyPlies = new Set(game.keyMoments.map(km => km.ply));
  const rows = [];

  for (let i = 1; i < state.positions.length; i += 2) {
    const moveNum = Math.ceil(i / 2);
    const wPos = state.positions[i];
    const bPos = state.positions[i + 1];

    const renderBtn = (p) => {
      if (!p) return '<span></span>';
      const nagCls = p.nag === '??' ? 'nag-blunder' : p.nag === '?' ? 'nag-mistake' : p.nag ? 'nag-inacc' : '';
      const activeCls = p.ply === state.ply ? 'active' : '';
      const keyCls = keyPlies.has(p.ply) ? 'is-key' : '';
      return `
        <button type="button" class="wcc-ply-btn ${activeCls} ${keyCls}" data-ply="${p.ply}">
          <span>${escapeHtml(p.san)}${p.nag ? `<span class="wcc-ply-nag ${nagCls}">${escapeHtml(p.nag)}</span>` : ''}</span>
          <span class="wcc-ply-eval">${escapeHtml(formatEvalLabel(p.evalStr))}</span>
        </button>
      `;
    };

    rows.push(`
      <div class="wcc-move-row">
        <span class="wcc-move-num">${moveNum}.</span>
        ${renderBtn(wPos)}
        ${renderBtn(bPos)}
      </div>
    `);
  }

  el.moveList.innerHTML = rows.join('');
  el.moveList.querySelectorAll('[data-ply]').forEach(btn => {
    btn.addEventListener('click', () => {
      stopAutoplay();
      goToPly(Number(btn.dataset.ply));
    });
  });
}

function highlightActiveMoveButton() {
  el.moveList.querySelectorAll('[data-ply]').forEach(btn => {
    const isCur = Number(btn.dataset.ply) === state.ply;
    btn.classList.toggle('active', isCur);
    if (isCur) {
      btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

function renderActiveGameMeta() {
  const game = getGame(state.activeRound);
  el.activeRound.textContent = `Game ${game.round} · ${game.dateLabel}`;
  el.activeResult.textContent = game.resultDisplay;
  el.activeResult.className = `result-badge ${resultPillClass(game.winner)}`;
  el.activeHeadline.textContent = game.headline;
  el.activeEco.textContent = game.eco;
  el.activeOpening.textContent = game.opening;
  el.lichessLink.href = game.lichessUrl || 'https://lichess.org/broadcast/fide-world-chess-championship-2026/qfkdt8mn';

  el.activeMoments.innerHTML = game.keyMoments.map(km => `
    <button type="button" class="moment-chip" data-jump-ply="${km.ply}" title="${escapeHtml(km.note)}">
      <span>${escapeHtml(km.label)}</span>
      <span class="moment-chip-tag">${escapeHtml(km.tag)}</span>
    </button>
  `).join('');

  el.activeMoments.querySelectorAll('[data-jump-ply]').forEach(btn => {
    btn.addEventListener('click', () => {
      stopAutoplay();
      goToPly(Number(btn.dataset.jumpPly));
    });
  });
}

function updatePlaybackButtons() {
  const maxPly = state.positions.length - 1;
  el.btnFirst.disabled = state.ply <= 0;
  el.btnPrev.disabled = state.ply <= 0;
  el.btnNext.disabled = state.ply >= maxPly;
  el.btnLast.disabled = state.ply >= maxPly;
  el.btnAutoplay.textContent = state.autoplayTimer ? '⏸ Pause' : '▶ Play';
}

function goToPly(ply) {
  const maxPly = state.positions.length - 1;
  state.ply = Math.max(0, Math.min(maxPly, ply));
  renderBoard();
  renderPlayerStripsAndEval();
  renderEvalGraph();
  renderMoveNote();
  highlightActiveMoveButton();
  updatePlaybackButtons();
}

function selectGame(round, targetPly = 0, scrollToBoard = false) {
  stopAutoplay();
  const game = getGame(round);
  state.activeRound = game.round;
  state.positions = computeGamePositions(game);
  state.ply = Math.max(0, Math.min(state.positions.length - 1, targetPly));

  renderGameSelector();
  renderResultsTable();
  renderActiveGameMeta();
  renderMoveList();
  goToPly(state.ply);

  if (scrollToBoard) {
    document.getElementById('replay-studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function stopAutoplay() {
  if (state.autoplayTimer) {
    clearInterval(state.autoplayTimer);
    state.autoplayTimer = null;
    updatePlaybackButtons();
  }
}

function toggleAutoplay() {
  if (state.autoplayTimer) {
    stopAutoplay();
    return;
  }
  const maxPly = state.positions.length - 1;
  if (state.ply >= maxPly) {
    goToPly(0);
  }
  state.autoplayTimer = setInterval(() => {
    if (state.ply >= state.positions.length - 1) {
      stopAutoplay();
    } else {
      goToPly(state.ply + 1);
    }
  }, 900);
  updatePlaybackButtons();
}

function buildPgnForGame(game) {
  const headers = [
    `[Event "${WCC_MATCH.title}"]`,
    `[Site "Geneva, Switzerland"]`,
    `[Date "${game.date.replaceAll('-', '.')}"]`,
    `[Round "${game.round}"]`,
    `[White "${game.white}"]`,
    `[Black "${game.black}"]`,
    `[Result "${game.result}"]`,
    `[WhiteElo "${game.whiteElo}"]`,
    `[BlackElo "${game.blackElo}"]`,
    `[ECO "${game.eco}"]`,
    `[Opening "${game.opening}"]`
  ];
  const moveTokens = [];
  for (let i = 0; i < game.moves.length; i++) {
    const san = game.moves[i][0];
    if (i % 2 === 0) moveTokens.push(`${Math.floor(i / 2) + 1}. ${san}`);
    else moveTokens.push(san);
  }
  moveTokens.push(game.result);
  return `${headers.join('\n')}\n\n${moveTokens.join(' ')}`;
}

// ============================================================================
// Complete Game-by-Game Analysis Feed (All 13 Games)
// ============================================================================

function renderAnalysisFeed() {
  el.analysisFeed.innerHTML = WCC_GAMES.map(g => {
    const isDecisive = g.winner !== 'draw';
    const momentChips = g.keyMoments.map(km => `
      <button type="button" class="moment-chip" data-feed-round="${g.round}" data-feed-ply="${km.ply}" title="${escapeHtml(km.note)}">
        <span>${escapeHtml(km.label)}</span>
        <span class="moment-chip-tag">${escapeHtml(km.tag)}</span>
      </button>
    `).join('');

    return `
      <article class="game-analysis-card ${isDecisive ? 'card-decisive' : ''}" id="game-${g.round}">
        <div class="ga-header">
          <div class="ga-header-left">
            <span class="ga-round-tag">Game ${g.round}</span>
            <span class="ga-players">
              <span class="piece-dot piece-dot-w" aria-hidden="true"></span>${escapeHtml(g.white)}
              <span class="ga-vs">vs.</span>
              <span class="piece-dot piece-dot-b" aria-hidden="true"></span>${escapeHtml(g.black)}
            </span>
          </div>
          <div class="ga-header-right">
            <span class="result-pill ${resultPillClass(g.winner)}">${escapeHtml(g.resultDisplay)}</span>
            <span class="ga-score-tag">Match: Sindarov ${formatScoreNum(g.scoreAfter.sindarov)}–${formatScoreNum(g.scoreAfter.gukesh)} Gukesh</span>
          </div>
        </div>

        <h3 class="ga-headline">${escapeHtml(g.headline)}</h3>

        <div class="ga-meta-line">
          <span>${escapeHtml(g.dateLabel)}</span>
          <span>·</span>
          <span><span class="eco-tag">${escapeHtml(g.eco)}</span>${escapeHtml(g.opening)}</span>
          <span>·</span>
          <span>${g.movesCount} moves</span>
        </div>

        <div class="ga-columns">
          <div class="ga-block">
            <div class="ga-block-label">Opening Battle</div>
            <p>${escapeHtml(g.analysis.opening)}</p>
          </div>
          <div class="ga-block">
            <div class="ga-block-label">Turning Point &amp; Key Moves</div>
            <p>${escapeHtml(g.analysis.turningPoint)}</p>
          </div>
          <div class="ga-block">
            <div class="ga-block-label">Match Impact &amp; Clocks</div>
            <p>${escapeHtml(g.analysis.psychology)}</p>
          </div>
        </div>

        <div class="ga-footer">
          <div class="key-moments-chips">${momentChips}</div>
          <button type="button" class="btn btn-secondary btn-compact" data-replay-round="${g.round}">
            Replay Game ${g.round} on Board →
          </button>
        </div>
      </article>
    `;
  }).join('');

  el.analysisFeed.querySelectorAll('[data-feed-round]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectGame(Number(btn.dataset.feedRound), Number(btn.dataset.feedPly), true);
    });
  });

  el.analysisFeed.querySelectorAll('[data-replay-round]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectGame(Number(btn.dataset.replayRound), 0, true);
    });
  });
}

// ============================================================================
// Event Bindings & Deep-Link Boot
// ============================================================================

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('[data-theme-btn]').forEach(b => {
    b.classList.toggle('active', b.dataset.themeBtn === theme);
  });
  try {
    localStorage.setItem('chess-studio-theme', theme);
  } catch {
    // ignore storage errors
  }
}

document.querySelectorAll('[data-theme-btn]').forEach(btn => {
  btn.addEventListener('click', () => applyTheme(btn.dataset.themeBtn));
});

try {
  const savedTheme = localStorage.getItem('chess-studio-theme');
  if (savedTheme && ['walnut', 'emerald', 'tournament'].includes(savedTheme)) {
    applyTheme(savedTheme);
  }
} catch {
  // ignore
}

document.querySelectorAll('[data-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    state.filter = btn.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('active', b === btn));
    renderResultsTable();
  });
});

el.btnFirst.addEventListener('click', () => { stopAutoplay(); goToPly(0); });
el.btnPrev.addEventListener('click', () => { stopAutoplay(); goToPly(state.ply - 1); });
el.btnAutoplay.addEventListener('click', toggleAutoplay);
el.btnNext.addEventListener('click', () => { stopAutoplay(); goToPly(state.ply + 1); });
el.btnLast.addEventListener('click', () => { stopAutoplay(); goToPly(state.positions.length - 1); });
el.btnFlip.addEventListener('click', () => {
  state.flipped = !state.flipped;
  renderBoard();
  renderPlayerStripsAndEval();
});

el.evalGraph.addEventListener('click', (e) => {
  const rect = el.evalGraph.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const target = Math.round(ratio * (state.positions.length - 1));
  stopAutoplay();
  goToPly(target);
});

el.btnCopyPgn.addEventListener('click', async () => {
  const game = getGame(state.activeRound);
  const pgn = buildPgnForGame(game);
  try {
    await navigator.clipboard.writeText(pgn);
    showToast(`Copied Game ${game.round} PGN to clipboard`);
  } catch {
    showToast('Unable to access clipboard');
  }
});

window.addEventListener('keydown', (e) => {
  if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
    return;
  }
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    stopAutoplay();
    goToPly(state.ply - 1);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    stopAutoplay();
    goToPly(state.ply + 1);
  } else if (e.key === 'Home') {
    stopAutoplay();
    goToPly(0);
  } else if (e.key === 'End') {
    stopAutoplay();
    goToPly(state.positions.length - 1);
  } else if (e.key === ' ' && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    toggleAutoplay();
  } else if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey) {
    el.btnFlip.click();
  }
});

// Boot & Hash Deep-Link Support (#game-12 or #game-6)
renderScoreChart();
renderPhases();
renderAnalysisFeed();

let initialRound = 6;
let initialPly = 26; // 13...Rxf3! in Game 6
const hashMatch = window.location.hash.match(/^#game-(\d+)$/);
if (hashMatch) {
  const r = Number(hashMatch[1]);
  if (r >= 1 && r <= 13) {
    initialRound = r;
    const g = getGame(r);
    initialPly = g.keyMoments[0]?.ply || 0;
  }
}

selectGame(initialRound, initialPly, false);
