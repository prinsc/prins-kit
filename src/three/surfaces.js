/**
 * Chargement des images de la scène (SlatShape, passé dans le kit le 2026-12-17 : Blondel le reprend) : textures PBR
 * (couleur, relief, rugosité), cartes de hauteur, HDRI d'ambiance et ciels. Chaque fichier n'est chargé qu'une fois
 * (promesses en cache) ; un même fichier sert à plusieurs surfaces de tailles différentes (clones répétés).
 *
 *   const assets = createSceneAssets({ renderer, pmrem, base: '/assets/scene', track });
 *   await assets.applySurface(mat, FLOORS[0], 6, 4, '#ffffff', { onChange: () => (dirty = true) });
 *
 * `track(label, promise, src)` (facultatif) : la barre de chargement de l'outil ; `label` = `{ key, n }` (clé de texte
 * `load.tex` / `load.hdr` et nom du fichier), l'outil le traduit. Il rend la promesse.
 */
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { ahead } from './rehearse.js';

export function createSceneAssets({ renderer, pmrem = null, base = '/assets/scene', track = (_label, p) => p } = {}) {
	const texCache = new Map();
	const hdrCache = new Map();
	pmrem ??= new THREE.PMREMGenerator(renderer);

	/** Texture `tex/<id>_<kind>.webp` (`kind` : diff, nor, rough). */
	function loadTex(id, kind, srgb) {
		const key = `${id}_${kind}`;
		if (texCache.has(key)) return texCache.get(key);
		const url = `${base}/tex/${key}.webp`;
		const p = track({ key: 'load.tex', n: id }, new THREE.TextureLoader().loadAsync(url), url).then((t) => {
			t.wrapS = t.wrapT = THREE.RepeatWrapping;
			t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
			t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
			return t;
		});
		texCache.set(key, p);
		return p;
	}

	/** Les trois cartes d'une texture, répétées `repeatX × repeatY` (clones : chaque surface a sa répétition). */
	async function texSet(id, repeatX, repeatY) {
		const [map, normalMap, roughnessMap] = await Promise.all([loadTex(id, 'diff', true), loadTex(id, 'nor', false), loadTex(id, 'rough', false)]);
		const c = (t) => {
			const k = t.clone();
			k.repeat.set(repeatX, repeatY);
			k.needsUpdate = true;
			return k;
		};
		return { map: c(map), normalMap: c(normalMap), roughnessMap: c(roughnessMap) };
	}

	/** Image quelconque (carte de hauteur…), non sRGB. */
	function loadTexUrl(url) {
		if (texCache.has(url)) return texCache.get(url);
		const p = track({ key: 'load.tex', n: url.split('/').pop().replace(/_disp\.\w+$|\.\w+$/, '') }, new THREE.TextureLoader().loadAsync(url), url).then((t) => {
			t.wrapS = t.wrapT = THREE.RepeatWrapping;
			t.colorSpace = THREE.NoColorSpace;
			return t;
		});
		texCache.set(url, p);
		return p;
	}

	/**
	 * Habille le matériau `mat` d'une surface du catalogue (`def` : `tex`, `tile` = côté d'un motif en m, `rough`, `hex`,
	 * `disp`) sur `sizeX × sizeY` m, teinte `color`. La couleur seule tout de suite, les textures quand elles arrivent
	 * (une demande plus récente sur le même matériau l'emporte). `disp` : relief réel par la carte de hauteur (brique en
	 * qualité Rendu : la surface doit être maillée finement).
	 */
	async function applySurface(mat, def, sizeX, sizeY, color, { disp = false, onChange = () => {} } = {}) {
		const token = (mat.userData.token = (mat.userData.token ?? 0) + 1);
		for (const k of ['map', 'normalMap', 'roughnessMap', 'displacementMap']) mat[k] = null;
		mat.color.set(color);
		mat.roughness = def?.rough ?? 0.95;
		if (mat.userData.hex !== undefined) mat.userData.hex = !!def?.hex;
		mat.needsUpdate = true;
		onChange();
		if (!def?.tex) return;
		try {
			const set = await texSet(def.tex, sizeX / def.tile, sizeY / def.tile);
			if (token !== mat.userData.token) return;
			Object.assign(mat, set);
			mat.roughness = 1;
			if (def.disp && disp) {
				const d0 = await loadTexUrl(`${base}/tex/${def.tex}_disp.jpg`);
				if (token !== mat.userData.token) return;
				const d = d0.clone();
				d.repeat.set(sizeX / def.tile, sizeY / def.tile);
				d.needsUpdate = true;
				mat.displacementMap = d;
				mat.displacementScale = def.disp;
				mat.displacementBias = -def.disp;
			}
			mat.needsUpdate = true;
			onChange();
		} catch {
			/* texture absente : couleur seule */
		}
	}

	/** Le préfiltrage a ses propres programmes : compilés d'avance, la page ne les attend pas. */
	const filterAhead = (hdr) => ahead(renderer, () => pmrem.fromEquirectangular(hdr).dispose());

	/** Ambiance d'intérieur `hdri/<id>_1k.hdr` → carte d'environnement préfiltrée. */
	function loadHDR(id) {
		if (hdrCache.has(id)) return hdrCache.get(id);
		const url = `${base}/hdri/${id}_1k.hdr`;
		const p = track({ key: 'load.hdr', n: id }, new HDRLoader().loadAsync(url), url).then(async (hdr) => {
			hdr.mapping = THREE.EquirectangularReflectionMapping;
			await filterAhead(hdr);
			const env = pmrem.fromEquirectangular(hdr).texture;
			hdr.dispose();
			return env;
		});
		hdrCache.set(id, p);
		return p;
	}

	/** Ciel `sky/<hdri>_2k.hdr` (`SKIES`) → `{ bg, env }` (fond montré + environnement qui éclaire). */
	function loadSky(sky) {
		const key = `sky:${sky.id}`;
		if (hdrCache.has(key)) return hdrCache.get(key);
		const url = `${base}/sky/${sky.hdri}_2k.hdr`;
		const p = track({ key: 'load.hdr', n: sky.id }, new HDRLoader().loadAsync(url), url).then(async (hdr) => {
			hdr.mapping = THREE.EquirectangularReflectionMapping;
			await filterAhead(hdr);
			return { bg: hdr, env: pmrem.fromEquirectangular(hdr).texture };
		});
		p.catch(() => hdrCache.delete(key));
		hdrCache.set(key, p);
		return p;
	}

	return { pmrem, texCache, hdrCache, loadTex, texSet, loadTexUrl, applySurface, loadHDR, loadSky };
}
