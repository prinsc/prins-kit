/**
 * Vue PLATEAU du studio vidéo (SlatShape ; passée dans le kit le 2026-12-17, Blondel la reprend) (2026-11-19 : « le mode Vidéo sépare le canvas en deux : d'un
 * côté le rendu, de l'autre une autre caméra qui permet de voir la caméra qui enregistrera, pour
 * la déplacer »).
 *
 * La MÊME scène que le viewer, vue par une seconde caméra libre, dans un second rendu (son propre
 * canevas : la vue de gauche garde tout son moteur, ses contrôles et sa chaîne de rendu). Rendue
 * en ARGILE (`overrideMaterial` matcap, sans ombre, sans HDRI) : un second rendu réaliste
 * doublerait textures, HDRI et cartes d'ombre sur la carte graphique. Par-dessus (scène `hud`,
 * profondeur partagée) : la caméra qui filme (pyramide de visée au format de la vidéo, ligne de
 * visée), le trajet du plan, ses clés (boule = caméra, losange = point visé), et des poignées
 * (TransformControls) sur la clé choisie.
 *
 * `source` = ce que l'outil montre (mètres, repère de sa scène) :
 *   `scene`, `camera` (la caméra qui filme), `aim` (Vector3 : le point qu'elle vise), `offline` (rien à dessiner),
 *   `subject()` (Box3 du sujet : mur, escalier), `helpers()` (aides d'écran masquées dans l'argile : cotes, étiquettes…).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { evalShot } from './shot.js';
import { leashControls } from './cameraLeash.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Matcap « argile » dessiné à la volée (aucun fichier à charger). */
function clayMatcap() {
	const n = 128;
	const c = document.createElement('canvas');
	c.width = c.height = n;
	const g = c.getContext('2d');
	const r = g.createRadialGradient(n * 0.38, n * 0.3, n * 0.02, n * 0.5, n * 0.5, n * 0.52);
	r.addColorStop(0, '#ffffff');
	r.addColorStop(0.45, '#c9c4bc');
	r.addColorStop(0.85, '#6f6b66');
	r.addColorStop(1, '#3a3836');
	g.fillStyle = r;
	g.fillRect(0, 0, n, n);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

export class DirectorView {
	/**
	 * @param {{ scene: THREE.Scene, camera: THREE.PerspectiveCamera, aim: THREE.Vector3, offline?: boolean, subject: () => THREE.Box3, helpers?: () => (THREE.Object3D | null | undefined)[] }} source
	 * @param {HTMLElement} container
	 * @param {{ onPickKey?: (i: number, part: 'p'|'q', add: boolean) => void, onMoveKey?: (i: number, part: 'p'|'q', xyz: number[], done: boolean) => void }} o
	 */
	constructor(source, container, { onPickKey = null, onMoveKey = null } = {}) {
		this.v = source;
		this.container = container;
		this.onPickKey = onPickKey;
		this.onMoveKey = onMoveKey;
		this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;
		const dom = this.renderer.domElement;
		dom.style.display = 'block';
		container.appendChild(dom);

		this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 2000);
		this.controls = new OrbitControls(this.camera, dom);
		this.controls.enableDamping = true;
		this.controls.dampingFactor = 0.1;
		this.controls.zoomToCursor = true;
		this.controls.addEventListener('change', () => (this.dirty = true));
		this.controls.addEventListener('start', () => (this.anim = null));

		this.clay = new THREE.MeshMatcapMaterial({ matcap: clayMatcap() });
		this.bg = new THREE.Color('#151515');
		this.fog = new THREE.Fog('#151515', 90, 320);

		// aides (mètres, repère de la scène)
		this.hud = new THREE.Scene();
		this.accent = new THREE.Color('#3ee08f');
		const line = (color, opacity = 1) => new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
		this.gizmoMat = line(this.accent);
		this.gizmo = new THREE.LineSegments(new THREE.BufferGeometry(), this.gizmoMat);
		this.gizmo.frustumCulled = false;
		// couleurs lisibles sur l'argile CLAIRE du sol comme sur le fond sombre (2026-12-08 : « les boules
		// blanches, on ne les voit pas, blanc sur sol blanc ») : caméra en orange, visée en bleu, liseré sombre
		this.aimMat = new THREE.LineDashedMaterial({ color: '#3d9bff', dashSize: 0.08, gapSize: 0.06, transparent: true, opacity: 0.8 });
		this.aim = new THREE.Line(new THREE.BufferGeometry(), this.aimMat);
		this.aim.frustumCulled = false;
		this.pathMat = line(this.accent, 0.95);
		this.path = new THREE.Line(new THREE.BufferGeometry(), this.pathMat);
		this.path.frustumCulled = false;
		this.qPathMat = new THREE.LineDashedMaterial({ color: '#3d9bff', dashSize: 0.06, gapSize: 0.06, transparent: true, opacity: 0.75 });
		this.qPath = new THREE.Line(new THREE.BufferGeometry(), this.qPathMat);
		this.qPath.frustumCulled = false;
		this.links = new THREE.LineSegments(new THREE.BufferGeometry(), line('#6b6b6b', 0.75));
		this.links.frustumCulled = false;
		this.keys = new THREE.Group();
		this.hud.add(this.gizmo, this.aim, this.path, this.qPath, this.links, this.keys);
		this.ball = new THREE.SphereGeometry(1, 20, 14);
		this.diamond = new THREE.OctahedronGeometry(1);
		this.keyMat = new THREE.MeshBasicMaterial({ color: '#ff8a2a' });
		this.selMat = new THREE.MeshBasicMaterial({ color: this.accent });
		this.qMat = new THREE.MeshBasicMaterial({ color: '#3d9bff' });
		// liseré : coque arrière un peu plus grande, presque noire (se voit sur le blanc ET le noir grâce à la couleur)
		this.rimMat = new THREE.MeshBasicMaterial({ color: '#101010', side: THREE.BackSide });

		// poignées de la clé choisie
		this.proxy = new THREE.Object3D();
		this.hud.add(this.proxy);
		this.tc = new TransformControls(this.camera, dom);
		this.tc.setSize(0.8);
		this.hud.add(this.tc.getHelper());
		this.tc.addEventListener('dragging-changed', (e) => {
			this.controls.enabled = !e.value;
			if (!e.value && this.lead >= 0) this.onMoveKey?.(this.lead, this.part, this.proxy.position.toArray(), true);
		});
		this.tc.addEventListener('objectChange', () => {
			if (this.lead >= 0) this.onMoveKey?.(this.lead, this.part, this.proxy.position.toArray(), false);
		});
		this.tc.addEventListener('change', () => (this.dirty = true));

		// clic (sans glisser) sur une clé = la choisir
		this.raycaster = new THREE.Raycaster();
		this.onDown = (e) => (this.down = e.button === 0 && !this.tc.dragging ? [e.clientX, e.clientY] : null);
		this.onUp = (e) => {
			const d = this.down;
			this.down = null;
			if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 4 || this.tc.dragging) return;
			const hit = this.pick(e);
			if (hit) this.onPickKey?.(hit.i, hit.part, e.shiftKey || e.metaKey || e.ctrlKey);
		};
		dom.addEventListener('pointerdown', this.onDown);
		dom.addEventListener('pointerup', this.onUp);

		this.shot = null;
		this.picked = [];
		this.lead = -1;
		this.part = 'p';
		this.dirty = true;
		this.last = new Float32Array(18);
		this.lastT = performance.now();
		this.ro = new ResizeObserver(() => this.resize());
		this.ro.observe(container);
		this.resize();
		this.view('three', false);
		this.renderer.setAnimationLoop(() => this.tick());
	}

	setAccent(color) {
		this.accent.set(color);
		this.gizmoMat.color.set(color);
		this.pathMat.color.set(color);
		this.selMat.color.set(color);
		this.dirty = true;
	}

	setBackground(color) {
		this.bg.set(color);
		this.fog.color.set(color);
		this.dirty = true;
	}

	/**
	 * Plan à montrer, clés choisies (`picked`), clé principale (`lead`, -1 = aucune : ses poignées
	 * déplacent tout le groupe) et poignée (`part` : caméra ou point visé).
	 */
	setShot(shot, picked = [], lead = -1, part = 'p') {
		const first = !this.shot?.keys?.length && shot?.keys?.length;
		this.shot = shot;
		this.picked = picked.filter((i) => shot?.keys?.[i]);
		this.lead = shot?.keys?.[lead] ? lead : -1;
		this.part = part === 'q' ? 'q' : 'p';
		const K = shot?.keys ?? [];
		// trajet de la caméra et de son point visé
		const N = 160;
		const P = [];
		const Q = [];
		if (K.length > 1) {
			for (let j = 0; j <= N; j++) {
				const e = evalShot(shot, j / N);
				P.push(...e.p);
				Q.push(...e.q);
			}
		}
		this.path.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
		this.qPath.geometry.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3));
		this.qPath.computeLineDistances();
		// clés : boule = caméra, losange = point visé (ce que la caméra filme), trait entre les deux
		// pour CHAQUE clé (2026-11-19 : « le point que la caméra filme doit pouvoir bouger »)
		while (this.keys.children.length) this.keys.remove(this.keys.children[0]);
		const L = [];
		const on = new Set(this.picked);
		K.forEach((k, i) => {
			const sel = on.has(i);
			const lead = i === this.lead;
			const b = new THREE.Mesh(this.ball, sel && (this.part === 'p' || !lead) ? this.selMat : this.keyMat);
			b.position.fromArray(k.p);
			b.userData = { i, part: 'p', r: lead && this.part === 'p' ? 0.017 : sel ? 0.014 : 0.011 };
			const d = new THREE.Mesh(this.diamond, sel && (this.part === 'q' || !lead) ? this.selMat : this.qMat);
			d.position.fromArray(k.q);
			d.userData = { i, part: 'q', r: lead && this.part === 'q' ? 0.016 : sel ? 0.012 : 0.01 };
			// liserés (enfants : le clic ne vise que la clé, cf. `pick`, non récursif)
			for (const m of [b, d]) {
				const rim = new THREE.Mesh(m.geometry, this.rimMat);
				rim.scale.setScalar(1.32);
				m.add(rim);
			}
			this.keys.add(b, d);
			L.push(...k.p, ...k.q);
		});
		this.links.geometry.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
		// poignées sur la clé principale (pas pendant qu'on la tire : on garderait l'ancienne place)
		if (this.lead >= 0) {
			if (!this.tc.dragging) this.proxy.position.fromArray(K[this.lead][this.part]);
			if (this.tc.object !== this.proxy) this.tc.attach(this.proxy);
		} else this.tc.detach();
		// premier trajet reçu : le Plateau cadre le sujet, le trajet et la caméra
		if (first) this.view('three', false);
		this.dirty = true;
	}

	pick(e) {
		const r = this.renderer.domElement.getBoundingClientRect();
		const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
		this.raycaster.setFromCamera(ndc, this.camera);
		const hit = this.raycaster.intersectObjects(this.keys.children, false)[0];
		return hit ? { i: hit.object.userData.i, part: hit.object.userData.part } : null;
	}

	/** Boîte qui contient le sujet, le trajet et la caméra qui filme. */
	bounds() {
		const box = this.v.subject().clone();
		box.expandByPoint(this.v.camera.position);
		for (const k of this.shot?.keys ?? []) box.expandByPoint(new THREE.Vector3(...k.p));
		return box;
	}

	/** Vues prêtes : 'top' (plan), 'three' (3/4), 'side' (de côté), 'fit' (tout voir, même direction). */
	view(kind = 'three', animate = true) {
		const box = this.bounds();
		const c = box.getCenter(new THREE.Vector3());
		const R = Math.max(1, box.getSize(new THREE.Vector3()).length() / 2);
		// le plus serré des deux angles : un panneau étroit (Plateau à côté de la caméra) cadre sur sa largeur
		const half = Math.min((this.camera.fov * Math.PI) / 360, Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect));
		const fit = (R / Math.tan(half)) * 1.05;
		let dir;
		if (kind === 'top') dir = new THREE.Vector3(0, 1, 0.12);
		else if (kind === 'side') dir = new THREE.Vector3(-1, 0.28, 0.35);
		else if (kind === 'fit') dir = this.camera.position.clone().sub(this.controls.target);
		else dir = new THREE.Vector3(-0.75, 0.62, 1);
		if (dir.lengthSq() < 1e-9) dir.set(0, 0.5, 1);
		dir.normalize();
		const to = { pos: c.clone().addScaledVector(dir, fit), target: c };
		if (!animate) {
			this.camera.position.copy(to.pos);
			this.controls.target.copy(to.target);
			this.controls.update();
		} else this.anim = { t: 0, fromP: this.camera.position.clone(), fromT: this.controls.target.clone(), toP: to.pos, toT: to.target };
		this.dirty = true;
	}

	resize() {
		const w = Math.max(1, this.container.clientWidth);
		const h = Math.max(1, this.container.clientHeight);
		this.renderer.setSize(w, h, false);
		this.renderer.domElement.style.width = '100%';
		this.renderer.domElement.style.height = '100%';
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
		this.dirty = true;
	}

	/** La caméra qui filme a bougé (ou changé d'angle, de format) ? */
	camChanged() {
		const cam = this.v.camera;
		cam.updateMatrixWorld();
		const e = cam.matrixWorld.elements;
		const t = this.v.aim;
		const now = [...e, cam.fov, cam.aspect];
		let changed = false;
		for (let i = 0; i < 18; i++) if (Math.abs(this.last[i] - now[i]) > 1e-7) changed = true;
		if (changed) this.last.set(now);
		const tc = this.lastTarget;
		if (!tc || !tc.equals(t)) {
			this.lastTarget = t.clone();
			changed = true;
		}
		return changed;
	}

	tick() {
		if (this.v.offline || this.paused) return;
		const now = performance.now();
		const dt = Math.min(0.05, (now - this.lastT) / 1000);
		this.lastT = now;
		if (this.anim) {
			const a = this.anim;
			a.t = Math.min(1, a.t + dt / 0.5);
			const k = ease(a.t);
			this.camera.position.lerpVectors(a.fromP, a.toP, k);
			this.controls.target.lerpVectors(a.fromT, a.toT, k);
			if (a.t >= 1) this.anim = null;
			this.dirty = true;
		}
		// on ne se perd pas : le sujet, le trajet et la caméra qui filme restent à portée (`cameraLeash.js`)
		const b = this.bounds();
		if (leashControls(this.controls, { min: b.min.toArray(), max: b.max.toArray() }, { share: 0.3, hold: !!this.anim })) this.dirty = true;
		const moved = this.controls.update();
		if (this.camChanged()) this.dirty = true;
		if (moved || this.dirty) {
			this.draw();
			this.dirty = false;
		}
	}

	/** Pyramide de visée de la caméra qui filme (au format de son image) + ligne de visée. */
	updateGizmo(scale) {
		const cam = this.v.camera;
		const d = scale * 0.06;
		const hh = Math.tan((cam.fov * Math.PI) / 360) * d;
		const hw = hh * cam.aspect;
		const o = new THREE.Vector3();
		const c = [
			[-hw, -hh],
			[hw, -hh],
			[hw, hh],
			[-hw, hh]
		].map(([x, y]) => new THREE.Vector3(x, y, -d));
		const up = [new THREE.Vector3(-hw * 0.5, hh * 1.12, -d), new THREE.Vector3(0, hh * 1.6, -d), new THREE.Vector3(hw * 0.5, hh * 1.12, -d)];
		const seg = [o, c[0], o, c[1], o, c[2], o, c[3], c[0], c[1], c[1], c[2], c[2], c[3], c[3], c[0], up[0], up[1], up[1], up[2]];
		const pts = seg.map((p) => p.clone().applyMatrix4(cam.matrixWorld));
		this.gizmo.geometry.setFromPoints(pts);
		this.aim.geometry.setFromPoints([cam.getWorldPosition(new THREE.Vector3()), this.v.aim.clone()]);
		this.aim.computeLineDistances();
	}

	draw() {
		const v = this.v;
		const scene = v.scene;
		// taille des repères : constante à l'écran
		const R = Math.max(1, this.bounds().getSize(new THREE.Vector3()).length() / 2);
		this.updateGizmo(Math.max(R, this.camera.position.distanceTo(v.camera.position) * 0.9));
		for (const m of this.keys.children) {
			const s = this.camera.position.distanceTo(m.position) * m.userData.r;
			m.scale.setScalar(Math.max(0.02, s));
		}
		// la scène du viewer, en argile, sans ses aides d'écran
		const hide = (v.helpers?.() ?? []).filter((o) => o?.visible);
		hide.forEach((o) => (o.visible = false));
		const { background, environment, fog, overrideMaterial } = scene;
		scene.background = this.bg;
		scene.environment = null;
		scene.fog = this.fog;
		scene.overrideMaterial = this.clay;
		try {
			this.renderer.render(scene, this.camera);
		} finally {
			scene.background = background;
			scene.environment = environment;
			scene.fog = fog;
			scene.overrideMaterial = overrideMaterial;
			hide.forEach((o) => (o.visible = true));
		}
		const ac = this.renderer.autoClear;
		this.renderer.autoClear = false;
		this.renderer.render(this.hud, this.camera);
		this.renderer.autoClear = ac;
	}

	dispose() {
		this.renderer.setAnimationLoop(null);
		this.ro.disconnect();
		const dom = this.renderer.domElement;
		dom.removeEventListener('pointerdown', this.onDown);
		dom.removeEventListener('pointerup', this.onUp);
		this.tc.detach();
		this.tc.dispose();
		this.controls.dispose();
		this.clay.matcap?.dispose();
		this.clay.dispose();
		for (const o of [this.gizmo, this.aim, this.path, this.qPath, this.links]) o.geometry.dispose();
		this.ball.dispose();
		this.diamond.dispose();
		this.keyMat.dispose();
		this.selMat.dispose();
		this.qMat.dispose();
		this.rimMat.dispose();
		this.renderer.dispose();
		dom.remove();
	}
}
