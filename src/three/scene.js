/**
 * Catalogue de la scène réaliste (SlatShape, passé dans le kit le 2026-12-17 : Blondel le reprend) : finitions, murs,
 * sols, ambiances, ciels, plinthes, plantes, lampes, rubans LED, tapis ; couleur d'une température ; pavage
 * stochastique ; tissage d'un tapis uni. Les libellés (`label`) sont des REPLIS : chaque outil traduit par l'id.
 *
 * Les images (textures, ciels, plantes : Poly Haven CC0, cf. `CREDITS.txt` des outils) restent dans chaque outil, sous
 * `/assets/scene/` (`tex/<id>_<diff|nor|rough>.webp`, `hdri/<id>_1k.hdr`, `sky/<id>_2k.hdr`, `plants/…`) : un outil
 * n'héberge que celles qu'il propose. Chargement : `surfaces.js`.
 */
import * as THREE from 'three';
export * from './catalog.js';

/** Couleur d'une source à la température donnée (K), approximation de Tanner Helland. */
export function kelvinColor(K) {
	const t = Math.max(1000, Math.min(12000, K)) / 100;
	let r;
	let g;
	let b;
	if (t <= 66) {
		r = 255;
		g = 99.4708025861 * Math.log(t) - 161.1195681661;
		b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
	} else {
		r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
		g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
		b = 255;
	}
	const c = (v) => Math.max(0, Math.min(255, v)) / 255;
	return new THREE.Color().setRGB(c(r), c(g), c(b), THREE.SRGBColorSpace);
}

/**
 * Pavage stochastique (hex-tiling, d'après Mikkelsen 2022) : chaque case d'une grille
 * hexagonale lit la texture avec son propre décalage, et les cases se fondent. La répétition
 * d'une texture de mur ou de sol disparaît (demande du 2026-11-16 : « attention aux textures
 * qui se répètent »). Plus une variation lente de teinte, comme un vrai enduit. Seulement pour
 * les textures sans motif régulier (une brique ou un chevron se casseraient).
 */
const HEX_GLSL = /* glsl */ `
vec2 ssHash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
void ssHexGrid(vec2 uv, out vec2 c1, out vec2 c2, out vec2 c3, out vec3 w) {
	vec2 sk = mat2(1.0, 0.0, -0.57735027, 1.15470054) * uv * 2.3094;
	vec2 base = floor(sk);
	vec3 f = vec3(fract(sk), 0.0);
	f.z = 1.0 - f.x - f.y;
	if (f.z > 0.0) { w = vec3(f.z, f.y, f.x); c1 = base; c2 = base + vec2(0.0, 1.0); c3 = base + vec2(1.0, 0.0); }
	else { w = vec3(-f.z, 1.0 - f.y, 1.0 - f.x); c1 = base + vec2(1.0); c2 = base + vec2(1.0, 0.0); c3 = base + vec2(0.0, 1.0); }
	w = pow(max(w, 0.0), vec3(5.0));
	w /= max(1e-5, w.x + w.y + w.z);
}
vec4 ssHex(sampler2D t, vec2 uv) {
	vec2 c1; vec2 c2; vec2 c3; vec3 w;
	ssHexGrid(uv, c1, c2, c3, w);
	return texture2D(t, uv + ssHash(c1)) * w.x + texture2D(t, uv + ssHash(c2)) * w.y + texture2D(t, uv + ssHash(c3)) * w.z;
}
float ssNoise(vec2 p) {
	vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
	float a = ssHash(i).x; float b = ssHash(i + vec2(1.0, 0.0)).x; float c = ssHash(i + vec2(0.0, 1.0)).x; float d = ssHash(i + vec2(1.0)).x;
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;
function hexify(mat) {
	mat.userData.hex = true;
	mat.onBeforeCompile = (shader) => {
		if (!mat.userData.hex) return;
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', `#include <common>\n${HEX_GLSL}`)
			.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'ssHex( map, vMapUv ) * mix(0.9, 1.08, ssNoise(vMapUv * 0.37))'))
			.replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )', 'ssHex( roughnessMap, vRoughnessMapUv )'))
			.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'ssHex( normalMap, vNormalMapUv )'));
	};
	mat.customProgramCacheKey = () => (mat.userData.hex ? 'ss-hex' : 'ss-plain');
	return mat;
}

/** Tissage d'un tapis uni : bruit fin, généré une fois. */
let weaveTex = null;
function weaveTexture() {
	if (weaveTex) return weaveTex;
	const c = document.createElement('canvas');
	c.width = c.height = 256;
	const g = c.getContext('2d');
	const img = g.createImageData(256, 256);
	for (let y = 0; y < 256; y++) {
		for (let x = 0; x < 256; x++) {
			const v = 200 + 40 * Math.sin(x * 1.7) * Math.sin(y * 1.7) + (Math.random() - 0.5) * 50;
			const i = (y * 256 + x) * 4;
			img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
			img.data[i + 3] = 255;
		}
	}
	g.putImageData(img, 0, 0);
	weaveTex = new THREE.CanvasTexture(c);
	weaveTex.wrapS = weaveTex.wrapT = THREE.RepeatWrapping;
	weaveTex.colorSpace = THREE.SRGBColorSpace;
	return weaveTex;
}

export { hexify, weaveTexture, HEX_GLSL };
