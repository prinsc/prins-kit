/**
 * RÉPÉTITION (kit 0.17.0 ; Eléazar, 2026-12-23 : « j'ai un énorme freeze le temps que tout charge et ça ne va pas »).
 *
 * À la première image d'une scène réaliste, la carte graphique compile une quarantaine de programmes. three.js les demande
 * un par un, au moment de dessiner, et attend chacun : la page restait figée 10 secondes sur un navigateur neuf.
 *
 * Ici on JOUE l'image sans rien dessiner : chaque matière demande son programme, la carte les compile à côté, en
 * parallèle, et la page continue de vivre. Quand tous sont prêts, on dessine pour de vrai, sans attente.
 *
 *   const r = rehearse(renderer, () => draw(), { max: 3 });   // au plus 3 programmes neufs par passage
 *   r.skipped      il en reste à demander : repasser à l'image suivante
 *   r.waiting      combien compilent encore
 *
 * Reste le premier DESSIN de chaque matière : la carte y finit son travail (jusqu'à une demi-seconde chacune). On les étale
 * aussi, dans les tampons, jamais dans la toile : `rehearse(renderer, draw, { real: dejaDessinees, ms: 40 })`, une tranche
 * par image, tant que `r.skipped`.
 *
 * Rien ne se peint, rien ne s'efface : l'image d'avant reste à l'écran. `draw` peut enchaîner plusieurs `renderer.render`
 * (reflets, ombres, post-traitement) : tout passe par `renderBufferDirect`.
 */

/** Programmes encore en train de se compiler. */
export const compiling = (renderer) => (renderer.info.programs ?? []).filter((p) => !p.isReady()).length;

/** @param {import('three').WebGLRenderer} renderer @param {() => void} draw */
export function rehearse(renderer, draw, { max = Infinity, real = null, ms = 40 } = {}) {
	const { renderBufferDirect, clear } = renderer;
	const seen = new Set();
	const n0 = renderer.info.programs?.length ?? 0;
	let skipped = 0;
	let heavy = false;
	let error = null;
	const end = performance.now() + ms;
	renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
		const rt = renderer.getRenderTarget();
		if (real) {
			if (!rt) return;
			// la carte prépare un état par matière, genre de tampon (un tampon n'a pas d'`uuid`) ET genre de géométrie
			const kind = [rt.samples, rt.texture.type, rt.texture.format, rt.textures?.length, !!rt.depthTexture];
			const key = [material.id, material.version, material.side, ...kind, !!object.isInstancedMesh, !!geometry.index, ...Object.keys(geometry.attributes)].join();
			if (real.has(key)) return;
			// une matière éclairée = un quart de seconde, que la carte passe SANS nous retenir : une seule par tranche
			const lit = !!(material.isMeshStandardMaterial || material.lights);
			if (performance.now() > end || (lit && heavy)) return void skipped++;
			heavy ||= lit;
			real.add(key);
			return renderBufferDirect.call(renderer, camera, scene, geometry, material, object, group);
		}
		const key = [material.id, material.version, material.side, geometry.id, object.id, scene?.id ?? '', rt ? rt.texture.colorSpace : 'screen'].join();
		if (seen.has(key)) return;
		seen.add(key);
		if (renderer.info.programs.length - n0 >= max) return void skipped++;
		// la même chose, avec la matière demandée (une passe peut imposer la sienne : normales, ombres) ; elle se parcourt seule
		const twin = Object.create(object, {
			material: { value: material, writable: true },
			geometry: { value: geometry },
			traverse: { value: (f) => f(twin) },
			traverseVisible: { value: () => {} }
		});
		try {
			renderer.compile(twin, camera, scene?.isScene ? scene : null);
		} catch (e) {
			error ??= e; // au pire, cette matière se compilera au moment de dessiner
		}
	};
	renderer.clear = () => {};
	try {
		draw();
	} finally {
		renderer.renderBufferDirect = renderBufferDirect;
		renderer.clear = clear;
	}
	return { fresh: renderer.info.programs.length - n0, skipped, waiting: compiling(renderer), error };
}

const met = new WeakSet();
/**
 * Lit la fiche de chaque programme prêt (variables, attributs). three.js le fait au premier dessin, et cette lecture attend
 * TOUTE la file de la carte : au milieu d'une vraie image, une seconde de gel. Ici, file vide, elle ne coûte presque rien.
 * Une tranche de `ms` ; rend le nombre de programmes qui restent à lire.
 */
export function meet(renderer, ms = 30) {
	const end = performance.now() + ms;
	let left = 0;
	for (const p of renderer.info.programs ?? []) {
		if (met.has(p) || !p.isReady()) continue;
		if (performance.now() > end) left++;
		else (p.getUniforms(), met.add(p));
	}
	return left;
}

/** Laisse la page se peindre (et répondre) avant de continuer ; dans un onglet caché, continue quand même. */
export const breathe = () =>
	new Promise((done) => {
		const late = setTimeout(done, 120);
		requestAnimationFrame(() => setTimeout(() => (clearTimeout(late), done()), 0));
	});

/** Attend que la carte ait fini ce qu'on lui a demandé, sans bloquer la page. */
export async function drained(renderer, ms = 4000) {
	const gl = renderer.getContext();
	const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
	if (!sync) return breathe();
	gl.flush();
	const end = performance.now() + ms;
	do await new Promise((ok) => setTimeout(ok, 6));
	while (!gl.isContextLost() && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < end);
	gl.deleteSync(sync);
}

/** Attend que tout ce que `draw` demande soit compilé (par petits paquets, sans figer la page) ; à dessiner ensuite pour de vrai. */
export async function ahead(renderer, draw, { max = 3, ms = 20000 } = {}) {
	const end = performance.now() + ms;
	let r;
	do {
		r = rehearse(renderer, draw, { max });
		if (r.skipped) await breathe();
	} while (r.skipped && performance.now() < end);
	while (compiling(renderer) && performance.now() < end) await new Promise((ok) => setTimeout(ok, 30));
}

/** Images d'une scène, déjà chargées, à envoyer à la carte (`renderer.initTexture`), une seule fois chacune. */
export function texturesOf(root) {
	const out = new Set();
	root.traverse((o) => {
		for (const m of o.material ? [].concat(o.material) : [])
			for (const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture && v.image) out.add(v);
	});
	return [...out];
}
