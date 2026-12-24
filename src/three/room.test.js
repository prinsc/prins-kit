import test from 'node:test';
import assert from 'node:assert/strict';
import { roomAuto, roomBox, roomOutline, insideRoom, placeInRoom, placeToPercent, wallDistance, wallGaps, plinthProfile, WALL_GAP } from './room.js';

const near = (a, b, e = 1e-9, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} ≠ ${b}`);
const SHAPES = [0, 1, 25, 60, 100];

test('pièce : contient toujours l’objet, angles de droits à ronds', () => {
	assert.ok(roomAuto(0.1) >= 5 && roomAuto(3) > 10);
	assert.deepEqual(roomBox({ width: 6, depth: 4, round: 0 }), { hw: 3, hd: 2, r: 0 });
	assert.equal(roomBox({ width: 6, depth: 4, round: 100 }).r, 2);
	assert.equal(roomBox({ width: 4, depth: 4, round: 0.5 }).r, 0, 'un arrondi invisible est un angle droit');
	assert.ok(roomBox({ width: 0.2, depth: 0.2 }, 1).hw > 1);
});

test('plan : fermé, normales vers l’intérieur, longueur juste, sens constant', () => {
	for (const round of SHAPES) {
		const b = roomBox({ width: 6, depth: 4, round });
		const o = roomOutline(b);
		const a = o[0];
		const z = o[o.length - 1];
		near(a.x, z.x, 1e-9, 'fermé x');
		near(a.z, z.z, 1e-9, 'fermé z');
		near(z.s, 2 * (6 + 4) - 8 * b.r + 2 * Math.PI * b.r, 0.02, `périmètre (${round})`);
		let area = 0;
		for (let i = 0; i < o.length; i++) {
			const p = o[i];
			near(Math.hypot(p.nx, p.nz), 1, 1e-9, 'normale');
			assert.ok(p.x * p.nx + p.z * p.nz < 0, 'normale vers le centre');
			// un cran vers l'intérieur : dans la pièce, à la bonne distance des deux murs d'un angle
			near(wallDistance(b, p.x + p.ox * 0.02, p.z + p.oz * 0.02), 0.02, 1e-6, 'onglet');
			if (i) {
				assert.ok(p.s >= o[i - 1].s);
				area += o[i - 1].x * p.z - p.x * o[i - 1].z;
			}
		}
		assert.ok(area < 0, 'même sens pour toutes les formes');
	}
});

test('place : jamais dans un mur, contre lui à 100 %, au centre à 0', () => {
	const foot = [0.4, 0.7];
	for (const round of SHAPES) {
		const b = roomBox({ width: 6, depth: 4, round }, 0.7);
		assert.deepEqual(placeInRoom(b, 0, 0, foot).map((v) => v + 0), [0, 0]);
		for (const x of [-100, -40, 0, 70, 100])
			for (const z of [-100, -30, 0, 100]) {
				const p = placeInRoom(b, x, z, foot);
				for (const sx of [-1, 1]) for (const sz of [-1, 1]) assert.ok(wallDistance(b, p[0] + sx * foot[0], p[1] + sz * foot[1]) > WALL_GAP - 1e-4, `${round} ${x} ${z}`);
			}
		const g = wallGaps(b, placeInRoom(b, 0, -100, foot), foot);
		assert.ok(g.back < (round < 30 ? 0.06 : 0.4), `contre le fond : ${g.back}`);
		assert.ok(g.front > 1);
	}
	const b = roomBox({ width: 6, depth: 4, round: 0 });
	const g = wallGaps(b, [1, -0.5], foot);
	near(g.left, 3.6);
	near(g.right, 1.6);
	near(g.back, 0.8);
	near(g.front, 1.8);
	assert.deepEqual(placeToPercent(b, ...placeInRoom(b, -35, 80, foot), foot), [-35, 80]);
	assert.deepEqual(placeToPercent(b, 99, -99, foot), [100, -100]);
});

test('point ramené dans la pièce', () => {
	const b = roomBox({ width: 6, depth: 6, round: 100 });
	const p = insideRoom(b, 10, 10, 0.5);
	near(Math.hypot(...p), 2.5);
	assert.deepEqual(insideRoom(b, 0.3, -0.2, 0.5), [0.3, -0.2]);
	near(wallDistance(b, 0, 0), 3);
	assert.ok(wallDistance(b, 4, 0) < 0);
});

test('plinthe : du sol au mur, à la bonne hauteur et à la bonne épaisseur', () => {
	for (const id of ['droite', 'arrondie', 'chanfrein', 'moulure']) {
		const p = plinthProfile(id, 0.08, 0.015);
		assert.deepEqual(p[0], [0.015, 0]);
		assert.equal(p.at(-1)[0], 0);
		near(Math.max(...p.map((q) => q[1])), 0.08);
		for (let i = 1; i < p.length; i++) assert.ok(p[i][1] >= p[i - 1][1] - 1e-12 && p[i][0] <= p[i - 1][0] + 1e-12, `${id} : jamais de contre-dépouille`);
	}
});
