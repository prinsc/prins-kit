// Animations au défilement des pages du site (origine : l'accueil de SlatShape, 2026-12-11 : « plus d'animation au
// scroll » ; porté dans le kit le même jour pour l'accueil de Blondel). Deux actions Svelte, sans bibliothèque :
//   use:reveal → la classe `fx` (état caché, posé seulement si les animations tournent : le rendu serveur et le
//                navigateur sans JS montrent tout), puis `in` à la première apparition. Animations coupées : `in` et
//                `still` tout de suite (les pages qui cachent par défaut montrent l'état final) ;
//   use:scrub  → la variable CSS `--sp` de 0 (le haut de l'élément arrive en bas de l'écran) à 1 (son bas quitte le
//                haut), mise à jour au plus une fois par image et seulement tant qu'il est à l'écran ;
//                `use:scrub={fn}` appelle aussi fn(p, node). Animations coupées : ni l'un ni l'autre.
// Le réglage « Animations » de l'outil (`motion.enabled`) et le système (« réduire les animations ») comptent.
// Le CSS (états `.fx` / `.fx.in`) reste dans la page : chaque page choisit ses mouvements.
import { motionMs } from './motion.js';

export const live = () => typeof window !== 'undefined' && typeof IntersectionObserver !== 'undefined' && motionMs(1) > 0;

/**
 * @param {HTMLElement} node
 * @param {{ margin?: string }} [o] marge de l'observateur (par défaut : un peu avant le bas de l'écran)
 */
export function reveal(node, { margin = '0px 0px -12% 0px' } = {}) {
	if (!live() || location.hash) {
		// page ouverte sur une ancre : tout est montré tout de suite (cf. `revealAll`)
		node.classList.add('in', 'still');
		return;
	}
	node.classList.add('fx');
	const io = new IntersectionObserver(
		([e]) => {
			if (!e.isIntersecting) return;
			node.classList.add('in');
			done();
		},
		{ rootMargin: margin }
	);
	const done = () => {
		io.disconnect();
		pending.delete(node);
	};
	pending.set(node, done);
	listenAnchors();
	io.observe(node);
	return { destroy: done };
}

// Un saut vers une ancre (#exemples…) se calcule sur la position AFFICHÉE : un bloc encore décalé par `fx` la
// fausserait, puis remonterait sous la barre collante. Avant le saut, les blocs en attente sont donc montrés d'un
// coup (`in` + `still` : la page coupe la transition sur `.still`).
const pending = new Map();
export function revealAll() {
	for (const [n, done] of [...pending]) {
		n.classList.add('in', 'still');
		done();
	}
}
let anchored = false;
function listenAnchors() {
	if (anchored) return;
	anchored = true;
	document.addEventListener(
		'click',
		(e) => {
			const a = e.target instanceof Element ? e.target.closest('a[href*="#"]') : null;
			if (!a) return;
			const u = new URL(a.href, location.href);
			if (u.hash && u.pathname === location.pathname) revealAll();
		},
		true
	);
	window.addEventListener('hashchange', revealAll);
}

// --- scrub : un seul écouteur de défilement pour tous les éléments à l'écran -----------------------------------------
const active = new Map();
const fns = new WeakMap();
let raf = 0;
let io = null;

function frame() {
	raf = 0;
	const h = window.innerHeight;
	// toutes les mesures d'abord, puis les écritures (une seule mise en page par image)
	const at = [];
	for (const [n, fn] of active) {
		const r = n.getBoundingClientRect();
		const p = (h - r.top) / (h + r.height);
		at.push([n, fn, p < 0 ? 0 : p > 1 ? 1 : p]);
	}
	for (const [n, fn, p] of at) {
		n.style.setProperty('--sp', p.toFixed(4));
		fn?.(p, n);
	}
}
const ask = () => {
	if (!raf && active.size) raf = requestAnimationFrame(frame);
};

/**
 * @param {HTMLElement} node
 * @param {(p: number, node: HTMLElement) => void} [fn]
 */
export function scrub(node, fn) {
	if (!live()) {
		node.style.setProperty('--sp', '0.5');
		node.classList.add('still');
		return;
	}
	if (!io) {
		io = new IntersectionObserver((list) => {
			for (const e of list) e.isIntersecting ? active.set(e.target, fns.get(e.target)) : active.delete(e.target);
			ask();
		});
		window.addEventListener('scroll', ask, { passive: true });
		window.addEventListener('resize', ask, { passive: true });
	}
	fns.set(node, fn);
	io.observe(node);
	return {
		update(f) {
			fns.set(node, f);
			if (active.has(node)) active.set(node, f);
		},
		destroy() {
			io?.unobserve(node);
			active.delete(node);
			fns.delete(node);
		}
	};
}
