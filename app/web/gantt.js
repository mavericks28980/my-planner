// Gantt drawing. On screen, colours are CSS variables; for the exported picture and report they are plain values.
const Gantt = (() => {
  const RH = 44, PH = 32, HH = 48, FONT = 'system-ui,Roboto,Arial,sans-serif';
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const VARS = Object.fromEntries('bg soft line ink dim pri bar bar2 good good2 late late2 mile off arrow plan'.split(' ').map(k => [k, `var(--${k})`]));
  const PRINT = { bg: '#ffffff', soft: '#f3f4f6', line: '#e3e5e9', ink: '#15181d', dim: '#5b626d', pri: '#1b57c4', bar: '#257de0', bar2: '#a9cbf5', good: '#0a8a1d', good2: '#9fd9a7', late: '#cf2f30', late2: '#f3b1b1', mile: '#15181d', off: '#f3f4f6', arrow: '#8a919d', plan: '#b9bec7' };
  const ymd = d => { const x = new Date(d * 864e5); return [x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()]; };
  const rowsOf = st => st.phases.flatMap(g => [{ g, h: PH }, ...g.tasks.map(t => ({ t, h: RH }))]);

  const slipText = n => `${n > 0 ? '+' : '-'}${Math.abs(n)} day${Math.abs(n) === 1 ? '' : 's'}`;
  function range(p, st, now, cmp) {
    let a = st.s, b = st.e;
    if (cmp && st.base) { a = Math.min(a, st.base.s); b = Math.max(b, st.base.e); }
    if (p.end != null && p.end >= a) b = Math.max(b, p.end);
    // Keep today in view when it is near the plan.
    if (now >= a - 21 && now <= b + 21) { a = Math.min(a, now); b = Math.max(b, now); }
    return { a: a - 2, b: b + (cmp && st.base ? 9 : 4) };
  }
  function head(R, px, C) {
    let o = '', w = (R.b - R.a + 1) * px;
    const tx = (x, y, s, c, b) => `<text x="${x}" y="${y}" fill="${c}" font-size="12"${b ? ' font-weight="600"' : ''}>${s}</text>`;
    const ln = (x, y) => `<path d="M${x} ${y}V${HH}" stroke="${C.line}"/>`;
    const small = px < 7; // months in the lower row, years above
    for (let d = R.a; d <= R.b; d++) {
      const [y, m, n] = ymd(d), x = (d - R.a) * px, first = d === R.a;
      const left = k => (k - d) * px; // room until the next label
      if (small) {
        if (first || (m === 0 && n === 1)) { const nx = Date.UTC(y + 1, 0, 1) / 864e5; o += ln(x, 0) + (left(nx) > 34 ? tx(x + 5, 17, y, C.ink, 1) : ''); }
        if (first || n === 1) { const nx = Date.UTC(y, m + 1, 1) / 864e5; o += ln(x, 24) + (left(nx) > 25 ? tx(x + 4, 40, MON[m], C.dim) : left(nx) > 13 ? tx(x + 2, 40, MON[m][0], C.dim) : ''); }
      } else {
        if (first || n === 1) { const nx = Date.UTC(y, m + 1, 1) / 864e5; o += ln(x, 0) + (left(nx) > 60 ? tx(x + 5, 17, `${MON[m]} ${y}`, C.ink, 1) : ''); }
        if (px >= 22) o += `<text x="${x + px / 2}" y="40" text-anchor="middle" font-size="12" fill="${C.dim}">${n}</text>`;
        else if (Core.dow(d) === 1) o += ln(x, 24) + tx(x + 4, 40, n, C.dim);
      }
    }
    return o + `<path d="M0 ${HH - .5}H${w}" stroke="${C.line}"/>`;
  }
  function body(p, st, rows, R, px, C, now, cmp) {
    const w = (R.b - R.a + 1) * px, H = rows.reduce((s, r) => s + r.h, 0), pos = new Map(); let y = 0, back = '', bars = '', arrows = '';
    if (p.skip && px >= 5) for (let d = R.a; d <= R.b; d++) if (!Core.isWork(d, p.skip)) back += `<rect x="${(d - R.a) * px}" width="${px}" height="${H}" fill="${C.off}"/>`;
    for (const r of rows) {
      const o = cmp && r.t ? Core.original(p, r.t.id) : null, mid = y + r.h / 2 - (o ? 5 : 0), py = y + r.h - 12;
      if (r.g) {
        const x = (r.g.s - R.a) * px, x2 = (r.g.e - R.a + 1) * px;
        back += `<rect y="${y}" width="${w}" height="${r.h}" fill="${C.soft}"/>`;
        bars += `<path d="M${x} ${mid + 6}V${mid - 3}H${x2}V${mid + 6}L${x2 - Math.min(5, (x2 - x) / 2)} ${mid + 1}H${x + Math.min(5, (x2 - x) / 2)}Z" fill="${C.dim}"/>`;
        const end = x2 + 40 > w; if (r.g.pct) bars += `<text x="${end ? x - 6 : x2 + 6}" text-anchor="${end ? 'end' : 'start'}" y="${mid + 5}" font-size="12" font-weight="600" fill="${C.ink}">${r.g.pct}%</text>`;
      } else {
        const t = r.t, q = st.sch.get(t.id), s = Core.status(t, q, now), x = (q.s - R.a) * px, bw = Math.max(4, (q.e - q.s + 1) * px);
        pos.set(t.id, { y: mid, x, x2: x + bw, cx: x + px / 2 });
        const [dark, pale] = s === 'done' ? [C.good, C.good2] : s === 'late' ? [C.late, C.late2] : [C.bar, C.bar2];
        const tip = `<title>${esc(t.name)}</title>`, late = s === 'late', slip = o ? q.e - o.e : 0;
        // The original plan sits under the current dates as a thin grey bar, or a hollow diamond for a milestone.
        if (o) { const ox = (o.s - R.a) * px, ow = Math.max(4, (o.e - o.s + 1) * px); bars += t.ms ? (slip ? `<path d="M${ox + px / 2} ${mid - 8}l8 8l-8 8l-8 -8Z" fill="${C.bg}" stroke="${C.arrow}" stroke-width="1.5"/>` : '') : `<rect x="${ox}" y="${py}" width="${ow}" height="6" rx="${Math.min(3, ow / 2)}" fill="${C.plan}"/>`; }
        const pct = !t.ms && (t.done > 0 || late || s === 'active') ? `${t.done}%` : '', note = late ? 'Late' : slip ? slipText(slip) : '';
        // Near the right edge there is no room after the bar, so the note goes before it.
        const lw = (pct + note).length * 7 + 6, flip = (lx, first) => lx + lw <= w ? [lx, 'start'] : first - 8 >= lw ? [first - 8, 'end'] : [w - 4, 'end'];
        const label = (lx, first) => pct || note ? `<text x="${flip(lx, first)[0]}" text-anchor="${flip(lx, first)[1]}" y="${mid + 4}" font-size="12" font-weight="600" fill="${late || slip > 0 ? C.late : C.good}" stroke="${C.bg}" stroke-width="4" paint-order="stroke">${pct ? `<tspan fill="${C.ink}">${pct}</tspan>${note ? ' ' : ''}` : ''}${note}</text>` : '';
        if (t.ms) { const c = x + px / 2, z = 9; bars += label(c + 14, Math.min(c, o ? (o.s - R.a) * px + px / 2 : c) - 8); bars += `<g data-act="edit" data-id="${esc(t.id)}">${tip}<rect x="${c - 22}" y="${y}" width="44" height="${r.h}" fill="transparent"/><path d="M${c} ${mid - z}L${c + z} ${mid}L${c} ${mid + z}L${c - z} ${mid}Z" fill="${s === 'done' ? C.good : s === 'late' ? C.late : C.mile}"/></g>`; }
        else {
          const pw = bw * t.done / 100, cut = 'b' + t.id;
          bars += `<g data-act="edit" data-id="${esc(t.id)}">${tip}<rect x="${x - 8}" y="${y}" width="${bw + 16}" height="${r.h}" fill="transparent"/><clipPath id="${cut}"><rect x="${x}" y="${mid - 10}" width="${bw}" height="20" rx="${Math.min(5, bw / 2)}"/></clipPath><g clip-path="url(#${cut})"><rect x="${x}" y="${mid - 10}" width="${bw}" height="20" fill="${pale}"/><rect x="${x}" y="${mid - 10}" width="${pw}" height="20" fill="${dark}"/></g><rect x="${x + .5}" y="${mid - 9.5}" width="${bw - 1}" height="19" rx="${Math.min(4.5, bw / 2)}" fill="none" stroke="${dark}"/></g>`;
          bars += label(x + bw + 6, x);
        }
      }
      y += r.h; back += `<path d="M0 ${y - .5}H${w}" stroke="${C.line}"/>`;
    }
    for (const r of rows) if (r.t) for (const d of r.t.deps) {
      const a = pos.get(d), b = pos.get(r.t.id); if (!a || !b) continue;
      const down = b.y > a.y, x = r.t.ms ? b.cx : b.x + Math.min(6, px / 2), ty = b.y + (down ? -11 : 11), k = down ? -5 : 5;
      arrows += `<path d="M${a.x2} ${a.y}H${x}V${ty}" fill="none" stroke="${C.arrow}" stroke-width="1.3"/><path d="M${x} ${ty}l-3.5 ${k}h7z" fill="${C.arrow}"/>`;
    }
    const tx = (now - R.a + .5) * px, tl = now >= R.a && now <= R.b ? `<path d="M${tx} 0V${H}" stroke="${C.late}" stroke-width="1.5" stroke-dasharray="4 3"/>` : '';
    const ex = p.end != null && p.end >= R.a && p.end <= R.b ? (p.end - R.a + 1) * px : null;
    const el = ex === null ? '' : `<path d="M${ex} 0V${H}" stroke="${C.ink}" stroke-width="2"/>`;
    return { w, H, svg: back + arrows + tl + el + bars };
  }
  const key = (C, cmp, end) => { const b = (d, l, n) => `<span><svg width="22" height="12"><rect x=".5" y=".5" width="21" height="11" rx="3" fill="${l}" stroke="${d}"/><rect width="11" height="12" rx="3" fill="${d}"/></svg>${n}</span>`;
    return b(C.bar, C.bar2, cmp ? 'Now (dark part is done)' : 'Planned (dark part is done)') + (cmp ? `<span><svg width="22" height="6"><rect width="22" height="6" rx="3" fill="${C.plan}"/></svg>Original plan</span>` : '') + `<span><svg width="22" height="12"><rect width="22" height="12" rx="3" fill="${C.good}"/></svg>Done</span>` + b(C.late, C.late2, 'Late') + `<span><svg width="12" height="12"><path d="M6 0l6 6-6 6-6-6z" fill="${C.mile}"/></svg>Milestone</span><span><svg width="8" height="14"><path d="M4 0V14" stroke="${C.late}" stroke-width="1.5" stroke-dasharray="4 3"/></svg>Today</span>${end ? `<span><svg width="8" height="14"><path d="M4 0V14" stroke="${C.ink}" stroke-width="2"/></svg>Fixed end date</span>` : ''}`; };

  let mctx;
  const fitText = (s, w, bold) => { mctx ||= document.createElement('canvas').getContext('2d'); mctx.font = `${bold ? '600 ' : ''}13px ${FONT}`; if (mctx.measureText(s).width <= w) return s; while (s && mctx.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
  // Complete standalone chart with the names column. `part` limits it to some of the rows (for printed pages).
  function picture(p, st, now, { title = true, part, width = 1400 } = {}) {
    const C = PRINT, cmp = !!st.base, R = range(p, st, now, cmp), side = 230, px = Math.max(1.2, Math.min(36, (width - side) / (R.b - R.a + 1))), rows = part || rowsOf(st), b = body(p, st, rows, R, px, C, now, cmp), top = title ? 62 : 0;
    const W = Math.ceil(side + b.w), H = top + HH + b.H; let y = 0, names = '';
    for (const r of rows) { names += `<rect y="${y}" width="${side}" height="${r.h}" fill="${r.g ? C.soft : C.bg}"/><text x="${r.g ? 10 : 20}" y="${y + r.h / 2 + 4.5}" font-size="13" fill="${C.ink}"${r.g ? ' font-weight="600"' : ''}>${esc(fitText(r.g ? r.g.name : r.t.name, side - 30, r.g))}</text><path d="M0 ${y + r.h - .5}H${side}" stroke="${C.line}"/>`; y += r.h; }
    const t = title ? `<text x="10" y="28" font-size="21" font-weight="700" fill="${C.ink}">${esc(p.name)}</text><text x="10" y="50" font-size="13" fill="${C.dim}">${st.pct}% done, ${esc(title === true ? '' : title)}</text>` : '';
    return { W, H, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FONT}"><rect width="${W}" height="${H}" fill="${C.bg}"/>${t}<g transform="translate(${side} ${top})">${head(R, px, C)}</g><g transform="translate(${side} ${top + HH})">${b.svg}</g><g transform="translate(0 ${top + HH})">${names}</g><path d="M${side - .5} ${top}V${H}" stroke="${C.line}"/></svg>` };
  }
  return { RH, PH, HH, VARS, PRINT, esc, rowsOf, range, slipText, head, body, key, picture };
})();
