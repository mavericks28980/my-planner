const C = require('../web/core.js'), test = require('node:test'), A = require('node:assert');
const d = C.fromISO, mk = (tasks, o = {}) => ({ id: 'p', name: 'P', type: 'blank', budget: 0, skip: 0, tasks: tasks.map(t => C.newTask(t)), costs: [], people: [], base: null, end: null, ...o });
test('dates round trip and weekday', () => { A.equal(C.toISO(d('2028-02-29')), '2028-02-29'); A.equal(C.dow(d('2026-12-30')), 3); A.equal(d('junk'), null); });
test('linked task moves when an earlier one slips', () => {
  const p = mk([{ id: 'a', start: d('2027-01-04'), days: 3 }, { id: 'b', deps: ['a'], days: 2 }, { id: 'm', ms: true, deps: ['b'] }]);
  let s = C.schedule(p); A.equal(C.toISO(s.get('b').s), '2027-01-07'); A.equal(C.toISO(s.get('m').s), '2027-01-08');
  p.tasks[0].days = 5; s = C.schedule(p); A.equal(C.toISO(s.get('b').s), '2027-01-09'); A.equal(C.toISO(s.get('m').s), '2027-01-10');
});
test('days off are skipped', () => {
  const p = mk([{ id: 'a', start: d('2027-01-08'), days: 2 }, { id: 'b', deps: ['a'], days: 1 }], { skip: 2 }), s = C.schedule(p);
  A.equal(C.toISO(s.get('a').e), '2027-01-11'); A.equal(C.toISO(s.get('b').s), '2027-01-12'); A.equal(C.countDays(d('2027-01-08'), d('2027-01-11'), 2), 2);
});
test('gap, followers, circular links', () => {
  const p = mk([{ id: 'a', start: 20000, days: 1 }, { id: 'b', deps: ['a'], lag: 3 }, { id: 'c', deps: ['b'] }]);
  A.equal(C.schedule(p).get('b').s, 20004); A.deepEqual([...C.followers(p, 'a')], ['a', 'b', 'c']);
  p.tasks[0].deps = ['c']; const q = C.clean(p); A.equal(q.tasks.flatMap(t => t.deps).length, 2); C.schedule(p);
});
test('stats', () => {
  const p = mk([{ id: 'a', start: 20000, days: 4, done: 100, cost: 100, spent: 120 }, { id: 'b', start: 20004, days: 4, cost: 50 }, { id: 'm', ms: true, start: 20003 }]);
  p.costs.push({ id: 'x', name: 'x', cost: 10, spent: 0, log: [] });
  const s = C.stats(p, 20006); A.equal(s.pct, 50); A.equal(s.due, 75); A.deepEqual(s.n, { done: 1, late: 1, active: 1, next: 0 });
  A.deepEqual([s.planned, s.spent, s.likely], [160, 120, 180]); A.equal(C.stats(mk([])).pct, 0);
});
test('templates: valid links, nothing in the past, events stay on their day', () => {
  const now = d('2027-03-01');
  for (const k in C.TEMPLATES) for (const room of [0, 1, 3, 10, 30, 90]) {
    const p = C.create(k, 'x', now + room, 0, now), s = C.schedule(p);
    A.deepEqual(C.clean(p).tasks.map(t => t.deps), p.tasks.map(t => t.deps));
    const ev = p.tasks.find(t => t.id === p.event); A.equal(!!ev, !!C.TEMPLATES[k].event); if (ev) A.ok(ev.ms); if (ev) A.equal(s.get(ev.id).s, now + room);
    if (room >= 3) for (const t of p.tasks) A.ok(s.get(t.id).s >= now, k + room + t.name);
    if (ev && room >= 10) for (const t of p.tasks.filter((t, i) => C.TEMPLATES[k].tasks[i][2] < 0)) A.ok(s.get(t.id).e <= now + room, `${k} ${room} ${t.name}`);
  }
});
test('import rejects foreign files, repairs bad values', () => {
  A.throws(() => C.parseFile('{}')); A.throws(() => C.parseFile('nope'));
  const r = C.parseFile(JSON.stringify({ app: 'my-planner', projects: [{ id: '"><x', name: 5, tasks: [{ id: 'a', days: 1e9, start: 'z', cost: 'NaN', deps: ['zz', 'a'] }, null] }] })).projects[0];
  A.match(r.id, /^\w+$/); A.equal(r.tasks.length, 1); A.equal(r.tasks[0].days, 3650); A.deepEqual(r.tasks[0].deps, []);
  const p = C.create('house', 'H', 21000, 5); A.deepEqual(C.parseFile(C.toFile([p])).projects[0], C.clean(p));
});
test('csv quoting and formula safety', () => { const s = C.csv(mk([{ name: '=1+1, "x"', start: 20000 }])); A.ok(s.includes(`"'=1+1, ""x"""`)); });
test('finishing late or early moves the tasks that wait', () => {
  const p = mk([{ id: 'a', start: 20000, days: 4 }, { id: 'b', deps: ['a'], days: 2 }]);
  A.equal(C.schedule(p).get('b').s, 20004); p.tasks[0].done = 100; A.equal(C.schedule(p).get('b').s, 20004);
  p.tasks[0].fin = 20008; A.equal(C.schedule(p).get('b').s, 20009); p.tasks[0].fin = 20001; A.equal(C.schedule(p).get('b').s, 20002);
  p.tasks[0].fin = 19990; A.deepEqual(C.schedule(p).get('a'), { s: 19990, e: 19990 });
});
test('original plan: saved once, compared, kept in files', () => {
  const p = mk([{ id: 'a', start: 20000, days: 4 }, { id: 'b', deps: ['a'], days: 4 }]);
  A.equal(C.lockPlan(p), true); A.equal(C.lockPlan(p), false); p.tasks[0].days = 9;
  const s = C.stats(p, 20004); A.equal(s.slip, 5); A.equal(s.due, Math.round(9 / 13 * 100)); A.deepEqual(C.original(p, 'b'), { s: 20004, e: 20007 });
  A.deepEqual(C.parseFile(C.toFile([p])).projects[0].base, p.base);
  A.equal(C.clean({ tasks: [{ id: 'a' }], base: { dates: { a: ['x', 1] } } }).base, null);
  p.end = 20010; A.equal(C.stats(p, 20004).over, 2); A.equal(C.stats(mk([{}]), 1).over, null);
  A.equal(C.lockPlan(mk([{ done: 10 }])), false);
});
test('people: busy, free, double-booked and what fits', () => {
  const p = mk([{ id: 'a', start: 20000, days: 3, who: 'Ravi, Asha' }, { id: 'b', start: 20002, days: 3, who: 'ravi' }, { id: 'c', start: 20006, days: 2 }, { id: 'd', start: 20001, days: 1 }, { id: 'e', start: 20009, days: 1, who: 'Asha' }], { people: ['Mixer'] });
  const w = C.workload(p, 20000), by = Object.fromEntries(w.people.map(x => [x.name, x]));
  A.deepEqual(Object.keys(by), ['Mixer', 'Ravi', 'Asha']); A.equal(by.Mixer.free, 10); A.equal(by.Ravi.busy, 5);
  A.deepEqual(by.Ravi.clash, [{ k: 2, s: 20002, e: 20002 }]); A.equal(by.Ravi.next.s, 20005); A.deepEqual(by.Ravi.fits.map(t => t.id), ['c']);
  A.deepEqual(by.Asha.next, { k: 0, s: 20003, e: 20008 });
  C.assign(p.tasks[2], 'Ravi'); C.assign(p.tasks[2], 'RAVI'); A.equal(p.tasks[2].who, 'Ravi'); C.unassign(p.tasks[0], 'ravi'); A.equal(p.tasks[0].who, 'Asha');
  A.equal(C.workload(p, 20020).people[1].next, null); // overdue work still keeps the person busy
});
test('drivers are only the tasks that decide the finish', () => {
  const p = mk([{ id: 'a', start: 20000, days: 4 }, { id: 'x', start: 20000, days: 2 }, { id: 'b', deps: ['a', 'x'], days: 5 }]);
  A.deepEqual(C.drivers(p).map(t => t.id), ['b', 'a']);
});
test('plans saved by version 1.0 still open', () => { const q = C.clean({ id: 'p', name: 'Old', tasks: [{ id: 'a', name: 'A', start: 20000, days: 2, done: 100, deps: [], who: 'Ravi' }], costs: [] }); A.deepEqual([q.end, q.base, q.people, q.tasks[0].fin], [null, null, [], null]); C.stats(q); C.workload(q); });
test('any date: past from history, future from the dates', () => {
  const p = mk([{ id: 'a', start: 20000, days: 10, cost: 100 }, { id: 'b', deps: ['a'], days: 10, cost: 200 }], { since: 20000 }), [a, b] = p.tasks;
  p.costs.push({ id: 'x', name: 'Fuel', cost: 50, spent: 0, log: [] });
  A.equal(C.track(p, 20000), false);
  a.done = 30; a.spent = 20; C.track(p, 20003); a.done = 40; C.track(p, 20003); a.done = 80; a.spent = 90; p.costs[0].spent = 15; C.track(p, 20008);
  a.done = 100; a.fin = 20011; C.track(p, 20012); A.equal(a.log.length, 3); A.equal(C.track(p, 20012), false);
  const at = d => { const r = C.asOf(p, d, 20012), s = C.stats(r.plan, d, true); return [r.kind, r.known, r.plan.tasks.map(t => t.done).join(), s.spent]; };
  A.deepEqual(at(20002), ['past', true, '0,0', 0]); A.deepEqual(at(20005), ['past', true, '40,0', 20]); A.deepEqual(at(20010), ['past', true, '80,0', 105]); A.deepEqual(at(20011), ['past', true, '100,0', 105]);
  A.deepEqual(at(19990), ['past', false, '0,0', 0]); A.equal(at(20012)[0], 'today');
  A.deepEqual(at(20016), ['forecast', true, '100,50', 205]); A.deepEqual(at(20021), ['forecast', true, '100,100', 305]);
  A.equal(C.stats(C.asOf(p, 20021, 20012).plan, 20021, true).all, true); A.equal(b.done, 0); // the real plan is not touched
  const q = mk([{ start: 20000, days: 10, cost: 100 }]); A.equal(C.stats(q, 20004, true).costDue, 50); A.equal(C.stats(q, 20004).costDue, 40);
  A.deepEqual(C.parseFile(C.toFile([p])).projects[0].tasks[0].log, a.log);
});
test('history from version 1.1 starts on the day of the update', () => {
  const p = C.clean({ tasks: [{ id: 'a', name: 'A', start: 20000, days: 5, done: 100, fin: 20003, spent: 9 }, { id: 'b', start: 20000, days: 20, done: 50 }] });
  A.equal(p.since, null); A.equal(C.track(p, 20010), true); const r = C.asOf(p, 20005, 20010); A.deepEqual([r.known, ...r.plan.tasks.map(t => t.done)], [false, 100, 0]);
  A.deepEqual(C.clean({ tasks: [{ log: [[20005, 10, 0], [20004, 5, 0], ['x'], [20006, 900, -1]] }] }).tasks[0].log, [[20005, 10, 0], [20006, 100, 0]]);
});
test('templates: New project first, Event second, every other one has activities and milestones', () => {
  const k = Object.keys(C.TEMPLATES); A.deepEqual(k.slice(0, 2), ['blank', 'event']); A.equal(C.TEMPLATES.blank.tasks.length, 0);
  for (const x of k.slice(1)) { const T = C.TEMPLATES[x].tasks; A.ok(T.filter(t => t[3]).length >= 5 && T.filter(t => !t[3]).length >= 2, x); A.equal(new Set(T.map(t => t[1])).size, T.length, x); }
});
test('left-out activities: links jump over them', () => {
  const T = C.TEMPLATES.reno.tasks, all = new Set(T.keys()); all.delete(2); all.delete(3);
  const p = C.create('reno', 'x', 21000, 0, 21000, all), by = n => p.tasks.find(t => t.name === n); A.equal(p.tasks.length, T.length - 2);
  A.deepEqual(by('Contractor agreed').deps, [by('Set the budget').id]); C.schedule(p);
  const e = new Set(C.TEMPLATES.event.tasks.keys()); e.delete(C.TEMPLATES.event.event); A.equal(C.create('event', 'x', 21000, 0, 20900, e).event, null);
});
test('outlook: late, early, at risk, budget', () => {
  const p = mk([{ id: 'a', start: 20000, days: 4 }, { id: 'b', deps: ['a'], days: 4 }]), k = n => { const o = C.outlook(p, n); return [o.kind, o.days]; };
  A.equal(C.outlook(mk([])), null); A.deepEqual(k(19990), ['wait', 0]); A.deepEqual(k(20000), ['ok', 0]);
  A.deepEqual(k(20006), ['late', 3]); // a is unfinished, so b can only start tomorrow
  p.end = 20012; A.deepEqual(k(20006), ['risk', 0]); A.deepEqual(k(20010), ['late', 2]); p.end = null;
  C.lockPlan(p); p.tasks[0].done = 100; p.tasks[0].fin = 20001; A.deepEqual(k(20002), ['early', -2]);
  p.tasks[1].done = 100; p.tasks[1].fin = 20009; A.deepEqual(k(20010), ['done', 2]);
  const m = (o, budget) => { const r = C.outlook(mk([{ start: 20000, ...o }], { budget }), 20000).money; return [r.kind, r.diff, r.of]; };
  A.deepEqual(m({}, 500), ['none', 500, 'budget']); A.deepEqual(m({ cost: 100, spent: 130 }, 0), ['over', -30, 'plan']); A.deepEqual(m({ cost: 100, done: 100, spent: 80 }, 0), ['under', 20, 'plan']); A.deepEqual(m({ cost: 100 }, 90), ['over', -10, 'budget']); A.equal(m({ cost: 100 }, 0)[0], 'even');
});
test('outlook: preparations that run past the event', () => {
  const p = mk([{ id: 'a', start: 20000, days: 2 }, { id: 'b', deps: ['a'], days: 5 }, { id: 'v', ms: true, start: 20008 }, { id: 'z', start: 20020 }], { event: 'v' });
  A.equal(C.outlook(p, 20000).kind, 'ok'); const o = C.outlook(p, 20005); A.deepEqual([o.kind, o.days, o.event], ['late', 2, 20008]);
  A.equal(C.clean(p).event, 'v'); A.equal(C.clean({ ...p, event: 'nope' }).event, null);
});
test('milestones are reached by themselves and reopen', () => {
  const p = mk([{ id: 'a', start: 20000, done: 100, fin: 20000 }, { id: 'b', start: 20000, days: 2 }, { id: 'm', ms: true, deps: ['a', 'b'] }, { id: 'n', ms: true, deps: ['m'] }, { id: 'l', ms: true, deps: ['m'], lag: 9 }]), [a, b, m, n, l] = p.tasks;
  A.deepEqual(C.settle(p, a, 20003), []); b.done = 100; b.fin = 20003; A.deepEqual(C.settle(p, b, 20003).map(t => t.id), ['m', 'n']); A.equal(m.fin, 20003); A.equal(l.done, 0);
  a.done = 0; C.settle(p, a, 20003); A.deepEqual([m.done, n.done, m.fin], [0, 0, null]);
});
test('a milestone waiting for overdue work is not counted twice', () => {
  const p = mk([{ id: 'a', start: 20000 }, { id: 'm', ms: true, deps: ['a'] }, { id: 'x', ms: true, start: 20001 }]), st = C.stats(p, 20005); A.equal(st.n.late, 3); A.equal(st.overdue, 2);
});
