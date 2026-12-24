/**
 * DÉCOR DE TRAVAIL (kit 0.17.0 : « un fond gris, un sol gris, ça donne pas trop envie ») : le fond et le sol d'une vue
 * d'édition, là où l'on travaille (le Rendu a son plateau : `stage.js`).
 *
 * L'objet est posé sur un TAPIS DE DÉCOUPE de maquettiste (`cutMat.js` : gris en clair, émeraude en sombre, quadrillage, règles, dorures, velours) qui
 * couvre toute la scène et se perd dans le fond ; ses règles partent du coin de l'objet. Sans le tapis (`set({ grid: false })`),
 * une nappe douce et l'ombre. Un seul plan pour tout, plus un maillage pour les chiffres ; couleurs exactes (hors `toneMapping`).
 *
 *   const set = createWorkSet({ unit: 1000, title: 'Origami' });       // unités de la scène par mètre
 *   scene.add(set.group);  set.setTheme('light');
 *   set.fit({ x, z, size, w, d, h });  set.set({ grid: true });
 *
 * La lampe qui porte l'ombre reste à l'outil. ⚠️ `renderer.shadowMap.enabled` et une lumière `castShadow` : sans elles,
 * le sol n'a que son tapis.
 */
import * as THREE from 'three';
import { MAT_BODY, MAT_HEAD, gridSteps, matPlan } from './cutMat.js';
import { furTexture, matLabels, matUniforms } from './cutMatMesh.js';

/**
 * Couleurs (sRGB) : `top` / `bottom` = dégradé du fond, `glow` = lueur derrière l'objet (et sa force), `floor` = nappe sous
 * l'objet quand le tapis est rangé, `shadow` = ombre ; `mat` / `matLight` = le tapis (et sous la lampe), `matA` = son OPACITÉ (le
 * fond passe au travers : plein, il se voyait « beaucoup trop », Eléazar), `ink` = ses traits, `textA` = force des chiffres,
 * `gold` / `goldHi` = les dorures (et leur éclat), `fur` = force du velours.
 * Clair : GRIS, traits sombres (« je n'aime pas qu'il y ait du vert (…) en thème light ») ; sombre : émeraude.
 */
export const WORK_THEMES = {
	light: { top: '#c2cee6', bottom: '#e2e8f3', glow: '#f3f6fc', glowA: 0.75, floor: '#ffffff', floorA: 0.45, shadow: '#14171f', shadowA: 0.32, mat: '#a9a7a3', matLight: '#cbc9c5', matA: 0.6, ink: '#363b45', inkA: 0.2, textA: 0.42, gold: '#8a6a2a', goldHi: '#b98f45', fur: 0.1 },
	dark: { top: '#0d0f11', bottom: '#15181a', glow: '#2a3130', glowA: 0.8, floor: '#262b2c', floorA: 0.5, shadow: '#000403', shadowA: 0.6, mat: '#083a2d', matLight: '#0f5442', matA: 0.55, ink: '#a9ecce', inkA: 0.18, textA: 0.34, gold: '#7d5f2b', goldHi: '#bfa468', fur: 0.2 }
};

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uGlow; uniform float uGlowA; uniform float uAspect;
varying vec2 vP;
float hash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
void main() {
	vec3 c = mix( uBottom, uTop, smoothstep( 0.05, 1.0, vP.y ) );
	vec2 q = ( vP - vec2( 0.5, 0.52 ) ) * vec2( min( uAspect, 1.8 ), 1.0 );
	c = mix( c, uGlow, uGlowA * exp( - dot( q, q ) * 5.5 ) );
	c += ( hash( gl_FragCoord.xy ) - 0.5 ) / 255.0; // un dégradé si doux ferait des bandes
	gl_FragColor = vec4( c, 1.0 );
}`;

const FLOOR_HEAD = /* glsl */ `
#include <common>
uniform vec3 uFloor; uniform float uFloorA; uniform float uShadowA;
uniform vec2 uCenter; uniform vec3 uRange; uniform float uPx;
varying vec3 vWork;
vec4 over( vec4 b, vec3 c, float a ) { // b : prémultiplié
	return vec4( c * a + b.rgb * ( 1.0 - a ), a + b.a * ( 1.0 - a ) );
}
${MAT_HEAD}`;
const FLOOR_BODY = /* glsl */ `
	float r = length( vWork.xz - uCenter );
	float near = ( 1.0 - uMatOn ) * uFloorA * pow( 1.0 - smoothstep( 0.0, uRange.x, r ), 2.0 );
	float far = 1.0 - smoothstep( uRange.y, uRange.z, r );
	vec4 o = vec4( uFloor * near, near );
	${MAT_BODY}
	o = over( o, color, uShadowA * ( 1.0 - getShadowMask() ) * far );
	gl_FragColor = o;`;

/**
 * @param {{ unit?: number, theme?: 'light' | 'dark', sky?: boolean, title?: string, num?: (v: number, digits: number) => string }} [o]
 *   `sky: false` : sans fond (vue transparente) ; `title` : le nom écrit sur le tapis ; `num` : les nombres dans la langue de l'outil
 */
export function createWorkSet({ unit = 1, theme = 'light', sky: withSky = true, title = '', num = undefined } = {}) {
	const group = new THREE.Group();
	group.name = 'work-set';
	const rgb = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace); // valeurs d'écran, écrites telles quelles
	const S = {
		uTop: { value: new THREE.Color() },
		uBottom: { value: new THREE.Color() },
		uGlow: { value: new THREE.Color() },
		uGlowA: { value: 0 },
		uAspect: { value: 1 }
	};
	const F = {
		...matUniforms(),
		uFloor: { value: new THREE.Color() },
		uFloorA: { value: 0 },
		uShadowA: { value: 0 },
		uCenter: { value: new THREE.Vector2() },
		uRange: { value: new THREE.Vector3(1, 2, 4) },
		uPx: { value: 1 }
	};
	F.uUnit.value = unit;
	F.uFibre.value = furTexture();
	const text = matLabels();
	group.add(text.mesh);
	const shadowColor = new THREE.Color();
	let T = WORK_THEMES.light;
	let grid = true;
	let ground = true;

	// fond : un triangle qui couvre l'écran, dessiné avant tout le reste
	let sky = null;
	if (withSky) {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
		const m = new THREE.ShaderMaterial({
			uniforms: S,
			vertexShader: 'varying vec2 vP; void main() { vP = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 1.0, 1.0 ); }',
			fragmentShader: SKY_FRAG,
			depthTest: false,
			depthWrite: false,
			toneMapped: false
		});
		sky = new THREE.Mesh(g, m);
		sky.name = 'work-sky';
		sky.frustumCulled = false;
		sky.renderOrder = -1000;
		sky.raycast = () => {};
		sky.onBeforeRender = (_r, _s, cam) => (S.uAspect.value = cam.isPerspectiveCamera ? cam.aspect : 1.6);
		group.add(sky);
	}

	// sol : la matière d'ombre de three, dont on réécrit la dernière ligne (nappe ou tapis, puis l'ombre)
	const mat = new THREE.ShadowMaterial({ toneMapped: false, transparent: true, depthWrite: false, premultipliedAlpha: true });
	mat.color = shadowColor;
	mat.onBeforeCompile = (sh) => {
		Object.assign(sh.uniforms, F);
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWork;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWork = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
		sh.fragmentShader = sh.fragmentShader
			.replace('#include <common>', FLOOR_HEAD)
			.replace(/gl_FragColor = vec4\( color, opacity[^;]*;/, FLOOR_BODY)
			.replace('#include <colorspace_fragment>', '')
			.replace('#include <premultiplied_alpha_fragment>', '');
	};
	mat.customProgramCacheKey = () => 'work-floor-mat';
	const plane = new THREE.PlaneGeometry(2, 2);
	plane.rotateX(-Math.PI / 2);
	const floor = new THREE.Mesh(plane, mat);
	floor.name = 'work-floor';
	floor.receiveShadow = true;
	floor.renderOrder = -900; // avant les autres transparences (fantômes, étiquettes)
	floor.raycast = () => {};
	floor.onBeforeRender = (r) => (F.uPx.value = Math.max(1, r.getPixelRatio()));
	group.add(floor);

	function paint() {
		S.uTop.value.copy(rgb(T.top));
		S.uBottom.value.copy(rgb(T.bottom));
		S.uGlow.value.copy(rgb(T.glow));
		S.uGlowA.value = T.glowA;
		F.uFloor.value.copy(rgb(T.floor));
		F.uFloorA.value = T.floorA;
		F.uShadowA.value = T.shadowA;
		F.uMatOn.value = grid ? 1 : 0;
		F.uMat.value.copy(rgb(T.mat));
		F.uMatLight.value.copy(rgb(T.matLight));
		F.uInk.value.copy(rgb(T.ink));
		F.uInkA.value = T.inkA;
		F.uMatA.value = T.matA ?? 1;
		F.uGold.value.copy(rgb(T.gold));
		F.uGoldHi.value.copy(rgb(T.goldHi));
		F.uFur.value = T.fur;
		shadowColor.copy(rgb(T.shadow));
		text.colors({ ink: rgb(T.ink), gold: rgb(T.gold).lerp(rgb(T.goldHi), 0.35), a: T.textA ?? Math.min(1, T.inkA * 1.7) });
		floor.visible = ground;
		text.mesh.visible = ground && grid;
	}

	const api = {
		group,
		floor,
		sky,
		steps: gridSteps(1),
		plan: null,
		/** Thème de l'outil, ou ses propres couleurs (mêmes clés que `WORK_THEMES`). */
		setTheme(theme) {
			T = typeof theme === 'string' ? (WORK_THEMES[theme] ?? WORK_THEMES.light) : { ...WORK_THEMES.light, ...theme };
			paint();
		},
		/** L'objet : son milieu au sol, sa plus grande dimension, sa largeur, sa profondeur et sa hauteur (unités de la scène). */
		fit({ x = 0, z = 0, size, w = size, d = size, h = 0 }) {
			const m = Math.max(0.05, size / unit);
			const plan = (api.plan = matPlan({ w: w / unit, d: d / unit, h: h / unit, size: m, title, num }));
			api.steps = { fine: plan.fine, strong: plan.strong };
			const [cx, cz] = [x + plan.cx * unit, z + plan.cz * unit]; // le milieu du cadre
			F.uHalf.value.set(plan.w / 2, plan.d / 2);
			F.uFoot.value.set(...plan.foot);
			F.uRim.value.set(plan.margin, plan.radius, 0.5 * plan.margin + 0.06 * Math.min(plan.w, plan.d), plan.arc);
			F.uCell.value.set(plan.fine, plan.strong, plan.big);
			F.uGap.value.set(...plan.gap);
			F.uReach.value.set(...plan.reach);
			F.uCenter.value.set(cx, cz);
			F.uRange.value.set(size * 1.9, size * 1.1, size * 4.6);
			floor.position.set(cx, 0, cz);
			floor.scale.setScalar(Math.max(size * 4.7, plan.reach[1] * unit));
			text.mesh.position.set(cx, 0, cz);
			text.update(plan, unit);
		},
		set(p) {
			if (typeof p.grid === 'boolean') grid = p.grid;
			if (typeof p.floor === 'boolean') ground = p.floor;
			if (sky && typeof p.sky === 'boolean') sky.visible = p.sky;
			paint();
		},
		dispose() {
			sky?.geometry.dispose();
			sky?.material.dispose();
			plane.dispose();
			mat.dispose();
			F.uFibre.value.dispose();
			text.dispose();
			group.removeFromParent();
		}
	};
	api.setTheme(theme);
	api.fit({ size: unit });
	return api;
}
