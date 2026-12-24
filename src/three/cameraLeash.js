/**
 * La caméra ne se perd plus (kit 0.17.0 ; Eléazar, 2026-12-23 : « une genre de box de laquelle on ne peut pas sortir : une
 * grosse box, mais une box quand même ; là je peux aller à l'infini et je ne retrouve plus ma forme »).
 *
 * `maxDistance` d'OrbitControls ne suffit pas : il borne l'écart au point VISÉ, et ce point s'en va (déplacement, zoom vers
 * le pointeur). Ici deux bornes, tirées de l'objet :
 *  - le point visé reste dans la boîte de l'objet, un peu agrandie (`room` × son rayon) ;
 *  - la caméra reste à moins de `far` de son centre : là où l'objet n'occupe plus que `share` de la vue, quel que soit
 *    l'objectif. Reculer ramène donc toujours l'objet à l'image.
 * Rien ne saute : le zoom s'arrête net à la borne, un dépassement se résorbe en douceur (`ease` par image).
 *
 *   // à chaque image, avant `controls.update()` ; vrai = la vue a bougé
 *   if (leashControls(controls, { min, max }, { hold: !gesteEnCours })) dirty = true;
 *
 * PUR (sans three.js) : ne lit que `position`, `target`, `fov`, `aspect` ; toute unité.
 */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const RAD = Math.PI / 180;

/** Distance où une boule de rayon `R` n'occupe plus que `share` du plus petit côté de la vue. */
export function leashFar(R, fov = 35, aspect = 1.6, share = 0.25) {
	return R / (share * Math.tan((fov * RAD) / 2) * Math.min(1, aspect || 1));
}

/**
 * Pose `{ p, q }` (caméra, point visé) ramenée dans les bornes de l'objet `{ min, max }`. Le point visé d'abord (la
 * caméra se déplace d'autant : la vue ne tourne pas), la caméra ensuite, sur sa ligne de visée. Rend aussi `out`, de
 * combien le point visé dépassait, et `reach`, la distance permise dans cette direction.
 */
export function leashPose({ p, q }, { min, max }, { far, room = 0.35 } = {}) {
	const c = [0, 1, 2].map((i) => (min[i] + max[i]) / 2);
	const R = Math.max(1e-6, Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2);
	const t = q.map((v, i) => clamp(v, min[i] - room * R, max[i] + room * R));
	const d = p.map((v, i) => v - q[i]);
	const L = Math.hypot(...d) || 1e-9;
	const u = d.map((v) => v / L);
	// sortie de la sphère de rayon `far`, depuis le point visé, vers la caméra
	const o = t.map((v, i) => v - c[i]);
	const b = o[0] * u[0] + o[1] * u[1] + o[2] * u[2];
	const lim = Math.max(far, 2 * R);
	const reach = -b + Math.sqrt(Math.max(0, b * b - (o[0] * o[0] + o[1] * o[1] + o[2] * o[2]) + lim * lim));
	const k = Math.min(L, reach);
	return { p: t.map((v, i) => v + u[i] * k), q: t, reach, out: Math.hypot(...t.map((v, i) => v - q[i])) };
}

const last = new WeakMap(); // contrôles → dépassements de l'image d'avant (point visé, recul)

/**
 * La laisse sur des contrôles de caméra (OrbitControls, ou tout objet `{ object, target, maxDistance }`). `hold` : la pose
 * vient d'un film ou d'une clé, on n'y touche pas (elle peut être hors des bornes) ; seul le zoom est borné.
 * Un geste, même lancé fort, ne dépasse la borne que de `soft` × le rayon ; une pose de film lointaine reprise à la main
 * revient petit à petit.
 */
export function leashControls(controls, box, { share = 0.25, room = 0.35, ease = 0.25, soft = 0.12, hold = false } = {}) {
	const cam = controls.object;
	const T = controls.target;
	const p = [cam.position.x, cam.position.y, cam.position.z];
	const q = [T.x, T.y, T.z];
	const size = Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]) / 2;
	const r = leashPose({ p, q }, box, { far: leashFar(size, cam.fov, cam.aspect, share), room });
	const L = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1e-9;
	const over = Math.max(0, L - r.reach);
	// au-delà de la borne, on ne recule plus ; on ne ramène pas non plus d'un coup (OrbitControls couperait net)
	controls.maxDistance = Math.max(r.reach, L, controls.minDistance || 0);
	const was = last.get(controls) ?? [0, 0];
	if (hold || Math.max(r.out, over) < 1e-4 * size) {
		last.set(controls, hold ? [r.out, over] : [0, 0]);
		return false;
	}
	const less = (x, w) => (x < 2e-3 * size ? 0 : Math.min(x, Math.max(w, soft * size)) * (1 - ease));
	const a = less(r.out, was[0]);
	const b = less(over, was[1]);
	last.set(controls, [a, b]);
	const k = r.out > 0 ? a / r.out : 0;
	const t = r.q.map((v, i) => v + (q[i] - v) * k);
	const d = Math.min(L, r.reach + b) / L;
	T.set(...t);
	cam.position.set(...t.map((v, i) => v + (p[i] - q[i]) * d));
	return true;
}
