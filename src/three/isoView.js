/**
 * VUE ISOMÉTRIQUE (reprise de SlatShape ; kit 0.17.0) : projection PARALLÈLE, sans fuyantes, les trois axes à la même échelle.
 *
 * La caméra garde son type (toute la chaîne de rendu en dépend) : son angle passe à 2° et elle recule d'autant. L'objet garde
 * sa taille à l'écran, les fuyantes deviennent parallèles. Les vues prêtes, le zoom, la rotation marchent comme avant.
 *
 *   isoSwitch(camera, controls.target, true, { fov });   // `fov` = l'angle de la vue en perspective, pour y revenir
 *   isoClip(camera, centre, rayon);                      // à chaque image : plans de coupe (la caméra est très loin)
 *   direction de la vue : ISO_DIR (45° de côté, 35,26° de haut)
 *
 * PUR (sans three.js) : ne lit et n'écrit que `position`, `fov`, `near`, `far`.
 */
/** Angle de vue de la projection quasi parallèle (degrés). */
export const ISO_FOV = 2;
/** De l'objet vers la caméra. */
export const ISO_DIR = [1, 1, 1];
/** Sous cet angle, une caméra est en vue isométrique. */
export const isIso = (camera) => camera.fov < 5;

const tan = (deg) => Math.tan((deg * Math.PI) / 360);

/** Bascule la caméra autour du point qu'elle vise ; rend le rapport des distances. `updateProjectionMatrix` est fait. */
export function isoSwitch(camera, target, on, { fov = 35 } = {}) {
	const to = on ? ISO_FOV : fov;
	const k = tan(camera.fov) / tan(to);
	for (const a of ['x', 'y', 'z']) camera.position[a] = target[a] + (camera.position[a] - target[a]) * k;
	camera.fov = to;
	camera.updateProjectionMatrix?.();
	return k;
}

/**
 * Plans de coupe d'une vue isométrique : la caméra est vingt fois plus loin, ses plans se resserrent autour de ce qu'on
 * regarde (sinon la profondeur manque de finesse : les tôles minces clignotent). Rend vrai s'ils ont changé.
 * @param {{ x: number, y: number, z: number }} c milieu de l'objet  @param {number} front ce qu'on garde devant lui  @param {number} back et derrière
 */
export function isoClip(camera, c, front, back) {
	const d = Math.hypot(camera.position.x - c.x, camera.position.y - c.y, camera.position.z - c.z);
	const near = Math.max(front * 1e-3, d - front);
	const far = d + back;
	if (Math.abs(near - camera.near) < 1e-3 * front && Math.abs(far - camera.far) < 1e-3 * back) return false;
	camera.near = near;
	camera.far = far;
	camera.updateProjectionMatrix?.();
	return true;
}
