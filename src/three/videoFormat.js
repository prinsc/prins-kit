/**
 * Formats de la vidéo (2026-11-19 : « choisir soit en 16/9 soit en format vertical pour
 * téléphone, destiné aux réseaux sociaux ») et cadrage des mouvements de caméra selon l'aspect
 * de l'image. Pur (sans three.js) : partagé par le viewer et les tests.
 */

/** `width × height` en pixels ; l'ordre est celui des boutons de la carte Vidéo. */
export const VIDEO_FORMATS = [
	{ id: '16:9', width: 1920, height: 1080 },
	{ id: '9:16', width: 1080, height: 1920 }
];

/** Format d'id `id` (inconnu ou absent : 16:9, celui des anciens projets). */
export function videoFormat(id) {
	return VIDEO_FORMATS.find((f) => f.id === id) ?? VIDEO_FORMATS[0];
}

/** Largeur / hauteur du format. */
export const videoAspect = (id) => {
	const f = videoFormat(id);
	return f.width / f.height;
};

/**
 * Demi-hauteur de scène (m) qu'un mouvement de caméra cadre pour un mur `W × H` dans une image
 * d'aspect `a` (largeur / hauteur). Paysage : le mur entier, comme avant. Vertical (a < 1) : un
 * mur large tiendrait en mince bande au milieu de l'image ; on prend la moyenne géométrique de
 * « toute la hauteur » et « toute la largeur » (mur de 4,8 × 2,5 m en 9:16 : le mur occupe ~45 %
 * de la hauteur et on en voit ~65 % de la largeur, les mouvements balaient le reste). Un mur
 * étroit (plus haut que large à l'échelle de l'image) reste cadré en entier.
 */
export function frameFit(W, H, a) {
	const wide = W / Math.max(0.5, a);
	return (a < 1 ? Math.max(H, Math.sqrt(H * wide)) : Math.max(H, wide)) / 2;
}
