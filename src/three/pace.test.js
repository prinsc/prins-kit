import test from 'node:test';
import assert from 'node:assert/strict';
import { createPace, createClock, stepsFor, STEPS, REST } from './pace.js';

/** `n` images en mouvement ; le temps de la carte suit les pixels et l'anticrénelage (`cost` ms pour 2 × 2 avec MSAA). */
const priceOf = (s, cost) => cost * (s.ratio / 2) ** 2 * (s.msaa ? 1 : 0.7);
const priceNow = (p, cost) => priceOf(p.steps[p.level], cost);
function drag(pace, n, cost, hiccup = 0, full = 2) {
	for (let i = 0; i < n; i++) {
		pace.fit(full, true);
		pace.took(priceNow(pace, cost) + (hiccup && i % 3 === 0 ? hiccup : 0));
	}
}

test('carte rapide : pleine finesse en quelques images', () => {
	const p = createPace();
	drag(p, 20, 15);
	assert.equal(p.level, 0);
	assert.deepEqual(p.fit(2, true), { ratio: 2, msaa: 4 });
	assert.equal(p.fit(2, false).ratio, 2);
});

test('le premier geste est déjà net : 1,6 pixel par pixel de page', () => {
	const p = createPace();
	assert.deepEqual(p.fit(2, true), { ratio: 1.6, msaa: 0 });
	assert.deepEqual(p.fit(1, true), { ratio: 1, msaa: 0 });
});

test('carte moyenne : elle reste au premier palier, sans descendre sous un pixel par pixel', () => {
	const p = createPace();
	drag(p, 40, 80); // ~36 ms à 1,6
	assert.equal(p.fit(2, true).ratio, 1.6);
});

test('carte lente : la finesse baisse jusqu’à être fluide, puis ne bouge plus', () => {
	const p = createPace();
	drag(p, 30, 220);
	assert.ok(priceNow(p, 220) <= 42, `palier ${p.level}`);
	assert.ok(p.fit(2, true).ratio >= 1);
	const seen = new Set();
	for (let i = 0; i < 40; i++) {
		drag(p, 5, 220);
		seen.add(p.level);
	}
	assert.equal(seen.size, 1, 'pas de yoyo');
	assert.deepEqual(p.fit(2, false), { ratio: 2, msaa: 4 });
});

test('carte à la peine : dernier palier, et une image finale à 1,5', () => {
	const p = createPace();
	drag(p, 40, 2000);
	assert.equal(p.level, p.steps.length - 1);
	assert.deepEqual(p.fit(2, false), { ratio: 1.5, msaa: 4 });
});

test('écran simple : pas de palier en double', () => {
	assert.deepEqual(stepsFor(1), [
		{ ratio: 1, msaa: 4 },
		{ ratio: 1, msaa: 0 },
		{ ratio: 0.75, msaa: 0 }
	]);
	assert.equal(stepsFor(2).length, STEPS.length);
});

test('un hoquet de la page ne fait pas baisser la finesse', () => {
	const p = createPace();
	drag(p, 60, 80, 400);
	assert.equal(p.fit(2, true).ratio, 1.6);
});

test('une mesure prise à un autre palier ne compte pas', () => {
	const p = createPace();
	p.fit(2, true);
	const l = p.level;
	for (let i = 0; i < 9; i++) p.took(900, 0);
	assert.equal(p.level, l);
});

test('repos : calme après REST ms', () => {
	const p = createPace();
	p.move(1000);
	assert.ok(p.moving(1000 + REST - 1));
	assert.ok(!p.moving(1000 + REST + 1));
});

test('horloge : une image attend son tour dans la file, ce temps-là ne compte pas', async () => {
	// une carte qui met 30 ms par image, à qui on en donne trois d'un coup
	const born = performance.now();
	let n = 0;
	const gl = {
		TIMEOUT_EXPIRED: 1,
		WAIT_FAILED: 2,
		fenceSync: () => ({ end: born + 30 * ++n }),
		clientWaitSync: (f) => (performance.now() >= f.end ? 0 : 1),
		deleteSync() {},
		flush() {}
	};
	const seen = [];
	const c = createClock(gl, (ms, at) => seen.push([ms, at]));
	for (let i = 0; i < 3; i++) (c.start(), c.mark(i));
	assert.equal(c.waiting, 3);
	await new Promise((r) => setTimeout(r, 160));
	assert.equal(c.waiting, 0);
	assert.deepEqual(seen.map((x) => x[1]), [0, 1, 2]);
	for (const [ms] of seen) assert.ok(ms > 15 && ms < 60, `${ms}`);
});
