/**
 * Mouvements de caméra autour d'un OBJET posé sur un sol (sculpture, meuble, luminaire ; kit 0.17.0), à côté de ceux d'un
 * mur (SlatShape) et d'un escalier (Blondel). PUR (sans three.js), testé.
 *
 * `frame` = l'objet : `{ c: [x, y, z], R, H, floorY }` (m, y vers le haut) : centre, rayon de la sphère qui le contient,
 * hauteur, niveau du sol. Sa face regarde +z. Une pose = `{ p, q, f }` : caméra, point visé, angle vertical (°).
 */

/** Pensés pour l'écran (16:9), dans l'ordre de la carte Vidéo. */
export const OBJECT_DESKTOP = ['orbite', 'travelling', 'approche', 'grue', 'plongee'];
/** Pensés pour le téléphone (9:16). */
export const OBJECT_PHONE = ['vrille', 'elevation', 'tour'];
export const OBJECT_MOVES = [...OBJECT_DESKTOP, ...OBJECT_PHONE];

const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
/** Adouci aux deux bouts. */
export const easeMove = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Départ et arrivée en douceur, vitesse presque constante au milieu. */
export const softMove = (t) => t - Math.sin(2 * Math.PI * t) / (2 * Math.PI);

/** Distance (m) qui fait tenir une sphère de rayon R dans une image d'angle vertical `f` (°) et d'aspect `aspect`. */
export function fitObject(R, f, aspect = 16 / 9) {
	const v = (f * DEG) / 2;
	return (R / Math.sin(Math.min(v, Math.atan(Math.tan(v) * aspect)))) * 1.06;
}

/**
 * Pose du mouvement `id` à l'avancement `u` ∈ [0, 1] ; null s'il est inconnu. `fov` = angle de vue réglé (°, élargi en
 * vertical), `distance` = recul en % (100 = l'objet tient dans l'image).
 */
export function objectPose(id, frame, u, { aspect = 16 / 9, fov = 35, distance = 100 } = {}) {
	const { c, R, H } = frame;
	const floorY = frame.floorY ?? 0;
	const f = aspect < 1 ? Math.min(100, fov * 1.25) : fov;
	const k0 = clamp(distance, 25, 400) / 100;
	const d = fitObject(R, f, aspect) * k0;
	const low = floorY + 0.08; // la caméra ne passe jamais sous le sol
	const at = (az, el, dist) => [c[0] + Math.sin(az) * Math.cos(el) * dist, Math.max(low, c[1] + Math.sin(el) * dist), c[2] + Math.cos(az) * Math.cos(el) * dist];
	const q = [...c];
	const top = c[1] + H / 2;
	const foot = c[1] - H / 2;
	u = clamp(u, 0, 1);
	switch (id) {
		case 'orbite':
			// de trois quarts à trois quarts, par devant : jamais de profil, la première image est la vignette de la vidéo
			return { p: at((-64 + 128 * softMove(u)) * DEG, 12 * DEG, d), q, f };
		case 'travelling': {
			// on passe devant, de gauche à droite ; le regard reste sur l'objet
			const x = lerp(-0.62, 0.62, softMove(u)) * d;
			return { p: [c[0] + x, Math.max(low, c[1] + 0.06 * d), c[2] + 0.86 * d], q: [c[0] + x * 0.12, c[1], c[2]], f };
		}
		case 'approche': {
			// de loin, jusqu'au détail du haut
			const k = easeMove(u);
			const a = at(-28 * DEG, 10 * DEG, d * 1.5);
			const b = at(24 * DEG, 8 * DEG, d * 0.52);
			const qb = [c[0], lerp(c[1], top, 0.45), c[2]];
			return { p: a.map((v, i) => lerp(v, b[i] + (i === 1 ? qb[1] - c[1] : 0), k)), q: q.map((v, i) => lerp(v, qb[i], k)), f };
		}
		case 'grue':
		case 'elevation': {
			// la caméra s'élève du sol jusqu'au-dessus de l'objet, le regard monte avec elle
			const k = easeMove(u);
			const p = at(32 * DEG, 0, d * (id === 'elevation' ? 0.72 : 0.92));
			return { p: [p[0], lerp(low + 0.05, top + 0.75 * R, k), p[2]], q: [c[0], lerp(lerp(foot, c[1], 0.4), lerp(c[1], top, 0.55), k), c[2]], f };
		}
		case 'plongee': {
			// vu du dessus, puis l'objet se redresse ; la distance suit l'angle (cadrage tenu)
			const k = easeMove(u);
			return { p: at((-40 + 75 * k) * DEG, lerp(84, 10, k) * DEG, d), q, f };
		}
		case 'vrille': {
			// un tour complet en montant, tout près
			const k = easeMove(u);
			const p = at((20 + 360 * k) * DEG, 0, d * 0.78);
			return { p: [p[0], Math.max(low, lerp(foot + 0.2 * H, top + 0.35 * R, k)), p[2]], q: [c[0], lerp(lerp(foot, c[1], 0.6), lerp(c[1], top, 0.5), k), c[2]], f };
		}
		case 'tour': {
			// on marche autour, le téléphone à hauteur des yeux (ou de l'objet s'il est plus haut)
			const eye = Math.max(low, Math.min(floorY + 1.55, c[1] + 0.9 * R));
			const p = at((-60 + 240 * softMove(u)) * DEG, 0, d * 0.95);
			return { p: [p[0], eye, p[2]], q, f };
		}
		default:
			return null;
	}
}
