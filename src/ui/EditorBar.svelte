<script>
	// Barre du haut d'un ÉDITEUR, commune aux outils (SlatShape et Blondel, 2026-12-17 : « que la barre du haut des menus
	// soit commune ») : logo (`brand` : un lien `.brand`), contexte (`crumb` : « / nom du projet »…), actions de la page
	// (`actions`), menus de l'outil (`menus` : langue, outils kltk, thème, compte), action principale (`end` : Exporter).
	// Boutons communs, à poser dans les snippets : `.ic` (icône seule), `.ghost` (icône + texte ; le texte s'efface quand
	// la place manque), `.export` (action principale), `.sep` (séparateur du contexte). `crumbEl` : l'élément du contexte
	// (le logo animé de SlatShape le décale).
	let { brand, crumb, actions, menus, end, crumbEl = $bindable(), ...rest } = $props();
</script>

<header class="kit-bar" class:ctx={!!crumb} {...rest}>
	{#if brand}{@render brand()}{/if}
	{#if crumb}<div class="crumb" bind:this={crumbEl}>{@render crumb()}</div>{/if}
	<div class="grow"></div>
	{#if actions}{@render actions()}{/if}
	{#if menus}{@render menus()}{/if}
	{#if end}{@render end()}{/if}
</header>

<style>
	.kit-bar {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 44px;
		padding: 0 10px 0 12px;
		border-bottom: 1px solid var(--kit-border);
		background: var(--kit-surface);
		min-width: 0;
	}
	.kit-bar :global(.brand) {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		flex: none;
		color: var(--kit-ink);
		text-decoration: none;
	}
	.crumb {
		display: flex;
		align-items: center;
		gap: 7px;
		min-width: 0;
		font-size: 13px;
		white-space: nowrap;
	}
	.crumb :global(.sep) {
		color: var(--kit-border-2);
	}
	.grow {
		flex: 1;
	}
	.kit-bar :global(:is(.ic, .ghost, .export)) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		flex: none;
		height: 28px;
		border-radius: var(--kit-radius);
		font: 500 12.5px/1 var(--kit-sans);
		text-decoration: none;
		cursor: pointer;
	}
	.kit-bar :global(:is(.ic, .ghost)) {
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
	}
	.kit-bar :global(.ic) {
		width: 28px;
		padding: 0;
	}
	.kit-bar :global(.ghost) {
		padding: 0 10px;
	}
	.kit-bar :global(:is(.ic, .ghost):hover:not(:disabled)) {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.kit-bar :global(:is(.ic, .ghost, .export):disabled) {
		opacity: 0.45;
		cursor: default;
	}
	.kit-bar :global(.export) {
		padding: 0 12px;
		border: 1px solid var(--kit-primary-line);
		background: var(--kit-primary);
		color: var(--kit-primary-ink);
	}
	.kit-bar :global(.export:hover:not(:disabled)) {
		background: var(--kit-primary-hover);
	}
	.kit-bar :global(.kit-sw-btn) {
		width: 28px;
		height: 28px;
	}
	.kit-bar :global(:is(a, button):focus-visible) {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
	@media (max-width: 1180px) {
		.kit-bar :global(.ghost > span) {
			display: none;
		}
		.kit-bar :global(.ghost) {
			width: 28px;
			padding: 0;
		}
	}
	@media (max-width: 920px) {
		.kit-bar {
			position: sticky;
			top: 0;
			z-index: 20;
			height: 48px;
		}
	}
	@media (max-width: 480px) {
		.kit-bar {
			gap: 6px;
			padding: 0 8px;
		}
		.kit-bar :global(.kit-sw) {
			display: none;
		}
	}
</style>
