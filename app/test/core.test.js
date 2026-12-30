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
  p.costs.push({ id: 'x', name: 'x', cost: 10, spent: 0 });
  const s = C.stats(p, 20006); A.equal(s.pct, 50); A.equal(s.due, 75); A.deepEqual(s.n, { done: 1, late: 1, active: 1, next: 0 });
  A.deepEqual([s.planned, s.spent, s.likely], [160, 120, 180]); A.equal(C.stats(mk([])).pct, 0);
});
test('templates: valid links, nothing in the past, events stay on their day', () => {
  const now = d('2027-03-01');
  for (const k in C.TEMPLATES) for (const room of [0, 1, 3, 10, 30, 90]) {
    const p = C.create(k, 'x', now + room, 0, now), s = C.schedule(p);
    A.deepEqual(C.clean(p).tasks.map(t => t.deps), p.tasks.map(t => t.deps));
    const ev = p.tasks.find(t => /^(Birthday party|Departure)$/.test(t.name)); if (ev) A.equal(s.get(ev.id).s, now + room);
    if (room >= 3) for (const t of p.tasks) A.ok(s.get(t.id).s >= now, k + room + t.name);
    if (ev && room >= 10) for (const t of p.tasks.slice(0, p.tasks.indexOf(ev))) A.ok(s.get(t.id).e <= now + room, `${k} ${room} ${t.name}`);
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
