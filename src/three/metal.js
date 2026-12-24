/**
 * Matières d'un objet en métal (`SKINS`, kit 0.17.0) : acier brossé, brut, galvanisé (fleurage), corten, cuivre patiné,
 * peintures. Reliefs et taches PROCÉDURAUX (aucune image à charger), en tuiles sans couture faites une seule fois.
 *
 *   const m = skinMaterial('inox-brosse', { anisotropy });   m.color…
 *
 * La géométrie porte des UV en MÈTRES, propres à chaque plaque (le long de son plus grand côté) : le brossage change de
 * sens d'une tôle à l'autre, comme dans un atelier, et les facettes accrochent la lumière chacune à leur façon.
 */
import * as THREE from 'three';
import { skinOf } from './skins.js';

const N = 512;
/** Côté d'une tuile (m) par relief. */
const TILE = { brush: 0.34, mill: 0.9, spangle: 0.42, rust: 0.8, patina: 0.9 };

function rng(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), a | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
/** Bruit de valeur périodique : `p × q` cases sur la tuile, dans [0, 1]. */
function lattice(p, q, seed) {
	const r = rng(seed);
	const v = Float32Array.from({ length: p * q }, r);
	return (x, y) => {
		const fx = x * p;
		const fy = y * q;
		const i = Math.floor(fx);
		const j = Math.floor(fy);
		const u = fx - i;
		const w = fy - j;
		const a = u * u * (3 - 2 * u);
		const b = w * w * (3 - 2 * w);
		const at = (k, l) => v[(((l % q) + q) % q) * p + (((k % p) + p) % p)];
		return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
	};
}
/** Somme d'octaves périodiques, dans [0, 1]. */
function fbm(p, seed, oct = 5) {
	const L = Array.from({ length: oct }, (_, k) => lattice(p << k, p << k, seed + 31 * k));
	const total = 2 - 2 ** (1 - oct);
	return (x, y) => L.reduce((s, f, k) => s + f(x, y) * 0.5 ** k, 0) / total;
}
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));

/** Chaque relief : `(x, y) → { c: [r, v, b] 0..255 | null, r: rugosité relative 0..1, h: hauteur }` (tuile 0..1). */
const PAINT = {
	brush() {
		// rayures le long de u : fines, longues, par paquets
		const fine = lattice(6, 512, 11);
		const mid = lattice(3, 170, 12);
		const wide = lattice(2, 40, 13);
		const cloud = fbm(3, 14, 3);
		return (x, y) => {
			// surtout le grain fin : trop de bandes larges, et la tôle se lit comme du bois
			const s = 0.8 * fine(x, y) + 0.16 * mid(x, y) + 0.04 * wide(x, y);
			return { c: null, r: 0.72 + 0.3 * (s - 0.5) + 0.2 * (cloud(x, y) - 0.5), h: s * 0.22 };
		};
	},
	mill() {
		// calamine : nuages, taches plus mates, quelques rayures
		const cloud = fbm(3, 21, 6);
		const spots = fbm(9, 22, 4);
		const line = lattice(2, 300, 23);
		return (x, y) => {
			const k = cloud(x, y);
			const s = smooth(0.52, 0.7, spots(x, y));
			const v = 205 + 90 * (k - 0.5) - 38 * s;
			return { c: [v, v, v + 3], r: 0.7 + 0.5 * (k - 0.5) + 0.22 * s - 0.08 * line(x, y), h: 0.25 * spots(x, y) };
		};
	},
	spangle() {
		// fleurage du zinc : cellules de 1 à 3 cm, chacune sa clarté, des aiguilles dans chacune
		const r = rng(31);
		const G = 17;
		const P = Array.from({ length: G * G }, () => [r(), r(), r(), r() * Math.PI]);
		const needle = lattice(90, 90, 32);
		return (x, y) => {
			const gx = x * G;
			const gy = y * G;
			const i0 = Math.floor(gx);
			const j0 = Math.floor(gy);
			let best = 9;
			let second = 9;
			let cell = null;
			for (let j = j0 - 1; j <= j0 + 1; j++)
				for (let i = i0 - 1; i <= i0 + 1; i++) {
					const c = P[(((j % G) + G) % G) * G + (((i % G) + G) % G)];
					const d = (i + c[0] - gx) ** 2 + (j + c[1] - gy) ** 2;
					if (d < best) {
						second = best;
						best = d;
						cell = c;
					} else if (d < second) second = d;
				}
			const edge = smooth(0, 0.1, Math.sqrt(second) - Math.sqrt(best));
			const along = 0.5 + 0.5 * Math.sin((gx * Math.cos(cell[3]) + gy * Math.sin(cell[3])) * 26);
			const v = 178 + 62 * cell[2] + 10 * along * needle(x, y) - 14 * (1 - edge);
			return { c: [v, v + 1, v + 3], r: 0.55 + 0.5 * (1 - cell[2]) + 0.08 * along, h: 0.12 * edge };
		};
	},
	rust() {
		const big = fbm(3, 41, 6);
		const mid = fbm(10, 42, 5);
		const grain = fbm(64, 43, 3);
		const A = hex('#5a2a16');
		const B = hex('#94491f');
		const C = hex('#c4713a');
		return (x, y) => {
			const k = smooth(0.3, 0.68, 0.6 * big(x, y) + 0.4 * mid(x, y));
			const c = mix3(mix3(A, B, smooth(0, 0.6, k)), C, 0.75 * smooth(0.55, 1, k * (0.75 + 0.5 * grain(x, y))));
			const g = 0.86 + 0.28 * grain(x, y);
			return { c: c.map((v) => v * g), r: 0.88 + 0.12 * grain(x, y), h: 0.9 * grain(x, y) + 0.4 * mid(x, y) };
		};
	},
	patina() {
		const big = fbm(3, 51, 6);
		const mid = fbm(12, 52, 5);
		const grain = fbm(56, 53, 3);
		const cu = hex('#6d4630');
		const dark = hex('#33413a');
		const gr = hex('#5fa38e');
		const pale = hex('#a6d3c1');
		return (x, y) => {
			const k = 0.62 * big(x, y) + 0.38 * mid(x, y);
			const v = smooth(0.42, 0.56, k);
			let c = mix3(cu, dark, smooth(0.32, 0.46, k));
			c = mix3(c, gr, v);
			c = mix3(c, pale, 0.6 * smooth(0.56, 0.72, k) * (0.6 + 0.6 * grain(x, y)));
			return { c, r: mix(0.6, 1, v), h: 0.8 * grain(x, y) * v + 0.3 * mid(x, y) };
		};
	}
};
/** Force du relief (pente) par motif. */
const BUMP = { brush: 0.55, mill: 0.5, spangle: 0.35, rust: 1.5, patina: 1.3 };

const cache = new Map();
/** Cartes d'un relief : `{ map | null, roughnessMap, normalMap }` (partagées ; répétées en mètres). */
export function skinMaps(kind, anisotropy = 8) {
	if (cache.has(kind)) return cache.get(kind);
	const f = PAINT[kind]();
	const col = new Uint8Array(N * N * 4).fill(255);
	const rough = new Uint8Array(N * N * 4).fill(255);
	const nor = new Uint8Array(N * N * 4).fill(255);
	const H = new Float32Array(N * N);
	let tinted = false;
	for (let y = 0; y < N; y++)
		for (let x = 0; x < N; x++) {
			const o = y * N + x;
			const { c, r, h } = f(x / N, y / N);
			if (c) {
				tinted = true;
				for (let k = 0; k < 3; k++) col[4 * o + k] = Math.min(255, Math.max(0, c[k]));
			}
			rough[4 * o + 1] = Math.min(255, Math.max(0, r * 255));
			H[o] = h;
		}
	const s = BUMP[kind];
	for (let y = 0; y < N; y++)
		for (let x = 0; x < N; x++) {
			const o = y * N + x;
			const dx = (H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)]) * s;
			const dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * s;
			const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
			nor[4 * o] = (-dx * l * 0.5 + 0.5) * 255;
			nor[4 * o + 1] = (-dy * l * 0.5 + 0.5) * 255;
			nor[4 * o + 2] = (l * 0.5 + 0.5) * 255;
		}
	const tex = (data, srgb) => {
		const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
		t.magFilter = THREE.LinearFilter;
		t.minFilter = THREE.LinearMipmapLinearFilter;
		t.generateMipmaps = true;
		t.anisotropy = anisotropy;
		t.repeat.setScalar(1 / TILE[kind]);
		t.needsUpdate = true;
		return t;
	};
	const out = { map: tinted ? tex(col, true) : null, roughnessMap: tex(rough, false), normalMap: tex(nor, false) };
	cache.set(kind, out);
	return out;
}

/**
 * Éclats retenus. Une lampe se reflète déjà dans le décor (ruban, projecteurs, soleil du ciel) : son éclat DIRECT est
 * réduit, et au-dessus de 0,8 (linéaire) la lumière se tasse, sans jamais dépasser 1,7 (sous le seuil du halo) : sinon une plaque de métal bien
 * tournée vers une fenêtre part en blanc et le halo mange l'objet.
 */
export function calmHighlights(m) {
	m.onBeforeCompile = (sh) => {
		sh.fragmentShader = sh.fragmentShader
			.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.55 / ( 1.0 + 0.5 * max( reflectedLight.directSpecular.r, max( reflectedLight.directSpecular.g, reflectedLight.directSpecular.b ) ) );')
			.replace('#include <opaque_fragment>', 'float peak = max( 1e-4, max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ) );\nif ( peak > 0.8 ) outgoingLight *= ( 0.8 + 0.9 * ( 1.0 - exp( ( 0.8 - peak ) / 1.5 ) ) ) / peak;\n#include <opaque_fragment>');
	};
	m.customProgramCacheKey = () => 'skin';
	return m;
}

/**
 * Matière d'une finition. `skin` : id de `SKINS`, ou une finition toute faite (`{ color, metal, rough, map, … }`) ;
 * `color` : la teinte des finitions `tint` ; le reste va au matériau (couleurs par sommet, faces…).
 */
export function skinMaterial(skin, { color = '#c4321f', anisotropy = 8, ...extra } = {}) {
	const s = typeof skin === 'string' ? (skinOf(skin) ?? skinOf('inox-brosse')) : skin;
	const m = new THREE.MeshPhysicalMaterial({ color: s.tint ? color : s.color, metalness: s.metal, roughness: s.rough, clearcoat: s.coat ?? 0, clearcoatRoughness: 0.06, ...extra });
	if (s.map) {
		const maps = skinMaps(s.map, anisotropy);
		if (maps.map) m.map = maps.map;
		m.roughnessMap = maps.roughnessMap;
		// la carte tourne autour de 0,72 : la rugosité annoncée est la moyenne
		m.roughness = Math.min(1, s.rough / 0.74);
		m.normalMap = maps.normalMap;
		m.normalScale = new THREE.Vector2(0.5, 0.5);
	}
	if (s.aniso) m.anisotropy = s.aniso;
	calmHighlights(m);
	return m;
}
