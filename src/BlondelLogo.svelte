<script>
	// Logo de Blondel (2026-12-11, piste 4 choisie par Eléazar) : « Blondel » dessiné de zéro, chaque lettre a un nez
	// de marche ; le B (profil de deux marches) sert de symbole. Tracés GÉNÉRÉS dans `blondel-brand.js`
	// (blondel/docs/logo/kit/build.py) ; règles d'usage sur https://blondel.kltk.be/brand.
	// `size` = hauteur du B (px). `name` = le logo entier : le nom suit `currentColor`, le B reste vert (vert Blondel en
	// thème sombre, vert atelier en thème clair ; `--blondel-green` pour forcer). `mono` = le B aussi en `currentColor`.
	// Le nom est un dessin, pas une police : ne jamais retaper « Blondel » à côté du logo entier.
	// Accessibilité : le logo entier se lit « Blondel » (`label`) ; le symbole seul est décoratif, sauf `label` donné.
	import { BLONDEL_SYMBOL as B, BLONDEL_WORD as W } from './blondel-brand.js';

	let { size = 24, name = false, mono = false, label } = $props();
	const k = $derived(size / B.h);
	const alt = $derived(name ? (label ?? 'Blondel') : label);
	const rest = W.letters
		.slice(1)
		.map((l) => l.d)
		.join('');
</script>

<svg
	class="blondel-logo"
	class:mono
	viewBox={name ? `0 0 ${W.w} ${W.h}` : `${B.x} ${B.y} ${B.w} ${B.h}`}
	width={(name ? W.w : B.w) * k}
	height={(name ? W.h : B.h) * k}
	role={alt ? 'img' : undefined}
	aria-label={alt || undefined}
	aria-hidden={alt ? undefined : 'true'}
>
	<path class="b" d={B.d} />
	{#if name}<path d={rest} />{/if}
</svg>

<style>
	.blondel-logo {
		display: block;
		flex: none;
		fill: currentColor;
	}
	.b {
		fill: var(--blondel-green, #3ecf8e);
	}
	:global(.kit-root[data-theme='light']) .b {
		fill: var(--blondel-green, #16a06a);
	}
	.mono .b {
		fill: currentColor;
	}
</style>
