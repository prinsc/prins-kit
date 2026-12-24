/**
 * Tourner autour du point VISÉ (SlatShape ; passé dans le kit en 0.17.0, Origami l'utilise) (2026-11-18 : « quand je pivote, il pivote par rapport au centre,
 * mais il faudrait pivoter là où j'ai mon curseur »).
 *
 * Au début d'une rotation (le bouton qu'OrbitControls réserve à la rotation, sans modificateur),
 * on vise la scène sous le pointeur. Point touché : c'est LUI le pivot. La caméra ET sa cible
 * tournent ensemble autour de ce point (lacet autour de la verticale, tangage autour de l'axe
 * droit de la caméra, mêmes sens et même vitesse qu'OrbitControls) : le point reste sous le
 * pointeur, la vue ne saute pas, la cible reste sur l'axe de visée (zoom et déplacement
 * inchangés). Amortissement comme OrbitControls. Rien sous le pointeur, ou un doigt : la rotation
 * habituelle autour de la cible. Aucun repère à l'écran (2026-11-18 : « il ne faut pas de points »).
 *
 * ZOOM vers le point visé (2026-11-18 : « le zoom est bizarre, il doit suivre le point du pivot ») :
 * la molette vise la SURFACE sous le pointeur (et plus le plan de la cible, qui faisait traverser
 * ce qu'on regarde). La cible glisse d'abord sur l'axe de visée jusqu'à la profondeur du point
 * (rien ne bouge à l'écran), puis caméra et cible se rapprochent du point par homothétie : il reste
 * sous le pointeur. Amorti, bornes de distance d'OrbitControls. Rien dessous : zoom habituel.
 *
 * POINT TROP LOIN (2026-12-03 : « si je clique sur une zone très loin de ma pièce et que je tourne, ça
 * pivote autour du point super loin, la caméra fait n'importe quoi ») : un point visé n'est un pivot (ou
 * le but du zoom) que s'il est près de ce qu'on regarde : à moins de `reach` × la distance caméra-cible
 * de la cible, ou dans la zone de l'objet (`focus()` de l'hôte : sphère autour du mur). Sinon (sol ou
 * mur à des dizaines de mètres) : rotation et zoom habituels autour de la cible.
 *
 * L'hôte appelle `tick()` à chaque image AVANT `controls.update()` (vrai = la vue a bougé).
 */
import * as THREE from 'three';

const _q = new THREE.Quaternion();
const _off = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _dir = new THREE.Vector3();

export class PivotOrbit {
	/**
	 * @param {import('three/examples/jsm/controls/OrbitControls.js').OrbitControls} controls
	 * @param {{ pick: (e: PointerEvent) => THREE.Vector3 | null, enabled?: () => boolean, onStart?: () => void, focus?: () => ({ center: THREE.Vector3, radius: number } | null), reach?: number }} o
	 */
	constructor(controls, { pick, enabled = () => true, onStart = null, focus = null, reach = 2.5 }) {
		this.controls = controls;
		this.camera = controls.object;
		this.dom = controls.domElement;
		this.rawPick = pick;
		this.focus = focus;
		this.reach = reach;
		// seuls les points proches de ce qu'on regarde servent de pivot / de but du zoom
		this.pick = (e) => {
			const p = pick(e);
			return p && this.near(p) ? p : null;
		};
		this.enabled = enabled;
		this.onStart = onStart;
		this.pivot = null;
		this.pending = [0, 0]; // lacet, tangage restant à appliquer
		this.drag = null;
		this.zoomPoint = null; // point visé par la molette
		this.zoomPending = 0; // ln(facteur) restant à appliquer
		this.zoomAt = null; // dernier point visé (réutilisé tant que le pointeur ne bouge pas)
		this.onWheel = (e) => this.wheel(e);
		this.dom.addEventListener('wheel', this.onWheel, { capture: true, passive: false });
		this.onDown = (e) => this.down(e);
		this.onMove = (e) => this.move(e);
		this.onUp = () => this.up();
		// phase de capture : passe AVANT OrbitControls (même élément)
		this.dom.addEventListener('pointerdown', this.onDown, { capture: true });
	}

	/** Le point est-il près de ce qu'on regarde ? (cible, ou zone de l'objet donnée par l'hôte) */
	near(p) {
		const t = this.controls.target;
		const d = this.camera.position.distanceTo(t);
		if (p.distanceTo(t) <= this.reach * Math.max(d, 1e-6)) return true;
		const f = this.focus?.();
		return !!f && p.distanceTo(f.center) <= f.radius;
	}

	down(e) {
		const c = this.controls;
		this.stop();
		if (!c.enabled || !c.enableRotate || e.pointerType === 'touch' || !this.enabled()) return;
		const act = [c.mouseButtons.LEFT, c.mouseButtons.MIDDLE, c.mouseButtons.RIGHT][e.button];
		if (act !== THREE.MOUSE.ROTATE || e.ctrlKey || e.metaKey || e.shiftKey) return;
		const p = this.pick(e);
		if (!p) return; // rien dessous : rotation habituelle autour de la cible
		this.pivot = p.clone();
		this.drag = { x: e.clientX, y: e.clientY };
		c.enableRotate = false; // OrbitControls laisse passer ce glisser
		window.addEventListener('pointermove', this.onMove);
		window.addEventListener('pointerup', this.onUp);
		window.addEventListener('pointercancel', this.onUp);
		this.onStart?.();
	}

	move(e) {
		const d = this.drag;
		if (!d) return;
		const k = (2 * Math.PI * this.controls.rotateSpeed) / Math.max(1, this.dom.clientHeight);
		this.pending[0] -= (e.clientX - d.x) * k;
		this.pending[1] -= (e.clientY - d.y) * k;
		d.x = e.clientX;
		d.y = e.clientY;
	}

	wheel(e) {
		const c = this.controls;
		if (!c.enabled || !c.enableZoom || !this.enabled()) return;
		const now = performance.now();
		const z = this.zoomAt;
		// une rafale de molette au même endroit : un seul lancer de rayon
		const P = z && now - z.t < 400 && Math.hypot(e.clientX - z.x, e.clientY - z.y) < 4 ? z.point : this.pick(e)?.clone();
		if (!P) {
			this.zoomAt = null;
			return; // rien dessous : OrbitControls (zoom vers le pointeur sur le plan de la cible)
		}
		e.preventDefault();
		e.stopImmediatePropagation();
		this.zoomAt = { point: P, x: e.clientX, y: e.clientY, t: now };
		if (this.zoomPoint !== P) {
			// la cible glisse sur l'axe de visée jusqu'à la profondeur du point (vue inchangée)
			const cam = this.camera;
			this.camera.getWorldDirection(_dir);
			const depth = Math.max(c.minDistance || 1e-3, _off.subVectors(P, cam.position).dot(_dir));
			c.target.copy(cam.position).addScaledVector(_dir, depth);
			this.zoomPoint = P;
		}
		const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 100 : e.deltaY;
		const k = Math.pow(0.95, (c.zoomSpeed ?? 1) * Math.abs(dy) * 0.01);
		this.zoomPending += dy > 0 ? -Math.log(k) : Math.log(k);
		this.onStart?.();
	}

	/** Rapproche (s < 1) ou éloigne caméra et cible du point P, bornes de distance comprises. */
	dolly(P, s) {
		const c = this.controls;
		const cam = this.camera;
		const d = cam.position.distanceTo(c.target);
		if (d < 1e-9) return;
		const nd = Math.min(c.maxDistance, Math.max(c.minDistance, d * s));
		const k = nd / d;
		cam.position.sub(P).multiplyScalar(k).add(P);
		c.target.sub(P).multiplyScalar(k).add(P);
	}

	up() {
		if (!this.drag) return;
		this.drag = null;
		this.controls.enableRotate = true;
		this.unlisten();
	}

	unlisten() {
		window.removeEventListener('pointermove', this.onMove);
		window.removeEventListener('pointerup', this.onUp);
		window.removeEventListener('pointercancel', this.onUp);
	}

	/** Coupe la rotation en cours (autre mouvement de caméra). */
	stop() {
		if (this.drag) {
			this.drag = null;
			this.controls.enableRotate = true;
			this.unlisten();
		}
		this.pivot = null;
		this.pending = [0, 0];
		this.zoomPoint = null;
		this.zoomPending = 0;
	}

	/** À chaque image, avant `controls.update()`. */
	tick() {
		const c = this.controls;
		const f = c.enableDamping ? c.dampingFactor : 1;
		let moved = false;
		if (this.zoomPoint) {
			const z = this.zoomPending;
			if (Math.abs(z) < 1e-4) {
				this.zoomPending = 0;
				this.zoomPoint = null;
			} else {
				this.dolly(this.zoomPoint, Math.exp(z * f));
				this.zoomPending = z * (1 - f);
				moved = true;
			}
		}
		if (!this.pivot) return moved;
		const [a, b] = this.pending;
		if (Math.abs(a) < 1e-5 && Math.abs(b) < 1e-5) {
			this.pending = [0, 0];
			if (!this.drag) this.pivot = null;
			return moved;
		}
		this.rotate(a * f, b * f);
		this.pending = [a * (1 - f), b * (1 - f)];
		return true;
	}

	rotate(yaw, pitch) {
		const c = this.controls;
		const cam = this.camera;
		const T = c.target;
		const P = this.pivot;
		_up.copy(cam.up).normalize();
		// butées d'azimut d'OrbitControls, quand l'hôte en pose (mur en vente : on ne passe pas derrière, 2026-12-14)
		if (Number.isFinite(c.minAzimuthAngle) && Number.isFinite(c.maxAzimuthAngle)) {
			const th = Math.atan2(cam.position.x - T.x, cam.position.z - T.z);
			yaw = Math.max(c.minAzimuthAngle, Math.min(c.maxAzimuthAngle, th + yaw)) - th;
		}
		// lacet : autour de la verticale qui passe par le pivot
		_q.setFromAxisAngle(_up, yaw);
		cam.position.sub(P).applyQuaternion(_q).add(P);
		T.sub(P).applyQuaternion(_q).add(P);
		// tangage : autour de l'axe droit de la caméra, borné par les angles polaires d'OrbitControls
		_off.subVectors(cam.position, T);
		const r = _off.length();
		if (r < 1e-9) return;
		const phi = Math.acos(Math.max(-1, Math.min(1, _off.dot(_up) / r)));
		const lo = Math.max(c.minPolarAngle, 1e-3);
		const hi = Math.min(c.maxPolarAngle, Math.PI - 1e-3);
		const b = Math.max(lo, Math.min(hi, phi + pitch)) - phi;
		if (Math.abs(b) < 1e-9) return;
		// droite = avant × haut ; tourner l'écart de +b autour d'elle augmente l'angle polaire de b
		_right.copy(_off).negate().cross(_up).normalize();
		_q.setFromAxisAngle(_right, b);
		cam.position.sub(P).applyQuaternion(_q).add(P);
		T.sub(P).applyQuaternion(_q).add(P);
	}

	dispose() {
		this.stop();
		this.dom.removeEventListener('pointerdown', this.onDown, { capture: true });
		this.dom.removeEventListener('wheel', this.onWheel, { capture: true });
	}
}
