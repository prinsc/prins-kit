<script>
	// Petit guide par étapes : un projecteur sur l'élément visé (le reste assombri), une carte à côté, Passer /
	// Précédent / Suivant. Origine : gen-schema, puis SlatShape (`comp/Tour.svelte`), kit 0.17.0.
	//  - `steps` : [{ sel?: sélecteur CSS, k: clé (titre `k.t`, texte `k.b`), enter?: () => void }] ; cible absente ou
	//    invisible = carte au centre ;
	//  - textes : `t` de l'outil, clés `tour.*` et celles des étapes.
	import { tick } from 'svelte';
	import { X, ArrowLeft, ArrowRight, Check } from 'lucide-svelte';
	import { pop, motionMs } from './motion.js';

	let { open = $bindable(false), steps = [], t = (k) => k, onclose = () => {} } = $props();

	let i = $state(0);
	let rect = $state(null);
	let wasOpen = false;
	const N = $derived(steps.length || 1);

	async function measure() {
		const s = steps[i];
		try {
			s?.enter?.();
		} catch {
			/* étape sans préparation */
		}
		await tick();
		await new Promise((r) => requestAnimationFrame(r));
		const el = s?.sel ? document.querySelector(s.sel) : null;
		if (el) {
			el.scrollIntoView({ block: 'nearest', behavior: motionMs(1) ? 'smooth' : 'auto' });
			await new Promise((r) => setTimeout(r, motionMs(1) ? 260 : 0));
		}
		const r = el?.getBoundingClientRect();
		rect = r && r.width > 2 && r.height > 2 ? r : null;
	}

	$effect(() => {
		if (open && !wasOpen) i = 0;
		wasOpen = open;
		if (open) {
			void i;
			measure();
		}
	});

	function close() {
		open = false;
		i = 0;
		rect = null;
		onclose();
	}
	const next = () => (i < N - 1 ? i++ : close());
	const prev = () => i > 0 && i--;
	function onKey(e) {
		if (!open) return;
		if (e.key === 'Escape') close();
		else if (e.key === 'ArrowRight' || e.key === 'Enter') (e.preventDefault(), next());
		else if (e.key === 'ArrowLeft') prev();
	}

	const PAD = 8;
	const CARD_W = 340;
	const CARD_H = 230;
	const card = $derived.by(() => {
		if (!rect) return null;
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		let left;
		let top;
		if (vh - rect.bottom >= CARD_H + 16) [top, left] = [rect.bottom + 14, rect.left];
		else if (rect.top >= CARD_H + 16) [top, left] = [rect.top - CARD_H - 14, rect.left];
		else if (vw - rect.right >= CARD_W + 16) [left, top] = [rect.right + 14, rect.top];
		else if (rect.left >= CARD_W + 16) [left, top] = [rect.left - CARD_W - 14, rect.top];
		else [left, top] = [rect.left, rect.bottom + 14];
		return { left: Math.max(12, Math.min(left, vw - CARD_W - 12)), top: Math.max(12, Math.min(top, vh - CARD_H - 12)) };
	});
	const k = $derived(steps[i]?.k ?? '');
</script>

<svelte:window onresize={() => open && measure()} onkeydown={onKey} />

{#if open}
	{#if rect}
		<div class="spot" class:still={!motionMs(1)} style:left="{rect.left - PAD}px" style:top="{rect.top - PAD}px" style:width="{rect.width + PAD * 2}px" style:height="{rect.height + PAD * 2}px"></div>
		<div class="catch" role="presentation" onclick={close}></div>
		<div class="tour anchored" role="dialog" aria-modal="true" aria-labelledby="tour-h" style:left="{card.left}px" style:top="{card.top}px" transition:pop={{ y: 6, start: 0.96 }}>
			{@render body()}
		</div>
	{:else}
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<div class="ov" role="presentation" onclick={close}>
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div class="tour" role="dialog" aria-modal="true" tabindex="-1" aria-labelledby="tour-h" onclick={(e) => e.stopPropagation()} transition:pop={{ y: 8, start: 0.95 }}>
				{@render body()}
			</div>
		</div>
	{/if}
{/if}

{#snippet body()}
	<button type="button" class="x" onclick={close} aria-label={t('tour.skip')}><X size={15} /></button>
	<span class="step">{t('tour.step', { n: i + 1, N })}</span>
	{#key i}
		<div class="txt">
			<h3 id="tour-h">{t(`${k}.t`)}</h3>
			<p>{t(`${k}.b`)}</p>
		</div>
	{/key}
	<div class="dots" aria-hidden="true">
		{#each Array(N) as _, j (j)}<span class="dot" class:on={j === i}></span>{/each}
	</div>
	<div class="nav">
		<button type="button" class="gh" onclick={close}>{t('tour.skip')}</button>
		<div class="r">
			{#if i > 0}<button type="button" class="sec" onclick={prev}><ArrowLeft size={14} /> {t('tour.prev')}</button>{/if}
			<button type="button" class="pri" onclick={next}>
				{#if i < N - 1}{t('tour.next')} <ArrowRight size={14} />{:else}<Check size={14} /> {t('tour.done')}{/if}
			</button>
		</div>
	</div>
{/snippet}

<style>
	.ov {
		position: fixed;
		inset: 0;
		z-index: 120;
		display: grid;
		place-items: center;
		padding: 20px;
		background: color-mix(in srgb, #000 55%, transparent);
		backdrop-filter: blur(3px);
	}
	.catch {
		position: fixed;
		inset: 0;
		z-index: 120;
	}
	.spot {
		position: fixed;
		z-index: 121;
		border-radius: 10px;
		border: 2px solid var(--hot, var(--kit-accent));
		box-shadow:
			0 0 0 9999px color-mix(in srgb, #000 58%, transparent),
			0 0 0 5px color-mix(in srgb, var(--hot, var(--kit-accent)) 30%, transparent);
		pointer-events: none;
		transition:
			left 0.3s cubic-bezier(0.22, 1, 0.36, 1),
			top 0.3s cubic-bezier(0.22, 1, 0.36, 1),
			width 0.3s cubic-bezier(0.22, 1, 0.36, 1),
			height 0.3s cubic-bezier(0.22, 1, 0.36, 1);
	}
	.spot.still {
		transition: none;
	}
	.tour {
		position: relative;
		width: 100%;
		max-width: 400px;
		padding: 20px 20px 16px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		color: var(--kit-ink);
		border-radius: var(--kit-radius);
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
	}
	.tour.anchored {
		position: fixed;
		z-index: 122;
		width: 340px;
		max-width: calc(100vw - 24px);
		max-height: calc(100vh - 24px);
		overflow-y: auto;
		transition:
			left 0.3s cubic-bezier(0.22, 1, 0.36, 1),
			top 0.3s cubic-bezier(0.22, 1, 0.36, 1);
	}
	.x {
		position: absolute;
		top: 10px;
		right: 10px;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border: 0;
		background: transparent;
		color: var(--kit-muted);
		border-radius: 6px;
		cursor: pointer;
	}
	.x:hover {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	.step {
		font: 600 11px var(--kit-mono);
		color: var(--hot, var(--kit-accent));
	}
	.txt {
		animation: tin 0.28s cubic-bezier(0.22, 1, 0.36, 1);
	}
	@keyframes tin {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	:global(.nomotion) .txt {
		animation: none;
	}
	h3 {
		margin: 6px 0 8px;
		font: 700 17px/1.25 var(--kit-sans);
	}
	p {
		margin: 0 0 14px;
		font-size: 13px;
		line-height: 1.55;
		color: var(--kit-ink-2);
	}
	.dots {
		display: flex;
		gap: 6px;
		margin-bottom: 14px;
	}
	.dot {
		width: 7px;
		height: 7px;
		border-radius: 999px;
		background: var(--kit-border-2);
		transition:
			width 0.2s ease,
			background 0.2s ease;
	}
	.dot.on {
		width: 18px;
		background: var(--hot, var(--kit-accent));
	}
	.nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.r {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.nav button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 30px;
		padding: 0 12px;
		border: 1px solid transparent;
		border-radius: var(--kit-radius);
		font: 500 12.5px var(--kit-sans);
		cursor: pointer;
	}
	.gh {
		background: transparent;
		color: var(--kit-muted);
	}
	.gh:hover {
		color: var(--kit-ink);
	}
	.sec {
		background: var(--kit-surface-2);
		border-color: var(--kit-border-2) !important;
		color: var(--kit-ink);
	}
	.pri {
		background: var(--hot, var(--kit-accent));
		color: var(--hot-ink, var(--kit-accent-ink, #06281a));
		font-weight: 600 !important;
	}
	.pri:hover {
		filter: brightness(1.06);
	}
</style>
