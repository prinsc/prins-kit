import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normShot, evalShot, fitShot, shotError, keyAt, setKey, moveKey, deleteKey, updateKey, retimeShot, SHOT_MAX_KEYS } from './shot.js';

const K = (u, x, f = 32) => ({ u, p: [x, 1.5, 5], q: [x, 1.2, 0], f });
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

test('normShot : trié, nettoyé, unique ; null sans clé valable', () => {
	assert.equal(normShot(null), null);
	assert.equal(normShot({ keys: [] }), null);
	assert.equal(normShot({ keys: [{ u: 0.5, p: [0, 0], q: [0, 0, 0] }] }), null);
	const s = normShot({ interp: 'bizarre', keys: [K(0.8, 2), { u: 'x' }, K(-1, 0, 500), K(0.80001, 3), null, K(0.3, 1)] });
	assert.equal(s.interp, 'smooth');
	assert.deepEqual(s.keys.map((k) => k.u), [0, 0.3, 0.80001]); // deux clés à moins de SHOT_EPS : une seule (instants gardés au millionième)
	assert.equal(s.keys[0].f, 110); // angle borné
	assert.equal(s.keys[2].p[0], 3); // même instant : la dernière l'emporte
	assert.equal(normShot({ interp: 'linear', keys: [K(0, 0)] }).interp, 'linear');
	assert.equal(normShot({ keys: Array.from({ length: 200 }, (_, i) => K(i / 200, i)) }).keys.length, SHOT_MAX_KEYS);
});

test('evalShot : passe par les clés, tient la pose avant la première et après la dernière', () => {
	const s = normShot({ keys: [K(0.2, 0), K(0.5, 4, 40), K(0.9, 1)] });
	for (const k of s.keys) {
		const e = evalShot(s, k.u);
		assert.deepEqual(e.p, k.p);
		assert.deepEqual(e.q, k.q);
		near(e.f, k.f);
	}
	assert.deepEqual(evalShot(s, 0).p, s.keys[0].p);
	assert.deepEqual(evalShot(s, 1).p, s.keys[2].p);
	assert.equal(evalShot(null, 0.5), null);
	assert.deepEqual(evalShot(normShot({ keys: [K(0.4, 7)] }), 0.9).p, [7, 1.5, 5]);
});

test('lissé : départ et arrivée adoucis, milieu symétrique ; linéaire : vitesse constante', () => {
	const s = normShot({ keys: [K(0, 0), K(1, 10)] });
	near(evalShot(s, 0.5).p[0], 5);
	assert.ok(evalShot(s, 0.1).p[0] < 1, 'départ adouci'); // smoothstep(0,1) : 0,28
	assert.ok(evalShot(s, 0.9).p[0] > 9, 'arrivée adoucie');
	const l = { ...s, interp: 'linear' };
	near(evalShot(l, 0.1).p[0], 1);
	near(evalShot(l, 0.73).p[0], 7.3);
	// vitesse continue à une clé du milieu (pas d'à-coup)
	const m = normShot({ keys: [K(0, 0), K(0.4, 4), K(1, 10)] });
	const v = (u, h = 1e-5) => (evalShot(m, u + h).p[0] - evalShot(m, u - h).p[0]) / (2 * h);
	near(v(0.4 - 1e-3), v(0.4 + 1e-3), 0.05);
});

test('deux clés identiques : la caméra tient le plan entre elles', () => {
	const s = normShot({ keys: [K(0, 0), K(0.4, 5), K(0.6, 5), K(1, 0)] });
	for (const u of [0.42, 0.5, 0.58]) near(evalShot(s, u).p[0], 5, 1e-9);
});

test('fitShot : une ligne droite garde deux clés ; un arc tient la tolérance', () => {
	const line = (u) => ({ p: [-0.2 + 4 * u, 0.6 + 1.2 * u, 0.4], q: [2.6, 0.6 + 1.2 * u, 0.06], f: 32 });
	const a = fitShot(line, { tol: 0.03 });
	assert.equal(a.keys.length, 2);
	assert.deepEqual(a.keys[0].p, [-0.2, 0.6, 0.4]);
	// orbite de 63° à 6 m : arc
	const arc = (u) => {
		const t = -0.55 + 1.1 * u;
		return { p: [2.4 + Math.sin(t) * 6, 1.4, Math.cos(t) * 6], q: [2.4, 1.2, 0.07], f: 32 };
	};
	const tol = 0.06;
	const b = fitShot(arc, { tol, maxKeys: 8 });
	assert.ok(b.keys.length >= 3 && b.keys.length <= 8, `${b.keys.length} clés`);
	// écart géométrique tenu : chaque point du vrai trajet est près du trajet des clés
	const dense = Array.from({ length: 401 }, (_, j) => evalShot(b, j / 400).p);
	for (let j = 0; j <= 48; j++) {
		const p = arc(j / 48).p;
		const d = Math.min(...dense.map((x) => Math.hypot(x[0] - p[0], x[1] - p[1], x[2] - p[2])));
		assert.ok(d <= tol + 1e-6, `écart ${d}`);
	}
	// le rythme reste proche (pas d'aller-retour) : écart au même instant borné
	assert.ok(shotError(b, arc) < 1.2);
});

test('clés : poser, remplacer, déplacer sans dépasser les voisines, supprimer, modifier', () => {
	let s = normShot({ keys: [K(0, 0), K(1, 10)] });
	let r = setKey(s, K(0.5, 3));
	assert.equal(r.index, 1);
	assert.equal(r.shot.keys.length, 3);
	r = setKey(r.shot, K(0.50004, 9), 1e-3); // même instant : remplacée, instant gardé
	assert.equal(r.shot.keys.length, 3);
	assert.equal(r.shot.keys[1].p[0], 9);
	assert.equal(r.shot.keys[1].u, 0.5);
	s = moveKey(r.shot, 1, 2);
	assert.ok(s.keys[1].u < 1 && s.keys[1].u > 0.99);
	s = moveKey(s, 1, -3);
	assert.ok(s.keys[1].u > 0 && s.keys[1].u < 0.01);
	assert.equal(keyAt(s, s.keys[1].u), 1);
	assert.equal(keyAt(s, 0.5), -1);
	s = updateKey(s, 2, { p: [1, 2, 3], u: 0.2 });
	assert.deepEqual(s.keys[2].p, [1, 2, 3]);
	assert.equal(s.keys[2].u, 1); // l'instant ne bouge pas
	s = deleteKey(s, 0);
	assert.equal(s.keys.length, 2);
	s = deleteKey(deleteKey(s, 0), 0);
	assert.equal(s.keys.length, 1); // la dernière reste
});

import { moveKeys, offsetKeys, setKeysField, keyField, deleteKeys, rescaleShot, moveToFile, moveFromFile } from './shot.js';

test('plusieurs clés : le groupe glisse dans le temps sans passer une voisine non choisie', () => {
	const s = normShot({ keys: [K(0, 0), K(0.2, 1), K(0.3, 2), K(0.6, 3), K(1, 4)] });
	const a = moveKeys(s, [1, 2], 0.5); // bloqué par la clé 3 (0,6) : 0,3 + d ≤ 0,599
	assert.ok(Math.abs(a.keys[2].u - 0.599) < 1e-9);
	assert.ok(Math.abs(a.keys[2].u - a.keys[1].u - 0.1) < 1e-9, 'écart gardé');
	const b = moveKeys(s, [1, 2], -1); // bloqué par la clé 0
	assert.ok(Math.abs(b.keys[1].u - 0.001) < 1e-9);
	const c = moveKeys(s, [0, 4], 0.3); // la première ne passe pas 0... et la dernière pas 1 : rien
	assert.deepEqual(c.keys.map((k) => k.u), s.keys.map((k) => k.u));
	const d = moveKeys(s, [1, 3], 0.05); // deux clés séparées : même décalage
	assert.deepEqual(d.keys.map((k) => k.u), [0, 0.25, 0.3, 0.65, 1]);
});

test('plusieurs clés : même décalage, même valeur, suppression (il en reste une)', () => {
	const s = normShot({ keys: [K(0, 0), K(0.5, 1, 40), K(1, 2)] });
	const o = offsetKeys(s, [0, 2], 'q', [0, 0.5, 0]);
	assert.equal(o.keys[0].q[1], 1.7);
	assert.equal(o.keys[1].q[1], 1.2); // pas choisie
	assert.equal(o.keys[2].q[1], 1.7);
	const v = setKeysField(s, [0, 1], 'py', 1.6);
	assert.deepEqual(v.keys.map((k) => k.p[1]), [1.6, 1.6, 1.5]);
	const f = setKeysField(s, [0, 1, 2], 'f', 24);
	assert.deepEqual(f.keys.map((k) => keyField(k, 'f')), [24, 24, 24]);
	assert.equal(keyField(s.keys[1], 'qz'), 0);
	assert.equal(deleteKeys(s, [0, 2]).keys.length, 1);
	assert.equal(deleteKeys(s, [0, 1, 2]).keys.length, 1);
});

test('mouvement enregistré : adapté à un autre mur, fichier relu', () => {
	const s = normShot({ keys: [{ u: 0, p: [2.4, 1.2, 5], q: [2.4, 1.2, 0], f: 30 }, { u: 1, p: [0, 0, 2], q: [4.8, 2.4, 0], f: 30 }] });
	const r = rescaleShot(s, { W: 4.8, H: 2.4 }, { W: 9.6, H: 3 });
	assert.deepEqual(r.keys[0].p, [4.8, 1.5, 10]); // centre → centre, recul ×2
	assert.deepEqual(r.keys[1].q, [9.6, 3.9, 0]);
	assert.equal(rescaleShot(s, null, { W: 1, H: 1 }), s);
	const back = moveFromFile(moveToFile({ name: 'Rasant gauche', shot: s, wall: { W: 4.8, H: 2.4 }, duration: 9 }));
	assert.equal(back.name, 'Rasant gauche');
	assert.equal(back.duration, 9);
	assert.deepEqual(back.shot, s);
	assert.throws(() => moveFromFile('{"format":"autre"}'));
	assert.throws(() => moveFromFile('pas du json'));
});

import { pasteKeys, duplicateAt } from './shot.js';

test('dupliquer : à la tête de lecture si elle est libre, sinon juste après (ou avant) le groupe', () => {
	const s = normShot({ keys: [K(0, 0), K(0.5, 5), K(1, 9)] });
	assert.equal(duplicateAt(s, [1], 0.3, 0.1), 0.3); // tête libre
	assert.equal(duplicateAt(s, [1], 0.5, 0.1), 0.6); // tête sur la clé : 0,1 plus loin
	assert.equal(duplicateAt(s, [1], 0.5, 0.4), 0.75); // la suivante est plus près : à mi-chemin
	assert.equal(duplicateAt(s, [2], 1, 0.1), 0.9); // plus de place après : juste avant
	assert.equal(duplicateAt(s, [], 0.5, 0.1), null);
});

test('coller : écarts gardés, une clé au même instant remplacée, rangs des copies', () => {
	const s = normShot({ keys: [K(0, 0), K(0.2, 2), K(0.4, 4), K(1, 9)] });
	const r = pasteKeys(s, [s.keys[1], s.keys[2]], 0.6);
	assert.deepEqual(r.shot.keys.map((k) => k.u), [0, 0.2, 0.4, 0.6, 0.8, 1]);
	assert.deepEqual(r.index, [3, 4]);
	assert.equal(r.shot.keys[3].p[0], 2);
	const over = pasteKeys(s, [s.keys[1]], 1); // sur la dernière : elle est remplacée
	assert.equal(over.shot.keys.length, 4);
	assert.equal(over.shot.keys[3].p[0], 2);
	const out = pasteKeys(s, [s.keys[1], s.keys[2]], 0.9); // la seconde sortirait : laissée
	assert.deepEqual(out.index.length, 1);
	assert.equal(pasteKeys(s, [], 0.5), null);
});

test('retimeShot : chaque clé garde son instant en secondes ; plus court = coupé, plus long = la caméra attend', () => {
	const sec = (s, d) => s.keys.map((k) => Math.round(k.u * d * 1000) / 1000);
	// 12 s, clés à 0, 3, 6 et 9 s : passé à 9 s, la dernière reste à 9 s (au bout)
	const s12 = normShot({ keys: [K(0, 0), K(0.25, 1), K(0.5, 2), K(0.75, 3)] });
	const s9 = retimeShot(s12, 12, 9);
	assert.deepEqual(sec(s9, 9), [0, 3, 6, 9]);
	for (const t of [0, 1.5, 4, 7.2, 9]) near(evalShot(s9, t / 9).p[0], evalShot(s12, t / 12).p[0], 1e-3);
	// plus long : mêmes instants, puis la caméra reste sur la dernière clé
	const s15 = retimeShot(s12, 12, 15);
	assert.deepEqual(sec(s15, 15), [0, 3, 6, 9]);
	assert.deepEqual(evalShot(s15, 14 / 15).p, s12.keys[3].p);
	// plus court qu'une clé : coupé là où était la caméra, les clés d'après tombent
	const s5 = retimeShot(s12, 12, 5);
	assert.deepEqual(sec(s5, 5), [0, 3, 5]);
	const cut = evalShot(s12, 5 / 12);
	near(s5.keys[2].p[0], cut.p[0], 1e-3);
	near(s5.keys[2].f, cut.f, 1e-2);
	// une clé pile au bout : rien à ajouter
	assert.deepEqual(sec(retimeShot(s12, 12, 6), 6), [0, 3, 6]);
	// aller-retour sans coupe : le même plan
	assert.deepEqual(retimeShot(retimeShot(s12, 12, 20), 20, 12), s12);
	assert.equal(retimeShot(null, 12, 9), null);
	assert.deepEqual(retimeShot(s12, 12, 12), s12);
});
