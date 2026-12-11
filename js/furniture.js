/* Original top-down furniture drawings for the board (style: 'drawn').
 * Each painter gets the bounding box (x, y, w, h) of one object, the cell size cs,
 * the type colour, and returns SVG markup. Vertical objects are drawn rotated. */
window.MurdokuFurniture = (function () {
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  function shade(hex, f) {               // f < 0 darker, f > 0 lighter
    let h = String(hex || '#999').replace('#', '');
    if (h.length === 3) h = h.split('').map(x => x + x).join('');
    const n = parseInt(h, 16); let r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return '#' + [r, g, b].map(v => clamp(v).toString(16).padStart(2, '0')).join('');
  }
  const f2 = v => +v.toFixed(2);
  const rect = (x, y, w, h, rx, fill, extra = '') => `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(Math.max(0, w))}" height="${f2(Math.max(0, h))}" rx="${f2(rx)}" fill="${fill}" ${extra}/>`;
  const line = (x1, y1, x2, y2, col, sw, extra = '') => `<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" stroke="${col}" stroke-width="${f2(sw)}" stroke-linecap="round" ${extra}/>`;
  const shadow = (x, y, w, h, rx, cs) => rect(x + cs * 0.04, y + cs * 0.05, w, h, rx, '#000', 'fill-opacity=".14"');

  // draw in a horizontal frame (long side = width); rotate if the object is taller than wide
  function framed(x, y, w, h, fn) {
    if (h <= w) return fn(x, y, w, h);
    const cx = x + w / 2, cy = y + h / 2;
    return `<g transform="rotate(90 ${f2(cx)} ${f2(cy)})">${fn(cx - h / 2, cy - w / 2, h, w)}</g>`;
  }

  const P = {
    table(x, y, w, h, cs, col) {
      const p = cs * 0.1, X = x + p, Y = y + p, W = w - 2 * p, H = h - 2 * p, rx = cs * 0.08;
      const grain = [];
      const horiz = W >= H;
      for (let i = 1; i <= 3; i++) {
        if (horiz) { const yy = Y + H * i / 4; grain.push(line(X + W * 0.08, yy, X + W * (0.55 + 0.1 * i), yy, shade(col, -0.18), cs * 0.018, 'stroke-opacity=".55"')); }
        else { const xx = X + W * i / 4; grain.push(line(xx, Y + H * 0.08, xx, Y + H * (0.55 + 0.1 * i), shade(col, -0.18), cs * 0.018, 'stroke-opacity=".55"')); }
      }
      return shadow(X, Y, W, H, rx, cs)
        + rect(X, Y, W, H, rx, col, `stroke="${shade(col, -0.35)}" stroke-width="${f2(cs * 0.035)}"`)
        + rect(X + cs * 0.06, Y + cs * 0.06, W - cs * 0.12, H - cs * 0.12, rx * 0.6, shade(col, 0.12), 'fill-opacity=".6"')
        + grain.join('');
    },
    desk(x, y, w, h, cs, col) {
      return framed(x, y, w, h, (x, y, w, h) => {
        const p = cs * 0.08, X = x + p, Y = y + p, W = w - 2 * p, H = h - 2 * p;
        let s = shadow(X, Y, W, H, cs * 0.05, cs) + rect(X, Y, W, H, cs * 0.05, col, `stroke="${shade(col, -0.35)}" stroke-width="${f2(cs * 0.035)}"`);
        const n = Math.max(1, Math.round(w / cs));
        for (let i = 0; i < n; i++) {
          const cx = x + (i + 0.5) * w / n;
          s += rect(cx - cs * 0.26, Y + cs * 0.08, cs * 0.52, cs * 0.12, cs * 0.03, '#37474f');             // monitor
          s += rect(cx - cs * 0.05, Y + cs * 0.2, cs * 0.1, cs * 0.06, 0, '#546e7a');                     // stand
          s += rect(cx - cs * 0.22, Y + H - cs * 0.3, cs * 0.44, cs * 0.13, cs * 0.025, '#eceff1', `stroke="#90a4ae" stroke-width="${f2(cs * 0.015)}"`); // keyboard
          s += rect(cx + cs * 0.27, Y + H - cs * 0.29, cs * 0.07, cs * 0.11, cs * 0.035, '#eceff1', `stroke="#90a4ae" stroke-width="${f2(cs * 0.015)}"`); // mouse
        }
        return s;
      });
    },
    carpet(x, y, w, h, cs, col) {
      return framed(x, y, w, h, (x, y, w, h) => {
        const p = cs * 0.1, X = x + p, Y = y + p, W = w - 2 * p, H = h - 2 * p;
        let s = '';
        for (let i = 0; i <= Math.round(H / (cs * 0.09)); i++) {                  // fringes on the short sides
          const yy = Y + cs * 0.03 + i * (H - cs * 0.06) / Math.max(1, Math.round(H / (cs * 0.09)));
          s += line(X - cs * 0.06, yy, X, yy, shade(col, 0.35), cs * 0.02) + line(X + W, yy, X + W + cs * 0.06, yy, shade(col, 0.35), cs * 0.02);
        }
        s += rect(X, Y, W, H, cs * 0.03, col, `stroke="${shade(col, -0.3)}" stroke-width="${f2(cs * 0.03)}"`);
        const b = cs * 0.12;
        s += rect(X + b, Y + b, W - 2 * b, H - 2 * b, 0, 'none', `stroke="${shade(col, 0.45)}" stroke-width="${f2(cs * 0.035)}"`);
        s += rect(X + b * 1.6, Y + b * 1.6, W - 3.2 * b, H - 3.2 * b, 0, 'none', `stroke="${shade(col, -0.25)}" stroke-width="${f2(cs * 0.02)}" stroke-dasharray="${f2(cs * 0.05)} ${f2(cs * 0.04)}"`);
        const cx = x + w / 2, cy = y + h / 2, dx = Math.min(W * 0.3, cs * 0.4), dy = Math.min(H * 0.3, cs * 0.25);
        s += `<path d="M${f2(cx - dx)} ${f2(cy)} L${f2(cx)} ${f2(cy - dy)} L${f2(cx + dx)} ${f2(cy)} L${f2(cx)} ${f2(cy + dy)} Z" fill="${shade(col, 0.4)}" stroke="${shade(col, -0.25)}" stroke-width="${f2(cs * 0.02)}"/>`;
        return s;
      });
    },
    chair(x, y, w, h, cs, col) {
      let s = '';
      for (let cy = y; cy < y + h - 1; cy += cs) for (let cx = x; cx < x + w - 1; cx += cs) {
        const X = cx + cs * 0.22, Y = cy + cs * 0.3, S = cs * 0.56;
        s += shadow(X, Y - cs * 0.12, S, S + cs * 0.12, cs * 0.1, cs)
          + rect(X, Y, S, S * 0.9, cs * 0.12, col, `stroke="${shade(col, -0.35)}" stroke-width="${f2(cs * 0.03)}"`)
          + rect(X + cs * 0.07, Y + cs * 0.07, S - cs * 0.14, S * 0.9 - cs * 0.14, cs * 0.08, shade(col, 0.25))
          + rect(X - cs * 0.03, Y - cs * 0.13, S + cs * 0.06, cs * 0.14, cs * 0.06, shade(col, -0.15), `stroke="${shade(col, -0.4)}" stroke-width="${f2(cs * 0.03)}"`);
      }
      return s;
    },
    sofa(x, y, w, h, cs, col) {
      return framed(x, y, w, h, (x, y, w, h) => {
        const p = cs * 0.08, X = x + p, Y = y + p, W = w - 2 * p, H = h - 2 * p;
        const dk = shade(col, -0.3), st = `stroke="${shade(col, -0.45)}" stroke-width="${f2(cs * 0.03)}"`;
        const back = H * 0.28, arm = cs * 0.16;
        let s = shadow(X, Y, W, H, cs * 0.12, cs) + rect(X, Y, W, H, cs * 0.12, dk, st);
        const n = Math.max(1, Math.round(w / cs)), cw = (W - 2 * arm) / n;
        for (let i = 0; i < n; i++) s += rect(X + arm + i * cw + cs * 0.02, Y + back, cw - cs * 0.04, H - back - cs * 0.05, cs * 0.08, shade(col, 0.18), st);
        s += rect(X, Y + back * 0.3, arm, H - back * 0.3, cs * 0.07, col, st) + rect(X + W - arm, Y + back * 0.3, arm, H - back * 0.3, cs * 0.07, col, st);
        return s;
      });
    },
    bed(x, y, w, h, cs, col) {
      // pillow at the left short end in the horizontal frame
      return framed(x, y, w, h, (x, y, w, h) => {
        const p = cs * 0.07, X = x + p, Y = y + p, W = w - 2 * p, H = h - 2 * p;
        const st = `stroke="${shade(col, -0.45)}" stroke-width="${f2(cs * 0.03)}"`;
        let s = shadow(X, Y, W, H, cs * 0.08, cs) + rect(X, Y, W, H, cs * 0.08, '#8d6e63', st);
        s += rect(X + cs * 0.05, Y + cs * 0.05, W - cs * 0.1, H - cs * 0.1, cs * 0.06, '#fafafa');
        const n = H > cs * 1.4 ? 2 : 1;
        for (let i = 0; i < n; i++) s += rect(X + cs * 0.1, Y + cs * 0.1 + i * (H - cs * 0.2) / n, cs * 0.32, (H - cs * 0.2) / n - cs * 0.05, cs * 0.08, '#fff', `stroke="#b0bec5" stroke-width="${f2(cs * 0.02)}"`);
        const bx = X + cs * 0.5;
        s += rect(bx, Y + cs * 0.05, X + W - cs * 0.05 - bx, H - cs * 0.1, cs * 0.06, col, st);
        s += rect(bx, Y + cs * 0.05, cs * 0.16, H - cs * 0.1, cs * 0.05, shade(col, 0.35));
        return s;
      });
    },
    shelf(x, y, w, h, cs, col) {
      return framed(x, y, w, h, (x, y, w, h) => {
        const p = cs * 0.08, X = x + p, Y = y + cs * 0.22, W = w - 2 * p, H = h - cs * 0.44;
        const books = ['#c0392b', '#2e86c1', '#f1c40f', '#27ae60', '#8e44ad', '#e67e22', '#16a085'];
        let s = shadow(X, Y, W, H, cs * 0.03, cs) + rect(X, Y, W, H, cs * 0.03, col, `stroke="${shade(col, -0.4)}" stroke-width="${f2(cs * 0.035)}"`);
        let bx = X + cs * 0.06, i = 0;
        while (bx < X + W - cs * 0.12) {
          const bw = cs * (0.07 + ((i * 37) % 5) * 0.012);
          if (bx + bw > X + W - cs * 0.06) break;
          s += rect(bx, Y + cs * 0.05 + ((i * 13) % 3) * cs * 0.02, bw, H - cs * 0.1 - ((i * 13) % 3) * cs * 0.02, cs * 0.01, books[i % books.length]);
          bx += bw + cs * 0.015; i++;
        }
        return s;
      });
    },
    coffee(x, y, w, h, cs, col) {
      let s = '';
      for (let cy = y; cy < y + h - 1; cy += cs) for (let cx = x; cx < x + w - 1; cx += cs) {
        const X = cx + cs * 0.2, Y = cy + cs * 0.1, W = cs * 0.6, H = cs * 0.8, st = `stroke="${shade(col, -0.5)}" stroke-width="${f2(cs * 0.025)}"`;
        s += shadow(X, Y, W, H, cs * 0.06, cs)
          + rect(X, Y, W, H, cs * 0.06, col, st)                                                     // body
          + rect(X + cs * 0.05, Y + cs * 0.05, W - cs * 0.1, cs * 0.17, cs * 0.03, shade(col, 0.35))  // panel
          + `<circle cx="${f2(X + cs * 0.14)}" cy="${f2(Y + cs * 0.135)}" r="${f2(cs * 0.035)}" fill="#e53935"/>`
          + `<circle cx="${f2(X + cs * 0.25)}" cy="${f2(Y + cs * 0.135)}" r="${f2(cs * 0.035)}" fill="#43a047"/>`
          + rect(X + cs * 0.34, Y + cs * 0.1, cs * 0.17, cs * 0.07, cs * 0.015, '#b3e5fc')            // display
          + rect(X + cs * 0.06, Y + cs * 0.27, W - cs * 0.12, H - cs * 0.33, cs * 0.03, shade(col, -0.45)) // recess
          + rect(X + cs * 0.24, Y + cs * 0.27, cs * 0.12, cs * 0.1, cs * 0.02, '#9e9e9e')              // spout
          + `<path d="M${f2(X + cs * 0.19)} ${f2(Y + cs * 0.5)} h${f2(cs * 0.22)} l${f2(-cs * 0.03)} ${f2(cs * 0.17)} h${f2(-cs * 0.16)} Z" fill="#fff" stroke="#bdbdbd" stroke-width="${f2(cs * 0.015)}"/>` // cup
          + `<path d="M${f2(X + cs * 0.41)} ${f2(Y + cs * 0.54)} q${f2(cs * 0.07)} ${f2(cs * 0.04)} ${f2(-cs * 0.01)} ${f2(cs * 0.09)}" fill="none" stroke="#bdbdbd" stroke-width="${f2(cs * 0.02)}"/>` // handle
          + `<path d="M${f2(X + cs * 0.27)} ${f2(Y + cs * 0.44)} q${f2(cs * 0.03)} ${f2(-cs * 0.03)} 0 ${f2(-cs * 0.05)}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="${f2(cs * 0.015)}"/>` // steam
          + rect(X + cs * 0.1, Y + H - cs * 0.1, W - cs * 0.2, cs * 0.04, cs * 0.01, '#757575');       // drip tray
      }
      return s;
    },
    pizza(x, y, w, h, cs, col) {
      let s = '';
      for (let cy = y; cy < y + h - 1; cy += cs) for (let cx = x; cx < x + w - 1; cx += cs) {
        const m = cx + cs / 2, n = cy + cs / 2, S = cs * 0.58;
        const box = (dx, dy, rot, top) => `<g transform="rotate(${rot} ${f2(m + dx)} ${f2(n + dy)})">`
          + rect(m + dx - S / 2, n + dy - S / 2, S, S, cs * 0.03, col, `stroke="${shade(col, -0.4)}" stroke-width="${f2(cs * 0.025)}"`)
          + (top ? `<circle cx="${f2(m + dx)}" cy="${f2(n + dy)}" r="${f2(S * 0.26)}" fill="none" stroke="#c62828" stroke-width="${f2(cs * 0.03)}"/>`
            + `<path d="M${f2(m + dx)} ${f2(n + dy)} L${f2(m + dx + S * 0.18)} ${f2(n + dy - S * 0.1)} L${f2(m + dx + S * 0.12)} ${f2(n + dy + S * 0.16)} Z" fill="#c62828"/>`
            + line(m + dx - S * 0.42, n + dy + S * 0.4, m + dx + S * 0.42, n + dy + S * 0.4, shade(col, -0.3), cs * 0.015) : '')
          + `</g>`;
        s += rect(m - S / 2 + cs * 0.05, n - S / 2 + cs * 0.06, S, S, cs * 0.03, '#000', 'fill-opacity=".14"')
          + box(cs * 0.05, cs * 0.06, 9, false) + box(-cs * 0.04, cs * 0.02, -6, false) + box(0, -cs * 0.04, 3, true);
      }
      return s;
    }
  };
  // squares of a non-rectangular object: merged outline, painter colours
  function cellsFallback(cells, rows, cols, X, Y, cs, col, kind) {
    const set = new Set(cells.map(([r, c]) => r * cols + c)), out = [];
    const has = (r, c) => r >= 0 && c >= 0 && r < rows && c < cols && set.has(r * cols + c);
    const ins = cs * 0.1, stc = shade(col, -0.35);
    for (const [r, c] of cells) {
      const x0 = X(c), y0 = Y(r);
      const L = has(r, c - 1) ? 0 : ins, R = has(r, c + 1) ? 0 : ins, T = has(r - 1, c) ? 0 : ins, B = has(r + 1, c) ? 0 : ins;
      out.push(rect(x0 + L, y0 + T, cs - L - R, cs - T - B, 0, kind === 'carpet' ? col : col));
      const st = `stroke="${stc}" stroke-width="${f2(cs * 0.035)}"`;
      if (T) out.push(`<line x1="${f2(x0 + L)}" y1="${f2(y0 + T)}" x2="${f2(x0 + cs - R)}" y2="${f2(y0 + T)}" ${st}/>`);
      if (B) out.push(`<line x1="${f2(x0 + L)}" y1="${f2(y0 + cs - B)}" x2="${f2(x0 + cs - R)}" y2="${f2(y0 + cs - B)}" ${st}/>`);
      if (L) out.push(`<line x1="${f2(x0 + L)}" y1="${f2(y0 + T)}" x2="${f2(x0 + L)}" y2="${f2(y0 + cs - B)}" ${st}/>`);
      if (R) out.push(`<line x1="${f2(x0 + cs - R)}" y1="${f2(y0 + T)}" x2="${f2(x0 + cs - R)}" y2="${f2(y0 + cs - B)}" ${st}/>`);
    }
    return out.join('');
  }
  // one object → SVG. cells: [[r,c],...]; rot: how far (deg, clockwise) the object was turned
  function draw(kind, cells, rows, cols, X, Y, cs, col, rot = 0) {
    const p = P[kind]; if (!p) return '';
    const rmin = Math.min(...cells.map(x => x[0])), rmax = Math.max(...cells.map(x => x[0]));
    const cmin = Math.min(...cells.map(x => x[1])), cmax = Math.max(...cells.map(x => x[1]));
    const turned = (x, y, w, h) => {                  // draw unturned (w/h swapped for 90/270), then rotate
      if (!rot) return p(x, y, w, h, cs, col);
      const cx = x + w / 2, cy = y + h / 2, sw = rot % 180 ? h : w, sh = rot % 180 ? w : h;
      return `<g transform="rotate(${rot} ${f2(cx)} ${f2(cy)})">${p(cx - sw / 2, cy - sh / 2, sw, sh, cs, col)}</g>`;
    };
    if ((rmax - rmin + 1) * (cmax - cmin + 1) === cells.length) return turned(X(cmin), Y(rmin), (cmax - cmin + 1) * cs, (rmax - rmin + 1) * cs);
    if (kind === 'table' || kind === 'carpet' || kind === 'desk') return cellsFallback(cells, rows, cols, X, Y, cs, col, kind);
    return cells.map(([r, c]) => turned(X(c), Y(r), cs, cs)).join('');
  }
  // small icon for palettes and legends
  function icon(kind, col, size) {
    const wide = kind === 'sofa' || kind === 'bed' || kind === 'shelf';   // a desk icon shows one workplace
    const inner = wide ? P[kind](0, size * 0.2, size, size * 0.6, size * 0.6, col) : P[kind](0, 0, size, size, size, col);
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${inner}</svg>`;
  }
  return { draw, icon, shade, kinds: Object.keys(P) };
})();
