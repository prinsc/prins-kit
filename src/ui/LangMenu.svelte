<script>
	// Menu des langues (SlatShape, puis le kit) : liens TOUJOURS dans le DOM (crawlables, une URL par langue),
	// ouverture animée en CSS (échelle + fondu depuis le bouton), clic ailleurs / Échap = fermer.
	// `options` : [{ id, label, name }] ; `current` : id de la langue affichée ; `href(id)` : URL de la langue ;
	// `onpick(id, e)` : navigation de l'outil (sinon le lien suit son cours) ; `label` : nom du menu (traduit) ;
	// drapeaux du kit (`Flag`) par défaut, comme SlatShape : `flags={false}` les retire, snippet `flag(id, size)` les remplace ; `big` : bouton plus grand (nav d'un site).
	// `up` (0.15.0, pied de page de SlatShape) : s'ouvre vers le HAUT. Côté (0.15.0) : calé sous le bord droit du bouton,
	// sauf s'il sortirait de l'écran (bouton à gauche du menu plein écran d'un téléphone) : alors sous le bord gauche.
	import { ChevronDown, Check } from 'lucide-svelte';
	import { motion } from './motion.js';
	import { sideOf } from './fit.js';
	import Flag from './Flag.svelte';

	let { options = [], current = '', href = (id) => `?lang=${id}`, onpick = null, label = 'Language', big = false, up = false, flags = true, flag } = $props();
	let open = $state(false);
	let menu = $state(null);
	let list = $state(null);
	let side = $state('right');
	const cur = $derived(options.find((o) => o.id === current) ?? options[0]);
	const still = $derived(!motion.enabled);

	function pick(e, id) {
		open = false;
		if (!onpick) return;
		e.preventDefault();
		onpick(id, e);
	}
	function toggle() {
		if (!open) side = sideOf(menu, list?.offsetWidth || 180);
		open = !open;
	}
	function onDown(e) {
		if (open && menu && !menu.contains(e.target)) open = false;
	}
</script>

{#snippet drawFlag(id, size)}{#if flags && id}{#if flag}{@render flag(id, size)}{:else}<Flag {id} {size} />{/if}{/if}{/snippet}

<svelte:window onpointerdown={onDown} onkeydown={(e) => e.key === 'Escape' && (open = false)} />

<div class="lang" class:lang-lg={big} class:still class:up bind:this={menu}>
	<button type="button" class="lang-btn" aria-haspopup="true" aria-expanded={open} aria-label={`${cur?.label ?? ''} · ${label}`} onclick={toggle}>
		{@render drawFlag(cur?.id, 15)}{cur?.label}<ChevronDown size={11} />
	</button>
	<!-- liens dans le DOM : crawlables, une URL par langue -->
	<nav class="lang-menu" class:open class:left={side === 'left'} aria-label={label} bind:this={list}>
		{#each options as o (o.id)}
			<a href={href(o.id)} hreflang={o.id} lang={o.id} class:on={current === o.id} onclick={(e) => pick(e, o.id)}>
				{@render drawFlag(o.id, 18)}
				<span class="code">{o.label}</span>
				<span class="name">{o.name}</span>
				{#if current === o.id}<span class="ck"><Check size={12} /></span>{/if}
			</a>
		{/each}
	</nav>
</div>

<style>
	.lang {
		position: relative;
		flex: none;
	}
	.lang-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 28px;
		padding: 0 8px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		font: 500 11.5px/1 var(--kit-mono);
		border-radius: var(--kit-radius);
		cursor: pointer;
	}
	.lang-btn:hover {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.lang-menu {
		position: absolute;
		right: 0;
		top: calc(100% + 6px);
		z-index: 40;
		display: flex;
		flex-direction: column;
		width: 180px;
		visibility: hidden;
		opacity: 0;
		transform: translateY(-6px) scale(0.95);
		transform-origin: top right;
		pointer-events: none;
		transition: opacity 0.15s ease, transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s linear 0.18s;
		padding: 4px;
		background: var(--kit-surface);
		border: 1px solid var(--kit-border-2);
		border-radius: var(--kit-radius);
		box-shadow: var(--kit-shadow);
	}
	.lang-menu.left {
		right: auto;
		left: 0;
		transform-origin: top left;
	}
	.up .lang-menu {
		top: auto;
		bottom: calc(100% + 6px);
		transform: translateY(6px) scale(0.95);
		transform-origin: bottom right;
	}
	.up .lang-menu.left {
		transform-origin: bottom left;
	}
	.lang-menu.open {
		visibility: visible;
		opacity: 1;
		transform: none;
		pointer-events: auto;
		transition: opacity 0.15s ease, transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s;
	}
	/* les lignes entrent l'une après l'autre, dans le mouvement du panneau */
	@keyframes kit-item-in {
		from {
			opacity: 0;
			translate: 0 -5px;
		}
	}
	.lang-menu.open a {
		animation: kit-item-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
	}
	.lang-menu.open a:nth-child(2) {
		animation-delay: 16ms;
	}
	.lang-menu.open a:nth-child(3) {
		animation-delay: 32ms;
	}
	.lang-menu.open a:nth-child(4) {
		animation-delay: 48ms;
	}
	.lang-menu.open a:nth-child(5) {
		animation-delay: 64ms;
	}
	.lang-menu.open a:nth-child(6) {
		animation-delay: 80ms;
	}
	.lang-menu.open a:nth-child(7) {
		animation-delay: 96ms;
	}
	.lang-menu.open a:nth-child(8) {
		animation-delay: 112ms;
	}
	.lang-menu.open a:nth-child(n + 9) {
		animation-delay: 128ms;
	}
	.lang-btn :global(svg:last-child) {
		transition: rotate 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.lang-btn[aria-expanded='true'] :global(svg:last-child) {
		rotate: 180deg;
	}
	/* vers le haut : le chevron pointe d'abord en haut */
	.up .lang-btn :global(svg:last-child) {
		rotate: 180deg;
	}
	.up .lang-btn[aria-expanded='true'] :global(svg:last-child) {
		rotate: 0deg;
	}
	.still .lang-menu,
	.still .lang-btn :global(svg) {
		transition: none;
	}
	.still .lang-menu a {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.lang-menu,
		.lang-menu.open,
		.lang-btn :global(svg:last-child) {
			transition: none;
		}
		.lang-menu.open a {
			animation: none;
		}
	}
	.lang-menu a {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 30px;
		padding: 0 8px;
		border-radius: 4px;
		color: var(--kit-ink-2);
		text-decoration: none;
		font-size: 12.5px;
	}
	.lang-menu a:hover {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	.lang-menu a.on {
		color: var(--kit-ink);
	}
	.lang-menu .code {
		width: 22px;
		font: 500 11px var(--kit-mono);
		color: var(--kit-faint);
	}
	/* le nom prend la place libre : drapeau, code et nom collés à gauche, la coche au bout */
	.lang-menu .name {
		flex: 1;
		min-width: 0;
		text-align: left;
	}
	.lang-menu :global(svg) {
		flex: none;
	}
	.lang-menu .ck {
		display: inline-flex;
		color: var(--kit-accent);
	}
	.lang-lg .lang-btn {
		height: 34px;
		padding: 0 10px;
		gap: 6px;
		border-radius: 8px;
		font-size: 12px;
	}
	a:focus-visible,
	button:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
</style>
