<script>
	// Bord d'un panneau de côté : glisser = largeur, tiré sous 150 px il se replie, double-clic = taille d'origine,
	// flèches au clavier, et une pastille (au survol) pour replier / déplier. À poser DANS la vue du milieu
	// (`position: relative`), une fois par côté. La mise en page reste à l'outil :
	//   grid-template-columns: var(--left-w) minmax(0, 1fr) var(--right-w)   (0px quand `open` est faux)
	// Origine : Blondel (2026-10-17) et SlatShape (2026-11-19), chacun sa copie ; kit 0.13.0.
	import { ChevronLeft, ChevronRight } from 'lucide-svelte';
	import { tooltip } from '../tooltip.js';
	import { edgeDrag, edgeKey } from './panelEdge.js';

	/**
	 * `side` : 'left' ou 'right' ; `open`, `width` (px) : à retenir par l'outil ; `init` : largeur d'origine ;
	 * `max` : nombre, ou fonction si la place dépend de la fenêtre ; `resizing` : vrai pendant le glissé (curseur,
	 * pas de sélection de texte) ; `texts` : { resize, close, open }.
	 */
	let { side = 'left', open = $bindable(true), width = $bindable(300), init = 300, min = 240, max = 600, resizing = $bindable(false), texts = {} } = $props();

	const limit = () => (typeof max === 'function' ? max() : max);
	const right = $derived(side === 'right');

	function set(r) {
		if (!r) return;
		open = r.open;
		if (r.width != null) width = r.width;
	}
	function down(e) {
		if (e.button || e.target.closest('.fold')) return;
		const x0 = e.clientX;
		const w0 = open ? width : 0;
		const keep = width; // replié au glissé : on rouvrira à la largeur d'avant
		const el = e.currentTarget;
		el.setPointerCapture(e.pointerId);
		resizing = true;
		const move = (ev) => {
			const r = edgeDrag(w0 + (right ? x0 - ev.clientX : ev.clientX - x0), { min, max: limit() });
			set(r.open ? r : { open: false, width: keep });
		};
		const up = () => {
			resizing = false;
			el.removeEventListener('pointermove', move);
			el.removeEventListener('pointerup', up);
			el.removeEventListener('pointercancel', up);
		};
		el.addEventListener('pointermove', move);
		el.addEventListener('pointerup', up);
		el.addEventListener('pointercancel', up);
	}
	function key(e) {
		if (e.target !== e.currentTarget) return; // Entrée sur la pastille : son propre clic
		const r = edgeKey(e.key, e.shiftKey, { side, open, width, min, max: limit() });
		if (!r) return;
		e.preventDefault();
		set(r);
	}
	const tip = $derived(open ? texts.close : texts.open);
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	class="edge"
	class:right
	class:open
	class:drag={resizing}
	role="separator"
	aria-orientation="vertical"
	aria-label={texts.resize}
	aria-valuemin={0}
	aria-valuemax={limit()}
	aria-valuenow={open ? width : 0}
	tabindex="0"
	onpointerdown={down}
	ondblclick={(e) => !e.target.closest('.fold') && set({ open: true, width: init })}
	onkeydown={key}
>
	<button type="button" class="fold" aria-expanded={open} aria-label={tip} use:tooltip={tip} onclick={() => (open = !open)}>
		{#if open !== right}<ChevronLeft size={12} />{:else}<ChevronRight size={12} />{/if}
	</button>
</div>

<style>
	.edge {
		position: absolute;
		top: 0;
		bottom: 0;
		left: -4px;
		z-index: 6;
		width: 8px;
		cursor: col-resize;
		touch-action: none;
		outline: none;
	}
	.edge.right {
		left: auto;
		right: -4px;
	}
	/* replié contre le bord de la fenêtre : la poignée reste entière à l'écran */
	.edge.right:not(.open) {
		right: 0;
	}
	.edge::after {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: 3px;
		width: 2px;
		background: transparent;
		transition: background 0.12s ease;
	}
	.edge:hover::after,
	.edge:focus-visible::after,
	.edge.drag::after {
		background: var(--kit-accent);
	}
	.fold {
		position: absolute;
		z-index: 1; /* au-dessus du trait vert du survol */
		top: 50%;
		left: -6px;
		display: grid;
		place-items: center;
		width: 20px;
		height: 36px;
		margin-top: -18px;
		padding: 0;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		color: var(--kit-muted);
		border-radius: 6px;
		cursor: pointer;
		opacity: 0;
		transition: opacity 0.12s ease;
		box-shadow: var(--kit-shadow);
	}
	.right .fold {
		left: auto;
		right: -6px;
	}
	.edge:hover .fold,
	.edge:focus-visible .fold,
	.fold:focus-visible,
	.edge:not(.open) .fold {
		opacity: 1;
	}
	.edge:not(.open) .fold {
		left: 4px;
	}
	.edge.right:not(.open) .fold {
		left: auto;
		right: 4px;
	}
	.fold:hover {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.fold:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
</style>
