<script>
	// Fenêtre commune des outils kltk (SlatShape : Partager, Exporter, Vendre, Paramètres… puis le kit) :
	// voile flouté (`veil`) + boîte qui « pop » au centre. Échap ou clic sur le voile = fermer.
	// `title` + `icon` (composant lucide) : en-tête par défaut avec la croix ; snippet `head({ close, titleId })`
	// pour un en-tête à soi. `foot({ close })` : pied collé en bas. `width` : px ou longueur CSS.
	// `flush` : corps sans marge ni défilement (l'outil fait sa mise en page, ex. Exporter).
	// `dismissable={false}` : ni Échap ni voile (une action est en cours).
	import { X } from 'lucide-svelte';
	import { pop, veil } from './motion.js';
	import { layer, escapes } from './layers.js';

	let {
		open = $bindable(false),
		title = '',
		icon: Icon = null,
		width = 620,
		height = null,
		closeLabel = 'Close',
		flush = false,
		dismissable = true,
		onclose = () => {},
		class: cls = '',
		head,
		foot,
		children
	} = $props();
	const pid = $props.id();
	const titleId = `kit-m-${pid}`;
	const size = (v) => (typeof v === 'number' ? `${v}px` : v);

	function close() {
		if (!dismissable) return;
		open = false;
		onclose();
	}
	// la boîte prend le focus à l'ouverture (clavier, lecteurs d'écran), le rend en partant
	function focus(node) {
		const prev = document.activeElement;
		node.focus({ preventScroll: true });
		return { destroy: () => prev?.focus?.({ preventScroll: true }) };
	}
	// Échap ne ferme que la fenêtre du dessus (`layers.js`, 2026-12-20 : la fenêtre Pro de Blondel par-dessus Exporter,
	// Échap fermait les deux)
	const lyr = layer();
	$effect(() => {
		if (!open) return;
		lyr.raise();
		return () => lyr.drop();
	});
</script>

<svelte:window onkeydown={(e) => open && escapes(e, lyr) && (e.preventDefault(), close())} />

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="kit-scrim" transition:veil onclick={close}>
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div
			class="kit-box {cls}"
			style:width="min({size(width)}, 100%)"
			style:height={height ? `min(${size(height)}, 100%)` : undefined}
			transition:pop={{ y: 10, start: 0.96, duration: 200 }}
			role="dialog"
			tabindex="-1"
			aria-modal="true"
			aria-labelledby={titleId}
			use:focus
			onclick={(e) => e.stopPropagation()}
		>
			{#if head}
				{@render head({ close, titleId })}
			{:else}
				<header class="kit-mh">
					<h2 id={titleId}>{#if Icon}<Icon size={16} />{/if}{title}</h2>
					{#if dismissable}<button type="button" class="kit-x" aria-label={closeLabel} onclick={close}><X size={14} /></button>{/if}
				</header>
			{/if}
			<div class="kit-mb" class:flush>{@render children?.({ close })}</div>
			{#if foot}<footer class="kit-mf">{@render foot({ close })}</footer>{/if}
		</div>
	</div>
{/if}

<style>
	.kit-scrim {
		position: fixed;
		inset: 0;
		z-index: 90;
		display: grid;
		place-items: center;
		padding: 16px;
		background: rgba(0, 0, 0, 0.55);
		backdrop-filter: blur(3px);
	}
	.kit-box {
		display: flex;
		flex-direction: column;
		max-height: calc(100dvh - 32px);
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		color: var(--kit-ink);
		border-radius: 10px;
		box-shadow: var(--kit-shadow);
		overflow: hidden;
		outline: none;
	}
	.kit-mh {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 14px 14px 10px 20px;
		border-bottom: 1px solid var(--kit-border);
	}
	.kit-mh h2 {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font: 600 16px/1.3 var(--kit-sans);
	}
	.kit-x {
		display: grid;
		place-items: center;
		flex: none;
		width: 28px;
		height: 28px;
		border: 0;
		border-radius: var(--kit-radius);
		background: none;
		color: var(--kit-muted);
		cursor: pointer;
	}
	.kit-x:hover {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	.kit-x:focus-visible {
		outline: 2px solid var(--kit-accent);
	}
	.kit-mb {
		display: flex;
		flex-direction: column;
		gap: 12px;
		flex: 1;
		min-height: 0;
		padding: 16px 20px 20px;
		overflow: auto;
	}
	.kit-mb.flush {
		padding: 0;
		gap: 0;
		overflow: hidden;
	}
	.kit-mf {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 8px;
		padding: 12px 20px;
		border-top: 1px solid var(--kit-border);
		background: var(--kit-surface-2);
	}
</style>
