<script>
	// Nombre « machine à sous » (2026-12-03, page /pro : « pour le prix facturé, un truc comme au casino ;
	// comme c'est un slider, le prix change et ENSUITE l'animation a lieu, ça ne va pas » ; et « ça lag
	// quand les chiffres changent »). Remplace `RollText` pour les nombres.
	//
	// Chaque chiffre est un ROULEAU 0-9 (une bande de chiffres dans une fenêtre) : rien n'est reconstruit
	// quand la valeur change, seul le `transform` de la bande bouge, à chaque image.
	// - Changements serrés (on tire la glissière) : les rouleaux TOURNENT librement pendant le geste, dans
	//   le sens du nombre (il monte : vers le haut), flous de vitesse, comme une machine à sous lancée.
	// - Dès que ça se calme (`SETTLE` ms sans changement) ou pour un changement isolé (mensuel / annuel) :
	//   chaque rouleau est tiré par un RESSORT vers son chiffre, un tour de plus, et ils s'arrêtent de
	//   GAUCHE à DROITE avec un petit rebond. Le ressort part de la vitesse du moment : pas d'à-coup.
	// Un chiffre qui apparaît (975 → 1 000) arrive en tournant et la largeur s'ouvre.
	// RIEN ne bouge si le texte affiché ne change pas (2026-12-08 : « inutile de faire une animation entre 46
	// et 46 : visuellement on va croire que ça a changé ») ; un chiffre qui garde sa valeur (46 → 47 : le 4)
	// ne tourne pas non plus, seuls ceux qui changent roulent.
	// Rendu serveur et avant le montage : le texte tel quel (indexable). Animations coupées : net.
	// Jamais figé entre deux chiffres (2026-12-11, /pro de SlatShape : « parfois ça bloque comme ça », rouleaux
	// arrêtés à mi-course, sans glissé) : une bande n'est un calque (`will-change`) que PENDANT qu'elle tourne
	// (au repos, le navigateur la repeint à sa vraie place : plus d'image de calque périmée) ; une boucle
	// d'images qui ne revient pas (rAF perdu, onglet caché) est relancée, puis les rouleaux sont posés net.
	import { onMount, untrack } from 'svelte';
	import { motionMs } from './motion.js';

	/** `text` : le nombre mis en forme ; `value` : sa valeur (sens des rouleaux), sinon toujours vers le haut. */
	let { text = '', value = null } = $props();

	let live = $state(false);
	const isDigit = (c) => c >= '0' && c <= '9';
	// clé = place depuis la DROITE : les unités restent les unités quand le nombre s'allonge
	const cells = $derived.by(() => {
		const ch = [...String(text)];
		return ch.map((c, i) => {
			const r = ch.length - 1 - i;
			return isDigit(c) ? { key: `d${r}`, c, d: true, v: +c } : { key: `c${r}${c}`, c, d: false, v: 0 };
		});
	});

	const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
	const reels = new Map(); // clé → rouleau { strip, p, vel, to, w, z, blur, on }
	const SETTLE = 180; // ms de calme avant l'arrêt des rouleaux
	const st = { at: 0, dir: 1, spinning: false, value: untrack(() => value), text: untrack(() => String(text)), raf: 0, prev: 0, seen: 0, kicked: false, guard: 0, armed: false, timer: 0 };
	const STALL = 250; // ms sans image alors que des rouleaux bougent : la boucle est perdue
	const mod10 = (x) => ((x % 10) + 10) % 10;
	/** Le chiffre où le rouleau va s'arrêter (ou est arrêté). */
	const goal = (r) => mod10(Math.round(r.to));

	function draw(r) {
		// calque seulement pendant le mouvement : au repos, la bande est repeinte à sa vraie place
		const on = r.spin || r.p !== r.to || r.vel !== 0;
		if (on !== r.on) {
			r.on = on;
			r.strip.style.willChange = on ? 'transform' : '';
		}
		// en % de la bande elle-même (11 cases égales), JAMAIS en `lh` (cf. `.strip > span`)
		r.strip.style.transform = `translateY(${(-mod10(r.p) * 100) / DIGITS.length}%)`;
		const s = Math.abs(r.vel);
		const blur = s > 28 ? 1.2 : s > 14 ? 0.6 : 0;
		if (blur !== r.blur) {
			r.blur = blur;
			r.strip.style.filter = blur ? `blur(${blur}px)` : '';
		}
	}
	/** Pose chaque rouleau net sur son chiffre (celui du texte, sinon sa cible) et arrête la boucle. */
	function snap() {
		const want = new Map(digitsOf(text));
		for (const [key, r] of reels) {
			const d = want.get(key) ?? goal(r);
			Object.assign(r, { p: d, to: d, vel: 0, spin: false });
			draw(r);
		}
		st.spinning = false;
		cancelAnimationFrame(st.raf);
		st.raf = 0;
	}
	/** Garde : tant que la boucle tourne, elle doit recevoir des images. Sinon on la relance une fois (une
	 *  longue tâche a pu la retarder), puis on pose les rouleaux net (rAF perdu, onglet caché). */
	function guard() {
		st.guard = 0;
		if (!st.raf) return;
		if (performance.now() - st.seen > STALL) {
			if (st.kicked) return snap();
			st.kicked = true;
			cancelAnimationFrame(st.raf);
			st.raf = requestAnimationFrame(frame);
		}
		st.guard = setTimeout(guard, STALL + 50);
	}

	function frame(now) {
		const dt = Math.min(0.05, Math.max(0, (now - st.prev) / 1000));
		st.prev = now;
		st.seen = performance.now();
		st.kicked = false;
		let moving = false;
		for (const r of reels.values()) {
			if (r.spin) {
				// lancé : la vitesse rejoint celle du rouleau, sans cible
				r.vel += (r.spinV - r.vel) * Math.min(1, dt * 7);
				r.p += r.vel * dt;
				moving = true;
				draw(r);
				continue;
			}
			if (r.p === r.to && !r.vel) continue;
			// ressort (pas de 1/240 s) : vitesse continue quand la cible change
			const n = Math.max(1, Math.ceil(dt * 240));
			const h = dt / n;
			for (let i = 0; i < n; i++) {
				const a = -2 * r.z * r.w * r.vel - r.w * r.w * (r.p - r.to);
				r.vel += a * h;
				r.p += r.vel * h;
			}
			if (Math.abs(r.p - r.to) < 0.002 && Math.abs(r.vel) < 0.05) {
				// arrêté : on ramène dans 0..10 (les tours faits ne comptent plus)
				r.to = mod10(Math.round(r.to));
				r.p = r.to;
				r.vel = 0;
			} else moving = true;
			draw(r);
		}
		st.raf = moving ? requestAnimationFrame(frame) : 0;
	}
	const wake = () => {
		const t = performance.now();
		if (st.raf) {
			if (t - st.seen < STALL) return; // la boucle tourne
			cancelAnimationFrame(st.raf); // perdue : on la relance
		}
		st.prev = st.seen = t;
		st.kicked = false;
		st.raf = requestAnimationFrame(frame);
		if (!st.guard) st.guard = setTimeout(guard, STALL + 50);
	};

	/** Arrêt d'un rouleau sur `v` (`i` : son rang depuis la gauche). Un rouleau LANCÉ (on tirait la glissière) fait
	 *  un tour de plus et s'arrête sur un petit rebond : le coup de casino. Un changement isolé (5 → 6, 2026-12-08 :
	 *  « pas une énorme animation, juste un mini roll, logique ») avance comme un compteur, du plus court chemin dans
	 *  le sens du nombre (45 → 52 : les unités passent par 6, 7, 8, 9, 0, 1), vite et sans tour en plus. */
	function aim(r, v, i) {
		const m = mod10(v - r.p); // chemin vers le haut, dans [0, 10)
		const wasSpinning = r.spin;
		const delta = (st.dir >= 0 ? m : m ? m - 10 : 0) + (wasSpinning ? st.dir * 10 : 0);
		r.spin = false;
		if (wasSpinning) {
			r.w = 2 * Math.PI * Math.max(0.7, 1.45 - 0.17 * i); // de gauche à droite, chacun plus tard
			r.z = 0.62; // petit rebond à l'arrêt
		} else {
			r.w = 2 * Math.PI * Math.max(1.6, 2.5 - 0.15 * i); // un cran : vif, à peine décalé de gauche à droite
			r.z = 0.8; // presque sans rebond
		}
		r.to = r.p + delta;
	}
	/** Lance un rouleau (glissière tirée) : il tourne sans s'arrêter, plus vite vers la droite. */
	function spin(r, i) {
		r.spin = true;
		r.spinV = st.dir * (15 + 4 * i);
	}
	/** Arrête les rouleaux sur le texte en cours, de gauche à droite : ceux qui tournent, et ceux dont le
	 *  chiffre change ; un rouleau arrêté sur le bon chiffre ne bouge pas. */
	function land() {
		st.timer = 0;
		st.spinning = false;
		let i = 0;
		for (const [key, v] of digitsOf(text)) {
			const r = reels.get(key);
			if (r && (r.spin || goal(r) !== v)) aim(r, v, i++);
		}
		wake();
	}
	/** [clé, chiffre] de chaque chiffre du texte, de gauche à droite. */
	const digitsOf = (s) => {
		const ch = [...String(s)];
		return ch.flatMap((c, k) => (isDigit(c) ? [[`d${ch.length - 1 - k}`, +c]] : []));
	};

	/** Action : un rouleau naît (au montage, ou chiffre qui apparaît). */
	function reel(strip, c) {
		const r = { strip, p: c.v, vel: 0, to: c.v, w: 15, z: 1, blur: 0, spin: false, spinV: 0, on: false };
		reels.set(c.key, r);
		if (st.armed && motionMs(1)) {
			// nouveau chiffre : il arrive en tournant (lancé avec les autres, ou il s'arrête comme eux)
			if (st.spinning) spin(r, 0);
			else {
				// un cran avant, comme les autres chiffres (975 → 1 000 : le 1 monte d'un cran)
				r.p = c.v - st.dir;
				aim(r, c.v, 0);
				r.to = c.v;
			}
			wake();
		}
		draw(r);
		return {
			destroy() {
				if (reels.get(c.key) === r) reels.delete(c.key);
			}
		};
	}

	/** Largeur qui s'ouvre / se ferme pour un caractère qui apparaît / part. */
	function grow(node) {
		const ms = st.armed ? motionMs(420) : 0;
		const w = node.getBoundingClientRect().width;
		return { duration: ms, css: (t) => `width:${t * w}px;opacity:${t};overflow:hidden` };
	}

	// AVANT la mise à jour du DOM : sens ; lancer (changements serrés) ou arrêter les rouleaux existants
	$effect.pre(() => {
		const s = text;
		const v = value;
		untrack(() => {
			const same = String(s) === st.text;
			st.text = String(s);
			if (!live || same) {
				// même texte (la valeur a pu bouger sous l'arrondi) : rien à rouler
				st.value = v;
				return;
			}
			const now = performance.now();
			const rapid = now - st.at < 320; // changements serrés = on tire la glissière
			st.at = now;
			if (v != null && st.value != null && v !== st.value) st.dir = v < st.value ? -1 : 1;
			st.value = v;
			clearTimeout(st.timer);
			if (!motionMs(1)) {
				st.spinning = false;
				for (const [key, d] of digitsOf(s)) {
					const r = reels.get(key);
					if (!r) continue;
					Object.assign(r, { p: d, to: d, vel: 0, spin: false });
					draw(r);
				}
				return;
			}
			if (rapid) {
				// on lance les chiffres qui changent (ceux déjà lancés continuent) ; les autres restent
				let any = false;
				digitsOf(s).forEach(([key, d], i) => {
					const r = reels.get(key);
					if (r && (r.spin || goal(r) !== d)) {
						spin(r, i);
						any = true;
					}
				});
				st.spinning = any;
				st.timer = setTimeout(land, SETTLE);
				wake();
			} else land();
		});
	});

	onMount(() => {
		live = true;
		// les transitions d'apparition ne jouent pas au passage texte → rouleaux
		requestAnimationFrame(() => (st.armed = true));
		return () => {
			cancelAnimationFrame(st.raf);
			clearTimeout(st.timer);
			clearTimeout(st.guard);
		};
	});
</script>

{#if !live}<span class="slot">{text}</span>{:else}<span class="slot"
		><span class="sr">{text}</span><span class="reels" aria-hidden="true"
			>{#each cells as c (c.key)}{#if c.d}<span class="reel" transition:grow
						><span class="ghost">{c.c}</span><span class="strip" use:reel={c}
							>{#each DIGITS as d, j (j)}<span>{d}</span>{/each}</span
						></span
					>{:else}<span class="ch" transition:grow>{c.c}</span>{/if}{/each}</span
		></span
	>{/if}

<style>
	.slot {
		/* ancre le `.sr` absolu : sans elle, il se plaçait par rapport à la PAGE et l'allongeait (bloc blanc
		   sous l'éditeur au défilement, 2026-12-08) */
		position: relative;
		display: inline-block;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.reels {
		display: inline-block;
		white-space: pre;
		user-select: none; /* les bandes de chiffres ne se copient pas (le texte caché, si) */
	}
	.reel,
	.ch {
		position: relative;
		display: inline-block;
		vertical-align: baseline;
	}
	/* la fenêtre du rouleau : la hauteur d'une ligne, un peu de marge sur les côtés */
	.reel {
		clip-path: inset(0 -0.15em);
	}
	/* le chiffre invisible donne la largeur et la ligne de base */
	.ghost {
		visibility: hidden;
	}
	.strip {
		position: absolute;
		left: 0;
		top: 0;
		display: flex;
		flex-direction: column;
	}
	/* une case = une ligne, à sa hauteur NATURELLE (la même que le chiffre invisible). ⚠️ Jamais l'unité `lh` ici :
	   avec `line-height: normal`, Safari la calcule mal (zoomé à 115 %, une case faisait 31 px au lieu de 27),
	   et chaque rouleau s'arrêtait entre deux chiffres, d'autant plus que le chiffre est grand (2026-12-12) */
	.strip > span {
		display: block;
		text-align: center;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
