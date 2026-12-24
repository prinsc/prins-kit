<script>
	// Panneau « Chutes » de la vue des plaques : à gauche les plaques de l'atelier (chacune SA couleur, où elle sert, et son
	// usage : auto, en priorité, de côté), à droite les chutes que ce projet laissera, dessinées à leur place. Un clic
	// montre la plaque. Origine : SlatShape (`SheetsView`, 2026-12-08), kit 0.17.0.
	//  - `sheets` : ceux de `NestSheets` ({ index, width, height, stock, offcut }) ; `stock` : lignes de `normStock`, dans
	//    l'ordre donné à l'imbrication (`sheet.stock` = leur rang) ; `useStock` : le projet s'en sert ;
	//  - `projectId` : ses propres chutes (`src`) ne lui reviennent pas ; `offcuts` : les pièces sont tassées ;
	//  - `hot` (bindable) : { row } (ligne du stock) | { sheet } (chute laissée) ; `onshow(i)` : amener la plaque à l'écran ;
	//  - `colorOf(ligne, rang)`, `titleOf(sheet)` : ceux de `NestSheets` ; `onuse(ligne, 'first' | 'off' | null)` ;
	//  - `locked` : stock réservé (texte `ch.pro`), snippet `mark` à côté de « Mon atelier » ;
	//  - snippet `children` : entre le titre et les listes (bilan de la matière…) ;
	//  - textes : `t` / `num`, clés `ch.*`, `stk.*`, `mat.*`.
	import { Recycle, Warehouse, HelpCircle } from 'lucide-svelte';
	import { slide } from 'svelte/transition';
	import Seg from './Seg.svelte';
	import { tooltip } from '../tooltip.js';
	import { motionMs } from './motion.js';
	import { MIN_OFFCUT } from '../cnc/nesting.js';
	import { stockColor } from '../cnc/stock.js';

	let {
		sheets = [],
		stock = [],
		useStock = true,
		projectId = '',
		offcuts = false,
		minOffcut = MIN_OFFCUT,
		hot = $bindable(null),
		locked = false,
		colorOf = (row, j) => stockColor(j),
		titleOf = (s) => `P${s.index + 1}`,
		t = (k) => k,
		num = (v, d = 0) => Number(v).toFixed(d),
		onshow = () => {},
		onuse = () => {},
		onoffcuts = () => {},
		onstock = () => {},
		onhelp = null,
		mark,
		children
	} = $props();

	const n = (v, d = 0) => num(v, d);
	const rows = $derived(
		stock.map((r, j) => {
			const on = sheets.filter((s) => s.stock === j);
			const mine = !!(projectId && r.src === projectId);
			return { r, j, on, mine, state: r.use === 'off' ? 'off' : !useStock ? 'paused' : on.length ? 'used' : 'none', color: colorOf(r, j) };
		})
	);
	const left = $derived(sheets.filter((s) => s.offcut));
	const USES = $derived(['auto', 'first', 'off'].map((v) => ({ value: v, label: t(`stk.use.${v}`) })));
	function showRow(c) {
		hot = hot?.row === c.j ? null : { row: c.j };
		if (hot && c.on[0]) onshow(c.on[0].index);
	}
	function showSheet(i) {
		hot = hot?.sheet === i ? null : { sheet: i };
		if (hot) onshow(i);
	}
</script>

<section class="kit-off" transition:slide={{ duration: motionMs(220) }}>
	<header>
		<Recycle size={14} />
		<strong>{t('ch.title')}</strong>
		<span class="grow"></span>
		<button type="button" class="atl" onclick={onstock}><Warehouse size={12} /> {t('ch.atelier')}{@render mark?.()}</button>
		{#if onhelp}<button type="button" class="help" aria-label={t('ch.help')} use:tooltip={t('ch.help')} onclick={onhelp}><HelpCircle size={14} /></button>{/if}
	</header>
	{@render children?.()}
	<div class="ccols">
		<div class="ccol">
			<h4>{t('ch.in')}</h4>
			{#if locked}
				<p class="cnote">{t('ch.pro')}</p>
			{:else if !rows.length}
				<p class="cnote">{t('ch.none')}</p>
			{:else}
				{#if !useStock}<p class="cnote alert">{t('ch.paused')}</p>{/if}
				{#each rows as c (c.j)}
					<div class="crow" class:hot={hot?.row === c.j} class:dim={c.state === 'off' || c.mine} style:--c={c.color}>
						<button type="button" class="cmain" onclick={() => showRow(c)} aria-pressed={hot?.row === c.j}>
							<span class="sw"></span>
							<span class="cd">{n(c.r.w)} × {n(c.r.h)}{#if c.r.n > 1}<em>× {c.r.n}</em>{/if}</span>
							<span class="cm">{c.r.mat ? t(`mat.${c.r.mat}`) : t('stk.anyMat')}{c.r.t ? ` · ${n(c.r.t, 1)} mm` : ''}{c.r.note ? ` · ${c.r.note}` : ''}</span>
							<span class="cs {c.state}">{#if c.mine}{t('ch.s.mine')}{:else if c.state === 'used'}{c.on.map(titleOf).join(', ')}{:else}{t(`ch.s.${c.state}`)}{/if}</span>
						</button>
						{#if !c.mine}
							<div class="useseg"><Seg size="sm" value={c.r.use ?? 'auto'} options={USES} label={t('stk.use.l')} onchange={(v) => onuse(c.r, v === 'auto' ? null : v)} /></div>
							{#if c.r.use === 'first' && c.state === 'none'}<p class="cnote alert">{t('stk.use.firstNone')}</p>{/if}
						{/if}
					</div>
				{/each}
			{/if}
		</div>
		<div class="ccol left">
			<h4>{t('ch.out')}</h4>
			{#if !offcuts}
				<p class="cnote">{t('ch.outOff')} <button type="button" class="lnk" onclick={() => onoffcuts(true)}>{t('ch.outOn')}</button></p>
			{/if}
			{#if !left.length}
				<p class="cnote">{t('ch.outNone', { m: minOffcut })}</p>
			{:else}
				{#each left as s (s.index)}
					{@const o = s.offcut}
					<button type="button" class="crow cmain lb" class:hot={hot?.sheet === s.index} onclick={() => showSheet(s.index)} aria-pressed={hot?.sheet === s.index}>
						<!-- vignette : la plaque et sa chute à sa vraie place -->
						<svg class="ocmini" viewBox={`0 0 ${s.width} ${s.height}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
							<rect class="pl" x="0" y="0" width={s.width} height={s.height} />
							<rect class="oc" x={o.x} y={s.height - o.y - o.h} width={o.w} height={o.h} />
						</svg>
						<span class="cd">{n(o.w)} × {n(o.h)}</span>
						<span class="cm">{t('ch.from', { p: titleOf(s), a: n((o.w * o.h) / 1e6, 2) })}</span>
					</button>
				{/each}
			{/if}
		</div>
	</div>
</section>

<style>
	.sw {
		width: 9px;
		height: 9px;
		flex: none;
		border-radius: 50%;
		background: var(--c, #8fb0c9);
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
	}
	/* vignette de la plaque et de sa chute */
	.ocmini {
		display: block;
		width: 26px;
		height: 18px;
		flex: none;
		overflow: visible;
	}
	.ocmini .pl {
		fill: color-mix(in srgb, var(--kit-ink) 6%, transparent);
		stroke: var(--kit-muted);
		stroke-width: 1px;
		vector-effect: non-scaling-stroke;
	}
	.ocmini .oc {
		fill: color-mix(in srgb, var(--hot, var(--kit-accent)) 55%, transparent);
		stroke: var(--hot, var(--kit-accent));
		stroke-width: 1px;
		vector-effect: non-scaling-stroke;
	}
	.kit-off {
		container-type: inline-size;
		margin: 0 0 14px;
		padding: 10px 12px 12px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		border-radius: var(--kit-radius);
	}
	header {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 8px;
		font-size: 13px;
	}
	header button {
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
	header button:hover {
		color: var(--kit-ink);
		border-color: var(--kit-accent-line);
	}
	header .help {
		width: 26px;
		padding: 0;
		justify-content: center;
	}
	.grow {
		flex: 1;
	}
	.ccols {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
		gap: 14px;
	}
	@container (max-width: 640px) {
		.ccols {
			grid-template-columns: 1fr;
		}
	}
	.ccol {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}
	.ccol h4 {
		margin: 0 0 2px;
		font: 600 10.5px/1.2 var(--kit-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--kit-faint);
	}
	.cnote {
		margin: 0;
		font-size: 11.5px;
		line-height: 1.45;
		color: var(--kit-muted);
	}
	.cnote.alert {
		color: var(--kit-warn);
	}
	.lnk {
		padding: 0;
		border: 0;
		background: none;
		color: var(--kit-ink);
		text-decoration: underline;
		font: inherit;
		cursor: pointer;
	}
	.crow {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 6px 8px;
		border: 1px solid var(--kit-border);
		background: var(--kit-surface-2);
		border-radius: 7px;
		transition:
			border-color 0.15s,
			box-shadow 0.15s;
	}
	.crow.hot {
		border-color: var(--c, var(--hot, var(--kit-accent)));
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--c, var(--hot, var(--kit-accent))) 35%, transparent);
	}
	.crow.dim {
		opacity: 0.6;
	}
	.cmain {
		display: grid;
		grid-template-columns: auto auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		color: var(--kit-ink);
		text-align: left;
		font: 12px var(--kit-sans);
		cursor: pointer;
	}
	.cmain.lb {
		grid-template-columns: auto auto minmax(0, 1fr);
		padding: 6px 8px;
		border: 1px solid var(--kit-border);
		background: var(--kit-surface-2);
	}
	.cd {
		font-family: var(--kit-mono);
		font-weight: 600;
	}
	.cd em {
		margin-left: 5px;
		font-style: normal;
		color: var(--kit-muted);
	}
	.cm {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		color: var(--kit-muted);
		font-size: 11.5px;
	}
	.cs {
		padding: 1px 7px;
		border-radius: 999px;
		font: 600 10.5px/1.5 var(--kit-mono);
		color: var(--kit-muted);
		background: var(--kit-surface-3);
	}
	.cs.used {
		color: var(--kit-ink);
		background: color-mix(in srgb, var(--c) 30%, transparent);
	}
	button:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
</style>
