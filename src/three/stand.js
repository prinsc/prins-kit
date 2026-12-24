/**
 * SOCLE sous l'objet : sa forme (ronde, ovale, carrée, rectangulaire, angles plus ou moins arrondis) et surtout le dessin de
 * son BORD (« pas que ce soit un socle avec un bord droit, mais par exemple un bord un peu plus arrondi », Eléazar, 2026-12-23).
 * Module PUR (sans three.js) : la carte Scène en dessine les vignettes, le plateau (`stage.js`) en fait un maillage.
 *
 * Un bord est un PROFIL, du dessus vers le flanc : `t` = retrait depuis le flanc, `y` = profondeur sous le dessus. Le socle est
 * ce profil promené le long du contour : à chaque hauteur, le contour rentré de `t` (un angle droit reste droit, un angle
 * arrondi garde le même centre).
 */

/** Bords proposés. `droit` = arête vive, à peine adoucie (sa taille ne se règle pas). */
export const STAND_EDGES = ['droit', 'biseau', 'arrondi', 'creux', 'doucine', 'gradins'];
/** Arrondi d'un bord droit (m) : une arête parfaite n'accroche aucune lumière. */
export const SOFT = 0.006;

const Q = Math.PI / 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Quart de cercle en n segments : `f(angle)` → point { t, y, nt, ny }. */
const arc = (n, f) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * Q));

/**
 * Le profil d'un bord de `s` m, en morceaux : lisses à l'intérieur, une arête vive entre deux. `nt` = part de la normale vers
 * l'extérieur, `ny` = vers le haut.
 * @returns {{ t: number, y: number, nt: number, ny: number }[][]}
 */
export function edgeProfile(kind, s, n = 14) {
	if (!(s > 0)) return [];
	if (kind === 'biseau') return [[{ t: s, y: 0, nt: Math.SQRT1_2, ny: Math.SQRT1_2 }, { t: 0, y: -s, nt: Math.SQRT1_2, ny: Math.SQRT1_2 }]];
	if (kind === 'creux') return [arc(n, (a) => ({ t: s * Math.cos(a), y: -s * Math.sin(a), nt: Math.cos(a), ny: Math.sin(a) }))];
	if (kind === 'doucine') {
		const r = s / 2;
		return [
			[
				...arc(n, (a) => ({ t: s - r * Math.sin(a), y: -r + r * Math.cos(a), nt: Math.sin(a), ny: Math.cos(a) })),
				...arc(n, (a) => ({ t: r * Math.cos(a), y: -r - r * Math.sin(a), nt: Math.cos(a), ny: Math.sin(a) })).slice(1)
			]
		];
	}
	if (kind === 'gradins') {
		const k = s / 3;
		const out = [];
		for (let i = 0; i < 3; i++) {
			const t = s - i * k;
			const y = -i * k;
			out.push([{ t, y, nt: 1, ny: 0 }, { t, y: y - k, nt: 1, ny: 0 }]);
			out.push([{ t, y: y - k, nt: 0, ny: 1 }, { t: t - k, y: y - k, nt: 0, ny: 1 }]);
		}
		return out;
	}
	return [arc(kind === 'droit' ? 4 : n, (a) => ({ t: s - s * Math.sin(a), y: -s + s * Math.cos(a), nt: Math.sin(a), ny: Math.cos(a) }))];
}

/** Le bord que le socle peut porter (m) : `both` = aussi en bas. `size` null = d'après la hauteur. */
export function edgeSize({ edge, size = null, both = false, hw, hd, h }) {
	const room = Math.min(h * (both ? 0.48 : 0.92), Math.min(hw, hd) * 0.6);
	if (edge === 'droit') return Math.min(SOFT, h * 0.2, room);
	return clamp(size ?? clamp(h * 0.3, 0.008, 0.08), 0.001, room);
}

/**
 * Contour du socle vu de dessus, rentré de `t`. Toujours le même nombre de points pour un même socle : les niveaux se relient
 * point à point. Sens : du fond (z < 0), par la gauche.
 * @returns {{ x: number, z: number, nx: number, nz: number }[]}  le dernier point ferme sur le premier
 */
export function standOutline({ round, hw, hd, corner = 0 }, t = 0, n = 24) {
	const out = [];
	if (round) {
		const k = 128;
		const [a, b] = [Math.max(hw, hd), Math.min(hw, hd)];
		const lim = Math.min(t, (0.95 * b * b) / a); // un ovale rentré plus que sa courbure se croiserait
		for (let i = 0; i <= k; i++) {
			const u = -Q - (i / k) * 4 * Q;
			let nx = Math.cos(u) / hw;
			let nz = Math.sin(u) / hd;
			const l = Math.hypot(nx, nz);
			nx /= l;
			nz /= l;
			out.push({ x: Math.cos(u) * hw - nx * lim, z: Math.sin(u) * hd - nz * lim, nx, nz });
		}
		return out;
	}
	const w = Math.max(1e-4, hw - t);
	const d = Math.max(1e-4, hd - t);
	const r = clamp(corner - t, 0, Math.min(w, d));
	// milieu du fond, puis les quatre angles (fond gauche, avant gauche, avant droit, fond droit), et retour
	out.push({ x: 0, z: -d, nx: 0, nz: -1 });
	for (const [sx, sz, a0] of [[-1, -1, -Q], [-1, 1, -2 * Q], [1, 1, -3 * Q], [1, -1, -4 * Q]])
		for (let i = 0; i <= n; i++) {
			const u = a0 - (i / n) * Q;
			out.push({ x: sx * (w - r) + Math.cos(u) * r, z: sz * (d - r) + Math.sin(u) * r, nx: Math.cos(u), nz: Math.sin(u) });
		}
	out.push({ x: 0, z: -d, nx: 0, nz: -1 });
	return out;
}

/**
 * Le socle entier : dessus à y = 0, dessous à y = −h ; coordonnées de texture en mètres (dessus : x, z ; flanc : le long du
 * tour, puis le long du profil).
 * @param {{ round: boolean, hw: number, hd: number, h: number, corner?: number, edge?: string, size?: number | null, both?: boolean }} o
 * @returns {{ position: Float32Array, normal: Float32Array, uv: Float32Array, index: Uint32Array, edge: number }}
 */
export function standGeometry({ round, hw, hd, h, corner = 0, edge = 'droit', size = null, both = false }) {
	const s = edgeSize({ edge, size, both, hw, hd, h });
	const shape = { round, hw, hd, corner: round ? 0 : clamp(corner, Math.min(SOFT, 0.1 * Math.min(hw, hd)), Math.min(hw, hd)) };
	const top = edgeProfile(edge, s);
	const side = { nt: 1, ny: 0, t: 0 };
	// le bas reprend le bord du haut, retourné
	const low = both ? top.map((run) => run.map((p) => ({ t: p.t, y: -h - p.y, nt: p.nt, ny: -p.ny })).reverse()).reverse() : [];
	const runs = [...top, [{ ...side, y: -s }, { ...side, y: both ? -h + s : -h }], ...low];
	const pos = [];
	const nor = [];
	const uv = [];
	const idx = [];
	const rings = new Map();
	const ring = (t) => {
		const k = t.toFixed(6);
		if (!rings.has(k)) rings.set(k, standOutline(shape, t));
		return rings.get(k);
	};
	// longueur du tour, mesurée une fois sur le flanc
	const line = ring(0);
	const along = [0];
	for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
	const m = line.length;
	let v = 0;
	for (const run of runs) {
		for (let j = 0; j < run.length; j++) {
			const p = run[j];
			if (j) v += Math.hypot(p.t - run[j - 1].t, p.y - run[j - 1].y);
			const o = ring(p.t);
			const base = pos.length / 3;
			for (let i = 0; i < m; i++) {
				pos.push(o[i].x, p.y, o[i].z);
				nor.push(o[i].nx * p.nt, p.ny, o[i].nz * p.nt);
				uv.push(along[i], -v);
			}
			if (!j) continue;
			for (let i = 0; i + 1 < m; i++) {
				const [a, b, c, d] = [base - m + i, base - m + i + 1, base + i, base + i + 1];
				idx.push(a, c, b, b, c, d);
			}
		}
	}
	const cap = (t, y, up) => {
		const o = ring(t);
		const c = pos.length / 3;
		pos.push(0, y, 0);
		nor.push(0, up, 0);
		uv.push(0, 0);
		for (const q of o) {
			pos.push(q.x, y, q.z);
			nor.push(0, up, 0);
			uv.push(q.x, q.z);
		}
		for (let i = 1; i < o.length; i++) up > 0 ? idx.push(c, c + i, c + i + 1) : idx.push(c, c + i + 1, c + i);
	};
	cap(s, 0, 1);
	cap(both ? s : 0, -h, -1);
	return { position: new Float32Array(pos), normal: new Float32Array(nor), uv: new Float32Array(uv), index: new Uint32Array(idx), edge: s };
}

/** Le profil d'un bord en tracé SVG (vignette de `size` px : le coin haut droit d'un socle). */
export function edgeIcon(kind, size = 28) {
	const pad = size * 0.16;
	const s = kind === 'droit' ? size * 0.06 : size * 0.5;
	const x = (t) => (size - pad - t).toFixed(2);
	const y = (v) => (pad - v).toFixed(2);
	const pts = edgeProfile(kind, s, 8).flat();
	return `M0 ${y(0)}L${pts.map((p) => `${x(p.t)} ${y(p.y)}`).join('L')}L${x(0)} ${size}L0 ${size}Z`;
}
