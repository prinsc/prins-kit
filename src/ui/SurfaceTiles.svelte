<script>
	/**
	 * Choix d'une surface de la scène 3D (sol, mur) : des VIGNETTES de la vraie texture, toutes à la même échelle, le nom
	 * au survol (celui de SlatShape, 2026-12-14 ; dans le kit le 2026-12-17 pour Blondel). Une surface à teinter montre sa
	 * couleur. Vignettes : `<base>/<file><id>.webp` (chaque outil héberge les siennes).
	 *
	 * `items` : catalogue (`FLOORS`, `WALL_MATERIALS`), `nameOf(id)` : libellé traduit.
	 */
	import { tooltip } from '../tooltip.js';

	let { items, value, color = '#8d8a85', label = '', nameOf = (id) => id, base = '/assets/scene/floor', file = '', onpick = () => {} } = $props();

	const src = (it) => (it.tex ? `url(${base}/${file}${it.id}.webp)` : null);
	const gloss = 'linear-gradient(128deg, rgb(255 255 255 / 0) 34%, rgb(255 255 255 / 0.72) 49%, rgb(255 255 255 / 0.1) 60%, rgb(255 255 255 / 0))';
</script>

<div class="tiles" role="radiogroup" aria-label={label}>
	{#each items as it (it.id)}
		<button
			type="button"
			role="radio"
			class:on={value === it.id}
			aria-checked={value === it.id}
			aria-label={nameOf(it.id)}
			use:tooltip={nameOf(it.id)}
			onclick={() => onpick(it.id)}
			style:background-color={it.tint ? color : null}
			style:background-image={src(it) ?? (it.rough ? gloss : null)}
			style:background-blend-mode={it.tint && it.tex ? 'multiply' : null}
		></button>
	{/each}
</div>

<style>
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(37px, 1fr));
		gap: 6px;
	}
	button {
		aspect-ratio: 1;
		padding: 0;
		border: 1px solid var(--kit-border-2);
		border-radius: 6px;
		background-size: cover;
		cursor: pointer;
		transition: scale 0.15s var(--kit-ease, ease-out);
	}
	button:hover {
		scale: 1.06;
	}
	button.on {
		border-color: var(--kit-surface);
		box-shadow: 0 0 0 2px var(--kit-accent);
	}
</style>
