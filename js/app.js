/* Murdoku Builder — editor application */
(function () {
  'use strict';
  const Core = MurdokuCore();
  const T = window.MurdokuTemplates;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const uid = (p = '') => p + Math.random().toString(36).slice(2, 9);
  const STORE = 'murdoku-builder-v1';
  // address of the online version (GitHub Pages); can be changed in the Share dialog
  const DEFAULT_SITE = 'https://anticommutator.github.io/murdoku/';
  const PLAYER = /^#p=/.test(location.hash);   // opened from a share link: solve only

  /* ---- share links: the whole puzzle travels in the link after '#', no server needed ---- */
  const b64u = {
    enc(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const s = atob(str), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  };
  async function encodePuzzle(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (window.CompressionStream) {
      try { const st = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')); return 'z' + b64u.enc(new Uint8Array(await new Response(st).arrayBuffer())); } catch (e) { /* fall back */ }
    }
    return 'j' + b64u.enc(bytes);
  }
  async function decodePuzzle(code) {
    const kind = code[0], bytes = b64u.dec(code.slice(1));
    let raw = bytes;
    if (kind === 'z') { const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); raw = new Uint8Array(await new Response(st).arrayBuffer()); }
    else if (kind !== 'j') throw new Error('unknown link format');
    return JSON.parse(new TextDecoder().decode(raw));
  }
  const hashStr = str => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); };

  const ROOM_COLORS = ['#f6d9ae', '#cfe6c8', '#c9dcf0', '#f4cbd3', '#e2d6f1', '#fbf0b0', '#cdebe5', '#f8d6c2', '#dedede', '#cfe7f7', '#efe0c6', '#e4f1c6', '#f3d1ea', '#d5d9f5'];
  const PERSON_COLORS = ['#d7263d', '#1b998b', '#2e5eaa', '#f46036', '#7b2cbf', '#2d8a3e', '#c2185b', '#8d6e63', '#00838f', '#5c6bc0', '#e09f3e', '#455a64', '#9c27b0', '#43a047', '#ef6c00', '#3949ab'];

  const DEFAULT_TYPES = [
    // can be occupied
    { id: 'chair', name: 'Chair', emoji: '🪑', blocking: false, style: 'draw:chair', color: '#c58b52', phrase: 'sitting in a chair', plural: 'chairs' },
    { id: 'sofa', name: 'Sofa', emoji: '🛋️', blocking: false, style: 'draw:sofa', color: '#8a6fb5', phrase: 'sitting on a sofa', plural: 'sofas' },
    { id: 'carpet', name: 'Carpet', emoji: '', blocking: false, style: 'draw:carpet', color: '#d9534f', phrase: 'on a carpet', plural: 'carpets' },
    { id: 'bed', name: 'Bed', emoji: '🛏️', blocking: false, style: 'draw:bed', color: '#6f9fd8', phrase: 'on a bed', plural: 'beds' },
    { id: 'car', name: 'Car', emoji: '🚗', blocking: false, style: 'icon', color: '#d84a4a', phrase: 'in a car', plural: 'cars' },
    { id: 'door', name: 'Door', emoji: '🚪', blocking: false, style: 'icon', color: '#a5764a', phrase: 'in front of a door', plural: 'doors' },
    { id: 'mistletoe', name: 'Mistletoe', emoji: '🌱', blocking: false, style: 'icon', color: '#4caf50', phrase: 'under the mistletoe', plural: 'mistletoes' },
    { id: 'path', name: 'Path', emoji: '', blocking: false, style: 'fill', color: '#cfae7c', phrase: 'on a path', plural: 'paths' },
    { id: 'oilslick', name: 'Oil slick', emoji: '', blocking: false, style: 'fill', color: '#3c3c3c', phrase: 'on an oil slick', plural: 'oil slicks' },
    { id: 'sand', name: 'Sand', emoji: '', blocking: false, style: 'fill', color: '#f0d98c', phrase: 'on sand', plural: 'sand squares' },
    { id: 'boat', name: 'Boat', emoji: '🛶', blocking: false, style: 'icon', color: '#6a9fb5', phrase: 'on a boat', plural: 'boats' },
    // cannot be occupied
    { id: 'table', name: 'Table', emoji: '', blocking: true, style: 'draw:table', color: '#a9784c', phrase: 'on a table', plural: 'tables' },
    { id: 'desk', name: 'Desk', emoji: '💻', blocking: true, style: 'draw:desk', color: '#9fb0c2', phrase: 'at a desk', plural: 'desks' },
    { id: 'shelf', name: 'Shelf', emoji: '📚', blocking: true, style: 'draw:shelf', color: '#8d6e63', phrase: 'on a shelf', plural: 'shelves' },
    { id: 'tv', name: 'TV', emoji: '📺', blocking: true, style: 'icon', color: '#555', phrase: 'on a TV', plural: 'TVs' },
    { id: 'plant', name: 'Plant', emoji: '🪴', blocking: true, style: 'icon', color: '#4caf50', phrase: 'on a plant', plural: 'plants' },
    { id: 'xmastree', name: 'Christmas tree', emoji: '🎄', blocking: true, style: 'icon', color: '#2e7d32', phrase: 'in a Christmas tree', plural: 'Christmas trees' },
    { id: 'present', name: 'Present', emoji: '🎁', blocking: true, style: 'icon', color: '#e53935', phrase: 'on a present', plural: 'presents' },
    { id: 'pizza', name: 'Pizza boxes', emoji: '🍕', blocking: true, style: 'draw:pizza', color: '#d4a373', single: 'pile of pizza boxes', phrase: 'on a pile of pizza boxes', plural: 'piles of pizza boxes' },
    { id: 'printer', name: 'Printer', emoji: '🖨️', blocking: true, style: 'icon', color: '#78909c', phrase: 'on a printer', plural: 'printers' },
    { id: 'coffee', name: 'Coffee machine', emoji: '☕', blocking: true, style: 'draw:coffee', color: '#78909c', phrase: 'on a coffee machine', plural: 'coffee machines' },
    { id: 'tree', name: 'Tree', emoji: '🌳', blocking: true, style: 'icon', color: '#388e3c', phrase: 'in a tree', plural: 'trees' },
    { id: 'flowers', name: 'Flowers', emoji: '💐', blocking: true, style: 'icon', color: '#ec407a', phrase: 'on flowers', plural: 'flowers' },
    { id: 'box', name: 'Box', emoji: '📦', blocking: true, style: 'icon', color: '#bc8f5f', phrase: 'on a box', plural: 'boxes' },
    { id: 'statue', name: 'Statue', emoji: '🗿', blocking: true, style: 'icon', color: '#90a4ae', phrase: 'on a statue', plural: 'statues' },
    { id: 'snowman', name: 'Snowman', emoji: '⛄', blocking: true, style: 'icon', color: '#90caf9', phrase: 'in a snowman', plural: 'snowmen' },
    { id: 'water', name: 'Water', emoji: '', blocking: true, style: 'fill', color: '#7fb8e6', phrase: 'in water', plural: 'water squares' }
  ];

  /* ================================================================== *
   *  State & history
   * ================================================================== */
  let state, W;
  const ui = {
    tool: 'select', tab: 'people', typeId: 'chair', personId: null, selObj: null, play: false, pen: 'mark', playHist: [], playCheck: false, playShade: true,
    hover: null, drag: null, solver: null, solIdx: 0, showSol: false, collapsed: {},
    pick: null, history: [], future: [], snap: null, oldName: null, lastMath: null,
    job: null, redundancy: null, statuses: new Map()
  };

  function newPuzzle(rows = 6, cols = 6) {
    return {
      version: 1, title: 'A Murder at the Office', author: '', difficulty: 'medium', intro: '',
      rows, cols, walls: [], roomLabels: [], objectTypes: JSON.parse(JSON.stringify(DEFAULT_TYPES)),
      objects: [], people: [], sets: [], rules: [], settings: { murderRule: true, culprit: 'murderer' }, solution: {}
    };
  }
  function normalize(p) {
    const d = newPuzzle(p.rows || 6, p.cols || 6);
    const out = Object.assign(d, p);
    out.settings = Object.assign({ murderRule: true, culprit: 'murderer' }, p.settings || {});
    out.people.forEach(pp => { pp.clues = pp.clues || []; pp.groups = pp.groups || []; if (!pp.color) pp.color = PERSON_COLORS[0]; });
    out.solution = out.solution || {};
    out.play = out.play && typeof out.play === 'object' ? out.play : {};
    out.play.pos = out.play.pos || {}; out.play.marks = out.play.marks || [];
    out.play.pencil = out.play.pencil || {}; out.play.auto = out.play.auto || {};
    // object types added to the builder after a puzzle was saved
    // existing puzzles: switch furniture to the drawn look (once)
    if (!out.settings.drawnV1) {
      for (const t of out.objectTypes) { const d = DEFAULT_TYPES.find(x => x.id === t.id); if (d && d.style.startsWith('draw:') && (t.style === 'icon' || t.style === 'fill')) t.style = d.style; }
      out.settings.drawnV1 = true;
    }
    if (!out.settings.drawnV2) {
      for (const t of out.objectTypes) if (t.id === 'coffee' && (t.style === 'icon' || t.style === 'fill')) { t.style = 'draw:coffee'; if (t.color === '#6d4c41') t.color = '#78909c'; }
      out.settings.drawnV2 = true;
    }
    for (const id of ['pizza']) if (!out.objectTypes.some(t => t.id === id)) out.objectTypes.push(JSON.parse(JSON.stringify(DEFAULT_TYPES.find(t => t.id === id))));
    return out;
  }
  function save() {
    try {
      if (ui.player) localStorage.setItem(ui.playerKey, JSON.stringify(state.play));   // a player only keeps their own progress
      else localStorage.setItem(STORE, JSON.stringify(state));
    } catch (e) { /* quota */ }
  }
  function pushHistory(snap) {
    if (!snap || snap === JSON.stringify(state)) return;
    ui.history.push(snap); if (ui.history.length > 200) ui.history.shift();
    ui.future = [];
  }
  function mutate(fn, opts = {}) {
    const snap = JSON.stringify(state);
    fn();
    ensureLabels();
    pushHistory(snap);
    save();
    invalidateSolver();
    if (opts.render !== false) render(); else { rebuild(); renderBoard(); }
  }
  function undo() {
    if (!ui.history.length) return;
    ui.future.push(JSON.stringify(state));
    state = JSON.parse(ui.history.pop());
    save(); invalidateSolver(); render();
  }
  function redo() {
    if (!ui.future.length) return;
    ui.history.push(JSON.stringify(state));
    state = JSON.parse(ui.future.pop());
    save(); invalidateSolver(); render();
  }
  function invalidateSolver() { if (ui.solver) ui.solver.stale = true; if (ui.redundancy) ui.redundancy.stale = true; }

  /* rooms always carry a label: create one for every unlabeled area */
  function ensureLabels() {
    const R = state.rows, C = state.cols;
    state.roomLabels = state.roomLabels.filter(L => L.r >= 0 && L.c >= 0 && L.r < R && L.c < C);
    const geo = Core.computeRooms(state);
    const used = new Set(state.roomLabels.map(L => L.name));
    const usedColors = new Set(state.roomLabels.map(L => L.color));
    for (const rm of geo.rooms) {
      if (rm.label) continue;
      let n = 1; while (used.has('Area ' + n)) n++;
      const k = rm.cells[0];
      const color = ROOM_COLORS.find(c => !usedColors.has(c)) || ROOM_COLORS[state.roomLabels.length % ROOM_COLORS.length];
      state.roomLabels.push({ id: uid('L'), name: 'Area ' + n, num: '', color, r: (k / C) | 0, c: k % C });
      used.add('Area ' + n); usedColors.add(color);
    }
  }
  function rebuild() {
    W = Core.buildWorld(state);
    const pos = Core.posFromSolution(W, state.solution);
    ui.statuses = Core.evaluateRules(W, pos);
    ui.pos = pos;
  }

  /* ================================================================== *
   *  Helpers
   * ================================================================== */
  const typeById = id => state.objectTypes.find(t => t.id === id);
  const personById = id => state.people.find(p => p.id === id);
  const cellK = (r, c) => r * state.cols + c;
  const rcOf = k => [(k / state.cols) | 0, k % state.cols];
  const labelOfRoom = idx => W.rooms[idx] && W.rooms[idx].label;
  const roomName = idx => { const L = labelOfRoom(idx); return L ? L.name : 'Area ' + (idx + 1); };
  const initials = name => (name || '?').trim().slice(0, 1).toUpperCase() || '?';
  const pron = g => g === 'm' ? { He: 'He', he: 'he', His: 'His', his: 'his', him: 'him', was: 'was' }
    : g === 'f' ? { He: 'She', he: 'she', His: 'Her', his: 'her', him: 'her', was: 'was' }
      : { He: 'They', he: 'they', His: 'Their', his: 'their', him: 'them', was: 'were' };
  function toast(msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind; el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3200);
  }
  function objectsAt(k) { return state.objects.filter(o => o.cells.includes(k)); }
  function isBlocked(k) { return objectsAt(k).some(o => (typeById(o.type) || {}).blocking); }
  function personAt(k, sol = state.solution) { return state.people.find(p => sol[p.id] === k); }

  /* ================================================================== *
   *  Board rendering (shared by editor and print)
   * ================================================================== */
  // width of bold label text, measured with the same font the board uses
  let measureCtx = null;
  function textWidth(txt, fs) {
    try {
      measureCtx = measureCtx || document.createElement('canvas').getContext('2d');
      measureCtx.font = `700 ${fs}px Inter, Helvetica, Arial, sans-serif`;
      return measureCtx.measureText(txt).width;
    } catch (e) { return txt.length * fs * 0.72; }
  }
  function boardSVG(o) {
    const cs = o.cs, R = state.rows, C = state.cols;
    const coords = o.showCoords !== false;
    const ox = coords ? Math.round(cs * 0.45) + 4 : 4, oy = ox;
    const w = ox + C * cs + 4, h = oy + R * cs + 4;
    const out = [];
    const X = c => ox + c * cs, Y = r => oy + r * cs;
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" class="board-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Inter, Helvetica, Arial, sans-serif">`);
    out.push(`<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#000" stroke-opacity=".13" stroke-width="2"/></pattern></defs>`);
    if (coords) {
      for (let c = 0; c < C; c++) out.push(`<text x="${X(c) + cs / 2}" y="${oy - 5}" text-anchor="middle" font-size="${Math.max(9, cs * 0.22)}" fill="#888">${c + 1}</text>`);
      for (let r = 0; r < R; r++) out.push(`<text x="${ox - 5}" y="${Y(r) + cs / 2}" text-anchor="end" dominant-baseline="central" font-size="${Math.max(9, cs * 0.22)}" fill="#888">${r + 1}</text>`);
    }
    // room tint
    for (let k = 0; k < R * C; k++) {
      const [r, c] = rcOf(k);
      const L = labelOfRoom(W.roomOf[k]);
      const col = o.bw ? '#fff' : (L && L.color) || '#eee';
      out.push(`<rect x="${X(c)}" y="${Y(r)}" width="${cs}" height="${cs}" fill="${col}"/>`);
    }
    // thin grid
    for (let r = 0; r <= R; r++) out.push(`<line x1="${X(0)}" y1="${Y(r)}" x2="${X(C)}" y2="${Y(r)}" stroke="#000" stroke-opacity=".18" stroke-width="1"/>`);
    for (let c = 0; c <= C; c++) out.push(`<line x1="${X(c)}" y1="${Y(0)}" x2="${X(c)}" y2="${Y(R)}" stroke="#000" stroke-opacity=".18" stroke-width="1"/>`);
    // objects: fill-style first, then icon-style
    const objs = state.objects.filter(ob => typeById(ob.type));
    const layer = t => t.style === 'fill' || t.style === 'draw:carpet' ? 0 : t.style === 'draw:table' || t.style === 'draw:desk' ? 1 : 2;
    const sorted = [0, 1, 2].flatMap(l => objs.filter(ob => layer(typeById(ob.type)) === l));
    for (const ob of sorted) out.push(objectSVG(ob, typeById(ob.type), cs, X, Y, o));
    // hatch blocked squares (editor only)
    if (o.editor) for (let k = 0; k < R * C; k++) if (W.blocked[k]) { const [r, c] = rcOf(k); out.push(`<rect x="${X(c)}" y="${Y(r)}" width="${cs}" height="${cs}" fill="url(#hatch)" pointer-events="none"/>`); }
    // picked cells (set editor)
    if (o.editor && ui.pick) for (const k of ui.pick.cells) { const [r, c] = rcOf(k); out.push(`<rect x="${X(c) + 2}" y="${Y(r) + 2}" width="${cs - 4}" height="${cs - 4}" fill="#ffeb3b" fill-opacity=".55" stroke="#f9a825" stroke-width="2"/>`); }
    // walls
    const lw = Math.max(3, cs * 0.075);
    for (const key of state.walls) {
      const [t, r, c] = key.split(','); const rr = +r, cc = +c;
      if (t === 'h') out.push(`<line x1="${X(cc)}" y1="${Y(rr)}" x2="${X(cc + 1)}" y2="${Y(rr)}" stroke="#1d1d1f" stroke-width="${lw}" stroke-linecap="round"/>`);
      else out.push(`<line x1="${X(cc)}" y1="${Y(rr)}" x2="${X(cc)}" y2="${Y(rr + 1)}" stroke="#1d1d1f" stroke-width="${lw}" stroke-linecap="round"/>`);
    }
    out.push(`<rect x="${X(0)}" y="${Y(0)}" width="${C * cs}" height="${R * cs}" fill="none" stroke="#1d1d1f" stroke-width="${lw + 1}" stroke-linejoin="round"/>`);
    // room labels
    const fs = Math.max(8, cs * 0.17);
    for (const rm of W.rooms) {
      for (const L of rm.labels) {
        const conflict = L !== rm.label;
        const txt = (L.name || '').toUpperCase() + (L.num !== '' && L.num != null ? ' ' + L.num : '');
        const tw = textWidth(txt, fs) + fs * 0.04 * txt.length + 8;
        const x = X(L.c) + 2, y = Y(L.r) + 2;
        out.push(`<g class="room-label${conflict ? ' conflict' : ''}" data-label="${L.id}">`
          + `<rect x="${x}" y="${y}" width="${tw}" height="${fs + 5}" rx="3" fill="${conflict ? '#ffcdd2' : '#fff'}" fill-opacity="${o.editor ? 0.85 : 0.8}"/>`
          + `<text x="${x + 3}" y="${y + fs * 0.92}" font-size="${fs}" font-weight="700" letter-spacing=".04em" fill="${conflict ? '#c62828' : '#333'}">${esc(txt)}</text></g>`);
      }
    }
    // selection
    if (o.editor && ui.selObj) {
      const ob = state.objects.find(x => x.id === ui.selObj);
      if (ob) for (const k of ob.cells) { const [r, c] = rcOf(k); out.push(`<rect x="${X(c) + 1.5}" y="${Y(r) + 1.5}" width="${cs - 3}" height="${cs - 3}" fill="none" stroke="#1565c0" stroke-width="3" stroke-dasharray="5 3" pointer-events="none"/>`); }
    }
    // solve mode: grey out filled rows/columns, the player's ✕ marks
    if (o.shadeRows) {
      for (const k of o.shadeRows) { const [r, c] = rcOf(k); out.push(`<rect x="${X(c)}" y="${Y(r)}" width="${cs}" height="${cs}" fill="#555" fill-opacity=".16" pointer-events="none"/>`); }
    }
    if (o.marks) for (const k of o.marks) {
      if (k < 0 || k >= R * C) continue;
      const [r, c] = rcOf(k), m = cs * 0.3;
      out.push(`<g pointer-events="none" stroke="#c62828" stroke-width="${Math.max(2, cs * 0.06)}" stroke-linecap="round"><line x1="${X(c) + m}" y1="${Y(r) + m}" x2="${X(c) + cs - m}" y2="${Y(r) + cs - m}"/><line x1="${X(c) + cs - m}" y1="${Y(r) + m}" x2="${X(c) + m}" y2="${Y(r) + cs - m}"/></g>`);
    }
    if (o.pencil) for (const [key, ids] of Object.entries(o.pencil)) {
      const k = +key; if (k < 0 || k >= R * C) continue;
      const [r, c] = rcOf(k), list = ids.map(personById).filter(Boolean);
      const n = Math.max(2, Math.ceil(Math.sqrt(list.length))), sz = cs / n;
      list.forEach((pp, i) => {
        const cx = X(c) + (i % n + 0.5) * sz, cy = Y(r) + (Math.floor(i / n) + 0.5) * sz;
        out.push(`<g pointer-events="none"><circle cx="${cx}" cy="${cy}" r="${sz * 0.36}" fill="#fff" fill-opacity=".85" stroke="${pp.color}" stroke-width="1.5"/>`
          + `<text x="${cx}" y="${cy + 0.5}" text-anchor="middle" dominant-baseline="central" font-size="${sz * 0.42}" font-weight="700" fill="${pp.color}">${pp.emoji || esc(initials(pp.name))}</text></g>`);
      });
    }
    if (o.press != null) { const [r, c] = rcOf(o.press); out.push(`<rect x="${X(c) + 2}" y="${Y(r) + 2}" width="${cs - 4}" height="${cs - 4}" rx="4" fill="none" stroke="#2e7d32" stroke-width="3" pointer-events="none"><animate attributeName="stroke-opacity" from=".2" to="1" dur="${LONG_PRESS_MS}ms" fill="freeze"/></rect>`); }
    // people
    const sol = o.solution || {};
    const drawPerson = (pp, k, cls) => {
      const [r, c] = rcOf(k);
      const cx = X(c) + cs / 2, cy = Y(r) + cs / 2, rad = cs * 0.34;
      const label = pp.emoji ? pp.emoji : esc(initials(pp.name));
      const vic = pp.role === 'victim';
      const bad = o.bad && o.bad.has(pp.id);
      out.push(`<g class="token ${cls}" data-person="${pp.id}">`
        + (bad ? `<circle cx="${cx}" cy="${cy}" r="${rad + 4}" fill="none" stroke="#e53935" stroke-width="3"/>` : '')
        + `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${pp.emoji ? '#fff' : pp.color}" stroke="${vic ? '#000' : '#fff'}" stroke-width="${vic ? 3 : 2}" ${cls === 'ghost' ? 'stroke-dasharray="4 3" fill-opacity=".85"' : ''}/>`
        + `<text x="${cx}" y="${cy + 1}" text-anchor="middle" dominant-baseline="central" font-size="${pp.emoji ? rad * 1.15 : rad * 0.95}" font-weight="700" fill="#fff">${label}</text>`
        + (o.names ? `<text x="${cx}" y="${Y(r) + cs - 2}" text-anchor="middle" font-size="${Math.max(7, cs * 0.15)}" font-weight="600" fill="#111" stroke="#fff" stroke-width="2.5" paint-order="stroke">${esc(pp.name)}</text>` : '')
        + `</g>`);
    };
    for (const pp of state.people) { const k = sol[pp.id]; if (k != null && k >= 0 && k < R * C) drawPerson(pp, k, o.ghost ? 'ghost' : ''); }
    if (o.editor) out.push(previewSVG(cs, X, Y));
    out.push('</svg>');
    return { svg: out.join(''), ox, oy, w, h };
  }

  const drawKind = t => (t && typeof t.style === 'string' && t.style.startsWith('draw:') && window.MurdokuFurniture.kinds.includes(t.style.slice(5))) ? t.style.slice(5) : null;
  function typeSwatch(t, size, bw) {
    const k = drawKind(t);
    if (k) return window.MurdokuFurniture.icon(k, t.color || '#999', size);
    return `<svg width="${size}" height="${size}" viewBox="0 0 22 22"><rect x="1" y="1" width="20" height="20" rx="3" fill="${t.color}" fill-opacity="${t.style === 'fill' ? (bw ? 0.35 : 0.8) : 0.16}" stroke="${t.color}"/>${t.emoji ? `<text x="11" y="12" text-anchor="middle" dominant-baseline="central" font-size="14">${t.emoji}</text>` : ''}</svg>`;
  }
  function objectSVG(ob, t, cs, X, Y, o) {
    const dk = drawKind(t);
    if (dk) {
      const cells = ob.cells.map(rcOf).filter(([r, c]) => r < state.rows && c < state.cols);
      return `<g class="obj" data-obj="${ob.id}">${cells.length ? window.MurdokuFurniture.draw(dk, cells, state.rows, state.cols, X, Y, cs, t.color || '#999', ob.rot || 0) : ''}</g>`;
    }
    const set = new Set(ob.cells), parts = [];
    const fill = t.style === 'fill';
    const color = t.color || '#999';
    const ins = Math.max(2, cs * 0.06);
    for (const k of ob.cells) {
      const [r, c] = rcOf(k);
      if (r >= state.rows || c >= state.cols) continue;
      const has = (rr, cc) => rr >= 0 && cc >= 0 && rr < state.rows && cc < state.cols && set.has(cellK(rr, cc));
      const x0 = X(c), y0 = Y(r), x1 = x0 + cs, y1 = y0 + cs;
      const L = has(r, c - 1) ? 0 : ins, Rr = has(r, c + 1) ? 0 : ins, Tt = has(r - 1, c) ? 0 : ins, B = has(r + 1, c) ? 0 : ins;
      parts.push(`<rect x="${x0 + L}" y="${y0 + Tt}" width="${cs - L - Rr}" height="${cs - Tt - B}" fill="${color}" fill-opacity="${fill ? (o.bw ? 0.35 : 0.8) : 0.16}"/>`);
      const st = `stroke="${color}" stroke-width="${fill ? 1.5 : 2}" stroke-opacity=".9"`;
      if (!Tt) {} else parts.push(`<line x1="${x0 + L}" y1="${y0 + Tt}" x2="${x1 - Rr}" y2="${y0 + Tt}" ${st}/>`);
      if (B) parts.push(`<line x1="${x0 + L}" y1="${y1 - B}" x2="${x1 - Rr}" y2="${y1 - B}" ${st}/>`);
      if (L) parts.push(`<line x1="${x0 + L}" y1="${y0 + Tt}" x2="${x0 + L}" y2="${y1 - B}" ${st}/>`);
      if (Rr) parts.push(`<line x1="${x1 - Rr}" y1="${y0 + Tt}" x2="${x1 - Rr}" y2="${y1 - B}" ${st}/>`);
    }
    if (t.emoji) {
      const rcs = ob.cells.map(rcOf);
      const rmin = Math.min(...rcs.map(x => x[0])), rmax = Math.max(...rcs.map(x => x[0]));
      const cmin = Math.min(...rcs.map(x => x[1])), cmax = Math.max(...rcs.map(x => x[1]));
      const hh = rmax - rmin + 1, ww = cmax - cmin + 1;
      const emo = (cx, cy, size) => `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="${size}"${ob.rot ? ` transform="rotate(${ob.rot} ${cx} ${cy})"` : ''}>${t.emoji}</text>`;
      if (hh * ww === ob.cells.length && hh * ww > 1) parts.push(emo(X(cmin) + ww * cs / 2, Y(rmin) + hh * cs / 2 + cs * 0.03, Math.min(hh, ww) * cs * 0.6));
      else for (const [r, c] of rcs) parts.push(emo(X(c) + cs / 2, Y(r) + cs / 2 + cs * 0.03, cs * 0.58));
    }
    return `<g class="obj" data-obj="${ob.id}">${parts.join('')}</g>`;
  }

  function previewSVG(cs, X, Y) {
    const d = ui.drag, out = [];
    if (ui.hover && !d && ui.tool !== 'wall') {
      const [r, c] = ui.hover;
      out.push(`<rect x="${X(c) + 1}" y="${Y(r) + 1}" width="${cs - 2}" height="${cs - 2}" fill="#1565c0" fill-opacity=".08" stroke="#1565c0" stroke-opacity=".5" pointer-events="none"/>`);
    }
    if (ui.tool === 'wall' && ui.hoverEdge && !d) out.push(edgeLine(ui.hoverEdge, X, Y, '#ff7043', cs));
    if (d && d.kind === 'wall' && d.edges) for (const e of d.edges) out.push(edgeLine(e, X, Y, d.removing ? '#e53935' : '#43a047', cs));
    if (d && (d.kind === 'rect' || d.kind === 'erase')) {
      const r0 = Math.min(d.r0, d.r1), r1 = Math.max(d.r0, d.r1), c0 = Math.min(d.c0, d.c1), c1 = Math.max(d.c0, d.c1);
      out.push(`<rect x="${X(c0)}" y="${Y(r0)}" width="${(c1 - c0 + 1) * cs}" height="${(r1 - r0 + 1) * cs}" fill="${d.kind === 'erase' ? '#e53935' : '#1565c0'}" fill-opacity=".18" stroke="${d.kind === 'erase' ? '#e53935' : '#1565c0'}" stroke-width="2" stroke-dasharray="6 3" pointer-events="none"/>`);
    }
    if (d && d.kind === 'move' && (d.dr || d.dc)) {
      const ob = state.objects.find(x => x.id === d.obj);
      if (ob) for (const k of ob.cells) { const [r, c] = rcOf(k); out.push(`<rect x="${X(c + d.dc) + 2}" y="${Y(r + d.dr) + 2}" width="${cs - 4}" height="${cs - 4}" fill="#1565c0" fill-opacity=".2" stroke="#1565c0" stroke-width="2" pointer-events="none"/>`); }
    }
    if (d && (d.kind === 'person' || d.kind === 'label') && d.k != null) {
      const [r, c] = rcOf(d.k);
      out.push(`<rect x="${X(c) + 2}" y="${Y(r) + 2}" width="${cs - 4}" height="${cs - 4}" fill="none" stroke="#1565c0" stroke-width="3" pointer-events="none"/>`);
    }
    return out.join('');
  }
  function edgeLine(e, X, Y, color, cs) {
    const [t, r, c] = e.split(',').map((v, i) => i ? +v : v);
    const sw = Math.max(4, cs * 0.1);
    if (t === 'h') return `<line x1="${X(c)}" y1="${Y(r)}" x2="${X(c + 1)}" y2="${Y(r)}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" pointer-events="none"/>`;
    return `<line x1="${X(c)}" y1="${Y(r)}" x2="${X(c)}" y2="${Y(r + 1)}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" pointer-events="none"/>`;
  }

  /* ================================================================== *
   *  Render
   * ================================================================== */
  function render() {
    rebuild();
    const focus = captureFocus();
    const scroll = $('#panelBody') ? $('#panelBody').scrollTop : 0;
    renderTop(); renderTools(); renderBoard(); renderPanel();
    if ($('#panelBody')) $('#panelBody').scrollTop = scroll;
    restoreFocus(focus);
  }
  function captureFocus() {
    const el = document.activeElement;
    if (!el || !el.dataset || !el.dataset.f) return null;
    const holder = el.closest('[data-cid],[data-pid],[data-sid],[data-lid],[data-tid],[data-gid]');
    return { f: el.dataset.f, sel: holder ? Object.entries(holder.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join('') : '', start: el.selectionStart, end: el.selectionEnd, panel: !!el.closest('#panel') };
  }
  function restoreFocus(f) {
    if (!f) return;
    const root = f.panel ? $('#panel') : document;
    let el = null;
    try { el = $(`${f.sel} [data-f="${f.f}"]`, root) || $(`[data-f="${f.f}"]${f.sel}`, root); } catch (e) { /* ignore */ }
    if (!el) return;
    el.focus();
    try { if (f.start != null) el.setSelectionRange(f.start, f.end); } catch (e) { /* not a text input */ }
  }

  function renderTop() {
    $('#title').value = state.title || '';
    $('#difficulty').value = state.difficulty || 'medium';
    $('#rowsIn').value = state.rows; $('#colsIn').value = state.cols;
    $('#undoBtn').disabled = !ui.history.length; $('#redoBtn').disabled = !ui.future.length;
  }

  /* ================================================================== *
   *  Solve mode (a human fills in the board; nothing is solved for them)
   * ================================================================== */
  // groups and their members, in the order they first appear in the People tab
  function groupList() {
    const m = new Map();
    for (const p of state.people) for (const g of (p.groups || [])) { if (!m.has(g)) m.set(g, []); m.get(g).push(p.name); }
    const plural = g => /s$/i.test(g) ? g : /[^aeiou]y$/i.test(g) ? g.slice(0, -1) + 'ies' : g + 's';
    return [...m].map(([g, names]) => ({ name: plural(g), names }));
  }
  function whoIsWhoHTML(note, cls) {
    const gl = groupList();
    if (!gl.length) return '';
    return `<div class="${cls}"><div class="lgt">Who is who</div>${gl.map(g => `<div class="wiw"><b>${esc(g.name)}:</b> ${g.names.map(esc).join(', ')}</div>`).join('')}${note ? `<div class="wiw note">${esc(note)}</div>` : ''}</div>`;
  }
  function playInfo() {
    const pos = {}, rows = new Map(), cols = new Map(), bad = new Set(), shade = new Set();
    for (const p of state.people) {
      const k = state.play.pos[p.id];
      if (k == null || k < 0 || k >= state.rows * state.cols) continue;
      pos[p.id] = k;
      const [r, c] = rcOf(k);
      if (rows.has(r)) { bad.add(p.id); bad.add(rows.get(r)); } else rows.set(r, p.id);
      if (cols.has(c)) { bad.add(p.id); bad.add(cols.get(c)); } else cols.set(c, p.id);
      if (W.blocked[k]) bad.add(p.id);
    }
    const occupied = new Set(Object.values(pos));
    for (let k = 0; k < state.rows * state.cols; k++) {
      const [r, c] = rcOf(k);
      if (!occupied.has(k) && (rows.has(r) || cols.has(c))) shade.add(k);
    }
    return { pos, bad, shade, placed: Object.keys(pos).length };
  }
  function playChange(fn) {
    ui.playHist.push(JSON.stringify(state.play));
    if (ui.playHist.length > 300) ui.playHist.shift();
    fn(); save(); renderBoard(); renderTools(); renderPanel();
  }
  function playUndo() {
    if (!ui.playHist.length) { toast('Nothing to undo'); return; }
    state.play = JSON.parse(ui.playHist.pop()); save(); renderBoard(); renderTools(); renderPanel();
  }
  var LONG_PRESS_MS = 450;
  function playDown(k, e) {
    if (ui.press) clearTimeout(ui.press.timer);
    const pen = ui.pen;
    if (e.shiftKey && personById(pen)) { playPlace(pen, k); return; }       // desktop shortcut
    if (!personById(pen)) { playClick(k); return; }
    ui.press = { k, timer: setTimeout(() => { const p = ui.press; ui.press = null; ui.lastLong = Date.now(); if (p) playPlace(pen, k); }, LONG_PRESS_MS) };
    renderBoard();
  }
  function playUp() {
    const p = ui.press; if (!p) return;
    clearTimeout(p.timer); ui.press = null;
    playPencil(ui.pen, p.k);
  }
  function eraseCell(k) {             // inside playChange: everything on square k
    const who = state.people.find(p => state.play.pos[p.id] === k);
    if (who) unplace(who.id);
    state.play.marks = state.play.marks.filter(x => x !== k);
    delete state.play.pencil[k];
  }
  function unplace(pid) {             // inside playChange: remove a person and the ✕ their placement added
    const auto = new Set(state.play.auto[pid] || []);
    delete state.play.pos[pid]; delete state.play.auto[pid];
    const stillAuto = new Set(Object.values(state.play.auto).flat());
    state.play.marks = state.play.marks.filter(x => !auto.has(x) || stillAuto.has(x));
  }
  function playErase(k) {
    const has = state.people.some(p => state.play.pos[p.id] === k) || state.play.marks.includes(k) || (state.play.pencil[k] || []).length;
    if (has) playChange(() => eraseCell(k));
  }
  function playClick(k) {             // cross-out pen / eraser
    if (ui.pen === 'erase') { playErase(k); return; }
    const who = state.people.find(p => state.play.pos[p.id] === k);
    if (who) { toast(who.name + ' stands here — use the eraser or right-click to clear the square'); return; }
    playChange(() => {
      const m = state.play.marks;
      if (m.includes(k)) state.play.marks = m.filter(x => x !== k);
      else { state.play.marks = [...m, k]; delete state.play.pencil[k]; }
    });
  }
  function playPencil(pid, k) {       // short click with a person: toggle their pencil mark
    const who = state.people.find(p => state.play.pos[p.id] === k);
    if (who) { if (who.id === pid) toast('Press and hold to take ' + who.name + ' off the square'); return; }
    if (state.play.marks.includes(k)) { toast('Crossed out — clear the ✕ first'); return; }
    if (W.blocked[k]) { toast('That square cannot be occupied'); return; }
    playChange(() => {
      const list = state.play.pencil[k] || [];
      const next = list.includes(pid) ? list.filter(x => x !== pid) : [...list, pid];
      if (next.length) state.play.pencil[k] = next; else delete state.play.pencil[k];
    });
  }
  function playPlace(pid, k) {        // long press: place the person, clean up, cross out row and column
    const p = personById(pid); if (!p) return;
    if (state.play.pos[pid] === k) { playChange(() => unplace(pid)); return; }
    if (W.blocked[k]) { toast('That square cannot be occupied'); renderBoard(); return; }
    playChange(() => {
      const other = state.people.find(q => state.play.pos[q.id] === k);
      if (other) unplace(other.id);
      if (state.play.pos[pid] != null) unplace(pid);
      for (const key of Object.keys(state.play.pencil)) {          // the person's pencil marks go away
        const l = state.play.pencil[key].filter(x => x !== pid);
        if (l.length) state.play.pencil[key] = l; else delete state.play.pencil[key];
      }
      delete state.play.pencil[k];
      state.play.marks = state.play.marks.filter(x => x !== k);
      state.play.pos[pid] = k;
      const [r, c] = rcOf(k), added = [], occupied = new Set(Object.values(state.play.pos));
      for (let kk = 0; kk < state.rows * state.cols; kk++) {
        const [rr, cc] = rcOf(kk);
        if (kk === k || (rr !== r && cc !== c) || occupied.has(kk) || W.blocked[kk]) continue;
        if (!state.play.marks.includes(kk)) { state.play.marks.push(kk); added.push(kk); }
        delete state.play.pencil[kk];
      }
      state.play.auto[pid] = added;
    });
  }
  function playStatuses() {
    try { return Core.evaluateRules(W, Core.posFromSolution(W, playInfo().pos)); } catch (e) { return new Map(); }
  }
  function playCheckAgainstSolution() {
    const ids = state.people.filter(p => state.solution[p.id] != null);
    if (ids.length < state.people.length) { toast('Place everyone in the intended solution (editing mode) to compare', 'warn'); return; }
    let right = 0, wrong = [], open = 0;
    for (const p of state.people) {
      const k = state.play.pos[p.id];
      if (k == null) open++; else if (k === state.solution[p.id]) right++; else wrong.push(p.name);
    }
    toast(`${right} correct, ${wrong.length} wrong${wrong.length ? ' (' + wrong.join(', ') + ')' : ''}, ${open} still open`, wrong.length ? 'warn' : 'ok');
  }
  function renderPlayTools() {
    const pl = playInfo();
    const chip = (id, inner, title) => `<div class="chip ${ui.pen === id ? 'sel' : ''}" data-pen="${id}" title="${esc(title)}">${inner}</div>`;
    const ppl = state.people.map((p, i) => chip(p.id, `<span class="av" style="background:${p.emoji ? '#fff' : p.color}">${p.emoji || esc(initials(p.name))}</span>${esc(p.name)}${p.role === 'victim' ? ' ☠' : ''}${pl.pos[p.id] != null ? ' <span class="dim">✓</span>' : ''}`, (i < 9 ? 'Key ' + (i + 1) + ' — ' : '') + 'click a square to place ' + p.name)).join('');
    $('#toolHint').textContent = 'Pick a person (or keys 1–9). Click a square for a pencil mark; press and hold (or Shift-click) to place them — that clears their pencil marks and crosses out the rest of the row and column. ✕ (key X) crosses out a square. Right-click clears a square. ⌘Z undoes.';
    $('#selBar').innerHTML = '';
    $('#palette').innerHTML = `<div class="pal-h">Pen</div><div class="chips">${chip('mark', '<span class="sw" style="border-color:#c62828;color:#c62828">✕</span>Cross out', 'Key X')}${chip('erase', '<span class="sw" style="border-color:#888">⌫</span>Eraser', 'Key E')}</div>`
      + `<div class="pal-h">People</div><div class="chips">${ppl || '<div class="hint">No people yet.</div>'}</div>`
      + `<div class="actions"><button data-pact="undo" ${ui.playHist.length ? '' : 'disabled'}>↶ Undo</button> <button data-pact="clear" class="ghost">Clear board</button></div>`;
  }
  function panelPlay() {
    const pl = playInfo(), st = ui.playCheck ? playStatuses() : null;
    const icon = id => {
      if (!st) return '';
      const v = st.get(id);
      if (v && v.error) return '<span class="st st-err">⚠</span>';
      return v === true ? '<span class="st st-ok">✓</span>' : v === false ? '<span class="st st-bad">✗</span>' : '<span class="st st-unk">·</span>';
    };
    const victim = state.people.find(p => p.role === 'victim');
    const intro = state.intro ? esc(state.intro) : `${victim && culprit() === 'murderer' ? esc(victim.name) + ' was murdered! ' : ''}Can you find out who did it?`;
    const rules = [`<li>Exactly one person per row and per column.</li>`, `<li>“Beside” means directly left, right, above or below — and in the same area.</li>`];
    if (state.settings.murderRule && victim) rules.push(`<li>${icon('builtin:murder')}<b>The ${esc(culprit())} was alone with the victim, in the same area.</b></li>`);
    for (const r of state.rules.filter(r => r.enabled !== false && r.text)) rules.push(`<li>${icon(r.id)}${esc(r.text)}</li>`);
    const cards = state.people.map(p => {
      const pr = pron(p.gender), vic = p.role === 'victim', placedHere = pl.pos[p.id] != null;
      const lines = (p.clues || []).filter(c => c.enabled !== false && c.text).map(c => `<div class="pl">${icon(c.id)}${esc(c.text)}</div>`);
      if (vic) lines.unshift(`<div class="pl"><b>The victim.</b>${state.settings.murderRule && state.settings.victimLine !== false ? ' ' + pr.He + ' ' + pr.was + ' alone with the ' + esc(culprit()) + '.' : ''}</div>`);
      return `<div class="card pcard ${ui.pen === p.id ? 'sel' : ''} ${pl.bad.has(p.id) ? 'bad' : ''}" data-pen="${p.id}" title="Click to pick ${esc(p.name)} as the pen">
        <div class="pchead"><span class="av" style="background:${p.emoji ? '#fff' : p.color}">${p.emoji || esc(initials(p.name))}</span><b>${esc(p.name)}</b>${placedHere ? ' <span class="dim small">placed</span>' : ''}</div>${lines.join('')}</div>`;
    }).join('');
    let verdict = '';
    if (pl.placed === state.people.length && state.people.length) {
      const all = playStatuses(), broken = [...all.values()].some(v => v === false || (v && v.error));
      verdict = pl.bad.size ? '<div class="banner bad">Two people share a row or column (red rings).</div>'
        : broken ? '<div class="banner warn">Everyone is placed, but at least one clue is not satisfied.</div>'
        : `<div class="banner ok">Everyone is placed and every clue holds. The ${esc(culprit())} is ${(() => { const m = Core.murdererOf(W, Core.posFromSolution(W, pl.pos)); return m >= 0 ? '<b>' + esc(state.people[m].name) + '</b>' : 'nobody?'; })()}.</div>`;
    } else if (pl.bad.size) verdict = '<div class="banner bad">Two people share a row or column (red rings).</div>';
    return `<div class="card"><div class="ctitle">${esc(state.title || 'Solve mode')}</div>
        <p class="small">${intro}</p>
        <ul class="small playrules">${rules.join('')}</ul>
        ${state.print && state.print.groups ? whoIsWhoHTML(state.print.groupsNote, 'small playwiw') : ''}
        <div class="small dim">Placed ${pl.placed} of ${state.people.length}${ui.player ? ' · your progress is saved in this browser' : ' · your entries are kept separately from the intended solution'}.</div>
        <label class="chk small"><input type="checkbox" data-pact="toggleShade" ${ui.playShade ? 'checked' : ''}> grey out filled rows and columns</label>
        ${ui.player ? '' : `<label class="chk small"><input type="checkbox" data-pact="toggleCheck" ${ui.playCheck ? 'checked' : ''}> show which clues my entries satisfy (✓ ✗ ·)</label>
        <div class="actions"><button data-pact="check" class="ghost">Compare with intended solution</button> <button data-pact="useAsSolution" class="ghost" title="Copy your entries into the editor's intended solution">Use my entries as intended solution</button></div>`}
        ${verdict}</div>${cards}`;
  }

  function renderTools() {
    document.body.classList.toggle('playing', ui.play);
    $('#playBtn').textContent = ui.play ? '✎ Back to editing' : '▶ Solve mode';
    if (ui.play) { renderPlayTools(); return; }
    $$('.tool').forEach(b => b.classList.toggle('active', b.dataset.tool === ui.tool));
    const occ = state.objectTypes.filter(t => !t.blocking), blk = state.objectTypes.filter(t => t.blocking);
    const chip = t => `<div class="chip type-chip ${ui.typeId === t.id ? 'sel' : ''}" draggable="true" data-type="${t.id}" title="${esc(t.name)} — click to draw (drag a rectangle on the grid), or drag onto a square">`
      + (drawKind(t) ? `<span class="sw drawn">${typeSwatch(t, 20)}</span>` : `<span class="sw" style="background:${t.style === 'fill' ? t.color : 'transparent'};border-color:${t.color}">${t.emoji || ''}</span>`) + `${esc(t.name)}</div>`;
    const ppl = state.people.map(p => {
      const placed = state.solution[p.id] != null;
      return `<div class="chip person-chip ${ui.personId === p.id ? 'sel' : ''} ${placed ? 'placed' : ''}" draggable="true" data-person="${p.id}" title="Drag onto the grid to place ${esc(p.name)} in your intended solution">`
        + `<span class="av" style="background:${p.emoji ? '#fff' : p.color}">${p.emoji || esc(initials(p.name))}</span>${esc(p.name)}${p.role === 'victim' ? ' ☠' : ''}</div>`;
    }).join('') || '<div class="hint">Add people in the People tab.</div>';
    $('#palette').innerHTML =
      `<div class="pal-h">People (intended solution)</div><div class="chips">${ppl}</div>`
      + `<div class="pal-h">Can be occupied</div><div class="chips">${occ.map(chip).join('')}</div>`
      + `<div class="pal-h">Cannot be occupied</div><div class="chips">${blk.map(chip).join('')}</div>`;
    const hints = {
      select: 'Click an object to select it, drag to move it. Drag people & area labels. Double-click a square to rename its area. R turns the selection by 90°, Del removes it.',
      wall: 'Click near a grid line to toggle one wall segment. Drag from corner to corner to draw (or erase) a straight wall. Areas are recognised automatically.',
      object: 'Choose an object, then drag a rectangle on the grid. Hold Shift to add squares to the selected object (L-shapes). Or drag a chip onto a square. Placing over furniture replaces it; carpets stay underneath.',
      erase: 'Click or drag a rectangle to remove objects and people from squares.',
      person: 'Choose a person, then click a square to place them in your intended solution. Right-click a token to remove it.'
    };
    $('#toolHint').textContent = ui.pick ? 'Picking squares for set “' + (ui.pick.name || '') + '”: click squares to toggle, then press Done in the Sets tab.' : hints[ui.tool] || '';
  }

  function boardCellSize() {
    const el = $('#boardWrap');
    const wv = el.clientWidth - 30, hv = el.clientHeight - 30;
    return Math.max(22, Math.min(84, Math.floor(Math.min(wv / (state.cols + 0.6), hv / (state.rows + 0.6)))));
  }
  let boardGeom = null;
  function renderBoard() {
    if (!W) rebuild();
    const cs = boardCellSize();
    let solMap = state.solution, ghost = false;
    if (ui.showSol && ui.solver && ui.solver.res && ui.solver.res.solutions.length) {
      const s = ui.solver.res.solutions[Math.min(ui.solIdx, ui.solver.res.solutions.length - 1)];
      solMap = {}; state.people.forEach((p, i) => { if (s[i] >= 0) solMap[p.id] = s[i]; });
      ghost = true;
    }
    if (ui.play) {
      const pl = playInfo();
      const b2 = boardSVG({ cs, editor: false, solution: pl.pos, names: false, marks: state.play.marks, pencil: state.play.pencil, press: ui.press ? ui.press.k : null, shadeRows: ui.playShade ? pl.shade : null, bad: pl.bad, showCoords: true });
      boardGeom = { cs, ox: b2.ox, oy: b2.oy };
      $('#board').innerHTML = b2.svg;
      $('#board').className = 'tool-play';
      renderStatus();
      return;
    }
    const b = boardSVG({ cs, editor: true, solution: solMap, ghost, names: false });
    boardGeom = { cs, ox: b.ox, oy: b.oy };
    $('#board').innerHTML = b.svg;
    const selOb = ui.selObj && state.objects.find(x => x.id === ui.selObj), sb = $('#selBar');
    if (sb) sb.innerHTML = selOb ? `<b>${esc((typeById(selOb.type) || {}).name || 'Object')}</b> selected <button data-sel="rotate" title="Turn by 90° (R)">⟳ Turn 90°</button> <button data-sel="delete" class="ghost" title="Delete (Del)">🗑</button>` : '';
    $('#board').className = 'tool-' + ui.tool;
    renderStatus();
  }
  function renderStatus() {
    let s = '';
    if (ui.hover) {
      const [r, c] = ui.hover, k = cellK(r, c);
      s = `Row ${r + 1}, column ${c + 1} · ${roomName(W.roomOf[k])}`;
      const obs = objectsAt(k).map(o => typeById(o.type)).filter(Boolean).map(t => t.name);
      if (obs.length) s += ' · ' + obs.join(', ');
      if (W.blocked[k]) s += ' (cannot be occupied)';
      const pp = personAt(k); if (pp) s += ' · ' + pp.name;
    }
    if (ui.play) { const pl = playInfo(); $('#status').innerHTML = esc(s) + ` <span class="dim">· placed ${pl.placed}/${state.people.length}</span>`; return; }
    const n = state.people.length;
    const warn = [];
    if (n && (n !== state.rows || n !== state.cols)) warn.push(`${n} people on a ${state.rows}×${state.cols} grid`);
    if (ui.showSol && ui.solver && ui.solver.res && ui.solver.res.solutions.length) warn.push('showing solver solution ' + (ui.solIdx + 1));
    $('#status').innerHTML = esc(s) + (warn.length ? ` <span class="warn-inline">${esc(warn.join(' · '))}</span>` : '');
  }

  /* ================================================================== *
   *  Board interaction
   * ================================================================== */
  function evtGrid(e) {
    const svg = $('#board svg'); if (!svg || !boardGeom) return null;
    const rect = svg.getBoundingClientRect();
    const gx = (e.clientX - rect.left - boardGeom.ox) / boardGeom.cs;
    const gy = (e.clientY - rect.top - boardGeom.oy) / boardGeom.cs;
    const c = Math.floor(gx), r = Math.floor(gy);
    const inside = r >= 0 && c >= 0 && r < state.rows && c < state.cols;
    return { gx, gy, r, c, inside, k: inside ? cellK(r, c) : -1 };
  }
  function nearestEdge(g) {
    const R = state.rows, C = state.cols;
    const r = Math.min(R - 1, Math.max(0, g.r)), c = Math.min(C - 1, Math.max(0, g.c));
    const fx = g.gx - c, fy = g.gy - r;
    const cand = [];
    if (r > 0) cand.push([fy, 'h,' + r + ',' + c]);
    if (r + 1 < R) cand.push([1 - fy, 'h,' + (r + 1) + ',' + c]);
    if (c > 0) cand.push([fx, 'v,' + r + ',' + c]);
    if (c + 1 < C) cand.push([1 - fx, 'v,' + r + ',' + (c + 1)]);
    cand.sort((a, b) => a[0] - b[0]);
    return cand.length && cand[0][0] < 0.35 ? cand[0][1] : null;
  }
  function lineEdges(v0, v1) {
    const R = state.rows, C = state.cols, edges = [];
    const dr = v1[0] - v0[0], dc = v1[1] - v0[1];
    if (Math.abs(dc) >= Math.abs(dr)) {
      const row = v0[0]; if (row <= 0 || row >= R) return edges;
      const a = Math.max(0, Math.min(v0[1], v1[1])), b = Math.min(C, Math.max(v0[1], v1[1]));
      for (let c = a; c < b; c++) edges.push('h,' + row + ',' + c);
    } else {
      const col = v0[1]; if (col <= 0 || col >= C) return edges;
      const a = Math.max(0, Math.min(v0[0], v1[0])), b = Math.min(R, Math.max(v0[0], v1[0]));
      for (let r = a; r < b; r++) edges.push('v,' + r + ',' + col);
    }
    return edges;
  }

  function topObjectAt(k) {
    const obs = objectsAt(k);
    if (!obs.length) return null;
    const icon = obs.filter(o => { const st = (typeById(o.type) || {}).style; return st !== 'fill' && st !== 'draw:carpet'; });
    return (icon.length ? icon : obs)[(icon.length ? icon : obs).length - 1];
  }

  function onBoardDown(e) {
    if (e.button === 2) return;
    const g = evtGrid(e); if (!g) return;
    if (ui.play) { if (g.inside) playDown(g.k, e); return; }
    const tgt = e.target;
    const tokenEl = tgt.closest && tgt.closest('[data-person]');
    const labelEl = tgt.closest && tgt.closest('[data-label]');
    $('#board').setPointerCapture(e.pointerId);
    if (ui.pick) {
      if (g.inside) { const s = ui.pick.cells; s.has(g.k) ? s.delete(g.k) : s.add(g.k); renderBoard(); }
      return;
    }
    if (ui.tool === 'wall') {
      ui.drag = { kind: 'wall', sx: g.gx, sy: g.gy, v0: [Math.round(g.gy), Math.round(g.gx)], click: nearestEdge(g), edges: null };
      return;
    }
    if (ui.tool !== 'erase' && tokenEl && !ui.showSol) { ui.drag = { kind: 'person', pid: tokenEl.dataset.person, k: g.k }; return; }
    if (ui.tool === 'select' && labelEl) { ui.drag = { kind: 'label', lid: labelEl.dataset.label, k: g.k }; return; }
    if (!g.inside) return;
    if (ui.tool === 'select') {
      const ob = topObjectAt(g.k);
      ui.selObj = ob ? ob.id : null;
      if (ob) ui.drag = { kind: 'move', obj: ob.id, r0: g.r, c0: g.c, dr: 0, dc: 0 };
      renderBoard();
    } else if (ui.tool === 'object') {
      if (!typeById(ui.typeId)) { toast('Choose an object type in the palette first'); return; }
      ui.drag = { kind: 'rect', r0: g.r, c0: g.c, r1: g.r, c1: g.c, add: e.shiftKey };
      renderBoard();
    } else if (ui.tool === 'erase') {
      ui.drag = { kind: 'erase', r0: g.r, c0: g.c, r1: g.r, c1: g.c };
      renderBoard();
    } else if (ui.tool === 'person') {
      if (!ui.personId) { toast('Choose a person in the palette first'); return; }
      placePerson(ui.personId, g.k);
    }
  }
  function onBoardMove(e) {
    const g = evtGrid(e); if (!g) return;
    if (ui.play && ui.press && (!g.inside || g.k !== ui.press.k)) { clearTimeout(ui.press.timer); ui.press = null; renderBoard(); }
    const prevHover = ui.hover ? ui.hover.join() : '';
    ui.hover = g.inside ? [g.r, g.c] : null;
    const d = ui.drag;
    let redraw = (ui.hover ? ui.hover.join() : '') !== prevHover;
    if (ui.tool === 'wall' && !d) { const he = g.inside ? nearestEdge(g) : null; if (he !== ui.hoverEdge) { ui.hoverEdge = he; redraw = true; } }
    if (d) {
      redraw = true;
      if (d.kind === 'wall') {
        if (Math.hypot(g.gx - d.sx, g.gy - d.sy) > 0.45) {
          const v1 = [Math.round(g.gy), Math.round(g.gx)];
          d.edges = lineEdges(d.v0, v1);
          const ws = new Set(state.walls);
          d.removing = d.edges.length > 0 && d.edges.every(x => ws.has(x));
        } else d.edges = null;
      } else if (d.kind === 'rect' || d.kind === 'erase') {
        d.r1 = Math.min(state.rows - 1, Math.max(0, g.r)); d.c1 = Math.min(state.cols - 1, Math.max(0, g.c));
      } else if (d.kind === 'move') {
        d.dr = g.r - d.r0; d.dc = g.c - d.c0;
      } else if (d.kind === 'person' || d.kind === 'label') {
        d.k = g.inside ? g.k : null;
      }
    }
    if (redraw) renderBoard(); else renderStatus();
  }
  function onBoardUp(e) {
    if (ui.play) { playUp(); return; }
    const d = ui.drag; ui.drag = null;
    if (!d) return;
    if (d.kind === 'wall') {
      if (d.edges && d.edges.length) {
        const rm = d.removing;
        mutate(() => {
          const ws = new Set(state.walls);
          d.edges.forEach(x => rm ? ws.delete(x) : ws.add(x));
          state.walls = [...ws];
        });
      } else if (d.click) {
        mutate(() => {
          const ws = new Set(state.walls);
          ws.has(d.click) ? ws.delete(d.click) : ws.add(d.click);
          state.walls = [...ws];
        });
      } else renderBoard();
    } else if (d.kind === 'rect') {
      const cells = rectCells(d);
      addObjectCells(ui.typeId, cells, d.add);
    } else if (d.kind === 'erase') {
      const cells = new Set(rectCells(d));
      mutate(() => {
        state.objects.forEach(o => { o.cells = o.cells.filter(k => !cells.has(k)); });
        state.objects = state.objects.filter(o => o.cells.length);
        for (const p of state.people) if (cells.has(state.solution[p.id])) delete state.solution[p.id];
      });
    } else if (d.kind === 'move') {
      if (!d.dr && !d.dc) { renderBoard(); return; }
      const ob = state.objects.find(x => x.id === d.obj);
      if (!ob) return;
      const moved = ob.cells.map(k => { const [r, c] = rcOf(k); return [r + d.dr, c + d.dc]; });
      if (moved.some(([r, c]) => r < 0 || c < 0 || r >= state.rows || c >= state.cols)) { toast('That would move the object off the grid'); renderBoard(); return; }
      const t = typeById(ob.type);
      const ks = moved.map(([r, c]) => cellK(r, c));
      if (t.blocking && ks.some(k => state.objects.some(o => o !== ob && o.cells.includes(k) && typeById(o.type).blocking))) { toast('Overlaps another blocking object'); renderBoard(); return; }
      mutate(() => { ob.cells = ks; });
    } else if (d.kind === 'person') {
      if (d.k == null) { mutate(() => { delete state.solution[d.pid]; }); return; }
      placePerson(d.pid, d.k);
    } else if (d.kind === 'label') {
      if (d.k == null) { renderBoard(); return; }
      const L = state.roomLabels.find(x => x.id === d.lid);
      const [r, c] = rcOf(d.k);
      if (L && (L.r !== r || L.c !== c)) {
        const target = W.roomOf[d.k], oldRoom = W.roomOf[cellK(L.r, L.c)];
        if (target !== oldRoom) {
          // dropping a label into another area: swap labels so that every area keeps one
          const other = W.rooms[target].label;
          mutate(() => { if (other) { const o2 = state.roomLabels.find(x => x.id === other.id); o2.r = L.r; o2.c = L.c; } L.r = r; L.c = c; });
        } else mutate(() => { L.r = r; L.c = c; });
      } else renderBoard();
    }
  }
  const rectCells = d => {
    const out = [];
    for (let r = Math.min(d.r0, d.r1); r <= Math.max(d.r0, d.r1); r++)
      for (let c = Math.min(d.c0, d.c1); c <= Math.max(d.c0, d.c1); c++) out.push(cellK(r, c));
    return out;
  };
  // floor coverings (carpets, sand, …) lie under furniture; everything else is furniture
  const isFloor = t => !!t && (t.style === 'fill' || t.style === 'draw:carpet') && !t.blocking;
  function addObjectCells(typeId, cells, addToSelected) {
    const t = typeById(typeId); if (!t) return;
    const sel = state.objects.find(o => o.id === ui.selObj);
    const keepSel = addToSelected && sel && sel.type === typeId;
    const cellSet = new Set(cells);
    // objects in the same layer that the new one covers are replaced (whole object)
    const replaced = state.objects.filter(o => !(keepSel && o === sel) && o.cells.some(k => cellSet.has(k))
      && (isFloor(typeById(o.type)) === isFloor(t) || (t.blocking && (typeById(o.type) || {}).blocking)));
    mutate(() => {
      if (replaced.length) state.objects = state.objects.filter(o => !replaced.includes(o));
      if (keepSel) sel.cells = [...new Set([...sel.cells, ...cells])];
      else { const ob = { id: uid('o'), type: typeId, cells: [...cells] }; state.objects.push(ob); ui.selObj = ob.id; }
      if (t.blocking) for (const p of state.people) if (cellSet.has(state.solution[p.id])) delete state.solution[p.id];
    });
    if (replaced.length) toast('Replaced ' + replaced.map(o => (typeById(o.type) || {}).name || 'object').join(', '));
  }
  // turn an object by 90° clockwise around the centre of its bounding box (footprint + drawing)
  function rotateObject(id) {
    const ob = state.objects.find(x => x.id === id); if (!ob) return;
    const t = typeById(ob.type);
    const rc = ob.cells.map(rcOf);
    const rmin = Math.min(...rc.map(x => x[0])), rmax = Math.max(...rc.map(x => x[0]));
    const cmin = Math.min(...rc.map(x => x[1])), cmax = Math.max(...rc.map(x => x[1]));
    const h = rmax - rmin + 1, w = cmax - cmin + 1;
    let r0 = rmin + Math.floor((h - w) / 2), c0 = cmin + Math.floor((w - h) / 2);   // new box is w tall, h wide
    r0 = Math.max(0, Math.min(state.rows - w, r0)); c0 = Math.max(0, Math.min(state.cols - h, c0));
    if (w > state.rows || h > state.cols) { toast('Not enough room on the grid to turn it'); return; }
    const ks = rc.map(([r, c]) => cellK(r0 + (c - cmin), c0 + (rmax - r)));
    if (t && t.blocking && ks.some(k => state.objects.some(o => o !== ob && o.cells.includes(k) && (typeById(o.type) || {}).blocking))) { toast('Turning it would overlap another blocking object'); return; }
    mutate(() => {
      ob.cells = ks; ob.rot = ((ob.rot || 0) + 90) % 360;
      if (t && t.blocking) for (const p of state.people) if (ks.includes(state.solution[p.id])) delete state.solution[p.id];
    });
  }
  function placePerson(pid, k) {
    if (isBlocked(k)) { toast('That square cannot be occupied'); renderBoard(); return; }
    mutate(() => {
      for (const p of state.people) if (p.id !== pid && state.solution[p.id] === k) delete state.solution[p.id];
      state.solution[pid] = k;
    });
  }

  /* ================================================================== *
   *  Panel
   * ================================================================== */
  const TABS = [['people', 'People & clues'], ['rules', 'Global rules'], ['sets', 'Sets'], ['rooms', 'Areas'], ['objects', 'Objects'], ['solver', 'Solver']];
  function renderPanel() {
    if (ui.play) { $('#tabs').innerHTML = ''; $('#panelBody').innerHTML = panelPlay(); return; }
    $('#tabs').innerHTML = TABS.map(([id, nm]) => `<button class="tab ${ui.tab === id ? 'active' : ''}" data-tab="${id}">${nm}${id === 'solver' ? solverBadge() : ''}</button>`).join('');
    const body = { people: panelPeople, rules: panelRules, sets: panelSets, rooms: panelRooms, objects: panelObjects, solver: panelSolver }[ui.tab]();
    $('#panelBody').innerHTML = body;
  }
  function solverBadge() {
    const s = ui.solver;
    if (!s || !s.res) return '';
    const n = s.res.solutions.length;
    if (s.stale) return ' <span class="badge stale">?</span>';
    if (s.res.aborted) return ' <span class="badge warn">…</span>';
    return n === 1 ? ' <span class="badge ok">1</span>' : n === 0 ? ' <span class="badge bad">0</span>' : ' <span class="badge warn">' + n + (s.res.solutions.length >= s.limit ? '+' : '') + '</span>';
  }

  function statusIcon(id) {
    const st = ui.statuses.get(id);
    if (st && st.error) return `<span class="st st-err" title="${esc(st.error)}">⚠</span>`;
    if (st === true) return '<span class="st st-ok" title="Satisfied by your intended solution">✓</span>';
    if (st === false) return '<span class="st st-bad" title="Violated by your intended solution">✗</span>';
    return '<span class="st st-unk" title="Not decided yet — place all people (intended solution) to check">·</span>';
  }
  function mathPreview(src, id) {
    const st = ui.statuses.get(id);
    try {
      const ast = Core.parse(src);
      const pre = Core.pretty(ast);
      const err = st && st.error ? `<div class="err">${esc(st.error)}</div>` : '';
      return `<div class="pretty">${esc(pre)}</div>${err}`;
    } catch (e) {
      const pos = e.pos != null ? e.pos : src.length;
      return `<div class="err">${esc(e.message)}<br><code>${esc(src.slice(0, pos))}<span class="errpos">${esc(src.slice(pos, pos + 1) || ' ')}</span>${esc(src.slice(pos + 1))}</code></div>`;
    }
  }
  function clueRow(cl, owner) {
    return `<div class="clue ${cl.enabled === false ? 'disabled' : ''}" data-cid="${cl.id}" data-owner="${owner}">
      <div class="cl-top">${statusIcon(cl.id)}
        <input type="checkbox" data-f="enabled" ${cl.enabled !== false ? 'checked' : ''} title="Use this rule (uncheck to test without it)">
        <textarea data-f="text" rows="1" placeholder="Human text, as printed on the puzzle">${esc(cl.text)}</textarea>
        <button class="icon" data-act="dupClue" title="Duplicate">⧉</button>
        <button class="icon" data-act="delClue" title="Delete">✕</button>
      </div>
      <div class="cl-math"><span class="mlabel">math</span><input class="math" data-f="math" value="${esc(cl.math)}" spellcheck="false" placeholder="e.g. row(Anna) = row(Bob) − 1"></div>
      <div class="cl-prev">${mathPreview(cl.math || '', cl.id)}</div>
    </div>`;
  }

  function panelPeople() {
    const n = state.people.length;
    const hint = n !== state.rows || n !== state.cols
      ? `<div class="note warn">Murdoku puts exactly one person in every row and column, so a ${state.rows}×${state.cols} grid wants ${Math.min(state.rows, state.cols)} people (you have ${n}).</div>` : '';
    const cards = state.people.map(p => {
      const col = ui.collapsed[p.id];
      const k = state.solution[p.id];
      const where = k != null ? `square (${rcOf(k)[0] + 1}, ${rcOf(k)[1] + 1}) · ${esc(roomName(W.roomOf[k]))}` : 'not placed';
      const vic = p.role === 'victim';
      const murderLine = vic && state.settings.murderRule
        ? `<div class="clue builtin"><div class="cl-top">${statusIcon('builtin:murder')}<span class="fixed">The Victim. ${pron(p.gender).He} ${pron(p.gender).was} alone with the ${esc(culprit())}.</span></div><div class="cl-prev"><div class="pretty">|{p ∈ P : p ∈ room(Victim)}| = 2</div></div></div>` : '';
      return `<div class="card person ${vic ? 'victim' : ''}" data-pid="${p.id}">
        <div class="phead">
          <span class="av" style="background:${p.emoji ? '#fff' : p.color}">${p.emoji || esc(initials(p.name))}</span>
          <input class="pname" data-f="name" value="${esc(p.name)}" title="Name (also its identifier in rules: ${esc(Core.ident(p.name))})">
          <select data-f="gender" title="Pronoun / gender (sets M and W)"><option value="m" ${p.gender === 'm' ? 'selected' : ''}>He</option><option value="f" ${p.gender === 'f' ? 'selected' : ''}>She</option><option value="x" ${p.gender === 'x' ? 'selected' : ''}>They</option></select>
          <select data-f="role"><option value="suspect" ${!vic ? 'selected' : ''}>Suspect</option><option value="victim" ${vic ? 'selected' : ''}>Victim ☠</option></select>
          <button class="icon" data-act="collapse" title="Collapse">${col ? '▸' : '▾'}</button>
          <button class="icon" data-act="delPerson" title="Delete person">🗑</button>
        </div>
        ${col ? '' : `<div class="pmeta">
          <label>Emoji <input data-f="emoji" value="${esc(p.emoji || '')}" class="tiny" placeholder="🎅"></label>
          <label>Colour <input type="color" data-f="color" value="${p.color}"></label>
          <label class="grow">Groups <input data-f="groups" value="${esc((p.groups || []).join(', '))}" placeholder="e.g. Elf, Management"></label>
          <span class="where" title="Intended solution">📍 ${where}</span>
        </div>
        <div class="clues">${murderLine}${(p.clues || []).map(cl => clueRow(cl, p.id)).join('')}</div>
        <div class="actions"><button data-act="addClue">＋ Clue from template</button> <button data-act="addBlankClue" class="ghost">＋ Blank clue</button></div>`}
      </div>`;
    }).join('');
    return `${symbolBar()}${hint}
      <div class="actions top"><button data-act="addPerson" class="primary">＋ Add person</button>
      <button data-act="collapseAll" class="ghost">Collapse all</button><button data-act="expandAll" class="ghost">Expand all</button></div>
      ${cards || '<div class="empty">No people yet. A classic Murdoku has one person per row and column — one of them is the victim.</div>'}`;
  }

  function culprit() { return String(state.settings.culprit || '').trim() || 'murderer'; }
  function Culprit() { const c = culprit(); return c[0].toUpperCase() + c.slice(1); }
  function panelRules() {
    const vic = state.people.find(p => p.role === 'victim');
    return `${symbolBar()}
      <div class="card"><div class="ctitle">Built-in rules</div>
        <div class="clue builtin"><div class="cl-top"><span class="st st-ok">✓</span><span class="fixed">One person per row and per column. Nobody stands on a square that cannot be occupied.</span></div>
          <div class="cl-prev"><div class="pretty">∀ p, q ∈ P: p ≠ q ⇒ row(p) ≠ row(q) ∧ col(p) ≠ col(q)  ·  ∀ p ∈ P: p ∉ Blocked</div></div></div>
        <div class="clue builtin"><div class="cl-top">${vic && state.settings.murderRule ? statusIcon('builtin:murder') : '<span class="st st-unk">·</span>'}
          <input type="checkbox" data-setting="murderRule" ${state.settings.murderRule ? 'checked' : ''}>
          <span class="fixed">The ${esc(culprit())} was alone with the victim, in the same area.${vic ? '' : ' <em>(needs a victim)</em>'}</span></div>
          <div class="cl-prev"><div class="pretty">|{p ∈ P : p ∈ room(Victim)}| = 2</div></div>
          <div class="cl-prev"><label class="small">The culprit is called <input data-setting="culprit" value="${esc(culprit())}" placeholder="murderer" style="width:9em"></label> <span class="small dim">(e.g. thief: changes the wording in the editor and the PDF; the logic stays the same)</span></div>
          <div class="cl-prev"><label class="chk small"><input type="checkbox" data-setting="victimLine" ${state.settings.victimLine !== false ? 'checked' : ''}> print “${vic ? esc(pron(vic.gender).He + ' ' + pron(vic.gender).was) : 'He/She was'} alone with the ${esc(culprit())}.” on the victim’s card</label> <span class="small dim">(untick to write your own version as a clue of the victim, e.g. “You were alone with the ${esc(culprit())}.”)</span></div></div>
        <div class="note">“Beside” = directly left, right, above or below <em>and</em> in the same area (no wall in between) — that is what <code>beside(X, A)</code> means.</div>
      </div>
      <div class="card"><div class="ctitle">Story (printed above the rules)</div>
        <textarea data-top="intro" rows="3" placeholder="Leave empty for the classic intro (“… was murdered! Can you find out who did it?”)">${esc(state.intro || '')}</textarea>
      </div>
      <div class="card"><div class="ctitle">Puzzle-wide rules</div>
        <div class="clues">${state.rules.map(r => clueRow(r, 'global')).join('') || '<div class="empty small">None yet — e.g. “Every area had a unique number of people”.</div>'}</div>
        <div class="actions"><button data-act="addRule">＋ Rule from template</button> <button data-act="addBlankRule" class="ghost">＋ Blank rule</button></div>
      </div>`;
  }

  function panelSets() {
    const std = [];
    for (const [name, e] of W.names) {
      if (e.kind === 'userset') continue;
      if (/^[RC]_\d+$/.test(name) && !/^[RC]_1$/.test(name)) continue;
      let meaning = '', members = '';
      if (e.kind === 'person') { meaning = name === 'Victim' ? 'the victim' : 'a person'; if (name !== 'Victim') continue; }
      else if (e.kind === 'const') { meaning = name === 'nrows' ? 'number of rows' : 'number of columns'; members = String(e.value); }
      else { members = Core.describeMembers(W, e.value, 8); }
      if (!meaning) meaning = describeName(name, e);
      std.push(`<tr><td class="mono">${esc(Core.prettyId(name))}${/^[RC]_1$/.test(name) ? '…' + esc(Core.prettyId(name[0] + '_' + (name[0] === 'R' ? state.rows : state.cols))) : ''}</td><td>${esc(meaning)}</td><td class="members">${esc(members)}</td></tr>`);
    }
    const user = state.sets.map(s => {
      let prev = '';
      try { prev = esc(Core.describeMembers(W, Core.previewSet(W, s.expr || ''), 12)); } catch (e) { prev = `<span class="errtxt">${esc(e.message)}</span>`; }
      const picking = ui.pick && ui.pick.sid === s.id;
      return `<div class="card set" data-sid="${s.id}">
        <div class="phead"><input class="pname" data-f="name" value="${esc(s.name)}" placeholder="Name"><span class="eq">=</span>
          <input class="math grow" data-f="expr" value="${esc(s.expr)}" spellcheck="false" placeholder="{Anna, Bob}  or  Kitchen ∪ Hall  or  {p ∈ P : p ∈ Chair}">
          <button class="icon" data-act="delSet" title="Delete">🗑</button></div>
        <input class="desc" data-f="desc" value="${esc(s.desc || '')}" placeholder="Description (optional)">
        <div class="members">→ ${prev}</div>
        <div class="actions">${picking ? '<button class="primary" data-act="pickDone">Done picking squares</button> <button data-act="pickCancel" class="ghost">Cancel</button>' : '<button data-act="pickCells" class="ghost">Pick squares on the grid…</button>'}</div>
      </div>`;
    }).join('');
    return `${symbolBar()}
      <div class="card"><div class="ctitle">Standard sets & names</div>
        <table class="sets"><tr><th>Name</th><th>Meaning</th><th>Members</th></tr>${std.join('')}</table>
        <div class="note">Every area, object type, person and group is a name you can use in rules (spaces become “_”, or write it in quotes: <code>"Waiting Area"</code>). Areas and object types are <em>sets of squares</em>; people are positions; <code>X ∈ Kitchen</code> means “X stands in the Kitchen”.</div>
      </div>
      <div class="card"><div class="ctitle">Your sets</div>${user || '<div class="empty small">Define sets of people, squares or areas, e.g. <code>Habitats = {Lion_Habitat, Bear_Habitat}</code> or <code>Window = {(1,1), (1,2)}</code>.</div>'}
        <div class="actions"><button data-act="addSet">＋ New set</button></div></div>
      ${languageHelp()}`;
  }
  function describeName(name, e) {
    if (e.kind === 'pset') return { P: 'all people', S: 'suspects (everyone but the victim)', M: 'men (He)', W: 'women (She)' }[name] || 'group';
    if (name === 'Rooms') return 'all areas (a set of sets)';
    if (name === 'Cells') return 'all squares'; if (name === 'Free') return 'squares that can be occupied'; if (name === 'Blocked') return 'squares that cannot be occupied';
    if (/^R_/.test(name)) return 'squares in row i (north = row 1)'; if (/^C_/.test(name)) return 'squares in column j (west = column 1)';
    if (e.value && e.value.room !== undefined) return 'area';
    if (e.value && e.value.instances) return 'object type (all its squares)';
    return '';
  }
  function languageHelp() {
    const rows = [
      ['∀ x ∈ A: …', 'forall x in A: …', 'for every x in A'],
      ['∃ x ∈ A: …   ∃! x ∈ A: …', 'exists x in A: …   exists! …', 'there is a / exactly one'],
      ['∧  ∨  ¬  ⇒  ⇔', 'and  or  not  =>  <=>', 'logic'],
      ['=  ≠  <  ≤  >  ≥', '=  !=  <  <=  >  >=', 'comparison'],
      ['∈  ∉  ⊆', 'in  notin  subset', 'membership'],
      ['∪  ∩  ∖  ∅', 'union  inter  \\  empty', 'set operations'],
      ['|A|', '|A|', 'number of elements (or |n| absolute value)'],
      ['{p ∈ P : …}', '{p in P : …}', 'set builder'],
      ['{Anna, Bob}  (r, c)', '', 'set literal, square in row r column c'],
      ['row(X)  col(X)', '', 'row / column number of a person (row 1 = north)'],
      ['room(X)', 'area(X)', 'the area (set of squares) X is in'],
      ['beside(X, A)', '', 'X is directly left/right/above/below a square of A, same area'],
      ['nbeside(X, A)', '', 'how many such squares'],
      ['above(X) below(X) left(X) right(X)', 'shift(X, dr, dc)', 'the square next to X'],
      ['row_cells(i)  col_cells(j)', '', 'all squares of a row / column (computed index)'],
      ['num(room(X))', '', 'number of an area (set it in the Areas tab)'],
      ['inst(Chair)', '', 'the individual objects of a type (each a set of squares)'],
      ['people(A)', '', 'shortcut for {p ∈ P : p ∈ A}'],
      ['dist(X, Y)  adjacent(X, Y)', 'abs min max', 'grid distance; plain adjacency (ignores walls)'],
      ['nrows  ncols', '', 'grid size']
    ];
    return `<details class="card help"><summary class="ctitle">Rule language reference</summary>
      <table class="sets">${rows.map(r => `<tr><td class="mono">${esc(r[0])}</td><td class="mono dim">${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</table>
      <div class="note">Examples:<br>
      <code>row(Susanne) = row(Bob) − 1</code> — exactly one row north of Bob<br>
      <code>∃ p ∈ P: row(p) = row(Susanne) − 1</code> — someone is one row north of Susanne<br>
      <code>|{p ∈ P : p ∈ room(Anna)}| = 1</code> — Anna was alone<br>
      <code>∀ r ∈ Rooms: ∃ p ∈ P: p ∈ r</code> — no empty area</div>
    </details>`;
  }

  function panelRooms() {
    const conflicts = W.rooms.filter(r => r.labels.length > 1);
    const rows = W.rooms.map(rm => {
      const L = rm.label;
      const free = rm.cells.filter(k => !W.blocked[k]).length;
      return `<div class="card room" data-lid="${L ? L.id : ''}">
        <div class="phead"><input type="color" data-f="color" value="${L ? L.color : '#eeeeee'}">
          <input class="pname" data-f="name" value="${esc(L ? L.name : '')}" placeholder="Area name">
          <label class="numl">No. <input type="number" class="tiny" data-f="num" value="${esc(L ? L.num : '')}" title="Optional number (holes, islands, …) for num(room(X))"></label></div>
        <div class="dim small">${rm.cells.length} squares (${free} free) · identifier <code>${esc(L ? Core.ident(L.name) : '')}</code></div>
      </div>`;
    }).join('');
    const conf = conflicts.map(rm => `<div class="note warn">This area holds ${rm.labels.length} labels: ${rm.labels.map((L, i) => `<b>${esc(L.name)}</b>${i ? ` <button class="mini" data-act="delLabel" data-lab="${L.id}">remove</button>` : ''}`).join(', ')}. Draw a wall to split it, or remove the extra labels.</div>`).join('');
    return `<div class="note">Areas are recognised automatically from the walls. Drag a label on the grid to move it; drop it into another area to swap names.</div>${conf}${rows}`;
  }

  function panelObjects() {
    const cnt = id => state.objects.filter(o => o.type === id).length;
    const rows = state.objectTypes.map(t => `<div class="card type" data-tid="${t.id}">
      <div class="phead"><input class="tiny emoji" data-f="emoji" value="${esc(t.emoji || '')}" title="Emoji (optional)">
        <input class="pname" data-f="name" value="${esc(t.name)}">
        <label class="chk"><input type="checkbox" data-f="blocking" ${t.blocking ? 'checked' : ''}> blocks square</label>
        <button class="icon" data-act="delType" title="Delete type">🗑</button></div>
      <div class="pmeta"><label>Look <select data-f="style"><option value="icon" ${t.style !== 'fill' && !drawKind(t) ? 'selected' : ''}>light tint + emoji</option><option value="fill" ${t.style === 'fill' ? 'selected' : ''}>solid fill + emoji</option>${window.MurdokuFurniture.kinds.map(k => `<option value="draw:${k}" ${t.style === 'draw:' + k ? 'selected' : ''}>drawing: ${({ pizza: 'pizza boxes', coffee: 'coffee machine' })[k] || k}</option>`).join('')}</select></label>
        <label>Colour <input type="color" data-f="color" value="${t.color || '#999999'}"></label>
        <label class="grow">“was …” <input data-f="phrase" value="${esc(t.phrase || '')}" placeholder="sitting in a chair"></label>
        <label>plural <input class="small-in" data-f="plural" value="${esc(t.plural || '')}"></label>
        <span class="dim small">${cnt(t.id)} placed · <code>${esc(Core.ident(t.name))}</code></span></div>
    </div>`).join('');
    return `<div class="note">Object types are both palette items and sets of squares in rules (<code>Anna ∈ Chair</code>, <code>beside(Anna, Plant)</code>). “Blocks square” = cannot be occupied.</div>
      <div class="actions top"><button data-act="addType" class="primary">＋ New object type</button></div>${rows}`;
  }

  function panelSolver() {
    const warns = [];
    const n = state.people.length;
    const vics = state.people.filter(p => p.role === 'victim').length;
    if (!n) warns.push('No people yet.');
    if (n && (n !== state.rows || n !== state.cols)) warns.push(`${n} people on a ${state.rows}×${state.cols} grid: rows/columns can't all be filled exactly once.`);
    if (vics === 0 && n) warns.push('No victim chosen (People tab → role).');
    if (vics > 1) warns.push('More than one victim — only the first is used.');
    W.conflicts.forEach(c => warns.push(c));
    W.rules.filter(r => r.error).forEach(r => warns.push('Rule with an error: “' + (r.text || r.src) + '” — ' + r.error));
    W.rooms.filter(r => r.labels.length > 1).forEach(r => warns.push('An area has several labels: ' + r.labels.map(l => l.name).join(', ')));
    const unnamed = W.rooms.filter(r => r.label && /^Area \d+$/.test(r.label.name)).length;
    if (unnamed) warns.push(unnamed + ' area(s) still have a default name.');
    const noClue = state.people.filter(p => p.role !== 'victim' && !(p.clues || []).some(c => c.enabled !== false));
    if (noClue.length) warns.push('Without clues: ' + noClue.map(p => p.name).join(', '));

    // intended solution
    const placed = state.people.filter(p => state.solution[p.id] != null).length;
    let intended = '';
    if (n) {
      const pos = ui.pos, rowsU = new Map(), colsU = new Map(), clash = [];
      state.people.forEach((p, i) => { const k = pos[i]; if (k < 0) return; const [r, c] = rcOf(k); if (rowsU.has(r)) clash.push(`${p.name} & ${rowsU.get(r)} share row ${r + 1}`); rowsU.set(r, p.name); if (colsU.has(c)) clash.push(`${p.name} & ${colsU.get(c)} share column ${c + 1}`); colsU.set(c, p.name); if (W.blocked[k]) clash.push(`${p.name} stands on a blocked square`); });
      const bad = W.rules.filter(r => r.enabled && ui.statuses.get(r.id) === false);
      const unk = W.rules.filter(r => r.enabled && ui.statuses.get(r.id) === 'unknown');
      let verdict;
      if (placed < n) verdict = `<span class="dim">${placed}/${n} placed — use the 👤 tool or drag people from the palette onto the grid.</span>`;
      else if (clash.length || bad.length) verdict = '<b class="bad">✗ Your intended solution breaks the rules:</b><ul>' + clash.map(x => `<li>${esc(x)}</li>`).join('') + bad.map(r => `<li>${esc(ownerName(r.owner))}: ${esc(r.text || r.src)}</li>`).join('') + '</ul>';
      else if (unk.length) verdict = '<span class="dim">Some rules are still undecided.</span>';
      else {
        const m = Core.murdererOf(W, pos);
        verdict = `<b class="ok">✓ Your intended solution satisfies every rule.</b> ${esc(Culprit())}: <b>${m >= 0 ? esc(state.people[m].name) : '— (nobody alone with the victim!)'}</b>`;
      }
      intended = `<div class="card"><div class="ctitle">Intended solution</div>${verdict}</div>`;
    }

    // solver
    const s = ui.solver;
    let result = '';
    if (s && s.running) result = `<div class="card"><div class="spinner"></div> Searching… <button data-act="stopSolve" class="ghost">Stop</button></div>`;
    else if (s && s.error) result = `<div class="card note warn">Solver error: ${esc(s.error)}</div>`;
    else if (s && s.res) {
      const res = s.res, k = res.solutions.length;
      let head;
      if (res.failed) head = `<div class="banner bad">The solver hit an error: ${esc(res.errors.join('; '))}</div>`;
      else if (res.aborted && k === 0) head = `<div class="banner warn">Search stopped (limit reached) without finding a solution — inconclusive.</div>`;
      else if (k === 0) head = `<div class="banner bad">✗ No solution exists. Some clues contradict each other.</div>`;
      else if (k === 1 && !res.aborted) head = `<div class="banner ok">✓ Exactly one solution — the puzzle is uniquely solvable!</div>`;
      else if (k === 1) head = `<div class="banner warn">Found one solution, but the search stopped before proving uniqueness.</div>`;
      else head = `<div class="banner warn">✗ ${k >= s.limit ? 'At least ' + k : k} solutions — not unique yet. Add or sharpen clues.</div>`;
      const m = res.murderers || [];
      const ms = [...new Set(m)].map(i => i >= 0 ? state.people[i].name : '(none)');
      let amb = '';
      if (k > 1) {
        const list = state.people.map((p, i) => ({ p, cells: new Set(res.solutions.map(sol => sol[i])) })).filter(x => x.cells.size > 1);
        amb = `<div class="small">People whose square differs between solutions: ${list.map(x => `<b>${esc(x.p.name)}</b> (${x.cells.size})`).join(', ') || '—'}</div>`;
      }
      const errs = res.errors.length && !res.failed ? `<div class="note warn">${res.errors.map(esc).join('<br>')}</div>` : '';
      const nav = k ? `<div class="solnav"><label class="chk"><input type="checkbox" data-act="toggleShowSol" ${ui.showSol ? 'checked' : ''}> show on grid</label>
        <button class="mini" data-act="solPrev" ${ui.solIdx <= 0 ? 'disabled' : ''}>◀</button> solution ${Math.min(ui.solIdx, k - 1) + 1} / ${k}
        <button class="mini" data-act="solNext" ${ui.solIdx >= k - 1 ? 'disabled' : ''}>▶</button>
        <button class="mini" data-act="useSol">Use as intended solution</button></div>` : '';
      result = `<div class="card">${s.stale ? '<div class="note">The puzzle changed since this run — run the check again.</div>' : ''}${head}
        <div class="small dim">${res.nodes.toLocaleString()} search nodes · ${res.ms} ms${k ? ' · ' + esc(culprit()) + (ms.length > 1 ? ' (several)' : '') + ': ' + esc(ms.join(', ')) : ''}</div>
        ${amb}${errs}${nav}</div>`;
    }
    let red = '';
    const rd = ui.redundancy;
    if (rd && rd.running) red = `<div class="card"><div class="spinner"></div> Testing each clue… ${Math.round((rd.progress || 0) * 100)}% <button data-act="stopSolve" class="ghost">Stop</button></div>`;
    else if (rd && rd.res) {
      if (rd.res.base !== 1) red = `<div class="card note warn">Redundancy analysis needs a uniquely solvable puzzle first (found ${rd.res.base}).</div>`;
      else {
        const byId = new Map(W.rules.map(r => [r.id, r]));
        const items = rd.res.items.map(it => {
          const r = byId.get(it.id); if (!r) return '';
          const tag = it.aborted ? '<span class="tag warn">?</span>' : it.count === 1 ? '<span class="tag warn">redundant</span>' : '<span class="tag ok">needed</span>';
          return `<li>${tag} <b>${esc(ownerName(r.owner))}</b>: ${esc(r.text || r.src)}</li>`;
        }).join('');
        red = `<div class="card">${rd.stale ? '<div class="note">The puzzle changed since this run.</div>' : ''}<div class="ctitle">Clue necessity</div><div class="small dim">“redundant” = the puzzle stays unique when only this one clue is removed (you could drop it to make the puzzle harder).</div><ul class="redlist">${items}</ul></div>`;
      }
    }
    return `<div class="actions top"><button class="primary" data-act="solve">▶ Check existence & uniqueness</button>
        <button data-act="countAll">Count solutions (≤ 500)</button>
        <button data-act="redundancy">Which clues are needed?</button></div>
      ${result}${red}${intended}
      ${warns.length ? `<div class="card"><div class="ctitle">Checks</div><ul class="warns">${warns.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : '<div class="card ok small">No structural warnings.</div>'}`;
  }
  function ownerName(owner) { if (owner === 'global') return 'Rule'; const p = personById(owner); return p ? p.name : owner; }

  function symbolBar() {
    const syms = ['∀', '∃', '∃!', '∈', '∉', '∧', '∨', '¬', '⇒', '⇔', '=', '≠', '<', '≤', '>', '≥', '∪', '∩', '∖', '∅', '|…|', '{p ∈ P : }', '−'];
    return `<div class="symbar" title="Insert into the last focused math field">${syms.map(s => `<button class="sym" data-sym="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
  }

  /* ================================================================== *
   *  Panel events
   * ================================================================== */
  function locate(el) {
    const cEl = el.closest('[data-cid]');
    if (cEl) {
      const owner = cEl.dataset.owner, id = cEl.dataset.cid;
      const list = owner === 'global' ? state.rules : (personById(owner) || {}).clues || [];
      return { kind: 'clue', obj: list.find(c => c.id === id), list };
    }
    const p = el.closest('[data-pid]'); if (p) return { kind: 'person', obj: personById(p.dataset.pid) };
    const s = el.closest('[data-sid]'); if (s) return { kind: 'set', obj: state.sets.find(x => x.id === s.dataset.sid) };
    const l = el.closest('[data-lid]'); if (l) return { kind: 'label', obj: state.roomLabels.find(x => x.id === l.dataset.lid) };
    const t = el.closest('[data-tid]'); if (t) return { kind: 'type', obj: typeById(t.dataset.tid) };
    return null;
  }
  function fieldValue(el) {
    if (el.type === 'checkbox') return el.checked;
    if (el.dataset.f === 'groups') return el.value.split(',').map(s => s.trim()).filter(Boolean);
    if (el.dataset.f === 'num') return el.value === '' ? '' : +el.value;
    return el.value;
  }
  function onPanelFocus(e) {
    const el = e.target;
    if (el.dataset && el.dataset.f) { ui.snap = JSON.stringify(state); ui.snapEl = el; }
    if (el.classList && el.classList.contains('math')) ui.lastMath = el;
  }
  function onPanelInput(e) {
    const el = e.target;
    if (el.dataset && el.dataset.top) {
      if (ui.snapEl !== el) { pushHistory(JSON.stringify(state)); ui.snapEl = el; }
      state[el.dataset.top] = el.value;
      if (el.tagName === 'TEXTAREA') autosize(el);
      save();
      return;
    }
    if (!el.dataset || !el.dataset.f) return;
    const loc = locate(el); if (!loc || !loc.obj) return;
    if (ui.snapEl !== el) { ui.snap = JSON.stringify(state); ui.snapEl = el; }
    if (el.classList.contains('math')) ui.lastMath = el;
    loc.obj[el.dataset.f] = fieldValue(el);
    if (el.tagName === 'TEXTAREA') autosize(el);
    if (el.dataset.f === 'role' || el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'color') return; // handled by change
    ensureLabels();
    rebuild();
    refreshLive();
    renderBoard();
    save();
  }
  function onPanelChange(e) {
    const el = e.target;
    if (el.dataset && el.dataset.setting) {
      mutate(() => { state.settings[el.dataset.setting] = el.type === 'checkbox' ? el.checked : el.value; });
      return;
    }
    if (el.dataset && el.dataset.act === 'toggleShowSol') { ui.showSol = el.checked; renderBoard(); return; }
    if (!el.dataset || !el.dataset.f) return;
    const loc = locate(el); if (!loc || !loc.obj) return;
    const snap = ui.snapEl === el && ui.snap ? ui.snap : JSON.stringify(state);
    const f = el.dataset.f;
    loc.obj[f] = fieldValue(el);
    const oldVal = el.defaultValue;   // the value the field had when it was rendered
    if (f === 'name' && oldVal && oldVal !== loc.obj.name) renameEverywhere(oldVal, loc.obj.name, loc.kind);
    if (f === 'groups') {
      const a = oldVal.split(',').map(x => x.trim()).filter(Boolean), b = loc.obj.groups;
      if (a.length === b.length) a.forEach((g, i) => { if (g !== b[i] && !state.people.some(p => p !== loc.obj && (p.groups || []).includes(g))) renameEverywhere(g, b[i], 'group'); });
    }
    if (f === 'role' && loc.obj.role === 'victim') state.people.forEach(p => { if (p !== loc.obj && p.role === 'victim') p.role = 'suspect'; });
    ensureLabels();
    pushHistory(snap);
    ui.snap = null; ui.snapEl = null;
    save(); invalidateSolver(); render();
  }
  function renameEverywhere(oldName, newName, kind) {
    const oi = Core.ident(oldName), ni = Core.ident(newName);
    if (oi === ni) return;
    const fix = cl => { cl.math = Core.renameInSource(cl.math || '', oi, ni); if (kind !== 'set' && oldName.length > 1) cl.text = (cl.text || '').split(oldName).join(newName); };
    state.people.forEach(p => (p.clues || []).forEach(fix));
    state.rules.forEach(fix);
    state.sets.forEach(s => { s.expr = Core.renameInSource(s.expr || '', oi, ni); });
    toast(`Renamed “${oldName}” → “${newName}” in all rules`);
  }
  function refreshLive() {
    $$('#panel .clue[data-cid]').forEach(el => {
      const loc = locate(el); if (!loc || !loc.obj) return;
      const st = el.querySelector('.st'); if (st) st.outerHTML = statusIcon(loc.obj.id);
      el.querySelector('.cl-prev').innerHTML = mathPreview(loc.obj.math || '', loc.obj.id);
    });
    $$('#panel .card.set').forEach(el => {
      const s = state.sets.find(x => x.id === el.dataset.sid); if (!s) return;
      let prev; try { prev = esc(Core.describeMembers(W, Core.previewSet(W, s.expr || ''), 12)); } catch (e) { prev = `<span class="errtxt">${esc(e.message)}</span>`; }
      el.querySelector('.members').innerHTML = '→ ' + prev;
    });
    $('#tabs').querySelectorAll('.badge').forEach(b => b.classList.add('stale'));
  }
  function autosize(el) { el.style.height = 'auto'; el.style.height = Math.min(160, el.scrollHeight + 2) + 'px'; }

  function onPanelClick(e) {
    const tab = e.target.closest('[data-tab]');
    if (tab) { ui.tab = tab.dataset.tab; renderPanel(); afterPanel(); return; }
    const sym = e.target.closest('[data-sym]');
    if (sym) { insertSymbol(sym.dataset.sym); return; }
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.type === 'checkbox') return;
    const act = btn.dataset.act;
    const loc = locate(btn);
    const actions = {
      addPerson: () => {
        const used = new Set(state.people.map(p => p.name));
        const names = ['Alice', 'Bruno', 'Clara', 'Dmitri', 'Elena', 'Felix', 'Greta', 'Hugo', 'Iris', 'Jonas', 'Kira', 'Leo', 'Mia', 'Noah', 'Olga', 'Paul'];
        const name = names.find(n => !used.has(n)) || 'Person ' + (state.people.length + 1);
        const p = { id: uid('p'), name, gender: ['f', 'm'][state.people.length % 2], role: state.people.length === 0 ? 'victim' : 'suspect', emoji: '', color: PERSON_COLORS[state.people.length % PERSON_COLORS.length], groups: [], clues: [] };
        if (p.role === 'victim') p.name = used.has('Victor') ? name : 'Victor', p.gender = 'm';
        mutate(() => state.people.push(p));
      },
      delPerson: () => { if (confirm(`Delete ${loc.obj.name} and all their clues?`)) mutate(() => { state.people = state.people.filter(p => p !== loc.obj); delete state.solution[loc.obj.id]; }); },
      collapse: () => { ui.collapsed[loc.obj.id] = !ui.collapsed[loc.obj.id]; renderPanel(); afterPanel(); },
      collapseAll: () => { state.people.forEach(p => ui.collapsed[p.id] = true); renderPanel(); },
      expandAll: () => { ui.collapsed = {}; renderPanel(); afterPanel(); },
      addClue: () => openTemplates(loc.obj),
      addBlankClue: () => mutate(() => loc.obj.clues.push({ id: uid('c'), text: pron(loc.obj.gender).He + ' ' + pron(loc.obj.gender).was + ' …', math: Core.ident(loc.obj.name) + ' ∈ ', enabled: true })),
      addRule: () => openTemplates(null),
      addBlankRule: () => mutate(() => state.rules.push({ id: uid('g'), text: '', math: '', enabled: true })),
      delClue: () => mutate(() => { const i = loc.list.indexOf(loc.obj); if (i >= 0) loc.list.splice(i, 1); }),
      dupClue: () => mutate(() => { const i = loc.list.indexOf(loc.obj); loc.list.splice(i + 1, 0, Object.assign({}, loc.obj, { id: uid('c') })); }),
      addSet: () => mutate(() => { let n = 1; while (state.sets.some(s => s.name === 'Set' + n)) n++; state.sets.push({ id: uid('s'), name: 'Set' + n, expr: '{}', desc: '' }); }),
      delSet: () => mutate(() => { state.sets = state.sets.filter(s => s !== loc.obj); }),
      pickCells: () => {
        let cells = new Set();
        try { const v = Core.previewSet(W, loc.obj.expr || '{}'); if (v && v.items) for (const x of v.items.values()) if (x.t === 'c' && x.k >= 0) cells.add(x.k); } catch (err) { /* start empty */ }
        ui.pick = { sid: loc.obj.id, name: loc.obj.name, cells }; render();
      },
      pickDone: () => {
        const cells = [...ui.pick.cells].sort((a, b) => a - b);
        const sid = ui.pick.sid; ui.pick = null;
        mutate(() => { const s = state.sets.find(x => x.id === sid); s.expr = '{' + cells.map(k => `(${rcOf(k)[0] + 1}, ${rcOf(k)[1] + 1})`).join(', ') + '}'; });
      },
      pickCancel: () => { ui.pick = null; render(); },
      delLabel: () => mutate(() => { state.roomLabels = state.roomLabels.filter(L => L.id !== btn.dataset.lab); }),
      addType: () => mutate(() => { const t = { id: uid('t'), name: 'New object', emoji: '⭐', blocking: true, style: 'icon', color: '#888888', phrase: 'on a new object', plural: 'new objects' }; state.objectTypes.push(t); ui.typeId = t.id; }),
      delType: () => {
        const n = state.objects.filter(o => o.type === loc.obj.id).length;
        if (n && !confirm(`Delete “${loc.obj.name}” and its ${n} placed object(s)?`)) return;
        mutate(() => { state.objectTypes = state.objectTypes.filter(t => t !== loc.obj); state.objects = state.objects.filter(o => o.type !== loc.obj.id); });
      },
      solve: () => runSolver(2),
      countAll: () => runSolver(500),
      redundancy: () => runRedundancy(),
      stopSolve: () => stopJob(),
      solPrev: () => { ui.solIdx = Math.max(0, ui.solIdx - 1); ui.showSol = true; render(); },
      solNext: () => { ui.solIdx = Math.min(ui.solver.res.solutions.length - 1, ui.solIdx + 1); ui.showSol = true; render(); },
      useSol: () => {
        const sol = ui.solver.res.solutions[ui.solIdx];
        ui.showSol = false;
        mutate(() => { state.solution = {}; state.people.forEach((p, i) => { if (sol[i] >= 0) state.solution[p.id] = sol[i]; }); });
      }
    };
    if (actions[act]) actions[act]();
  }
  function insertSymbol(sym) {
    const el = ui.lastMath && document.body.contains(ui.lastMath) ? ui.lastMath : $('#panel input.math');
    if (!el) { toast('Click into a math field first'); return; }
    const ins = sym === '|…|' ? '||' : sym === '{p ∈ P : }' ? '{p ∈ P : }' : sym.length === 1 || sym === '∃!' ? sym + ' ' : sym;
    const s = el.selectionStart != null ? el.selectionStart : el.value.length, en = el.selectionEnd != null ? el.selectionEnd : s;
    if (!ui.snap) ui.snap = JSON.stringify(state);
    el.value = el.value.slice(0, s) + ins + el.value.slice(en);
    el.focus();
    const caret = sym === '|…|' ? s + 1 : sym === '{p ∈ P : }' ? s + ins.length - 1 : s + ins.length;
    el.setSelectionRange(caret, caret);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function afterPanel() { $$('#panel textarea').forEach(autosize); }

  /* ================================================================== *
   *  Template modal
   * ================================================================== */
  function openTemplates(person) {
    const list = person ? T.person : T.global;
    let cur = list[0];
    const vals = {};
    const modal = $('#modal');
    const ctx = person ? Object.assign({ X: Core.ident(person.name), name: person.name }, pron(person.gender)) : { X: '' };
    const optsFor = type => {
      switch (type) {
        case 'room': case 'room2': return W.rooms.filter(r => r.label).map(r => ({ v: r.label.id, label: r.label.name, val: { name: r.label.name, id: Core.ident(r.label.name) } }));
        case 'type': return state.objectTypes.map(t => { const ln = (t.single || t.name).toLowerCase(); return { v: t.id, label: (t.emoji ? t.emoji + ' ' : '') + t.name, val: { name: t.name, lname: ln, id: Core.ident(t.name), phrase: t.phrase || 'on ' + T.art(ln), plural: t.plural || ln + 's' } }; });
        case 'person': return state.people.filter(p => !person || p.id !== person.id).map(p => ({ v: p.id, label: p.name, val: { name: p.name, id: Core.ident(p.name) } }));
        case 'dir': return [['N', 'north'], ['S', 'south'], ['E', 'east'], ['W', 'west']].map(([v, l]) => ({ v, label: l, val: v }));
        case 'dir8': return [['NW', 'northwest'], ['NE', 'northeast'], ['SW', 'southwest'], ['SE', 'southeast']].map(([v, l]) => ({ v, label: l, val: v }));
        case 'gender': return [['m', 'man (M)'], ['f', 'woman (W)'], ['p', 'person (P)']].map(([v, l]) => ({ v, label: l, val: v }));
        case 'rowcol': return [['row', 'row'], ['column', 'column']].map(([v, l]) => ({ v, label: l, val: v }));
        case 'parity': return [['odd', 'odd'], ['even', 'even']].map(([v, l]) => ({ v, label: l, val: v }));
        case 'cmp': return [['higher', 'higher'], ['lower', 'lower']].map(([v, l]) => ({ v, label: l, val: v }));
        case 'extreme': return ['north', 'south', 'east', 'west'].map(v => ({ v, label: v + 'most', val: v }));
        case 'roomset': return [{ v: 'Rooms', label: 'all areas (Rooms)', val: { name: 'all areas', id: 'Rooms' } }].concat(state.sets.map(s => ({ v: s.id, label: s.name, val: { name: 'the ' + s.name, id: Core.ident(s.name) } })));
        case 'pset': {
          const groups = [...new Set(state.people.flatMap(p => p.groups || []))];
          return [{ v: 'S', label: 'suspects (S)', val: { name: 'the suspects', id: 'S' } }, { v: 'M', label: 'men (M)', val: { name: 'the men', id: 'M' } }, { v: 'W', label: 'women (W)', val: { name: 'the women', id: 'W' } }]
            .concat(groups.map(g => ({ v: 'g:' + g, label: g + ' (group)', val: { name: g + 's', id: Core.ident(g) } })))
            .concat(state.sets.map(s => ({ v: s.id, label: s.name + ' (set)', val: { name: 'the ' + s.name, id: Core.ident(s.name) } })));
        }
      }
      return [];
    };
    const paramLabel = { room: 'Area', room2: 'or area', type: 'Object', person: 'Person', num: 'Number', dir: 'Direction', dir8: 'Direction', gender: 'Who', rowcol: 'Row/column', parity: 'Parity', cmp: 'Comparison', extreme: 'Which', roomset: 'Areas', pset: 'People' };
    function current() {
      const v = {};
      for (const p of cur.params) {
        if (p === 'num') { v.num = +(vals.num || 1); continue; }
        const opts = optsFor(p);
        const sel = opts.find(o => o.v === vals[p]) || opts[p === 'room2' ? Math.min(1, opts.length - 1) : 0];
        if (!sel) return null;
        v[p] = sel.val;
      }
      return v;
    }
    function draw() {
      const groups = [...new Set(list.map(t => t.group))];
      const left = groups.map(g => `<div class="tg">${g}</div>` + list.filter(t => t.group === g).map(t => `<button class="tpl ${t === cur ? 'sel' : ''}" data-tpl="${t.id}">${esc(t.label)}</button>`).join('')).join('');
      const form = cur.params.map(p => {
        if (p === 'num') return `<label>${paramLabel[p]} <input type="number" min="0" value="${vals.num || 1}" data-param="num"></label>`;
        const opts = optsFor(p);
        if (!opts.length) return `<div class="note warn">No ${paramLabel[p].toLowerCase()} available yet.</div>`;
        const def = vals[p] || opts[p === 'room2' ? Math.min(1, opts.length - 1) : 0].v;
        return `<label>${paramLabel[p]} <select data-param="${p}">${opts.map(o => `<option value="${esc(o.v)}" ${o.v === def ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
      }).join('');
      const v = current();
      let text = '', math = '', prev = '';
      if (v) {
        text = cur.text(ctx, v, state); math = cur.math(ctx, v, state);
        try { prev = Core.pretty(Core.parse(math)); } catch (e) { prev = '(incomplete — edit it after inserting)'; }
      }
      modal.innerHTML = `<div class="mbox">
        <div class="mhead"><b>${person ? 'New clue for ' + esc(person.name) : 'New puzzle-wide rule'}</b><button class="icon" data-mact="close">✕</button></div>
        <div class="mbody"><div class="tlist">${left}</div>
          <div class="tform"><div class="pform">${form || '<div class="dim">No parameters.</div>'}</div>
            <div class="plabel">Human text</div><div class="ptext">${esc(text)}</div>
            <div class="plabel">Math</div><div class="pmath">${esc(prev)}</div>
            <div class="actions"><button class="primary" data-mact="insert" ${v ? '' : 'disabled'}>Insert</button> <button class="ghost" data-mact="close">Cancel</button></div>
            <div class="note small">You can edit both versions after inserting.</div></div></div></div>`;
    }
    modal.onclick = e => {
      if (e.target === modal) { close(); return; }
      const t = e.target.closest('[data-tpl]');
      if (t) { cur = list.find(x => x.id === t.dataset.tpl); draw(); return; }
      const a = e.target.closest('[data-mact]');
      if (!a) return;
      if (a.dataset.mact === 'close') close();
      if (a.dataset.mact === 'insert') {
        const v = current(); if (!v) return;
        const item = { id: uid(person ? 'c' : 'g'), text: cur.text(ctx, v, state), math: cur.math(ctx, v, state), enabled: true };
        close();
        mutate(() => { if (person) personById(person.id).clues.push(item); else state.rules.push(item); });
      }
    };
    modal.oninput = modal.onchange = e => { const p = e.target.dataset.param; if (p) { vals[p] = e.target.value; draw(); const el = $(`[data-param="${p}"]`, modal); if (el) { el.focus(); } } };
    function close() { modal.classList.add('hidden'); modal.innerHTML = ''; }
    modal.classList.remove('hidden');
    draw();
  }

  /* ================================================================== *
   *  Solver (Web Worker, falls back to the main thread)
   * ================================================================== */
  let worker = null, jobSeq = 0, noWorker = false;
  function getWorker() {
    if (worker || noWorker) return worker;
    try {
      const src = `const Core=(${MurdokuCore.toString()})();\n(${workerMain.toString()})(Core);`;
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      worker.onmessage = onWorkerMsg;
      worker.onerror = () => {             // e.g. workers blocked for file:// pages: run on the main thread instead
        noWorker = true;
        try { worker.terminate(); } catch (err) { /* already dead */ }
        worker = null;
        if (ui.job && ui.job.payload) runInline(ui.job.id, ui.job.payload);
      };
    } catch (e) { worker = null; noWorker = true; }
    return worker;
  }
  function onWorkerMsg(e) {
    const m = e.data;
    if (!ui.job || m.id !== ui.job.id) return;
    if (m.progress != null) { if (ui.redundancy) { ui.redundancy.progress = m.progress; if (ui.tab === 'solver') renderPanel(); } return; }
    finishJob(m);
  }
  function finishJob(m) {
    const job = ui.job; ui.job = null;
    if (job.kind === 'solve') {
      ui.solver = { limit: job.limit, res: m.ok ? m.res : null, error: m.ok ? null : m.error };
      ui.solIdx = 0;
      if (m.ok) {
        const k = m.res.solutions.length;
        toast(k === 1 && !m.res.aborted ? 'Unique solution ✓' : k === 0 ? (m.res.aborted ? 'Search stopped' : 'No solution ✗') : k + ' solutions', k === 1 ? 'ok' : 'warn');
      }
    } else {
      ui.redundancy = { res: m.ok ? m.res : null };
      if (!m.ok) ui.solver = { error: m.error };
    }
    render();
  }
  function startJob(kind, payload, extra = {}) {
    stopJob(true);
    const id = ++jobSeq;
    ui.job = Object.assign({ id, kind, payload }, extra);
    const w = getWorker();
    if (w) w.postMessage(Object.assign({ id }, payload));
    else runInline(id, payload);
  }
  function runInline(id, payload) {          // main-thread fallback
    setTimeout(() => {
      if (!ui.job || ui.job.id !== id) return;
      try {
        const Wd = Core.buildWorld(payload.puzzle);
        if (payload.cmd === 'solve') finishJob({ id, ok: true, res: Core.solve(Wd, payload.opts) });
        else {
          const base = Core.solve(Wd, Object.assign({}, payload.opts, { limit: 2 }));
          const items = Wd.rules.filter(r => r.enabled && !r.error && !r.builtin).map(r => { const s2 = Core.solve(Core.buildWorld(payload.puzzle), Object.assign({}, payload.opts, { limit: 2, exclude: [r.id] })); return { id: r.id, count: s2.solutions.length, aborted: s2.aborted }; });
          finishJob({ id, ok: true, res: { base: base.solutions.length, items } });
        }
      } catch (e) { finishJob({ id, ok: false, error: e.message }); }
    }, 30);
  }
  function stopJob(silent) {
    if (!ui.job) return;
    if (worker) { worker.terminate(); worker = null; }
    const kind = ui.job.kind; ui.job = null;
    if (kind === 'solve') ui.solver = null; else ui.redundancy = null;
    if (!silent) { toast('Stopped'); render(); }
  }
  function runSolver(limit) {
    ui.tab = 'solver';
    startJob('solve', { cmd: 'solve', puzzle: state, opts: { limit, timeMs: 60000, nodeLimit: 2e7 } }, { limit });
    ui.solver = { running: true, limit };
    ui.showSol = false;
    render();
  }
  function runRedundancy() {
    ui.tab = 'solver';
    startJob('redundancy', { cmd: 'redundancy', puzzle: state, opts: { timeMs: 30000, nodeLimit: 5e6 } });
    ui.redundancy = { running: true, progress: 0 };
    render();
  }

  /* ================================================================== *
   *  Print / PDF
   * ================================================================== */
  /* ---- Share online ---- */
  function sharedCopy() {
    const keep = ['version', 'title', 'intro', 'rows', 'cols', 'walls', 'roomLabels', 'objectTypes', 'objects', 'people', 'sets', 'rules', 'settings'];
    const o = {};
    for (const k of keep) if (state[k] !== undefined) o[k] = JSON.parse(JSON.stringify(state[k]));
    o.people.forEach(p => { p.clues = (p.clues || []).filter(c => c.enabled !== false); });
    o.rules = (o.rules || []).filter(r => r.enabled !== false);
    const pr = state.print || {};
    o.print = { groups: !!pr.groups, groupsNote: pr.groupsNote || '' };
    return o;   // no intended solution, no solve-mode entries
  }
  function shareSite() {
    let site = '';
    try { site = localStorage.getItem('murdoku-site') || ''; } catch (e) { /* ignore */ }
    if (!site && /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) site = location.origin + location.pathname;
    return site || DEFAULT_SITE;
  }
  function openShareDialog() {
    const modal = $('#modal');
    const pr = state.print || {};
    const s = ui.solver, solved = s && s.res && !s.stale && !s.res.aborted ? s.res.solutions.length : null;
    const solverNote = solved === 1 ? '<div class="banner ok">The solver found exactly one solution.</div>'
      : solved === 0 ? '<div class="banner bad">The solver found no solution — check the clues before sharing.</div>'
      : solved > 1 ? '<div class="banner warn">The solver found more than one solution — players cannot get a unique answer yet.</div>'
      : '<div class="banner warn">Run the solver first (Solver tab) to make sure the puzzle has exactly one solution.</div>';
    modal.innerHTML = `<div class="mbox small"><div class="mhead"><b>Share online</b><button class="icon" data-mact="close">✕</button></div>
      <div class="mbody col">
        ${solverNote}
        <div class="note small">The link contains the whole puzzle (board, rules, clues and “Who is who”), but not your intended solution. Nothing is stored on a server: anyone with the link can open and solve it, and their progress is saved in their own browser.</div>
        <label class="chk"><input type="checkbox" id="sGroups" ${pr.groups ? 'checked' : ''}> show a “Who is who” block (the groups from the People tab)</label>
        <label>Line under “Who is who” <input id="sGroupsNote" value="${esc(pr.groupsNote || '')}" placeholder="e.g. Professors, postdocs and students are scientists."></label>
        <label>Address of the online version <input id="sSite" value="${esc(shareSite())}" placeholder="https://<your-name>.github.io/murdoku/"></label>
        <label>Link <textarea id="sLink" rows="4" readonly class="mono" style="word-break:break-all"></textarea></label>
        <div id="sInfo" class="small dim"></div>
        <div class="actions"><button class="primary" data-mact="copy">Copy link</button> <button data-mact="open">Open it</button> <button class="ghost" data-mact="close">Close</button></div>
      </div></div>`;
    modal.classList.remove('hidden');
    const snap = JSON.stringify(state);
    let changed = false, link = '';
    const update = async () => {
      const site = $('#sSite').value.trim();
      try { localStorage.setItem('murdoku-site', site); } catch (e) { /* ignore */ }
      const base = (site || location.href.split('#')[0]).replace(/#.*$/, '');
      link = base + '#p=' + await encodePuzzle(sharedCopy());
      $('#sLink').value = link;
      $('#sInfo').textContent = (site ? '' : 'No online address yet: this link only works on this computer. ') + link.length.toLocaleString() + ' characters.';
    };
    const collect = () => {
      const opts = Object.assign({}, state.print || {}, { groups: $('#sGroups').checked, groupsNote: $('#sGroupsNote').value });
      if (JSON.stringify(opts) !== JSON.stringify(state.print || {})) { state.print = opts; if (!changed) { pushHistory(snap); changed = true; } save(); }
      update();
    };
    const close = () => { modal.classList.add('hidden'); modal.oninput = modal.onchange = null; if (changed) render(); };
    modal.oninput = modal.onchange = () => collect();
    modal.onclick = async e => {
      if (e.target === modal) { close(); return; }
      const a = e.target.closest('[data-mact]'); if (!a) return;
      if (a.dataset.mact === 'close') { close(); return; }
      await update();
      if (a.dataset.mact === 'copy') {
        try { await navigator.clipboard.writeText(link); toast('Link copied', 'ok'); }
        catch (err) { $('#sLink').select(); document.execCommand('copy'); toast('Link copied', 'ok'); }
      }
      if (a.dataset.mact === 'open') window.open(link, '_blank');
    };
    update();
  }
  // Default "Label: value" lines for the case-file cover on the back of the puzzle page
  function defaultCoverText(larp) {
    const victim = state.people.find(p => p.role === 'victim');
    const nSus = state.people.filter(p => p.role !== 'victim').length;
    const no = 'SSI-' + new Date().getFullYear() + '-' + String(parseInt(hashStr(state.title || 'case'), 36) % 1000).padStart(3, '0');
    const c = culprit();
    return [
      'Case no.: ' + no,
      'Case: ' + (state.title || 'Untitled case'),
      victim ? 'Victim: ' + victim.name : null,
      'Suspects: ' + nSus,
      'Wanted: the ' + c,
      'Status: UNSOLVED',
      larp && victim ? 'Eyes only: ' + victim.name : 'Investigator: ____________',
    ].filter(Boolean).join('\n');
  }
  function openPrintDialog() {
    const modal = $('#modal');
    const o = Object.assign({ solution: true, math: false, coords: true, bw: false, paper: 'A4', orient: 'landscape', footer: 'Secret Santa ' + new Date().getFullYear() }, state.print || {});
    modal.innerHTML = `<div class="mbox small"><div class="mhead"><b>Export as PDF</b><button class="icon" data-mact="close">✕</button></div>
      <div class="mbody col">
        <label>Intro text <textarea id="pIntro" rows="3" placeholder="Leave empty for the classic intro">${esc(state.intro || '')}</textarea></label>
        <div class="row"><label>Paper <select id="pPaper"><option ${o.paper === 'A4' ? 'selected' : ''}>A4</option><option ${o.paper === 'Letter' ? 'selected' : ''}>Letter</option></select></label>
          <label>Orientation <select id="pOrient"><option value="landscape" ${o.orient === 'landscape' ? 'selected' : ''}>landscape</option><option value="portrait" ${o.orient === 'portrait' ? 'selected' : ''}>portrait</option></select></label></div>
        <label class="chk"><input type="checkbox" id="pCoords" ${o.coords ? 'checked' : ''}> row/column numbers</label>
        <label class="chk"><input type="checkbox" id="pBW" ${o.bw ? 'checked' : ''}> printer-friendly (no area colours)</label>
        <label class="chk"><input type="checkbox" id="pSol" ${o.solution ? 'checked' : ''}> add a solution page (needs the intended solution)</label>
        <label class="chk"><input type="checkbox" id="pMath" ${o.math ? 'checked' : ''}> add an appendix with every clue in math notation</label>
        <label class="chk"><input type="checkbox" id="pGroups" ${o.groups ? 'checked' : ''}> print a “Who is who” block under the rules (the groups from the People tab)</label>
        <label>Line under “Who is who” <input id="pGroupsNote" value="${esc(o.groupsNote || '')}" placeholder="e.g. Professors, postdocs and students are scientists."></label>
        <label class="chk"><input type="checkbox" id="pCover" ${o.cover ? 'checked' : ''}> add a “Top secret” case-file cover as page 2, for the back of the puzzle page (print double-sided, then fold)</label>
        <div class="row"><label>Fold <select id="pFold"><option value="long" ${o.fold !== 'short' ? 'selected' : ''}>along the long side (works with either duplex setting)</option><option value="short" ${o.fold === 'short' ? 'selected' : ''}>in half like a book</option></select></label></div>
        <label>Cover details, one “Label: value” per line <textarea id="pCoverText" rows="6">${esc(o.coverText != null ? o.coverText : defaultCoverText(o.larp))}</textarea></label>
        <label class="chk"><input type="checkbox" id="pLarp" ${o.larp ? 'checked' : ''}> LARP mode: hide the suspects’ clues on the puzzle page (“?”) and add a page of cut-out cards, one per suspect, with what they say when asked</label>
        <div class="note small">Your browser’s print dialog opens — choose “Save as PDF”. Enable “Background graphics” if colours are missing.</div>
        <div class="note small dim">Changes here are kept automatically.</div>
        <div class="actions"><button class="primary" data-mact="print">Print / Save as PDF</button> <button class="ghost" data-mact="close">Close</button></div>
      </div></div>`;
    modal.classList.remove('hidden');
    const snap = JSON.stringify(state);
    let changed = false;
    const collect = () => {
      const opts = { paper: $('#pPaper').value, orient: $('#pOrient').value, coords: $('#pCoords').checked, bw: $('#pBW').checked, solution: $('#pSol').checked, math: $('#pMath').checked, larp: $('#pLarp').checked, groups: $('#pGroups').checked, groupsNote: $('#pGroupsNote').value,
        cover: $('#pCover').checked, fold: $('#pFold').value, coverText: $('#pCoverText').value === defaultCoverText($('#pLarp').checked) ? null : $('#pCoverText').value };
      state.intro = $('#pIntro').value; state.print = opts;
      if (!changed) { pushHistory(snap); changed = true; }
      save();
      return opts;
    };
    const close = () => { modal.classList.add('hidden'); modal.oninput = modal.onchange = null; if (changed) render(); };
    modal.oninput = modal.onchange = () => collect();
    modal.onclick = e => {
      if (e.target === modal) { close(); return; }
      const a = e.target.closest('[data-mact]'); if (!a) return;
      if (a.dataset.mact === 'close') { close(); return; }
      const opts = collect();
      close();
      doPrint(opts);
    };
  }
  function doPrint(o, previewOnly) {
    rebuild();
    const victim = state.people.find(p => p.role === 'victim');
    const legendTypes = state.objectTypes.filter(t => state.objects.some(ob => ob.type === t.id));
    const sw = t => typeSwatch(t, 22, o.bw);
    const legend = (list, title) => list.length ? `<div class="lg"><div class="lgt">${title}</div>${list.map(t => `<span class="lgi">${sw(t)} ${esc(t.name)}</span>`).join('')}</div>` : '';
    const cards = state.people.map(p => {
      const pr = pron(p.gender), vic = p.role === 'victim';
      let lines = (p.clues || []).filter(c => c.enabled !== false && c.text).map(c => esc(c.text));
      if (o.larp && !vic) lines = ['<span class="pask">?</span> <i>Ask ' + pr.him + '!</i>'];
      if (vic) lines.unshift('<b>The Victim.</b>' + (state.settings.murderRule && state.settings.victimLine !== false ? ' ' + pr.He + ' ' + pr.was + ' alone with the ' + esc(culprit()) + '.' : ''));
      return `<div class="pc ${vic ? 'vic' : ''}"><div class="pav" style="background:${p.emoji ? '#fff' : (o.bw ? '#555' : p.color)}">${p.emoji || esc(initials(p.name))}</div><div><div class="pn">${esc(p.name)}</div>${lines.map(l => `<div class="pl">${l}</div>`).join('')}</div></div>`;
    }).join('');
    const globalTxt = state.rules.filter(r => r.enabled !== false && r.text).map(r => `<li>${esc(r.text)}</li>`).join('');
    const intro = state.intro ? esc(state.intro) : `${victim && culprit() === 'murderer' ? esc(victim.name) + ' was murdered! ' : ''}Can you find out who did it? Read each suspect’s clue and find their exact location on the crime scene.`;
    const portrait = o.orient === 'portrait';
    const board = boardSVG({ cs: 48, solution: {}, showCoords: o.coords, bw: o.bw }).svg;
    const page1 = `<section class="ppage ${portrait ? 'portrait' : ''}">
      <div class="pleft">
        <h1>${esc(state.title || 'Untitled case')}</h1>
        <p class="pintro">${intro}</p>
        <div class="prules"><b>Rules</b><ul>
          <li>Exactly one person per row and per column.</li>
          <li>“Beside” means directly left, right, above or below — and in the same area.</li>
          ${state.settings.murderRule && victim ? '<li><b>The ' + esc(culprit()) + ' was alone with the victim, in the same area.</b></li>' : ''}
          ${globalTxt}</ul></div>
        ${o.groups ? whoIsWhoHTML(o.groupsNote, 'wiwbox') : ''}
        <div class="pcards">${cards}</div>
        
      </div>
      <div class="pright"><div class="pboard">${board}</div>
        <div class="plegend">${legend(legendTypes.filter(t => !t.blocking), 'Can be occupied')}${legend(legendTypes.filter(t => t.blocking), 'Cannot be occupied')}</div>
      </div>
      
    </section>`;
    let page2 = '';
    const allPlaced = state.people.length && state.people.every(p => state.solution[p.id] != null);
    if (o.solution && allPlaced) {
      const m = Core.murdererOf(W, ui.pos);
      const sb = boardSVG({ cs: 48, solution: state.solution, showCoords: o.coords, bw: o.bw, names: true }).svg;
      page2 = `<section class="ppage solution ${portrait ? 'portrait' : ''}"><div class="pleft"><h1>${esc(state.title)} — solution</h1>
        <p class="pintro big">The ${esc(culprit())} was <b>${m >= 0 ? esc(state.people[m].name) : '?'}</b>.</p>
        <ul class="plist">${state.people.map(p => { const k = state.solution[p.id]; return `<li><b>${esc(p.name)}</b>: row ${rcOf(k)[0] + 1}, column ${rcOf(k)[1] + 1} — ${esc(roomName(W.roomOf[k]))}</li>`; }).join('')}</ul></div>
        <div class="pright"><div class="pboard">${sb}</div></div></section>`;
    } else if (o.solution) toast('Solution page skipped: place everyone in the intended solution first', 'warn');
    let page3 = '';
    if (o.math) {
      const rows = W.rules.filter(r => r.enabled).map(r => {
        let pm = r.src; try { pm = Core.pretty(Core.parse(r.src)); } catch (e) { /* keep raw */ }
        return `<tr><td>${esc(ownerName(r.owner))}</td><td>${esc(r.text)}</td><td class="mono">${esc(pm)}</td></tr>`;
      }).join('');
      page3 = `<section class="ppage appendix"><div class="full"><h1>${esc(state.title)} — the clues in math</h1>
        <p class="small">P = all people, S = suspects, M = men, W = women, R<sub>i</sub> / C<sub>j</sub> = squares in row i / column j, areas and object types are sets of squares; beside(X, A) = orthogonally next to a square of A in the same area. Plus: at most one person per row and column.</p>
        <table class="mtab"><tr><th>Who</th><th>Clue</th><th>Math</th></tr>${rows}</table></div></section>`;
    }
    const size = (o.paper === 'Letter' ? 'letter' : 'A4') + ' ' + (portrait ? 'portrait' : 'landscape');
    $('#printStyle').textContent = `@page { size: ${size}; margin: 9mm; }`;
    let pageLarp = '';
    if (o.larp) {
      const firstPerson = t => t
        .replace(/(^|[.!?]\s+)(He|She) was\b/g, '$1I was').replace(/(^|[.!?]\s+)(He|She) is\b/g, '$1I am')
        .replace(/(^|[.!?]\s+)(He|She) had\b/g, '$1I had').replace(/(^|[.!?]\s+)(He|She) (\w+s)\b/g, '$1I $3')
        .replace(/\b(his|her|their) (desk|office|area|room|row|column)\b/g, 'my $2');
      const cut = state.people.filter(p => p.role !== 'victim').map(p => {
        const lines = (p.clues || []).filter(c => c.enabled !== false && c.text).map(c => `<li>${esc(firstPerson(c.text.trim()))}</li>`).join('');
        return `<div class="cutcard"><div class="cuthead"><div class="pav" style="background:${p.emoji ? '#fff' : (o.bw ? '#555' : p.color)}">${p.emoji || esc(initials(p.name))}</div><div><div class="cutname">${esc(p.name)}</div><div class="cutsub">Your statement — tell it when ${victim ? esc(victim.name) : 'the detective'} asks you</div></div></div><ul>${lines || '<li><i>(no clue)</i></li>'}</ul></div>`;
      }).join('');
      pageLarp = `<section class="ppage cutouts"><div class="cutgrid">${cut}</div></section>`;
    }
    const pageCover = o.cover ? coverPage(o, victim) : '';
    $('#printArea').innerHTML = page1 + pageCover + pageLarp + page2 + page3;
    fitPrintPages(o, portrait);
    if (previewOnly) return;
    document.body.classList.add('printing');
    const done = () => { document.body.classList.remove('printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { window.print(); setTimeout(done, 1500); }, 120);
  }

  // Back of the puzzle page: a "top secret" case file that shows on the outside when folded.
  // Folded along the long side, the back half is drawn upside down (like a tent card), so the
  // folded sheet reads correctly whichever way the printer flips the second side.
  function coverPage(o, victim) {
    const txt = o.coverText != null ? o.coverText : defaultCoverText(o.larp);
    const rows = txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const i = l.indexOf(':');
      return i > 0 ? `<tr><th>${esc(l.slice(0, i))}</th><td>${esc(l.slice(i + 1).trim())}</td></tr>` : `<tr><td colspan="2">${esc(l)}</td></tr>`;
    }).join('');
    const seed = parseInt(hashStr(state.title || 'case'), 36);
    let rnd = seed || 7; const rand = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
    const red = o.bw ? '#333' : '#c3262e';
    const stamp = (label, w, h, fs, rot) => `<svg class="cstamp" viewBox="0 0 ${w} ${h}" style="transform:rotate(${rot}deg)">
      <defs><filter id="grunge${w}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="${seed % 97}" result="n"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -6 0 0 0 4.1" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter></defs>
      <g filter="url(#grunge${w})" fill="none" stroke="${red}"><rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="6" stroke-width="5"/><rect x="11" y="11" width="${w - 22}" height="${h - 22}" rx="3" stroke-width="1.6"/>
        <text x="${w / 2}" y="${h / 2 + fs * 0.36}" text-anchor="middle" font-size="${fs}" font-weight="900" letter-spacing="${fs * 0.08}" fill="${red}" stroke="none" font-family="Impact, 'Arial Black', Helvetica, sans-serif">${label}</text></g></svg>`;
    let x = 0, bars = '';
    while (x < 200) { const bw = 1 + Math.floor(rand() * 4); if (rand() > 0.4) bars += `<rect x="${x}" y="0" width="${bw}" height="40" fill="#111"/>`; x += bw + 1; }
    const barcode = `<svg class="cbar" viewBox="0 0 ${x} 40" preserveAspectRatio="none">${bars}</svg>`;
    let rings = '';
    for (let i = 0; i < 13; i++) {
      const rx = 6 + i * 3.1, ry = 8 + i * 3.9, gap = 6 + rand() * 30;
      rings += `<ellipse cx="60" cy="62" rx="${rx}" ry="${ry}" stroke-dasharray="${(40 + rand() * 60).toFixed(0)} ${gap.toFixed(0)}" stroke-dashoffset="${(rand() * 80).toFixed(0)}"/>`;
    }
    const finger = `<svg class="cfinger" viewBox="0 0 120 130"><g fill="none" stroke="#777" stroke-width="1.6" stroke-linecap="round" transform="rotate(-14 60 62)">${rings}</g></svg>`;
    const ring = `<svg class="cring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="rgba(130,85,40,.28)" stroke-width="3.2"/><circle cx="50" cy="50" r="37" fill="none" stroke="rgba(130,85,40,.14)" stroke-width="1.5" stroke-dasharray="120 40"/><path d="M 88 62 q 6 4 3 10" fill="none" stroke="rgba(130,85,40,.22)" stroke-width="2.4"/></svg>`;
    const nSus = state.people.filter(p => p.role !== 'victim').length;
    const front = `<div class="chalf cfront">
        <div class="cleft"><div class="chead">CASE FILE</div>${stamp('TOP SECRET', 360, 92, 56, -8)}</div>
        <table class="ctab">${rows}</table>
        ${ring}</div>`;
    const back = `<div class="chalf cback">
        ${stamp('CONFIDENTIAL', 300, 64, 38, 5)}
        <div class="ctext"><b>Evidence enclosed:</b> floor plan of the crime scene${nSus ? ` · statements of ${nSus} suspects` : ''}.<br>
        Not to be opened by anyone except ${o.larp && victim ? esc(victim.name) : 'the investigator'}.<br>If found, return unopened.</div>
        ${finger}${barcode}</div>`;
    return `<section class="ppage cover fold-${o.fold === 'short' ? 'short' : 'long'}">${o.fold === 'short' ? back + front : front + back}<div class="cfold"></div></section>`;
  }

  // Shrink the text column of each page until nothing is cut off (many suspects / long clues)
  function fitPrintPages(o, portrait) {
    const pa = $('#printArea');
    const pageW = (o.paper === 'Letter' ? (portrait ? 215.9 : 279.4) : (portrait ? 210 : 297)) - 18;
    const old = pa.getAttribute('style') || '';
    pa.setAttribute('style', `display:block;position:absolute;left:-10000px;top:0;width:${pageW}mm;visibility:hidden`);
    try {
      for (const left of pa.querySelectorAll('.ppage .pleft')) {
        const parts = [...left.querySelectorAll('.pintro, .prules, .wiwbox, .pcards, .plist')];
        let f = 1;
        const over = () => left.scrollHeight > left.clientHeight + 1;
        while (over() && f > 0.5) { f = Math.round((f - 0.04) * 100) / 100; parts.forEach(el => { el.style.zoom = f; }); }
        if (over()) toast('The clues are too long to fit on one page — shorten some texts', 'warn');
      }
    } finally { pa.setAttribute('style', old); }
  }

  /* ================================================================== *
   *  File I/O, grid resize
   * ================================================================== */
  function download(name, text, type = 'application/json') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function resizeGrid(R, C) {
    R = Math.max(2, Math.min(20, R | 0)); C = Math.max(2, Math.min(20, C | 0));
    if (R === state.rows && C === state.cols) return;
    mutate(() => {
      const oldC = state.cols;
      const map = k => { const r = (k / oldC) | 0, c = k % oldC; return r < R && c < C ? r * C + c : -1; };
      state.walls = state.walls.filter(w => { const [t, r, c] = w.split(','); return t === 'h' ? (+r < R && +c < C) : (+r < R && +c < C); });
      state.objects.forEach(o => { o.cells = o.cells.map(map).filter(k => k >= 0); });
      state.objects = state.objects.filter(o => o.cells.length);
      for (const id of Object.keys(state.solution)) { const k = map(state.solution[id]); if (k < 0) delete state.solution[id]; else state.solution[id] = k; }
      state.roomLabels = state.roomLabels.filter(L => L.r < R && L.c < C);
      state.rows = R; state.cols = C;
    });
  }

  /* ================================================================== *
   *  Wiring
   * ================================================================== */
  function init() {
    window.addEventListener('hashchange', () => { if (PLAYER || /^#p=/.test(location.hash)) location.reload(); });
    if (PLAYER) { startPlayer(); return; }
    let loaded = null;
    try { loaded = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { loaded = null; }
    state = loaded ? normalize(loaded) : normalize(JSON.parse(JSON.stringify(window.MurdokuExample)));
    setup();
  }
  function startPlayer() {
    ui.player = true; ui.play = true;
    document.body.classList.add('player', 'playing');
    const code = decodeURIComponent(location.hash.slice(3));
    ui.playerKey = 'murdoku-play-' + hashStr(code);
    decodePuzzle(code).then(p => {
      if (!p || !p.rows || !p.cols) throw new Error('no puzzle in the link');
      state = normalize(p); state.solution = {};
      try {
        const saved = JSON.parse(localStorage.getItem(ui.playerKey) || 'null');
        if (saved && typeof saved === 'object') state.play = Object.assign({ pos: {}, marks: [], pencil: {}, auto: {} }, saved);
      } catch (e) { /* fresh start */ }
      const first = state.people.find(p => p.role !== 'victim') || state.people[0];
      if (first) ui.pen = first.id;
      document.title = (state.title || 'Murdoku') + ' — Murdoku';
      $('#title').readOnly = true;
      setup();
    }).catch(err => {
      document.body.classList.add('player-broken');
      $('#board').innerHTML = `<div class="banner bad" style="max-width:420px">This puzzle link is broken or incomplete (${esc(err.message)}). Ask for the link again and make sure it is copied in full.</div>`;
    });
  }
  function setup() {
    ensureLabels();

    $('#title').addEventListener('focus', () => { ui.snap = JSON.stringify(state); });
    $('#title').addEventListener('input', e => { state.title = e.target.value; save(); });
    $('#title').addEventListener('change', () => { pushHistory(ui.snap); renderTop(); });
    $('#difficulty').addEventListener('change', e => mutate(() => { state.difficulty = e.target.value; }));
    $('#resizeBtn').onclick = () => resizeGrid(+$('#rowsIn').value, +$('#colsIn').value);
    $('#undoBtn').onclick = undo; $('#redoBtn').onclick = redo;
    $('#newBtn').onclick = () => {
      if (!confirm('Start a new, empty puzzle? (The current one stays in your undo history — save it first if you want to keep it.)')) return;
      const R = +$('#rowsIn').value || 6, C = +$('#colsIn').value || 6;
      const snap = JSON.stringify(state);
      state = newPuzzle(Math.max(2, Math.min(20, R)), Math.max(2, Math.min(20, C)));
      ensureLabels(); pushHistory(snap); save(); ui.solver = null; ui.redundancy = null; ui.selObj = null; render();
    };
    $('#exampleBtn').onclick = () => {
      if (!confirm('Load the example puzzle? (Your current puzzle stays in the undo history.)')) return;
      const snap = JSON.stringify(state);
      state = normalize(JSON.parse(JSON.stringify(window.MurdokuExample)));
      ensureLabels(); pushHistory(snap); save(); ui.solver = null; ui.redundancy = null; render();
    };
    $('#saveBtn').onclick = () => download((Core.ident(state.title || 'murdoku') || 'murdoku') + '.murdoku.json', JSON.stringify(state, null, 1));
    $('#openBtn').onclick = () => $('#fileIn').click();
    $('#fileIn').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(txt => {
        try {
          const p = JSON.parse(txt);
          if (!p.rows || !p.cols) throw new Error('not a Murdoku Builder file');
          const snap = JSON.stringify(state);
          state = normalize(p); ensureLabels(); pushHistory(snap); save(); ui.solver = null; ui.redundancy = null; render();
          toast('Loaded ' + f.name, 'ok');
        } catch (err) { toast('Could not open: ' + err.message, 'bad'); }
      });
      e.target.value = '';
    };
    $('#pdfBtn').onclick = openPrintDialog;
    $('#shareBtn').onclick = openShareDialog;
    $('#playBtn').onclick = () => { ui.play = !ui.play; ui.selObj = null; ui.drag = null; ui.hover = null; render(); };
    const playClickHandler = e => {
      if (!ui.play) return;
      const pen = e.target.closest('[data-pen]');
      if (pen) { ui.pen = pen.dataset.pen; renderTools(); renderPanel(); return; }
      const a = e.target.closest('[data-pact]'); if (!a) return;
      const act = a.dataset.pact;
      if (act === 'clear') { if (!confirm('Clear all your entries on the board?')) return; playChange(() => { state.play.pos = {}; state.play.marks = []; state.play.pencil = {}; state.play.auto = {}; }); }
      if (act === 'undo') playUndo();
      if (act === 'check') playCheckAgainstSolution();
      if (act === 'useAsSolution') {
        const pl = playInfo();
        if (!pl.placed) { toast('Place some people first', 'warn'); return; }
        if (Object.keys(state.solution).length && !confirm('Replace the current intended solution with your entries?')) return;
        mutate(() => { state.solution = Object.assign({}, pl.pos); });
        toast('Intended solution set (' + pl.placed + ' people)', 'ok');
      }
    };
    $('#palette').addEventListener('click', playClickHandler, true);
    $('#panel').addEventListener('click', playClickHandler, true);
    $('#panel').addEventListener('change', e => {
      if (!ui.play) return;
      const a = e.target.closest('[data-pact]'); if (!a) return;
      if (a.dataset.pact === 'toggleCheck') ui.playCheck = a.checked;
      if (a.dataset.pact === 'toggleShade') ui.playShade = a.checked;
      renderBoard(); renderPanel();
    }, true);

    $$('.tool').forEach(b => b.onclick = () => { ui.tool = b.dataset.tool; ui.hoverEdge = null; renderTools(); renderBoard(); });

    $('#palette').addEventListener('click', e => {
      const t = e.target.closest('[data-type]');
      if (t) { ui.typeId = t.dataset.type; ui.tool = 'object'; renderTools(); renderBoard(); return; }
      const p = e.target.closest('[data-person]');
      if (p) { ui.personId = p.dataset.person; ui.tool = 'person'; renderTools(); renderBoard(); }
    });
    $('#palette').addEventListener('dragstart', e => {
      const t = e.target.closest('[data-type]'), p = e.target.closest('[data-person]');
      const data = t ? { kind: 'type', id: t.dataset.type } : p ? { kind: 'person', id: p.dataset.person } : null;
      if (data) { e.dataTransfer.setData('text/plain', JSON.stringify(data)); e.dataTransfer.effectAllowed = 'copy'; }
    });
    const board = $('#board');
    board.addEventListener('dragover', e => { e.preventDefault(); const g = evtGrid(e); ui.hover = g && g.inside ? [g.r, g.c] : null; renderBoard(); });
    board.addEventListener('drop', e => {
      e.preventDefault();
      if (ui.play) return;
      let data; try { data = JSON.parse(e.dataTransfer.getData('text/plain')); } catch (err) { return; }
      const g = evtGrid(e); if (!g || !g.inside) return;
      if (data.kind === 'type') { ui.typeId = data.id; addObjectCells(data.id, [g.k], false); }
      if (data.kind === 'person') placePerson(data.id, g.k);
    });
    board.addEventListener('pointerdown', onBoardDown);
    board.addEventListener('pointermove', onBoardMove);
    board.addEventListener('pointerup', onBoardUp);
    board.addEventListener('pointerleave', () => { if (ui.press) { clearTimeout(ui.press.timer); ui.press = null; } });
    board.addEventListener('pointercancel', () => { if (ui.press) { clearTimeout(ui.press.timer); ui.press = null; } });
    board.addEventListener('pointerleave', () => { if (!ui.drag) { ui.hover = null; ui.hoverEdge = null; renderBoard(); } });
    board.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (ui.play) { if (Date.now() - (ui.lastLong || 0) < 1000) return; const g = evtGrid(e); if (g && g.inside) playErase(g.k); return; }
      const tok = e.target.closest('[data-person]');
      if (tok && !ui.showSol) { mutate(() => { delete state.solution[tok.dataset.person]; }); return; }
      const g = evtGrid(e); if (!g || !g.inside) return;
      const ob = topObjectAt(g.k);
      if (ob) mutate(() => { state.objects = state.objects.filter(o => o !== ob); });
    });
    board.addEventListener('dblclick', e => {
      const g = evtGrid(e); if (ui.play || !g || !g.inside || ui.tool === 'wall') return;
      const L = labelOfRoom(W.roomOf[g.k]); if (!L) return;
      const nm = prompt('Name of this area:', L.name);
      if (nm && nm.trim() && nm !== L.name) { const old = L.name; mutate(() => { const l = state.roomLabels.find(x => x.id === L.id); l.name = nm.trim(); renameEverywhere(old, l.name, 'label'); }); }
    });

    const panel = $('#panel');
    panel.addEventListener('focusin', onPanelFocus);
    panel.addEventListener('input', onPanelInput);
    panel.addEventListener('change', onPanelChange);
    panel.addEventListener('click', onPanelClick);
    panel.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') e.target.blur(); });

    document.addEventListener('keydown', e => {
      const inField = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if (ui.play && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !inField) { e.preventDefault(); playUndo(); return; }
      if (ui.player && (e.metaKey || e.ctrlKey) && /^[ysz]$/i.test(e.key)) { e.preventDefault(); return; }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !inField) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && !inField) { e.preventDefault(); redo(); return; }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); $('#saveBtn').click(); return; }
      if (inField || e.metaKey || e.ctrlKey || e.altKey) return;
      if (ui.play) {
        if (e.key === 'x' || e.key === 'X') ui.pen = 'mark';
        else if (e.key === 'e' || e.key === 'E') ui.pen = 'erase';
        else if (/^[1-9]$/.test(e.key) && state.people[+e.key - 1]) ui.pen = state.people[+e.key - 1].id;
        else if (e.key === 'Escape') { if (!ui.player) { ui.play = false; render(); } return; }
        else return;
        renderTools(); renderPanel(); return;
      }
      if (e.key === 'Escape') { $('#modal').classList.add('hidden'); ui.selObj = null; ui.drag = null; renderBoard(); }
      if ((e.key === 'Delete' || e.key === 'Backspace') && ui.selObj) { e.preventDefault(); const id = ui.selObj; ui.selObj = null; mutate(() => { state.objects = state.objects.filter(o => o.id !== id); }); }
      if ((e.key === 'r' || e.key === 'R') && ui.selObj) { e.preventDefault(); rotateObject(ui.selObj); return; }
      const map = { v: 'select', w: 'wall', o: 'object', e: 'erase', p: 'person' };
      if (map[e.key]) { ui.tool = map[e.key]; renderTools(); renderBoard(); }
    });
    window.addEventListener('resize', () => renderBoard());
    $('#selBar').addEventListener('click', e => {
      const b = e.target.closest('[data-sel]'); if (!b || !ui.selObj) return;
      if (b.dataset.sel === 'rotate') rotateObject(ui.selObj);
      else { const id = ui.selObj; ui.selObj = null; mutate(() => { state.objects = state.objects.filter(o => o.id !== id); }); }
    });
    render(); afterPanel();
    if (location.hash.startsWith('#print-test')) {   // used to test the PDF layout headlessly
      const hs = location.hash, extra = {};
      if (hs.includes('larp')) Object.assign(extra, { larp: true, solution: false, math: false });
      if (hs.includes('cover')) Object.assign(extra, { cover: true, fold: hs.includes('short') ? 'short' : 'long' });
      doPrint(Object.assign({ solution: true, math: true, coords: true, bw: false, paper: 'A4', orient: 'landscape' }, state.print || {}, extra), true);
      document.body.classList.add('printing');
    }
  }

  window.addEventListener('DOMContentLoaded', init);
  window.MurdokuApp = { get state() { return state; }, get world() { return W; }, render, Core,
    printPreview: o => doPrint(Object.assign({ solution: true, math: true, coords: true, bw: false, paper: 'A4', orient: 'landscape' }, o || {}), true) };
})();
