<script>
	// Logo de Blondel (2026-12-11). Le symbole : le B de la piste 4 choisie par Eléazar (deux blocs pleins au profil
	// de deux marches, coins extérieurs arrondis). Le nom : Unbounded 600 vectorisé, la typographie du logo de
	// SlatShape (même jour : « même pour le logo ») ; capitales = la moitié du B, centrées sur lui. Tracés GÉNÉRÉS
	// dans `blondel-brand.js` (blondel/docs/logo/kit/build.py) ; règles d'usage sur https://blondel.kltk.be/brand.
	// `size` = hauteur du B (px). `name` = le logo entier : le nom suit `currentColor`, le B reste vert (vert Blondel en
	// thème sombre, vert atelier en thème clair ; `--blondel-green` pour forcer). `mono` = le B aussi en `currentColor`.
	// Le nom est un dessin vectorisé : ne jamais retaper « Blondel » à côté du logo entier.
	// Accessibilité : le logo entier se lit « Blondel » (`label`) ; le symbole seul est décoratif, sauf `label` donné.
	import { BLONDEL_SYMBOL as B, BLONDEL_WORDMARK as N, BLONDEL_WORD as W } from './blondel-brand.js';

	let { size = 24, name = false, mono = false, label } = $props();
	const k = $derived(size / B.h);
	const alt = $derived(name ? (label ?? 'Blondel') : label);
</script>

<svg
	class="blondel-logo"
	class:mono
	viewBox={name ? `0 0 ${W.w} ${W.h}` : `${B.x} ${B.y} ${B.w} ${B.h}`}
	width={(name ? W.w : B.w) * k}
	height={B.h * k}
	role={alt ? 'img' : undefined}
	aria-label={alt || undefined}
	aria-hidden={alt ? undefined : 'true'}
>
	<path class="b" d={B.d} />
	{#if name}<path class="wm" d={N.d} />{/if}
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
