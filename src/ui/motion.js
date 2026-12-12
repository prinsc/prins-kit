/**
 * Micro-animations partagées (origine : SlatShape, 2026-11-18 : « les popups doivent s'afficher
 * avec un scale et un fade, avec comme origine la partie survolée »). Transitions Svelte.
 *
 * `motion.enabled` : réglage de l'outil (« Animations » dans ses paramètres) ; le système
 * (« réduire les animations ») l'emporte toujours. Un outil le pose quand sa préférence change :
 * `motion.enabled = ui.motion`.
 */
import { cubicOut } from 'svelte/easing';

export const motion = { enabled: true };

/** Durée réelle d'une animation : 0 si les animations sont coupées. */
export function motionMs(ms) {
	if (!motion.enabled) return 0;
	if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 0;
	return ms;
}

/**
 * Apparition « pop » : fondu + légère échelle, depuis `origin` (le déclencheur : 'top right'…),
 * avec un petit glissé `y` (px). `base` : transformation déjà posée sur l'élément (centrage).
 */
export function pop(node, { duration = 170, start = 0.94, y = -6, origin = null, base = '' } = {}) {
	if (origin) node.style.transformOrigin = origin;
	return {
		duration: motionMs(duration),
		easing: cubicOut,
		css: (t, u) => `opacity:${t};transform:${base} translateY(${(u * y).toFixed(2)}px) scale(${(start + (1 - start) * t).toFixed(4)})`
	};
}

/** Voile d'une fenêtre : fondu simple. */
export function veil(node, { duration = 160 } = {}) {
	return { duration: motionMs(duration), css: (t) => `opacity:${t}` };
}

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/**
 * Entrée en cascade (kit 0.10.0) : chaque élément monte de `y` px en fondu, `step` ms après le précédent. Pour ce qui
 * vient d'apparaître à la suite d'un geste (liste dépliée, filtre, « voir plus »), jamais au chargement.
 */
export function cascade(els, { step = 24, y = 8, duration = 300, delay = 0, max = 14 } = {}) {
	const ms = motionMs(duration);
	if (!ms) return;
	[...els].forEach((el, i) =>
		el.animate(
			[
				{ opacity: 0, translate: `0 ${y}px` },
				{ opacity: 1, translate: '0 0' }
			],
			{ duration: ms, delay: delay + Math.min(i, max) * step, easing: EASE, fill: 'backwards' }
		)
	);
}

/**
 * Dépliage d'un `<details>` (kit 0.10.0 ; FAQ, lignes de tableau) : `use:fold` ou `use:fold={{ items: 'li' }}`.
 * La hauteur s'anime dans les deux sens, un clic pendant l'animation repart d'où elle en est ; le contenu entre en
 * cascade (`items` = sélecteur des éléments à décaler ; sans lui, les blocs du contenu). Pendant la fermeture,
 * `<details>` reste ouvert et porte la classe `closing` : un chevron se règle sur `[open]:not(.closing)`.
 * Sans JS ou animations coupées : le `<details>` natif.
 */
export function fold(node, { items = '', duration = 260 } = {}) {
	const sum = node.querySelector(':scope > summary');
	if (!sum) return;
	let anim = null;
	let fades = [];
	const clean = () => {
		anim = null;
		for (const f of fades) f.cancel();
		fades = [];
		node.style.removeProperty('clip-path');
		node.style.removeProperty('box-sizing');
		node.classList.remove('closing');
	};
	function onclick(e) {
		if (e.defaultPrevented || !motionMs(1)) return;
		e.preventDefault();
		const opening = !node.open || node.classList.contains('closing');
		const from = node.getBoundingClientRect().height;
		anim?.cancel();
		clean();
		node.classList.toggle('closing', !opening);
		if (opening) node.open = true;
		const box = node.getBoundingClientRect();
		const st = getComputedStyle(node);
		const shut = sum.getBoundingClientRect().bottom - box.top + parseFloat(st.paddingBottom) + parseFloat(st.borderBottomWidth);
		const to = opening ? box.height : shut;
		const body = node.querySelectorAll(':scope > :not(summary)');
		// coupe en hauteur seulement : un survol qui déborde sur les côtés reste entier
		node.style.clipPath = 'inset(0 -40px)';
		node.style.boxSizing = 'border-box';
		const ms = duration + Math.min(160, Math.abs(to - from) * 0.4);
		anim = node.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: ms, easing: EASE });
		const a = anim;
		a.onfinish = () => {
			if (a !== anim) return;
			if (!opening) node.open = false;
			clean();
		};
		if (opening) cascade(items ? node.querySelectorAll(items) : body, { delay: 40 });
		else fades = [...body].map((b) => b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms * 0.7, easing: 'ease-out', fill: 'forwards' }));
	}
	sum.addEventListener('click', onclick);
	return {
		destroy() {
			sum.removeEventListener('click', onclick);
			anim?.cancel();
		}
	};
}
