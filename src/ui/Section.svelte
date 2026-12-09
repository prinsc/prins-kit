<script>
	// Étape repliable du panneau de réglages (Blondel puis SlatShape, puis le kit). SANS numéro (SlatShape,
	// 2026-12-02 : « ça ne sert à rien »). Repliée, l'en-tête montre un `summary` (« 2 000 × 2 400 mm ») pour
	// savoir sans ouvrir. Le titre est un vrai bouton (clavier). Ouverture en douceur (`slide`, coupée avec les
	// animations).
	// L'état vit chez l'outil (préférence du navigateur, accordéon…) : `open` + `ontoggle(v)`.
	// `alert` = { level: 'error' | 'warn', text } : pastille rouge / orange là où un contrôle coince (clic = ouvrir).
	// Snippets : `help` (bulle « ? »), `aside` (boutons à droite : œil, pastille Pro…), `children` (le contenu).
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { ChevronDown } from 'lucide-svelte';
	import { tooltip } from '../tooltip.js';
	import { motionMs } from './motion.js';

	let { id = '', title, summary = '', open = $bindable(false), ontoggle = null, alert = null, help, aside, children } = $props();
	function setOpen(v) {
		if (ontoggle) ontoggle(v);
		else open = v;
	}
</script>

<section class="kit-sec" class:closed={!open} data-sec={id || undefined}>
	<header>
		<button type="button" class="head" aria-expanded={open} onclick={() => setOpen(!open)}>
			<ChevronDown size={13} />
			<span class="txt">
				<span class="tt">{title}</span>
				{#if !open && summary}<span class="sum">{summary}</span>{/if}
			</span>
		</button>
		{#if alert}
			<button type="button" class="alert {alert.level}" aria-label={alert.text} use:tooltip={alert.text} onclick={() => setOpen(true)}></button>
		{/if}
		{#if help}{@render help()}{/if}
		{#if aside}<div class="aside">{@render aside()}</div>{/if}
	</header>
	{#if open}
		<div class="body" transition:slide={{ duration: motionMs(190), easing: cubicOut }}>{@render children?.()}</div>
	{/if}
</section>

<style>
	.kit-sec {
		border-bottom: 1px solid var(--kit-border);
	}
	header {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 0 12px 0 8px;
		min-height: 38px;
	}
	.head {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		flex: 1;
		min-width: 0;
		min-height: 30px;
		padding: 5px 4px;
		border: 0;
		background: none;
		color: var(--kit-ink);
		font: 500 12.5px/1 var(--kit-sans);
		cursor: pointer;
		border-radius: 4px;
		text-align: left;
	}
	.head > :global(svg) {
		flex: none;
		color: var(--kit-faint);
		transition: transform 0.15s ease;
	}
	.closed .head > :global(svg) {
		transform: rotate(-90deg);
	}
	.txt {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
	}
	.sum {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--kit-faint);
		font: 10.5px/1.2 var(--kit-mono);
	}
	.head:hover .sum {
		color: var(--kit-muted);
	}
	.head:focus-visible {
		outline: 2px solid var(--kit-accent);
	}
	.aside {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.alert {
		flex: none;
		width: 10px;
		height: 10px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: var(--kit-err);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--kit-err) 25%, transparent);
		cursor: pointer;
		animation: ping 1.8s ease-out 2;
	}
	.alert.warn {
		background: var(--kit-warn);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--kit-warn) 25%, transparent);
	}
	@keyframes ping {
		0% {
			box-shadow: 0 0 0 0 color-mix(in srgb, var(--kit-err) 60%, transparent);
		}
		100% {
			box-shadow: 0 0 0 8px transparent;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.alert {
			animation: none;
		}
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 0 14px 14px;
	}
</style>
