/* Murdoku Builder — core engine.
 *
 *   geometry (rooms from walls), the rule language (lexer, parser, pretty-printer),
 *   a three-valued (true / false / unknown) evaluator that works on partial
 *   placements, and a backtracking solver.
 *
 * Everything lives inside one function so that the very same code can be shipped
 * into a Web Worker with MurdokuCore.toString() (works even from file://).
 */
function MurdokuCore() {
  'use strict';

  /* ------------------------------------------------------------------ *
   *  Basics
   * ------------------------------------------------------------------ */
  const U = Object.freeze({ t: 'U' });           // "unknown" in three-valued logic
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  class RuleError extends Error {
    constructor(msg, pos) { super(msg); this.pos = pos; }
  }

  function ident(name) {
    let s = String(name == null ? '' : name).trim()
      .replace(/[^\p{L}\p{N}_]+/gu, '_').replace(/^_+|_+$/g, '');
    if (!s) s = '_';
    if (/^\p{N}/u.test(s)) s = '_' + s;
    return s;
  }

  /* ------------------------------------------------------------------ *
   *  Geometry
   *  wall keys (0-based): 'h,r,c' = wall between (r-1,c) and (r,c)
   *                       'v,r,c' = wall between (r,c-1) and (r,c)
   * ------------------------------------------------------------------ */
  function wallBetween(walls, r1, c1, r2, c2) {
    if (r1 === r2) return walls.has('v,' + r1 + ',' + Math.max(c1, c2));
    return walls.has('h,' + Math.max(r1, r2) + ',' + c1);
  }

  function computeRooms(p) {
    const R = p.rows, C = p.cols, walls = new Set(p.walls || []);
    const roomOf = new Int32Array(R * C).fill(-1);
    const rooms = [];
    for (let k = 0; k < R * C; k++) {
      if (roomOf[k] >= 0) continue;
      const idx = rooms.length, cells = [], st = [k];
      roomOf[k] = idx;
      while (st.length) {
        const q = st.pop(); cells.push(q);
        const r = (q / C) | 0, c = q % C;
        for (const [dr, dc] of DIRS) {
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || cc < 0 || rr >= R || cc >= C) continue;
          const nk = rr * C + cc;
          if (roomOf[nk] >= 0 || wallBetween(walls, r, c, rr, cc)) continue;
          roomOf[nk] = idx; st.push(nk);
        }
      }
      cells.sort((a, b) => a - b);
      rooms.push({ idx, cells, labels: [] });
    }
    for (const L of (p.roomLabels || [])) {
      if (L.r >= 0 && L.c >= 0 && L.r < R && L.c < C) rooms[roomOf[L.r * C + L.c]].labels.push(L);
    }
    const conflicts = [];
    for (const rm of rooms) { rm.label = rm.labels[0] || null; if (rm.labels.length > 1) conflicts.push(rm); }
    return { roomOf, rooms, conflicts, walls };
  }

  /* ------------------------------------------------------------------ *
   *  Lexer
   * ------------------------------------------------------------------ */
  const KEYWORDS = {
    forall: 'forall', exists: 'exists', in: 'in', notin: 'notin', and: 'and', or: 'or',
    not: 'not', implies: 'imp', iff: 'iff', union: 'union', inter: 'inter',
    intersect: 'inter', mod: 'mod', true: 'true', false: 'false', empty: 'empty', subset: 'sub'
  };
  const SYMBOLS = [
    ['<=>', 'iff'], ['⇔', 'iff'], ['↔', 'iff'], ['=>', 'imp'], ['->', 'imp'], ['⇒', 'imp'], ['→', 'imp'],
    ['!=', 'ne'], ['≠', 'ne'], ['<=', 'le'], ['≤', 'le'], ['>=', 'ge'], ['≥', 'ge'], ['<', 'lt'], ['>', 'gt'],
    ['==', 'eq'], ['=', 'eq'], ['∈', 'in'], ['∉', 'notin'], ['⊆', 'sub'],
    ['∧', 'and'], ['&&', 'and'], ['&', 'and'], ['∨', 'or'], ['¬', 'not'], ['!', 'not'], ['~', 'not'],
    ['∪', 'union'], ['∩', 'inter'], ['\\', 'minus'], ['∖', 'minus'], ['−', 'minus'], ['-', 'minus'],
    ['+', 'plus'], ['*', 'times'], ['·', 'times'], ['×', 'times'], ['%', 'mod'],
    ['(', '('], [')', ')'], ['{', '{'], ['}', '}'], [',', ','], [':', ':'], ['.', ':'], ['|', '|'],
    ['∅', 'empty'], ['∀', 'forall'], ['∃!', 'exists1'], ['∃', 'exists']
  ];
  const SUBDIGITS = '₀₁₂₃₄₅₆₇₈₉';
  const ID_RE = /[\p{L}_][\p{L}\p{N}_]*/uy;

  function tokenize(src) {
    const toks = [];
    let i = 0;
    const n = src.length;
    outer:
    while (i < n) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9]/.test(ch)) {
        let j = i; while (j < n && /[0-9]/.test(src[j])) j++;
        toks.push({ t: 'num', v: parseInt(src.slice(i, j), 10), pos: i, end: j }); i = j; continue;
      }
      if (ch === '"' || ch === '“' || ch === '`') {
        const close = ch === '“' ? '”' : ch;
        const j = src.indexOf(close, i + 1);
        if (j < 0) throw new RuleError('Unclosed quote', i);
        toks.push({ t: 'id', v: ident(src.slice(i + 1, j)), pos: i, end: j + 1, quoted: true }); i = j + 1; continue;
      }
      ID_RE.lastIndex = i;
      const m = ID_RE.exec(src);
      if (m) {
        let word = m[0], j = i + word.length;
        if (SUBDIGITS.includes(src[j] || '#')) {           // R₃  ->  R_3
          let d = ''; while (j < n && SUBDIGITS.includes(src[j])) { d += SUBDIGITS.indexOf(src[j]); j++; }
          word += '_' + d;
        }
        if (Object.prototype.hasOwnProperty.call(KEYWORDS, word)) {
          let kw = KEYWORDS[word];
          if (kw === 'exists' && src[j] === '!') { kw = 'exists1'; j++; }
          toks.push({ t: kw, pos: i, end: j });
        } else {
          toks.push({ t: 'id', v: word, pos: i, end: j });
        }
        i = j; continue;
      }
      for (const [s, t] of SYMBOLS) {
        if (src.startsWith(s, i)) { toks.push({ t, pos: i, end: i + s.length }); i += s.length; continue outer; }
      }
      throw new RuleError('Unexpected character “' + ch + '”', i);
    }
    toks.push({ t: 'eof', pos: n, end: n });
    return toks;
  }

  /* ------------------------------------------------------------------ *
   *  Parser  (precedence, low -> high)
   *    quantifier  ⇔  ⇒  ∨  ∧  ¬  comparison(= ≠ < ≤ > ≥ ∈ ∉ ⊆)
   *    ∪ ∖ + −     ∩ · mod     unary −     primary
   * ------------------------------------------------------------------ */
  const CMP_OPS = new Set(['eq', 'ne', 'lt', 'le', 'gt', 'ge', 'in', 'notin', 'sub']);
  const TOKEN_TEXT = { eof: 'end of rule', id: 'a name', num: 'a number' };

  function parse(src) {
    const toks = tokenize(src);
    let p = 0;
    const peek = (o = 0) => toks[p + o];
    const next = () => toks[p++];
    const fail = (msg, tok) => { throw new RuleError(msg, (tok || peek()).pos); };
    const expect = (t) => {
      if (peek().t !== t) fail('Expected “' + t + '” but found ' + describe(peek()));
      return next();
    };
    function describe(tok) {
      if (tok.t === 'id') return '“' + tok.v + '”';
      if (tok.t === 'num') return String(tok.v);
      return TOKEN_TEXT[tok.t] || '“' + src.slice(tok.pos, tok.end) + '”';
    }

    function parseExpr() { return parseIff(); }
    function parseQuant() {
      const qt = next().t;
      const q = qt === 'forall' ? 'all' : qt === 'exists' ? 'ex' : 'ex1';
      const vars = [expect('id').v];
      while (peek().t === ',') { next(); vars.push(expect('id').v); }
      if (peek().t !== 'in') fail('Expected “∈” after the quantified variable');
      next();
      const set = parseAdd();
      expect(':');
      const body = parseExpr();
      return { k: 'quant', q, vars, set, body };
    }
    function parseIff() {
      let a = parseImp();
      while (peek().t === 'iff') { next(); a = { k: 'bin', op: 'iff', a, b: parseImp() }; }
      return a;
    }
    function parseImp() {
      const a = parseOr();
      if (peek().t === 'imp') { next(); return { k: 'bin', op: 'imp', a, b: parseImp() }; }
      return a;
    }
    function parseOr() {
      let a = parseAnd();
      while (peek().t === 'or') { next(); a = { k: 'bin', op: 'or', a, b: parseAnd() }; }
      return a;
    }
    function parseAnd() {
      let a = parseNot();
      while (peek().t === 'and') { next(); a = { k: 'bin', op: 'and', a, b: parseNot() }; }
      return a;
    }
    function parseNot() {
      const t = peek().t;
      if (t === 'not') { next(); return { k: 'un', op: 'not', a: parseNot() }; }
      if (t === 'forall' || t === 'exists' || t === 'exists1') return parseQuant();
      return parseCmp();
    }
    function parseCmp() {
      const a = parseAdd();
      const t = peek().t;
      if (CMP_OPS.has(t)) {
        next();
        const b = parseAdd();
        if (CMP_OPS.has(peek().t)) fail('Chained comparisons are not allowed — use ∧');
        return { k: 'bin', op: t, a, b };
      }
      return a;
    }
    function parseAdd() {
      let a = parseMul();
      for (;;) {
        const t = peek().t;
        if (t === 'union' || t === 'minus' || t === 'plus') { next(); a = { k: 'bin', op: t, a, b: parseMul() }; }
        else return a;
      }
    }
    function parseMul() {
      let a = parseUnary();
      for (;;) {
        const t = peek().t;
        if (t === 'inter' || t === 'times' || t === 'mod') { next(); a = { k: 'bin', op: t, a, b: parseUnary() }; }
        else return a;
      }
    }
    function parseUnary() {
      if (peek().t === 'minus') { next(); return { k: 'un', op: 'neg', a: parseUnary() }; }
      return parsePrimary();
    }
    function parsePrimary() {
      const tok = peek();
      switch (tok.t) {
        case 'num': next(); return { k: 'num', v: tok.v };
        case 'true': next(); return { k: 'bool', v: true };
        case 'false': next(); return { k: 'bool', v: false };
        case 'empty': next(); return { k: 'empty' };
        case 'id': {
          next();
          if (peek().t === '(') {
            next();
            const args = [];
            if (peek().t !== ')') { args.push(parseExpr()); while (peek().t === ',') { next(); args.push(parseExpr()); } }
            expect(')');
            return { k: 'call', name: tok.v, args, pos: tok.pos };
          }
          return { k: 'id', name: tok.v, pos: tok.pos };
        }
        case '(': {
          next();
          const e = parseExpr();
          if (peek().t === ',') { next(); const c = parseExpr(); expect(')'); return { k: 'cell', r: e, c }; }
          expect(')');
          return e;
        }
        case '{': {
          next();
          if (peek().t === '}') { next(); return { k: 'setlit', items: [] }; }
          if (peek().t === 'id' && peek(1).t === 'in') {
            const save = p;
            const v = next().v; next();
            const set = parseAdd();
            if (peek().t === ':') {
              next();
              const cond = parseExpr();
              expect('}');
              return { k: 'builder', v, set, cond };
            }
            p = save;
          }
          const items = [parseExpr()];
          while (peek().t === ',') { next(); items.push(parseExpr()); }
          expect('}');
          return { k: 'setlit', items };
        }
        case '|': {
          next();
          const e = parseAdd();
          expect('|');
          return { k: 'card', a: e };
        }
        case 'forall': case 'exists': case 'exists1':
          return parseQuant();
        default:
          fail('Unexpected ' + describe(tok));
      }
    }

    if (peek().t === 'eof') fail('The rule is empty');
    const ast = parseExpr();
    if (peek().t !== 'eof') fail('Unexpected ' + describe(peek()) + ' — missing operator?');
    return ast;
  }

  /* ------------------------------------------------------------------ *
   *  Pretty printer (Unicode, re-parseable)
   * ------------------------------------------------------------------ */
  const BIN = {
    iff: ['⇔', 2, 'l'], imp: ['⇒', 3, 'r'], or: ['∨', 4, 'l'], and: ['∧', 5, 'l'],
    eq: ['=', 7, 'n'], ne: ['≠', 7, 'n'], lt: ['<', 7, 'n'], le: ['≤', 7, 'n'], gt: ['>', 7, 'n'],
    ge: ['≥', 7, 'n'], in: ['∈', 7, 'n'], notin: ['∉', 7, 'n'], sub: ['⊆', 7, 'n'],
    union: ['∪', 8, 'l'], minus: ['∖', 8, 'l'], plus: ['+', 8, 'l'],
    inter: ['∩', 9, 'l'], times: ['·', 9, 'l'], mod: ['mod', 9, 'l']
  };
  const NUMERIC_CALLS = new Set(['row', 'col', 'num', 'nbeside', 'abs', 'dist', 'min', 'max', 'count', 'size']);
  function looksNumeric(n) {
    if (!n) return false;
    if (n.k === 'num' || n.k === 'card') return true;
    if (n.k === 'call') return NUMERIC_CALLS.has(n.name);
    if (n.k === 'un' && n.op === 'neg') return true;
    if (n.k === 'bin' && ['plus', 'times', 'mod'].includes(n.op)) return true;
    if (n.k === 'bin' && n.op === 'minus') return looksNumeric(n.a) || looksNumeric(n.b);
    return /^(nrows|ncols)$/.test(n.name || '');
  }
  function prettyId(name) {
    const m = /^([A-Za-z]+)_(\d+)$/.exec(name);
    if (m) return m[1] + m[2].split('').map(d => SUBDIGITS[+d]).join('');
    return name;
  }
  function pretty(node, ctx = 0) {
    let s, prec;
    switch (node.k) {
      case 'num': return String(node.v);
      case 'bool': return node.v ? 'true' : 'false';
      case 'empty': return '∅';
      case 'id': return prettyId(node.name);
      case 'call': return node.name + '(' + node.args.map(a => pretty(a, 0)).join(', ') + ')';
      case 'cell': return '(' + pretty(node.r, 0) + ', ' + pretty(node.c, 0) + ')';
      case 'card': return '|' + pretty(node.a, 0) + '|';
      case 'setlit': return '{' + node.items.map(a => pretty(a, 0)).join(', ') + '}';
      case 'builder': return '{' + node.v + ' ∈ ' + pretty(node.set, 9) + ' : ' + pretty(node.cond, 0) + '}';
      case 'un':
        if (node.op === 'not') { prec = 6; s = '¬' + pretty(node.a, 6); }
        else { prec = 10; s = '−' + pretty(node.a, 10); }
        break;
      case 'quant': {
        prec = 1;
        const q = node.q === 'all' ? '∀' : node.q === 'ex' ? '∃' : '∃!';
        s = q + ' ' + node.vars.join(', ') + ' ∈ ' + pretty(node.set, 9) + ': ' + pretty(node.body, 0);
        break;
      }
      case 'bin': {
        const [sym, pr, assoc] = BIN[node.op];
        prec = pr;
        let op = sym;
        if (node.op === 'minus') op = (looksNumeric(node.a) || looksNumeric(node.b)) ? '−' : '∖';
        const la = assoc === 'l' ? pr : pr + 1;
        const lb = assoc === 'r' ? pr : pr + 1;
        s = pretty(node.a, la) + ' ' + op + ' ' + pretty(node.b, lb);
        break;
      }
      default: return '?';
    }
    return prec < ctx ? '(' + s + ')' : s;
  }

  function collectIds(node, out = new Set()) {
    if (!node || typeof node !== 'object') return out;
    if (node.k === 'id') out.add(node.name);
    for (const key of ['a', 'b', 'set', 'body', 'cond', 'r', 'c']) if (node[key]) collectIds(node[key], out);
    if (node.args) node.args.forEach(a => collectIds(a, out));
    if (node.items) node.items.forEach(a => collectIds(a, out));
    return out;
  }
  function collectCalls(node, out = new Set()) {
    if (!node || typeof node !== 'object') return out;
    if (node.k === 'call') out.add(node.name);
    for (const key of ['a', 'b', 'set', 'body', 'cond', 'r', 'c']) if (node[key]) collectCalls(node[key], out);
    if (node.args) node.args.forEach(a => collectCalls(a, out));
    if (node.items) node.items.forEach(a => collectCalls(a, out));
    return out;
  }

  /* Rename identifier tokens inside a rule source (used when renaming a person/room/...) */
  function renameInSource(src, oldId, newId) {
    let toks;
    try { toks = tokenize(src); } catch (e) { return src; }
    let out = '', last = 0;
    for (const t of toks) {
      if (t.t === 'id' && t.v === oldId) {
        out += src.slice(last, t.pos) + (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(newId) ? newId : '"' + newId + '"');
        last = t.end;
      }
    }
    return out + src.slice(last);
  }

  /* ------------------------------------------------------------------ *
   *  Values
   *    booleans: true / false / U
   *    numbers:  number | {t:'I',lo,hi} (interval) | U
   *    person:   {t:'P', i}
   *    cell:     {t:'c', k, r, c}     (k = -1 for off-grid)
   *    set:      {t:'S', items: Map, maybe: Map|null, id?, room?, num?, instances?}
   * ------------------------------------------------------------------ */
  const isSet = v => v && v.t === 'S';
  function mkSet(items, maybe, extra) {
    const s = { t: 'S', items, maybe: maybe && maybe.size ? maybe : null };
    if (extra) Object.assign(s, extra);
    return s;
  }
  function keyOf(v) {
    if (typeof v === 'number') return 'n' + v;
    switch (v.t) {
      case 'c': return 'c' + v.k;
      case 'P': return 'p' + v.i;
      case 'S': return v.id || ('{' + [...v.items.keys()].sort().join(',') + '}');
    }
    throw new RuleError('This value cannot be put into a set');
  }
  function setFrom(arr, extra) {
    const m = new Map();
    for (const v of arr) m.set(keyOf(v), v);
    return mkSet(m, null, extra);
  }
  function kindOf(s) {
    if (s._kind !== undefined) return s._kind;
    let it = s.items.values().next();
    if (it.done && s.maybe) it = s.maybe.values().next();
    s._kind = it.done ? 'empty' : (typeof it.value === 'number' || it.value.t === 'I') ? 'n' : it.value.t;
    return s._kind;
  }
  function memb(s, key) {
    if (s.items.has(key)) return true;
    if (s.maybe && s.maybe.has(key)) return U;
    return false;
  }
  const and3 = (a, b) => (a === false || b === false) ? false : (a === true && b === true) ? true : U;
  const or3 = (a, b) => (a === true || b === true) ? true : (a === false && b === false) ? false : U;
  const not3 = a => a === U ? U : !a;
  const iv = x => typeof x === 'number' ? [x, x] : (x && x.t === 'I') ? [x.lo, x.hi] : null;
  const mkNum = (lo, hi) => lo === hi ? lo : { t: 'I', lo, hi };
  const EMPTY = mkSet(new Map(), null, { id: 'empty' });

  function bool(v, what) {
    if (v === true || v === false || v === U) return v;
    throw new RuleError((what || 'This part') + ' should be true/false, but it is ' + describeValue(v));
  }
  function describeValue(v) {
    if (v === U) return 'unknown';
    if (typeof v === 'number' || (v && v.t === 'I')) return 'a number';
    if (!v) return 'nothing';
    return { P: 'a person', c: 'a square', S: 'a set' }[v.t] || 'a value';
  }

  /* ------------------------------------------------------------------ *
   *  World: everything the evaluator needs, built from a puzzle JSON
   * ------------------------------------------------------------------ */
  function buildWorld(p, opts = {}) {
    const R = p.rows, C = p.cols, NC = R * C;
    const geo = computeRooms(p);
    const { roomOf, rooms, walls } = geo;
    const types = p.objectTypes || [];
    const typeById = new Map(types.map(t => [t.id, t]));
    const objects = (p.objects || []).filter(o => typeById.has(o.type) && o.cells && o.cells.length);
    const blocked = new Uint8Array(NC);
    for (const o of objects) if (typeById.get(o.type).blocking) for (const k of o.cells) if (k < NC) blocked[k] = 1;

    const cells = [];
    for (let k = 0; k < NC; k++) cells.push({ t: 'c', k, r: (k / C) | 0, c: k % C });
    const offCell = (r, c) => (r >= 0 && c >= 0 && r < R && c < C) ? cells[r * C + c] : { t: 'c', k: -1, r, c };

    // "beside": orthogonal neighbour, same area, no wall in between
    const nbrs = [];
    for (let k = 0; k < NC; k++) {
      const r = (k / C) | 0, c = k % C, list = [];
      for (const [dr, dc] of DIRS) {
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= R || cc >= C) continue;
        const nk = rr * C + cc;
        if (roomOf[nk] !== roomOf[k] || wallBetween(walls, r, c, rr, cc)) continue;
        list.push(nk);
      }
      nbrs.push(list);
    }

    const people = (p.people || []);
    const personVals = people.map((_, i) => ({ t: 'P', i }));
    const victimIdx = people.findIndex(x => x.role === 'victim');

    const names = new Map();
    const conflicts = [];
    const describe = new Map();
    function add(name, value, what) {
      if (names.has(name)) { conflicts.push('“' + name + '” is both ' + describe.get(name) + ' and ' + what + ' — rules will use the first.'); return; }
      names.set(name, value); describe.set(name, what);
    }

    // standard sets
    const P = setFrom(personVals, { id: 'set:P' });
    add('P', { kind: 'pset', value: P }, 'the set of all people');
    add('S', { kind: 'pset', value: setFrom(personVals.filter((_, i) => people[i].role !== 'victim'), { id: 'set:S' }) }, 'the set of suspects');
    add('M', { kind: 'pset', value: setFrom(personVals.filter((_, i) => people[i].gender === 'm'), { id: 'set:M' }) }, 'the set of men');
    add('W', { kind: 'pset', value: setFrom(personVals.filter((_, i) => people[i].gender === 'f'), { id: 'set:W' }) }, 'the set of women');
    if (victimIdx >= 0) add('Victim', { kind: 'person', value: personVals[victimIdx] }, 'the victim');
    add('nrows', { kind: 'const', value: R }, 'the number of rows');
    add('ncols', { kind: 'const', value: C }, 'the number of columns');
    add('Cells', { kind: 'cset', value: setFrom(cells, { id: 'set:Cells' }) }, 'all squares');
    add('Free', { kind: 'cset', value: setFrom(cells.filter(c => !blocked[c.k]), { id: 'set:Free' }) }, 'all squares that can be occupied');
    add('Blocked', { kind: 'cset', value: setFrom(cells.filter(c => blocked[c.k]), { id: 'set:Blocked' }) }, 'all squares that cannot be occupied');
    const rowSets = [], colSets = [];
    for (let r = 0; r < R; r++) { rowSets.push(setFrom(cells.slice(r * C, r * C + C), { id: 'row:' + r })); add('R_' + (r + 1), { kind: 'cset', value: rowSets[r] }, 'row ' + (r + 1)); }
    for (let c = 0; c < C; c++) { colSets.push(setFrom(cells.filter(x => x.c === c), { id: 'col:' + c })); add('C_' + (c + 1), { kind: 'cset', value: colSets[c] }, 'column ' + (c + 1)); }

    // rooms
    const roomSets = rooms.map(rm => setFrom(rm.cells.map(k => cells[k]), {
      id: 'room:' + rm.idx, room: rm.idx,
      num: rm.label && rm.label.num !== '' && rm.label.num != null && !isNaN(+rm.label.num) ? +rm.label.num : null,
      label: rm.label ? rm.label.name : 'Area ' + (rm.idx + 1)
    }));
    add('Rooms', { kind: 'rset', value: setFrom(roomSets, { id: 'set:Rooms' }) }, 'the set of all areas');
    rooms.forEach((rm, i) => { if (rm.label) add(ident(rm.label.name), { kind: 'cset', value: roomSets[i] }, 'an area'); });

    // object types
    const typeSets = new Map();
    for (const t of types) {
      const insts = objects.filter(o => o.type === t.id).map(o => setFrom(o.cells.filter(k => k < NC).map(k => cells[k]), { id: 'obj:' + o.id }));
      const all = new Set(); objects.filter(o => o.type === t.id).forEach(o => o.cells.forEach(k => k < NC && all.add(k)));
      const s = setFrom([...all].sort((a, b) => a - b).map(k => cells[k]), { id: 'type:' + t.id, instances: setFrom(insts, { id: 'inst:' + t.id }) });
      typeSets.set(t.id, s);
      add(ident(t.name), { kind: 'cset', value: s }, 'an object type');
    }

    // people & groups
    people.forEach((pp, i) => add(ident(pp.name), { kind: 'person', value: personVals[i] }, 'a person'));
    const groups = new Map();
    people.forEach((pp, i) => (pp.groups || []).forEach(g => {
      const gi = ident(g); if (!gi || gi === '_') return;
      if (!groups.has(gi)) groups.set(gi, []);
      groups.get(gi).push(personVals[i]);
    }));
    for (const [g, list] of groups) add(g, { kind: 'pset', value: setFrom(list, { id: 'grp:' + g }) }, 'a group of people');

    // user-defined sets (compiled lazily)
    for (const s of (p.sets || [])) {
      const nm = ident(s.name);
      let ast = null, err = null;
      try { ast = parse(s.expr || ''); } catch (e) { err = e; }
      add(nm, { kind: 'userset', ast, err, def: s }, 'a user-defined set');
    }

    const W = {
      p, R, C, NC, cells, offCell, roomOf, rooms, roomSets, rowSets, colSets, nbrs, blocked,
      people, personVals, victimIdx, names, conflicts, typeSets, objects, typeById,
      P, ctx: { pos: new Int32Array(people.length).fill(-1) },
      usersetFns: new Map()
    };

    // rules
    W.rules = [];
    const addRule = (r, owner) => {
      const rule = { id: r.id, owner, text: r.text || '', src: r.math || '', enabled: r.enabled !== false, builtin: !!r.builtin };
      try {
        rule.ast = parse(rule.src);
        rule.fn = compile(W, rule.ast, []);
        const deps = depsOf(W, rule.ast);
        rule.refs = deps.refs; rule.global = deps.global;
      } catch (e) {
        rule.error = e.message; rule.errorPos = e.pos;
      }
      W.rules.push(rule);
    };
    if (victimIdx >= 0 && !(p.settings && p.settings.murderRule === false)) {
      addRule({ id: 'builtin:murder', math: '|{p ∈ P : p ∈ room(Victim)}| = 2', text: 'The ' + ((p.settings && String(p.settings.culprit || '').trim()) || 'murderer') + ' was alone with the victim, in the same area.', builtin: true }, 'global');
    }
    people.forEach(pp => (pp.clues || []).forEach(cl => addRule(cl, pp.id)));
    (p.rules || []).forEach(r => addRule(r, 'global'));
    return W;
  }

  function depsOf(W, ast, seen = new Set()) {
    const refs = new Set(); let global = false;
    const calls = collectCalls(ast);
    if (calls.has('people')) global = true;
    for (const name of collectIds(ast)) {
      const e = W.names.get(name);
      if (!e) continue;
      if (e.kind === 'person') refs.add(e.value.i);
      else if (e.kind === 'pset') global = true;
      else if (e.kind === 'userset' && e.ast && !seen.has(name)) {
        seen.add(name);
        const d = depsOf(W, e.ast, seen);
        d.refs.forEach(x => refs.add(x));
        global = global || d.global;
      }
    }
    return { refs: [...refs], global };
  }

  /* ------------------------------------------------------------------ *
   *  Compiler: AST -> closure(env) -> value
   * ------------------------------------------------------------------ */
  function compile(W, node, scope) {
    const Cx = W.ctx;
    const cellOf = v => {
      if (v === U) return U;
      if (v && v.t === 'P') { const k = Cx.pos[v.i]; return k < 0 ? U : W.cells[k]; }
      if (v && v.t === 'c') return v;
      throw new RuleError('Expected a person or a square, got ' + describeValue(v));
    };
    const needSet = (v, what) => {
      if (v === U || isSet(v)) return v;
      if (v && v.t === 'P') { const c = cellOf(v); return c === U ? U : setFrom([c]); }
      if (v && v.t === 'c') return setFrom([v]);
      throw new RuleError((what || 'This') + ' should be a set, got ' + describeValue(v));
    };
    const num = (v, what) => {
      if (v === U || typeof v === 'number' || (v && v.t === 'I')) return v;
      throw new RuleError((what || 'This') + ' should be a number, got ' + describeValue(v));
    };
    const C1 = n => compile(W, n, scope);

    switch (node.k) {
      case 'num': { const v = node.v; return () => v; }
      case 'bool': { const v = node.v; return () => v; }
      case 'empty': return () => EMPTY;
      case 'id': {
        const j = scope.lastIndexOf(node.name);
        if (j >= 0) return env => env[j];
        const e = W.names.get(node.name);
        if (!e) throw new RuleError('Unknown name “' + node.name + '”', node.pos);
        if (e.kind === 'userset') {
          const g = userSet(W, node.name, e);
          return () => g([]);
        }
        const v = e.value;
        return () => v;
      }
      case 'cell': {
        const fr = C1(node.r), fc = C1(node.c);
        return env => {
          const r = fr(env), c = fc(env);
          if (r === U || c === U) return U;
          if (typeof r !== 'number' || typeof c !== 'number') return U;
          return W.offCell(r - 1, c - 1);
        };
      }
      case 'setlit': {
        const fs = node.items.map(C1);
        return env => {
          const m = new Map();
          for (const f of fs) { const v = f(env); if (v === U) return U; if (v && v.t === 'I') return U; m.set(keyOf(v), v); }
          return mkSet(m, null);
        };
      }
      case 'builder': {
        const fset = C1(node.set);
        const slot = scope.length;
        const fcond = compile(W, node.cond, scope.concat([node.v]));
        return env => {
          const A = needSet(fset(env), 'The set after ∈');
          if (A === U) return U;
          const items = new Map(), maybe = new Map();
          for (const [k, v] of A.items) {
            env[slot] = v;
            const r = bool(fcond(env), 'The condition after “:”');
            if (r === true) items.set(k, v); else if (r === U) maybe.set(k, v);
          }
          if (A.maybe) for (const [k, v] of A.maybe) {
            env[slot] = v;
            if (bool(fcond(env)) !== false) maybe.set(k, v);
          }
          return mkSet(items, maybe);
        };
      }
      case 'card': {
        const f = C1(node.a);
        return env => {
          const v = f(env);
          if (v === U) return U;
          if (isSet(v)) return v.maybe ? mkNum(v.items.size, v.items.size + v.maybe.size) : v.items.size;
          const n = iv(v);
          if (n) {
            if (n[0] >= 0) return mkNum(n[0], n[1]);
            if (n[1] <= 0) return mkNum(-n[1], -n[0]);
            return mkNum(0, Math.max(-n[0], n[1]));
          }
          throw new RuleError('|…| needs a set (size) or a number (absolute value)');
        };
      }
      case 'un': {
        const f = C1(node.a);
        if (node.op === 'not') return env => not3(bool(f(env), 'The part after ¬'));
        return env => { const n = iv(num(f(env))); return n ? mkNum(-n[1], -n[0]) : U; };
      }
      case 'quant': {
        const fset = C1(node.set);
        const slots = node.vars.map((_, j) => scope.length + j);
        const fbody = compile(W, node.body, scope.concat(node.vars));
        const q = node.q;
        return env => {
          const A = needSet(fset(env), 'The set after ∈');
          if (A === U) return U;
          if (q === 'ex1') {
            const [s, pos] = countSat(A, env, slots, 0, fbody);
            if (s > 1 || pos === 0) return false;
            if (s === 1 && pos === 1) return true;
            return U;
          }
          return quantLoop(q, A, env, slots, 0, fbody);
        };
      }
      case 'call': return compileCall(W, node, scope, { cellOf, needSet, num, C1 });
      case 'bin': return compileBin(W, node, scope, { cellOf, needSet, num, C1 });
    }
    throw new RuleError('Cannot evaluate this expression');
  }

  function quantLoop(q, A, env, slots, j, body) {
    const last = j === slots.length - 1;
    const step = () => last ? bool(body(env), 'The part after “:”') : quantLoop(q, A, env, slots, j + 1, body);
    if (q === 'all') {
      let res = true;
      for (const v of A.items.values()) { env[slots[j]] = v; const r = step(); if (r === false) return false; if (r === U) res = U; }
      if (A.maybe) for (const v of A.maybe.values()) { env[slots[j]] = v; if (step() !== true) res = U; }
      return res;
    }
    let res = false;
    for (const v of A.items.values()) { env[slots[j]] = v; const r = step(); if (r === true) return true; if (r === U) res = U; }
    if (A.maybe) for (const v of A.maybe.values()) { env[slots[j]] = v; if (step() !== false) res = U; }
    return res;
  }
  function countSat(A, env, slots, j, body) {
    const last = j === slots.length - 1;
    let sure = 0, possible = 0;
    const visit = (v, isSure) => {
      env[slots[j]] = v;
      if (last) {
        const r = bool(body(env));
        if (r === true && isSure) sure++;
        if (r !== false) possible++;
      } else {
        const [s, p] = countSat(A, env, slots, j + 1, body);
        if (isSure) sure += s;
        possible += p;
      }
    };
    for (const v of A.items.values()) visit(v, true);
    if (A.maybe) for (const v of A.maybe.values()) visit(v, false);
    return [sure, possible];
  }

  function userSet(W, name, e) {
    if (W.usersetFns.has(name)) {
      const f = W.usersetFns.get(name);
      if (f === 'compiling') throw new RuleError('The set “' + name + '” is defined in terms of itself');
      return f;
    }
    if (e.err) throw new RuleError('The set “' + name + '” has an error: ' + e.err.message);
    W.usersetFns.set(name, 'compiling');
    const f = compile(W, e.ast, []);
    W.usersetFns.set(name, f);
    return f;
  }

  function compileCall(W, node, scope, h) {
    const { cellOf, needSet, num, C1 } = h;
    const Cx = W.ctx;
    const a = node.args.map(C1);
    const arity = (n, sig) => { if (a.length !== n) throw new RuleError(node.name + ' needs ' + n + ' argument' + (n === 1 ? '' : 's') + ': ' + node.name + sig, node.pos); };
    const coord = (which) => env => { const c = cellOf(a[0](env)); return c === U ? U : (which === 'r' ? c.r + 1 : c.c + 1); };
    const shifted = (dr, dc) => env => { const c = cellOf(a[0](env)); return c === U ? U : W.offCell(c.r + dr, c.c + dc); };
    switch (node.name) {
      case 'row': arity(1, '(X)'); return coord('r');
      case 'col': arity(1, '(X)'); return coord('c');
      case 'room': case 'area': arity(1, '(X)');
        return env => { const c = cellOf(a[0](env)); if (c === U) return U; return c.k < 0 ? EMPTY : W.roomSets[W.roomOf[c.k]]; };
      case 'cell': arity(2, '(row, col)');
        return env => { const r = a[0](env), c = a[1](env); if (typeof r !== 'number' || typeof c !== 'number') return U; return W.offCell(r - 1, c - 1); };
      case 'above': case 'north': arity(1, '(X)'); return shifted(-1, 0);
      case 'below': case 'south': arity(1, '(X)'); return shifted(1, 0);
      case 'left': case 'west': arity(1, '(X)'); return shifted(0, -1);
      case 'right': case 'east': arity(1, '(X)'); return shifted(0, 1);
      case 'shift': arity(3, '(X, Δrow, Δcol)');
        return env => {
          const c = cellOf(a[0](env)), dr = a[1](env), dc = a[2](env);
          if (c === U || typeof dr !== 'number' || typeof dc !== 'number') return U;
          return W.offCell(c.r + dr, c.c + dc);
        };
      case 'row_cells': case 'rowcells': arity(1, '(i)');
        return env => { const n = a[0](env); if (typeof n !== 'number') return U; return W.rowSets[n - 1] || EMPTY; };
      case 'col_cells': case 'colcells': arity(1, '(j)');
        return env => { const n = a[0](env); if (typeof n !== 'number') return U; return W.colSets[n - 1] || EMPTY; };
      case 'beside': case 'nbeside': {
        arity(2, '(X, A)');
        const counting = node.name === 'nbeside';
        return env => {
          const c = cellOf(a[0](env));
          const B = needSet(a[1](env), 'The second argument of ' + node.name);
          if (c === U || B === U) return U;
          if (c.k < 0) return counting ? 0 : false;
          let sure = 0, maybe = 0;
          for (const nk of W.nbrs[c.k]) {
            const m = memb(B, 'c' + nk);
            if (m === true) { if (!counting) return true; sure++; } else if (m === U) maybe++;
          }
          if (counting) return mkNum(sure, sure + maybe);
          return maybe ? U : false;
        };
      }
      case 'adjacent': {               // orthogonally adjacent, ignoring areas and walls
        arity(2, '(X, Y)');
        return env => {
          const c1 = cellOf(a[0](env)), c2 = cellOf(a[1](env));
          if (c1 === U || c2 === U) return U;
          return Math.abs(c1.r - c2.r) + Math.abs(c1.c - c2.c) === 1;
        };
      }
      case 'dist': arity(2, '(X, Y)');
        return env => {
          const c1 = cellOf(a[0](env)), c2 = cellOf(a[1](env));
          if (c1 === U || c2 === U) return U;
          return Math.abs(c1.r - c2.r) + Math.abs(c1.c - c2.c);
        };
      case 'num': case 'number': arity(1, '(area)');
        return env => {
          const A = a[0](env);
          if (A === U) return U;
          if (!isSet(A) || A.room === undefined) throw new RuleError('num(…) needs an area, e.g. num(room(X))');
          if (A.num == null) throw new RuleError('Area “' + A.label + '” has no number (set it in the Areas tab)');
          return A.num;
        };
      case 'inst': case 'instances': arity(1, '(ObjectType)');
        return env => {
          const A = a[0](env);
          if (!isSet(A) || !A.instances) throw new RuleError('inst(…) needs an object type, e.g. inst(Chair)');
          return A.instances;
        };
      case 'people': arity(1, '(A)');
        return env => {
          const A = needSet(a[0](env));
          if (A === U) return U;
          const items = new Map(), maybe = new Map();
          for (const [k, v] of W.P.items) {
            const pk = Cx.pos[v.i];
            if (pk < 0) { if (kindOf(A) !== 'empty') maybe.set(k, v); continue; }
            const m = memb(A, 'c' + pk);
            if (m === true) items.set(k, v); else if (m === U) maybe.set(k, v);
          }
          return mkSet(items, maybe);
        };
      case 'count': case 'size': arity(1, '(A)');
        return env => { const A = needSet(a[0](env)); if (A === U) return U; return A.maybe ? mkNum(A.items.size, A.items.size + A.maybe.size) : A.items.size; };
      case 'abs': arity(1, '(n)');
        return env => { const n = iv(num(a[0](env))); if (!n) return U; if (n[0] >= 0) return mkNum(n[0], n[1]); if (n[1] <= 0) return mkNum(-n[1], -n[0]); return mkNum(0, Math.max(-n[0], n[1])); };
      case 'min': case 'max': {
        if (a.length < 1) throw new RuleError(node.name + ' needs at least one argument', node.pos);
        const isMin = node.name === 'min';
        return env => {
          let lo = null, hi = null;
          for (const f of a) {
            const n = iv(num(f(env))); if (!n) return U;
            if (lo === null) { lo = n[0]; hi = n[1]; }
            else if (isMin) { lo = Math.min(lo, n[0]); hi = Math.min(hi, n[1]); }
            else { lo = Math.max(lo, n[0]); hi = Math.max(hi, n[1]); }
          }
          return mkNum(lo, hi);
        };
      }
    }
    throw new RuleError('Unknown function “' + node.name + '”', node.pos);
  }

  function subset(A, B) {
    let res = true;
    for (const k of A.items.keys()) { const m = memb(B, k); if (m === false) return false; if (m === U) res = U; }
    if (A.maybe) for (const k of A.maybe.keys()) if (memb(B, k) !== true) res = U;
    return res;
  }
  function setUnion(A, B) {
    const items = new Map(A.items);
    for (const [k, v] of B.items) items.set(k, v);
    let maybe = null;
    for (const S of [A, B]) if (S.maybe) for (const [k, v] of S.maybe) if (!items.has(k)) (maybe || (maybe = new Map())).set(k, v);
    return mkSet(items, maybe);
  }
  function setInter(A, B) {
    if (A.items.size + (A.maybe ? A.maybe.size : 0) > B.items.size + (B.maybe ? B.maybe.size : 0)) [A, B] = [B, A];
    const items = new Map(), maybe = new Map();
    const visit = (k, v, ma) => { const r = and3(ma, memb(B, k)); if (r === true) items.set(k, v); else if (r === U) maybe.set(k, v); };
    for (const [k, v] of A.items) visit(k, v, true);
    if (A.maybe) for (const [k, v] of A.maybe) visit(k, v, U);
    return mkSet(items, maybe);
  }
  function setMinus(A, B) {
    const items = new Map(), maybe = new Map();
    const visit = (k, v, ma) => { const r = and3(ma, not3(memb(B, k))); if (r === true) items.set(k, v); else if (r === U) maybe.set(k, v); };
    for (const [k, v] of A.items) visit(k, v, true);
    if (A.maybe) for (const [k, v] of A.maybe) visit(k, v, U);
    return mkSet(items, maybe);
  }

  function compileBin(W, node, scope, h) {
    const { cellOf, needSet, num, C1 } = h;
    const Cx = W.ctx;
    const fa = C1(node.a), fb = C1(node.b);
    const op = node.op;
    const sym = BIN[op][0];

    function inOp(x, A) {
      if (x === U || A === U) return U;
      if (!isSet(A)) {
        if (A && (A.t === 'c' || A.t === 'P')) A = needSet(A);
        else throw new RuleError('The right side of ' + sym + ' must be a set');
        if (A === U) return U;
      }
      const kd = kindOf(A);
      if (kd === 'empty') return false;
      if (x.t === 'P') {
        if (kd === 'P') return memb(A, 'p' + x.i);
        if (kd === 'c') { const k = Cx.pos[x.i]; return k < 0 ? U : memb(A, 'c' + k); }
        if (kd === 'S') throw new RuleError('A person is never an element of a set of areas or sets. To say “X is in one of these areas”, write room(X) ' + sym + ' … (or ∃ r ∈ …: X ∈ r)');
        return false;
      }
      if (typeof x === 'number') return memb(A, 'n' + x);
      if (x.t === 'I') return U;
      return memb(A, keyOf(x));
    }
    function eqOp(x, y) {
      if (x === U || y === U) return U;
      const nx = iv(x), ny = iv(y);
      if (nx || ny) {
        if (!nx || !ny) throw new RuleError('Cannot compare a number with ' + describeValue(nx ? y : x));
        if (nx[0] === nx[1] && ny[0] === ny[1]) return nx[0] === ny[0];
        if (nx[1] < ny[0] || ny[1] < nx[0]) return false;
        return U;
      }
      if (x.t === 'P' && y.t === 'P') return x.i === y.i;
      if ((x.t === 'P' || x.t === 'c') && (y.t === 'P' || y.t === 'c')) {
        const cx = cellOf(x), cy = cellOf(y);
        if (cx === U || cy === U) return U;
        return cx.k === cy.k && cx.r === cy.r && cx.c === cy.c;
      }
      if (isSet(x) && isSet(y)) {
        if (x.id && y.id && !x.maybe && !y.maybe) return x.id === y.id || (subset(x, y) === true && subset(y, x) === true);
        return and3(subset(x, y), subset(y, x));
      }
      throw new RuleError('Cannot compare ' + describeValue(x) + ' with ' + describeValue(y));
    }
    function order(x, y, strict) {   // x < y  (or ≤)
      if (x === U || y === U) return U;
      const A = iv(num(x)), B = iv(num(y));
      if (!A || !B) return U;
      if (strict) { if (A[1] < B[0]) return true; if (A[0] >= B[1]) return false; return U; }
      if (A[1] <= B[0]) return true; if (A[0] > B[1]) return false; return U;
    }

    switch (op) {
      case 'and': return env => { const x = bool(fa(env), 'The left side of ∧'); if (x === false) return false; return and3(x, bool(fb(env), 'The right side of ∧')); };
      case 'or': return env => { const x = bool(fa(env), 'The left side of ∨'); if (x === true) return true; return or3(x, bool(fb(env), 'The right side of ∨')); };
      case 'imp': return env => { const x = bool(fa(env), 'The left side of ⇒'); if (x === false) return true; return or3(not3(x), bool(fb(env), 'The right side of ⇒')); };
      case 'iff': return env => { const x = bool(fa(env)), y = bool(fb(env)); if (x === U || y === U) return U; return x === y; };
      case 'eq': return env => eqOp(fa(env), fb(env));
      case 'ne': return env => not3(eqOp(fa(env), fb(env)));
      case 'lt': return env => order(fa(env), fb(env), true);
      case 'le': return env => order(fa(env), fb(env), false);
      case 'gt': return env => order(fb(env), fa(env), true);
      case 'ge': return env => order(fb(env), fa(env), false);
      case 'in': return env => inOp(fa(env), fb(env));
      case 'notin': return env => not3(inOp(fa(env), fb(env)));
      case 'sub': return env => { const A = needSet(fa(env)), B = needSet(fb(env)); if (A === U || B === U) return U; return subset(A, B); };
      case 'union': case 'inter': return env => {
        const A = needSet(fa(env), 'The left side of ' + sym), B = needSet(fb(env), 'The right side of ' + sym);
        if (A === U || B === U) return U;
        return op === 'union' ? setUnion(A, B) : setInter(A, B);
      };
      case 'minus': case 'plus': return env => {
        const x = fa(env), y = fb(env);
        if (x === U || y === U) return U;
        if (isSet(x) || isSet(y)) {
          const A = needSet(x), B = needSet(y);
          if (A === U || B === U) return U;
          return op === 'minus' ? setMinus(A, B) : setUnion(A, B);
        }
        const A = iv(num(x)), B = iv(num(y));
        if (!A || !B) return U;
        return op === 'plus' ? mkNum(A[0] + B[0], A[1] + B[1]) : mkNum(A[0] - B[1], A[1] - B[0]);
      };
      case 'times': return env => {
        const x = num(fa(env)), y = num(fb(env));
        if (typeof x === 'number' && typeof y === 'number') return x * y;
        return U;
      };
      case 'mod': return env => {
        const x = num(fa(env)), y = num(fb(env));
        if (typeof x === 'number' && typeof y === 'number') { if (y === 0) throw new RuleError('mod 0'); return ((x % y) + y) % y; }
        return U;
      };
    }
    throw new RuleError('Unknown operator');
  }

  /* ------------------------------------------------------------------ *
   *  Evaluation helpers
   * ------------------------------------------------------------------ */
  function posFromSolution(W, solution) {
    const pos = new Int32Array(W.people.length).fill(-1);
    W.people.forEach((pp, i) => { const k = solution ? solution[pp.id] : undefined; if (k != null && k >= 0 && k < W.NC) pos[i] = k; });
    return pos;
  }
  /* evaluate every rule on a (possibly partial) placement -> Map(ruleId -> true|false|'unknown'|{error}) */
  function evaluateRules(W, pos) {
    W.ctx.pos = pos;
    const out = new Map();
    for (const r of W.rules) {
      if (r.error) { out.set(r.id, { error: r.error }); continue; }
      try {
        const v = r.fn([]);
        if (v !== true && v !== false && v !== U) out.set(r.id, { error: 'A rule must be a statement (true/false), but this is ' + describeValue(v) });
        else out.set(r.id, v === U ? 'unknown' : v);
      } catch (e) { out.set(r.id, { error: e.message }); }
    }
    return out;
  }
  /* static members of a set expression (for the Sets tab preview) */
  function previewSet(W, src) {
    const ast = parse(src);
    const fn = compile(W, ast, []);
    W.ctx.pos = new Int32Array(W.people.length).fill(-1);
    return fn([]);
  }
  function describeMembers(W, v, max = 14) {
    if (v === U) return 'depends on where people are';
    if (typeof v === 'number') return String(v);
    if (v && v.t === 'I') return v.lo + '…' + v.hi;
    if (v === true || v === false) return String(v);
    if (!isSet(v)) return describeValue(v);
    const show = x => {
      if (typeof x === 'number') return String(x);
      if (x.t === 'P') return W.people[x.i].name;
      if (x.t === 'c') return '(' + (x.r + 1) + ',' + (x.c + 1) + ')';
      if (x.t === 'S') return x.label || (x.id && x.id.startsWith('obj:') ? 'object' : 'set');
      return '?';
    };
    const all = [...v.items.values()];
    let s = '{' + all.slice(0, max).map(show).join(', ') + (all.length > max ? ', … (' + all.length + ')' : '') + '}';
    if (v.maybe) s += ' + ' + v.maybe.size + ' depending on positions';
    return s;
  }

  /* ------------------------------------------------------------------ *
   *  Solver
   *    - at most one person per row and per column (structural)
   *    - nobody on a blocked square
   *    - all enabled rules (minus opts.exclude)
   *  Three-valued evaluation prunes as soon as a rule becomes false.
   * ------------------------------------------------------------------ */
  function solve(W, opts = {}) {
    const t0 = Date.now();
    const limit = opts.limit || 2;
    const nodeLimit = opts.nodeLimit || 5e6;
    const deadline = t0 + (opts.timeMs || 30000);
    const exclude = new Set(opts.exclude || []);
    const N = W.people.length;
    const res = { solutions: [], nodes: 0, aborted: false, errors: [], ms: 0 };
    if (!N) { res.errors.push('There are no people.'); return res; }
    const rules = W.rules.filter(r => r.enabled && !exclude.has(r.id));
    for (const r of rules) if (r.error) res.errors.push('Skipped (error): ' + (r.text || r.src) + ' — ' + r.error);
    const active = rules.filter(r => !r.error);
    if (N > W.R || N > W.C) { res.errors.push('More people (' + N + ') than rows (' + W.R + ') or columns (' + W.C + ') — impossible.'); res.ms = Date.now() - t0; return res; }

    const pos = new Int32Array(N).fill(-1);
    W.ctx.pos = pos;
    const env = [];
    const ok = r => r.fn(env) !== false;
    const refRules = [], afterRules = [];
    for (let i = 0; i < N; i++) {
      refRules.push(active.filter(r => r.refs.includes(i)));
      afterRules.push(active.filter(r => r.global || r.refs.includes(i)));
    }
    try {
      // initial domains: free squares where no rule is already violated
      const dom = [];
      for (let i = 0; i < N; i++) {
        const d = [];
        for (let k = 0; k < W.NC; k++) {
          if (W.blocked[k]) continue;
          pos[i] = k;
          if (active.every(ok)) d.push(k);
          pos[i] = -1;
        }
        dom.push(d);
      }
      res.domains = dom.map(d => d.length);
      const rowUsed = new Uint8Array(W.R), colUsed = new Uint8Array(W.C);
      let aborted = false;

      const rec = (nAssigned) => {
        if (aborted) return;
        res.nodes++;
        if (res.nodes > nodeLimit || ((res.nodes & 255) === 0 && Date.now() > deadline)) { aborted = true; return; }
        if (nAssigned === N) {
          if (active.every(r => r.fn(env) === true)) res.solutions.push(Array.from(pos));
          return;
        }
        // choose the unassigned person with the fewest options (forward checking)
        let best = -1, bestDom = null;
        for (let i = 0; i < N; i++) {
          if (pos[i] >= 0) continue;
          const d = [];
          for (const k of dom[i]) {
            if (rowUsed[W.cells[k].r] || colUsed[W.cells[k].c]) continue;
            pos[i] = k;
            let good = true;
            for (const r of refRules[i]) if (r.fn(env) === false) { good = false; break; }
            pos[i] = -1;
            if (good) d.push(k);
          }
          if (!d.length) return;
          if (!bestDom || d.length < bestDom.length) { best = i; bestDom = d; }
        }
        for (const k of bestDom) {
          const cell = W.cells[k];
          pos[best] = k; rowUsed[cell.r] = 1; colUsed[cell.c] = 1;
          let good = true;
          for (const r of afterRules[best]) if (r.fn(env) === false) { good = false; break; }
          if (good) rec(nAssigned + 1);
          pos[best] = -1; rowUsed[cell.r] = 0; colUsed[cell.c] = 0;
          if (aborted || res.solutions.length >= limit) return;
        }
      };
      rec(0);
      res.aborted = aborted;
    } catch (e) {
      res.errors.push(e.message);
      res.failed = true;
    }
    res.ms = Date.now() - t0;
    res.murderers = res.solutions.map(s => murdererOf(W, s));
    return res;
  }

  function murdererOf(W, pos) {
    if (W.victimIdx < 0) return -1;
    const vr = W.roomOf[pos[W.victimIdx]];
    const others = [];
    pos.forEach((k, i) => { if (i !== W.victimIdx && k >= 0 && W.roomOf[k] === vr) others.push(i); });
    return others.length === 1 ? others[0] : -1;
  }

  return {
    U, RuleError, ident, computeRooms, wallBetween, tokenize, parse, pretty, prettyId, renameInSource,
    buildWorld, evaluateRules, posFromSolution, previewSet, describeMembers, solve, murdererOf, collectIds
  };
}

/* Worker entry: the app ships "(MurdokuCore)(); (workerMain)(core)" into a Blob worker. */
function workerMain(Core) {
  self.onmessage = (e) => {
    const { id, cmd, puzzle, opts } = e.data;
    try {
      if (cmd === 'solve') {
        const W = Core.buildWorld(puzzle);
        const res = Core.solve(W, opts);
        self.postMessage({ id, ok: true, res });
      } else if (cmd === 'redundancy') {
        const W = Core.buildWorld(puzzle);
        const base = Core.solve(W, Object.assign({}, opts, { limit: 2 }));
        const out = { base: base.solutions.length, items: [] };
        const cand = W.rules.filter(r => r.enabled && !r.error && !r.builtin);
        cand.forEach((r, n) => {
          const W2 = Core.buildWorld(puzzle);
          const s = Core.solve(W2, Object.assign({}, opts, { limit: 2, exclude: [r.id] }));
          out.items.push({ id: r.id, count: s.solutions.length, aborted: s.aborted });
          self.postMessage({ id, progress: (n + 1) / cand.length });
        });
        self.postMessage({ id, ok: true, res: out });
      }
    } catch (err) {
      self.postMessage({ id, ok: false, error: String(err && err.message || err) });
    }
  };
}

if (typeof window !== 'undefined') window.MurdokuCore = MurdokuCore;
