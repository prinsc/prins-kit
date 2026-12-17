import { test } from 'node:test';
import assert from 'node:assert/strict';
import { humanize, humanizeBlend, phoneFov, humanHeight, HUMAN_LOW, HUMAN_HIGH, _warp, normHand, handFor, handForce, toggleHand, setHandForce, HAND_DEFAULT } from './handheld.js';

const still = () => ({ p: [1, 1.5, 4], q: [1, 1.5, 0], f: 40 });
// marche le long du mur à 1 m/s
const walking = (t) => ({ p: [t, 1.5, 4], q: [t, 1.5, 0], f: 40 });
const DEG = 180 / Math.PI;

test('handheld : 0 % = trajet intact', () => {
	for (const T of [0, 1.3, 7]) {
		const h = humanize(walking, T, { amount: 0, duration: 10 });
		assert.deepEqual(h.p, walking(T).p);
		assert.deepEqual(h.q, walking(T).q);
		assert.deepEqual(h.rot, [0, 0, 0]);
	}
});

test('handheld : même graine = même prise, autre graine = autre prise', () => {
	const a = humanize(walking, 3.21, { seed: 4, duration: 10 });
	const b = humanize(walking, 3.21, { seed: 4, duration: 10 });
	const c = humanize(walking, 3.21, { seed: 5, duration: 10 });
	assert.deepEqual(a, b);
	assert.notDeepEqual(a.rot, c.rot);
});

test('handheld : immobile, la main reste discrète (quelques cm, quelques degrés)', () => {
	let maxD = 0;
	let maxR = 0;
	let moved = 0;
	for (let T = 0; T <= 20; T += 0.05) {
		const h = humanize(still, T, { amount: 100, duration: 20 });
		const d = Math.hypot(h.p[0] - 1, h.p[1] - 1.5, h.p[2] - 4);
		maxD = Math.max(maxD, d);
		maxR = Math.max(maxR, ...h.rot.map((r) => Math.abs(r * DEG)));
		moved += d;
		// la visée d'un trajet immobile ne dérive pas
		assert.ok(Math.hypot(h.q[0] - 1, h.q[1] - 1.5, h.q[2]) < 1e-9);
	}
	assert.ok(maxD < 0.06, `dérive ${maxD}`);
	assert.ok(maxR < 3, `rotation ${maxR}°`);
	assert.ok(moved > 0, 'la caméra vit');
});

test('handheld : sans saut d’une image à l’autre (30 i/s)', () => {
	let prev = humanize(walking, 0, { amount: 100, duration: 8 });
	for (let i = 1; i <= 240; i++) {
		const h = humanize(walking, i / 30, { amount: 100, duration: 8 });
		const d = Math.hypot(h.p[0] - prev.p[0], h.p[1] - prev.p[1], h.p[2] - prev.p[2]);
		assert.ok(d < 0.08, `saut de ${d} m à l’image ${i}`); // 1 m/s ≈ 3,3 cm par image
		for (let j = 0; j < 3; j++) assert.ok(Math.abs(h.rot[j] - prev.rot[j]) * DEG < 0.5);
		prev = h;
	}
});

test('handheld : en marchant, la caméra rebondit ; immobile, non', () => {
	// écart vertical autour de la moyenne, à graine égale
	const spread = (fn) => {
		const ys = [];
		for (let T = 2; T <= 6; T += 1 / 60) ys.push(humanize(fn, T, { amount: 100, duration: 8, seed: 2 }).p[1]);
		const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
		// les pas sont rapides (1,85 Hz) : on mesure la part rapide (écart à la moyenne glissante)
		let hi = 0;
		for (let i = 15; i < ys.length - 15; i++) {
			const local = ys.slice(i - 15, i + 16).reduce((a, b) => a + b, 0) / 31;
			hi = Math.max(hi, Math.abs(ys[i] - local));
		}
		return { mean, hi };
	};
	const w = spread(walking);
	const s = spread(still);
	assert.ok(w.hi > 0.008, `rebond ${w.hi}`);
	assert.ok(s.hi < 0.004, `immobile ${s.hi}`);
});

test('handheld : le corps suit le trajet (retard compensé)', () => {
	// au milieu d'une marche régulière, la caméra est au bon endroit à quelques cm près
	for (const T of [3, 4, 5]) {
		const h = humanize(walking, T, { amount: 50, duration: 8, seed: 3 });
		assert.ok(Math.abs(h.p[0] - walking(T).p[0]) < 0.35, `x ${h.p[0]} au lieu de ${T}`);
		assert.ok(Math.abs(h.q[0] - walking(T).q[0]) < 0.4, `visée ${h.q[0]} au lieu de ${T}`);
	}
	// après la fin, le trajet tient : la caméra se pose sur la dernière pose
	const end = humanize(walking, 8, { amount: 50, duration: 8, seed: 3 });
	assert.ok(Math.abs(end.q[0] - 8) < 0.3);
});

test('handheld : allure irrégulière, début et fin gardés, jamais en arrière', () => {
	const w = _warp(12, 60, 7);
	assert.equal(w(0), 0);
	assert.equal(w(12), 12);
	let prev = 0;
	let off = 0;
	for (let t = 0.01; t <= 12; t += 0.01) {
		const x = w(t);
		assert.ok(x > prev, `recul à ${t}`);
		off = Math.max(off, Math.abs(x - t));
		prev = x;
	}
	assert.ok(off > 0.05, 'le temps est bien déformé');
	assert.equal(_warp(Infinity, 60, 7)(5), 5);
});

test('handheld : objectif du téléphone (26 mm)', () => {
	assert.ok(Math.abs(phoneFov(16 / 9) - 41.1) < 0.3, String(phoneFov(16 / 9)));
	assert.ok(Math.abs(phoneFov(9 / 16) - 67.3) < 0.3, String(phoneFov(9 / 16)));
	assert.equal(phoneFov(NaN), phoneFov(16 / 9));
});

test('handheld : hauteur humaine, douce', () => {
	const floor = -0.1;
	assert.equal(humanHeight(1.4, floor), 1.4);
	assert.ok(humanHeight(5, floor) < floor + HUMAN_HIGH);
	assert.ok(humanHeight(5, floor) > humanHeight(3, floor));
	assert.ok(humanHeight(-3, floor) > floor + HUMAN_LOW);
	assert.equal(humanHeight(2, NaN), 2);
	// pente continue au raccord
	const e = 1e-4;
	const hi = floor + HUMAN_HIGH - 0.25;
	assert.ok(Math.abs((humanHeight(hi + e, floor) - humanHeight(hi - e, floor)) / (2 * e) - 1) < 1e-3);
});

test('handheld : réglé par mouvement, force retenue quand on coupe', () => {
	let h = normHand(null);
	assert.deepEqual(h, {});
	assert.equal(handFor(h, 'orbite'), 0);
	assert.equal(handForce(h, 'orbite'), HAND_DEFAULT);
	h = toggleHand(h, 'detail');
	assert.equal(handFor(h, 'detail'), HAND_DEFAULT);
	assert.equal(handFor(h, 'orbite'), 0); // les autres restent sur pied
	h = setHandForce(h, 'detail', 85);
	h = toggleHand(h, 'detail'); // coupé…
	assert.equal(handFor(h, 'detail'), 0);
	assert.equal(handForce(h, 'detail'), 85);
	h = toggleHand(h, 'detail'); // … rallumé : même force
	assert.equal(handFor(h, 'detail'), 85);
	assert.equal(handFor(setHandForce(h, 'perso', 999), 'perso'), 200);
	assert.equal(handFor(setHandForce(h, 'perso', 'x'), 'perso'), HAND_DEFAULT);
});

test('handheld : réglage validé, ancien réglage repris', () => {
	const ids = ['orbite', 'detail', 'grue', 'spirale', 'recul', 'perso'];
	assert.deepEqual(normHand({ orbite: 60, detail: -40, spirale: 0, inconnu: 50, grue: 'x', recul: 900 }, null, ids), { orbite: 60, detail: -40, recul: 200 });
	assert.deepEqual(normHand([1, 2], null, ids), {});
	const legacy = normHand(undefined, { handheld: true, handheldAmount: 70 }, ids);
	assert.equal(handFor(legacy, 'orbite'), 70);
	assert.equal(handFor(legacy, 'perso'), 70);
	assert.deepEqual(normHand(undefined, { handheld: false, handheldAmount: 70 }, ids), {});
});

test('handheld : fondu de force entre deux mouvements, sans saut', () => {
	const o = { seed: 3, duration: 10 };
	const at = (s) => humanizeBlend(walking, 4, { ...o, a: 0, b: 80, s });
	assert.deepEqual(at(0), humanize(walking, 4, { ...o, amount: 0 }));
	assert.deepEqual(at(1), humanize(walking, 4, { ...o, amount: 80 }));
	let prev = at(0);
	for (let i = 1; i <= 30; i++) {
		const h = at(i / 30);
		const d = Math.hypot(h.p[0] - prev.p[0], h.p[1] - prev.p[1], h.p[2] - prev.p[2]);
		assert.ok(d < 0.03, `saut de ${d} m`);
		prev = h;
	}
});
