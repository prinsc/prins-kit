// Un symbole en ISOMÉTRIE, extrudé (kit 0.15.0, 2026-12-20 ; moteur sorti de `isoLogo.js` de SlatShape pour servir aussi
// au B de Blondel). Le symbole est DEBOUT sur la face droite d'un cube isométrique : sa largeur monte vers la droite, sa
// hauteur reste verticale, son épaisseur recule vers le haut-gauche de l'écran. Chaque pièce = un ou plusieurs contours
// (le premier, l'extérieur ; les suivants, des trous ; un arrondi = une suite de petits segments), en unités du dessin,
// y vers le bas. On voit la face avant et les flancs tournés vers le HAUT ou vers la GAUCHE (le spectateur est en haut à
// gauche, devant) ; les autres flancs sont cachés. Des flancs qui se suivent sans angle vif (un arrondi, son raccord avec
// le bord droit) forment UNE face, tracée d'un seul trait, chaque segment gardant sa teinte (`fills`).
// Pur (ni DOM ni Svelte) : `IsoMark.svelte` dessine et anime.

const C = Math.cos(Math.PI / 6);
const SMOOTH = Math.cos((30 * Math.PI) / 180); // deux flancs à moins de 30° l'un de l'autre = une même face

/** Point (u, v) du plan avant, reculé de d → écran (y vers le bas). */
export const isoPoint = (u, v, d = 0) => [(u - d) * C, v - (u + d) / 2];

const r = (v) => Math.round(v * 100) / 100;
const pt = (u, v, d) => isoPoint(u, v, d).map(r).join(' ');
const poly = (q) => 'M' + q.map(([u, v, d]) => pt(u, v, d)).join('L') + 'Z';

/** Le point (x, y) est-il dans la pièce ? (parité des traversées, trous compris) */
function inside(rings, x, y) {
	let k = false;
	for (const pts of rings) {
		for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
			const [xi, yi] = pts[i];
			const [xj, yj] = pts[j];
			if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) k = !k;
		}
	}
	return k;
}

/** Flancs visibles d'un contour, regroupés en faces. */
function sides(rings, pts, depth) {
	const n = pts.length;
	const edges = pts.map(([u1, v1], k) => {
		const [u2, v2] = pts[(k + 1) % n];
		const len = Math.hypot(u2 - u1, v2 - v1) || 1;
		// normale sortante : la perpendiculaire qui ne rentre pas dans la pièce
		let nu = (v2 - v1) / len;
		let nv = -(u2 - u1) / len;
		const e = Math.min(0.01, len / 4);
		if (inside(rings, (u1 + u2) / 2 + nu * e, (v1 + v2) / 2 + nv * e)) [nu, nv] = [-nu, -nv];
		// tournée vers le spectateur (vers -u ou -v) ; teinte : 0 = dessus, 1 = flanc gauche
		const seen = nu + nv < -1e-6;
		const shade = Math.min(1, Math.max(0, Math.atan2(-nu, -nv) / (Math.PI / 2)));
		return { a: [u1, v1], b: [u2, v2], du: (u2 - u1) / len, dv: (v2 - v1) / len, seen, shade };
	});
	// départ du parcours sur un flanc caché ou un angle vif : une face ne se coupe pas en deux au bout du tableau
	const smooth = (p, q) => p.du * q.du + p.dv * q.dv >= SMOOTH;
	let s = edges.findIndex((e, k) => !e.seen || !smooth(edges[(k - 1 + n) % n], e));
	if (s < 0) s = 0;
	const faces = [];
	let cur = null;
	for (let i = 0; i < n; i++) {
		const e = edges[(s + i) % n];
		if (!e.seen) {
			cur = null;
			continue;
		}
		if (!cur || !smooth(cur.at(-1), e)) faces.push((cur = []));
		cur.push(e);
	}
	return faces.map((run) => {
		const front = [run[0].a, ...run.map((e) => e.b)];
		const d = poly([...front.map(([u, v]) => [u, v, 0]), ...[...front].reverse().map(([u, v]) => [u, v, depth])]);
		const shade = run.reduce((t, e) => t + e.shade, 0) / run.length;
		const face = { kind: shade < 0.5 ? 'top' : 'side', d };
		if (run.length > 1 || (run[0].shade > 0 && run[0].shade < 1)) {
			face.fills = run.map((e) => ({ d: poly([[...e.a, 0], [...e.b, 0], [...e.b, depth], [...e.a, depth]]), shade: r(e.shade) }));
		}
		return face;
	});
}

/**
 * Faces visibles de chaque pièce, dans l'ordre où les peindre : les pièces dans l'ordre donné (une pièce peinte après
 * cache les précédentes, jamais l'inverse : la pièce du bas d'abord), et dans chaque pièce les flancs avant la face avant.
 * @param {{ name: string, rings: number[][][], lift?: number }[]} pieces contours (unités du dessin), levée pendant le dessin
 * @param {{ depth?: number, pad?: number, frame?: number[][], cell?: number }} o épaisseur, marge, cadre de construction
 *   (un contour du plan avant), pas de la grille de fond
 */
export function isoExtrude(pieces, { depth = 24, pad = 20, frame = null, cell = 12 } = {}) {
	const out = pieces.map(({ name, rings, lift = 0 }) => {
		const faces = rings.flatMap((pts) => sides(rings, pts, depth));
		faces.push({ kind: 'front', d: rings.map((pts) => poly(pts.map(([u, v]) => [u, v, 0]))).join('') });
		return { name, lift, faces };
	});
	// boîte : tous les sommets avant et arrière, chaque pièce aussi à sa place levée
	const xs = [];
	const ys = [];
	for (const { rings, lift = 0 } of pieces) {
		for (const pts of rings) {
			for (const [u, v] of pts) {
				for (const d of [0, depth]) {
					const [x, y] = isoPoint(u, v, d);
					xs.push(x);
					ys.push(y, y - lift);
				}
			}
		}
	}
	const box = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad].map(r);
	return { pieces: out, box, frame: frame ? poly(frame.map(([u, v]) => [u, v, 0])) : '', grid: { w: r(4 * C * cell), h: 2 * cell } };
}

/** Arrondi d'un coin : `n` segments de (cx, cy) rayon `rad`, de l'angle a0 à a1 (radians, y vers le bas). Points sans le premier. */
export function arcPoints(cx, cy, rad, a0, a1, n = 8) {
	return Array.from({ length: n }, (_, i) => {
		const a = a0 + ((a1 - a0) * (i + 1)) / n;
		return [r(cx + rad * Math.cos(a)), r(cy + rad * Math.sin(a))];
	});
}
