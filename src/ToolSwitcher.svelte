<script>
	// Sélecteur « Outils kltk » : le lien visible entre les outils, posé dans la barre du haut
	// de chacun. Menu déroulant, mais les liens restent dans le DOM (crawlables).
	// Données : registre `TOOLS` (src/tools.js). L'outil courant est marqué, pas masqué.
	import { LayoutGrid, Network, Columns3, Check } from 'lucide-svelte';
	import BlondelLogo from './BlondelLogo.svelte';
	import { TOOLS, SWITCHER_TEXT, pick, toolHref } from './tools.js';
	import { motion } from './ui/motion.js';
	import { sideOf } from './ui/fit.js';

	/** `current` = id du registre de l'outil qui affiche le menu. */
	let { current, lang = 'fr' } = $props();

	const tx = $derived(SWITCHER_TEXT[lang] ?? SWITCHER_TEXT.en);
	let open = $state(false);
	let root = $state(null);
	let menu = $state(null);
	// calé sous le bord droit du bouton, sauf s'il sortirait de l'écran (menu plein écran d'un téléphone) : 0.15.0
	let side = $state('right');
	function toggle() {
		if (!open) side = sideOf(root, menu?.offsetWidth || 252);
		open = !open;
	}

	function onDown(e) {
		if (open && root && !root.contains(e.target)) open = false;
	}
</script>

<svelte:window onpointerdown={onDown} onkeydown={(e) => e.key === 'Escape' && (open = false)} />

<div class="kit-sw" bind:this={root}>
	<button
		type="button"
		class="kit-sw-btn"
		class:on={open}
		aria-haspopup="true"
		aria-expanded={open}
		aria-label={tx.title}
		title={tx.title}
		onclick={toggle}
	>
		<LayoutGrid size={14} />
	</button>
	<nav class="kit-sw-menu" class:open class:left={side === 'left'} class:still={!motion.enabled} aria-label={tx.title} bind:this={menu}>
		<p class="head">{tx.title}</p>
		{#each TOOLS as t (t.id)}
			<a
				href={toolHref(t.id, lang)}
				class:cur={t.id === current}
				aria-current={t.id === current ? 'page' : undefined}
			>
				<span class="ico" class:logo={t.icon === 'stairs'}>
					{#if t.icon === 'stairs'}<BlondelLogo size={13} />{:else if t.icon === 'slats'}<Columns3 size={14} />{:else}<Network size={14} />{/if}
				</span>
				<span class="txt">
					<span class="nm">{pick(t.name, lang)}</span>
					<span class="tg">{pick(t.tagline, lang)}</span>
				</span>
				{#if t.id === current}<span class="ck" title={tx.current}><Check size={12} /></span>{/if}
			</a>
		{/each}
		<a class="foot" href="https://kltk.be">{tx.all} · kltk.be</a>
	</nav>
</div>

<style>
	.kit-sw {
		position: relative;
		flex: none;
	}
	.kit-sw-btn {
		display: inline-grid;
		place-items: center;
		width: 28px;
		height: 28px;
		padding: 0;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		border-radius: var(--kit-radius);
		cursor: pointer;
	}
	.kit-sw-btn:hover,
	.kit-sw-btn.on {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.kit-sw-menu {
		position: absolute;
		right: 0;
		top: calc(100% + 6px);
		z-index: 40;
		display: flex;
		flex-direction: column;
		width: 252px;
		/* même ouverture que les menus du kit : échelle + fondu depuis le bouton (liens toujours dans le DOM) */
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
		font-family: var(--kit-sans);
	}
	.kit-sw-menu.left {
		right: auto;
		left: 0;
		transform-origin: top left;
	}
	.kit-sw-menu.open {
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
	.kit-sw-menu.open > * {
		animation: kit-item-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
	}
	.kit-sw-menu.open > :nth-child(2) {
		animation-delay: 16ms;
	}
	.kit-sw-menu.open > :nth-child(3) {
		animation-delay: 32ms;
	}
	.kit-sw-menu.open > :nth-child(4) {
		animation-delay: 48ms;
	}
	.kit-sw-menu.open > :nth-child(5) {
		animation-delay: 64ms;
	}
	.kit-sw-menu.open > :nth-child(6) {
		animation-delay: 80ms;
	}
	.kit-sw-menu.open > :nth-child(n + 7) {
		animation-delay: 96ms;
	}
	.kit-sw-menu.still,
	.kit-sw-menu.still.open {
		transition: none;
	}
	.kit-sw-menu.still > * {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.kit-sw-menu,
		.kit-sw-menu.open {
			transition: none;
		}
		.kit-sw-menu.open > * {
			animation: none;
		}
	}
	.head {
		margin: 0;
		padding: 6px 8px 4px;
		font: 500 11px/1.2 var(--kit-sans);
		color: var(--kit-faint);
	}
	.kit-sw-menu a {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 8px;
		border-radius: 4px;
		color: var(--kit-ink-2);
		text-decoration: none;
	}
	.kit-sw-menu a:hover {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	.ico {
		display: grid;
		place-items: center;
		flex: none;
		width: 26px;
		height: 26px;
		border-radius: 6px;
		background: var(--kit-accent-soft);
		border: 1px solid var(--kit-accent-line);
		color: var(--kit-accent);
	}
	/* logo en couleurs : ses faces sombres prennent l'encre (le vert de la tuile les noierait) */
	.ico.logo {
		color: var(--kit-ink);
	}
	.txt {
		display: flex;
		flex-direction: column;
		gap: 1px;
		flex: 1;
		min-width: 0;
	}
	.nm {
		font: 500 12.5px/1.25 var(--kit-sans);
		color: var(--kit-ink);
	}
	.tg {
		font-size: 11.5px;
		line-height: 1.25;
		color: var(--kit-muted);
	}
	.ck {
		display: inline-grid;
		color: var(--kit-accent);
	}
	.kit-sw-menu a.foot {
		margin-top: 2px;
		padding: 7px 8px 6px;
		border-top: 1px solid var(--kit-border);
		border-radius: 0 0 4px 4px;
		font-size: 11.5px;
		color: var(--kit-muted);
	}
	.kit-sw-btn:focus-visible,
	.kit-sw-menu a:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
</style>
