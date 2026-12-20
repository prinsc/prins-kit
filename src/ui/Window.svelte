<script>
	// Grande fenêtre à volets (la fenêtre « Exporter » de SlatShape, 2026-11-16 : « pas un bête menu, une vraie
	// section » ; dans le kit le 2026-12-09 : « les menus, ça doit être des fenêtres à part, exactement comme sur
	// SlatShape »). Voile flouté + boîte, en-tête (titre, ligne de résumé, croix), liste par familles à GAUCHE avec la
	// pastille qui GLISSE d'un choix à l'autre, détail à DROITE dont le contenu s'efface vers le haut puis remonte bloc
	// par bloc quand on change de choix (2026-12-08 : « que le contenu ne change pas brusquement »).
	//
	// `groups` : [{ id, label, note?, items: [{ id, icon?, label, disabled?, soon? }] }] - `soon` = grisé, pas cliquable ;
	// `note` = petit texte sous les choix du groupe. `selected` (bindable) : id du choix affiché.
	// Snippets : `summary()` (ligne sous le titre), `mark(item)` (pastille à droite d'un choix : Pro, gratuit…),
	// `listFoot()` (bas de la liste : légende), `children(selected)` (le détail).
	// Grammaire du détail (classes du kit, pour que tous les outils se ressemblent) : `kit-wtitle` (h3), `kit-wdesc`,
	// `kit-wtext` (petite note), `kit-wwarn` (note orange), `kit-wrow` + `kit-wlbl` (libellé au-dessus d'un contrôle),
	// `kit-wsub` (sous-titre en capitales), `kit-wgo` (rangée du bouton) + `kit-wbtn` (bouton principal).
	// Textes en props (`title`, `closeLabel`) ; le kit ne traduit rien. Sans animations (`motion`) : tout est direct.
	import { tick } from 'svelte';
	import { X } from 'lucide-svelte';
	import { pop, veil, motionMs } from './motion.js';
	import { portal } from './portal.js';
	import { layer, escapes } from './layers.js';

	let {
		open = $bindable(false),
		selected = $bindable(''),
		title = '',
		closeLabel = 'Close',
		groups = [],
		width = 980,
		height = 760,
		listWidth = 300,
		onchoose = () => {},
		class: cls = '',
		summary,
		mark,
		listFoot,
		children
	} = $props();
	const pid = $props.id();
	const titleId = `kit-w-${pid}`;
	const size = (v) => (typeof v === 'number' ? `${v}px` : v);

	let listEl = $state(null);
	let detailEl = $state(null);
	let pill = $state(null);
	let seq = 0;

	function close() {
		open = false;
	}
	function focus(node) {
		const prev = document.activeElement;
		node.focus({ preventScroll: true });
		return { destroy: () => prev?.focus?.({ preventScroll: true }) };
	}

	function placePill() {
		const b = listEl?.querySelector('.kit-wi.on');
		pill = b ? { y: b.offsetTop, h: b.offsetHeight, x: b.offsetLeft, w: b.offsetWidth } : null;
	}
	$effect(() => {
		selected;
		if (open && listEl) tick().then(placePill);
	});
	// la mise en page bouge après l'ouverture (police chargée, barre de défilement, animation d'entrée) :
	// la pastille est remesurée à chaque changement de taille
	$effect(() => {
		if (!open || !listEl || typeof ResizeObserver === 'undefined') return;
		const ro = new ResizeObserver(() => placePill());
		ro.observe(listEl);
		for (const b of listEl.querySelectorAll('.kit-wi')) ro.observe(b);
		document.fonts?.ready.then(placePill);
		return () => ro.disconnect();
	});

	// courbes de SlatShape (GSAP power1.in / power3.out), en Web Animations : pas de dépendance
	const EASE_IN = 'cubic-bezier(0.55, 0.085, 0.68, 0.53)';
	const EASE_OUT = 'cubic-bezier(0.215, 0.61, 0.355, 1)';
	async function choose(id) {
		if (id === selected) return;
		const my = ++seq;
		onchoose(id);
		if (!detailEl || !motionMs(1) || typeof Element === 'undefined' || !Element.prototype.animate) {
			selected = id;
			return;
		}
		const old = [...detailEl.children];
		for (const el of old) for (const a of el.getAnimations()) a.cancel();
		const outs = old.map((el, i) =>
			el.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-6px)' }], {
				duration: 110,
				delay: i * 8,
				easing: EASE_IN,
				fill: 'forwards'
			})
		);
		await Promise.all(outs.map((a) => a.finished.catch(() => {})));
		if (my !== seq) return;
		selected = id;
		detailEl.scrollTop = 0;
		await tick();
		if (my !== seq || !detailEl) return;
		for (const el of old) for (const a of el.getAnimations()) a.cancel();
		[...detailEl.children].forEach((el, i) =>
			el.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }], {
				duration: 340,
				delay: i * 35,
				easing: EASE_OUT,
				fill: 'backwards'
			})
		);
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
	<div class="kit-wscrim" use:portal transition:veil onclick={close}>
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div
			class="kit-wbox {cls}"
			style:width="min({size(width)}, 100%)"
			style:height="min({size(height)}, calc(100dvh - 32px))"
			transition:pop={{ y: 10, start: 0.96, duration: 200 }}
			role="dialog"
			tabindex="-1"
			aria-modal="true"
			aria-labelledby={titleId}
			use:focus
			onclick={(e) => e.stopPropagation()}
		>
			<header class="kit-wh">
				<div>
					<h2 id={titleId}>{title}</h2>
					{#if summary}<p>{@render summary()}</p>{/if}
				</div>
				<button type="button" class="kit-wx" aria-label={closeLabel} onclick={close}><X size={15} /></button>
			</header>
			<div class="kit-wbody" style:grid-template-columns="{size(listWidth)} minmax(0, 1fr)">
				<nav class="kit-wlist" aria-label={title} bind:this={listEl}>
					{#if pill}<span class="kit-wpill" class:still={!motionMs(1)} style:transform="translate({pill.x}px, {pill.y}px)" style:width="{pill.w}px" style:height="{pill.h}px" aria-hidden="true"></span>{/if}
					{#each groups as grp (grp.id)}
						{#if grp.label}<p class="kit-wgh">{grp.label}</p>{/if}
						{#each grp.items as it (it.id)}
							{#if it.soon}
								<div class="kit-wi soon">
									{#if it.icon}<span class="ic"><it.icon size={13} /></span>{/if}<span class="nm">{it.label}</span>
								</div>
							{:else}
								<button type="button" class="kit-wi" class:on={selected === it.id} aria-current={selected === it.id ? 'true' : undefined} disabled={it.disabled} onclick={() => choose(it.id)}>
									{#if it.icon}<span class="ic"><it.icon size={14} /></span>{/if}
									<span class="nm">{it.label}</span>
									{#if mark}{@render mark(it)}{/if}
								</button>
							{/if}
						{/each}
						{#if grp.note}<p class="kit-wnote">{grp.note}</p>{/if}
					{/each}
					{#if listFoot}<div class="kit-wfoot">{@render listFoot()}</div>{/if}
				</nav>
				<section class="kit-wdetail" bind:this={detailEl}>
					{@render children?.(selected)}
				</section>
			</div>
		</div>
	</div>
{/if}

<style>
	.kit-wscrim {
		position: fixed;
		inset: 0;
		z-index: 85;
		display: grid;
		place-items: center;
		padding: 16px;
		background: rgba(0, 0, 0, 0.6);
		backdrop-filter: blur(3px);
	}
	.kit-wbox {
		display: flex;
		flex-direction: column;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		color: var(--kit-ink);
		border-radius: 10px;
		box-shadow: var(--kit-shadow);
		overflow: hidden;
		font-family: var(--kit-sans);
	}
	.kit-wbox:focus {
		outline: none;
	}
	.kit-wh {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 16px 16px 12px 20px;
		border-bottom: 1px solid var(--kit-border);
	}
	.kit-wh > div {
		flex: 1;
		min-width: 0;
	}
	.kit-wh h2 {
		margin: 0;
		font: 600 17px/1.2 var(--kit-sans);
		color: var(--kit-ink);
	}
	.kit-wh p {
		margin: 4px 0 0;
		font: 12px var(--kit-mono);
		color: var(--kit-muted);
	}
	.kit-wx {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border: 0;
		background: none;
		color: var(--kit-muted);
		border-radius: 6px;
		cursor: pointer;
	}
	.kit-wx:hover {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	.kit-wbody {
		display: grid;
		min-height: 0;
		flex: 1;
	}
	.kit-wlist {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 10px;
		border-right: 1px solid var(--kit-border);
		overflow-y: auto;
	}
	.kit-wgh {
		margin: 10px 6px 4px;
		font: 600 10.5px/1 var(--kit-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--kit-faint);
	}
	.kit-wi {
		display: flex;
		align-items: center;
		gap: 9px;
		width: 100%;
		min-height: 34px;
		padding: 4px 8px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--kit-ink-2);
		border-radius: 6px;
		text-align: left;
		font: 500 12.5px/1.25 var(--kit-sans);
		cursor: pointer;
	}
	.kit-wi:hover:not(:disabled):not(.soon) {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	.kit-wi.on {
		color: var(--kit-ink);
	}
	.kit-wi.on:hover {
		background: transparent !important;
	}
	/* la pastille du choix : elle GLISSE d'un choix à l'autre */
	.kit-wpill {
		position: absolute;
		left: 0;
		top: 0;
		border: 1px solid var(--kit-accent-line);
		background: var(--kit-accent-soft);
		border-radius: 6px;
		pointer-events: none;
		transition:
			transform 0.36s cubic-bezier(0.22, 1, 0.36, 1),
			height 0.36s cubic-bezier(0.22, 1, 0.36, 1),
			width 0.36s cubic-bezier(0.22, 1, 0.36, 1);
	}
	.kit-wpill.still {
		transition: none;
	}
	.kit-wi > :global(*) {
		position: relative;
	}
	.kit-wi.on .ic {
		border-color: var(--kit-accent-line);
		transition: border-color 0.3s;
	}
	.kit-wi:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.kit-wi.soon {
		opacity: 0.55;
		cursor: default;
	}
	.kit-wi .ic {
		display: grid;
		place-items: center;
		flex: none;
		width: 26px;
		height: 26px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		border-radius: 5px;
	}
	.kit-wi .nm {
		flex: 1;
	}
	.kit-wnote {
		margin: 6px 8px;
		font-size: 11.5px;
		line-height: 1.45;
		color: var(--kit-muted);
	}
	.kit-wfoot {
		margin: 12px 6px 4px;
		font-size: 11.5px;
		color: var(--kit-muted);
	}
	.kit-wdetail {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 18px 22px 22px;
		overflow-y: auto;
	}
	/* grammaire du détail */
	.kit-wdetail :global(.kit-wtitle) {
		margin: 0;
		font: 600 15px/1.3 var(--kit-sans);
		color: var(--kit-ink);
	}
	.kit-wdetail :global(.kit-wdesc) {
		margin: 0;
		font-size: 13px;
		line-height: 1.5;
		color: var(--kit-ink-2);
	}
	.kit-wdetail :global(.kit-wtext) {
		margin: 0;
		font-size: 11.5px;
		color: var(--kit-muted);
	}
	.kit-wdetail :global(.kit-wwarn) {
		margin: 6px 0 0;
		padding: 7px 9px;
		border: 1px solid color-mix(in srgb, var(--kit-warn) 45%, transparent);
		background: color-mix(in srgb, var(--kit-warn) 8%, transparent);
		border-radius: var(--kit-radius);
		font-size: 11.5px;
		color: var(--kit-ink-2);
	}
	.kit-wdetail :global(.kit-wrow) {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 4px 0;
	}
	.kit-wdetail :global(.kit-wlbl) {
		font-size: 12.5px;
		color: var(--kit-ink-2);
	}
	.kit-wdetail :global(.kit-wsub) {
		margin: 10px 0 4px;
		font: 600 10.5px/1 var(--kit-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--kit-faint);
	}
	.kit-wdetail :global(.kit-wgo) {
		margin-top: 10px;
	}
	.kit-wdetail :global(.kit-wbtn) {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 36px;
		padding: 0 16px;
		border: 1px solid var(--kit-primary-line);
		background: var(--kit-primary);
		color: var(--kit-primary-ink);
		border-radius: var(--kit-radius);
		font: 500 13.5px/1 var(--kit-sans);
		cursor: pointer;
	}
	.kit-wdetail :global(.kit-wbtn:hover:not(:disabled)) {
		background: var(--kit-primary-hover);
	}
	.kit-wdetail :global(.kit-wbtn:disabled) {
		opacity: 0.5;
		cursor: default;
	}
	.kit-wdetail :global(.kit-wbtn:focus-visible),
	.kit-wi:focus-visible,
	.kit-wx:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
	@media (max-width: 760px) {
		.kit-wbody {
			grid-template-columns: 1fr !important;
			overflow-y: auto;
		}
		.kit-wlist {
			border-right: 0;
			border-bottom: 1px solid var(--kit-border);
			overflow: visible;
		}
		.kit-wdetail {
			overflow: visible;
		}
	}
</style>
