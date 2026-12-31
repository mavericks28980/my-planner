{
const $ = s => document.querySelector(s), esc = Gantt.esc, now = () => Core.today();
const top_ = $('#top'), main = $('#main'), nav = $('#nav'), fab = $('#fab'), snackEl = $('#snack'), sheet = $('#sheet'), askEl = $('#ask'), file = $('#file');
const native = window.Android;

// ---------- icons ----------
const P = { back: 'M15 5l-7 7 7 7', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 104 0 2 2 0 10-4 0M6 17a2 2 0 104 0 2 2 0 10-4 0', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5',
  share: 'M12 15V4M8 7.5L12 3.5l4 4M5 12v7h14v-7', more: 'M12 5.5v.01M12 12v.01M12 18.5v.01', home: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', 
  cost: 'M4 7h16v12H4zM4 7l11-3v3M16 13h.01', dash: 'M12 4a8 8 0 108 8h-8zM16 4.5a8 8 0 013.5 3.5H16z', save: 'M12 4v11M8 11.5l4 4 4-4M5 20h14', blank: 'M7 3h7l4 4v14H7zM14 3v4h4', trip: 'M4 8h16v11H4zM9 8V5h6v3M9 8v11M15 8v11', party: 'M5 20h14v-7H5zM5 16c2 1.5 3 1.5 4.7 0 1.5 1.5 3 1.5 4.6 0 1.7 1.5 3 1.5 4.7 0M12 13V9M12 6.5V6', house: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6', project: 'M4 5h16v14H4zM8 10l2 2 4-4M8 16h8',
  people: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 4.5a3.5 3.5 0 010 6.5M18 15c2 .8 3 2.5 3 5', report: 'M6 3h12v18H6zM9.5 8h5M9.5 12h5M9.5 16h3',
  event: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4M9 14.5l2 2 4-4', wedding: 'M9 20a5.5 5.5 0 110-11 5.5 5.5 0 010 11zM15 20a5.5 5.5 0 100-11M10 4h4l1.5 2L12 9 8.5 6z', move: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM17 19a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6z', reno: 'M5 4h12v5H5zM17 6h3v5h-9v3M9.5 14h3v7h-3z', exam: 'M4 5c3-1 6-.5 8 1.5 2-2 5-2.5 8-1.5v13c-3-1-6-.5-8 1.5-2-2-5-2.5-8-1.5zM12 6.5V19', job: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', vehicle: 'M4 16v-4l2.5-5h11l2.5 5v4zM4 12h16M7 16v2.5M17 16v2.5', fit: 'M4 9v6M7 6.5v11M17 6.5v11M20 9v6M7 12h10',
  clock: 'M12 20.5a8.5 8.5 0 100-17 8.5 8.5 0 000 17zM12 7.5V12l3 2', alert: 'M12 4l9 16H3zM12 10v4.5M12 17v.01',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', open: 'M4 19V6h6l2 2h8v11z', edit: 'M5 19l1-4L16 5l3 3L9 18z' };
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;

// ---------- storage ----------
let db = { projects: [], cur: '', ui: {} };
{
  const read = raw => { const j = JSON.parse(raw); return { projects: (j.projects || []).map(Core.clean), cur: typeof j.cur === 'string' ? j.cur : '', ui: j.ui || {} }; };
  const sources = native ? [() => native.load(false), () => native.load(true)] : [() => localStorage.getItem('my-planner')];
  for (const get of sources) { try { const raw = get(); if (raw) { db = read(raw); break; } } catch (e) { console.warn('Could not read saved data', e); } }
}
function save(p) {
  if (p) { p.updated = Date.now(); Core.track(p); }
  const s = JSON.stringify(db);
  try { if (native) { if (!native.save(s)) throw Error('write failed'); } else localStorage.setItem('my-planner', s); }
  catch (e) { snack('Could not save. Check free space on your phone.'); }
}

// ---------- formatting ----------
const REG = { IN: 'INR', US: 'USD', GB: 'GBP', AE: 'AED', AU: 'AUD', CA: 'CAD', SG: 'SGD', JP: 'JPY', PK: 'PKR', BD: 'BDT', LK: 'LKR', NP: 'NPR', SA: 'SAR', QA: 'QAR', MY: 'MYR', ZA: 'ZAR', NG: 'NGN', KE: 'KES', PH: 'PHP', ID: 'IDR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR' };
const CURS = [...new Set([...Object.values(REG)])].sort();
if (!CURS.includes(db.cur)) db.cur = REG[(navigator.language.split('-').pop() || '').toUpperCase()] || 'USD';
const cash = v => new Intl.NumberFormat(db.cur === 'INR' ? 'en-IN' : undefined, { style: 'currency', currency: db.cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: Number.isInteger(v) || v >= 1000 ? 0 : 2 }).format(v);
const short = v => v < 1e5 ? cash(v) : new Intl.NumberFormat(db.cur === 'INR' ? 'en-IN' : undefined, { style: 'currency', currency: db.cur, currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 1 }).format(v);
const dt = (d, o) => new Date(d * 864e5).toLocaleDateString(undefined, { timeZone: 'UTC', day: 'numeric', month: 'short', ...o });
const yr = d => new Date(d * 864e5).getUTCFullYear();
const day = d => dt(d, yr(d) !== yr(now()) ? { year: 'numeric' } : {});
const span = r => r.s === r.e ? day(r.s) : `${yr(r.s) === yr(r.e) ? dt(r.s) : day(r.s)} to ${day(r.e)}`;
const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const rel = d => { const n = d - now(); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 0 ? `In ${n} days` : `${-n} days ago`; };
const WORD = { done: 'Done', active: 'In progress', late: 'Late', next: 'Not started' };

// ---------- navigation ----------
let pid = db.ui.pid || null, tab = db.ui.tab || 'over', filter = 'todo', query = '', drawn = now();
const proj = () => db.projects.find(p => p.id === pid);
if (pid && !proj()) pid = null;
const TABS = [['over', 'Status', 'dash'], ['tasks', 'Tasks', 'list'], ['costs', 'Money', 'cost']];
if (tab !== 'people' && !TABS.some(x => x[0] === tab)) tab = 'over'; // the Gantt tab of older versions is gone
function go(p, t = 'over') { pid = p; tab = t; filter = 'todo'; query = ''; db.ui = { pid, tab }; save(); render(); main.scrollTop = 0; }

function render() {
  const p = proj(), y = main.scrollTop; drawn = now();
  document.body.classList.toggle('proj', !!p); top_.classList.toggle('in', !!p); fab.classList.toggle('low', !p);
  if (!p) {
    top_.innerHTML = `<h1>My Planner</h1><button class="ib" data-act="settings" aria-label="Settings">${ic('gear')}</button>`;
    nav.innerHTML = ''; fab.innerHTML = db.projects.length ? ic('plus') + 'New project' : ''; fab.dataset.act = 'new';
    main.innerHTML = home();
  } else {
    const st = Core.stats(p);
    top_.innerHTML = `<button class="ib" data-act="home" aria-label="Back">${ic('back')}</button><h1>${esc(p.name)}</h1><button class="ib" data-act="share" aria-label="Share and export">${ic('share')}</button><button class="ib" data-act="planmenu" aria-label="Plan settings">${ic('more')}</button>`;
    nav.innerHTML = TABS.map(([k, n, i]) => `<button data-act="tab" data-k="${k}"${tab === k ? ' aria-current="page"' : ''}><span>${ic(i)}</span>${n}</button>`).join('');
    const add = { tasks: ['Add task', 'add'], costs: ['Add cost', 'addcost'], people: ['Add person', 'addperson'] }[tab]; fab.innerHTML = add ? ic('plus') + add[0] : ''; fab.dataset.act = add ? add[1] : '';
    main.innerHTML = { over: overview, tasks: tasks, people: peopleTab, costs: costs }[tab](p, st);
  }
  main.scrollTop = y;
}

// ---------- all plans ----------
const tplList = () => Object.entries(Core.TEMPLATES).map(([k, t]) => `<button class="tpl" data-act="create" data-k="${k}">${ic(k)}<span><b>${t.name}</b><span class="dim sm">${t.hint}${t.tasks.length ? `, ${t.tasks.length} steps` : ''}</span></span></button>`).join('');
function home() {
  if (!db.projects.length) return `<div class="pad"><h2 style="font-size:26px;line-height:1.15">What are you planning?</h2><p class="dim">Start empty, or pick a project with the steps already filled in.</p><div style="margin-top:14px">${tplList()}</div><button class="tpl" data-act="import">${ic('open')}<span><b>Open a shared project or backup</b><span class="dim sm">A .json file from this app</span></span></button></div>`;
  const list = [...db.projects].sort((a, b) => b.updated - a.updated).map(p => ({ p, st: Core.stats(p) }));
  const due = list.flatMap(({ p, st }) => p.tasks.map(t => ({ p, t, r: st.sch.get(t.id) })).filter(x => { const s = Core.status(x.t, x.r, now()); return !Core.waits(x.p, x.t) && ( s === 'late' || s === 'active' || (s === 'next' && x.r.s === now())); })).sort((a, b) => a.r.e - b.r.e);
  return `<div class="pad">${due.length ? `<h2>To do now</h2>${due.slice(0, 4).map(x => taskRow(x.t, x.r, x.p)).join('')}${due.length > 4 ? `<p class="dim sm" style="padding:10px 0">and ${due.length - 4} more in your projects</p>` : ''}` : ''}
  <div class="${due.length ? 'sec' : ''}"><h2 style="font-size:17px;margin-bottom:10px">Projects</h2>${list.map(({ p, st }) => {
    const o = Core.outlook(p, now(), st), v = o && timeSays(p, st, o), m = o && moneySays(p, st, o), next = p.tasks.filter(t => t.ms && t.done < 100 && st.sch.get(t.id).s >= now()).sort((a, b) => st.sch.get(a.id).s - st.sch.get(b.id).s)[0];
    return `<button class="plan" data-act="open" data-id="${p.id}"><b>${esc(p.name)}</b><span class="dim sm">${st.total ? span(st) : 'No tasks yet'}</span><div class="track"><i style="width:${st.pct}%"></i></div>${o ? `<span class="ft"><span>${st.n.done} of ${st.total} done</span><span class="dim" style="text-align:end">${next ? `Next: ${esc(next.name)}, ${day(st.sch.get(next.id).s)}` : ''}</span></span><span class="pills"><i class="${v[1]}">${v[0]}</i>${m[1] ? `<i class="${m[1]}">${m[0]}</i>` : ''}</span>` : ''}</button>`; }).join('')}</div></div>`;
}
const moved = n => n ? `<span class="${n > 0 ? 'red' : 'grn'}">${pl(Math.abs(n), 'day')} ${n > 0 ? 'late' : 'early'}</span>` : '';
function taskRow(t, r, inPlan) {
  const s = Core.status(t, r, now()), cost = t.cost || t.spent, was = s === 'done' && t.fin != null ? moved(t.fin - (Core.original(inPlan || proj(), t.id) || r).e) : '';
  return `<div class="task${s === 'done' ? ' isdone' : ''}"><button class="tick${t.ms ? ' ms' : ''}" role="checkbox" aria-checked="${s === 'done'}" aria-label="Mark ${esc(t.name)} as done" data-act="tick" data-p="${inPlan ? inPlan.id : pid}" data-id="${t.id}"><i>${ic('check')}</i></button>
  <button class="row" data-act="edit" data-p="${inPlan ? inPlan.id : pid}" data-id="${t.id}"><b>${esc(t.name)}</b><span class="dim sm">${span(r)}${t.ms ? ', milestone' : `, ${pl(t.days, 'day')}`}${t.who ? `, ${esc(t.who)}` : ''}${inPlan ? `, ${esc(inPlan.name)}` : ''}</span><span class="rt">${s === 'late' ? `<span class="red">${pl(now() - r.e, 'day')} late</span>` : s === 'active' ? (t.done ? `${t.done}%` : '') : s === 'done' && was ? was : ''}${cost && !inPlan ? `<br><span class="dim">${short(t.spent || t.cost)}</span>` : ''}</span></button></div>`;
}
const nothing = (h, s, b) => `<div class="empty"><h2>${h}</h2><p>${s}</p>${b || ''}</div>`;

// ---------- status ----------
// Each answer is [short verdict, colour, explanation].
function timeSays(p, st, o) {
  const n = o.days, late = st.overdue, fin = `Expected finish ${day(o.finish)}${o.finish !== o.plan ? `, first planned for ${day(o.plan)}` : ''}.`;
  const end = p.end == null ? '' : o.finish > p.end ? ` Your end date is ${day(p.end)}.` : o.finish < p.end ? ` That leaves ${pl(p.end - o.finish, 'day')} before your end date.` : ' That is exactly your end date.';
  if (o.kind === 'done') return [n > 0 ? `Finished ${pl(n, 'day')} late` : n < 0 ? `Finished ${pl(-n, 'day')} early` : 'Finished on time', n > 0 ? 'warn' : 'good', `Completed on ${day(o.finish)}.`];
  if (o.kind === 'late') return [`${pl(n, 'day')} late`, 'bad', o.event !== null && o.finish <= (p.end ?? o.plan) ? `Some preparations will run past ${day(o.event)}.` : fin + end];
  if (o.kind === 'risk') return [`${pl(late, 'step')} overdue`, 'warn', `Do ${late === 1 ? 'it' : 'them'} now and you can still ${o.event !== null ? `be ready for ${day(o.event)}` : `finish by ${day(o.finish)}`}.${end}`];
  if (o.kind === 'behind') return ['Slightly behind', 'warn', `${st.pct}% done, but ${st.due}% was expected by today. ${fin}`];
  if (o.kind === 'early') return [`${pl(-n, 'day')} early`, 'good', fin + end];
  if (o.kind === 'ahead') return ['Ahead of schedule', 'good', `${st.pct}% done, ${st.due}% was expected by today. ${fin}${end}`];
  return [o.kind === 'wait' ? 'Not started yet' : 'On time', o.kind === 'wait' ? 'info' : 'good', (o.kind === 'wait' ? `First step ${rel(st.s).toLowerCase()}. ` : '') + fin + end];
}
function moneySays(p, st, o) {
  const m = o.money, d = cash(Math.abs(m.diff)), B = m.of === 'budget', sub = `${cash(st.spent)} spent, ${cash(Math.max(0, st.likely - st.spent))} still to pay${B ? `. Budget ${cash(p.budget)}` : `. Planned ${cash(st.planned)}`}.`;
  if (m.kind === 'none') return [p.budget ? 'Nothing spent yet' : 'No costs yet', '', p.budget ? `Your budget is ${cash(p.budget)}. Add costs to follow it.` : 'Set a budget or add costs to follow your money.'];
  if (m.kind === 'over') return [`${d} over ${B ? 'budget' : 'plan'}`, 'bad', sub];
  if (m.kind === 'under') return [st.all ? `${d} saved` : `${d} under ${B ? 'budget' : 'plan'}`, 'good', sub];
  return [B ? 'Exactly on budget' : 'Costs as planned', 'good', sub];
}
const verdict = (v, icon, act) => `<button class="verdict ${v[1] || 'info'}" ${act}>${ic(icon)}<span><b>${v[0]}</b><span>${v[2]}</span></span></button>`;
function milestones(p, st) {
  const ms = p.tasks.filter(t => t.ms).sort((a, b) => st.sch.get(a.id).s - st.sch.get(b.id).s); if (!ms.length) return '';
  const hit = ms.filter(t => t.done >= 100).length, next = ms.find(t => t.done < 100);
  return `<section class="sec"><h2>Milestones<small>${hit} of ${ms.length} reached</small></h2><div class="path">${ms.map(t => {
    const d = st.sch.get(t.id).s, done = t.done >= 100, over = !done && d < now(), o = Core.original(p, t.id), slip = o ? d - o.s : 0;
    const sub = done ? `Reached ${day(d)}` : over ? `<span class="red">${pl(now() - d, 'day')} overdue</span>` : `${day(d)}, ${rel(d).toLowerCase()}`;
    return `<div class="${done ? 'hit' : over ? 'miss' : t === next ? 'up' : ''}"><button class="tick ms" role="checkbox" aria-checked="${done}" aria-label="Mark ${esc(t.name)} as reached" data-act="tick" data-p="${p.id}" data-id="${t.id}"><i>${ic('check')}</i></button><button class="row" data-act="edit" data-p="${p.id}" data-id="${t.id}"><b>${esc(t.name)}</b><span class="dim sm">${t === next && !over ? 'Next: ' : ''}${sub}</span><span class="rt">${moved(slip)}</span></button></div>`; }).join('')}</div></section>`;
}
function overview(p, st) {
  if (!st.total) return `<div class="pad">${nothing('This project is empty', 'Add your first task. Your status then appears here.', `<button class="btn p" data-act="add">${ic('plus')}Add task</button>`)}</div>`;
  const N = st.n, c = 2 * Math.PI * 52, o = Core.outlook(p, now(), st), ev = p.tasks.find(t => t.id === p.event), goal = o.event ?? p.end ?? o.finish, left = goal - now(), T = timeSays(p, st, o), dr = o.kind === 'late' ? Core.drivers(p).slice(0, 3) : [];
  const todo = open_(p, st).filter(t => !Core.waits(p, t)).slice(0, 5), rest = st.total - N.done - todo.length;
  return `<div class="pad"><div class="hero"><svg class="ring" viewBox="0 0 124 124" role="img" aria-label="${st.pct}% done"><circle cx="62" cy="62" r="52" fill="none" stroke="var(--soft)" stroke-width="14"/><circle cx="62" cy="62" r="52" fill="none" stroke="var(--${st.all ? 'good' : 'bar'})" stroke-width="14" stroke-linecap="${st.pct ? 'round' : 'butt'}" stroke-dasharray="${c * st.pct / 100} ${c}" transform="rotate(-90 62 62)"/><text x="62" y="68" text-anchor="middle">${st.pct}%</text><text x="62" y="86" text-anchor="middle" class="s">done</text></svg>
  <div><h2>${st.all ? 'All done' : left > 0 ? `${pl(left, 'day')} to go` : left === 0 ? 'Today is the day' : `${pl(-left, 'day')} past`}</h2><p class="dim">${st.all ? `You finished all ${st.total} steps.` : `${ev ? esc(ev.name) : p.end != null ? 'End date' : 'Expected finish'}, ${day(goal)}`}</p></div></div>
  <div class="facts"><button data-act="see" data-k="done"><b class="grn">${N.done}</b><span>done</span></button><button data-act="see" data-k="todo"><b>${st.total - N.done}</b><span>pending</span></button><button data-act="see" data-k="todo"><b${st.overdue ? ' class="red"' : ''}>${st.overdue}</b><span>overdue</span></button></div>
  <div class="verdicts">${verdict(T, T[1] === 'bad' || T[1] === 'warn' ? 'alert' : 'clock', 'data-act="brief"')}${verdict(moneySays(p, st, o), 'cost', 'data-act="tab" data-k="costs"')}</div>
  ${dr.length ? `<p class="note">To catch up, shorten the steps that decide the finish: ${dr.map(t => `<button class="lk" data-act="edit" data-id="${t.id}">${esc(t.name)} (${pl(t.days, 'day')})</button>`).join(', ')}.</p>` : ''}
  ${todo.length ? `<section class="sec"><h2>Do next</h2>${todo.map(t => taskRow(t, st.sch.get(t.id))).join('')}${rest > 0 ? `<button class="menu lkm" data-act="see" data-k="todo">See ${rest} more</button>` : ''}</section>` : ''}
  ${milestones(p, st)}
  <section class="sec"><h2>More</h2><button class="menu" data-act="brief">${ic('report')}<span>Progress report<small>Status, tasks and costs on any date</small></span></button><button class="menu" data-act="tab" data-k="people">${ic('people')}<span>People<small>Who is free, busy or double-booked</small></span></button><button class="menu" data-act="share">${ic('share')}<span>Share or print<small>Send a summary, timeline picture or PDF</small></span></button></section></div>`;
}

// ---------- tasks ----------
// Everything still to do, the most urgent first.
const open_ = (p, st) => p.tasks.filter(t => t.done < 100).sort((a, b) => { const x = st.sch.get(a.id), y = st.sch.get(b.id), k = r => r.e < now() ? 0 : r.s <= now() ? 1 : 2; return k(x) - k(y) || (k(x) < 2 ? x.e - y.e : x.s - y.s) || a.ms - b.ms; });
function tasks(p, st) {
  if (!st.total) return `<div class="pad">${nothing('No tasks yet', 'Tap Add task to begin.')}</div>`;
  const F = [['todo', `Pending (${st.total - st.n.done})`], ['done', `Done (${st.n.done})`], ['all', 'By stage']];
  return `<div class="pad"><div class="sw" style="margin-bottom:12px">${F.map(([k, n]) => `<button data-act="filter" data-k="${k}" aria-pressed="${filter === k}">${n}</button>`).join('')}</div>${st.total > 7 ? `<input type="search" id="q" placeholder="Search tasks" aria-label="Search tasks" value="${esc(query)}">` : ''}<div id="list">${taskList(p, st)}</div></div>`;
}
function taskList(p, st) {
  const q = query.trim().toLowerCase(), t0 = now(), R = t => st.sch.get(t.id), ok = t => !q || `${t.name} ${t.who} ${t.phase}`.toLowerCase().includes(q);
  const group = (n, ts, side = '') => ts.length ? `<h2 class="phase${n === 'Overdue' ? ' red' : ''}">${esc(n)}<span>${side}</span></h2>${ts.map(t => taskRow(t, R(t))).join('')}` : '';
  let out;
  if (filter === 'all') out = st.phases.map(g => group(g.name, g.tasks.filter(ok), `${g.pct}% done`)).join('');
  else if (filter === 'done') out = p.tasks.filter(t => t.done >= 100 && ok(t)).sort((a, b) => R(b).e - R(a).e).map(t => taskRow(t, R(t))).join('');
  else { const ts = open_(p, st).filter(ok), late = t => R(t).e < t0, cur = t => !late(t) && R(t).s <= t0, week = t => R(t).s > t0 && R(t).s <= t0 + 7;
    out = group('Overdue', ts.filter(late)) + group('Now', ts.filter(cur)) + group('Next 7 days', ts.filter(week)) + group('Later', ts.filter(t => R(t).s > t0 + 7)); }
  return out || (q ? nothing('Nothing found', 'No tasks match your search.') : filter === 'done' ? nothing('Nothing finished yet', 'Tap the circle beside a task when it is done.') : nothing('Nothing left to do', 'Every task is done.'));
}

// ---------- people ----------
function peopleTab(p, st) {
  const w = Core.workload(p, now()), none = p.tasks.filter(t => !t.ms && t.done < 100 && !Core.names(t.who).length).length, len = w.last - w.now + 1;
  if (!w.people.length) return `<div class="pad">${nothing('Nobody here yet', 'Add the people or equipment you have. You will see who is free, who is busy and what they could do next.', `<button class="btn p" data-act="addperson">${ic('plus')}Add person</button>`)}</div>`;
  return `<div class="pad"><p class="dim">From today to ${day(w.last)}.${none ? ` ${pl(none, 'task')} ${none === 1 ? 'has' : 'have'} nobody yet.` : ''}</p><div class="keys" style="margin:10px 0 4px"><span><i class="k0"></i>Free</span><span><i class="k1"></i>Busy</span><span><i class="k2"></i>Double-booked</span></div>
  ${w.people.map(x => { const free = x.next && x.next.s <= Core.nextWork(w.now, p.skip);
    return `<section class="who"><button class="row" data-act="person" data-k="${esc(x.name)}"><b>${esc(x.name)}</b><span class="dim sm">${pl(x.busy, 'day')} busy, ${pl(x.free, 'day')} free</span><span class="rt">${free ? `<span class="grn">Free now</span><br><span class="dim">until ${day(x.next.e)}</span>` : x.next ? `Free from<br>${day(x.next.s)}` : '<span class="dim">Fully booked</span>'}</span></button>
    <div class="load" role="img" aria-label="Busy and free days for ${esc(x.name)}">${x.runs.map(r => `<i class="k${r.k}" style="left:${(r.s - w.now) / len * 100}%;width:${(r.e - r.s + 1) / len * 100}%"></i>`).join('')}</div>
    ${x.clash.length ? `<p class="red sm">Double-booked ${x.clash.slice(0, 2).map(span).join(' and ')}: ${x.mine.filter(m => m.s <= x.clash[0].e && m.e >= x.clash[0].s).map(m => esc(m.t.name)).join(', ')}</p>` : ''}
    ${x.fits.length ? `<p class="dim sm" style="margin-top:8px">Can take on in free time</p><div class="fits">${x.fits.slice(0, 3).map(t => `<button class="chip" data-act="give" data-id="${t.id}" data-k="${esc(x.name)}">${ic('plus')}<span>${esc(t.name)}, ${span(st.sch.get(t.id))}</span></button>`).join('')}</div>` : ''}</section>`; }).join('')}</div>`;
}
function editPerson(name) {
  const p = proj(), st = Core.stats(p), open_ = st.phases.flatMap(g => g.tasks).filter(t => t.done < 100 && !t.ms), mine = t => name && Core.names(t.who).some(n => n.toLowerCase() === name.toLowerCase());
  open(name ? 'Edit person' : 'New person', `<label for="w-name">Name</label><input id="w-name" maxlength="80" autocomplete="off" value="${esc(name || '')}" placeholder="A person, a team or equipment"><p class="err" id="w-err" role="alert"></p>${open_.length ? `<p class="lab">Works on</p><div class="pick" style="max-height:none">${open_.map(t => `<label><input type="checkbox" value="${t.id}"${mine(t) ? ' checked' : ''}><span>${esc(t.name)}<br><span class="dim sm">${span(st.sch.get(t.id))}${t.who ? `, ${esc(t.who)}` : ''}</span></span></label>`).join('')}</div>` : ''}`,
  `${name ? `<button class="btn d" data-act="delperson" aria-label="Remove">${ic('trash')}</button>` : ''}<button class="btn p" data-act="submit">Save</button>`, () => {
    const n = $('#w-name').value.replace(/,/g, ' ').trim(), low = n.toLowerCase(), renamed = !name || low !== name.toLowerCase();
    if (!n || (renamed && Core.people(p).some(x => x.toLowerCase() === low))) { $('#w-err').textContent = n ? 'This name is already in the plan.' : 'Give a name first.'; $('#w-err').scrollIntoView({ block: 'center' }); return; }
    const on = new Set([...sheet.querySelectorAll('.pick input:checked')].map(e => e.value));
    undoable('Saved', () => { for (const t of p.tasks) { const had = mine(t); if (had) Core.unassign(t, name); if (open_.includes(t) ? on.has(t.id) : had) Core.assign(t, n); }
      p.people = p.people.filter(x => !name || x.toLowerCase() !== name.toLowerCase()); p.people.push(n); save(p); shut(); render(); });
  });
  sheet.sync = null; sheet.del = () => { shut(); undoable(`Removed ${name}`, () => { for (const t of p.tasks) Core.unassign(t, name); p.people = p.people.filter(x => x.toLowerCase() !== name.toLowerCase()); save(p); render(); }); };
}

// ---------- costs ----------
function costs(p, st) {
  const groups = st.phases.filter(g => g.cost || g.spent).map(g => ({ n: g.name, a: g.cost, b: g.spent }));
  if (p.costs.length) groups.push({ n: 'Other costs', a: p.costs.reduce((s, c) => s + c.cost, 0), b: p.costs.reduce((s, c) => s + c.spent, 0) });
  const max = Math.max(1, ...groups.flatMap(g => [g.a, g.b])), paid = p.tasks.filter(t => t.cost || t.spent).sort((a, b) => st.sch.get(a.id).s - st.sch.get(b.id).s);
  const line = (act, id, n, c, s, sub) => `<div class="task"><button class="row" data-act="${act}" data-id="${id}"><b>${esc(n)}</b><span class="dim sm">${sub}</span><span class="rt">${cash(s)}<br><span class="dim">of ${cash(c)}</span></span></button></div>`;
  const o = Core.outlook(p, now(), st), full_ = Math.max(p.budget || st.planned, st.likely, 1), cap = p.budget || st.planned;
  return `<div class="pad">${o ? `<div class="verdicts" style="margin-top:0">${verdict(moneySays(p, st, o), 'cost', 'data-act="planmenu"')}</div>` : ''}
  <div class="mbar" role="img" aria-label="${cash(st.spent)} spent of ${cash(cap)}"><i class="b2" style="width:${st.spent / full_ * 100}%"></i><i class="b1" style="width:${Math.max(0, st.likely - st.spent) / full_ * 100}%"></i>${cap && st.likely > cap ? `<u style="left:${cap / full_ * 100}%"></u>` : ''}</div>
  <div class="facts" style="margin-top:14px"><div><b>${short(st.spent)}</b><span><i class="dot b2"></i>spent</span></div><div><b>${short(Math.max(0, st.likely - st.spent))}</b><span><i class="dot b1"></i>still to pay</span></div><div><b>${p.budget ? short(p.budget) : short(st.planned)}</b><span>${p.budget ? 'budget' : 'planned'}</span></div></div>
  ${p.budget ? '' : `<button class="btn" style="margin-top:14px" data-act="planmenu">Set a budget</button>`}
  ${groups.length ? `<section class="sec"><h2>Planned and spent by stage</h2><div class="keys" style="margin:0 0 14px"><span><i class="b1"></i>Planned</span><span><i class="b2"></i>Spent</span></div>${groups.map(g => `<div class="pair"><div class="t"><span>${esc(g.n)}</span><span class="dim">${short(g.a)} / ${short(g.b)}</span></div>${g.a ? `<div class="b b1" style="width:${g.a / max * 100}%"></div>` : ''}${g.b ? `<div class="b b2" style="width:${g.b / max * 100}%"></div>` : ''}</div>`).join('')}</section>` : ''}
  <section class="sec"><h2>Costs on tasks</h2>${paid.length ? paid.map(t => line('edit', t.id, t.name, t.cost, t.spent, span(st.sch.get(t.id)))).join('') : `<p class="dim">No task has a cost yet. Open a task and fill in its planned cost.</p>`}</section>
  <section class="sec"><h2>Other costs</h2>${p.costs.length ? p.costs.map(c => line('editcost', c.id, c.name, c.cost, c.spent, 'Not linked to a task')).join('') : `<p class="dim">Tap Add cost for spending that does not belong to a task, such as fuel or gifts.</p>`}</section></div>`;
}

// ---------- sheets ----------
let formStart = '', onSubmit = null;
const formState = () => JSON.stringify([...sheet.querySelectorAll('input,textarea,select')].map(e => e.type === 'checkbox' ? e.checked : e.value)) + [...sheet.querySelectorAll('[aria-pressed=true]')].map(e => e.dataset.k);
function open(title, bodyHtml, foot, submit) {
  sheet.innerHTML = `<div class="sh"><h2>${title}</h2><button class="ib" data-act="close" aria-label="Close">${ic('x')}</button></div><div class="sb">${bodyHtml}</div>${foot ? `<div class="sf">${foot}</div>` : ''}`;
  onSubmit = submit; if (!sheet.open) sheet.showModal(); sheet.querySelector('.sb').scrollTop = 0; formStart = formState();
}
const shut = () => { onSubmit = null; if (sheet.open) sheet.close(); };
function tryShut() { if (onSubmit && formState() !== formStart) ask('Discard your changes?', '', [['Discard', shut, 'd'], ['Keep editing']]); else shut(); }
let askActs = [];
function ask(h, s, acts) { askActs = acts; askEl.innerHTML = `<h2>${h}</h2><p class="dim">${s}</p><div class="acts">${acts.map((a, i) => `<button class="btn ${a[2] || ''}" data-act="ans" data-k="${i}">${a[0]}</button>`).join('')}</div>`; askEl.showModal(); }
let snackT, undoFn;
function snack(msg, undo) { clearTimeout(snackT); undoFn = undo; snackEl.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Undo</button>' : ''}`; snackT = setTimeout(() => snackEl.innerHTML = '', undo ? 7000 : 3500); }
// Runs a change that can be undone by restoring the whole plan list.
function undoable(msg, fn) { const old = JSON.stringify(db.projects); fn(); snack(msg, () => { db.projects = JSON.parse(old); if (pid && !proj()) pid = null; save(); render(); }); }

const amount = id => Math.min(1e12, Math.max(0, parseFloat($('#' + id).value) || 0));
const moneyIn = (id, l, v) => `<div><label for="${id}">${l}</label><input id="${id}" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${v || ''}"></div>`;
const sw = (id, opts, v) => `<div class="sw" id="${id}">${opts.map(([k, n]) => `<button type="button" data-act="sw" data-k="${k}" aria-pressed="${String(k) === String(v)}">${n}</button>`).join('')}</div>`;
const swv = id => $(`#${id} [aria-pressed=true]`).dataset.k;

// ---------- task editor ----------
function editTask(id, planId) {
  const p = db.projects.find(x => x.id === (planId || pid)), old = p.tasks.find(t => t.id === id), st = Core.stats(p);
  const near = open_(p, st)[0] || p.tasks[p.tasks.length - 1], t = old || Core.newTask({ phase: near ? near.phase : '', start: Math.max(now(), st.s ?? 0) }), r = old ? Core.schedule({ ...p, tasks: p.tasks.map(x => x === old ? { ...x, fin: null } : x) }).get(id) : { s: t.start, e: t.start };
  const no = old ? Core.followers(p, id) : new Set(), can = st.phases.flatMap(g => g.tasks).filter(x => !no.has(x.id)), phases = st.phases.map(g => g.name).filter(n => n !== 'General');
  const late = old && Core.status(t, r, now()) === 'late' && !t.ms;
  open(old ? (t.ms ? 'Edit milestone' : 'Edit task') : 'New task', `
  ${late ? `<div class="note" style="background:var(--latebg)">This should have finished on ${day(r.e)}.<br><button type="button" class="btn" style="margin-top:8px;background:var(--bg)" data-act="extend">Still working, finish today</button></div>` : ''}
  <div style="margin-top:8px">${sw('f-type', [['task', 'Task'], ['ms', 'Milestone']], t.ms ? 'ms' : 'task')}</div>
  <label for="f-name">Name</label><input id="f-name" maxlength="200" autocomplete="off" value="${esc(t.name)}" placeholder="What has to be done?"><p class="err" id="e-name" role="alert"></p>
  <div class="g2"><div id="b-start"><label for="f-start" id="l-start">Start date</label><input id="f-start" type="date" min="2000-01-01" max="2099-12-31" value="${Core.toISO(old ? r.s : t.start)}"></div>
  <div id="b-end"><label for="f-end">Finish date</label><input id="f-end" type="date" min="2000-01-01" max="2099-12-31"></div>
  <div id="b-days"><label for="f-days">${p.skip ? 'Working days' : 'Days'}</label><input id="f-days" type="number" inputmode="numeric" min="1" max="3650" value="${t.days}"></div></div>
  <p class="err" id="e-date" role="alert"></p><p class="note" id="f-sum" aria-live="polite"></p>
  <div id="b-prog"><label for="f-done">Progress: <b id="f-pct">${t.done}</b>%</label><input id="f-done" type="range" min="0" max="100" step="5" value="${t.done}"></div>
  <div id="b-hit">${sw('f-hit', [[0, 'Not reached'], [100, 'Reached']], t.done >= 100 ? 100 : 0)}</div>
  <div id="b-fin"><label for="f-fin">Really finished on</label><input id="f-fin" type="date" min="2000-01-01" max="2099-12-31" value="${Core.toISO(t.fin ?? (t.done >= 100 ? r.e : now()))}"></div>
  <div class="g2">${moneyIn('f-cost', 'Planned cost', t.cost)}${moneyIn('f-spent', 'Spent', t.spent)}</div>
  <details${t.deps.length || t.who || t.notes ? ' open' : ''}><summary>More options</summary>
  <label for="f-phase">Stage</label><input id="f-phase" maxlength="60" autocomplete="off" value="${esc(t.phase)}" placeholder="Group name, such as Booking">
  ${phases.length ? `<div class="chips" style="padding:8px 0 0;margin:0">${phases.map(n => `<button type="button" class="chip" data-act="phase" data-k="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
  ${can.length ? `<p class="lab">Starts</p>${sw('f-mode', [['date', 'On a date'], ['after', 'After other tasks']], t.deps.length ? 'after' : 'date')}` : ''}
  <div id="b-after"><p class="lab">Waits for</p><div class="pick">${can.map(x => `<label><input type="checkbox" value="${x.id}"${t.deps.includes(x.id) ? ' checked' : ''}><span>${esc(x.name)}</span></label>`).join('')}</div><label for="f-lag">Extra days to wait</label><input id="f-lag" type="number" inputmode="numeric" min="0" max="365" value="${t.lag || ''}" placeholder="0"></div>
  <label for="f-who">People</label><input id="f-who" maxlength="80" autocomplete="off" value="${esc(t.who)}" placeholder="Who will do it? Separate names with commas"><div class="chips" id="p-chips" style="padding:8px 0 0;margin:0;flex-wrap:wrap"></div>
  <label for="f-notes">Notes</label><textarea id="f-notes" maxlength="5000">${esc(t.notes)}</textarea></details>`,
  `${old ? `<button class="btn d" data-act="deltask" aria-label="Delete">${ic('trash')}</button>` : ''}<button class="btn p" data-act="submit">Save</button>`, () => {
    const d = draft(); $('#e-name').textContent = d.name ? '' : 'Give it a name first.'; $('#e-date').textContent = d.start === null ? 'Choose a valid date.' : '';
    if (!d.name || d.start === null) { $(d.name ? '#e-date' : '#e-name').scrollIntoView({ block: 'center' }); return; }
    const locked = d.done > 0 && Core.lockPlan(p);
    const x = old || Core.newTask(), was = x.done >= 100; Object.assign(x, d); if (!old) p.tasks.push(x);
    const hit = x.done >= 100 !== was ? Core.settle(p, x, now()) : [];
    save(p); shut(); render(); snack(hit.length ? reached(hit) : locked ? 'Saved. Your original plan is kept for comparison.' : old ? 'Saved' : `${d.ms ? 'Milestone' : 'Task'} added`);
  });
  function draft() {
    const ms = swv('f-type') === 'ms', after = can.length && swv('f-mode') === 'after', deps = after ? [...sheet.querySelectorAll('.pick input:checked')].map(e => e.value) : [];
    const typed = Core.fromISO($('#f-start').value);
    const done = ms ? +swv('f-hit') : +$('#f-done').value;
    return { name: $('#f-name').value.trim(), phase: $('#f-phase').value.trim(), ms, deps, lag: deps.length ? Math.min(365, Math.max(0, parseInt($('#f-lag').value) || 0)) : 0, start: deps.length && typed === null ? t.start : typed,
      days: Math.min(3650, Math.max(1, parseInt($('#f-days').value) || 1)), done, fin: done >= 100 ? Core.fromISO($('#f-fin').value) ?? now() : null, cost: amount('f-cost'), spent: amount('f-spent'), who: Core.names($('#f-who').value).join(', '), notes: $('#f-notes').value };
  }
  const calc = d => { const tmp = { ...p, tasks: [...p.tasks.filter(x => x.id !== t.id), { ...t, ...d, fin: null }] }; return Core.schedule(tmp).get(t.id); };
  sheet.sync = src => {
    const ms = swv('f-type') === 'ms', after = can.length && swv('f-mode') === 'after';
    $('#b-after').hidden = !after; $('#b-start').hidden = !!after; $('#b-days').hidden = ms; $('#b-end').hidden = ms; $('#b-prog').hidden = ms; $('#b-hit').hidden = !ms;
    $('#l-start').textContent = ms ? 'Date' : 'Start date'; $('#f-pct').textContent = $('#f-done').value; $('#b-fin').hidden = (ms ? +swv('f-hit') : +$('#f-done').value) < 100;
    let d = draft(); if (d.start === null) { $('#f-sum').textContent = 'Choose a date.'; return; }
    let q = calc(d);
    if (src === 'f-end') { const e = Core.fromISO($('#f-end').value); if (e !== null) { $('#f-days').value = e < q.s ? 1 : Math.min(3650, Core.countDays(q.s, e, p.skip)); d = draft(); q = calc(d); } }
    // Leave the finish box alone while it is being edited, unless the date in it is impossible.
    if (src !== 'f-end' || Core.fromISO($('#f-end').value) !== q.e) $('#f-end').value = Core.toISO(q.e);
    $('#f-sum').textContent = after && !d.deps.length ? 'Choose at least one task to wait for.' : ms ? `On ${dt(q.s, { weekday: 'long', year: 'numeric' })}` : `${dt(q.s, { weekday: 'short' })} to ${dt(q.e, { weekday: 'short', year: 'numeric' })}`;
    if (p.end != null && q.e > p.end && d.done < 100) $('#f-sum').innerHTML += `<br><span class="red">This is ${pl(q.e - p.end, 'day')} after your fixed end date, ${day(p.end)}.</span>`;
    const mine = Core.names($('#f-who').value).map(n => n.toLowerCase());
    $('#p-chips').innerHTML = Core.people(p).map(n => { const busy = p.tasks.find(x => x.id !== t.id && !x.ms && x.done < 100 && Core.names(x.who).some(m => m.toLowerCase() === n.toLowerCase()) && st.sch.get(x.id).s <= q.e && Math.max(now(), st.sch.get(x.id).e) >= q.s); return `<button type="button" class="chip" data-act="who" data-k="${esc(n)}" aria-pressed="${mine.includes(n.toLowerCase())}">${esc(n)} <span class="${busy ? 'red' : 'grn'}">${busy ? 'busy' : 'free'}</span></button>`; }).join('');
  };
  sheet.extend = () => { $("#f-end").value = Core.toISO(Core.nextWork(now(), p.skip)); sheet.sync('f-end'); $('#f-sum').scrollIntoView({ block: 'center' }); };
  sheet.del = () => { shut(); undoable(`Deleted "${t.name}"`, () => {
    // Tasks that waited for this one now start on the date they already had.
    for (const x of p.tasks) if (x.deps.includes(id)) { x.start = st.sch.get(x.id).s; x.deps = x.deps.filter(d => d !== id); if (!x.deps.length) x.lag = 0; }
    p.tasks = p.tasks.filter(x => x.id !== id); save(p); render(); }); };
  sheet.sync(); formStart = formState();
}
function editCost(id) {
  const p = proj(), c = p.costs.find(x => x.id === id);
  open(c ? 'Edit cost' : 'New cost', `<label for="c-name">Name</label><input id="c-name" maxlength="200" autocomplete="off" value="${esc(c ? c.name : '')}" placeholder="What is it for?"><p class="err" id="c-err" role="alert"></p><div class="g2">${moneyIn('c-cost', 'Planned cost', c && c.cost)}${moneyIn('c-spent', 'Spent', c && c.spent)}</div>`,
  `${c ? `<button class="btn d" data-act="delcost" aria-label="Delete">${ic('trash')}</button>` : ''}<button class="btn p" data-act="submit">Save</button>`, () => {
    const name = $('#c-name').value.trim(); if (!name) { $('#c-err').textContent = 'Give it a name first.'; return; }
    const d = { name, cost: amount('c-cost'), spent: amount('c-spent') }; if (c) Object.assign(c, d); else p.costs.push({ id: Core.uid(), log: [], ...d });
    save(p); shut(); render(); });
  sheet.sync = null; sheet.del = () => { shut(); undoable(`Deleted "${c.name}"`, () => { p.costs = p.costs.filter(x => x !== c); save(p); render(); }); };
}

// ---------- plan sheets ----------
const SKIPS = [[0, 'Every day'], [1, 'Mon to Sat'], [2, 'Mon to Fri']];
const endPick = (id, end, def) => `<p class="lab">End date</p>${sw(id + '-mode', [['flex', 'Flexible'], ['fixed', 'Fixed']], end == null ? 'flex' : 'fixed')}<div id="${id}-endbox"><label for="${id}-end">Must finish by</label><input id="${id}-end" type="date" min="2000-01-01" max="2099-12-31" value="${Core.toISO(end ?? def)}"></div>`;
// null = flexible, undefined = fixed but not a valid date
const endVal = id => swv(id + '-mode') === 'flex' ? null : Core.fromISO($(`#${id}-end`).value) ?? undefined;
function createSheet(k) {
  const T = Core.TEMPLATES[k], n = T.tasks.length, stages = [...new Set(T.tasks.map(t => t[0]))];
  const end = endPick('n', null, n ? Core.stats(Core.create(k, '', now() + T.ahead, 0)).e : now() + 30), days = `<p class="lab">Work happens</p>${sw('n-skip', SKIPS, T.skip || 0)}`;
  open(T.name, `<label for="n-name">Name</label><input id="n-name" maxlength="120" autocomplete="off" value="${n ? T.name : ''}" placeholder="What is your project called?"><p class="err" id="n-err" role="alert"></p>
  <div class="g2"><div><label for="n-date">${T.ask}</label><input id="n-date" type="date" min="2000-01-01" max="2099-12-31" value="${Core.toISO(now() + T.ahead)}"></div>${moneyIn('n-budget', 'Budget (optional)', 0)}</div>${T.event ? '' : end}<p class="note" id="n-sum" aria-live="polite"></p>
  ${n ? `<p class="lab" id="n-cnt"></p><div class="pick acts" style="max-height:none">${stages.map(g => `<p>${g}</p>${T.tasks.map((t, i) => t[0] === g ? `<label><input type="checkbox" value="${i}" checked><span>${t[1]}${t[3] ? '' : ' <small class="dim">milestone</small>'}</span></label>` : '').join('')}`).join('')}</div>` : ''}
  <details><summary>More options</summary>${T.event ? end : ''}${days}</details>`, `<button class="btn p" data-act="submit">Create project</button>`, () => {
    const name = $('#n-name').value.trim(), date = Core.fromISO($('#n-date').value), end = endVal('n');
    const bad = !name ? 'Give your project a name first.' : date === null || end === undefined ? 'Choose a valid date.' : end !== null && end < date ? 'The end date is before the first date.' : '';
    $('#n-err').textContent = bad; if (bad) { $('#n-err').scrollIntoView({ block: 'center' }); return; }
    const p = Core.create(k, name, date, amount('n-budget'), now(), keep()); p.skip = +swv('n-skip'); p.end = end; db.projects.push(p); shut(); go(p.id, p.tasks.length ? 'over' : 'tasks');
  });
  const keep = () => new Set([...sheet.querySelectorAll('.acts input:checked')].map(e => +e.value));
  sheet.sync = () => {
    $('#n-endbox').hidden = swv('n-mode') !== 'fixed'; const date = Core.fromISO($('#n-date').value), end = endVal('n'), el = $('#n-sum');
    if (n) $('#n-cnt').textContent = `Included steps: ${keep().size} of ${n}. Untick what you do not need.`;
    if (date === null || end === undefined) { el.textContent = 'Choose a valid date.'; return; }
    const p = Core.create(k, '', date, 0, now(), keep()); p.skip = +swv('n-skip'); p.end = end;
    if (!p.tasks.length) { el.textContent = end === null ? 'The finish date will follow from the tasks you add.' : `You have ${pl(Math.max(0, end - date + 1), 'day')} from start to end.`; return; }
    const st = Core.stats(p); el.innerHTML = `Runs from ${day(st.s)} to <b>${day(st.e)}</b>. You can change every date later.${st.over > 0 ? `<br><span class="red">That is ${pl(st.over, 'day')} after your end date, so you will need to shorten some tasks.</span>` : ''}`;
  };
  sheet.sync(); formStart = formState();
}
function planMenu() {
  const p = proj(), st = Core.stats(p);
  open('Project settings', `<label for="s-name">Name</label><input id="s-name" maxlength="120" value="${esc(p.name)}"><p class="err" id="s-err" role="alert"></p>
  ${st.total ? `<label for="s-date">First day (changing it moves the whole project)</label><input id="s-date" type="date" min="2000-01-01" max="2099-12-31" value="${Core.toISO(st.s)}">` : ''}${endPick('s', p.end, st.e ?? now() + 30)}${st.total ? `<p class="note">The tasks now finish on <b>${day(st.e)}</b>.</p>` : ''}${moneyIn('s-budget', 'Budget', p.budget)}<p class="lab">Work happens</p>${sw('s-skip', SKIPS, p.skip)}
  <div style="margin-top:20px;border-top:1px solid var(--line)">${st.total ? `<button class="menu" data-act="relock">${ic('event')}<span>${p.base ? 'Replace the original plan' : 'Save as original plan'}<small>${p.base ? `Saved on ${day(p.base.at)}. Uses the current dates instead.` : 'To compare progress with it later'}</small></span></button>` : ''}<button class="menu" data-act="dup">${ic('copy')}Make a copy</button><button class="menu red" data-act="delplan">${ic('trash')}Delete project</button></div>`, `<button class="btn p" data-act="submit">Save</button>`, () => {
    const name = $('#s-name').value.trim(), d = st.total ? Core.fromISO($('#s-date').value) : 0, end = endVal('s'); if (!name || d === null || end === undefined) { $('#s-err').textContent = name ? 'Choose a valid date.' : 'The project needs a name.'; return; }
    undoable('Saved', () => { p.name = name; p.end = end; p.budget = amount('s-budget'); p.skip = +swv('s-skip'); if (st.total && d !== st.s) { Core.shift(p, d - st.s); } save(p); shut(); render(); });
  }); sheet.sync = () => { $('#s-endbox').hidden = swv('s-mode') !== 'fixed'; }; sheet.sync(); formStart = formState();
}
function settings() {
  open('Settings', `<label for="cur">Currency</label><select id="cur">${CURS.map(c => `<option${c === db.cur ? ' selected' : ''}>${c}</option>`).join('')}</select>
  <div style="margin-top:20px"><p class="lab">Your data</p><p class="sm" style="margin-bottom:6px">Projects are stored only on this phone. Uninstalling the app erases them, so save a backup now and then.</p>${exportRow('backup', 'Back up all projects', 'One file with everything')}<button class="menu" data-act="import">${ic('open')}<span>Open a shared project or backup<small>A .json file from this app</small></span></button></div>`);
  sheet.sync = null;
}

// ---------- share and export ----------
const exportRow = (k, n, s) => `<div class="exp"><div><b>${n}</b><br><span class="dim sm">${s}</span></div><button class="ib" data-act="out" data-k="${k}" data-how="saveAs" aria-label="Save ${n}">${ic('save')}</button><button class="ib" data-act="out" data-k="${k}" data-how="share" aria-label="Share ${n}">${ic('share')}</button></div>`;
function shareSheet() {
  open('Share and export', proj().tasks.length ? `<div class="exp"><div><b>Progress report</b><br><span class="dim sm">Progress, tasks and costs on any date</span></div><button class="btn" data-act="brief">Open</button></div>${exportRow('image', 'Timeline picture', 'Gantt chart as PNG, good for WhatsApp')}<div class="exp"><div><b>Full PDF report</b><br><span class="dim sm">Summary, chart, all tasks and costs</span></div><button class="btn" data-act="print">Print or PDF</button></div>${exportRow('csv', 'Task list for Excel', 'CSV, also opens in Google Sheets')}${exportRow('plan', 'Editable project', 'Can be opened in My Planner on another phone')}` : `<p class="dim" style="padding:12px 0">Add a task first, then you can share this plan.</p>`);
  sheet.sync = null;
}
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const caption = st => `${dt(st.s)} to ${dt(st.e, { year: 'numeric' })}`;
async function out(k, how) {
  const p = proj(), stamp = Core.toISO(now()), base = (k === 'backup' ? 'My Planner backup' : p.name.replace(/[^\p{L}\p{N}\p{M} _-]/gu, '').trim().slice(0, 60) || 'Plan') + ' ' + stamp;
  let name, mime, data;
  if (k === 'image') {
    const st = Core.stats(p), g = Gantt.picture(p, st, now(), { title: caption(st) }), scale = Math.min(2, 8000 / g.H, Math.sqrt(16e6 / (g.W * g.H)));
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(g.svg); await img.decode();
    const c = document.createElement('canvas'); c.width = g.W * scale; c.height = g.H * scale; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); [name, mime, data] = [base + '.png', 'image/png', new Uint8Array(await blob.arrayBuffer())];
  } else {
    const text = k === 'csv' ? Core.csv(p) : k === 'plan' ? Core.toFile([p], 'plan') : Core.toFile(db.projects, 'backup');
    [name, mime, data] = [base + (k === 'csv' ? '.csv' : '.json'), k === 'csv' ? 'text/csv' : 'application/json', new TextEncoder().encode(text)];
  }
  if (native) native[how](name, mime, b64(data));
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: mime })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
}
// The progress report for any day: the same facts feed the screen, the text message and the PDF.
function brief(src, on = now()) {
  const { plan: p, kind, known } = Core.asOf(src, on, now()), t0 = on, st = Core.stats(p, t0, kind !== 'today'), N = st.n, name = t => `${t.name} (${day(st.sch.get(t.id).e)}${t.who ? `, ${t.who}` : ''})`, sorted = f => p.tasks.filter(f).sort((a, b) => st.sch.get(a.id).e - st.sch.get(b.id).e), is = s => t => Core.status(t, st.sch.get(t.id), t0) === s;
  const o = Core.outlook(p, t0, st), live = kind !== 'forecast', ms = p.tasks.filter(t => t.ms);
  if (live) { st.e = o.finish; st.slip = st.base ? o.finish - st.base.e : 0; st.over = p.end == null ? null : o.finish - p.end; } // overdue work moves the finish
  const early = kind === 'past' && st.total && st.s > t0, head = st.all ? (kind === 'forecast' ? 'Should be all done' : 'All done') : early ? 'Not started yet' : kind === 'forecast' ? `Should be ${st.pct}% done` : live ? timeSays(p, st, o)[0] : 'On track';
  const facts = [['Progress', `${st.pct}% done, ${st.base ? 'original plan' : 'dates say'} ${st.due}%`], ['Tasks', `${N.done} of ${st.total} done, ${N.active} in progress, ${st.overdue} overdue`],
    ['Finish', `${day(st.e)}${st.slip ? `, ${pl(Math.abs(st.slip), 'day')} ${st.slip > 0 ? 'later' : 'earlier'} than planned` : st.base ? ', as planned' : ''}`]];
  if (ms.length) facts.push(['Milestones', `${ms.filter(t => t.done >= 100).length} of ${ms.length} reached`]);
  if (p.end != null) facts.push(['End date', `${day(p.end)}, ${st.over > 0 ? `missed by ${pl(st.over, 'day')}` : st.over < 0 ? `${pl(-st.over, 'day')} to spare` : 'just in time'}`]);
  const w = Core.workload(p, t0).people, free = w.filter(x => x.next && x.next.s <= Core.nextWork(t0, p.skip)), clash = w.filter(x => x.clash.length);
  if (w.length) facts.push(['People', [free.length ? `free ${kind === 'today' ? 'now' : 'then'}: ${free.map(x => x.name).join(', ')}` : 'everyone is busy', clash.length ? `double-booked: ${clash.map(x => x.name).join(', ')}` : ''].filter(Boolean).join('; ')]);
  // Money: what the tasks should have cost by this day against what was really spent.
  const costs = !(p.budget || st.planned || st.spent) ? [] : [['Budget', p.budget ? cash(p.budget) : 'Not set'], ['Planned cost of tasks by then', cash(Math.round(st.costDue))], [kind === 'forecast' ? 'Expected spending by then' : 'Spent by then', known ? cash(Math.round(st.spent)) : 'Not recorded'],
    ...(known && p.budget ? [[st.spent > p.budget ? 'Over budget by' : 'Budget not spent yet', cash(Math.abs(Math.round(p.budget - st.spent)))]] : []), ['Total planned cost', cash(st.planned)], ...(kind === 'today' ? [['Likely total', cash(st.likely)], ['Result', moneySays(p, st, o)[0]]] : [])].map(([k, v]) => [kind === 'today' ? k.replace('by then', 'so far') : k, v]);
  const spentIn = known ? [...st.phases.map(g => [g.name, g.cost, g.spent]), ['Other costs', ...['cost', 'spent'].map(k => p.costs.reduce((s, c) => s + c[k], 0))]].filter(x => x[1] || x[2]) : [];
  const all = st.phases.map(g => [g.name, g.pct, g.tasks.map(t => { const r = st.sch.get(t.id); return { t, r, s: Core.status(t, r, t0) }; })]);
  const note = kind === 'forecast' ? 'A forecast. It assumes that every task keeps to its current dates and planned cost.' : !known ? `The app started recording daily progress and spending on ${day(src.since)}. Before that it only knows which tasks were finished and when.` : '';
  const lists = [['Late', sorted(is('late'))], ['In progress', sorted(is('active'))], ['Coming up', sorted(t => is('next')(t) && !t.ms).slice(0, 4)], ['Next milestones', sorted(t => t.ms && t.done < 100).slice(0, 3)], ['Recently finished', p.tasks.filter(t => t.fin != null && t.fin >= t0 - 7 && t.done >= 100).sort((a, b) => b.fin - a.fin)]].filter(x => x[1].length).map(([n, ts]) => [n, ts.slice(0, 6).map(name), ts.length - 6]);
  return { st, head, facts, lists, costs, spentIn, all, note, kind, on, by: kind === 'today' ? 'by now' : 'by then' };
}
const full = d => dt(d, { year: 'numeric' }), WHAT = { past: 'Status on', today: 'Status today,', forecast: 'Forecast for' };
const briefText = (p, on) => { const b = brief(p, on); return [`${p.name}: ${WHAT[b.kind].toLowerCase()} ${full(b.on)}`, b.head, '', ...b.facts.map(([k, v]) => `${k}: ${v}`), ...(b.costs.length ? ['', 'Money:', ...b.costs.map(([k, v]) => `- ${k}: ${v}`)] : []), ...b.lists.flatMap(([n, l, more]) => ['', `${n}:`, ...l.map(x => `- ${x}`), ...(more > 0 ? [`- and ${more} more`] : [])]), ...(b.note ? ['', b.note] : [])].join('\n'); };
const kv = rows => `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
const briefHtml = b => `${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}<div class="pv"><span>Planned ${b.by}</span><b>${b.st.due}%</b><div><i style="width:${b.st.due}%;background:#8a919d"></i></div><span>${b.kind === 'forecast' ? 'Expected' : 'Done'}</span><b>${b.st.pct}%</b><div><i style="width:${b.st.pct}%;background:#257de0"></i></div></div>${kv(b.facts.slice(1))}
  ${b.costs.length ? `<h3>Money</h3>${kv(b.costs)}${b.spentIn.length ? `<table class="bt"><tr><th>Where</th><th>Planned total</th><th>${b.kind === 'forecast' ? 'Expected spent' : 'Spent'}</th></tr>${b.spentIn.map(([n, c, s]) => `<tr><td>${esc(n)}</td><td>${cash(c)}</td><td>${cash(Math.round(s))}</td></tr>`).join('')}</table>` : ''}` : ''}
  ${b.lists.map(([n, l, more]) => `<h3>${n}</h3><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}${more > 0 ? `<li>and ${more} more</li>` : ''}</ul>`).join('')}
  <h3>All tasks</h3><table class="bt"><tr><th>Task</th><th>Status</th><th>Done</th></tr>${b.all.map(([n, pct, ts]) => `<tr class="g"><td colspan="2">${esc(n)}</td><td>${pct}%</td></tr>${ts.map(({ t, r, s }) => `<tr><td>${esc(t.name)}<br><small>${span(r)}</small></td><td${s === 'late' ? ' class="red"' : s === 'done' ? ' class="grn"' : ''}>${WORD[s]}</td><td>${t.ms ? '' : `${t.done}%`}</td></tr>`).join('')}`).join('')}</table>`;
let repDay = null;
function briefSheet() {
  const p = proj(), st = Core.stats(p), t = now(), eom = Date.UTC(...(d => [d.getUTCFullYear(), d.getUTCMonth() + 1, 0])(new Date(t * 864e5))) / 864e5; repDay = t;
  const quick = [['Today', t], ['A week ago', t - 7], ['In a week', t + 7], ['Month end', eom], ...(st.total && st.e > t ? [['Finish', st.e]] : [])];
  open('Progress report', `<label for="r-date" style="margin-top:6px">Show the status on</label><input id="r-date" type="date" min="2000-01-01" max="2099-12-31" value="${Core.toISO(t)}"><div class="chips" style="padding:8px 0 0;margin:0">${quick.map(([n, d]) => `<button class="chip" data-act="repday" data-k="${d}">${n}</button>`).join('')}</div><div class="brief" id="r-out" aria-live="polite"></div>`,
    `<button class="btn" data-act="briefpdf">PDF</button><button class="btn p" data-act="brieftext">${ic('share')}Send as text</button>`);
  sheet.sync = () => {
    const d = Core.fromISO($('#r-date').value); repDay = d;
    for (const b of sheet.querySelectorAll('[data-act=repday]')) b.setAttribute('aria-pressed', +b.dataset.k === d);
    if (d === null) { $('#r-out').innerHTML = '<p class="err">Choose a valid date.</p>'; return; }
    const b = brief(p, d); $('#r-out').innerHTML = `<p class="dim sm" style="margin-top:18px">${WHAT[b.kind]} ${full(d)}</p><h2 class="bh${!b.st.all && b.kind !== 'forecast' && (b.st.n.late || b.st.over > 0) ? ' red' : ''}">${esc(b.head)}</h2>${briefHtml(b)}`;
  };
  sheet.sync();
}
const PAGE = '@page{margin:14mm 12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:11pt/1.4 Roboto,Arial,sans-serif;color:#15181d;margin:0}h1{font-size:22pt;margin:0}p{margin:2pt 0;color:#5b626d}';
const briefPage = (p, on) => { const b = brief(p, on); return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(p.name)}</title><style>${PAGE}h2{font-size:15pt;margin:14pt 0 8pt}h3{font-size:12pt;margin:14pt 0 3pt;break-after:avoid}ul{margin:0;padding-left:16pt}.kv{display:grid;grid-template-columns:170pt 1fr;gap:4pt 10pt;margin:8pt 0 0}dt{color:#5b626d}dd{margin:0;font-weight:600}.pv{display:grid;grid-template-columns:90pt 40pt 1fr;gap:6pt 10pt;align-items:center;margin-top:10pt}.pv div{background:#f3f4f6;height:10pt;border-radius:5pt;overflow:hidden}.pv i{display:block;height:100%}.bt{width:100%;border-collapse:collapse;font-size:9.5pt;margin-top:6pt}.bt th,.bt td{text-align:left;padding:3.5pt 4pt;border-bottom:1px solid #e3e5e9;vertical-align:top}.bt th+th,.bt td+td{text-align:right}.bt tr{break-inside:avoid}.bt .g td{font-weight:700;background:#f3f4f6}.bt small{color:#5b626d}.red{color:#cf2f30}.grn{color:#0a8a1d}</style></head><body><h1>${esc(p.name)}</h1><p>${WHAT[b.kind]} ${full(b.on)}</p><h2>${esc(b.head)}</h2>${briefHtml(b)}</body></html>`; };
async function sendText() { if (repDay === null) return; const t = briefText(proj(), repDay); if (native) return native.shareText(t); try { await navigator.clipboard.writeText(t); snack('Copied'); } catch (e) { snack('Could not copy.'); } }
function report(p) {
  const st = Core.stats(p), rows = Gantt.rowsOf(st), W = 1050, parts = [];
  let cur = [], h = 0; for (const r of rows) { if (h + r.h > 1050 && cur.length) { parts.push(cur); cur = []; h = 0; } cur.push(r); h += r.h; } parts.push(cur);
  const f = (a, b) => `<td><small>${a}</small><b>${b}</b></td>`, money = st.planned || st.spent || p.budget;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(p.name)}</title><style>${PAGE}h2{font-size:14pt;margin:20pt 0 6pt;break-after:avoid}table{width:100%;border-collapse:collapse}.f td{border:1px solid #e3e5e9;padding:7pt}.f small{display:block;color:#5b626d}.f b{font-size:14pt}.t{font-size:9.5pt}.t th{text-align:left;border-bottom:1.5px solid #15181d;padding:4pt}.t td{border-bottom:1px solid #e3e5e9;padding:4pt;vertical-align:top}.t tr{break-inside:avoid}.t .g td{font-weight:700;background:#f3f4f6}.n{text-align:right!important;white-space:nowrap}figure{margin:0 0 8pt;break-inside:avoid}figure svg{width:100%;height:auto;display:block}.k{font-size:9pt;color:#5b626d}.k span{display:inline-block;margin-right:12pt}.k svg{vertical-align:middle;margin-right:4pt}</style></head><body>
  <h1>${esc(p.name)}</h1><p>${caption(st)}. Report made on ${dt(now(), { year: 'numeric' })}.</p><table class="f" style="margin-top:10pt"><tr>${f('Done', st.pct + '%')}${f('Tasks done', `${st.n.done} of ${st.total}`)}${f('Late', st.n.late)}${f('Finish', dt(st.e, { year: 'numeric' }))}</tr>${money ? `<tr>${f('Budget', p.budget ? cash(p.budget) : 'Not set')}${f('Planned cost', cash(st.planned))}${f('Spent', cash(st.spent))}${f('Likely total', cash(st.likely))}</tr>` : ''}</table>
  <h2>Gantt chart</h2>${parts.map(x => `<figure>${Gantt.picture(p, st, now(), { title: false, part: x, width: W }).svg}</figure>`).join('')}<div class="k">${Gantt.key(Gantt.PRINT, !!st.base, p.end != null)}</div>
  <h2>Tasks</h2><table class="t"><thead><tr><th>Task</th><th>Start</th><th>Finish</th><th>Person</th><th class="n">Done</th>${money ? '<th class="n">Planned</th><th class="n">Spent</th>' : ''}</tr></thead>${st.phases.map(g => `<tr class="g"><td colspan="${money ? 7 : 5}">${esc(g.name)}</td></tr>${g.tasks.map(t => { const r = st.sch.get(t.id); return `<tr><td>${esc(t.name)}${t.ms ? ' (milestone)' : ''}${t.notes ? `<br><span style="color:#5b626d">${esc(t.notes).replace(/&#10;/g, '<br>').replace(/\n/g, '<br>')}</span>` : ''}</td><td>${day(r.s)}</td><td>${day(r.e)}</td><td>${esc(t.who)}</td><td class="n">${t.done}%</td>${money ? `<td class="n">${cash(t.cost)}</td><td class="n">${cash(t.spent)}</td>` : ''}</tr>`; }).join('')}`).join('')}</table>
  ${p.costs.length ? `<h2>Other costs</h2><table class="t"><thead><tr><th>Item</th><th class="n">Planned</th><th class="n">Spent</th></tr></thead>${p.costs.map(c => `<tr><td>${esc(c.name)}</td><td class="n">${cash(c.cost)}</td><td class="n">${cash(c.spent)}</td></tr>`).join('')}</table>` : ''}</body></html>`;
}
function print(html = report(proj())) {
  const p = proj(); if (native) return native.print(p.name, html);
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.srcdoc = html; f.onload = () => { f.contentWindow.print(); setTimeout(() => f.remove(), 6e4); }; document.body.append(f);
}

// ---------- opening files ----------
function importText(text) {
  let r; try { r = Core.parseFile(text); if (!r.projects.length) throw Error('empty'); } catch (e) { return ask('This file cannot be opened', 'Choose a .json file that was saved or shared from My Planner.', [['OK']]); }
  const clash = r.projects.filter(p => db.projects.some(x => x.id === p.id));
  const add = keep => undoable((r.projects.forEach(p => Core.track(p)), r.projects.length === 1) ? `Opened "${r.projects[0].name}"` : `Opened ${r.projects.length} projects`, () => {
    for (const p of r.projects) { const i = db.projects.findIndex(x => x.id === p.id); if (i < 0) db.projects.push(p); else if (keep) { p.id = Core.uid(); p.name += ' (copy)'; db.projects.push(p); } else db.projects[i] = p; }
    shut(); if (r.projects.length === 1) go(r.projects[0].id); else go(null); });
  if (clash.length) ask(clash.length === 1 ? 'You already have this project' : `You already have ${clash.length} of these projects`, 'Replacing overwrites your version with the one in the file.', [['Keep both', () => add(true), 'p'], ['Replace mine', () => add(false), 'd'], ['Cancel']]); else add(false);
}
file.onchange = async () => { const f = file.files[0]; if (f) { try { importText(await f.text()); } catch (e) { snack('Could not read that file.'); } } file.value = ''; };

const reached = hit => `Milestone reached: ${hit.map(t => t.name).join(', ')}`;

// ---------- events ----------
const ACT = {
  home: () => tab === 'people' ? ACT.tab({ k: 'over' }) : go(null), see: d => { filter = d.k; query = ''; ACT.tab({ k: 'tasks' }); }, open: d => go(d.id), new: () => { open('New project', tplList()); sheet.sync = null; }, create: d => createSheet(d.k), settings, share: shareSheet, planmenu: planMenu,
  tab: d => { if (tab !== d.k) { tab = d.k; db.ui.tab = tab; save(); render(); main.scrollTop = 0; } }, filter: d => { filter = d.k; render(); },
  lock: () => { const p = proj(); undoable('Original plan saved', () => { p.base = Core.snapshot(p); save(p); render(); }); }, relock: () => { shut(); ACT.lock(); },
  brief: briefSheet, brieftext: sendText, briefpdf: () => { if (repDay !== null) print(briefPage(proj(), repDay)); }, repday: d => { $('#r-date').value = Core.toISO(+d.k); sheet.sync(); }, addperson: () => editPerson(), person: d => editPerson(d.k), delperson: () => sheet.del(),
  give: d => { const p = proj(), t = p.tasks.find(x => x.id === d.id); undoable(`${d.k} will do ${t.name}`, () => { Core.assign(t, d.k); save(p); render(); }); },
  who: d => { const t = { who: $('#f-who').value }, on = Core.names(t.who).some(n => n.toLowerCase() === d.k.toLowerCase()); Core[on ? 'unassign' : 'assign'](t, d.k); $('#f-who').value = t.who; sheet.sync(); },
  add: () => editTask(), edit: d => editTask(d.id, d.p), addcost: () => editCost(), editcost: d => editCost(d.id),
  tick: d => { const p = db.projects.find(x => x.id === d.p), t = p.tasks.find(x => x.id === d.id); let hit = []; undoable(t.done >= 100 ? 'Marked as not done' : `Done: ${t.name}`, () => { if (t.done >= 100) { t.done = 0; t.fin = null; } else { Core.lockPlan(p); t.done = 100; t.fin = now(); } hit = Core.settle(p, t, now()); save(p); render(); }); if (hit.length) snack(reached(hit), undoFn); },
  sw: (d, b) => { for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); sheet.sync?.(); }, phase: d => { $('#f-phase').value = d.k; }, extend: () => sheet.extend(),
  close: tryShut, submit: () => onSubmit?.(), deltask: () => sheet.del(), delcost: () => sheet.del(), ans: d => { askEl.close(); askActs[d.k][1]?.(); }, undo: () => { snackEl.innerHTML = ''; undoFn?.(); },
  dup: () => { const c = JSON.parse(JSON.stringify(proj())); c.id = Core.uid(); c.name += ' (copy)'; c.updated = Date.now(); db.projects.push(c); shut(); go(c.id); snack('Copy created'); },
  delplan: () => { const p = proj(); ask(`Delete "${esc(p.name)}"?`, 'All its tasks and costs will be removed.', [['Delete', () => { shut(); undoable('Project deleted', () => { db.projects = db.projects.filter(x => x !== p); go(null); }); }, 'd'], ['Cancel']]); },
  out: d => out(d.k, d.how).catch(e => { console.error(e); snack('Could not create the file.'); }), print: () => print(), import: () => file.click(),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act]?.(b.dataset, b); else if (e.target === sheet) tryShut(); });
document.addEventListener('input', e => { if (e.target.id === 'q') { query = e.target.value; const p = proj(); $('#list').innerHTML = taskList(p, Core.stats(p)); } else if (e.target.id === 'cur') { db.cur = e.target.value; save(); render(); } else if (sheet.contains(e.target)) sheet.sync?.(e.target.id); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('#sheet input:not([type=checkbox])')) { e.preventDefault(); e.target.blur(); } });
sheet.addEventListener('cancel', e => { e.preventDefault(); tryShut(); });
let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; render(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && drawn !== now()) render(); });

// Called by the Android app. onBack returns true when it handled the back button.
window.planner = { importText, onBack() { if (askEl.open) askEl.close(); else if (sheet.open) tryShut(); else if (pid) ACT.home(); else return false; return true; } };
// Start the daily history of plans that were made before the app kept one.
if (db.projects.map(p => Core.track(p)).some(Boolean)) save();
render(); native?.ready();
}
