<script>
	// Flou progressif en bas de l'écran (SlatShape, 2026-12-15, puis le kit 0.15.0 pour Blondel : « en bas de l'écran
	// sur mobile, une mini zone qui active un flou gaussien adouci ; quand on scrolle, on voit en bas comme un truc
	// flou »). Posé par la barre du SITE de chaque outil (`SiteNav`) : sur toutes les pages du site, jamais dans un
	// éditeur. `hidden` : le cacher (menu plein écran ouvert). Ce qui reste collé en bas de l'écran garde sa place avec
	// `padding-bottom: var(--bblur, 0px)`.
	//
	// Refait le même soir : « on voit deux trucs, un bloc flou et au-dessus un bloc qui gradient flou. Je ne veux QUE le
	// gradient flou, progressif et doux ; on peut même essayer en desktop ». Avant : la dernière couche floutait à plein
	// tout le bas (un PLATEAU = le bloc) et un voile de la couleur du fond s'y ajoutait. Désormais :
	//   - HUIT couches, chacune s'allume par un fondu (courbe adoucie, pas une marche) à partir de sa hauteur et reste
	//     allumée jusqu'en bas ; les flous s'additionnent, donc le flou MONTE sans cesse jusqu'au bord de l'écran, sans
	//     palier ni bord ;
	//   - plus de voile coloré ;
	//   - apparition / disparition par l'alpha des masques (`--o`, propriété enregistrée) : jamais d'`opacity` sur le
	//     parent, qui en ferait la racine des `backdrop-filter` (les couches ne flouteraient plus rien pendant le fondu).
	// Il s'efface tout en haut de la page (rien n'est encore passé dessous) et tout en bas (le pied de page doit se lire).
	// Le menu plein écran ouvert : caché. Ordinateur compris.
	import { onMount } from 'svelte';

	let { hidden = false } = $props();
	let on = $state(false);
	onMount(() => {
		let raf = 0;
		const read = () => {
			raf = 0;
			const y = window.scrollY;
			const end = document.documentElement.scrollHeight - window.innerHeight - y;
			on = y > 24 && end > 40;
		};
		const ask = () => (raf ||= requestAnimationFrame(read));
		read();
		window.addEventListener('scroll', ask, { passive: true });
		window.addEventListener('resize', ask, { passive: true });
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener('scroll', ask);
			window.removeEventListener('resize', ask);
		};
	});
	// flou de chaque couche (px) : les couches se cumulent ; au bord, ≈ √(Σ b²) ≈ 7,5 px, doux
	const N = 8;
	const LAYERS = Array.from({ length: N }, (_, i) => ({ b: +(0.35 * 1.55 ** i).toFixed(2), a: (i / N) * 100, e: ((i + 1.6) / N) * 100 }));
</script>

<div class="pb" class:on={on && !hidden} aria-hidden="true">
	{#each LAYERS as l, i (i)}
		<div style:--b="{l.b}px" style:--a="{l.a}%" style:--e="{Math.min(100, l.e)}%"></div>
	{/each}
</div>

<style>
	/* alpha des masques : transitionnable seulement si la propriété est déclarée */
	@property --o {
		syntax: '<number>';
		inherits: true;
		initial-value: 0;
	}
	/* hauteur du flou, lue AUSSI par ce qui reste collé en bas de l'écran (la légende du haut de l'accueil de SlatShape,
	   2026-12-16 : « du texte en bas, tout de suite camouflé à cause de ce flou ») : `padding-bottom: var(--bblur, 0px)` */
	:global(:root) {
		--bblur: calc(76px + env(safe-area-inset-bottom, 0px));
	}
	@media (min-width: 761px) {
		:global(:root) {
			--bblur: 64px;
		}
	}
	@media (prefers-reduced-transparency: reduce) {
		:global(:root) {
			--bblur: 0px;
		}
	}
	.pb {
		--h: var(--bblur);
		--o: 0;
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 25;
		height: var(--h);
		pointer-events: none;
		transition: --o 0.45s ease;
	}
	.pb.on {
		--o: 1;
	}
	/* couche : transparente au-dessus de --a, s'allume en douceur jusqu'à --e (trois paliers d'une courbe en S), puis
	   pleine jusqu'en bas */
	.pb > div {
		position: absolute;
		inset: 0;
		-webkit-backdrop-filter: blur(var(--b));
		backdrop-filter: blur(var(--b));
		--m: linear-gradient(
			to bottom,
			transparent var(--a),
			rgb(0 0 0 / calc(var(--o) * 0.12)) calc(var(--a) + (var(--e) - var(--a)) * 0.3),
			rgb(0 0 0 / calc(var(--o) * 0.5)) calc(var(--a) + (var(--e) - var(--a)) * 0.55),
			rgb(0 0 0 / calc(var(--o) * 0.88)) calc(var(--a) + (var(--e) - var(--a)) * 0.8),
			rgb(0 0 0 / var(--o)) var(--e)
		);
		-webkit-mask-image: var(--m);
		mask-image: var(--m);
	}
	@media (prefers-reduced-transparency: reduce) {
		.pb {
			display: none;
		}
	}
</style>
