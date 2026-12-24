/**
 * Qualité « Rendu » (SlatShape, passée dans le kit le 2026-12-17 : Blondel la reprend) : la chaîne de post-traitement.
 *
 * RenderPass → GTAO (occlusion ambiante : elle assombrit les recoins) → profondeur de champ (Bokeh) → [halo] → OutputPass
 * (sRGB) → SMAA → finition (vignettage, aberration, chaleur / contraste / saturation, grain).
 *
 * Anti-crénelage : le post-traitement rend dans SES tampons, où l'antialias du canvas ne s'applique pas (arêtes en
 * escalier, moiré des pièces fines). MSAA ×4 pour la scène + SMAA en bout de chaîne ; la vidéo suréchantillonne en
 * plus (`composer.setPixelRatio`). Seule la scène a des arêtes : elle a son tampon MSAA à elle (`scenePass.samples`),
 * les passes plein écran écrivent dans des tampons simples (une image complète coûtait un tiers de plus sinon).
 *
 * Les réglages sont ceux de la scène (`look`) : `ao` (occlusion), `grain` (interrupteur grain + vignettage, avec leurs
 * forces `fxGrain`, `fxVignette` en %), `fxChroma`, `fxWarm` (-100..100), `fxContrast` (-100..100), `fxSat`
 * (-100..100), `fxBloom` (halo, %). Le halo naît des valeurs LINÉAIRES fortes (lampes, LED, reflets) : passe créée au
 * premier besoin, coupée à 0 (rien ne tourne).
 *
 * Usage (l'objet `p` porte les passes : un viewer peut se passer lui-même) :
 *   Object.assign(viewer, createPost(renderer, scene, camera, w, h));
 *   applyPost(viewer, look, { dof, w, h });
 *   viewer.composer.render();  …  disposePost(viewer);
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { CopyShader } from 'three/examples/jsm/shaders/CopyShader.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/**
 * Passe de finition, après la conversion sRGB (OutputPass) : vignettage, aberration chromatique, étalonnage
 * (chaleur, contraste, saturation), grain. Une seule passe : les effets ne coûtent que quelques opérations par pixel
 * (deux lectures de plus pour l'aberration).
 */
export const FinishShader = {
	uniforms: { tDiffuse: { value: null }, time: { value: 0 }, grain: { value: 0.035 }, vignette: { value: 0.35 }, chroma: { value: 0 }, warm: { value: 0 }, contrast: { value: 0 }, sat: { value: 0 } },
	vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
	fragmentShader: /* glsl */ `
		uniform sampler2D tDiffuse; uniform float time; uniform float grain; uniform float vignette;
		uniform float chroma; uniform float warm; uniform float contrast; uniform float sat; varying vec2 vUv;
		float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time) * 43758.5453); }
		void main(){
			vec4 c = texture2D(tDiffuse, vUv);
			vec2 d = vUv - 0.5;
			if (chroma > 0.0) {
				vec2 o = d * chroma * 0.014;
				c.r = texture2D(tDiffuse, vUv + o).r;
				c.b = texture2D(tDiffuse, vUv - o).b;
			}
			c.rgb *= 1.0 - vignette * smoothstep(0.25, 0.85, length(d * vec2(1.15, 1.0)));
			c.rgb *= vec3(1.0 + warm * 0.09, 1.0 + warm * 0.012, 1.0 - warm * 0.1);
			c.rgb = (c.rgb - 0.5) * (1.0 + contrast) + 0.5;
			float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
			c.rgb = mix(vec3(l), c.rgb, 1.0 + sat);
			c.rgb += (rnd(vUv * 1000.0) - 0.5) * grain;
			gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a);
		}`
};

/** Effet réglé en % (`look[k]`), borné à [lo, hi], ramené à [lo, hi] / 100. */
export const fxOf = (look, k, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, +look?.[k] || 0)) / 100;

/** La scène, dans son propre tampon MSAA, puis recopiée (résolue) dans la chaîne. `samples` à 0 : directement. */
class ScenePass extends RenderPass {
	constructor(scene, camera, w, h, samples = 4) {
		super(scene, camera);
		// la profondeur n'est lue par personne (l'occlusion et le flou refont la leur) : inutile de la résoudre
		this.target = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, samples, resolveDepthBuffer: false });
		this.copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms), vertexShader: CopyShader.vertexShader, fragmentShader: CopyShader.fragmentShader, blending: THREE.NoBlending, depthTest: false, depthWrite: false }));
	}
	get samples() {
		return this.target.samples;
	}
	set samples(n) {
		if (n === this.target.samples) return;
		this.target.samples = n;
		this.target.dispose();
	}
	setSize(w, h) {
		this.target.setSize(Math.max(1, w), Math.max(1, h));
	}
	render(renderer, writeBuffer, readBuffer, ...rest) {
		if (!this.target.samples) return super.render(renderer, writeBuffer, readBuffer, ...rest);
		super.render(renderer, writeBuffer, this.target, ...rest);
		this.copy.material.uniforms.tDiffuse.value = this.target.texture;
		renderer.setRenderTarget(readBuffer);
		this.copy.render(renderer);
	}
	dispose() {
		this.target.dispose();
		this.copy.material.dispose();
		this.copy.dispose();
	}
}

/** Crée la chaîne (sans le halo) : `{ composer, scenePass, gtao, bokeh, smaa, finishPass, bloom: null }`. */
export function createPost(renderer, scene, camera, w, h) {
	const pr = renderer.getPixelRatio();
	const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType });
	const composer = new EffectComposer(renderer, rt);
	composer.setPixelRatio(pr);
	composer.setSize(w, h);
	const scenePass = new ScenePass(scene, camera, w * pr, h * pr);
	composer.addPass(scenePass);
	const gtao = new GTAOPass(scene, camera, w, h);
	// Les traits épais (`LineSegments2`, cotes et arêtes) sont des maillages : le passage des normales de GTAO les
	// dessinait en grands quadrilatères noirs. three ne cache que `Line2` : on cache toute la famille, et ce qui n'est pas
	// de la matière (faisceaux, ombres de contact : `userData.noAO`).
	gtao._overrideVisibility = function () {
		const cache = this._visibilityCache;
		this.scene.traverse((o) => {
			if ((o.isPoints || o.isLine || o.isLineSegments2 || o.userData.noAO) && o.visible) {
				o.visible = false;
				cache.push(o);
			}
		});
	};
	gtao.updateGtaoMaterial({ radius: 0.22, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: 16, distanceFallOff: 1 });
	gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
	// finesse de l'occlusion (part de l'image) : une ombre douce se calcule très bien à demi-taille, quatre fois moins cher
	gtao.share = 1;
	const sizeOf = gtao.setSize.bind(gtao);
	gtao.setSize = (x, y) => sizeOf(Math.max(1, Math.round(x * gtao.share)), Math.max(1, Math.round(y * gtao.share)));
	composer.addPass(gtao);
	const bokeh = new BokehPass(scene, camera, { focus: 3, aperture: 0.0025, maxblur: 0.006 });
	composer.addPass(bokeh);
	composer.addPass(new OutputPass());
	const smaa = new SMAAPass();
	composer.addPass(smaa);
	const finishPass = new ShaderPass(FinishShader);
	composer.addPass(finishPass);
	return { composer, scenePass, gtao, bokeh, smaa, finishPass, bloom: null };
}

/**
 * Pose les réglages de la scène sur la chaîne `p` (créée par `createPost`) : occlusion, profondeur de champ (`dof`),
 * finition, halo (créé au premier besoin, à la taille `w × h`). `threshold` = seuil du halo en valeur LINÉAIRE : 0,82
 * convient à une pièce sombre ; une scène claire (murs blancs au soleil) le monte, sinon tout le clair s'auréole.
 */
export function applyPost(p, look, { dof = false, w = 1, h = 1, threshold = 0.82 } = {}) {
	if (!p?.composer) return;
	const L = look ?? {};
	p.gtao.enabled = !!L.ao;
	p.bokeh.enabled = !!dof;
	// grain et vignettage : l'interrupteur + leur force (défauts : 50 %)
	const fu = p.finishPass.uniforms;
	fu.grain.value = L.grain ? 0.06 * fxOf({ v: L.fxGrain ?? 50 }, 'v') : 0;
	fu.vignette.value = L.grain ? 0.64 * fxOf({ v: L.fxVignette ?? 50 }, 'v') : 0;
	fu.chroma.value = fxOf(L, 'fxChroma');
	fu.warm.value = fxOf(L, 'fxWarm', -100, 100);
	fu.contrast.value = 0.5 * fxOf(L, 'fxContrast', -100, 100);
	fu.sat.value = fxOf(L, 'fxSat', -100, 100);
	const bloom = fxOf(L, 'fxBloom');
	if (bloom > 0 && !p.bloom) {
		p.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0, 0.55, 0.82);
		// un seul point infini (reflet rasant qui déborde le tampon en demi-flottants) ou NaN, et le flou en remplit
		// l'image : l'entrée du halo est bornée
		const hp = p.bloom.materialHighPassFilter;
		hp.fragmentShader = hp.fragmentShader.replace(
			'vec4 texel = texture2D( tDiffuse, vUv );',
			'vec4 texel = texture2D( tDiffuse, vUv );\n\t\t\ttexel.rgb = any( isnan( texel.rgb ) ) ? vec3( 0.0 ) : min( texel.rgb, vec3( 64.0 ) );'
		);
		hp.needsUpdate = true;
		// avant la conversion sRGB : le halo naît des valeurs LINÉAIRES fortes
		p.composer.insertPass(p.bloom, p.composer.passes.indexOf(p.bokeh) + 1);
	}
	if (p.bloom) {
		p.bloom.enabled = bloom > 0;
		p.bloom.strength = 1.4 * bloom;
		p.bloom.threshold = threshold;
	}
}

/** Fait vivre le grain d'une image à l'autre (`t` imposé : image `i` d'une vidéo, même grain à chaque rendu). */
export function stepGrain(p, t = null) {
	if (!p?.finishPass) return;
	const u = p.finishPass.uniforms.time;
	u.value = t == null ? (u.value + 0.37) % 100 : t % 100;
}

/** Rend la mémoire de la chaîne (ses tampons) sans la défaire : ses programmes restent prêts, elle repart sans attente. */
export function restPost(p) {
	if (!p?.composer) return;
	const seen = new Set();
	const drop = (x) => {
		if (!x || typeof x !== 'object' || seen.has(x)) return;
		seen.add(x);
		if (x.isWebGLRenderTarget) x.dispose(); // three les refait au prochain dessin
		else if (Array.isArray(x)) x.forEach(drop);
	};
	for (const o of [p.composer, ...p.composer.passes]) Object.values(o).forEach(drop);
}

/** Libère la chaîne et vide les champs de `p`. */
export function disposePost(p) {
	if (!p?.composer) return;
	for (const x of p.composer.passes) x.dispose?.();
	p.composer.dispose?.();
	p.composer = null;
	p.scenePass = null;
	p.finishPass = null;
	p.bokeh = null;
	p.gtao = null;
	p.smaa = null;
	p.bloom = null;
}
