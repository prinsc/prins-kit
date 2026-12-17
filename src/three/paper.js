/**
 * Rendu « Papier » (2026-12-14 : « retire le rendu dessin ou peaufine-le, on comprend rien ; fais un rendu genre
 * papier »), à la place du crayon : la scène comme une MAQUETTE en carton. Lamelles en papier blanc, mur et sol dans deux
 * cartons teintés, feuillages en papier vert. Rien de la scène n'est modifié ; trois passes :
 *  1. CARTON : chaque maillage reçoit une couleur unie et mate, éclairée par un studio FIXE (une lampe rasante en haut à
 *     gauche + le ciel), avec ses ombres portées. Les lampes du mur sont éteintes : lisible quelle que soit l'ambiance ;
 *  2. NORMALES + PROFONDEUR : le creux (occlusion), les bords de découpe, la position de chaque point ;
 *  3. PAPIER : ce qui sort du mur est plus clair, ce qui est au fond plus gris (le relief se lit même de face, là où
 *     l'ancien dessin n'avait que des hachures), fibres du papier accrochées aux objets, fondu au loin.
 * Le résultat est dans le canevas du renderer (à lire aussitôt : toDataURL).
 * Passé dans le kit le 2026-12-17 (Blondel : qualité « Papier » de la vue). L'outil donne `subject` (les pièces, en papier
 * blanc), `colors` (cartons des autres branches), `hide`, `box` (lampe et ombres) ; `relief` = 0 pour un sujet sans mur.
 */
import * as THREE from 'three';

/** Cartons : lamelles, fixations, mur, sol, feuillage, reste du décor. */
export const PAPER = { slat: '#fffefb', mount: '#eadfcd', wall: '#dfdad1', floor: '#cdc4b5', leaf: '#9db38c', other: '#f1ebe0', back: '#f3eee4' };

const PaperShader = {
	vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
	fragmentShader: /* glsl */ `
		uniform sampler2D tClay;
		uniform sampler2D tNormal;
		uniform sampler2D tDepth;
		uniform vec2 res;
		uniform mat4 unproj; // écran → caméra
		uniform mat4 camW; // caméra → monde
		uniform float projY;
		uniform float zFocus;
		uniform vec3 relief; // z du mur (m) : creux, sommet ; force
		uniform vec3 back;
		varying vec2 vUv;

		float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
		float noise3(vec3 p) {
			vec3 i = floor(p);
			vec3 f = fract(p);
			f = f * f * (3. - 2. * f);
			return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
				mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
		}
		vec3 viewPos(vec2 uv, float d) {
			vec4 p = unproj * vec4(uv * 2. - 1., d * 2. - 1., 1.);
			return p.xyz / p.w;
		}

		// creux : 16 voisins en spirale à moins de 11 cm, ceux qui dépassent du plan du point l'assombrissent
		float occlusion(vec3 p, vec3 n, float perM) {
			float r = clamp(.11 * perM, 3., res.y * .07);
			float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
			float sum = 0.;
			for (int i = 0; i < 16; i++) {
				float k = (float(i) + .5) / 16.;
				float a = float(i) * 2.39996 + ign * 6.2832;
				vec2 q = vUv + vec2(cos(a), sin(a)) * r * k / res;
				float d = texture2D(tDepth, q).r;
				if (d >= .99999) continue;
				vec3 v = viewPos(q, d) - p;
				float vv = dot(v, v);
				sum += max(0., dot(v, n) - .0015 - .0006 * -p.z) * max(0., 1. - vv / .03) / (sqrt(vv) + .004);
			}
			return clamp(1. - sum / 16. * 2.3, 0., 1.);
		}

		// bords de découpe : saut de profondeur ou pli entre deux faces
		float cut(vec3 p, vec3 n, float px) {
			float e = 0.;
			vec2 o = px / res;
			for (int i = 0; i < 4; i++) {
				vec2 q = vUv + (i == 0 ? vec2(o.x, 0.) : i == 1 ? vec2(-o.x, 0.) : i == 2 ? vec2(0., o.y) : vec2(0., -o.y));
				float d = texture2D(tDepth, q).r;
				if (d >= .99999) { e = 1.; continue; }
				vec3 v = viewPos(q, d);
				e = max(e, smoothstep(.008, .03, abs(dot(v - p, n)) / max(.3, -p.z * .4)));
				e = max(e, .8 * smoothstep(.25, .6, 1. - dot(texture2D(tNormal, q).xyz * 2. - 1., n)));
			}
			return e;
		}

		void main() {
			float d0 = texture2D(tDepth, vUv).r;
			float px = max(1., res.y / 1000.);
			vec2 cv = vUv - vec2(.5, .56);
			vec3 paper = back * (1.02 - .2 * dot(cv, cv));
			if (d0 >= .99999) { gl_FragColor = vec4(pow(paper, vec3(1. / 2.2)), 1.); return; }

			vec3 p = viewPos(vUv, d0);
			vec4 nz = texture2D(tNormal, vUv);
			vec3 n = normalize(nz.xyz * 2. - 1.);
			float subj = step(.75, nz.a);
			vec3 w = (camW * vec4(p, 1.)).xyz;
			float perM = projY * res.y * .5 / max(.05, -p.z); // pixels par mètre, à cette distance

			vec4 clay = texture2D(tClay, vUv);
			vec3 c = clay.rgb / max(.2, clay.a);

			// le relief : le fond plus gris, ce qui sort plus clair
			float t = clamp((w.z - relief.x) / max(.001, relief.y - relief.x), 0., 1.);
			c *= mix(1., mix(.7, 1.06, t * (1.6 - .6 * t)), subj * relief.z);

			float ao = occlusion(p, n, perM);
			c *= mix(vec3(.4, .37, .35), vec3(1.), ao);

			// bords : un trait fin, effacé quand les lamelles sont plus serrées que les pixels
			float e = cut(p, n, px) * smoothstep(90., 420., perM / px);
			c *= 1. - .3 * e * mix(.6, 1., subj);

			// fibres : accrochées à l'objet, effacées quand elles deviennent plus fines qu'un pixel
			float near = smoothstep(380., 1300., perM);
			float mid = smoothstep(130., 420., perM);
			float fib = (noise3(w * 17.) - .5) * .03;
			if (mid > 0.) fib += (noise3(w * 230.) - .5) * mid * .085;
			if (near > 0.) fib += ((noise3(w * vec3(380., 1500., 380.)) - .5) * .1 + (noise3(w * vec3(1500., 420., 1500.)) - .5) * .08) * near;
			c *= 1. + fib;

			// au loin, tout se fond dans la feuille
			float far = smoothstep(zFocus * 1.7, zFocus * 5., -p.z);
			c = mix(c, paper, far * (1. - .5 * subj));
			gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
		}
	`
};

const isCutout = (m) => (m.alphaTest ?? 0) > 0 || !!m.alphaMap;
const isGhost = (m) => m.transparent && (m.opacity ?? 1) < 0.9 && !isCutout(m);

/** Moteur persistant : cibles, cartons et lampes réutilisés d'une image à l'autre. */
export class PaperRenderer {
	/** @param {THREE.WebGLRenderer} renderer */
	constructor(renderer) {
		this.renderer = renderer;
		this.size = new THREE.Vector2(0, 0);
		this.cards = new Map();
		this.normals = new Map();
		this.mat = new THREE.ShaderMaterial({
			uniforms: {
				tClay: { value: null },
				tNormal: { value: null },
				tDepth: { value: null },
				res: { value: new THREE.Vector2() },
				unproj: { value: new THREE.Matrix4() },
				camW: { value: new THREE.Matrix4() },
				projY: { value: 1 },
				zFocus: { value: 4 },
				relief: { value: new THREE.Vector3(0, 0.2, 1) },
				back: { value: new THREE.Color(PAPER.back) }
			},
			vertexShader: PaperShader.vertexShader,
			fragmentShader: PaperShader.fragmentShader,
			depthTest: false,
			depthWrite: false
		});
		this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
		this.quad.frustumCulled = false;
		this.qs = new THREE.Scene();
		this.qs.add(this.quad);
		this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
		// studio : une lampe rasante (en haut à gauche) et le ciel ; ajouté à la scène le temps d'une passe
		this.rig = new THREE.Group();
		this.key = new THREE.DirectionalLight('#fffaf2', 2.6);
		this.key.castShadow = true;
		this.key.shadow.mapSize.set(4096, 4096);
		this.key.shadow.radius = 5;
		this.key.shadow.bias = -0.0004;
		this.key.shadow.normalBias = 0.004;
		this.rig.add(this.key, this.key.target, new THREE.HemisphereLight('#ffffff', '#ece3d4', 1.75));
		this.shadowKey = '';
	}

	/** Cibles à la taille du canevas (recréées seulement quand elle change). */
	ensure() {
		const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
		if (this.clayRT && size.equals(this.size)) return;
		this.disposeTargets();
		this.size.copy(size);
		this.clayRT = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
		this.depth = new THREE.DepthTexture(size.x, size.y);
		this.depth.type = THREE.UnsignedIntType;
		this.normRT = new THREE.WebGLRenderTarget(size.x, size.y, { depthTexture: this.depth });
	}

	/** Lampe et sa carte d'ombre autour du mur (`box` : largeur, hauteur, centre, m). */
	aimKey(box) {
		const key = [box.w, box.h, box.x, box.y].map((v) => v.toFixed(3)).join();
		if (key === this.shadowKey) return false;
		this.shadowKey = key;
		const r = Math.max(box.w, box.h) * 0.62 + 0.6;
		this.key.target.position.set(box.x, box.y, 0);
		this.key.position.set(box.x, box.y, 0).addScaledVector(new THREE.Vector3(-0.62, 0.72, 0.8).normalize(), r * 3);
		const cam = this.key.shadow.camera;
		Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: r * 0.5, far: r * 6 });
		cam.updateProjectionMatrix();
		return true;
	}

	/** Carton d'une couleur pour un matériau (mêmes faces, mêmes découpes). */
	card(m, hex) {
		const key = `${m.uuid}:${hex}`;
		let c = this.cards.get(key);
		if (!c) {
			const cutout = isCutout(m);
			const ghost = isGhost(m);
			c = new THREE.MeshLambertMaterial({
				color: hex,
				side: m.side,
				alphaTest: cutout ? Math.max(0.3, m.alphaTest ?? 0) : 0,
				alphaMap: m.alphaMap ?? null,
				map: cutout && !m.alphaMap ? (m.map ?? null) : null,
				transparent: ghost,
				opacity: ghost ? m.opacity : 1,
				depthWrite: m.depthWrite
			});
			// feuille : seule la DÉCOUPE vient de l'image, avec un peu de ses nuances ; la couleur est celle du papier
			if (c.map)
				c.onBeforeCompile = (s) => {
					s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); diffuseColor.a *= tx.a; diffuseColor.rgb *= .78 + .5 * smoothstep(.0, .35, dot(tx.rgb, vec3(.3, .59, .11)));');
				};
			this.cards.set(key, c);
		}
		return c;
	}

	/** Normales dans rgb, « pièce du mur » dans l'alpha (sans fondu : écrit tel quel). */
	normal(m, subj) {
		const key = `${m.uuid}:${subj}`;
		let c = this.normals.get(key);
		if (!c) {
			// découpes (feuilles) : profondeur seule
			c = isCutout(m)
				? new THREE.MeshBasicMaterial({ map: m.map ?? null, alphaMap: m.alphaMap ?? null, alphaTest: Math.max(0.3, m.alphaTest ?? 0), side: m.side, colorWrite: false })
				: new THREE.MeshNormalMaterial({ side: m.side, transparent: true, blending: THREE.NoBlending, opacity: subj ? 1 : 0.4 });
			this.normals.set(key, c);
		}
		return c;
	}

	/**
	 * @param {THREE.Scene} scene
	 * @param {THREE.PerspectiveCamera} camera
	 * @param {{ focus?: number, hide?: THREE.Object3D[], subject?: THREE.Object3D[], colors?: [THREE.Object3D, string][],
	 *   box?: { w: number, h: number, x: number, y: number }, relief?: [number, number, number] }} [opts]
	 *   `colors` : carton de chaque branche de la scène ; `relief` : z du creux et du sommet (m), force
	 */
	render(scene, camera, opts = {}) {
		const renderer = this.renderer;
		this.ensure();
		if (this.cards.size + this.normals.size > 600) this.disposeMaterials(); // scènes changées souvent : on repart de zéro
		const saved = { bg: scene.background, fog: scene.fog, env: scene.environment, clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), tm: renderer.toneMapping };
		const hidden = [];
		const hide = (o) => {
			if (o && o.visible) {
				o.visible = false;
				hidden.push(o);
			}
		};
		(opts.hide ?? []).forEach(hide);
		const meshes = [];
		scene.traverse((o) => {
			// traits de cote, arêtes des rayons X, lampes de la scène : pas en papier (végétal : la copie de profondeur porte
			// la découpe des feuilles, la copie éclairée ne sert pas)
			if (o.isLight || o.isLine || o.isLineSegments || o.isPoints || o.isSprite || o.isLineSegments2 || o.userData.noSketch) hide(o);
			else if (o.isMesh && o.visible) meshes.push([o, o.material]);
		});
		const subject = new Set();
		for (const r of opts.subject ?? []) r?.traverse((o) => o.isMesh && subject.add(o));
		const tint = new Map();
		for (const [r, hex] of opts.colors ?? []) r?.traverse((o) => o.isMesh && tint.set(o, hex));
		const swap = (fn) => {
			for (const [o, m] of meshes) o.material = Array.isArray(m) ? m.map((x) => fn(x, o)) : fn(m, o);
		};
		try {
			scene.fog = null;
			scene.background = null;
			scene.environment = null;
			renderer.toneMapping = THREE.NoToneMapping;
			// 1. carton
			scene.add(this.rig);
			if (this.aimKey(opts.box ?? { w: 3, h: 2.4, x: 0, y: 1.2 })) renderer.shadowMap.needsUpdate = true;
			swap((m, o) => this.card(m, tint.get(o) ?? (isCutout(m) ? PAPER.leaf : subject.has(o) ? PAPER.slat : PAPER.other)));
			renderer.setClearColor(0x000000, 0);
			renderer.setRenderTarget(this.clayRT);
			renderer.clear();
			renderer.render(scene, camera);
			scene.remove(this.rig);
			// 2. normales + profondeur (les voiles translucides n'ont pas de bords)
			swap((m, o) => this.normal(m, subject.has(o)));
			for (const [o, m] of meshes) if (!Array.isArray(m) && isGhost(m)) hide(o);
			renderer.setClearColor(new THREE.Color(0.5, 0.5, 1), 1);
			renderer.setRenderTarget(this.normRT);
			renderer.clear();
			renderer.render(scene, camera);
			// 3. papier
			const u = this.mat.uniforms;
			u.tClay.value = this.clayRT.texture;
			u.tNormal.value = this.normRT.texture;
			u.tDepth.value = this.depth;
			u.res.value.copy(this.size);
			u.unproj.value.copy(camera.projectionMatrixInverse);
			u.camW.value.copy(camera.matrixWorld);
			u.projY.value = camera.projectionMatrix.elements[5];
			u.zFocus.value = Math.max(0.5, opts.focus ?? 4);
			u.relief.value.set(...(opts.relief ?? [0, 0.2, 0]));
			renderer.setRenderTarget(null);
			renderer.render(this.qs, this.ortho);
		} finally {
			scene.remove(this.rig);
			for (const [o, m] of meshes) o.material = m;
			for (const o of hidden) o.visible = true;
			scene.fog = saved.fog;
			scene.background = saved.bg;
			scene.environment = saved.env;
			renderer.toneMapping = saved.tm;
			renderer.setClearColor(saved.clear, saved.alpha);
			renderer.setRenderTarget(null);
		}
	}

	disposeTargets() {
		this.clayRT?.dispose();
		this.normRT?.dispose();
		this.depth?.dispose();
		this.clayRT = this.normRT = this.depth = null;
	}

	disposeMaterials() {
		for (const m of this.cards.values()) m.dispose();
		for (const m of this.normals.values()) m.dispose();
		this.cards.clear();
		this.normals.clear();
	}

	dispose() {
		this.disposeTargets();
		this.disposeMaterials();
		this.key.shadow.map?.dispose();
		this.key.dispose();
		this.mat.dispose();
		this.quad.geometry.dispose();
	}
}
