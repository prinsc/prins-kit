/**
 * Vue 3D d'un menu « Modèle 3D » (2026-12-23) : un objet en argile qu'on tourne, déplace ou étire à la main, avec les
 * anneaux et les flèches de three.js (`TransformControls`). Née dans SlatShape (`ModelStage`, le modèle devant son mur) ;
 * ici, tout ce qui ne dépend pas de l'outil : rendu à la demande, caméra, matières argile / fantôme, aimant des anneaux,
 * vues prêtes animées, caméra qui suit quand l'objet change de place ou d'échelle.
 *
 * L'outil en fait une classe fille : il range ses groupes dans `scene`, attache la poignée (`hold`) et écrit les trois
 * temps du geste - `grabbed()`, `moved()`, `released()` - puis ses calques (mur, sol…).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';

const DEG = Math.PI / 180;

export class TurnStage {
	/**
	 * @param {HTMLElement} host
	 * @param {{ views?: Record<string, number[]>, fov?: number }} [o] `views` : directions des vues prêtes (nom → [x, y, z])
	 */
	constructor(host, { views = {}, fov = 30 } = {}) {
		this.host = host;
		this.views = { iso: [0.55, 0.36, 0.75], ...views };
		// ⚠️ carte graphique rapide demandée : sur un Mac à deux puces, sans ça tout part sur la petite
		const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }));
		r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
		r.setClearColor(0x000000, 0);
		r.localClippingEnabled = true;
		host.appendChild(r.domElement);
		Object.assign(r.domElement.style, { display: 'block', width: '100%', height: '100%', touchAction: 'none' });
		this.scene = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera(fov, 1, 0.01, 1000);
		this.scene.add(this.camera, new THREE.HemisphereLight(0xffffff, 0x50545a, 1.25));
		// la lampe suit l'œil : le relief se lit de tous les côtés
		const head = new THREE.DirectionalLight(0xffffff, 1.9);
		head.position.set(0.4, 0.8, 1);
		head.target.position.set(0, 0, -1);
		this.camera.add(head, head.target);
		this.clay = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
		this.ghost = new THREE.MeshBasicMaterial({ color: 0x9aa0a8, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
		/** Ce que les vues prêtes cadrent. */
		this.center = new THREE.Vector3();
		this.radius = 1;

		this.controls = new OrbitControls(this.camera, r.domElement);
		this.controls.enableDamping = true;
		this.controls.zoomToCursor = true;
		this.controls.addEventListener('change', () => (this.dirty = true));
		this.controls.addEventListener('start', () => (this.anim = null));

		this.tc = new TransformControls(this.camera, r.domElement);
		this.tc.setSpace('world');
		this.tc.setSize(0.85);
		this.scene.add(this.tc.getHelper());
		// le cube du milieu (« tout agrandir ») est blanc transparent d'origine : invisible sur l'argile
		this.tc.getHelper().traverse((o) => {
			if (o.name === 'XYZ' && o.material && !o.material.wireframe && o.material.visible) (o.material.color.set(0x2b2f36), (o.material.opacity = 0.9));
		});
		this.busy = false;
		this.tc.addEventListener('change', () => (this.dirty = true));
		this.tc.addEventListener('dragging-changed', (e) => {
			this.controls.enabled = !e.value;
			this.busy = !!e.value;
			if (e.value) {
				this.anim = null;
				this.s0 = this.tc.object.scale.clone();
				this.grabbed();
			} else this.released();
		});
		this.tc.addEventListener('objectChange', () => {
			if (!this.busy) return;
			if (this.tc.mode === 'scale') this.grow();
			this.moved();
		});

		this.dirty = true;
		this.anim = null;
		this.ro = new ResizeObserver(() => this.resize());
		this.ro.observe(host);
		this.resize();
		r.setAnimationLoop(() => this.frame());
	}

	/**
	 * Étirer : three.js divise par la distance au centre, presque nulle quand on attrape la tige près du milieu (40 px :
	 * ×9). Ici on compte le CHEMIN parcouru : une longueur de poignée vers dehors double, vers dedans divise par deux.
	 * Cube du milieu : tout grandit ensemble, vers la droite ou le haut. (Objet non tourné : axes du monde.)
	 */
	grow() {
		const { axis, object, pointStart: a, pointEnd: b, size } = this.tc;
		const at = new THREE.Vector3().setFromMatrixPosition(object.matrixWorld);
		const long = (at.distanceTo(this.camera.position) * 1.9 * Math.tan((this.camera.fov * DEG) / 2) * size) / 8;
		const k = (way) => 2 ** Math.max(-4, Math.min(4, way / long));
		object.scale.copy(this.s0);
		if (axis === 'XYZ') {
			const m = this.camera.matrixWorld.elements;
			const d = b.clone().sub(a);
			object.scale.multiplyScalar(k((d.x * (m[0] + m[4]) + d.y * (m[1] + m[5]) + d.z * (m[2] + m[6])) / 2));
			return;
		}
		for (const c of ['x', 'y', 'z']) if (axis?.includes(c.toUpperCase())) object.scale[c] *= k((b[c] - a[c]) * (a[c] < 0 ? -1 : 1));
	}

	/** Le geste commence, avance, finit : à écrire par l'outil. */
	grabbed() {}
	moved() {}
	released() {}

	/** Poignée : `rotate` (anneaux), `translate` (flèches) ou `scale` (cubes) sur `object`, axes au choix ('xyz', 'y'…). */
	hold(object, mode = 'rotate', axes = 'xyz') {
		this.tc.attach(object);
		this.tc.setMode(mode);
		this.tc.showX = axes.includes('x');
		this.tc.showY = axes.includes('y');
		this.tc.showZ = axes.includes('z');
		this.dirty = true;
	}

	/** Montre ou cache la poignée. */
	setGizmo(on) {
		this.tc.enabled = !!on;
		this.tc.getHelper().visible = !!on;
		this.dirty = true;
	}

	/** Pas des anneaux (degrés, 0 = libre). */
	setSnap(deg) {
		this.tc.setRotationSnap(deg > 0 ? deg * DEG : null);
	}

	/** Distance d'où l'objet tient dans l'image. */
	get reach() {
		return (this.radius / Math.sin((this.camera.fov * DEG) / 2)) * (this.camera.aspect < 1 ? 1.15 / this.camera.aspect : 1.05);
	}

	/** Ce que les vues cadrent : règle aussi la profondeur de champ de la caméra et les bornes du zoom. */
	setBounds(center, radius) {
		this.center.copy(center);
		this.radius = Math.max(1e-6, radius);
		this.camera.near = this.radius / 200;
		this.camera.far = this.radius * 200;
		this.camera.updateProjectionMatrix();
		this.controls.minDistance = this.radius * 0.3;
		this.controls.maxDistance = this.radius * 14;
		this.dirty = true;
	}

	/** Vue prête (`views`), animée ou directe. */
	view(name = 'iso', animate = true) {
		this.look(new THREE.Vector3(...(this.views[name] ?? this.views.iso)), animate);
	}

	/** Recule ou avance pour que l'objet tienne dans l'image, sans changer de côté. */
	fit(animate = true) {
		this.look(this.camera.position.clone().sub(this.controls.target), animate);
	}

	look(dir, animate) {
		const toT = this.center.clone();
		const toP = dir.normalize().multiplyScalar(this.reach).add(toT);
		if (animate) this.anim = { t0: performance.now(), fromP: this.camera.position.clone(), toP, fromT: this.controls.target.clone(), toT };
		else {
			this.anim = null;
			this.camera.position.copy(toP);
			this.controls.target.copy(toT);
		}
		this.dirty = true;
	}

	/** L'objet passe de `from` à `to` et grandit de `k` : la caméra fait pareil, il ne bouge pas à l'écran. */
	follow(from, to, k = 1) {
		for (const v of [this.camera.position, this.controls.target]) v.sub(from).multiplyScalar(k).add(to);
		this.anim = null;
		this.controls.update();
		this.dirty = true;
	}

	/** L'objet est devenu trop grand ou trop petit dans l'image. */
	get lost() {
		const d = this.camera.position.distanceTo(this.controls.target) / this.reach;
		return d < 0.55 || d > 2.2;
	}

	frame() {
		if (this.anim) {
			const a = this.anim;
			const t = Math.min(1, (performance.now() - a.t0) / 500);
			const k = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
			this.camera.position.lerpVectors(a.fromP, a.toP, k);
			this.controls.target.lerpVectors(a.fromT, a.toT, k);
			if (t >= 1) this.anim = null;
			this.dirty = true;
		}
		if (this.controls.update() || this.dirty) {
			this.dirty = false;
			this.renderer.render(this.scene, this.camera);
		}
	}

	resize() {
		const w = Math.max(1, this.host.clientWidth);
		const h = Math.max(1, this.host.clientHeight);
		this.renderer.setSize(w, h, false);
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
		this.dirty = true;
	}

	/** Vide un groupe et libère ses formes et matières (calques refaits). */
	clear(group) {
		for (const c of [...group.children]) {
			group.remove(c);
			c.geometry?.dispose();
			c.material?.dispose();
		}
	}

	dispose() {
		this.renderer.setAnimationLoop(null);
		this.ro.disconnect();
		this.tc.detach();
		this.tc.dispose();
		this.controls.dispose();
		this.clay.dispose();
		this.ghost.dispose();
		this.renderer.dispose();
		this.renderer.domElement.remove();
	}
}
