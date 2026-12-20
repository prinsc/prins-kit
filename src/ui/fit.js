// Côté où ouvrir un menu accroché à un bouton (kit 0.15.0, 2026-12-20). Un menu « right » est calé sous le bord
// droit du bouton et s'étend vers la GAUCHE ; « left », l'inverse. Le côté préféré s'il tient dans la fenêtre, sinon
// l'autre ; si aucun ne tient, celui qui a le plus de place. Cas d'origine : le menu des langues, posé à GAUCHE dans le
// menu plein écran d'un téléphone, sortait de l'écran par la gauche (il était toujours calé à droite).
// `rect` = { left, right } du bouton (getBoundingClientRect), `width` = largeur du menu, `viewport` = largeur de la
// fenêtre. JS pur.
export function sideFor(rect, width, viewport, pref = 'right', margin = 8) {
	const roomR = rect.right - margin; // place à gauche du bord droit (menu calé à droite)
	const roomL = viewport - margin - rect.left; // place à droite du bord gauche (menu calé à gauche)
	const other = pref === 'right' ? 'left' : 'right';
	const fits = (s) => (s === 'right' ? roomR : roomL) >= width;
	if (fits(pref)) return pref;
	if (fits(other)) return other;
	return roomR >= roomL ? 'right' : 'left';
}

// Le même calcul depuis le DOM : `el` = le bouton (ou son conteneur), `width` = largeur du menu en px.
export function sideOf(el, width, pref = 'right') {
	if (!el || typeof window === 'undefined') return pref;
	return sideFor(el.getBoundingClientRect(), width, document.documentElement.clientWidth || window.innerWidth, pref);
}

// Milieu d'un menu CENTRÉ sur son déclencheur (pastilles au-dessus d'un onglet de `ViewDock`, kit 0.16.0) : `center`,
// ramené pour que le menu (`width`) reste entre `left` et `right`. Trop large pour la place : centré dedans. JS pur.
export function centerIn(center, width, left, right, margin = 8) {
	const a = left + margin + width / 2;
	const b = right - margin - width / 2;
	return a > b ? (left + right) / 2 : Math.min(b, Math.max(a, center));
}
