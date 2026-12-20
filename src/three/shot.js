/**
 * Mouvement de caméra SUR MESURE (2026-11-19 : « pouvoir modifier la position de la caméra ;
 * Détail rasant part du milieu, j'aurais aimé qu'il parte de la gauche ; une timeline »).
 *
 * Un plan = des CLÉS `{ u, p, q, f }` : `u` = instant dans [0, 1] (× la durée de la vidéo),
 * `p` = position de la caméra, `q` = point visé (mètres, repère de la scène), `f` = angle de
 * vue vertical (°). Entre deux clés :
 *  - `smooth` (défaut) : Hermite cubique EN TEMPS, tangentes de Catmull-Rom (différence des
 *    voisines / écart de temps) : vitesse continue d'une clé à l'autre ; tangente nulle à la
 *    première et à la dernière clé (départ et arrivée adoucis), et sur une clé qui répète sa
 *    voisine (tenir un plan : la caméra ne dérive pas entre deux clés identiques) ;
 *  - `linear` : droite à vitesse constante entre deux clés.
 * Avant la première clé et après la dernière, la caméra tient la pose.
 *
 * Pur (sans three.js) : partagé par le viewer, la vue Plateau, `mergeParams` et les tests.
 */

export const SHOT_MAX_KEYS = 64;
/** Deux clés plus proches que ça (en `u`) n'en font qu'une. */
export const SHOT_EPS = 1e-4;
const FOV_MIN = 8;
const FOV_MAX = 110;

const round = (x, k = 1e4) => Math.round(x * k) / k;

function vec3(a) {
	if (!Array.isArray(a) || a.length !== 3) return null;
	const v = a.map((x) => +x);
	return v.every((x) => Number.isFinite(x) && Math.abs(x) < 1e4) ? v.map((x) => round(x)) : null;
}

/** Plan valide ou null (fichier, ancien projet, valeur venue d'ailleurs) : clés triées, uniques. */
export function normShot(s) {
	if (!s || typeof s !== 'object' || !Array.isArray(s.keys)) return null;
	const keys = [];
	for (const k of s.keys.slice(0, 4 * SHOT_MAX_KEYS)) {
		if (!k || typeof k !== 'object') continue;
		const u = +k.u;
		const p = vec3(k.p);
		const q = vec3(k.q);
		if (!Number.isFinite(u) || !p || !q) continue;
		const f = +k.f;
		keys.push({ u: Math.min(1, Math.max(0, round(u, 1e6))), p, q, f: Number.isFinite(f) && f > 0 ? round(Math.min(FOV_MAX, Math.max(FOV_MIN, f)), 100) : null });
	}
	keys.sort((a, b) => a.u - b.u);
	const out = [];
	for (const k of keys) {
		if (out.length && k.u - out[out.length - 1].u < SHOT_EPS) out[out.length - 1] = k;
		else out.push(k);
	}
	if (!out.length) return null;
	return { keys: out.slice(0, SHOT_MAX_KEYS), interp: s.interp === 'linear' ? 'linear' : 'smooth' };
}

/** Angle de chaque clé : le sien, sinon celui de la clé la plus proche qui en a un (ou null). */
function fovs(keys) {
	const f = keys.map((k) => (Number.isFinite(k.f) ? k.f : null));
	for (let i = 0; i < f.length; i++) {
		if (f[i] != null) continue;
		let best = null;
		for (let d = 1; d < f.length && best == null; d++) best = keys[i - d]?.f ?? keys[i + d]?.f ?? null;
		f[i] = best;
	}
	return f;
}

const same = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-6);

/** Tangente (dérivée en `u`) d'un canal à la clé `i` ; `V[i]` = valeur (tableau de nombres). */
function tangent(V, U, i) {
	const n = V.length;
	if (i <= 0 || i >= n - 1) return V[i].map(() => 0);
	if (same(V[i], V[i - 1]) || same(V[i], V[i + 1])) return V[i].map(() => 0);
	const du = U[i + 1] - U[i - 1];
	return V[i].map((_, c) => (V[i + 1][c] - V[i - 1][c]) / du);
}

function hermite(A, B, mA, mB, d, s) {
	const s2 = s * s;
	const s3 = s2 * s;
	const h00 = 2 * s3 - 3 * s2 + 1;
	const h10 = s3 - 2 * s2 + s;
	const h01 = -2 * s3 + 3 * s2;
	const h11 = s3 - s2;
	return A.map((a, c) => h00 * a + h10 * d * mA[c] + h01 * B[c] + h11 * d * mB[c]);
}

/** Pose à l'instant `u` ∈ [0, 1] : `{ p, q, f }` (f null si aucune clé n'a d'angle), ou null sans clé. */
export function evalShot(shot, u) {
	const K = shot?.keys;
	if (!K?.length) return null;
	const F = fovs(K);
	const at = (i) => ({ p: [...K[i].p], q: [...K[i].q], f: F[i] });
	if (K.length === 1 || !(u > K[0].u)) return at(0);
	const n = K.length;
	if (u >= K[n - 1].u) return at(n - 1);
	let i = 0;
	while (i < n - 2 && u >= K[i + 1].u) i++;
	const a = K[i];
	const b = K[i + 1];
	const d = b.u - a.u;
	const s = d > 0 ? (u - a.u) / d : 1;
	if (shot.interp === 'linear') {
		const lerp = (x, y) => x.map((v, c) => v + (y[c] - v) * s);
		return { p: lerp(a.p, b.p), q: lerp(a.q, b.q), f: F[i] == null ? null : F[i] + (F[i + 1] - F[i]) * s };
	}
	const U = K.map((k) => k.u);
	const chan = (get) => {
		const V = K.map(get);
		return hermite(V[i], V[i + 1], tangent(V, U, i), tangent(V, U, i + 1), d, s);
	};
	const f = F[i] == null ? null : chan((_, j) => [F[j]])[0];
	return { p: chan((k) => k.p), q: chan((k) => k.q), f: f == null ? null : Math.min(FOV_MAX, Math.max(FOV_MIN, f)) };
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function nearest(pt, pts) {
	let m = Infinity;
	for (const x of pts) m = Math.min(m, dist(pt, x));
	return m;
}

/**
 * Un mouvement prêt → le moins de clés possible. `sample(u)` → `{ p, q, f }` (pose du mouvement
 * à l'instant u). Départ + arrivée, puis une clé là où le trajet obtenu s'écarte le plus du vrai :
 * écart GÉOMÉTRIQUE (distance de chaque point du vrai trajet, position et visée, au trajet
 * obtenu), pas au même instant : le rythme adouci des clés diffère un peu de celui du mouvement
 * prêt, peu importe, et une ligne droite garde DEUX clés (faciles à déplacer). Jusqu'à `tol` (m)
 * ou `maxKeys`.
 */
export function fitShot(sample, { tol = 0.05, maxKeys = 8, samples = 48, interp = 'smooth' } = {}) {
	const U = Array.from({ length: samples + 1 }, (_, i) => i / samples);
	const truth = U.map((u) => sample(u));
	const make = (idx) => normShot({ interp, keys: idx.map((i) => ({ u: U[i], p: truth[i].p, q: truth[i].q, f: truth[i].f })) });
	/** Écart géométrique du plan au vrai trajet : `[écart, échantillon le plus loin]`. */
	const gap = (shot, skip = []) => {
		const dense = Array.from({ length: samples * 4 + 1 }, (_, j) => evalShot(shot, j / (samples * 4)));
		const P = dense.map((x) => x.p);
		const Q = dense.map((x) => x.q);
		let worst = -1;
		let err = 0;
		for (let j = 1; j < samples; j++) {
			if (skip.includes(j)) continue;
			const e = Math.max(nearest(truth[j].p, P), nearest(truth[j].q, Q));
			if (e > err) {
				err = e;
				worst = j;
			}
		}
		return [err, worst];
	};
	let idx = [0, samples];
	for (;;) {
		const shot = make(idx);
		const [err, worst] = gap(shot, idx);
		if (err <= tol || worst < 0 || idx.length >= Math.min(maxKeys, samples + 1)) {
			// même nombre de clés, régulièrement espacées, si elles tiennent aussi la tolérance :
			// plus simples à retoucher (0, ¼, ½, ¾, 1 plutôt que 0, 0,4, 0,5, 0,63, 1)
			const n = idx.length;
			if (n > 2) {
				const even = Array.from({ length: n }, (_, i) => Math.round((i * samples) / (n - 1)));
				const evenShot = make(even);
				// (jusqu'à 1,5 × la tolérance : quelques centimètres à plusieurs mètres, invisibles)
				if (gap(evenShot)[0] <= Math.max(tol, err) * 1.5) return evenShot;
			}
			return shot;
		}
		idx = [...idx, worst].sort((a, b) => a - b);
	}
}

/** Écart maximal (m) entre un plan et un trajet échantillonné, au même instant (tests, contrôle). */
export function shotError(shot, sample, samples = 48) {
	let e = 0;
	for (let j = 0; j <= samples; j++) {
		const u = j / samples;
		const a = evalShot(shot, u);
		const b = sample(u);
		e = Math.max(e, dist(a.p, b.p), dist(a.q, b.q));
	}
	return e;
}

/** Rang de la clé à l'instant `u` (à `eps` près), ou -1. */
export function keyAt(shot, u, eps = SHOT_EPS) {
	const K = shot?.keys ?? [];
	let best = -1;
	let d = eps;
	K.forEach((k, i) => {
		const x = Math.abs(k.u - u);
		if (x <= d) {
			d = x;
			best = i;
		}
	});
	return best;
}

/**
 * Pose une clé (`{ u, p, q, f }`) : remplace celle qui est au même instant (à `eps` près),
 * sinon l'insère. → `{ shot, index }`. Au-delà de `SHOT_MAX_KEYS` clés : rien ne change (index -1).
 */
export function setKey(shot, key, eps = SHOT_EPS) {
	const keys = [...(shot?.keys ?? [])];
	const i = keyAt(shot, key.u, eps);
	if (i >= 0) keys[i] = { ...key, u: keys[i].u };
	else if (keys.length >= SHOT_MAX_KEYS) return { shot, index: -1 };
	else keys.push(key);
	const next = normShot({ interp: shot?.interp, keys });
	return { shot: next, index: keyAt(next, i >= 0 ? keys[i].u : key.u) };
}

/** Déplace la clé `i` à l'instant `u`, sans dépasser ses voisines (l'ordre des clés ne change pas). */
export function moveKey(shot, i, u, gap = 1e-3) {
	const K = shot?.keys;
	if (!K?.[i]) return shot;
	const lo = i > 0 ? K[i - 1].u + gap : 0;
	const hi = i < K.length - 1 ? K[i + 1].u - gap : 1;
	const keys = K.map((k, j) => (j === i ? { ...k, u: round(Math.min(hi, Math.max(lo, u))) } : k));
	return { ...shot, keys };
}

/** Retire la clé `i` (la dernière ne part jamais : un plan a au moins une clé). */
export function deleteKey(shot, i) {
	const K = shot?.keys;
	if (!K?.[i] || K.length <= 1) return shot;
	return { ...shot, keys: K.filter((_, j) => j !== i) };
}

/** Change une clé (position, visée, angle) sans toucher à son instant. */
export function updateKey(shot, i, patch) {
	const K = shot?.keys;
	if (!K?.[i]) return shot;
	return normShot({ ...shot, keys: K.map((k, j) => (j === i ? { ...k, ...patch, u: k.u } : k)) });
}

// --- plusieurs clés à la fois (2026-11-19 : « choisir plusieurs keys pour changer la valeur ») ---

const uniq = (idx, n) => [...new Set(idx)].filter((i) => Number.isInteger(i) && i >= 0 && i < n).sort((a, b) => a - b);

/**
 * Décale dans le temps les clés `idx` de `du` (même décalage pour toutes : le groupe garde ses
 * écarts). Borné pour qu'aucune ne passe une voisine NON choisie (ni 0, ni 1) : l'ordre des clés
 * ne change jamais.
 */
export function moveKeys(shot, idx, du, gap = 1e-3) {
	const K = shot?.keys;
	if (!K?.length) return shot;
	const set = uniq(idx, K.length);
	if (!set.length || !Number.isFinite(du)) return shot;
	const on = new Set(set);
	let lo = -Infinity;
	let hi = Infinity;
	for (const i of set) {
		const prev = i > 0 && !on.has(i - 1) ? K[i - 1].u + gap : i === 0 ? 0 : -Infinity;
		const next = i < K.length - 1 && !on.has(i + 1) ? K[i + 1].u - gap : i === K.length - 1 ? 1 : Infinity;
		lo = Math.max(lo, prev - K[i].u);
		hi = Math.min(hi, next - K[i].u);
	}
	const d = lo > hi ? 0 : Math.min(hi, Math.max(lo, du));
	return { ...shot, keys: K.map((k, i) => (on.has(i) ? { ...k, u: round(k.u + d) } : k)) };
}

/** Ajoute le même décalage `delta` ([dx, dy, dz], m) à la position (`p`) ou au point visé (`q`) des clés `idx`. */
export function offsetKeys(shot, idx, part, delta) {
	const K = shot?.keys;
	if (!K?.length || (part !== 'p' && part !== 'q') || !Array.isArray(delta)) return shot;
	const on = new Set(uniq(idx, K.length));
	return normShot({ ...shot, keys: K.map((k, i) => (on.has(i) ? { ...k, [part]: k[part].map((x, c) => x + (+delta[c] || 0)) } : k)) });
}

/** Champs d'une clé : position `px py pz`, point visé `qx qy qz` (m), angle `f` (°). */
export const KEY_FIELDS = ['px', 'py', 'pz', 'qx', 'qy', 'qz', 'f'];

/** Valeur d'un champ d'une clé. */
export function keyField(k, field) {
	if (!k) return null;
	if (field === 'f') return k.f;
	const c = 'xyz'.indexOf(field[1]);
	return (field[0] === 'p' ? k.p : field[0] === 'q' ? k.q : null)?.[c] ?? null;
}

/** Même valeur (ABSOLUE) pour un champ de toutes les clés `idx` (« toutes à 1,6 m de haut »). */
export function setKeysField(shot, idx, field, value) {
	const K = shot?.keys;
	if (!K?.length || !KEY_FIELDS.includes(field) || !Number.isFinite(value)) return shot;
	const on = new Set(uniq(idx, K.length));
	const c = 'xyz'.indexOf(field[1]);
	return normShot({
		...shot,
		keys: K.map((k, i) => {
			if (!on.has(i)) return k;
			if (field === 'f') return { ...k, f: value };
			const part = field[0];
			return { ...k, [part]: k[part].map((x, j) => (j === c ? value : x)) };
		})
	});
}

/** Retire les clés `idx` ; il en reste toujours au moins une. */
export function deleteKeys(shot, idx) {
	const K = shot?.keys;
	if (!K?.length) return shot;
	const on = new Set(uniq(idx, K.length));
	const keys = K.filter((_, i) => !on.has(i));
	return keys.length ? { ...shot, keys } : { ...shot, keys: [K[0]] };
}

/**
 * La durée du plan passe de `from` à `to` secondes (2026-12-20, SlatShape : « une vidéo de 12 secondes, ma dernière clé à
 * 9 secondes ; je mets 9 secondes : elle doit être à 9 secondes, toujours ») : chaque clé garde son instant EN SECONDES,
 * le trajet est le même jusqu'à la fin. Plus court : comme une coupe au montage, le plan s'arrête où la caméra était à cet
 * instant (une clé y est posée) et les clés d'après tombent. Plus long : la caméra attend après la dernière clé.
 */
export function retimeShot(shot, from, to) {
	const s = normShot(shot);
	if (!s || !(from > 0) || !(to > 0) || Math.abs(from - to) < 1e-9) return s;
	const k = from / to;
	const keys = s.keys.filter((x) => x.u * k <= 1 + SHOT_EPS).map((x) => ({ ...x, u: Math.min(1, x.u * k) }));
	const last = keys[keys.length - 1];
	if (keys.length < s.keys.length && (!last || last.u < 1 - SHOT_EPS)) {
		const e = evalShot(s, to / from);
		keys.push({ u: 1, p: e.p, q: e.q, f: e.f });
	}
	return normShot({ ...s, keys });
}

/**
 * Un mouvement enregistré sur un mur `from` ({ W, H }, m) appliqué à un mur `to` : mise à
 * l'échelle autour du centre du mur (le rapport à la plus grande dimension est gardé : la caméra
 * recule devant un mur plus grand), angles inchangés.
 */
export function rescaleShot(shot, from, to) {
	const s0 = Math.max(+from?.W || 0, +from?.H || 0);
	const s1 = Math.max(+to?.W || 0, +to?.H || 0);
	if (!shot?.keys?.length || !(s0 > 0) || !(s1 > 0)) return shot;
	const k = s1 / s0;
	const map = (v) => [(v[0] - from.W / 2) * k + to.W / 2, (v[1] - from.H / 2) * k + to.H / 2, v[2] * k];
	return normShot({ ...shot, keys: shot.keys.map((key) => ({ ...key, p: map(key.p), q: map(key.q) })) });
}

/**
 * Fichier d'un mouvement (« Enregistrer sous » → Télécharger). `format` = la marque de l'outil (`slatshape-move`,
 * `blondel-move`) : un fichier ne s'ouvre que dans l'outil qui l'a écrit. `wall` = taille du sujet { W, H } (m).
 */
export const MOVE_FORMAT = 'kltk-move';

export function moveToFile({ name, shot, wall, duration }, format = MOVE_FORMAT) {
	return JSON.stringify({ format, version: 1, name: String(name ?? '').slice(0, 80), wall: { W: +wall?.W || 0, H: +wall?.H || 0 }, duration: +duration || 12, shot: normShot(shot) }, null, 1);
}

/** Relit un fichier de mouvement (texte JSON) : `{ name, shot, wall, duration }`, ou une erreur. */
export function moveFromFile(text, format = MOVE_FORMAT) {
	let o;
	try {
		o = JSON.parse(text);
	} catch {
		throw new Error('json');
	}
	if (!o || o.format !== format) throw new Error('format');
	const shot = normShot(o.shot);
	if (!shot) throw new Error('keys');
	const W = +o.wall?.W;
	const H = +o.wall?.H;
	const d = +o.duration;
	return { name: String(o.name ?? '').slice(0, 80), shot, wall: W > 0 && H > 0 ? { W, H } : null, duration: Number.isFinite(d) && d > 0 ? Math.min(180, d) : null };
}

/**
 * Colle des clés (copiées ou dupliquées, 2026-11-19 : « pouvoir dupliquer la clé qu'on veut ») :
 * la première tombe à `u0`, les autres gardent leurs écarts ; une copie qui tombe sur une clé
 * existante (à `eps` près) la remplace ; celles qui sortent de [0, 1] sont laissées.
 * → `{ shot, index }` (rangs des copies), ou null (rien à coller, ou plus de `SHOT_MAX_KEYS` clés).
 */
export function pasteKeys(shot, keys, u0, eps = SHOT_EPS) {
	if (!keys?.length || !Number.isFinite(u0)) return null;
	const first = Math.min(...keys.map((k) => k.u));
	const copies = keys
		.map((k) => ({ ...k, p: [...k.p], q: [...k.q], u: round(u0 + (k.u - first)) }))
		.filter((k) => k.u >= -1e-9 && k.u <= 1 + 1e-9);
	if (!copies.length) return null;
	const kept = (shot?.keys ?? []).filter((k) => !copies.some((c) => Math.abs(c.u - k.u) < eps));
	if (kept.length + copies.length > SHOT_MAX_KEYS) return null;
	const next = normShot({ interp: shot?.interp, keys: [...kept, ...copies] });
	return { shot: next, index: copies.map((c) => keyAt(next, Math.min(1, Math.max(0, c.u)), eps)).filter((i) => i >= 0) };
}

/**
 * Où poser le double des clés `idx` : à `uHere` (la tête de lecture) si aucune clé n'y est ; sinon
 * juste APRÈS le groupe (`step` plus loin, ou à mi-chemin de la clé suivante si elle est plus
 * près), et s'il n'y a plus de place après, juste avant.
 */
export function duplicateAt(shot, idx, uHere, step, eps = SHOT_EPS) {
	const K = shot?.keys ?? [];
	const sel = [...new Set(idx)].filter((i) => K[i]).sort((a, b) => a - b);
	if (!sel.length) return null;
	if (keyAt(shot, uHere, eps) < 0) return uHere;
	const first = K[sel[0]].u;
	const last = K[sel[sel.length - 1]].u;
	const span = last - first;
	const next = K.find((k, i) => k.u > last + eps && !sel.includes(i));
	const after = last + (next ? Math.min(step, (next.u - last) / 2) : step);
	if (after + span <= 1 + 1e-9) return after;
	const prev = [...K].reverse().find((k, i) => k.u < first - eps && !sel.includes(K.length - 1 - i));
	return Math.max(0, first - (prev ? Math.min(step, (first - prev.u) / 2) : step) - span);
}
