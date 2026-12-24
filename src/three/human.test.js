import { test } from 'node:test';
import assert from 'node:assert/strict';
import { humanOutline, outlineArea, humanSpot, HUMAN_REF } from './human.js';

test('silhouette : fermée, sens trigonométrique, à la bonne taille, pieds au sol', () => {
	for (const h of [HUMAN_REF, 1600, 1950]) {
		const pts = humanOutline(h);
		assert.ok(pts.length > 100);
		assert.ok(outlineArea(pts) > 0, 'sens trigonométrique (ExtrudeGeometry)');
		const ys = pts.map((p) => p[1]);
		assert.ok(Math.abs(Math.max(...ys) - h) < 1e-6, 'haut du crâne = la taille');
		assert.ok(Math.abs(Math.min(...ys)) < 1e-6, 'pieds à y = 0');
		for (const [x, y] of pts) assert.ok(Number.isFinite(x) && Number.isFinite(y));
	}
});

test('silhouette : symétrique, proportions d’un adulte', () => {
	const pts = humanOutline(HUMAN_REF);
	const xs = pts.map((p) => p[0]);
	assert.ok(Math.abs(Math.max(...xs) + Math.min(...xs)) < 1e-6, 'symétrique autour de x = 0');
	const width = Math.max(...xs) - Math.min(...xs);
	// un adulte bras le long du corps : 40 à 60 cm de large pour 1,75 m
	assert.ok(width > 400 && width < 600, `largeur ${width}`);
	// surface d'une silhouette de face ≈ 0,4 à 0,6 m²
	const a = outlineArea(pts) / 1e6;
	assert.ok(a > 0.35 && a < 0.65, `surface ${a}`);
	// l'échelle suit la taille (aire ∝ h²)
	const k = outlineArea(humanOutline(HUMAN_REF * 1.1)) / outlineArea(pts);
	assert.ok(Math.abs(k - 1.21) < 1e-6);
});

test('silhouette : aucun côté ne se croise', () => {
	const pts = humanOutline(HUMAN_REF, 3);
	const n = pts.length;
	const cross = (a, b, c, d) => {
		const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
		return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
	};
	for (let i = 0; i < n; i++)
		for (let j = i + 2; j < n; j++) {
			if (i === 0 && j === n - 1) continue;
			assert.ok(!cross(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n]), `côtés ${i} et ${j}`);
		}
});

test('silhouette : à côté de l’objet, jamais dedans, tournée vers lui', () => {
	const box = { min: { x: -0.4, z: -0.6 }, max: { x: 0.3, z: 0.8 } };
	const l = humanSpot(box, 'left', 0.5, 0.27);
	const r = humanSpot(box, 'right', 0.5, 0.27);
	assert.ok(l.x + 0.27 <= box.min.x - 0.5 + 1e-9, 'à gauche : le bras à 50 cm du flanc au moins');
	assert.ok(r.x - 0.27 >= box.max.x + 0.5 - 1e-9, 'à droite : pareil');
	assert.ok(l.ry > 0 && r.ry < 0, 'tournée vers l’objet');
	assert.equal(l.z, r.z);
});
