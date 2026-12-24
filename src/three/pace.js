/**
 * CADENCE du rendu réaliste (kit 0.17.0) : une image complète (lampes, occlusion, halo, anticrénelage) coûte de 40 ms à
 * plusieurs centaines de millisecondes selon la carte. Pendant que ça bouge, elle est calculée un peu moins fine, juste
 * assez pour rester fluide ; dès que ça s'arrête, elle est refaite en pleine finesse.
 *
 * Demande du 2026-12-23 : « je vois beaucoup trop la différence, c'est vraiment trop dégradé ». Donc, pendant le geste :
 *  - la LUMIÈRE ne change jamais (occlusion, ombres, halo : mêmes réglages qu'à l'arrêt), seule la finesse baisse ;
 *  - on perd d'abord ce qui ne se voit pas en mouvement (le MSAA : le SMAA reste), puis un peu de finesse ;
 *  - jamais moins d'un pixel calculé par pixel de page, sauf sur une carte vraiment à la peine (dernier palier) ;
 *  - 25 images par seconde bien nettes valent mieux que 60 floues : `slow` est réglé là-dessus.
 *
 * PUR (l'heure est donnée) : se teste sans navigateur.
 *
 *   const pace = createPace();
 *   pace.move(now);                      // ça bouge
 *   const { ratio, msaa } = pace.fit(finesseDeLEcran, moving);
 *   const clock = createClock(gl, (ms, palier) => pace.took(ms, palier));
 *   if (clock.waiting < QUEUE) { clock.start(); …dessiner…; clock.mark(pace.level); } // le temps de la carte décide
 *   if (!pace.moving(now)) …             // calme depuis `REST` ms : image finale
 */

/** Paliers, du plus beau au plus léger : `ratio` (pixels calculés par pixel de page), `msaa` (anticrénelage ×4). */
export const STEPS = [
	{ ratio: 2, msaa: 4 },
	{ ratio: 2, msaa: 0 },
	{ ratio: 1.6, msaa: 0 },
	{ ratio: 1.3, msaa: 0 },
	{ ratio: 1, msaa: 0 },
	{ ratio: 0.75, msaa: 0 }
];
/** Finesse au plus du premier palier essayé (sans MSAA) : ni flou, ni lourd. Une bonne carte remonte en quelques images. */
const START = 1.6;
/** Calme depuis tant de ms : l'image finale peut se faire. */
export const REST = 160;
/** Mesures regardées avant de changer de palier : leur MÉDIANE fait foi (un hoquet de la page ne compte pas). */
const WINDOW = 5;
/** Images demandées à la carte et pas encore finies, au plus : au-delà, la vue traînerait derrière la souris. */
export const QUEUE = 2;

/** Paliers utiles sur un écran de finesse `full` : ceux qui y donnent la même image n'en font qu'un. */
export function stepsFor(full) {
	const out = [];
	for (const s of STEPS) {
		const r = Math.min(full, s.ratio);
		if (!out.some((x) => x.ratio === r && x.msaa === s.msaa)) out.push({ ratio: r, msaa: s.msaa });
	}
	return out;
}

/**
 * @param {{ slow?: number, fast?: number }} [o] temps de calcul d'une image par la carte (ms, `createClock`) :
 *   `slow` : au-delà, un palier de moins (moins de 24 images par seconde) ;
 *   `fast` : en deçà, un palier de plus (il coûte jusqu'à 1,7 fois plus)
 */
export function createPace({ slow = 42, fast = 18 } = {}) {
	let full = 0;
	let steps = [];
	let level = 0;
	let last = -Infinity; // le dernier mouvement
	let seen = [];
	let failed = -1; // palier déjà jugé trop lent : on n'y remonte plus (sinon la finesse fait le yoyo)
	const screen = (f) => {
		if (f === full) return;
		full = f;
		steps = stepsFor(f);
		level = Math.max(0, steps.findIndex((s) => !s.msaa && s.ratio <= START));
		failed = -1;
		seen = [];
	};
	return {
		get level() {
			return level;
		},
		get steps() {
			return steps;
		},
		/** Ça bouge (caméra, objet, réglage). */
		move(now) {
			last = now;
		},
		/** Temps qu'une image EN MOUVEMENT a pris à la carte, au palier `at`. */
		took(ms, at = level) {
			if (at !== level) return;
			seen.push(ms);
			if (seen.length < WINDOW) return;
			const mid = seen.sort((a, b) => a - b)[WINDOW >> 1];
			seen = [];
			if (mid > slow && level < steps.length - 1) {
				failed = Math.max(failed, level);
				// très lent : deux paliers d'un coup
				level = Math.min(steps.length - 1, level + (mid > 2.2 * slow ? 2 : 1));
			} else if (mid < fast && level > 0 && level - 1 > failed) level--;
		},
		/** Quelque chose a-t-il bougé il y a moins de `REST` ms ? */
		moving: (now) => now - last < REST,
		/** Recette à employer (`f` : la finesse de l'écran). À l'arrêt tout est là ; une carte à la peine s'en tient à 1,5. */
		fit(f, moving) {
			screen(f);
			if (moving) return { ...steps[level] };
			return { ratio: level === steps.length - 1 ? Math.min(f, 1.5) : f, msaa: 4 };
		},
		/** Autre taille, autre décor : on réessaie les paliers du dessus. */
		reset() {
			failed = -1;
			seen = [];
		}
	};
}

/**
 * Temps de calcul de chaque image par la carte, par des bornes posées dans sa file. Ni l'écart entre deux images ni l'âge
 * d'une borne ne le disent : le navigateur accepte plusieurs images d'avance, et une image de 20 ms attendait 90 ms dans la
 * file (la finesse dégringolait sans raison). Une image commence quand la précédente est finie : c'est de là qu'on compte.
 *
 * @param {WebGL2RenderingContext} gl
 * @param {(ms: number, at: any) => void} done `at` : ce qu'on a donné à `mark`
 */
export function createClock(gl, done) {
	const queue = [];
	let free = 0; // l'instant où la carte a fini la dernière image
	let t0 = 0;
	let timer = 0;
	const look = () => {
		const now = performance.now();
		while (queue.length) {
			const x = queue[0];
			const s = gl.clientWaitSync(x.fence, 0, 0);
			if (s === gl.TIMEOUT_EXPIRED && now - x.t0 < 3000) break;
			gl.deleteSync(x.fence);
			queue.shift();
			if (s !== gl.WAIT_FAILED && x.at != null) done(now - Math.max(free, x.t0), x.at);
			free = now;
		}
		timer = queue.length ? setTimeout(look, 2) : 0;
	};
	return {
		/** Images pas encore finies. */
		get waiting() {
			return queue.length;
		},
		/** On commence à demander une image. */
		start: () => (t0 = performance.now()),
		/** L'image est demandée ; `at` null : elle compte dans la file, pas dans les mesures. */
		mark(at) {
			const fence = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
			if (!fence) return;
			gl.flush();
			queue.push({ fence, t0, at });
			timer ||= setTimeout(look, 2);
		},
		clear() {
			clearTimeout(timer);
			timer = 0;
			for (const x of queue.splice(0)) gl.deleteSync(x.fence);
		}
	};
}
