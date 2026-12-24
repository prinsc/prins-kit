import test from 'node:test';
import assert from 'node:assert/strict';
import { upAngles, upPlaces } from './upLights.js';

test('spots au sol : bien répartis, les premiers devant', () => {
	for (let n = 1; n <= 6; n++) {
		const a = upAngles(n).map((x) => ((x % 360) + 360) % 360);
		assert.equal(a.length, n);
		assert.equal(new Set(a.map((x) => x.toFixed(3))).size, n);
		assert.ok(Math.cos((a[0] * Math.PI) / 180) > 0, `${n} : le premier est devant`);
	}
	assert.deepEqual(upAngles(2, 90), [45, 135]);
});

test('spots au sol : hors du socle, dans la pièce', () => {
	const foot = [0.4, 0.4];
	for (const p of upPlaces({ n: 4, r: 1, foot })) assert.ok(Math.abs(Math.hypot(p.x, p.z) - 1) < 1e-9);
	// contre un mur du fond : aucun derrière lui, aucun sous le socle
	const keep = (x, z) => [x, Math.max(z, -0.3)];
	for (const p of upPlaces({ n: 3, r: 1, foot, keep })) {
		assert.ok(p.z >= -0.3);
		assert.ok(Math.abs(p.x) >= 0.5 - 1e-9 || Math.abs(p.z) >= 0.5 - 1e-9);
	}
});
