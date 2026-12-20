<script>
	// Menu déroulant commun (compte, langue, historique… ; SlatShape puis le kit) : un déclencheur et un
	// panneau qui « pop » depuis lui. Clic ailleurs ou Échap = fermer.
	// `trigger({ open, toggle, close })` : le bouton (à l'outil : icône, infobulle, aria-expanded={open}) ;
	// `children({ close })` : le contenu. Classes prêtes pour le contenu : `kit-item` (ligne cliquable, <a> ou
	// <button>, `.on` = choisie), `kit-mhead` (en-tête : adresse, plan…), `kit-msep` (séparateur).
	// `align` : 'right' (défaut, sous le bord droit), 'left', 'center'. `up` : s'ouvre vers le haut.
	// 'right' / 'left' basculent de côté si le menu sortirait de l'écran (0.15.0).
	import { pop, motion } from './motion.js';
	import { sideOf } from './fit.js';

	let { open = $bindable(false), align = 'right', up = false, width = 250, label = '', class: cls = '', trigger, children } = $props();
	let root = $state(null);
	const toggle = () => (open = !open);
	const close = () => (open = false);
	let side = $state(align);
	$effect.pre(() => {
		if (open) side = align === 'center' ? 'center' : sideOf(root, typeof width === 'number' ? width : 250, align);
	});
	const origin = $derived(`${up ? 'bottom' : 'top'} ${side}`);
</script>

<svelte:window onpointerdown={(e) => open && root && !root.contains(e.target) && close()} onkeydown={(e) => open && e.key === 'Escape' && close()} />

<div class="kit-menu-root" bind:this={root}>
	{@render trigger?.({ open, toggle, close })}
	{#if open}
		<div
			class="kit-menu {side} {cls}"
			class:up
			class:still={!motion.enabled}
			role="menu"
			aria-label={label || undefined}
			style:width={typeof width === 'number' ? `${width}px` : width}
			transition:pop={{ origin, base: side === 'center' ? 'translateX(-50%)' : '', y: up ? 6 : -6 }}
		>
			{@render children?.({ close })}
		</div>
	{/if}
</div>

<style>
	.kit-menu-root {
		position: relative;
		display: inline-flex;
	}
	.kit-menu {
		position: absolute;
		top: calc(100% + 6px);
		z-index: 60;
		max-height: min(70dvh, 520px);
		overflow-y: auto;
		padding: 4px;
		background: var(--kit-surface);
		border: 1px solid var(--kit-border-2);
		border-radius: var(--kit-radius);
		box-shadow: var(--kit-shadow);
		color: var(--kit-ink);
	}
	.kit-menu.right {
		right: 0;
	}
	.kit-menu.left {
		left: 0;
	}
	.kit-menu.center {
		left: 50%;
		transform: translateX(-50%);
	}
	.kit-menu.up {
		top: auto;
		bottom: calc(100% + 6px);
	}
	.kit-menu :global(.kit-mhead) {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 8px;
		border-bottom: 1px solid var(--kit-border);
		margin-bottom: 4px;
		font-size: 12.5px;
		color: var(--kit-ink);
		overflow-wrap: anywhere;
	}
	.kit-menu :global(.kit-msep) {
		height: 1px;
		margin: 4px 0;
		background: var(--kit-border);
		border: 0;
	}
	.kit-menu :global(.kit-item) {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		min-height: 30px;
		padding: 0 8px;
		border: 0;
		background: transparent;
		color: var(--kit-ink-2);
		font: 500 12.5px/1 var(--kit-sans);
		text-align: left;
		text-decoration: none;
		border-radius: 4px;
		cursor: pointer;
	}
	.kit-menu :global(.kit-item:hover),
	.kit-menu :global(.kit-item:focus-visible) {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
		outline: none;
	}
	.kit-menu :global(.kit-item.on) {
		color: var(--kit-ink);
	}
	.kit-menu :global(.kit-item.on::after) {
		content: '';
		margin-left: auto;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--kit-accent);
	}
	.kit-menu :global(form) {
		margin: 0;
	}
	/* les lignes entrent l'une après l'autre, dans le mouvement du panneau */
	@keyframes kit-item-in {
		from {
			opacity: 0;
			translate: 0 -5px;
		}
	}
	.kit-menu > :global(*) {
		animation: kit-item-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
	}
	.kit-menu > :global(*:nth-child(2)) {
		animation-delay: 16ms;
	}
	.kit-menu > :global(*:nth-child(3)) {
		animation-delay: 32ms;
	}
	.kit-menu > :global(*:nth-child(4)) {
		animation-delay: 48ms;
	}
	.kit-menu > :global(*:nth-child(5)) {
		animation-delay: 64ms;
	}
	.kit-menu > :global(*:nth-child(6)) {
		animation-delay: 80ms;
	}
	.kit-menu > :global(*:nth-child(7)) {
		animation-delay: 96ms;
	}
	.kit-menu > :global(*:nth-child(8)) {
		animation-delay: 112ms;
	}
	.kit-menu > :global(*:nth-child(n + 9)) {
		animation-delay: 128ms;
	}
	.kit-menu.still > :global(*) {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.kit-menu > :global(*) {
			animation: none;
		}
	}
</style>
