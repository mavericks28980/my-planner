{
const $ = s => document.querySelector(s), esc = Gantt.esc, now = () => Core.today();
const top_ = $('#top'), main = $('#main'), nav = $('#nav'), fab = $('#fab'), snackEl = $('#snack'), sheet = $('#sheet'), askEl = $('#ask'), file = $('#file');
const native = window.Android;

// ---------- icons ----------
const P = { back: 'M15 5l-7 7 7 7', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 104 0 2 2 0 10-4 0M6 17a2 2 0 104 0 2 2 0 10-4 0', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5',
  share: 'M12 15V4M8 7.5L12 3.5l4 4M5 12v7h14v-7', more: 'M12 5.5v.01M12 12v.01M12 18.5v.01', home: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', gantt: 'M4 6h8M8 12h9M12 18h8',
  cost: 'M4 7h16v12H4zM4 7l11-3v3M16 13h.01', dash: 'M12 4a8 8 0 108 8h-8zM16 4.5a8 8 0 013.5 3.5H16z', save: 'M12 4v11M8 11.5l4 4 4-4M5 20h14', blank: 'M7 3h7l4 4v14H7zM14 3v4h4', trip: 'M4 8h16v11H4zM9 8V5h6v3M9 8v11M15 8v11', party: 'M5 20h14v-7H5zM5 16c2 1.5 3 1.5 4.7 0 1.5 1.5 3 1.5 4.6 0 1.7 1.5 3 1.5 4.7 0M12 13V9M12 6.5V6', house: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6', project: 'M4 5h16v14H4zM8 10l2 2 4-4M8 16h8',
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
  if (p) p.updated = Date.now();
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
let pid = db.ui.pid || null, tab = db.ui.tab || 'over', filter = 'all', query = '', zoom = db.ui.zoom || 'fit', drawn = now();
const proj = () => db.projects.find(p => p.id === pid);
if (pid && !proj()) pid = null;
const TABS = [['over', 'Overview', 'dash'], ['tasks', 'Tasks', 'list'], ['gantt', 'Gantt', 'gantt'], ['costs', 'Costs', 'cost']];
function go(p, t = 'over') { pid = p; tab = t; filter = 'all'; query = ''; db.ui = { pid, tab, zoom }; save(); render(); main.scrollTop = 0; }

function render() {
  const p = proj(), y = main.scrollTop; drawn = now();
  document.body.classList.toggle('proj', !!p); top_.classList.toggle('in', !!p); fab.classList.toggle('low', !p);
  if (!p) {
    top_.innerHTML = `<h1>My Planner</h1><button class="ib" data-act="settings" aria-label="Settings">${ic('gear')}</button>`;
    nav.innerHTML = ''; fab.innerHTML = db.projects.length ? ic('plus') + 'New plan' : ''; fab.dataset.act = 'new';
    main.innerHTML = home();
  } else {
    const st = Core.stats(p);
    top_.innerHTML = `<button class="ib" data-act="home" aria-label="Back to all plans">${ic('back')}</button><h1>${esc(p.name)}</h1><button class="ib" data-act="share" aria-label="Share and export">${ic('share')}</button><button class="ib" data-act="planmenu" aria-label="Plan settings">${ic('more')}</button>`;
    nav.innerHTML = TABS.map(([k, n, i]) => `<button data-act="tab" data-k="${k}"${tab === k ? ' aria-current="page"' : ''}><span>${ic(i)}</span>${n}</button>`).join('');
    const cost = tab === 'costs'; fab.innerHTML = tab === 'tasks' || cost ? ic('plus') + (cost ? 'Add cost' : 'Add task') : ''; fab.dataset.act = cost ? 'addcost' : 'add';
    main.innerHTML = { over: overview, tasks: tasks, gantt: gantt, costs: costs }[tab](p, st);
    if (tab === 'gantt') { const g = $('.gscroll'); if (g) { g.scrollLeft = gx ?? todayX(p, st); g.scrollTop = gy; } }
  }
  main.scrollTop = y;
}

// ---------- all plans ----------
const tplList = () => Object.entries(Core.TEMPLATES).sort(([a], [b]) => (a === 'blank') - (b === 'blank')).map(([k, t]) => `<button class="tpl" data-act="create" data-k="${k}">${ic(k)}<span><b>${t.name}</b><span class="dim sm">${t.hint}</span></span></button>`).join('');
function home() {
  if (!db.projects.length) return `<div class="pad"><h2 style="font-size:26px;line-height:1.15">What are you planning?</h2><p class="dim">Pick a starting point. You can change everything later.</p><div style="margin-top:14px">${tplList()}</div><button class="tpl" data-act="import">${ic('open')}<span><b>Open a shared plan or backup</b><span class="dim sm">A .json file from this app</span></span></button></div>`;
  const list = [...db.projects].sort((a, b) => b.updated - a.updated).map(p => ({ p, st: Core.stats(p) }));
  const due = list.flatMap(({ p, st }) => p.tasks.map(t => ({ p, t, r: st.sch.get(t.id) })).filter(x => { const s = Core.status(x.t, x.r, now()); return s === 'late' || s === 'active' || (s === 'next' && x.r.s === now()); })).sort((a, b) => a.r.e - b.r.e);
  return `<div class="pad">${due.length ? `<h2>To do now</h2>${due.slice(0, 4).map(x => taskRow(x.t, x.r, x.p)).join('')}${due.length > 4 ? `<p class="dim sm" style="padding:10px 0">and ${due.length - 4} more in your plans</p>` : ''}` : ''}
  <div class="${due.length ? 'sec' : ''}"><h2 style="font-size:17px;margin-bottom:10px">Plans</h2>${list.map(({ p, st }) => {
    const next = p.tasks.filter(t => t.ms && t.done < 100 && st.sch.get(t.id).s >= now()).sort((a, b) => st.sch.get(a.id).s - st.sch.get(b.id).s)[0];
    return `<button class="plan" data-act="open" data-id="${p.id}"><b>${esc(p.name)}</b><span class="dim sm">${st.total ? span(st) : 'No tasks yet'}</span><div class="track"><i style="width:${st.pct}%"></i></div><span class="ft"><span>${st.pct}% done${st.n.late ? ` <span class="red">${st.n.late} late</span>` : ''}</span>${next ? `<span class="dim" style="text-align:end">${esc(next.name)}, ${day(st.sch.get(next.id).s)}</span>` : ''}</span></button>`; }).join('')}</div></div>`;
}
function taskRow(t, r, inPlan) {
  const s = Core.status(t, r, now()), cost = t.cost || t.spent;
  return `<div class="task${s === 'done' ? ' isdone' : ''}"><button class="tick${t.ms ? ' ms' : ''}" role="checkbox" aria-checked="${s === 'done'}" aria-label="Mark ${esc(t.name)} as done" data-act="tick" data-p="${inPlan ? inPlan.id : pid}" data-id="${t.id}"><i>${ic('check')}</i></button>
  <button class="row" data-act="edit" data-p="${inPlan ? inPlan.id : pid}" data-id="${t.id}"><b>${esc(t.name)}</b><span class="dim sm">${span(r)}${t.ms ? ', milestone' : `, ${pl(t.days, 'day')}`}${t.who ? `, ${esc(t.who)}` : ''}${inPlan ? `, ${esc(inPlan.name)}` : ''}</span><span class="rt">${s === 'late' ? `<span class="red">${pl(now() - r.e, 'day')} late</span>` : s === 'active' ? `${t.done}%` : ''}${cost && !inPlan ? `<br><span class="dim">${short(t.spent || t.cost)}</span>` : ''}</span></button></div>`;
}
const nothing = (h, s, b) => `<div class="empty"><h2>${h}</h2><p>${s}</p>${b || ''}</div>`;

// ---------- overview ----------
function overview(p, st) {
  if (!st.total) return `<div class="pad">${nothing('This plan is empty', 'Add your first task and the dashboard fills itself in.', `<button class="btn p" data-act="add">${ic('plus')}Add task</button>`)}</div>`;
  const N = st.n, c = 2 * Math.PI * 52, left = st.e - now(), behind = st.due - st.pct;
  const head = st.all ? 'All done' : N.late ? `${pl(N.late, 'task')} late` : st.s > now() ? `Starts ${rel(st.s).toLowerCase()}` : behind > 10 ? 'A little behind' : 'On track';
  const row = t => taskRow(t, st.sch.get(t.id));
  const by = f => p.tasks.filter(t => f(Core.status(t, st.sch.get(t.id), now()), st.sch.get(t.id), t)).sort((a, b) => st.sch.get(a.id).e - st.sch.get(b.id).e);
  const late = by(s => s === 'late'), soon = by((s, r) => s === 'active' || (s === 'next' && r.s <= now() + 7)), miles = by((s, r, t) => t.ms);
  const max = Math.max(p.budget, st.planned, st.spent, st.likely, 1);
  return `<div class="pad"><div class="hero"><svg class="ring" viewBox="0 0 124 124" role="img" aria-label="${st.pct}% done"><circle cx="62" cy="62" r="52" fill="none" stroke="var(--soft)" stroke-width="14"/><circle cx="62" cy="62" r="52" fill="none" stroke="var(--bar)" stroke-width="14" stroke-linecap="${st.pct ? 'round' : 'butt'}" stroke-dasharray="${c * st.pct / 100} ${c}" transform="rotate(-90 62 62)"/><text x="62" y="71" text-anchor="middle">${st.pct}%</text></svg>
  <div><h2${N.late ? ' class="red"' : ''}>${head}</h2><p class="dim sm">${st.all ? `Finished all ${st.total} tasks.` : `By today ${st.due}% of the work should be done.`}</p></div></div>
  <div class="facts"><div><b>${st.all ? 'None' : left >= 0 ? left : `${-left} over`}</b><span>days left</span></div><div><b>${dt(st.e)}</b><span>finish, ${yr(st.e)}</span></div><div><b>${N.done}/${st.total}</b><span>tasks done</span></div></div>
  ${late.length ? `<section class="sec"><h2>Late</h2>${late.map(row).join('')}</section>` : ''}
  ${soon.length ? `<section class="sec"><h2>Now and next 7 days</h2>${soon.slice(0, 8).map(row).join('')}</section>` : ''}
  ${miles.length ? `<section class="sec"><h2>Milestones</h2>${miles.map(row).join('')}</section>` : ''}
  <section class="sec"><h2>Task status</h2><div class="seg">${['done', 'active', 'late', 'next'].filter(k => N[k]).map(k => `<i class="c-${k}" style="flex:${N[k]}"></i>`).join('')}</div><div class="keys">${['done', 'active', 'late', 'next'].map(k => `<span><i class="c-${k}"></i>${WORD[k]} ${N[k]}</span>`).join('')}</div></section>
  <section class="sec"><h2>Progress by phase</h2>${st.phases.map(g => `<div class="ph"><span>${esc(g.name)}</span><span>${g.pct}%</span><div class="track"><i style="width:${g.pct}%"></i></div></div>`).join('')}</section>
  <section class="sec"><h2>Money</h2>${st.planned || st.spent || p.budget ? [['Budget', p.budget, 'var(--arrow)'], ['Planned cost', st.planned, 'var(--bar)'], ['Spent so far', st.spent, 'var(--orange)']].filter(x => x[1] || x[0] !== 'Budget').map(([n, v, col]) => `<div class="ph"><span>${n}</span><span>${cash(v)}</span><div class="track"><i style="width:${v / max * 100}%;background:${col}"></i></div></div>`).join('') + budgetLine(p, st) : `<p class="dim">Add a cost to any task, or use the Costs tab, to follow your spending here.</p>`}</section></div>`;
}
const budgetLine = (p, st) => !p.budget ? '' : st.likely > p.budget ? `<p class="red sm">Likely to go over budget by ${cash(st.likely - p.budget)}</p>` : `<p class="grn sm">${cash(p.budget - st.likely)} of the budget is still free</p>`;

// ---------- tasks ----------
function tasks(p, st) {
  if (!st.total) return `<div class="pad">${nothing('No tasks yet', 'Tap Add task to begin.')}</div>`;
  const F = [['all', 'All'], ['active', 'In progress'], ['late', 'Late'], ['next', 'Not started'], ['done', 'Done'], ['ms', 'Milestones']];
  return `<div class="pad">${st.total > 7 ? `<input type="search" id="q" placeholder="Search tasks" aria-label="Search tasks" value="${esc(query)}">` : ''}<div class="chips">${F.map(([k, n]) => `<button class="chip" data-act="filter" data-k="${k}" aria-pressed="${filter === k}">${n}</button>`).join('')}</div><div id="list">${taskList(p, st)}</div></div>`;
}
function taskList(p, st) {
  const q = query.trim().toLowerCase();
  const out = st.phases.map(g => { const ts = g.tasks.filter(t => (filter === 'all' || (filter === 'ms' ? t.ms : Core.status(t, st.sch.get(t.id), now()) === filter)) && (!q || `${t.name} ${t.who} ${g.name}`.toLowerCase().includes(q)));
    return ts.length ? `<h2 class="phase">${esc(g.name)}<span>${g.pct}% done</span></h2>${ts.map(t => taskRow(t, st.sch.get(t.id))).join('')}` : ''; }).join('');
  return out || nothing('Nothing here', 'No tasks match this filter.');
}

// ---------- gantt ----------
let gx = null, gy = 0;
const PX = { day: 34, week: 14, month: 4.2 };
const sideW = () => innerWidth > 700 ? 220 : 124;
const pxFor = R => zoom === 'fit' ? Math.max(.3, Math.min(34, (main.clientWidth - sideW() - 1) / (R.b - R.a + 1))) : PX[zoom];
const todayX = (p, st) => { if (!st.total || zoom === 'fit') return 0; const R = Gantt.range(st, now()); return Math.max(0, (Math.min(now(), st.e) - R.a) * pxFor(R) - 70); };
function gantt(p, st) {
  if (!st.total) return `<div class="pad">${nothing('No chart yet', 'Your Gantt chart appears once the plan has tasks.', `<button class="btn p" data-act="add">${ic('plus')}Add task</button>`)}</div>`;
  const R = Gantt.range(st, now()), px = pxFor(R), rows = Gantt.rowsOf(st), b = Gantt.body(p, st, rows, R, px, Gantt.VARS, now());
  return `<div class="gwrap" style="--side:${sideW()}px"><div class="gbar">${[['fit', 'Whole plan'], ['day', 'Days'], ['week', 'Weeks'], ['month', 'Months']].map(([k, n]) => `<button class="chip" data-act="zoom" data-k="${k}" aria-pressed="${zoom === k}">${n}</button>`).join('')}</div>
  <div class="gscroll"><div class="ggrid"><div class="gside ghead gcorner">Task</div><div class="ghead"><svg width="${b.w}" height="${Gantt.HH}">${Gantt.head(R, px, Gantt.VARS)}</svg></div>
  <div class="gside">${rows.map(r => r.g ? `<button class="gp" style="height:${r.h}px" tabindex="-1"><span style="-webkit-line-clamp:1">${esc(r.g.name)}</span></button>` : `<button data-act="edit" data-id="${r.t.id}" style="height:${r.h}px"><span>${esc(r.t.name)}</span></button>`).join('')}</div>
  <svg width="${b.w}" height="${b.H}" role="img" aria-label="Gantt chart of ${esc(p.name)}">${b.svg}</svg></div><div class="gkey">${Gantt.key(Gantt.VARS)}</div></div></div>`;
}

// ---------- costs ----------
function costs(p, st) {
  const groups = st.phases.filter(g => g.cost || g.spent).map(g => ({ n: g.name, a: g.cost, b: g.spent }));
  if (p.costs.length) groups.push({ n: 'Other costs', a: p.costs.reduce((s, c) => s + c.cost, 0), b: p.costs.reduce((s, c) => s + c.spent, 0) });
  const max = Math.max(1, ...groups.flatMap(g => [g.a, g.b])), paid = p.tasks.filter(t => t.cost || t.spent).sort((a, b) => st.sch.get(a.id).s - st.sch.get(b.id).s);
  const line = (act, id, n, c, s, sub) => `<div class="task"><button class="row" data-act="${act}" data-id="${id}"><b>${esc(n)}</b><span class="dim sm">${sub}</span><span class="rt">${cash(s)}<br><span class="dim">of ${cash(c)}</span></span></button></div>`;
  return `<div class="pad"><p class="dim">Spent so far</p><p class="money">${cash(st.spent)}</p>
  <div class="facts"><div><b>${p.budget ? short(p.budget) : 'Not set'}</b><span>budget</span></div><div><b>${short(st.planned)}</b><span>planned</span></div><div><b${p.budget && st.likely > p.budget ? ' class="red"' : ''}>${short(st.likely)}</b><span>likely total</span></div></div>
  <div style="margin-top:12px">${p.budget ? budgetLine(p, st) : `<button class="btn" data-act="planmenu">Set a budget</button>`}</div>
  ${groups.length ? `<section class="sec"><h2>Planned and spent by phase</h2><div class="keys" style="margin:0 0 14px"><span><i class="b1"></i>Planned</span><span><i class="b2"></i>Spent</span></div>${groups.map(g => `<div class="pair"><div class="t"><span>${esc(g.n)}</span><span class="dim">${short(g.a)} / ${short(g.b)}</span></div>${g.a ? `<div class="b b1" style="width:${g.a / max * 100}%"></div>` : ''}${g.b ? `<div class="b b2" style="width:${g.b / max * 100}%"></div>` : ''}</div>`).join('')}</section>` : ''}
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
  const last = p.tasks[p.tasks.length - 1], t = old || Core.newTask({ phase: last ? last.phase : '', start: Math.max(now(), st.s ?? 0) }), r = old ? st.sch.get(id) : { s: t.start, e: t.start };
  const no = old ? Core.followers(p, id) : new Set(), can = st.phases.flatMap(g => g.tasks).filter(x => !no.has(x.id)), phases = st.phases.map(g => g.name).filter(n => n !== 'General');
  const late = old && Core.status(t, r, now()) === 'late' && !t.ms;
  open(old ? (t.ms ? 'Edit milestone' : 'Edit task') : 'New task', `
  ${late ? `<div class="note" style="background:var(--latebg)">This should have finished on ${day(r.e)}.<br><button type="button" class="btn" style="margin-top:8px;background:var(--bg)" data-act="extend">Still working, finish today</button></div>` : ''}
  <div style="margin-top:8px">${sw('f-type', [['task', 'Task'], ['ms', 'Milestone']], t.ms ? 'ms' : 'task')}</div>
  <label for="f-name">Name</label><input id="f-name" maxlength="200" autocomplete="off" value="${esc(t.name)}" placeholder="What has to be done?"><p class="err" id="e-name" role="alert"></p>
  <label for="f-phase">Phase</label><input id="f-phase" maxlength="60" autocomplete="off" value="${esc(t.phase)}" placeholder="Group name, such as Booking">
  ${phases.length ? `<div class="chips" style="padding:8px 0 0;margin:0">${phases.map(n => `<button type="button" class="chip" data-act="phase" data-k="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
  ${can.length ? `<p class="lab">Starts</p>${sw('f-mode', [['date', 'On a date'], ['after', 'After other tasks']], t.deps.length ? 'after' : 'date')}` : ''}
  <div id="b-after"><p class="lab">Waits for</p><div class="pick">${can.map(x => `<label><input type="checkbox" value="${x.id}"${t.deps.includes(x.id) ? ' checked' : ''}><span>${esc(x.name)}</span></label>`).join('')}</div><label for="f-lag">Extra days to wait</label><input id="f-lag" type="number" inputmode="numeric" min="0" max="365" value="${t.lag || ''}" placeholder="0"></div>
  <div id="b-start"><label for="f-start" id="l-start">Start date</label><input id="f-start" type="date" min="2000-01-01" max="2099-12-31" value="${Core.toISO(old ? r.s : t.start)}"></div>
  <div id="b-days" class="g2"><div><label for="f-days">${p.skip ? 'Working days' : 'Days'}</label><input id="f-days" type="number" inputmode="numeric" min="1" max="3650" value="${t.days}"></div><div><label for="f-end">Finish date</label><input id="f-end" type="date" min="2000-01-01" max="2099-12-31"></div></div>
  <p class="err" id="e-date" role="alert"></p><p class="note" id="f-sum" aria-live="polite"></p>
  <div id="b-prog"><label for="f-done">Progress: <b id="f-pct">${t.done}</b>%</label><input id="f-done" type="range" min="0" max="100" step="5" value="${t.done}"></div>
  <div id="b-hit">${sw('f-hit', [[0, 'Not reached'], [100, 'Reached']], t.done >= 100 ? 100 : 0)}</div>
  <div class="g2">${moneyIn('f-cost', 'Planned cost', t.cost)}${moneyIn('f-spent', 'Spent', t.spent)}</div>
  <label for="f-who">Person</label><input id="f-who" maxlength="80" autocomplete="off" value="${esc(t.who)}" placeholder="Who will do it?">
  <label for="f-notes">Notes</label><textarea id="f-notes" maxlength="5000">${esc(t.notes)}</textarea>`,
  `${old ? `<button class="btn d" data-act="deltask" aria-label="Delete">${ic('trash')}</button>` : ''}<button class="btn p" data-act="submit">Save</button>`, () => {
    const d = draft(); $('#e-name').textContent = d.name ? '' : 'Give it a name first.'; $('#e-date').textContent = d.start === null ? 'Choose a valid date.' : '';
    if (!d.name || d.start === null) { $(d.name ? '#e-date' : '#e-name').scrollIntoView({ block: 'center' }); return; }
    if (old) Object.assign(old, d); else p.tasks.push(Core.newTask(d));
    save(p); shut(); render(); snack(old ? 'Saved' : `${d.ms ? 'Milestone' : 'Task'} added`);
  });
  function draft() {
    const ms = swv('f-type') === 'ms', after = can.length && swv('f-mode') === 'after', deps = after ? [...sheet.querySelectorAll('.pick input:checked')].map(e => e.value) : [];
    const typed = Core.fromISO($('#f-start').value);
    return { name: $('#f-name').value.trim(), phase: $('#f-phase').value.trim(), ms, deps, lag: deps.length ? Math.min(365, Math.max(0, parseInt($('#f-lag').value) || 0)) : 0, start: deps.length && typed === null ? t.start : typed,
      days: Math.min(3650, Math.max(1, parseInt($('#f-days').value) || 1)), done: ms ? +swv('f-hit') : +$('#f-done').value, cost: amount('f-cost'), spent: amount('f-spent'), who: $('#f-who').value.trim(), notes: $('#f-notes').value };
  }
  const calc = d => { const tmp = { ...p, tasks: [...p.tasks.filter(x => x.id !== t.id), { ...t, ...d }] }; return Core.schedule(tmp).get(t.id); };
  sheet.sync = src => {
    const ms = swv('f-type') === 'ms', after = can.length && swv('f-mode') === 'after';
    $('#b-after').hidden = !after; $('#b-start').hidden = !!after; $('#b-days').hidden = ms; $('#b-prog').hidden = ms; $('#b-hit').hidden = !ms;
    $('#l-start').textContent = ms ? 'Date' : 'Start date'; $('#f-pct').textContent = $('#f-done').value;
    let d = draft(); if (d.start === null) { $('#f-sum').textContent = 'Choose a date.'; return; }
    let q = calc(d);
    if (src === 'f-end') { const e = Core.fromISO($('#f-end').value); if (e !== null) { $('#f-days').value = e < q.s ? 1 : Math.min(3650, Core.countDays(q.s, e, p.skip)); d = draft(); q = calc(d); } }
    // Leave the finish box alone while it is being edited, unless the date in it is impossible.
    if (src !== 'f-end' || Core.fromISO($('#f-end').value) !== q.e) $('#f-end').value = Core.toISO(q.e);
    $('#f-sum').textContent = after && !d.deps.length ? 'Choose at least one task to wait for.' : ms ? `On ${dt(q.s, { weekday: 'long', year: 'numeric' })}` : `${dt(q.s, { weekday: 'short' })} to ${dt(q.e, { weekday: 'short', year: 'numeric' })}`;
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
    const d = { name, cost: amount('c-cost'), spent: amount('c-spent') }; if (c) Object.assign(c, d); else p.costs.push({ id: Core.uid(), ...d });
    save(p); shut(); render(); });
  sheet.sync = null; sheet.del = () => { shut(); undoable(`Deleted "${c.name}"`, () => { p.costs = p.costs.filter(x => x !== c); save(p); render(); }); };
}

// ---------- plan sheets ----------
const SKIPS = [[0, 'Every day'], [1, 'Mon to Sat'], [2, 'Mon to Fri']];
function createSheet(k) {
  const T = Core.TEMPLATES[k];
  open(k === 'blank' ? 'New plan' : T.name, `<label for="n-name">Plan name</label><input id="n-name" maxlength="120" autocomplete="off" value="${k === 'blank' ? '' : T.name}" placeholder="Name your plan"><p class="err" id="n-err" role="alert"></p>
  <label for="n-date">${T.ask}</label><input id="n-date" type="date" min="2000-01-01" max="2099-12-31" value="${Core.toISO(now() + T.ahead)}">${moneyIn('n-budget', 'Budget (optional)', 0)}<p class="lab">Work happens</p>${sw('n-skip', SKIPS, T.skip || 0)}
  ${T.tasks.length ? `<p class="note">Comes with ${T.tasks.length} ready-made tasks and milestones. The dates and durations are suggestions, so adjust them to suit you.</p>` : ''}`, `<button class="btn p" data-act="submit">Create plan</button>`, () => {
    const name = $('#n-name').value.trim(), date = Core.fromISO($('#n-date').value);
    if (!name || date === null) { $('#n-err').textContent = name ? 'Choose a valid date.' : 'Give your plan a name first.'; return; }
    const p = Core.create(k, name, date, amount('n-budget')); p.skip = +swv('n-skip'); db.projects.push(p); shut(); gx = null; gy = 0; go(p.id, T.tasks.length ? 'over' : 'tasks');
  }); sheet.sync = null;
}
function planMenu() {
  const p = proj(), st = Core.stats(p);
  open('Plan settings', `<label for="s-name">Plan name</label><input id="s-name" maxlength="120" value="${esc(p.name)}"><p class="err" id="s-err" role="alert"></p>
  ${st.total ? `<label for="s-date">First day (changing it moves the whole plan)</label><input id="s-date" type="date" min="2000-01-01" max="2099-12-31" value="${Core.toISO(st.s)}">` : ''}${moneyIn('s-budget', 'Budget', p.budget)}<p class="lab">Work happens</p>${sw('s-skip', SKIPS, p.skip)}
  <div style="margin-top:20px;border-top:1px solid var(--line)"><button class="menu" data-act="dup">${ic('copy')}Make a copy</button><button class="menu red" data-act="delplan">${ic('trash')}Delete plan</button></div>`, `<button class="btn p" data-act="submit">Save</button>`, () => {
    const name = $('#s-name').value.trim(), d = st.total ? Core.fromISO($('#s-date').value) : 0; if (!name || d === null) { $('#s-err').textContent = name ? 'Choose a valid date.' : 'The plan needs a name.'; return; }
    undoable('Saved', () => { p.name = name; p.budget = amount('s-budget'); p.skip = +swv('s-skip'); if (st.total && d !== st.s) { Core.shift(p, d - st.s); gx = null; } save(p); shut(); render(); });
  }); sheet.sync = null;
}
function settings() {
  open('Settings', `<label for="cur">Currency</label><select id="cur">${CURS.map(c => `<option${c === db.cur ? ' selected' : ''}>${c}</option>`).join('')}</select>
  <div style="margin-top:20px"><p class="lab">Your data</p><p class="sm" style="margin-bottom:6px">Plans are stored only on this phone. Uninstalling the app erases them, so save a backup now and then.</p>${exportRow('backup', 'Back up all plans', 'One file with everything')}<button class="menu" data-act="import">${ic('open')}<span>Open a shared plan or backup<small>A .json file from this app</small></span></button></div>`);
  sheet.sync = null;
}

// ---------- share and export ----------
const exportRow = (k, n, s) => `<div class="exp"><div><b>${n}</b><br><span class="dim sm">${s}</span></div><button class="ib" data-act="out" data-k="${k}" data-how="saveAs" aria-label="Save ${n}">${ic('save')}</button><button class="ib" data-act="out" data-k="${k}" data-how="share" aria-label="Share ${n}">${ic('share')}</button></div>`;
function shareSheet() {
  open('Share and export', proj().tasks.length ? `${exportRow('image', 'Gantt chart picture', 'PNG, good for WhatsApp')}<div class="exp"><div><b>PDF report</b><br><span class="dim sm">Summary, chart, tasks and costs</span></div><button class="btn" data-act="print">Print or PDF</button></div>${exportRow('csv', 'Task list for Excel', 'CSV, also opens in Google Sheets')}${exportRow('plan', 'Editable plan', 'Can be opened in My Planner on another phone')}` : `<p class="dim" style="padding:12px 0">Add a task first, then you can share this plan.</p>`);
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
function report(p) {
  const st = Core.stats(p), rows = Gantt.rowsOf(st), W = 1050, parts = [];
  let cur = [], h = 0; for (const r of rows) { if (h + r.h > 1050 && cur.length) { parts.push(cur); cur = []; h = 0; } cur.push(r); h += r.h; } parts.push(cur);
  const f = (a, b) => `<td><small>${a}</small><b>${b}</b></td>`, money = st.planned || st.spent || p.budget;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(p.name)}</title><style>@page{margin:14mm 12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:11pt/1.4 Roboto,Arial,sans-serif;color:#15181d;margin:0}h1{font-size:22pt;margin:0}h2{font-size:14pt;margin:20pt 0 6pt;break-after:avoid}p{margin:2pt 0;color:#5b626d}table{width:100%;border-collapse:collapse}.f td{border:1px solid #e3e5e9;padding:7pt}.f small{display:block;color:#5b626d}.f b{font-size:14pt}.t{font-size:9.5pt}.t th{text-align:left;border-bottom:1.5px solid #15181d;padding:4pt}.t td{border-bottom:1px solid #e3e5e9;padding:4pt;vertical-align:top}.t tr{break-inside:avoid}.t .g td{font-weight:700;background:#f3f4f6}.n{text-align:right!important;white-space:nowrap}figure{margin:0 0 8pt;break-inside:avoid}figure svg{width:100%;height:auto;display:block}.k{font-size:9pt;color:#5b626d}.k span{display:inline-block;margin-right:12pt}.k svg{vertical-align:middle;margin-right:4pt}</style></head><body>
  <h1>${esc(p.name)}</h1><p>${caption(st)}. Report made on ${dt(now(), { year: 'numeric' })}.</p><table class="f" style="margin-top:10pt"><tr>${f('Done', st.pct + '%')}${f('Tasks done', `${st.n.done} of ${st.total}`)}${f('Late', st.n.late)}${f('Finish', dt(st.e, { year: 'numeric' }))}</tr>${money ? `<tr>${f('Budget', p.budget ? cash(p.budget) : 'Not set')}${f('Planned cost', cash(st.planned))}${f('Spent', cash(st.spent))}${f('Likely total', cash(st.likely))}</tr>` : ''}</table>
  <h2>Gantt chart</h2>${parts.map(x => `<figure>${Gantt.picture(p, st, now(), { title: false, part: x, width: W }).svg}</figure>`).join('')}<div class="k">${Gantt.key(Gantt.PRINT)}</div>
  <h2>Tasks</h2><table class="t"><thead><tr><th>Task</th><th>Start</th><th>Finish</th><th>Person</th><th class="n">Done</th>${money ? '<th class="n">Planned</th><th class="n">Spent</th>' : ''}</tr></thead>${st.phases.map(g => `<tr class="g"><td colspan="${money ? 7 : 5}">${esc(g.name)}</td></tr>${g.tasks.map(t => { const r = st.sch.get(t.id); return `<tr><td>${esc(t.name)}${t.ms ? ' (milestone)' : ''}${t.notes ? `<br><span style="color:#5b626d">${esc(t.notes).replace(/&#10;/g, '<br>').replace(/\n/g, '<br>')}</span>` : ''}</td><td>${day(r.s)}</td><td>${day(r.e)}</td><td>${esc(t.who)}</td><td class="n">${t.done}%</td>${money ? `<td class="n">${cash(t.cost)}</td><td class="n">${cash(t.spent)}</td>` : ''}</tr>`; }).join('')}`).join('')}</table>
  ${p.costs.length ? `<h2>Other costs</h2><table class="t"><thead><tr><th>Item</th><th class="n">Planned</th><th class="n">Spent</th></tr></thead>${p.costs.map(c => `<tr><td>${esc(c.name)}</td><td class="n">${cash(c.cost)}</td><td class="n">${cash(c.spent)}</td></tr>`).join('')}</table>` : ''}</body></html>`;
}
function print() {
  const p = proj(), html = report(p); if (native) return native.print(p.name, html);
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.srcdoc = html; f.onload = () => { f.contentWindow.print(); setTimeout(() => f.remove(), 6e4); }; document.body.append(f);
}

// ---------- opening files ----------
function importText(text) {
  let r; try { r = Core.parseFile(text); if (!r.projects.length) throw Error('empty'); } catch (e) { return ask('This file cannot be opened', 'Choose a .json file that was saved or shared from My Planner.', [['OK']]); }
  const clash = r.projects.filter(p => db.projects.some(x => x.id === p.id));
  const add = keep => undoable(r.projects.length === 1 ? `Opened "${r.projects[0].name}"` : `Opened ${r.projects.length} plans`, () => {
    for (const p of r.projects) { const i = db.projects.findIndex(x => x.id === p.id); if (i < 0) db.projects.push(p); else if (keep) { p.id = Core.uid(); p.name += ' (copy)'; db.projects.push(p); } else db.projects[i] = p; }
    shut(); if (r.projects.length === 1) go(r.projects[0].id); else go(null); });
  if (clash.length) ask(clash.length === 1 ? 'You already have this plan' : `You already have ${clash.length} of these plans`, 'Replacing overwrites your version with the one in the file.', [['Keep both', () => add(true), 'p'], ['Replace mine', () => add(false), 'd'], ['Cancel']]); else add(false);
}
file.onchange = async () => { const f = file.files[0]; if (f) { try { importText(await f.text()); } catch (e) { snack('Could not read that file.'); } } file.value = ''; };

// ---------- events ----------
const ACT = {
  home: () => go(null), open: d => { gx = null; gy = 0; go(d.id); }, new: () => { open('New plan', tplList()); sheet.sync = null; }, create: d => createSheet(d.k), settings, share: shareSheet, planmenu: planMenu,
  tab: d => { if (tab !== d.k) { tab = d.k; db.ui.tab = tab; save(); render(); main.scrollTop = 0; } }, filter: d => { filter = d.k; render(); }, zoom: d => { zoom = d.k; db.ui.zoom = zoom; gx = null; save(); render(); },
  add: () => editTask(), edit: d => editTask(d.id, d.p), addcost: () => editCost(), editcost: d => editCost(d.id),
  tick: d => { const p = db.projects.find(x => x.id === d.p), t = p.tasks.find(x => x.id === d.id); undoable(t.done >= 100 ? 'Marked as not done' : `Done: ${t.name}`, () => { t.done = t.done >= 100 ? 0 : 100; save(p); render(); }); },
  sw: (d, b) => { for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); sheet.sync?.(); }, phase: d => { $('#f-phase').value = d.k; }, extend: () => sheet.extend(),
  close: tryShut, submit: () => onSubmit?.(), deltask: () => sheet.del(), delcost: () => sheet.del(), ans: d => { askEl.close(); askActs[d.k][1]?.(); }, undo: () => { snackEl.innerHTML = ''; undoFn?.(); },
  dup: () => { const c = JSON.parse(JSON.stringify(proj())); c.id = Core.uid(); c.name += ' (copy)'; c.updated = Date.now(); db.projects.push(c); shut(); go(c.id); snack('Copy created'); },
  delplan: () => { const p = proj(); ask(`Delete "${esc(p.name)}"?`, 'All its tasks and costs will be removed.', [['Delete', () => { shut(); undoable('Plan deleted', () => { db.projects = db.projects.filter(x => x !== p); go(null); }); }, 'd'], ['Cancel']]); },
  out: d => out(d.k, d.how).catch(e => { console.error(e); snack('Could not create the file.'); }), print, import: () => file.click(),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act]?.(b.dataset, b); else if (e.target === sheet) tryShut(); });
document.addEventListener('input', e => { if (e.target.id === 'q') { query = e.target.value; const p = proj(); $('#list').innerHTML = taskList(p, Core.stats(p)); } else if (e.target.id === 'cur') { db.cur = e.target.value; save(); render(); } else if (sheet.contains(e.target)) sheet.sync?.(e.target.id); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('#sheet input:not([type=checkbox])')) { e.preventDefault(); e.target.blur(); } });
main.addEventListener('scroll', e => { if (e.target.className === 'gscroll') { gx = e.target.scrollLeft; gy = e.target.scrollTop; } }, true);
sheet.addEventListener('cancel', e => { e.preventDefault(); tryShut(); });
let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; render(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && drawn !== now()) render(); });

// Called by the Android app. onBack returns true when it handled the back button.
window.planner = { importText, onBack() { if (askEl.open) askEl.close(); else if (sheet.open) tryShut(); else if (pid) go(null); else return false; return true; } };
render(); native?.ready();
}
