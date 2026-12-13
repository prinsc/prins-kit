// Largeur d'un panneau de côté (`PanelEdge`), sans rien de Svelte : testé sous Node.

/** Tiré en dessous de cette largeur, un panneau se replie au lieu de devenir illisible. */
export const FOLD = 150;

const clamp = (w, min, max) => Math.round(Math.min(Math.max(min, max), Math.max(min, w)));

/** Largeur demandée par un glissé : repliée sous `FOLD`, sinon bornée. `width` null = garder celle d'avant. */
export function edgeDrag(w, { min = 240, max = 600 } = {}) {
	return w < FOLD ? { open: false, width: null } : { open: true, width: clamp(w, min, max) };
}

/**
 * Touche sur la poignée (modèle ARIA « window splitter ») : flèches = 16 px (Maj : 64), Origine / Fin = bornes,
 * Entrée = replier ou déplier. `side` : de quel côté est le panneau (à droite, la flèche gauche l'agrandit).
 * null = touche ignorée.
 */
export function edgeKey(key, shift, { side = 'left', open = true, width = 0, min = 240, max = 600 } = {}) {
	const grow = side === 'left' ? 'ArrowRight' : 'ArrowLeft';
	const shrink = side === 'left' ? 'ArrowLeft' : 'ArrowRight';
	const step = shift ? 64 : 16;
	if (key === 'Enter') return { open: !open, width: null };
	if (key === 'Home') return { open: true, width: min };
	if (key === 'End') return { open: true, width: Math.max(min, max) };
	if (key === grow) return { open: true, width: open ? clamp(width + step, min, max) : min };
	// au minimum, un cran de plus replie ; la largeur d'avant est gardée pour le dépli
	if (key === shrink) return !open || width <= min ? { open: false, width: null } : { open: true, width: clamp(width - step, min, max) };
	return null;
}
