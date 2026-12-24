<script>
	// Plaques imbriquées, dessinées à l'échelle (onglet « Plaques » de SlatShape, kit 0.11.0) : une carte par plaque,
	// pièces cliquables (choix partagé avec les autres vues de l'outil), poches, perçages, chute réutilisable, plaque
	// du stock à SA couleur ; zoom = nombre de plaques par ligne (boutons, ou Ctrl + molette), retenu par navigateur.
	//
	//  - `nesting` : résultat de `nestGroups` ; `heading(g)` : titre d'un groupe de matière (null = pas de titre) ;
	//  - `selection` : ids choisis ; `onpick(id, add)` (id null = rien ; `add` : Maj / Ctrl) ;
	//  - `toneOf(part)` : couleur d'une pièce (défaut : l'accent), `nameOf(part)` : son repère (défaut : l'id),
	//    `sheetTone(s, g)` : teinte de la plaque ; `titleOf(s, i)` : son nom (défaut : P1, P2…) ;
	//  - `stockTone(s)` : couleur de la plaque prise dans le stock ; `hot` : index de plaques à entourer ; `hotOffcut` :
	//    index de la plaque dont la chute est montrée ; `onstock(s)` : clic sur « du stock » (absent = simple étiquette) ;
	//  - `chosen` : mot affiché sur la plaque de `focus` (« choisie ») ; `show(i)` (bind:this) : amène une plaque à l'écran ;
	//  - snippet `overlay(pl, points)` : ce que l'outil dessine EN PLUS sur chaque pièce (gravure, lignes de pli) ;
	//    `points(polyligne)` donne l'attribut `points` à sa place sur la plaque ;
	//  - snippet `children` : entre la rangée du zoom et les plaques ;
	//  - snippet `actions(s, i)` : boutons à droite du titre (simuler, DXF…). Dessous 380 px de large, la carte ne
	//    garde que les icônes ; dessous 240 px, le schéma seul.
	//  - textes : `t` / `num` de l'outil (`len` : ses cotes avec leur unité), clés `sh.*`, `oc.label` (celles de SlatShape).
	import { Minus, Plus } from 'lucide-svelte';
	import SlotText from './SlotText.svelte';
	import { tooltip } from '../tooltip.js';
	import { motionMs } from './motion.js';
	import { applyMatrix } from '../cnc/nesting.js';

	let {
		nesting = null,
		busy = false,
		selection = [],
		focus = null,
		hot = [],
		hotOffcut = null,
		chosen = '',
		labelMin = 0,
		offcuts = false,
		storageKey = '',
		heading = () => null,
		toneOf = () => null,
		nameOf = (p) => p.id,
		sheetTone = () => null,
		titleOf = (s) => `P${s.index + 1}`,
		stockTone = () => null,
		t = (k) => k,
		num = (v, d = 0) => Number(v).toFixed(d),
		len = null,
		onpick = () => {},
		onoffcut = () => {},
		onstock = null,
		actions,
		tools,
		overlay,
		children
	} = $props();

	const sel = $derived(new Set(selection));
	const n = (v, d = 0) => num(v, d);
	// une cote de panneau (mm) : `len(mm, dernière)` de l'outil s'il a ses unités, sinon un nombre de mm
	const l = (v, last = false) => (len ? len(v, last) : num(v, 0));

	let perRow = $state('auto');
	let gridEl = $state(null);
	let gridW = $state(0);
	let cards = $state([]);
	$effect(() => {
		if (!storageKey) return;
		try {
			const v = localStorage.getItem(storageKey);
			if (v === 'auto' || (+v >= 1 && +v <= 8)) perRow = v === 'auto' ? 'auto' : +v;
		} catch {
			/* stockage bloqué */
		}
	});
	const autoCount = $derived(Math.max(1, Math.floor((gridW + 16) / (Math.min(520, gridW || 520) + 16))));
	const shown = $derived(perRow === 'auto' ? autoCount : perRow);
	function setPerRow(v) {
		perRow = v === 'auto' ? 'auto' : Math.max(1, Math.min(8, v));
		try {
			if (storageKey) localStorage.setItem(storageKey, String(perRow));
		} catch {
			/* stockage bloqué */
		}
	}
	// Ctrl + molette : moins ou plus de plaques par ligne
	$effect(() => {
		if (!gridEl) return;
		const el = gridEl;
		let acc = 0;
		const onWheel = (e) => {
			if (!e.ctrlKey && !e.metaKey) return;
			e.preventDefault();
			acc += e.deltaY;
			if (Math.abs(acc) < 60) return;
			setPerRow(shown + (acc > 0 ? 1 : -1));
			acc = 0;
		};
		el.addEventListener('wheel', onWheel, { passive: false });
		return () => el.removeEventListener('wheel', onWheel);
	});
	// plaque montrée depuis l'outil (liste, chute, simulation)
	export function show(i, block = 'nearest') {
		cards[i]?.scrollIntoView({ behavior: motionMs(1) ? 'smooth' : 'auto', block });
	}
	$effect(() => {
		if (focus != null) show(focus);
	});

	const points = (q, m, H) => q.map((p) => applyMatrix(m, p)).map(([x, y]) => `${x.toFixed(1)},${(H - y).toFixed(1)}`).join(' ');
	const at = (m, x, y, H) => {
		const [px, py] = applyMatrix(m, [x, y]);
		return { x: px, y: H - py };
	};
	const add = (e) => e.shiftKey || e.metaKey || e.ctrlKey;
</script>

<div class="kit-nest">
	<div class="zoom" role="group" aria-label={t('sh.perRow')}>
		<span class="zl">{t('sh.perRow')}</span>
		<button type="button" aria-label={t('sh.fewer')} use:tooltip={t('sh.fewer')} disabled={shown <= 1} onclick={() => setPerRow(shown - 1)}><Minus size={13} /></button>
		<span class="zv">{shown}</span>
		<button type="button" aria-label={t('sh.more')} use:tooltip={t('sh.more')} disabled={shown >= 8} onclick={() => setPerRow(shown + 1)}><Plus size={13} /></button>
		<button type="button" class="auto" class:on={perRow === 'auto'} onclick={() => setPerRow('auto')}>{t('sh.auto')}</button>
		<span class="zh">{t('sh.zoom.hint')}</span>
		{@render tools?.()}
	</div>
	{@render children?.()}
	<div class="grid" class:busy bind:this={gridEl} bind:clientWidth={gridW} style:grid-template-columns={perRow === 'auto' ? undefined : `repeat(${perRow}, minmax(0, 1fr))`}>
		{#each nesting?.sheets ?? [] as s, i (s.index)}
			{@const g = nesting.groups?.find((x) => x.key === s.group) ?? null}
			{@const title = g && g.first === s.index ? heading(g) : null}
			{#if title}<h3 class="ghead">{title}</h3>{/if}
			<figure class="card" class:sel={focus === i} class:has={s.placements.some((pl) => sel.has(pl.part.id))} class:hot={hot.includes(s.index)} style:--c={s.stock != null ? stockTone(s) : null} style:--m={sheetTone(s, g)} bind:this={cards[i]}>
				<figcaption>
					<span class="t">{titleOf(s, i)}</span>
					{#if chosen && focus === i}<span class="chosen">{chosen}</span>{/if}
					{#if s.stock != null}
						{@const tipText = t('sh.stock.tip', { w: l(s.width), h: l(s.height, true) })}
						{#if onstock}<button type="button" class="stock" use:tooltip={tipText} onclick={() => onstock(s)}><span class="sw"></span>{t('sh.stock')}</button>
						{:else}<span class="stock" use:tooltip={tipText}><span class="sw"></span>{t('sh.stock')}</span>{/if}
					{/if}
					<span class="info"><SlotText {t} k="sh.caption" vars={{ n: { roll: String(s.placements.length), n: s.placements.length }, p: { roll: n(s.utilization * 100), n: s.utilization }, c: { roll: n(s.cutLength, 1), n: s.cutLength } }} /></span>
					<span class="grow"></span>
					{@render actions?.(s, i, g)}
				</figcaption>
				<span class="tag">{titleOf(s, i)}</span>
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<svg viewBox={`0 0 ${s.width} ${s.height}`} onclick={(e) => !add(e) && onpick(null, false)}>
					<rect class="sheet" class:stk={s.stock != null} x="0" y="0" width={s.width} height={s.height} />
					{#if s.stock != null}<rect class="edge" x="0" y="0" width={s.width} height={s.height} />{/if}
					{#if s.offcut}
						{@const o = s.offcut}
						{@const label = t('oc.label', { w: l(o.w), h: l(o.h, true) })}
						{@const tall = o.h > o.w * 1.2}
						{@const fs = Math.max(14, Math.min(Math.max(o.w, o.h) / (label.length * 0.66), Math.min(o.w, o.h) / 3, 80))}
						{@const cx = o.x + o.w / 2}
						{@const cy = s.height - o.y - o.h / 2}
						<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
						<g class="off" class:opt={offcuts} class:hot={hotOffcut === s.index} onclick={(e) => (e.stopPropagation(), onoffcut(s.index))}>
							<rect x={o.x} y={s.height - o.y - o.h} width={o.w} height={o.h} />
							<text x={cx} y={cy} font-size={fs} text-anchor="middle" dominant-baseline="middle" transform={tall ? `rotate(-90 ${cx} ${cy})` : undefined}>{label}</text>
						</g>
					{/if}
					{#each s.placements as pl (pl.part.id)}
						{@const tone = toneOf(pl.part)}
						<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
						<polygon
							class="part"
							class:sel={sel.has(pl.part.id)}
							style:--p={tone}
							points={points(pl.part.outline, pl.matrix, s.height)}
							onclick={(e) => {
								e.stopPropagation();
								onpick(pl.part.id, add(e));
							}}><title>{nameOf(pl.part)}</title></polygon>
						{#each pl.part.pockets ?? [] as k, j (j)}<polygon class="pocket" style:--p={tone} points={points(k.poly, pl.matrix, s.height)} />{/each}
						{#each pl.part.inner ?? [] as q, j (j)}<polygon class="slot" points={points(q, pl.matrix, s.height)} />{/each}
						{#each pl.part.holes ?? [] as h, j (j)}
							{@const c = at(pl.matrix, h.x, h.y, s.height)}
							<circle class="hole" cx={c.x} cy={c.y} r={h.r} />
						{/each}
						{@render overlay?.(pl, (q) => points(q, pl.matrix, s.height))}
						{#if pl.part.label}
							{@const c = at(pl.matrix, pl.part.label.x, pl.part.label.y, s.height)}
							<text class="lbl" x={c.x} y={c.y} font-size={Math.max(pl.part.label.h, labelMin || s.width / 70)} text-anchor="middle" dominant-baseline="middle">{nameOf(pl.part)}</text>
						{/if}
					{/each}
				</svg>
			</figure>
		{/each}
	</div>
</div>

<style>
	.kit-nest {
		font-family: var(--kit-sans);
		color: var(--kit-ink);
	}
	.zoom {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px 6px;
		margin-bottom: 12px;
		font-size: 12px;
		color: var(--kit-muted);
	}
	.zoom button {
		display: grid;
		place-items: center;
		min-width: 28px;
		height: 26px;
		padding: 0 6px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		border-radius: var(--kit-radius);
		font: 500 11.5px var(--kit-sans);
		cursor: pointer;
	}
	.zoom button:hover:not(:disabled) {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.zoom button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.zoom .auto.on {
		border-color: var(--kit-accent-line);
		background: var(--kit-accent-soft);
		color: var(--kit-ink);
	}
	.zv {
		min-width: 22px;
		text-align: center;
		font-family: var(--kit-mono);
		color: var(--kit-ink);
	}
	.zl {
		color: var(--kit-ink-2);
	}
	.zh {
		margin-left: 6px;
		color: var(--kit-faint);
	}
	.ghead {
		grid-column: 1 / -1;
		margin: 8px 0 0;
		font: 600 13px/1.3 var(--kit-sans);
		color: var(--kit-ink-2);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(520px, 100%), 1fr));
		gap: 16px;
		align-items: start;
		transition: opacity 0.15s ease;
	}
	.grid.busy {
		opacity: 0.55;
	}
	.card {
		position: relative;
		margin: 0;
		border: 1px solid var(--kit-border);
		background: var(--kit-surface);
		border-radius: var(--kit-radius);
		overflow: hidden;
		scroll-margin-top: 16px;
		transition:
			border-color 0.15s,
			box-shadow 0.15s;
		container-type: inline-size;
	}
	.card:hover {
		border-color: var(--kit-border-2);
	}
	.card.has {
		border-color: var(--kit-accent-line);
	}
	.card.sel {
		border-color: var(--kit-accent);
		box-shadow: 0 0 0 2px var(--kit-accent-line);
	}
	.card.sel figcaption {
		background: var(--kit-accent-soft);
	}
	.card.hot {
		border-color: var(--c, var(--kit-accent));
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--c, var(--kit-accent)) 45%, transparent);
	}
	.chosen {
		padding: 2px 7px;
		border-radius: 999px;
		background: var(--kit-accent);
		color: var(--kit-accent-ink, #0b1f16);
		font: 600 10.5px/1.2 var(--kit-sans);
	}
	figcaption {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border-bottom: 1px solid var(--kit-border);
		font-size: 12px;
		color: var(--kit-muted);
	}
	.t,
	.tag {
		font-family: var(--kit-mono);
	}
	.t {
		color: var(--kit-ink);
		font-size: 12.5px;
	}
	.info {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.grow {
		flex: 1;
	}
	.tag {
		display: none;
		position: absolute;
		left: 6px;
		top: 4px;
		z-index: 1;
		padding: 1px 5px;
		border-radius: 4px;
		background: color-mix(in srgb, var(--kit-surface) 85%, transparent);
		font-size: 10.5px;
		pointer-events: none;
	}
	.stock {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 2px 7px;
		border-radius: 999px;
		border: 1px solid var(--kit-border-2);
		font: 600 10.5px/1.2 var(--kit-sans);
		color: var(--kit-ink-2);
	}
	button.stock {
		background: none;
		cursor: pointer;
	}
	button.stock:hover {
		border-color: var(--c, var(--kit-faint));
	}
	.stock .sw {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--c, #8fb0c9);
	}
	/* boutons du snippet `actions` : même dessin dans tous les outils */
	.card :global(.kit-dl) {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 24px;
		padding: 0 8px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		border-radius: 4px;
		font: 500 11.5px/1 var(--kit-sans);
		cursor: pointer;
	}
	.card :global(.kit-dl:hover) {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.card :global(.kit-dl:disabled) {
		opacity: 0.45;
		cursor: default;
	}
	.card :global(.kit-dl.sim) {
		border-color: var(--kit-accent-line);
		background: var(--kit-accent-soft);
		color: var(--kit-ink);
	}
	figure svg {
		display: block;
		width: 100%;
		height: auto;
		padding: 8px;
		box-sizing: border-box;
	}
	figcaption :global(svg) {
		display: inline-block;
		width: auto;
		padding: 0;
	}
	.sheet {
		fill: color-mix(in srgb, var(--m, #c9a57c) 16%, var(--kit-surface-2));
		stroke: var(--kit-border-2);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	/* plaque du stock : teintée de la couleur de sa ligne */
	.sheet.stk {
		fill: color-mix(in srgb, var(--c, #8fb0c9) 12%, var(--kit-surface-2));
	}
	.edge {
		fill: none;
		stroke: var(--c, #8fb0c9);
		stroke-width: 3;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}
	.part {
		fill: color-mix(in srgb, var(--p, var(--kit-accent)) 22%, transparent);
		stroke: var(--p, var(--kit-accent));
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
		cursor: pointer;
	}
	.part:hover {
		fill: color-mix(in srgb, var(--p, var(--kit-accent)) 40%, transparent);
	}
	.part.sel {
		fill: color-mix(in srgb, var(--p, var(--kit-accent)) 60%, transparent);
		stroke-width: 2.5;
	}
	.pocket {
		fill: color-mix(in srgb, var(--kit-bg) 45%, transparent);
		stroke: var(--p, var(--kit-accent));
		stroke-width: 0.7;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}
	/* contours intérieurs : magenta, la couleur de leur couche DXF (DECOUPE_INT) */
	.slot {
		fill: var(--kit-bg);
		stroke: #c026d3;
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}
	.hole {
		fill: var(--kit-bg);
		stroke: var(--kit-warn);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}
	.lbl {
		fill: var(--kit-ink);
		font-family: var(--kit-mono);
		pointer-events: none;
	}
	.off {
		cursor: pointer;
	}
	.off rect {
		fill: color-mix(in srgb, var(--kit-ink) 4%, transparent);
		stroke: var(--kit-muted);
		stroke-width: 1;
		stroke-dasharray: 6 4;
		vector-effect: non-scaling-stroke;
	}
	.off.opt rect {
		stroke: var(--kit-accent);
		fill: color-mix(in srgb, var(--kit-accent) 7%, transparent);
	}
	.off.hot rect {
		stroke: var(--kit-accent);
		stroke-width: 2.5;
		fill: color-mix(in srgb, var(--kit-accent) 16%, transparent);
	}
	.off text {
		fill: var(--kit-muted);
		font-family: var(--kit-mono);
		pointer-events: none;
	}
	@container (max-width: 400px) {
		.info,
		.card :global(.kit-dl .bt) {
			display: none;
		}
	}
	@container (max-width: 240px) {
		figcaption {
			display: none;
		}
		.tag {
			display: block;
		}
		figure svg {
			padding: 4px;
		}
	}
</style>
