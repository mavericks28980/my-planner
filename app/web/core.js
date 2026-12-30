// Pure planning logic: dates, scheduling, statistics, templates, import checks.
// Dates are whole day numbers (days since 1970-01-01), so time zones and DST cannot shift them.
const Core = (() => {
  const DAY = 864e5, MIN_D = 10957, MAX_D = 47482; // 2000-01-01 .. 2100-01-01
  const toISO = d => new Date(d * DAY).toISOString().slice(0, 10);
  const fromISO = s => {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || '');
    if (!m) return null;
    const d = Date.UTC(+m[1], m[2] - 1, +m[3]) / DAY;
    return d >= MIN_D && d <= MAX_D ? d : null;
  };
  const today = () => { const n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / DAY; };
  const dow = d => (d + 4) % 7; // 0 = Sunday
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // skip: 0 = every day is a working day, 1 = Sundays off, 2 = Saturdays and Sundays off
  const isWork = (d, skip) => !(skip >= 1 && dow(d) === 0) && !(skip >= 2 && dow(d) === 6);
  const nextWork = (d, skip) => { while (!isWork(d, skip)) d++; return d; };
  const endOf = (s, days, skip) => { let d = s; for (let n = 1; n < days; n++) d = nextWork(d + 1, skip); return d; };
  const countDays = (s, e, skip) => { let n = 0; for (let d = s; d <= e; d++) if (isWork(d, skip)) n++; return Math.max(1, n); };

  // Works out {s, e} for every task. A linked task starts the day after the last task it waits for,
  // plus its gap. A linked milestone falls on the day that last task finishes, plus its gap.
  function schedule(p) {
    const by = new Map(p.tasks.map(t => [t.id, t])), out = new Map(), busy = new Set();
    const visit = t => {
      if (out.has(t.id)) return out.get(t.id);
      busy.add(t.id);
      const ends = t.deps.filter(i => by.has(i) && !busy.has(i)).map(i => visit(by.get(i)).e);
      let r;
      // A finished task sits on the day it was really finished, so whatever waits for it moves too.
      const fin = t.done >= 100 && t.fin != null ? t.fin : null;
      if (t.ms) { const s = fin ?? (ends.length ? Math.max(...ends) + t.lag : t.start); r = { s, e: s }; }
      else {
        const s = nextWork(ends.length ? Math.max(...ends) + 1 + t.lag : t.start, p.skip);
        r = fin === null ? { s, e: endOf(s, t.days, p.skip) } : { s: Math.min(s, fin), e: fin };
      }
      busy.delete(t.id); out.set(t.id, r); return r;
    };
    p.tasks.forEach(visit);
    return out;
  }

  // Every task that directly or indirectly waits for `id` (these cannot be chosen as its predecessors).
  function followers(p, id) {
    const seen = new Set([id]); let grew = true;
    while (grew) { grew = false; for (const t of p.tasks) if (!seen.has(t.id) && t.deps.some(d => seen.has(d))) { seen.add(t.id); grew = true; } }
    return seen;
  }

  const status = (t, r, now) => t.done >= 100 ? 'done' : r.e < now ? 'late' : t.done > 0 || (!t.ms && r.s <= now) ? 'active' : 'next';

  // Remembers today's dates as the original plan, to compare with later.
  const snapshot = (p, now = today()) => ({ at: now, dates: Object.fromEntries([...schedule(p)].map(([id, r]) => [id, [r.s, r.e]])) });
  // The first recorded progress is taken as the moment planning ended.
  function lockPlan(p) { if (p.base || !p.tasks.length || p.tasks.some(t => t.done > 0)) return false; p.base = snapshot(p); return true; }
  const original = (p, id) => { const b = p.base && p.base.dates[id]; return b ? { s: b[0], e: b[1] } : null; };

  // ---- People. `who` holds one or more names separated by commas; equipment works the same way. ----
  const names = s => { const seen = new Set(); return String(s).split(',').map(x => x.trim()).filter(x => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())); };
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const has = (t, n) => names(t.who).some(x => same(x, n));
  const people = p => names([...p.people, ...p.tasks.map(t => t.who)].join(','));
  const assign = (t, n) => { if (!has(t, n)) t.who = [...names(t.who), n].join(', '); };
  const unassign = (t, n) => { t.who = names(t.who).filter(x => !same(x, n)).join(', '); };

  // From today to the end of the plan: when is each person busy, free or double-booked, and what could they pick up?
  function workload(p, now = today()) {
    const sch = schedule(p), open = p.tasks.filter(t => !t.ms && t.done < 100), last = Math.max(now, ...[...sch.values()].map(r => r.e));
    // An unfinished task that is past its date still occupies its person today.
    const span = t => { const r = sch.get(t.id); return { s: Math.max(now, r.s), e: Math.max(now, r.e) }; };
    const spare = open.filter(t => !names(t.who).length).sort((a, b) => span(a).s - span(b).s);
    return { now, last, people: people(p).map(name => {
      const mine = open.filter(t => has(t, name)).map(t => ({ t, ...span(t) })).sort((a, b) => a.s - b.s || a.e - b.e), days = [];
      for (let d = now; d <= last; d++) days.push(isWork(d, p.skip) ? mine.filter(x => x.s <= d && x.e >= d).length : -1);
      const runs = []; // stretches of days with the same load; days off never split a stretch
      days.forEach((n, i) => { if (n < 0) return; const k = Math.min(n, 2), r = runs[runs.length - 1]; if (r && r.k === k) r.e = now + i; else runs.push({ k, s: now + i, e: now + i }); });
      const work = days.filter(n => n >= 0).length, busy = days.filter(n => n > 0).length;
      const fits = spare.filter(t => { const x = span(t); return !mine.some(m => m.s <= x.e && m.e >= x.s); });
      return { name, mine, runs, work, busy, free: work - busy, clash: runs.filter(r => r.k === 2), next: runs.find(r => r.k === 0) || null, fits };
    }) };
  }

  // ---- History. Each task keeps [day, progress, spent] and each other cost [day, spent], one entry per changed day. ----
  function track(p, now = today()) {
    let changed = false;
    const note = (x, vals) => {
      const log = x.log, last = log[log.length - 1];
      if (vals.every((v, i) => v === (last ? last[i + 1] : 0))) return;
      changed = true;
      if (last && last[0] >= now) log[log.length - 1] = [last[0], ...vals]; else log.push([now, ...vals]);
    };
    if (p.since == null) { p.since = now; changed = true; } // nothing is known about spending or part-done work before this day
    for (const t of p.tasks) note(t, [t.done, t.spent]);
    for (const c of p.costs) note(c, [c.spent]);
    return changed;
  }
  // The plan as it stood at the end of a past day, or as it should stand on a future day if the current dates hold.
  function asOf(p, day, now = today()) {
    if (day === now) return { plan: p, kind: 'today', known: true };
    const sch = schedule(p), plan = { ...p }, at = (log, ok = () => true) => { let r = null; for (const e of log) if (e[0] <= day && ok(e)) r = e; return r; };
    if (day < now) {
      plan.tasks = p.tasks.map(t => {
        const v = at(t.log), fin = t.done >= 100 ? t.fin ?? sch.get(t.id).e : null;
        if (fin !== null && fin <= day) return { ...t, spent: v ? v[2] : 0 };
        const part = at(t.log, e => e[1] < 100);
        return { ...t, done: part ? part[1] : 0, fin: null, spent: v ? v[2] : 0 };
      });
      plan.costs = p.costs.map(c => { const v = at(c.log); return { ...c, spent: v ? v[1] : 0 }; });
      return { plan, kind: 'past', known: p.since != null && day >= p.since };
    }
    plan.tasks = p.tasks.map(t => {
      const r = sch.get(t.id); if (t.done >= 100 || r.s > day) return t;
      if (r.e <= day) return { ...t, done: 100, fin: r.e, spent: Math.max(t.spent, t.cost) };
      const f = countDays(r.s, day, p.skip) / countDays(r.s, r.e, p.skip);
      return { ...t, done: Math.max(t.done, Math.min(99, Math.round(f * 100))), spent: Math.max(t.spent, t.cost * f) };
    });
    return { plan, kind: 'forecast', known: true };
  }

  // endOfDay counts the given day itself as worked; the live screens look at the day as it begins.
  function stats(p, now = today(), endOfDay = false) {
    const cut = endOfDay ? now : now - 1, sch = schedule(p), n = { done: 0, late: 0, active: 0, next: 0 };
    let s = Infinity, e = -Infinity, work = 0, did = 0, bs = Infinity, be = -Infinity, costDue = 0, due = 0, planned = 0, spent = 0, likely = 0;
    const phases = new Map();
    const money = (a, b, finished) => { planned += a; spent += b; likely += finished ? (b || a) : Math.max(a, b); };
    for (const t of p.tasks) {
      const r = sch.get(t.id), w = t.ms ? 0 : t.days;
      n[status(t, r, now)]++;
      s = Math.min(s, r.s); e = Math.max(e, r.e);
      work += w; did += w * t.done / 100;
      const o = original(p, t.id), q = o || r; // what should be done by now is judged by the original plan
      if (o) { bs = Math.min(bs, o.s); be = Math.max(be, o.e); }
      const part = q.e <= cut ? 1 : q.s > cut ? 0 : Math.min(1, countDays(q.s, cut, p.skip) / countDays(q.s, q.e, p.skip));
      due += w * part; costDue += t.cost * part;
      money(t.cost, t.spent, t.done >= 100);
      const k = t.phase || 'General', g = phases.get(k) || { name: k, s: Infinity, e: -Infinity, work: 0, did: 0, cost: 0, spent: 0, tasks: [] };
      g.s = Math.min(g.s, r.s); g.e = Math.max(g.e, r.e); g.work += w; g.did += w * t.done / 100; g.cost += t.cost; g.spent += t.spent; g.tasks.push(t);
      phases.set(k, g);
    }
    for (const c of p.costs) money(c.cost, c.spent, false);
    const list = [...phases.values()].sort((a, b) => a.s - b.s || a.e - b.e);
    for (const g of list) {
      g.tasks.sort((a, b) => sch.get(a.id).s - sch.get(b.id).s || sch.get(a.id).e - sch.get(b.id).e);
      g.pct = g.work ? Math.round(g.did / g.work * 100) : Math.round(g.tasks.filter(t => t.done >= 100).length / g.tasks.length * 100);
    }
    const total = p.tasks.length, all = total > 0 && n.done === total;
    // Rounding must never claim 100% while something is still open.
    let pct = work ? Math.round(did / work * 100) : total ? Math.round(n.done / total * 100) : 0;
    if (!all) pct = Math.min(pct, 99);
    return { sch, n, total, all, base: be > 0 ? { s: bs, e: be } : null, slip: be > 0 ? e - be : 0, over: p.end != null && total ? e - p.end : null, s: total ? s : null, e: total ? e : null, pct, due: work ? Math.round(due / work * 100) : 0, planned, spent, likely, costDue, phases: list };
  }

  // Moves the whole plan. Linked tasks follow by themselves.
  const shift = (p, by) => { for (const t of p.tasks) t.start += by; };

  // Works backwards from the finish: the unfinished tasks that decide it. Shortening any other task would not help.
  function drivers(p) {
    const sch = schedule(p), by = new Map(p.tasks.map(t => [t.id, t])), end = Math.max(...[...sch.values()].map(r => r.e)), out = new Set();
    const back = t => { if (out.has(t)) return; out.add(t); const pre = t.deps.map(i => by.get(i)).filter(Boolean); if (pre.length) { const m = Math.max(...pre.map(x => sch.get(x.id).e)); pre.filter(x => sch.get(x.id).e === m).forEach(back); } };
    p.tasks.filter(t => sch.get(t.id).e === end).forEach(back);
    return [...out].filter(t => !t.ms && t.done < 100).sort((a, b) => b.days - a.days);
  }

  // ---- Templates. Task: [phase, name, day offset, days (0 = milestone), indexes it waits for, gap] ----
  const TEMPLATES = {
    blank: { name: 'Blank plan', hint: 'Start with an empty list', ask: 'Start date', ahead: 0, tasks: [] },
    trip: { name: 'Vacation', hint: 'Bookings, packing and the trip', ask: 'Departure date', event: 1, ahead: 45, tasks: [
      ['Plan', 'Choose destination and dates', -45, 4], ['Plan', 'Set the budget', -45, 3], ['Plan', 'Check passports and visas', -41, 7],
      ['Book', 'Book travel tickets', -40, 3, [0, 1]], ['Book', 'Book hotels', -36, 4, [3]], ['Book', 'Buy travel insurance', -31, 1], ['Book', 'Bookings complete', -30, 0, [3, 4]],
      ['Prepare', 'Plan daily itinerary', -20, 5], ['Prepare', 'Arrange money and cards', -10, 2], ['Prepare', 'Shop for essentials', -9, 3], ['Prepare', 'Pack bags', -3, 2],
      ['Trip', 'Departure', 0, 0], ['Trip', 'On vacation', 0, 7], ['Trip', 'Return home', 0, 0, [12]]] },
    party: { name: 'Birthday party', hint: 'Guests, venue, food and the day', ask: 'Party date', event: 1, ahead: 30, tasks: [
      ['Plan', 'Decide theme and budget', -30, 2], ['Plan', 'Make guest list', -30, 3], ['Plan', 'Book the venue', -28, 4, [0]], ['Plan', 'Venue confirmed', -24, 0, [2]],
      ['Invite', 'Send invitations', -23, 2, [1, 2]], ['Invite', 'Confirm who is coming', -9, 3],
      ['Food and fun', 'Order the cake', -12, 1], ['Food and fun', 'Arrange food and drinks', -14, 4], ['Food and fun', 'Plan games and music', -12, 3], ['Food and fun', 'Buy decorations and return gifts', -8, 4],
      ['Party day', 'Decorate the venue', -1, 1], ['Party day', 'Birthday party', 0, 0], ['Party day', 'Clean up and thank guests', 1, 1]] },
    house: { name: 'House construction', hint: 'From drawings to moving in', ask: 'Start date', ahead: 0, skip: 1, tasks: [
      ['Design and approvals', 'Finalise drawings and estimate', 0, 20], ['Design and approvals', 'Get building approval', 0, 25, [0]], ['Design and approvals', 'Choose contractor', 0, 10, [0]], ['Design and approvals', 'Ready to build', 0, 0, [1, 2]],
      ['Foundation', 'Clear site and excavate', 0, 8, [3]], ['Foundation', 'Foundation and plinth', 0, 21, [4]],
      ['Structure', 'Columns and walls', 0, 30, [5], 5], ['Structure', 'Roof slab', 0, 12, [6]], ['Structure', 'Structure complete', 0, 0, [7], 14],
      ['Services', 'Electrical wiring', 0, 14, [8]], ['Services', 'Plumbing', 0, 14, [8]],
      ['Finishing', 'Plastering', 0, 20, [9, 10]], ['Finishing', 'Flooring and tiles', 0, 18, [11]], ['Finishing', 'Doors and windows', 0, 10, [11]], ['Finishing', 'Kitchen and bathrooms', 0, 14, [12]], ['Finishing', 'Painting', 0, 15, [12, 13]],
      ['Handover', 'Final checks and repairs', 0, 6, [14, 15]], ['Handover', 'Move in', 0, 0, [16]]] },
    project: { name: 'Small project', hint: 'Plan, do, review, finish', ask: 'Start date', ahead: 0, skip: 2, tasks: [
      ['Plan', 'Define goal and scope', 0, 2], ['Plan', 'List work and costs', 0, 2, [0]], ['Plan', 'Plan agreed', 0, 0, [1]],
      ['Do', 'Gather what is needed', 0, 3, [2]], ['Do', 'Main work', 0, 10, [3]], ['Do', 'Review progress', 0, 1, [4]],
      ['Finish', 'Fix remaining items', 0, 3, [5]], ['Finish', 'Project complete', 0, 0, [6]]] },
  };
  const newTask = o => ({ id: uid(), name: '', phase: '', ms: false, start: today(), days: 1, deps: [], lag: 0, done: 0, fin: null, cost: 0, spent: 0, who: '', notes: '', log: [], ...o });

  function create(key, name, date, budget, now = today()) {
    const T = TEMPLATES[key], first = Math.min(0, ...T.tasks.map(t => t[2]));
    // If the event is close, squeeze the preparation into the time that is left instead of starting in the past.
    const room = date - now, k = T.event && first < 0 && room < -first ? Math.max(0, room) / -first : 1;
    const tasks = T.tasks.map(([phase, nm, off, days, , lag]) => {
      const o = off < 0 ? Math.min(-1, Math.round(off * k)) : off;
      const d = off < 0 && days ? Math.max(1, Math.min(Math.round(days * k), -o)) : days;
      return newTask({ phase, name: nm, start: date + o, days: Math.max(1, d), ms: !days, lag: lag || 0 });
    });
    T.tasks.forEach((t, i) => tasks[i].deps = (t[4] || []).map(j => tasks[j].id));
    return { id: uid(), name, type: key, budget: budget || 0, skip: T.skip || 0, end: null, people: [], base: null, since: now, tasks, costs: [], updated: Date.now() };
  }

  // ---- Import: rebuild every record from known fields, so a damaged or foreign file cannot break the app ----
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const num = (v, lo, hi, def = lo) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
  const dayOr = v => typeof v === 'number' && v >= MIN_D && v <= MAX_D ? Math.round(v) : null; // a day number or nothing
  const okId = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);
  const logOf = (log, his) => { // history entries must be in date order and within limits
    let last = -1; return (Array.isArray(log) ? log : []).slice(-3000).filter(e => Array.isArray(e) && e.length === his.length + 1 && dayOr(e[0]) !== null && e[0] > last && (last = e[0], true)).map(e => [dayOr(e[0]), ...his.map((max, i) => num(e[i + 1], 0, max))]);
  };
  function clean(p) {
    if (!p || typeof p !== 'object' || !Array.isArray(p.tasks)) throw Error('Not a planner project');
    const ids = new Set();
    const tasks = p.tasks.slice(0, 2000).filter(t => t && typeof t === 'object').map(t => {
      const id = okId(t.id) && !ids.has(t.id) ? t.id : uid(); ids.add(id);
      return { id, name: str(t.name, 200) || 'Untitled', phase: str(t.phase, 60).trim(), ms: !!t.ms, start: Math.round(num(t.start, MIN_D, MAX_D, today())), days: Math.round(num(t.days, 1, 3650)),
        deps: Array.isArray(t.deps) ? [...new Set(t.deps.filter(okId))] : [], lag: Math.round(num(t.lag, 0, 365)), done: Math.round(num(t.done, 0, 100)), fin: dayOr(t.fin), cost: num(t.cost, 0, 1e12), spent: num(t.spent, 0, 1e12), who: str(t.who, 80), notes: str(t.notes, 5000), log: logOf(t.log, [100, 1e12]) };
    });
    const out = { id: okId(p.id) ? p.id : uid(), name: str(p.name, 120) || 'Untitled plan', type: TEMPLATES[p.type] ? p.type : 'blank', budget: num(p.budget, 0, 1e12), skip: Math.round(num(p.skip, 0, 2)), end: dayOr(p.end), people: names((Array.isArray(p.people) ? p.people : []).map(n => str(n, 80)).join(',')).slice(0, 200), base: null, tasks,
      costs: (Array.isArray(p.costs) ? p.costs : []).slice(0, 2000).filter(c => c && typeof c === 'object').map(c => ({ id: okId(c.id) ? c.id : uid(), name: str(c.name, 200) || 'Untitled', cost: num(c.cost, 0, 1e12), spent: num(c.spent, 0, 1e12), log: logOf(c.log, [1e12]) })), since: dayOr(p.since), updated: num(p.updated, 0, 1e14, Date.now()) };
    if (p.base && typeof p.base === 'object' && p.base.dates && typeof p.base.dates === 'object') {
      const dates = {}; for (const id of ids) { const b = Object.hasOwn(p.base.dates, id) && p.base.dates[id]; if (Array.isArray(b) && dayOr(b[0]) !== null && dayOr(b[1]) !== null && b[0] <= b[1]) dates[id] = [dayOr(b[0]), dayOr(b[1])]; }
      if (Object.keys(dates).length) out.base = { at: dayOr(p.base.at) ?? today(), dates };
    }
    // Drop links to missing tasks and any link that would make a circle.
    const want = new Map(tasks.map(t => [t.id, t.deps])); tasks.forEach(t => t.deps = []);
    for (const t of tasks) for (const d of want.get(t.id)) if (ids.has(d) && !followers(out, t.id).has(d)) t.deps.push(d);
    return out;
  }
  function parseFile(text) {
    const j = JSON.parse(text);
    if (!j || j.app !== 'my-planner' || !Array.isArray(j.projects)) throw Error('Not a planner file');
    return { projects: j.projects.map(clean), backup: j.kind === 'backup' };
  }
  const toFile = (projects, kind) => JSON.stringify({ app: 'my-planner', version: 1, kind, projects }, null, 1);

  function csv(p, now = today()) {
    const st = stats(p, now), L = { done: 'Done', late: 'Late', active: 'In progress', next: 'Not started' }, name = new Map(p.tasks.map(t => [t.id, t.name]));
    // A leading =, +, - or @ would run as a formula in Excel, so such text gets an apostrophe.
    const q = v => { if (typeof v === 'number') return String(v); v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const rows = [['Phase', 'Task', 'Type', 'Start', 'Finish', 'Original start', 'Original finish', 'Days', 'Progress %', 'Status', 'Starts after', 'Person', 'Planned cost', 'Spent', 'Notes']];
    for (const g of st.phases) for (const t of g.tasks) { const r = st.sch.get(t.id); rows.push([g.name, t.name, t.ms ? 'Milestone' : 'Task', toISO(r.s), toISO(r.e), ...(o => o ? [toISO(o.s), toISO(o.e)] : ['', ''])(original(p, t.id)), t.ms ? 0 : t.days, t.done, L[status(t, r, now)], t.deps.map(d => name.get(d)).join('; '), t.who, t.cost, t.spent, t.notes]); }
    for (const c of p.costs) rows.push(['Other costs', c.name, 'Cost', '', '', '', '', '', '', '', '', '', c.cost, c.spent, '']);
    rows.push(['', 'Total', '', '', '', '', '', '', '', '', '', '', st.planned, st.spent, '']);
    return '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n');
  }
  return { toISO, fromISO, today, dow, uid, isWork, nextWork, endOf, countDays, schedule, snapshot, lockPlan, original, names, people, assign, unassign, workload, drivers, track, asOf, followers, status, stats, shift, TEMPLATES, newTask, create, clean, parseFile, toFile, csv };
})();
if (typeof module !== 'undefined') module.exports = Core;
