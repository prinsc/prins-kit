/**
 * La PIÈCE autour d'un objet mis en scène (kit 0.17.0 : « qu'on puisse choisir l'arrondi des murs, et où se trouve l'objet
 * par rapport au centre de la pièce : près d'un mur ou au milieu, une pièce carrée ou une pièce ronde »). Module PUR : le
 * plan au sol, la place de l'objet, les distances aux murs, le profil d'une plinthe. `stage.js` en fait les murs, le petit
 * plan à la souris (`ui/RoomPlan.svelte`) le dessine.
 *
 * Repère de la pièce : son centre en (0, 0), x vers la droite, z vers la personne qui regarde (le mur du fond est en −z).
 * Une seule valeur dit la forme : `round`, de 0 (angles droits) à 100 (ronde).
 *
 * La place de l'objet est en % de ce qui est libre (−100 … 100 sur chaque axe) : à 100 il touche le mur, quelles que
 * soient sa taille et celle de la pièce ; changer l'une ou l'autre ne le fait jamais traverser.
 */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Rayon sous lequel un angle est droit (m) : plus petit, il ne se voit pas et la plinthe s'y croiserait. */
const SHARP = 0.03;
/** Jeu entre l'objet et le mur quand il est « contre » (m). */
export const WALL_GAP = 0.04;

/** Pièce automatique (m) pour un objet de rayon `R` : on tourne autour sans se cogner. */
export const roomAuto = (R) => Math.round(Math.max(5, 5.2 * R + 1) * 10) / 10;

/** Demi-largeur, demi-profondeur et rayon des angles (m). `foot` : demi-emprise de l'objet, la pièce la contient toujours. */
export function roomBox({ width, depth, round = 0 }, foot = 0) {
	const least = foot + 0.3;
	const hw = Math.max(least, width / 2);
	const hd = Math.max(least, depth / 2);
	const r = (clamp(round, 0, 100) / 100) * Math.min(hw, hd);
	return { hw, hd, r: r < SHARP ? 0 : r };
}

/**
 * Plan de la pièce, sens trigonométrique vu de dessus (z vers le bas), fermé (le premier point est répété), départ dans
 * l'angle avant gauche. Chaque point : `x, z`, normale vers l'intérieur `nx, nz`, décalage vers l'intérieur `ox, oz` (à un
 * angle droit : la diagonale, pour des coupes d'onglet), `s` = longueur depuis le départ. Un angle droit donne deux points
 * confondus, un par mur.
 */
export function roomOutline({ hw, hd, r }, arc = 24) {
	const out = [];
	// départ avant gauche : mur avant, angle avant droit, mur droit, angle arrière droit, fond, angle arrière gauche, gauche
	const corners = [
		{ x: hw, z: hd, a: Math.PI / 2 },
		{ x: hw, z: -hd, a: 0 },
		{ x: -hw, z: -hd, a: -Math.PI / 2 },
		{ x: -hw, z: hd, a: -Math.PI }
	];
	const put = (x, z, nx, nz, ox = nx, oz = nz) => {
		const p = out[out.length - 1];
		out.push({ x, z, nx, nz, ox, oz, s: p ? p.s + Math.hypot(x - p.x, z - p.z) : 0 });
	};
	const N = [
		[0, -1],
		[-1, 0],
		[0, 1],
		[1, 0]
	]; // normales des murs avant, droit, fond, gauche
	const last = corners[3];
	// premier point : le début du mur avant, au sortir de l'angle avant gauche
	if (r) put(last.x + r, hd, ...N[0]);
	else put(last.x, last.z, ...N[0], 1, -1);
	corners.forEach((c, i) => {
		const n0 = N[i];
		const n1 = N[(i + 1) % 4];
		if (!r) {
			put(c.x, c.z, ...n0, n0[0] + n1[0], n0[1] + n1[1]);
			if (i < 3) put(c.x, c.z, ...n1, n0[0] + n1[0], n0[1] + n1[1]);
			return;
		}
		const cx = c.x - Math.sign(c.x) * r;
		const cz = c.z - Math.sign(c.z) * r;
		for (let k = 0; k <= arc; k++) {
			const t = c.a - (k / arc) * (Math.PI / 2); // de la fin d'un mur au début du suivant
			put(cx + Math.cos(t) * r, cz + Math.sin(t) * r, -Math.cos(t), -Math.sin(t));
		}
	});
	return out;
}

/** Le point le plus proche de `(x, z)` qui reste à `m` au moins de tout mur. */
export function insideRoom({ hw, hd, r }, x, z, m = 0) {
	const w = Math.max(0, hw - m);
	const d = Math.max(0, hd - m);
	const q = clamp(r - m, 0, Math.min(w, d));
	let px = clamp(x, -w, w);
	let pz = clamp(z, -d, d);
	// dans un angle arrondi : ramené sur l'arc
	const cx = Math.max(0, w - q);
	const cz = Math.max(0, d - q);
	const dx = Math.abs(px) - cx;
	const dz = Math.abs(pz) - cz;
	if (dx > 0 && dz > 0) {
		const l = Math.hypot(dx, dz);
		if (l > q) {
			px = Math.sign(px) * (cx + (dx / l) * q);
			pz = Math.sign(pz) * (cz + (dz / l) * q);
		}
	}
	return [px, pz];
}

/** Place de l'objet (m, depuis le centre de la pièce), de `x`, `z` en % de la place libre ; `foot` = [demi-largeur, demi-profondeur]. */
export function placeInRoom(room, x, z, foot) {
	const fx = foot[0] + WALL_GAP;
	const fz = foot[1] + WALL_GAP;
	const free = [Math.max(0, room.hw - fx), Math.max(0, room.hd - fz)];
	const want = [(clamp(x, -100, 100) / 100) * free[0], (clamp(z, -100, 100) / 100) * free[1]];
	if (!room.r) return want;
	// murs arrondis : les quatre coins de son emprise restent dedans ; sinon il glisse vers le centre
	const fits = (k) => {
		for (const sx of [-1, 1])
			for (const sz of [-1, 1]) {
				const cx = want[0] * k + sx * foot[0];
				const cz = want[1] * k + sz * foot[1];
				const [ix, iz] = insideRoom(room, cx, cz, WALL_GAP);
				if (Math.hypot(ix - cx, iz - cz) > 1e-6) return false;
			}
		return true;
	};
	if (fits(1)) return want;
	let lo = 0;
	let hi = 1;
	for (let i = 0; i < 24; i++) {
		const k = (lo + hi) / 2;
		if (fits(k)) lo = k;
		else hi = k;
	}
	return [want[0] * lo, want[1] * lo];
}

/** L'inverse : quels % donnent la place `(px, pz)` (petit plan tiré à la souris). */
export function placeToPercent(room, px, pz, foot) {
	const free = [Math.max(1e-6, room.hw - foot[0] - WALL_GAP), Math.max(1e-6, room.hd - foot[1] - WALL_GAP)];
	return [Math.round(clamp((px / free[0]) * 100, -100, 100)), Math.round(clamp((pz / free[1]) * 100, -100, 100))];
}

/** Distance de `(x, z)` au mur le plus proche (m, négative dehors). */
export function wallDistance({ hw, hd, r }, x, z) {
	const dx = Math.abs(x) - (hw - r);
	const dz = Math.abs(z) - (hd - r);
	const out = Math.hypot(Math.max(0, dx), Math.max(0, dz)) + Math.min(0, Math.max(dx, dz));
	return r - out;
}

/** Du flanc de l'objet à chaque mur, tout droit (m) : ce que dit le petit plan. */
export function wallGaps(room, [px, pz], foot) {
	const { hw, hd, r } = room;
	// au niveau de l'objet, un mur arrondi est plus près que `hw` / `hd`
	const reach = (half, other, at) => {
		const over = Math.max(0, Math.abs(at) - (other - r));
		return half - r + Math.sqrt(Math.max(0, r * r - over * over));
	};
	const X = reach(hw, hd, pz);
	const Z = reach(hd, hw, px);
	const pos = (v) => Math.max(0, v);
	return { left: pos(px - foot[0] + X), right: pos(X - px - foot[0]), back: pos(pz - foot[1] + Z), front: pos(Z - pz - foot[1]) };
}

/**
 * Section d'une plinthe : `[épaisseur depuis le mur, hauteur]`, du sol au mur (profils de SlatShape, `PLINTHS`).
 * @param {string} style droite | arrondie | chanfrein | moulure
 */
export function plinthProfile(style, H, D) {
	if (style === 'chanfrein') {
		const c = Math.min(D * 0.7, H * 0.25);
		return [[D, 0], [D, H - c], [D - c, H], [0, H]];
	}
	if (style === 'arrondie') {
		const R = Math.min(D * 0.85, H * 0.4);
		const pts = [[D, 0]];
		for (let i = 0; i <= 10; i++) {
			const t = (i / 10) * (Math.PI / 2);
			pts.push([D - R + R * Math.cos(t), H - R + R * Math.sin(t)]);
		}
		pts.push([0, H]);
		return pts;
	}
	if (style === 'moulure') {
		// talon (doucine) : creux puis bombé, au-dessus d'un listel
		const band = H * 0.62;
		const d2 = D * 0.42;
		const pts = [[D, 0], [D, band]];
		for (let i = 1; i <= 14; i++) {
			const t = i / 14;
			pts.push([d2 + (D - d2) * (0.5 + 0.5 * Math.cos(t * Math.PI)), band + H * 0.32 * t]);
		}
		pts.push([d2 * 0.6, H], [0, H]);
		return pts;
	}
	return [[D, 0], [D, H], [0, H]];
}
