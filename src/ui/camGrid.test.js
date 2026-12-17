import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camGridShapes, CAM_GRIDS } from './camGrid.js';

test('quadrillage : tracés dans le cadre, croix au centre, rien pour « aucun »', () => {
	const box = { w: 800, h: 450 };
	assert.deepEqual(camGridShapes('none', box), { L: [], R: [] });
	assert.deepEqual(camGridShapes('thirds', null), { L: [], R: [] });
	for (const k of CAM_GRIDS.slice(1)) {
		const { L, R } = camGridShapes(k, box, k === 'safe');
		for (const l of L) for (const c of [l.x1, l.y1, l.x2, l.y2]) assert.ok(c >= 0 && c <= 100, k);
		for (const r of R) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 100 && r.y + r.h <= 100, k);
		assert.ok(L.length + R.length > 0, k);
	}
	// la croix fait 18 px dans les deux sens
	const cross = camGridShapes('thirds', box).L.slice(-2);
	assert.ok(Math.abs(((cross[0].x2 - cross[0].x1) / 100) * box.w - 18) < 1e-9);
	assert.ok(Math.abs(((cross[1].y2 - cross[1].y1) / 100) * box.h - 18) < 1e-9);
});
