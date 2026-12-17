/**
 * « Filmé au téléphone » (2026-11-29 : « comme si un humain filmait le mur avec un téléphone…
 * des mouvements naturels et pas des mouvements de caméra pro ; le rendu final le plus naturel
 * possible »).
 *
 * `humanize(base, T, opts)` prend un trajet de caméra - `base(t)` → `{ p, q, f }` (position et
 * point visé en mètres, angle vertical en °) pour `t` en secondes - et rend la pose à l'instant
 * `T` telle que la filmerait quelqu'un, téléphone en main :
 *  1. ALLURE irrégulière : le temps est déformé (on ralentit, on repart) ; début et fin gardés,
 *     jamais de marche arrière ;
 *  2. le CORPS suit l'intention avec un ressort (position), la VISÉE un peu après et en dépassant
 *     légèrement à l'arrêt : filtres du second ordre sous-amortis, NON causaux (le trajet est
 *     connu d'avance : leur retard moyen est compensé, une droite reste la même droite) ;
 *  3. PAS de marche quand la caméra se déplace (rebond à chaque pas, balancement d'un pied sur
 *     l'autre, roulis), cadence qui flotte un peu ; rien à l'arrêt ;
 *  4. RESPIRATION, dérive lente de tout le corps, TREMBLEMENT de la main tel que le laisse le
 *     stabilisateur d'un téléphone (basses fréquences seulement), horizon un peu penché, petites
 *     CORRECTIONS de cadrage rapides de temps en temps.
 * `amount` (%, la « force », réglée PAR MOUVEMENT : `view.hand`) : 0 = trajet intact, 50 =
 * téléphone stabilisé (défaut), 100 = sans stabilisateur, jusqu'à 200. La rotation de la main sort à part (`rot` = [lacet, tangage, roulis] en radians,
 * dans le repère de la caméra, appliqués après la visée).
 *
 * Pur et déterministe (`seed`) : l'aperçu, Présenter et la vidéo rendue image par image donnent
 * exactement la même prise ; une autre graine = une autre prise.
 */

import { isMove } from './tour.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// --- réglage PAR MOUVEMENT ------------------------------------------------------------------
// (2026-11-29, suite : « pouvoir l'appliquer au mouvement de caméra que l'on souhaite, et changer
// la force ») : `view.hand = { [id]: force % }` (ids de tour.js, « Personnalisé » compris) ;
// force > 0 = filmé au téléphone, < 0 = coupé mais force retenue (rallumer la retrouve), absent =
// sur pied.

/** Force d'un mouvement qu'on passe au téléphone pour la première fois (téléphone stabilisé). */
export const HAND_DEFAULT = 50;
const HAND_MAX = 200;

/**
 * Réglage validé (jamais un objet tel quel venu d'un fichier). `legacy` = l'ancienne vue
 * (`handheld: true` + `handheldAmount`, matin du 2026-11-29) : tous les mouvements à cette force.
 */
export function normHand(hand, legacy = null, ids = []) {
	const out = {};
	if (hand && typeof hand === 'object' && !Array.isArray(hand)) {
		// mouvements prêts, « Personnalisé », et ceux de « Mes mouvements » (`mv:<id>`, 2026-12-08)
		for (const id of [...ids, ...Object.keys(hand).filter(isMove)]) {
			const v = Math.round(+hand[id]);
			if (Number.isFinite(v) && v !== 0) out[id] = Math.max(-HAND_MAX, Math.min(HAND_MAX, v));
		}
	} else if (legacy?.handheld === true) {
		const a = Math.round(+legacy.handheldAmount);
		const v = Number.isFinite(a) && a > 0 ? Math.min(HAND_MAX, a) : HAND_DEFAULT;
		for (const id of ids) out[id] = v;
	}
	return out;
}

/** Force du mouvement `id` (%), 0 = sur pied. */
export const handFor = (hand, id) => (hand?.[id] > 0 ? hand[id] : 0);

/** Force retenue du mouvement `id`, allumé ou non (ce que montre le champ « Force »). */
export const handForce = (hand, id) => Math.abs(hand?.[id] || 0) || HAND_DEFAULT;

/** Allume / éteint le mouvement `id` (la force est gardée). Rend un NOUVEL objet. */
export function toggleHand(hand, id, on = !(hand?.[id] > 0)) {
	return { ...hand, [id]: on ? handForce(hand, id) : -handForce(hand, id) };
}

/** Force du mouvement `id` (allumé). Rend un NOUVEL objet. */
export function setHandForce(hand, id, force) {
	const n = Math.round(+force);
	return { ...hand, [id]: Number.isFinite(n) ? Math.max(1, Math.min(HAND_MAX, n)) : HAND_DEFAULT };
}

// --- objectif et hauteur d'un être humain --------------------------------------------------

/** Objectif principal d'un téléphone : 26 mm (équivalent 24 × 36), capteur 4:3. */
export const PHONE_FOCAL = 26;
/** Côté long de l'image en équivalent 24 × 36 (diagonale 43,27 mm, 4:3) : la vidéo garde toute la largeur. */
const PHONE_LONG = 34.62;

/**
 * Angle de vue VERTICAL (°) de l'objectif du téléphone pour une vidéo d'aspect `aspect` (l / h) :
 * 16:9 → 41°, 9:16 (téléphone tenu droit) → 67°.
 */
export function phoneFov(aspect = 16 / 9) {
	const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
	const v = a >= 1 ? PHONE_LONG / a : PHONE_LONG;
	return (2 * Math.atan(v / 2 / PHONE_FOCAL)) / DEG;
}

/** Hauteur du téléphone au-dessus du sol (m) : d'accroupi à bras levé. */
export const HUMAN_LOW = 0.45;
export const HUMAN_HIGH = 2;
const KNEE = 0.25;

/**
 * Hauteur `y` ramenée DOUCEMENT entre accroupi et bras levé (`floorY` = niveau du sol) : intacte
 * au milieu, pente continue, jamais au-delà des bornes (une grue devient un bras qu'on lève).
 */
export function humanHeight(y, floorY) {
	if (!Number.isFinite(floorY) || !Number.isFinite(y)) return y;
	const lo = floorY + HUMAN_LOW + KNEE;
	const hi = floorY + HUMAN_HIGH - KNEE;
	if (y > hi) return hi + KNEE * (1 - Math.exp(-(y - hi) / KNEE));
	if (y < lo) return lo - KNEE * (1 - Math.exp((y - lo) / KNEE));
	return y;
}

// --- bruit ------------------------------------------------------------------------------------

function hash(i, s) {
	let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul((s | 0) + 0x9e3779b9, 0x165667b1);
	h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
	h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
	h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
}

/** Bruit de gradient 1D (Perlin), lisse (C2), à peu près dans [-1, 1]. */
function noise(x, s) {
	const i = Math.floor(x);
	const f = x - i;
	const g0 = hash(i, s) * 2 - 1;
	const g1 = hash(i + 1, s) * 2 - 1;
	const u = f * f * f * (f * (f * 6 - 15) + 10);
	const a = g0 * f;
	return 2 * (a + (g1 * (f - 1) - a) * u);
}

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10));
const step = (a, b, x) => smooth((x - a) / (b - a));

/**
 * Recadrages : toutes les ~2,6 s, la personne corrige son cadrage d'un petit geste rapide
 * (0,45 s) vers un nouveau décalage, puis le tient.
 */
function reframe(T, s, amp) {
	const P = 2.6;
	const i = Math.floor(T / P);
	const at = (j) => (hash(j, s + 1) * 2 - 1) * amp;
	const x = (T - (i * P + 0.8 * hash(i, s))) / 0.45;
	return at(i - 1) + (at(i) - at(i - 1)) * smooth(x);
}

// --- allure et ressorts ---------------------------------------------------------------------

/**
 * Temps déformé : vitesse 1 ± `a` (deux ondes lentes), intégrée exactement puis remise à l'échelle
 * pour finir à `D` ; strictement croissante (vitesse > 0). Sans fin (`D` infini) : intacte.
 */
function warper(D, a, s) {
	if (!(a > 0) || !(D > 0) || !Number.isFinite(D)) return (t) => t;
	const waves = [
		[TAU * 0.13, a * 0.6, hash(1, s) * TAU],
		[TAU * 0.31, a * 0.4, hash(2, s) * TAU]
	];
	const W = (t) => waves.reduce((acc, [w, amp, ph]) => acc + (amp / w) * (Math.sin(w * t + ph) - Math.sin(ph)), t);
	const WD = W(D);
	return (t) => (t <= 0 ? 0 : t >= D ? D : (W(t) * D) / WD);
}

/** Réponse impulsionnelle d'un ressort amorti (`f` Hz, `zeta`), en prises normalisées + retard moyen. */
function kernel(f, zeta, n = 16) {
	const w = TAU * f;
	const wd = w * Math.sqrt(1 - zeta * zeta);
	const L = 4.6 / (zeta * w);
	const taps = [];
	let sum = 0;
	for (let j = 0; j < n; j++) {
		const tau = ((j + 0.5) * L) / n;
		const h = Math.exp(-zeta * w * tau) * Math.sin(wd * tau);
		taps.push([tau, h]);
		sum += h;
	}
	let delay = 0;
	for (const tp of taps) {
		tp[1] /= sum;
		delay += tp[0] * tp[1];
	}
	return { taps, delay };
}

/** Le corps : souple, à peine de dépassement. La visée : plus vive, dépasse un peu, et en retard. */
const BODY = kernel(0.9, 0.8);
const AIM = kernel(1.25, 0.55);
const AIM_LAG = 0.12;

// --- la prise ---------------------------------------------------------------------------------

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (v) => {
	const l = Math.hypot(v[0], v[1], v[2]);
	return l > 1e-9 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 0];
};

/**
 * Pose « tenue à la main » du trajet `base` à l'instant `T` (s). `duration` : longueur du trajet
 * (les échantillons restent dans [0, durée] : avant, la personne attend ; après, elle s'arrête et
 * le ressort se pose) ; `Infinity` = sans fin (va-et-vient, Présenter), sans déformation du temps.
 */
export function humanize(base, T, { amount = 50, seed = 1, duration = Infinity } = {}) {
	const k = Math.max(0, Math.min(2, (Number.isFinite(+amount) ? +amount : 50) / 100));
	const D = duration > 0 ? duration : Infinity;
	const clampT = (t) => Math.min(D, Math.max(0, t));
	if (k === 0) {
		const b = base(clampT(T));
		return { p: [...b.p], q: [...b.q], f: b.f, rot: [0, 0, 0] };
	}
	const s = ((Number.isFinite(+seed) ? Math.round(+seed) : 1) * 7919) | 0;
	// ressorts et allure à fond dès 50 % (un téléphone stabilisé ne gomme pas le corps)
	const m = Math.min(1, 2 * k);
	const warp = warper(D, 0.15 * m, s + 11);
	const at = (t) => base(warp(clampT(t)));
	const now = at(T);

	// 2. corps et visée filtrés (non causaux : on regarde `delay` en avant)
	let p = now.p.map((x) => x * (1 - m));
	for (const [tau, w] of BODY.taps) p = add(p, at(T + BODY.delay - tau).p, w * m);
	let q = now.q.map((x) => x * (1 - m));
	for (const [tau, w] of AIM.taps) q = add(q, at(T + AIM.delay - AIM_LAG - tau).q, w * m);

	// repère de la personne : devant (à plat), à droite, en haut
	const fwd = norm([q[0] - p[0], 0, q[2] - p[2]]);
	const right = [-fwd[2], 0, fwd[0]];
	const UP = [0, 1, 0];

	// 3. marche : vitesse du trajet (m/s) → part de marche
	const a0 = at(T - 0.12).p;
	const a1 = at(T + 0.12).p;
	const speed = Math.hypot(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]) / 0.24;
	const walk = step(0.06, 0.5, speed) * k;
	const phase = TAU * 1.85 * T + 0.8 * noise(T * 0.35, s + 4);

	// 4. respiration, dérive du corps
	const breath = TAU * 0.26 * T + hash(3, s) * TAU;
	p = add(p, right, 0.022 * k * (noise(T * 0.16, s + 1) + 0.4 * noise(T * 0.41, s + 21)));
	p = add(p, UP, 0.014 * k * noise(T * 0.13, s + 2) + 0.004 * k * Math.sin(breath));
	p = add(p, fwd, 0.02 * k * noise(T * 0.11, s + 3));
	p = add(p, UP, 0.016 * walk * Math.sin(phase));
	p = add(p, right, 0.01 * walk * Math.sin(phase / 2));

	// main : tremblement (le stabilisateur ne laisse que le lent), corrections, pas, horizon
	const yaw =
		DEG * k * (0.55 * noise(T * 0.45, s + 5) + 0.2 * noise(T * 1.3, s + 6) + 0.06 * noise(T * 3.7, s + 7)) +
		DEG * reframe(T, s + 30, 0.35 * k) +
		DEG * 0.2 * walk * Math.sin(phase / 2 + 0.5);
	const pitch =
		DEG * k * (0.45 * noise(T * 0.5, s + 8) + 0.18 * noise(T * 1.4, s + 9) + 0.05 * noise(T * 3.9, s + 10)) +
		DEG * reframe(T, s + 40, 0.3 * k) +
		DEG * 0.12 * k * Math.sin(breath + 0.9) +
		DEG * 0.35 * walk * Math.sin(phase + 1.1);
	const roll =
		DEG * k * (1.1 * (hash(5, s) * 2 - 1) + 0.5 * noise(T * 0.32, s + 11) + 0.12 * noise(T * 1.1, s + 12)) +
		DEG * 0.6 * walk * Math.sin(phase / 2 + 0.3);

	return { p, q, f: now.f, rot: [yaw, pitch, roll] };
}

/**
 * Changement de mouvement (présentation) : fondu de la force `a` (mouvement précédent) vers `b`
 * (mouvement en cours), `s` de 0 à 1 pendant le fondu de caméra. Même graine, même trajet : un plan
 * sur pied (0) et un plan à la main s'enchaînent sans saut.
 */
export function humanizeBlend(base, T, { a = 0, b = 0, s = 1, seed = 1, duration = Infinity } = {}) {
	const o = { seed, duration };
	if (s >= 1 || a === b) return humanize(base, T, { ...o, amount: b });
	if (s <= 0) return humanize(base, T, { ...o, amount: a });
	const A = humanize(base, T, { ...o, amount: a });
	const B = humanize(base, T, { ...o, amount: b });
	const mix = (x, y) => x.map((v, i) => v + (y[i] - v) * s);
	return { p: mix(A.p, B.p), q: mix(A.q, B.q), f: A.f + (B.f - A.f) * s, rot: mix(A.rot, B.rot) };
}

/** Pour les tests : le temps déformé d'un trajet de `D` s. */
export const _warp = (D, amount = 50, seed = 1) => warper(D, 0.15 * Math.min(1, (2 * amount) / 100), ((Math.round(seed) * 7919) | 0) + 11);
