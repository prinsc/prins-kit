<script>
	// Bulle d'aide « ? » (Blondel, puis SlatShape, puis le kit) : survol à la souris, toucher au
	// doigt (le toucher l'épingle, un second toucher ou un clic ailleurs la ferme). En
	// `position: fixed`, sortie à la racine du thème (`portal`) : ni un panneau qui défile ni un conteneur
	// (vue 3D en `container-type`) ne la coupent ou ne la décalent.
	// `title` / `body` : textes de l'outil (`body` peut contenir <b>) ; `aria` : nom du bouton.
	// `media` (snippet, facultatif) : une illustration SOUS le texte (dessin animé, image) pour les réglages difficiles à
	// dire en mots (SlatShape, 2026-12-21) ; la bulle s'élargit (`WIDE`) et choisit son côté selon sa hauteur.
	import { CircleHelp } from 'lucide-svelte';
	import { pop } from './motion.js';
	import { portal } from './portal.js';

	let { title = '', body = '', aria = '', media = undefined } = $props();
	const h = $derived({ t: title, b: body });

	let btn = $state(null);
	let open = $state(false);
	let pinned = false;
	let pos = $state({ left: 0, top: 0, below: true });
	let timer = 0;
	const NARROW = 290;
	const WIDE = 320;
	const W = $derived(media ? WIDE : NARROW);

	function place() {
		if (!btn) return;
		const r = btn.getBoundingClientRect();
		const vw = window.innerWidth;
		// hauteur attendue de la bulle : sans illustration, la règle d'avant ; avec, le côté qui a la place, sinon le plus grand
		const need = media ? 420 : 220;
		const roomBelow = window.innerHeight - r.bottom;
		const below = media ? roomBelow > need || roomBelow >= r.top : roomBelow > need || r.top < need;
		pos = { left: Math.max(8, Math.min(r.left + r.width / 2 - W / 2, vw - W - 8)), top: below ? r.bottom + 8 : r.top - 8, below };
	}
	// la bulle ouverte, mesurée : si elle sort de l'écran (illustration plus haute que la place des deux côtés), elle y
	// est ramenée sans changer de côté (elle sauterait pendant son apparition) ; si elle couvre alors le bouton, elle
	// passe à côté de lui, à droite s'il y a la place, sinon à gauche
	let popEl = $state(null);
	$effect(() => {
		if (!open || !popEl || !btn) return;
		const ph = popEl.offsetHeight;
		const y0 = pos.below ? pos.top : pos.top - ph;
		const y = Math.max(8, Math.min(y0, window.innerHeight - 8 - ph));
		if (y === y0) return;
		const r = btn.getBoundingClientRect();
		let left = pos.left;
		if (y < r.bottom + 4 && y + ph > r.top - 4) {
			if (window.innerWidth - r.right - 18 >= W) left = r.right + 10;
			else if (r.left - 18 >= W) left = r.left - 10 - W;
		}
		pos = { ...pos, left, top: pos.below ? y : y + ph };
	});
	function show() {
		clearTimeout(timer);
		place();
		open = true;
	}
	function hide() {
		if (pinned) return;
		clearTimeout(timer);
		timer = setTimeout(() => (open = false), 120);
	}
	function toggle(e) {
		e.preventDefault();
		e.stopPropagation();
		if (open && pinned) {
			pinned = false;
			open = false;
		} else {
			pinned = true;
			show();
		}
	}
	function onWindowDown(e) {
		if (open && btn && !btn.contains(e.target)) {
			pinned = false;
			open = false;
		}
	}
</script>

<svelte:window onpointerdown={onWindowDown} onkeydown={(e) => e.key === 'Escape' && open && ((pinned = false), (open = false))} onscroll={() => open && place()} />

<button
	bind:this={btn}
	type="button"
	class="hb"
	class:on={open}
	aria-label={aria || h.t}
	aria-expanded={open}
	onpointerdown={(e) => e.stopPropagation()}
	onpointerenter={(e) => e.pointerType === 'mouse' && show()}
	onpointerleave={(e) => e.pointerType === 'mouse' && hide()}
	onclick={toggle}
>
	<CircleHelp size={12} />
</button>
{#if open}
	<div bind:this={popEl} use:portal class="pop" data-ondo="float" class:below={pos.below} style="left:{pos.left}px; top:{pos.top}px; width:{W}px" role="tooltip" transition:pop={{ origin: pos.below ? 'top center' : 'bottom center', base: pos.below ? '' : 'translateY(-100%)', y: pos.below ? -4 : 4, duration: 150 }}>
		<strong>{h.t}</strong>
		<p>{@html h.b}</p>
		{#if media}<div class="media">{@render media()}</div>{/if}
	</div>
{/if}

<style>
	.hb {
		display: inline-grid;
		place-items: center;
		flex: none;
		width: 16px;
		height: 16px;
		margin-left: 4px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--kit-faint);
		border-radius: 50%;
		cursor: help;
		vertical-align: -3px;
	}
	.hb:hover,
	.hb.on {
		color: var(--kit-accent);
	}
	.hb:focus-visible {
		outline: 2px solid var(--kit-accent);
	}
	.pop {
		position: fixed;
		z-index: 70;
		transform: translateY(-100%);
		padding: 10px 12px;
		border: 1px solid var(--kit-border-2);
		border-radius: var(--kit-radius);
		background: var(--kit-surface);
		box-shadow: var(--kit-shadow);
		text-align: left;
		pointer-events: none;
	}
	.pop.below {
		transform: none;
	}
	strong {
		display: block;
		margin-bottom: 4px;
		font: 600 12.5px/1.3 var(--kit-sans);
		color: var(--kit-ink);
	}
	p {
		margin: 0;
		font: 12px/1.5 var(--kit-sans);
		color: var(--kit-ink-2);
		white-space: normal;
	}
	p :global(b) {
		color: var(--kit-ink);
		font-weight: 600;
	}
	.media {
		margin-top: 10px;
	}
</style>
