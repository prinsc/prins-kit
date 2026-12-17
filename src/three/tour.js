/**
 * Présentation sur mesure (SlatShape, 2026-11-19 : « choisir dans quel ordre lancer les mouvements de caméra, et régler
 * leur durée ; exporter tout d'un coup ou chaque mouvement »). Passée dans le kit le 2026-12-17 (Blondel la reprend).
 *
 * `tour` = `[{ id, d, on }]` : les mouvements CHOISIS, dans l'ordre voulu, leur durée (s). Vide (ou `null`) par défaut :
 * on compose soi-même ; Présenter joue alors les modèles du format.
 * « Personnalisé » (`perso`, le plan de la timeline) y entre quand le projet en a un ; « Mes mouvements » aussi
 * (`mv:<id>`, copiés dans le projet).
 *
 * Les mouvements PRÊTS sont ceux de chaque outil (un mur ne se filme pas comme un escalier) : `createTours({ desktop,
 * phone })` lie les fonctions qui en dépendent à ses listes. Pur (sans three.js).
 */

import { normShot } from './shot.js';

/**
 * MES MOUVEMENTS dans la présentation (2026-12-08 : « dans l'onglet Vidéo, je dois pouvoir mettre dans l'ordre des
 * mouvements "perso" que j'ai enregistrés dans Mouvements ») : un mouvement de la bibliothèque du navigateur
 * (`shotLibrary.js`) ajouté à la présentation est COPIÉ dans le projet (`view.moves`, mis à l'échelle du sujet : mur, escalier), pour
 * marcher partout (autre navigateur, lien partagé, vidéo exportée) ; son id de présentation = `mv:<id>`.
 */
export const isMove = (id) => typeof id === 'string' && /^mv:[a-z0-9]{1,24}$/.test(id);
export const moveTourId = (m) => `mv:${m.id}`;
/** `view.moves` nettoyé : [{ id, name, format, shot }] (24 au plus). */
export function normMoves(list) {
	const out = [];
	const seen = new Set();
	for (const m of Array.isArray(list) ? list.slice(0, 24) : []) {
		const id = String(m?.id ?? '')
			.toLowerCase()
			.replace(/[^a-z0-9]/g, '')
			.slice(0, 24);
		const shot = normShot(m?.shot);
		if (!id || !shot || seen.has(id)) continue;
		seen.add(id);
		out.push({ id, name: String(m.name ?? '').trim().slice(0, 80) || id, format: m.format === '9:16' ? '9:16' : '16:9', shot });
	}
	return out;
}

const D_MIN = 1;
const D_MAX = 180;

const clampD = (d, def) => {
	const v = +d;
	return Number.isFinite(v) && v > 0 ? Math.min(D_MAX, Math.max(D_MIN, Math.round(v * 10) / 10)) : def;
};

/**
 * Les fonctions qui dépendent des mouvements prêts d'un outil : `desktop` (16:9) et `phone` (9:16), ids dans l'ordre de
 * la carte Vidéo. `TOUR_IDS` = les prêts + « Personnalisé ».
 */
export function createTours({ desktop = [], phone = [] } = {}) {
	const DESKTOP_PATHS = [...desktop];
	const PHONE_PATHS = [...phone];
	const TOUR_PRESETS = [...DESKTOP_PATHS, ...PHONE_PATHS];
	const TOUR_IDS = [...TOUR_PRESETS, 'perso'];
	/** Format pour lequel un mouvement est pensé (2026-12-08 : « une section téléphone, l'autre desktop »). */
	const pathFormat = (id, moves = null) => {
		if (isMove(id)) return (moves ?? []).find((m) => moveTourId(m) === id)?.format ?? '16:9';
		return PHONE_PATHS.includes(id) ? '9:16' : '16:9';
	};
	/** Les modèles d'un format (`'16:9'` ou `'9:16'`). */
	const pathsFor = (format) => (format === '9:16' ? PHONE_PATHS : DESKTOP_PATHS);
	/**
	 * La présentation telle que composée : SEULEMENT les mouvements choisis, dans leur ordre (2026-12-08 : « dans
	 * Présentation, qu'on ait RIEN et qu'il faille choisir soi-même les mouvements qu'on veut »). Ids inconnus et doublons
	 * écartés, durées bornées. `null` = vide. Les anciens projets gardaient TOUS les mouvements, cochés ou non : un
	 * mouvement décoché (`on: false`) n'est plus dans la présentation.
	 */
	function normTour(list, duration = 12, format = '16:9', moves = []) {
		const def = clampD(duration, 12);
		const out = [];
		const seen = new Set();
		const ids = [...TOUR_IDS, ...(moves ?? []).map(moveTourId)];
		for (const it of Array.isArray(list) ? list.slice(0, 96) : []) {
			if (!it || typeof it !== 'object' || it.on === false || !ids.includes(it.id) || seen.has(it.id)) continue;
			seen.add(it.id);
			out.push({ id: it.id, d: clampD(it.d, def), on: true });
		}
		return out;
	}

	/** Ce qui sera joué : les mouvements choisis du format (« Personnalisé » seulement si le projet a un plan). */
	function tourSegments(list, { hasShot = false, duration = 12, format = '16:9', moves = [] } = {}) {
		const fmt = format === '9:16' ? '9:16' : '16:9';
		return normTour(list, duration, format, moves)
			.filter((it) => it.on && (it.id === 'perso' ? hasShot : pathFormat(it.id, moves) === fmt))
			.map((it) => ({ id: it.id, d: it.d }));
	}
	return { DESKTOP_PATHS, PHONE_PATHS, TOUR_PRESETS, TOUR_IDS, pathFormat, pathsFor, normTour, tourSegments };
}

export function tourTotal(segs) {
	return (segs ?? []).reduce((a, s) => a + s.d, 0);
}

/**
 * Où en est la présentation à l'instant `T` (s) : `{ i, t, start }` (mouvement, avancement 0..1,
 * début du mouvement). `loop` : T revient au début après la fin ; sinon la fin tient.
 */
export function tourAt(segs, T, loop = false) {
	const n = segs?.length ?? 0;
	if (!n) return null;
	const total = tourTotal(segs);
	let x = Math.max(0, T);
	if (loop && total > 0) x %= total;
	let start = 0;
	for (let i = 0; i < n; i++) {
		const d = segs[i].d;
		if (x < start + d || i === n - 1) return { i, t: Math.min(1, Math.max(0, (x - start) / d)), start };
		start += d;
	}
	return null;
}

/** Fondu de caméra au début d'un mouvement (part de sa durée) : 1,5 s au plus, un quart du mouvement. */
export const tourBlend = (d) => Math.min(1.5, d * 0.25) / d;
