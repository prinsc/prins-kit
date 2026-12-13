<script>
	// Rangée de petits boutons au-dessus d'une vue (« Garder les chutes », « Retirer la sélection »…) : le même dessin
	// dans tous les outils. Le contenu est libre (`<button>`, texte `.hint`, message `.ok`) ; un bouton allumé porte la
	// classe `on` (et `aria-pressed`). Origine : SlatShape (vue « Plaques »), kit 0.12.0.
	let { label = undefined, children } = $props();
</script>

<div class="kit-row" role="group" aria-label={label}>{@render children?.()}</div>

<style>
	.kit-row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px 6px;
		margin-bottom: 12px;
		font: 12px var(--kit-sans);
		color: var(--kit-muted);
	}
	.kit-row :global(button) {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 26px;
		padding: 0 9px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		border-radius: var(--kit-radius);
		font: 500 11.5px var(--kit-sans);
		cursor: pointer;
	}
	.kit-row :global(button:hover:not(:disabled)) {
		color: var(--kit-ink);
		border-color: var(--kit-accent-line);
	}
	.kit-row :global(button.on) {
		border-color: var(--kit-accent);
		background: var(--kit-accent-soft);
		color: var(--kit-ink);
	}
	.kit-row :global(button:disabled) {
		opacity: 0.45;
		cursor: default;
	}
	.kit-row :global(button:focus-visible) {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
	.kit-row :global(button em) {
		font: 500 11px var(--kit-mono);
		color: var(--kit-muted);
	}
	.kit-row :global(.hint) {
		margin-left: 6px;
		color: var(--kit-faint);
	}
	.kit-row :global(.ok) {
		margin-left: 6px;
		color: var(--kit-ok, var(--kit-accent));
	}
</style>
