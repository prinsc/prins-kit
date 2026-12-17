/**
 * Quadrillage de composition de la caméra du studio vidéo (SlatShape, 2026-11-19 : « comme sur les vraies réalisations
 * pro » ; passé dans le kit le 2026-12-17). Pur : tracés en POURCENTAGES du cadre ; la croix du centre garde la même
 * taille à l'écran dans les deux sens. Jamais dans la vidéo (DOM par-dessus le canevas).
 */
export const CAM_GRIDS = ['none', 'thirds', 'phi', 'grid', 'safe'];

/**
 * @param {string} kind  'none' | 'thirds' | 'phi' | 'grid' | 'safe'
 * @param {{ w: number, h: number }} box  taille du cadre à l'écran (px)
 * @param {boolean} portrait  vidéo verticale (9:16)
 * @returns {{ L: { x1: number, y1: number, x2: number, y2: number, soft?: boolean }[], R: { x: number, y: number, w: number, h: number, dash?: boolean }[] }}
 */
export function camGridShapes(kind, box, portrait = false) {
	const L = [];
	const R = [];
	if (!box || !(box.w > 0) || !(box.h > 0) || !CAM_GRIDS.includes(kind) || kind === 'none') return { L, R };
	const v = (x, soft) => L.push({ x1: x, y1: 0, x2: x, y2: 100, soft });
	const h = (y, soft) => L.push({ x1: 0, y1: y, x2: 100, y2: y, soft });
	const cx = (9 / box.w) * 100;
	const cy = (9 / box.h) * 100;
	if (kind === 'thirds') [100 / 3, 200 / 3].forEach((x) => (v(x), h(x)));
	else if (kind === 'phi') [38.2, 61.8].forEach((x) => (v(x), h(x)));
	else if (kind === 'grid') [25, 50, 75].forEach((x) => (v(x, x !== 50), h(x, x !== 50)));
	else if (kind === 'safe') {
		if (!portrait) R.push({ x: 3.5, y: 3.5, w: 93, h: 93 }, { x: 5, y: 5, w: 90, h: 90, dash: true });
		// 9:16 : marges INDICATIVES des réseaux sociaux (titre en haut, légende et boutons en bas / à droite)
		else R.push({ x: 6, y: 12, w: 78, h: 66, dash: true });
	}
	if (kind !== 'grid') L.push({ x1: 50 - cx, y1: 50, x2: 50 + cx, y2: 50 }, { x1: 50, y1: 50 - cy, x2: 50, y2: 50 + cy });
	return { L, R };
}
