/**
 * Simulation d'usinage (2026-11-17 : « voir la tête de coupe, les couches… un aperçu de comment
 * la machine fonctionnera avec notre fichier », Pro). Lit le G-code EXACT produit par le
 * serveur (`.tap`, G0 / G1 seulement) et le rejoue :
 *  - la plaque (cotes, épaisseur, origine et Z0 lus dans l'en-tête du fichier) sur son martyr ;
 *  - la fraise et la broche qui suivent le programme, à la vitesse réelle × un facteur ;
 *  - les rainures creusées au fur et à mesure (canevas sur le dessus de la plaque, plus sombre
 *    à chaque passe ; les attaches restent claires) ;
 *  - les trajets : coupes colorées par passe (couche), rapides en pointillés.
 * Origine : SlatShape (`three/gcodeSim.js`), kit 0.11.0 ; la plaque prend les teintes de SA matière (`setWood`).
 * Le temps est ESTIMÉ (avances du fichier, rapides à `RAPID` mm/min, sans accélérations).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import { PASS_COLORS } from '../cnc/gcode-parse.js';

/** Index du mouvement en cours au temps `t` (dichotomie). */
function moveAt(moves, t) {
	let lo = 0;
	let hi = moves.length - 1;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if (moves[mid].t1 < t) lo = mid + 1;
		else hi = mid;
	}
	return lo;
}

export class GcodeSim {
	/** @param {HTMLElement} host */
	constructor(host) {
		this.host = host;
		this.renderer = new THREE.WebGLRenderer({ antialias: true });
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;
		this.renderer.toneMapping = THREE.AgXToneMapping;
		host.appendChild(this.renderer.domElement);
		Object.assign(this.renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });
		this.scene = new THREE.Scene();
		this.scene.background = new THREE.Color('#16181b');
		this.camera = new THREE.PerspectiveCamera(35, 1, 5, 50000);
		// Z vers le haut AVANT de créer l'orbite (sinon elle tourne autour du mauvais axe : c'était
		// la navigation « compliquée, pas agréable » du 2026-11-17)
		this.camera.up.set(0, 0, 1);
		this.scene.add(new THREE.HemisphereLight(0xffffff, 0x303030, 1.6));
		const sun = new THREE.DirectionalLight(0xffffff, 2.2);
		sun.position.set(-1500, -2000, 4000);
		this.scene.add(sun);
		this.controls = new OrbitControls(this.camera, this.renderer.domElement);
		this.controls.enableDamping = true;
		this.controls.dampingFactor = 0.12;
		// glisser = tourner autour de la plaque (jamais dessous), clic droit = déplacer à plat sur
		// la plaque, molette = zoom vers le pointeur
		this.controls.screenSpacePanning = false;
		this.controls.zoomToCursor = true;
		this.controls.maxPolarAngle = Math.PI * 0.46;
		this.controls.rotateSpeed = 0.7;
		this.controls.addEventListener('start', () => (this.anim = null));
		this.follow = false;
		this.anim = null;
		this.wood = ['#8a6d4c', '#c7a77f', '#b89a74'];
		this.world = new THREE.Group();
		this.scene.add(this.world);
		this.t = 0;
		this.speed = 10;
		this.playing = false;
		this.onTick = null;
		this.last = performance.now();
		this.ro = new ResizeObserver(() => this.resize());
		this.ro.observe(host);
		this.resize();
		this.renderer.setAnimationLoop(() => this.tick());
	}

	resize() {
		const w = Math.max(1, this.host.clientWidth);
		const h = Math.max(1, this.host.clientHeight);
		this.renderer.setSize(w, h, false);
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
	}

	setDark(dark) {
		this.scene.background.set(dark ? '#16181b' : '#e9eaec');
	}

	/** Teintes de la plaque [fibres sombres, face, tranche] (`swatchTones` du kit) ; à appeler avant `load`. */
	setWood(tones) {
		if (Array.isArray(tones) && tones.length >= 3) this.wood = [tones[0], tones[1], tones[2]];
	}

	/** @param {ReturnType<import('../cnc/gcode-parse.js').parseGcode>} prog */
	load(prog) {
		this.clear();
		this.prog = prog;
		const { info, top, moves } = prog;
		const W = info.w;
		const H = info.h;
		const T = info.t;
		const x0 = info.center ? -W / 2 : 0;
		const y0 = info.center ? -H / 2 : 0;
		this.box = { x0, y0, W, H, T, top };

		// martyr, plaque, et le canevas des rainures sur le dessus
		const bed = new THREE.Mesh(new THREE.BoxGeometry(W + 160, H + 160, 20), new THREE.MeshStandardMaterial({ color: '#5b5249', roughness: 0.95 }));
		bed.position.set(x0 + W / 2, y0 + H / 2, top - T - 10);
		const k = 2048 / Math.max(W, H);
		this.cv = document.createElement('canvas');
		this.cv.width = Math.max(16, Math.round(W * k));
		this.cv.height = Math.max(16, Math.round(H * k));
		this.k = k;
		this.ctx = this.cv.getContext('2d');
		this.tex = new THREE.CanvasTexture(this.cv);
		this.tex.colorSpace = THREE.SRGBColorSpace;
		this.tex.anisotropy = 4;
		const side = new THREE.MeshStandardMaterial({ color: this.wood[2], roughness: 0.85 });
		const face = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.8 });
		const sheet = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), [side, side, side, side, face, side]);
		sheet.position.set(x0 + W / 2, y0 + H / 2, top - T / 2);
		this.world.add(bed, sheet);
		this.resetCanvas();

		// trajets : tout (pâle) et le déjà-fait (vif), un segment par mouvement
		const pos = new Float32Array(moves.length * 6);
		const col = new Float32Array(moves.length * 6);
		const c = new THREE.Color();
		moves.forEach((m, i) => {
			pos.set([m.x0, m.y0, m.z0 + 0.3, m.x1, m.y1, m.z1 + 0.3], i * 6);
			c.set(m.rapid ? '#7a8594' : PASS_COLORS[(m.layer - 1 + PASS_COLORS.length) % PASS_COLORS.length]);
			col.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
		});
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
		this.pathAll = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.18, depthWrite: false }));
		this.pathDone = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true }));
		this.pathDone.geometry.setDrawRange(0, 0);
		this.world.add(this.pathAll, this.pathDone);

		// broche + fraise (pointe = position programmée)
		const D = info.tool;
		this.tool = new THREE.Group();
		const steel = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.85, roughness: 0.3 });
		const bit = new THREE.Mesh(new THREE.CylinderGeometry(D / 2, D / 2, 28, 20), steel);
		bit.rotation.x = Math.PI / 2;
		bit.position.z = 14;
		const flute = new THREE.Mesh(new THREE.CylinderGeometry(D / 2 + 0.2, D / 2 + 0.2, 4, 4), new THREE.MeshStandardMaterial({ color: '#8a919c', metalness: 0.9, roughness: 0.4 }));
		flute.rotation.x = Math.PI / 2;
		flute.position.z = 6;
		const collet = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 22, 24), steel);
		collet.rotation.x = Math.PI / 2;
		collet.position.z = 39;
		const body = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 130, 32), new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 0.3, roughness: 0.6 }));
		body.rotation.x = Math.PI / 2;
		body.position.z = 115;
		this.spin = new THREE.Group();
		this.spin.add(bit, flute);
		this.tool.add(this.spin, collet, body);
		this.world.add(this.tool);

		this.controls.minDistance = 40;
		this.controls.maxDistance = Math.max(W, H) * 4;
		this.view('iso', true);
		this.drawn = 0;
		this.setTime(0);
	}

	/** Position de caméra, vers `dir` depuis la cible, d'où la plaque tient entière dans l'image. */
	frame(tgt, dir) {
		const { x0, y0, W, H, T, top } = this.box;
		const back = dir.clone().normalize();
		const right = new THREE.Vector3().crossVectors(this.camera.up, back).normalize();
		const up = new THREE.Vector3().crossVectors(back, right);
		const tv = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
		const th = tv * this.camera.aspect;
		let d = 0;
		for (const x of [x0, x0 + W]) {
			for (const y of [y0, y0 + H]) {
				for (const z of [top, top - T]) {
					const p = new THREE.Vector3(x, y, z).sub(tgt);
					d = Math.max(d, p.dot(back) + Math.max(Math.abs(p.dot(right)) / th, Math.abs(p.dot(up)) / tv));
				}
			}
		}
		// un peu d'air : les boutons de vue en haut, le rappel des gestes en bas
		return tgt.clone().addScaledVector(back, d * 1.12);
	}

	/**
	 * Vues prêtes : `top` (de dessus, comme le plan), `iso` (trois-quarts), `tool` (près de la
	 * fraise). Transition douce (0,6 s), sauf `now`.
	 */
	view(kind, now = false) {
		if (!this.box) return;
		const { x0, y0, W, H, top } = this.box;
		const cx = x0 + W / 2;
		const cy = y0 + H / 2;
		let pos;
		let tgt;
		if (kind === 'top') {
			tgt = new THREE.Vector3(cx, cy, top);
			pos = this.frame(tgt, new THREE.Vector3(0, -0.02, 1));
		} else if (kind === 'tool' && this.cur) {
			const [x, y, z] = this.cur.pos;
			tgt = new THREE.Vector3(x, y, top);
			pos = new THREE.Vector3(x + 120, y - 380, Math.max(z, top) + 300);
		} else {
			tgt = new THREE.Vector3(cx, cy, top);
			pos = this.frame(tgt, new THREE.Vector3(0.14, -0.7, 0.7));
		}
		if (now) {
			this.camera.position.copy(pos);
			this.controls.target.copy(tgt);
			this.controls.update();
			return;
		}
		this.anim = { t0: performance.now(), fromP: this.camera.position.clone(), fromT: this.controls.target.clone(), toP: pos, toT: tgt };
	}

	/** La caméra suit la fraise (en gardant l'angle choisi). */
	setFollow(on) {
		this.follow = !!on;
		if (on && this.cur) this.view('tool');
	}

	resetCanvas() {
		const ctx = this.ctx;
		ctx.fillStyle = this.wood[1];
		ctx.fillRect(0, 0, this.cv.width, this.cv.height);
		// fibres : léger bruit, dans le sens de la longueur de la plaque
		ctx.globalAlpha = 0.05;
		for (let i = 0; i < 1400; i++) {
			ctx.fillStyle = Math.random() < 0.6 ? this.wood[0] : '#ffffff';
			ctx.fillRect(Math.random() * this.cv.width, Math.random() * this.cv.height, 2 + Math.random() * 6, 1);
		}
		ctx.globalAlpha = 1;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.lineWidth = Math.max(1, this.prog.info.tool * this.k);
		this.drawn = 0;
		this.tex.needsUpdate = true;
	}

	/** Une rainure de `a` à `b` (points [x, y, z]) dans le canevas, teinte selon la profondeur. */
	groove(a, b) {
		const { x0, y0, H, T, top } = this.box;
		const depth = top - Math.min(a[2], b[2]);
		if (depth <= 0.05) return;
		const f = Math.min(1, depth / T);
		// plus c'est profond, plus c'est sombre ; traversé : le martyr (presque noir)
		const l = f >= 0.999 ? 9 : 52 - 34 * f;
		this.ctx.strokeStyle = `hsl(30 ${f >= 0.999 ? 12 : 32}% ${l}%)`;
		this.ctx.beginPath();
		this.ctx.moveTo((a[0] - x0) * this.k, (H - (a[1] - y0)) * this.k);
		this.ctx.lineTo((b[0] - x0) * this.k, (H - (b[1] - y0)) * this.k);
		this.ctx.stroke();
	}

	/** Place la simulation au temps `t` (s, temps machine estimé). */
	setTime(t) {
		const p = this.prog;
		if (!p?.moves.length) return;
		t = Math.max(0, Math.min(p.duration, t));
		if (t < this.t - 1e-9 && this.drawn > 0) this.resetCanvas(); // retour en arrière : on repeint
		this.t = t;
		const i = moveAt(p.moves, t);
		const m = p.moves[i];
		const k = Math.max(0, Math.min(1, (t - m.t0) / Math.max(1e-9, m.t1 - m.t0)));
		const cur = [m.x0 + (m.x1 - m.x0) * k, m.y0 + (m.y1 - m.y0) * k, m.z0 + (m.z1 - m.z0) * k];
		for (let j = this.drawn; j < i; j++) {
			const q = p.moves[j];
			if (!q.rapid) this.groove([q.x0, q.y0, q.z0], [q.x1, q.y1, q.z1]);
		}
		this.drawn = Math.max(this.drawn, i);
		if (!m.rapid && k > 0) this.groove([m.x0, m.y0, m.z0], cur);
		this.tex.needsUpdate = true;
		this.pathDone.geometry.setDrawRange(0, i * 2 + (k > 0.5 ? 2 : 0));
		this.tool.position.set(cur[0], cur[1], cur[2]);
		this.cur = { index: i, move: m, pos: cur };
		this.onTick?.(t, this.cur);
	}

	play() {
		if (this.prog && this.t >= this.prog.duration) this.setTime(0);
		this.playing = true;
		this.last = performance.now();
	}

	pause() {
		this.playing = false;
	}

	tick() {
		const now = performance.now();
		const dt = Math.min(0.1, (now - this.last) / 1000);
		this.last = now;
		if (this.playing && this.prog) {
			this.setTime(this.t + dt * this.speed);
			if (!this.cur.move.rapid) this.spin.rotation.z += dt * 40;
			if (this.t >= this.prog.duration) this.playing = false;
		}
		if (this.anim) {
			const a = this.anim;
			a.t = Math.min(1, (performance.now() - a.t0) / 600); // horloge réelle : 0,6 s quoi qu'il arrive
			const k = a.t < 0.5 ? 4 * a.t ** 3 : 1 - (-2 * a.t + 2) ** 3 / 2;
			this.camera.position.lerpVectors(a.fromP, a.toP, k);
			this.controls.target.lerpVectors(a.fromT, a.toT, k);
			if (a.t >= 1) this.anim = null;
		} else if (this.follow && this.cur) {
			// glisse vers la fraise, la caméra garde son décalage
			const goal = new THREE.Vector3(this.cur.pos[0], this.cur.pos[1], this.box.top);
			const delta = goal.sub(this.controls.target).multiplyScalar(1 - Math.exp(-dt * 4));
			this.controls.target.add(delta);
			this.camera.position.add(delta);
		}
		this.controls.update();
		this.renderer.render(this.scene, this.camera);
	}

	clear() {
		for (const o of [...this.world.children]) {
			this.world.remove(o);
			o.traverse((n) => {
				n.geometry?.dispose();
				const mats = Array.isArray(n.material) ? n.material : n.material ? [n.material] : [];
				mats.forEach((mt) => mt.dispose());
			});
		}
		this.tex?.dispose();
	}

	dispose() {
		this.renderer.setAnimationLoop(null);
		this.ro.disconnect();
		this.controls.dispose();
		this.clear();
		this.renderer.dispose();
		this.renderer.domElement.remove();
	}
}
