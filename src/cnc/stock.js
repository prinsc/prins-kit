/**
 * Lignes du stock de panneaux (`normStock`) : ajouter, retrouver, modifier, et la couleur de chacune. Pur : où le stock
 * est gardé (compte, navigateur) reste dans l'outil. Origine : SlatShape (`workshop.svelte.js`), kit 0.12.0.
 */
import { normStock } from './nesting.js';

/** Couleur d'une ligne, la même sur le panneau découpé dedans : jamais le vert de l'interface. */
export const STOCK_COLORS = ['#ff8a2a', '#3d9bff', '#c76bff', '#ff5c8a', '#ffc53d', '#2fd3c6', '#b08a62', '#7f8cff'];
export const stockColor = (i) => STOCK_COLORS[((i % STOCK_COLORS.length) + STOCK_COLORS.length) % STOCK_COLORS.length];

const sameSheet = (a, b) => a.w === b.w && a.h === b.h && a.mat === b.mat && a.t === b.t && (a.src ?? '') === (b.src ?? '');

/** Même ligne du stock (une copie dans un projet ↔ la ligne de la personne). */
export const sameLine = (a, b) => sameSheet(a, b) && (a.note ?? '') === (b.note ?? '');

/** Le stock plus ces panneaux (chutes d'un projet) : une ligne identique voit sa quantité augmenter. */
export function addLines(list, entries, now = Date.now()) {
	const out = list.map((e) => ({ ...e }));
	for (const e of normStock(entries.map((x) => ({ at: now, ...x })))) {
		const same = out.find((x) => sameSheet(x, e));
		if (same) same.n = Math.min(999, same.n + e.n);
		else out.push(e);
	}
	return normStock(out);
}

/** Le stock avec la ligne `i` modifiée (`use` vide ou 'auto' : retiré). */
export function patchLine(list, i, patch) {
	return list.map((e, k) => {
		if (k !== i) return e;
		const o = { ...e, ...patch };
		if (!o.use || o.use === 'auto') delete o.use;
		return o;
	});
}
