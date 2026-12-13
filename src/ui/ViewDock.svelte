<script>
	// Barre des vues d'un éditeur : en bas, au centre. De part et d'autre, HORS de son cadre, un petit bouton affiche ou
	// cache le panneau de gauche et celui de droite. À droite des onglets : l'œil (« la montrer ») et la pièce choisie
	// (clic = ne plus choisir). Trop étroit : les icônes seules. Origine : SlatShape (2026-11-16, boutons des panneaux
	// 2026-11-19) ; kit 0.13.0.
	import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Eye, X } from 'lucide-svelte';
	import { tooltip } from '../tooltip.js';

	/**
	 * `views` : [{ id, label, icon, tip? }] ; `view` : l'id affiché ; `label` : nom de la barre (lecteurs d'écran).
	 * `left`, `right` : panneau affiché ou non (non liés = pas de bouton de ce côté) ; `panels={false}` : aucun des deux
	 * (panneaux empilés sur petit écran). `texts` : { leftClose, leftOpen, rightClose, rightOpen }.
	 * `picked` : { label, tip, clear(), show?(), showTip? } ou null.
	 * `bottom` : px au-dessus du bas de la vue ; `reserve` : px gardés libres à droite (un cadran dans le coin) : la
	 * barre reste centrée tant qu'elle peut, puis glisse vers la gauche. `mark(v)` : marque après un onglet (Pro).
	 * Le reste (`data-tour`…) va sur la barre.
	 */
	let { views = [], view = $bindable(), label = '', left = $bindable(null), right = $bindable(null), panels = true, texts = {}, picked = null, bottom = 10, reserve = 0, mark = null, ...rest } = $props();

	const leftTip = $derived(left ? texts.leftClose : texts.leftOpen);
	const rightTip = $derived(right ? texts.rightClose : texts.rightOpen);
</script>

<div class="kit-dock" class:many={views.length > 4} style:bottom={`${bottom}px`} style:--reserve={`${reserve}px`}>
	<div class="vdock" {...rest}>
		{#if panels && left != null}
			<button type="button" class="side" data-panel="left" aria-expanded={left} aria-label={leftTip} use:tooltip={leftTip} onclick={() => (left = !left)}>
				{#if left}<PanelLeftClose size={13} />{:else}<PanelLeftOpen size={13} />{/if}
			</button>
		{/if}
		<div class="vtabs" role="tablist" tabindex="-1" aria-label={label}>
			{#each views as v (v.id)}
				<button type="button" role="tab" aria-selected={view === v.id} class:on={view === v.id} aria-label={v.label} use:tooltip={v.tip ?? ''} onclick={() => (view = v.id)}>
					<v.icon size={13} /><span class="txt">{v.label}</span>{@render mark?.(v)}
				</button>
			{/each}
			{#if picked}
				<span class="picked">
					{#if picked.show}
						<button type="button" class="eye" aria-label={picked.showTip} use:tooltip={picked.showTip} onclick={() => picked.show()}><Eye size={13} /></button>
					{/if}
					<button type="button" class="chip" aria-label={picked.tip} use:tooltip={picked.tip} onclick={() => picked.clear()}><b>{picked.label}</b><X size={12} /></button>
				</span>
			{/if}
		</div>
		{#if panels && right != null}
			<button type="button" class="side" data-panel="right" aria-expanded={right} aria-label={rightTip} use:tooltip={rightTip} onclick={() => (right = !right)}>
				{#if right}<PanelRightClose size={13} />{:else}<PanelRightOpen size={13} />{/if}
			</button>
		{/if}
	</div>
</div>

<style>
	.kit-dock {
		position: absolute;
		left: 0;
		right: 0;
		z-index: 7;
		display: grid;
		/* centrée ; la colonne de droite ne descend pas sous la place réservée */
		grid-template-columns: minmax(10px, 1fr) auto minmax(max(10px, var(--reserve)), 1fr);
		container-type: inline-size;
		pointer-events: none;
	}
	.vdock {
		grid-column: 2;
		display: flex;
		align-items: center;
		gap: 8px;
		pointer-events: auto;
	}
	.side {
		display: grid;
		place-items: center;
		flex: none;
		width: 26px;
		height: 26px;
		padding: 0;
		border: 1px solid var(--kit-border-2);
		background: color-mix(in srgb, var(--kit-surface) 92%, transparent);
		color: var(--kit-muted);
		border-radius: var(--kit-radius);
		box-shadow: var(--kit-shadow);
		backdrop-filter: blur(8px);
		cursor: pointer;
	}
	.side:hover {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.vtabs {
		display: flex;
		gap: 2px;
		padding: 3px;
		border: 1px solid var(--kit-border-2);
		background: color-mix(in srgb, var(--kit-surface) 92%, transparent);
		border-radius: calc(var(--kit-radius) + 2px);
		box-shadow: var(--kit-shadow);
		backdrop-filter: blur(8px);
		outline: none;
	}
	.vtabs button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 30px;
		padding: 0 12px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--kit-muted);
		font: 500 12.5px/1 var(--kit-sans);
		border-radius: var(--kit-radius);
		cursor: pointer;
		white-space: nowrap;
	}
	.vtabs button:hover {
		color: var(--kit-ink);
	}
	.vtabs button.on {
		background: var(--kit-surface-3);
		border-color: var(--kit-border-2);
		color: var(--kit-ink);
	}
	.side:focus-visible,
	.vtabs button:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
	/* la pièce choisie + son œil : collés, discrets */
	.picked {
		display: inline-flex;
		align-items: center;
		gap: 1px;
		margin-left: 4px;
	}
	.vtabs .chip {
		padding: 0 8px;
		border-color: var(--kit-accent-line);
		background: var(--kit-accent-soft);
		color: var(--kit-ink);
	}
	.chip b {
		font: 500 11.5px var(--kit-mono);
	}
	.vtabs .eye {
		width: 28px;
		padding: 0;
		justify-content: center;
	}
	.vtabs .eye:hover {
		background: var(--kit-accent-soft);
		border-color: var(--kit-accent-line);
	}
	@container (max-width: 620px) {
		.txt {
			display: none;
		}
		.vtabs button {
			padding: 0 10px;
		}
	}
	@container (max-width: 780px) {
		.many .txt {
			display: none;
		}
		.many .vtabs button {
			padding: 0 10px;
		}
	}
	@container (max-width: 420px) {
		.vdock {
			gap: 4px;
		}
		.vtabs button,
		.many .vtabs button {
			padding: 0 7px;
		}
	}
</style>
