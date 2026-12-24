/**
 * SPOTS AU SOL (« une lumière qui part du bas, pareil avec des spots », Eléazar, 2026-12-23) : où les poser autour de l'objet.
 * Module PUR ; `stage.js` en fait des lampes.
 */
const DEG = Math.PI / 180;

/** Directions (°, 0 = devant, 90 = à droite) de `n` spots tournés de `turn`° : les premiers éclairent ce qu'on voit de face. */
export function upAngles(n, turn = 0) {
	const list = n === 1 ? [25] : n === 2 ? [-45, 45] : n === 3 ? [-45, 45, 180] : Array.from({ length: n }, (_, i) => (i % 2 ? 1 : -1) * (180 / n) * (1 + 2 * Math.floor(i / 2)));
	return list.map((a) => a + turn);
}

/**
 * Places des spots (m, depuis l'axe de l'objet), à `r` de lui.
 * @param {{ n: number, turn?: number, r: number, foot: [number, number], keep?: (x: number, z: number) => [number, number] }} o
 *   `foot` = demi-largeur et demi-profondeur de l'objet, socle compris ; `keep` ramène un point dans la pièce
 * @returns {{ x: number, z: number }[]}
 */
export function upPlaces({ n, turn = 0, r, foot, keep = (x, z) => [x, z] }) {
	const gap = 0.1; // du socle au spot, au moins
	return upAngles(n, turn).map((a) => {
		let [x, z] = keep(Math.sin(a * DEG) * r, Math.cos(a * DEG) * r);
		// un mur l'a repoussé dans le socle : il se range sur le côté
		if (Math.abs(x) < foot[0] + gap && Math.abs(z) < foot[1] + gap) [x, z] = keep((Math.sin(a * DEG) < 0 ? -1 : 1) * (foot[0] + gap), z);
		return { x, z };
	});
}
