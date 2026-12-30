const C = require('../web/core.js'), test = require('node:test'), A = require('node:assert');
const d = C.fromISO, mk = (tasks, o = {}) => ({ id: 'p', name: 'P', type: 'blank', budget: 0, skip: 0, tasks: tasks.map(t => C.newTask(t)), costs: [], ...o });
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
