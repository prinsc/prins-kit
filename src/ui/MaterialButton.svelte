<script>
	// Matière d'une famille de pièces : un bouton (pastille, nom, petite mesure) qui ouvre l'écran Matières
	// (`MaterialPicker`). `value` vide = comme la matière de référence : pastille de `sameValue`, `name` estompé s'il
	// est donné (sinon `same`), et `same` dans l'infobulle ;
	// `meta` : texte court à droite (épaisseur, classe au feu…). Origine : SlatShape (`MaterialSelect`), kit 0.11.0.
	import { ChevronRight } from 'lucide-svelte';
	import { materialById } from '../cnc/materials.js';
	import { swatch } from './swatches.js';
	import { tooltip } from '../tooltip.js';

	let { value = '', label = '', name = '', same = '', sameValue = '', meta = '', tip = '', onopen = () => {} } = $props();
	const m = $derived(value || sameValue ? materialById(value || sameValue) : null);
	const shown = $derived(name || same);
	const hint = $derived(value || !name || !same ? tip : tip ? `${same}. ${tip}` : same);
</script>

<div class="ms" class:same={!value}>
	<span class="lbl">{label}</span>
	<button type="button" class="pick" aria-label={`${label} : ${value || !name ? shown : `${name} (${same})`}`} use:tooltip={hint} onclick={onopen}>
		<span class="sw" style:background={m ? swatch(m.finish) : 'none'}></span>
		<span class="nm">{shown}</span>
		{#if meta}<span class="fire mono">{meta}</span>{/if}
		<ChevronRight size={13} />
	</button>
</div>

<style>
	.ms {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
		align-items: center;
		gap: 10px;
		min-height: 30px;
	}
	.lbl {
		color: var(--kit-ink-2);
		font-size: 12.5px;
		line-height: 1.25;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 6px;
		width: 100%;
		min-width: 0;
		height: 28px;
		padding: 0 6px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink);
		border-radius: var(--kit-radius);
		font: 500 12px/1 var(--kit-sans);
		cursor: pointer;
		text-align: left;
	}
	.pick:hover {
		border-color: var(--kit-faint);
	}
	.pick:focus-visible {
		outline: none;
		border-color: var(--kit-accent);
		box-shadow: 0 0 0 2px var(--kit-accent-soft);
	}
	.sw {
		flex: none;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		border: 1px solid var(--kit-border-2);
	}
	.same .nm {
		color: var(--kit-muted);
	}
	.nm {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.fire {
		font-family: var(--kit-mono);
		font-size: 10.5px;
		color: var(--kit-muted);
	}
	.pick :global(svg) {
		flex: none;
		color: var(--kit-muted);
	}
</style>
