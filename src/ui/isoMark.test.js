// Symbole en isométrie (kit 0.15.0) : faces visibles, trous, arrondis, boîte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isoExtrude, isoPoint, arcPoints } from './isoMark.js';

const M = 12;
const mod = (pts) => pts.map(([u, v]) => [u * M, v * M]);
// le S de SlatShape : deux pièces en L, contours sans arrondi
const S = {
	top: mod([[0, 0], [17, 0], [17, 4], [8, 4], [8, 8], [0, 8]]),
	bottom: mod([[9, 8], [17, 8], [17, 16], [0, 16], [0, 12], [9, 12]])
};

test('largeur vers la droite et le haut, épaisseur vers le haut-gauche, hauteur verticale', () => {
	const [x0, y0] = isoPoint(0, 0);
	const [x1, y1] = isoPoint(10, 0);
	const [xb, yb] = isoPoint(0, 0, 5);
	assert.ok(x1 > x0 && y1 < y0);
	assert.ok(xb < x0 && yb < y0);
	assert.equal(isoPoint(0, 16)[1] - y0, 16);
});

test('flancs vus : ceux tournés vers le haut et vers la gauche, la face avant en dernier', () => {
	const g = isoExtrude(
		[
			{ name: 'bottom', rings: [S.bottom] },
			{ name: 'top', rings: [S.top], lift: 36 }
		],
		{ depth: 30 }
	);
	const kinds = (p) => p.faces.map((f) => f.kind).sort();
	assert.deepEqual(kinds(g.pieces[0]), ['front', 'side', 'side', 'top', 'top']);
	assert.deepEqual(kinds(g.pieces[1]), ['front', 'side', 'top']);
	for (const p of g.pieces) assert.equal(p.faces.at(-1).kind, 'front');
	// bords droits : une teinte par face, pas de découpe en segments
	assert.ok(g.pieces.every((p) => p.faces.every((f) => !f.fills)));
	assert.equal(g.pieces[1].lift, 36);
});

test("un trou : on voit son flanc du bas et son flanc droit ; un arrondi et son raccord forment UNE face", () => {
	// bloc 100 × 60, coin haut-droit arrondi (rayon 14), trou 30..70 × 20..40
	const outer = [[0, 0], [86, 0], ...arcPoints(86, 14, 14, -Math.PI / 2, 0), [100, 60], [0, 60]];
	const hole = [[30, 20], [70, 20], [70, 40], [30, 40]];
	const g = isoExtrude([{ name: 'b', rings: [outer, hole] }], { depth: 20 });
	const f = g.pieces[0].faces;
	assert.equal(f.at(-1).kind, 'front');
	assert.equal(f.at(-1).d.match(/M/g).length, 2, 'la face avant porte le trou');
	// extérieur : dessus (avec la moitié haute de l'arrondi) + flanc gauche ; trou : bas (dessus) + droit (flanc)
	assert.deepEqual(f.slice(0, -1).map((x) => x.kind).sort(), ['side', 'side', 'top', 'top']);
	const round = f.find((x) => x.fills);
	assert.ok(round, "l'arrondi garde une teinte par segment");
	assert.equal(round.fills.length, 1 + 4, 'le bord droit et la moitié de l arrondi tournée vers le haut');
	assert.equal(round.fills[0].shade, 0, 'le bord droit : la teinte du dessus');
	// coin haut-GAUCHE arrondi : la teinte passe du dessus au flanc gauche le long de l'arrondi
	const left = [[0, 60], [0, 14], ...arcPoints(14, 14, 14, Math.PI, 1.5 * Math.PI), [100, 0], [100, 60]];
	const lf = isoExtrude([{ name: 'l', rings: [left] }]).pieces[0].faces.find((x) => x.fills);
	const sh = lf.fills.map((s) => s.shade);
	assert.ok(sh.every((v, i) => i === 0 || v < sh[i - 1]), `teintes ${sh}`);
	assert.equal(sh[0], 1);
	assert.equal(sh.at(-1), 0);
});

test('la boîte contient tout, pièce levée comprise', () => {
	const g = isoExtrude(
		[
			{ name: 'bottom', rings: [S.bottom] },
			{ name: 'top', rings: [S.top], lift: 36 }
		],
		{ depth: 30, pad: 0 }
	);
	const [x0, y0, x1, y1] = g.box;
	for (const p of g.pieces) {
		for (const f of p.faces) {
			for (const m of f.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) {
				const x = +m[1];
				const y = +m[2] - p.lift;
				assert.ok(x >= x0 - 0.01 && x <= x1 + 0.01 && y >= y0 - 0.01 && +m[2] <= y1 + 0.01, `${x} ${y} hors de la boîte`);
			}
		}
	}
});
