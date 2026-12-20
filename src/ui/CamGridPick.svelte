<script>
	// Bouton du quadrillage de la caméra du studio et son menu (Aucun, Règle des tiers, Nombre d'or, Grille 4 × 4, Zones
	// sûres). Textes de l'outil : `t('vs.grid')`, `vs.grid.tip`, `vs.grid.<id>`, `vs.grid.safe.h`.
	import { Grid3x3 } from 'lucide-svelte';
	import { tooltip } from '../tooltip.js';
	import { pop } from './motion.js';
	import { CAM_GRIDS } from './camGrid.js';

	let { value = $bindable('none'), t } = $props();
	let open = $state(false);
	let root = $state(null);
	const pick = (g) => {
		value = g;
		open = false;
	};
</script>

<svelte:window onpointerdown={(e) => open && root && !root.contains(e.target) && (open = false)} onkeydown={(e) => open && e.key === 'Escape' && (open = false)} />

<div class="gridpick" bind:this={root}>
	<button type="button" class="gbtn" class:on={open || value !== 'none'} aria-expanded={open} aria-label={t('vs.grid')} use:tooltip={t('vs.grid.tip')} onclick={() => (open = !open)}><Grid3x3 size={14} /></button>
	{#if open}
		<div class="gmenu" data-ondo="top hang cling float" role="radiogroup" aria-label={t('vs.grid')} transition:pop={{ origin: 'top right' }}>
			{#each CAM_GRIDS as g (g)}
				<button type="button" role="radio" aria-checked={value === g} class:on={value === g} use:tooltip={g === 'safe' ? t('vs.grid.safe.h') : ''} onclick={() => pick(g)}>{t(`vs.grid.${g}`)}</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.gridpick {
		position: absolute;
		top: 10px;
		right: 10px;
		z-index: 2;
	}
	.gbtn {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		padding: 0;
		border: 1px solid var(--kit-border-2);
		background: color-mix(in srgb, var(--kit-surface) 92%, transparent);
		color: var(--kit-ink-2);
		border-radius: var(--kit-radius);
		cursor: pointer;
		backdrop-filter: blur(6px);
	}
	.gbtn:hover,
	.gbtn.on {
		color: var(--kit-ink);
		border-color: var(--kit-accent-line);
	}
	.gmenu {
		position: absolute;
		top: calc(100% + 6px);
		right: 0;
		display: flex;
		flex-direction: column;
		min-width: 170px;
		padding: 4px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		border-radius: var(--kit-radius);
		box-shadow: var(--kit-shadow);
	}
	.gmenu button {
		height: 28px;
		padding: 0 10px;
		border: 0;
		background: none;
		color: var(--kit-ink-2);
		text-align: left;
		border-radius: 4px;
		font: 500 12px/1 var(--kit-sans);
		cursor: pointer;
	}
	.gmenu button:hover,
	.gmenu button.on {
		color: var(--kit-ink);
		background: var(--kit-surface-2);
	}
	.gmenu button.on {
		box-shadow: inset 2px 0 0 var(--hot, var(--kit-accent));
	}
</style>
