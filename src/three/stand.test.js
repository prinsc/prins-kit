import test from 'node:test';
import assert from 'node:assert/strict';
import { STAND_EDGES, edgeIcon, edgeProfile, edgeSize, standGeometry, standOutline } from './stand.js';

const SHAPES = [
	{ round: true, hw: 0.4, hd: 0.4 },
	{ round: true, hw: 0.6, hd: 0.25 },
	{ round: false, hw: 0.4, hd: 0.4 },
	{ round: false, hw: 0.5, hd: 0.2, corner: 0.06 },
	{ round: false, hw: 0.3, hd: 0.3, corner: 0.3 }
];

test('profil : du dessus au flanc, normales de longueur 1', () => {
	for (const k of STAND_EDGES) {
		const runs = edgeProfile(k, 0.05);
		const first = runs[0][0];
		const last = runs.at(-1).at(-1);
		assert.ok(Math.abs(first.t - 0.05) < 1e-9 && Math.abs(first.y) < 1e-9, k);
		assert.ok(Math.abs(last.t) < 1e-9 && Math.abs(last.y + 0.05) < 1e-9, k);
		for (const p of runs.flat()) assert.ok(Math.abs(Math.hypot(p.nt, p.ny) - 1) < 1e-9 && p.t > -1e-9 && p.y < 1e-9, k);
	}
	assert.deepEqual(edgeProfile('arrondi', 0), []);
});

test('taille du bord : jamais plus que le socle n’en porte', () => {
	const o = { hw: 0.4, hd: 0.2, h: 0.1 };
	assert.equal(edgeSize({ ...o, edge: 'droit', size: 0.05 }), 0.006);
	assert.ok(edgeSize({ ...o, edge: 'arrondi', size: 5 }) <= 0.092 + 1e-9);
	assert.ok(edgeSize({ ...o, edge: 'arrondi', size: 5, both: true }) <= 0.048 + 1e-9);
	assert.ok(Math.abs(edgeSize({ ...o, edge: 'arrondi' }) - 0.03) < 1e-9, 'automatique : un tiers de la hauteur');
	assert.ok(edgeSize({ hw: 0.02, hd: 0.02, h: 1, edge: 'biseau', size: 0.5 }) <= 0.012 + 1e-9);
});

test('contour : fermé, même nombre de points à chaque niveau, jamais croisé', () => {
	for (const s of SHAPES) {
		const n = standOutline(s).length;
		for (const t of [0, 0.02, 0.1]) {
			const o = standOutline(s, t);
			assert.equal(o.length, n);
			assert.ok(Math.hypot(o[0].x - o.at(-1).x, o[0].z - o.at(-1).z) < 1e-9);
			for (const p of o) assert.ok(Math.abs(p.x) <= s.hw - Math.min(t, 0.09) + 1e-6 && Math.abs(Math.hypot(p.nx, p.nz) - 1) < 1e-9);
			let area = 0;
			for (let i = 1; i < o.length; i++) area += o[i - 1].x * o[i].z - o[i].x * o[i - 1].z;
			assert.ok(area < 0, 'toujours le même sens');
		}
	}
});

test('socle : fermé, faces tournées vers l’extérieur, volume juste, tous les bords et toutes les formes', () => {
	const sub = (p, a, b) => [p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2]];
	const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
	for (const s of SHAPES)
		for (const edge of STAND_EDGES)
			for (const both of [false, true]) {
				const g = standGeometry({ ...s, h: 0.2, edge, size: 0.06, both });
				const p = g.position;
				let vol = 0;
				let bad = 0;
				let lo = 0;
				for (let i = 0; i < g.index.length; i += 3) {
					const [a, b, c] = [g.index[i], g.index[i + 1], g.index[i + 2]];
					const n = cross(sub(p, b, a), sub(p, c, a));
					const l = Math.hypot(...n);
					vol += (p[3 * a] * (p[3 * b + 1] * p[3 * c + 2] - p[3 * b + 2] * p[3 * c + 1]) + p[3 * a + 1] * (p[3 * b + 2] * p[3 * c] - p[3 * b] * p[3 * c + 2]) + p[3 * a + 2] * (p[3 * b] * p[3 * c + 1] - p[3 * b + 1] * p[3 * c])) / 6;
					if (l < 1e-9) continue;
					for (const k of [a, b, c]) if ((n[0] * g.normal[3 * k] + n[1] * g.normal[3 * k + 1] + n[2] * g.normal[3 * k + 2]) / l < 0.5) bad++;
				}
				for (let i = 1; i < p.length; i += 3) lo = Math.min(lo, p[i]);
				const name = `${edge} ${both} ${JSON.stringify(s)}`;
				assert.equal(bad, 0, name);
				assert.ok(Math.abs(lo + 0.2) < 1e-6, name);
				const full = s.round ? Math.PI * s.hw * s.hd * 0.2 : 4 * s.hw * s.hd * 0.2;
				assert.ok(vol > full * 0.6 && vol < full * 1.0001, `${name} : ${vol} / ${full}`);
				assert.ok(p.every(Number.isFinite) && g.uv.every(Number.isFinite));
			}
});

test('vignettes des bords : toutes différentes', () => {
	const d = STAND_EDGES.map((k) => edgeIcon(k));
	assert.equal(new Set(d).size, d.length);
	for (const s of d) assert.match(s, /^M0 [\d.]+L.*Z$/);
});
