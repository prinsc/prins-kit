<script>
	// Écran « Panneaux en stock » : chutes et panneaux déjà achetés, que les imbrications remplissent AVANT les neufs.
	// Chaque ligne est DESSINÉE à l'échelle (format, quantité, matière, combien ce projet en prend), une fiche à droite
	// la règle : cotes, matière, épaisseur, utilisation (auto, en priorité, de côté). Origine : SlatShape (2026-11-25),
	// kit 0.11.0.
	//
	// Le composant ne garde rien : `list` (lignes de `normStock`) et `onchange(list)`. L'outil dit ce que le projet en
	// fait : `usedOf(ligne, i)` → { n, sheets: [1, 3], mine } (`mine` : chute laissée par CE projet, jamais resservie).
	//  - `useStock` (bindable) : le projet se sert du stock ; `where` : où le stock est gardé (texte), ou snippet `status`
	//    (état de l'enregistrement dans le compte) ; `texts` / `locale` : infobulles et nombres des champs (`NumField`) ;
	//  - `materials` : ids proposés ; `mat` : matière d'une nouvelle ligne ; `colorOf(i)` : couleur de la ligne ;
	//  - `infoOf(id)` : { finish, sheets } d'une matière (défaut : le catalogue du kit) ; `nameOf(k)` : nom du panneau k ;
	//  - textes : `t` / `num` de l'outil, clés `stk.*`, `mat.*`, `mp.close`.
	import { X, Plus, Copy, Trash2, Layers } from 'lucide-svelte';
	import { scale } from 'svelte/transition';
	import Switch from './Switch.svelte';
	import Seg from './Seg.svelte';
	import Select from './Select.svelte';
	import NumField from './NumField.svelte';
	import { pop, veil, motionMs } from './motion.js';
	import { swatch } from './swatches.js';
	import { MATERIALS, materialById } from '../cnc/materials.js';
	import { patchLine } from '../cnc/stock.js';

	let {
		open = $bindable(false),
		list = [],
		useStock = $bindable(true),
		materials = null,
		mat = '',
		where = '',
		status,
		texts = {},
		locale = 'fr-BE',
		infoOf = materialById,
		nameOf = (k) => `P${k}`,
		usedOf = () => ({ n: 0, sheets: [], mine: false }),
		colorOf = () => 'var(--kit-accent)',
		t = (k) => k,
		num = (v, d = 0) => Number(v).toFixed(d),
		onchange = () => {}
	} = $props();

	let selI = $state(0);
	const sel = $derived(list[selI] ?? null);
	const isOffcut = (e) => !!(e.src || e.note);
	let filter = $state('all');
	const shown = $derived(list.map((e, i) => ({ e, i })).filter(({ e }) => filter === 'all' || (filter === 'offcut') === isOffcut(e)));
	const nOff = $derived(list.filter(isOffcut).length);
	const dateOf = (at) => (at ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(at)) : '');
	const USES = $derived(['auto', 'first', 'off'].map((v) => ({ value: v, label: t(`stk.use.${v}`) })));
	// dessin coté de la ligne choisie (220 × 110 au plus)
	const plan = $derived.by(() => {
		if (!sel) return null;
		const L = Math.max(sel.w, sel.h);
		const S = Math.min(sel.w, sel.h);
		const k = Math.min(220 / L, 110 / S);
		return { w: L * k, h: S * k, L, S };
	});
	const total = $derived(list.reduce((a, e) => a + e.n, 0));
	const area = $derived(list.reduce((a, e) => a + (e.w * e.h * e.n) / 1e6, 0));
	const maxSide = $derived(Math.max(1, ...list.map((e) => Math.max(e.w, e.h))));
	const matOptions = $derived([
		{ value: '', label: t('stk.any') },
		...(materials ?? MATERIALS.map((m) => m.id)).map((m) => ({ value: m, label: t(`mat.${m}`), swatch: swatch(infoOf(m).finish) }))
	]);
	// formats vendus dans cette matière, un clic les prend
	const presets = $derived(sel ? infoOf(sel.mat || mat || 'mdf').sheets.map((f) => f.split('x').map(Number)) : []);

	const edit = (patch) => onchange(patchLine(list, selI, patch));
	// le rang est lu AVANT `onchange` : `list` est déjà la nouvelle liste juste après
	function add() {
		const i = list.length;
		onchange([...list, { w: 1220, h: 600, n: 1, mat, t: 0, at: Date.now() }]);
		filter = 'all';
		selI = i;
	}
	function dup(i) {
		const { src: _s, note: _n, ...e } = list[i];
		onchange([...list.slice(0, i + 1), { ...e, at: Date.now() }, ...list.slice(i + 1)]);
		selI = i + 1;
	}
	function del(i) {
		const last = list.length - 2;
		onchange(list.filter((_, k) => k !== i));
		selI = Math.max(0, Math.min(i, last));
	}
	const fmt = (e) => `${num(e.w)} × ${num(e.h)}`;
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && open && (open = false)} />

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="scrim" transition:veil onclick={() => (open = false)}>
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="box" transition:pop={{ y: 10, start: 0.96, duration: 200 }} role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="stk-t" onclick={(e) => e.stopPropagation()}>
			<header>
				<div class="ht">
					<h2 id="stk-t">{t('stk.title')}</h2>
					<p>{t('stk.sum', { n: total, l: list.length, a: num(area, 1) })}</p>
				</div>
				{#if status}{@render status()}{:else if where}<span class="where">{where}</span>{/if}
				<div class="use"><Switch label={t('stk.use')} bind:checked={useStock} /></div>
				<button type="button" class="x" aria-label={t('mp.close')} onclick={() => (open = false)}><X size={15} /></button>
			</header>
			<div class="body">
				<div class="grid" role="listbox" aria-label={t('stk.title')}>
					{#if list.length}
						<div class="filt">
							<Seg
								size="sm"
								bind:value={filter}
								label={t('stk.filter')}
								options={[
									{ value: 'all', label: `${t('stk.f.all')} · ${list.length}` },
									{ value: 'offcut', label: `${t('stk.f.offcut')} · ${nOff}` },
									{ value: 'sheet', label: `${t('stk.f.sheet')} · ${list.length - nOff}` }
								]}
							/>
						</div>
					{/if}
					{#each shown as { e, i } (i)}
						{@const u = usedOf(e, i)}
						<!-- svelte-ignore a11y_click_events_have_key_events -->
						<div role="option" tabindex="0" aria-selected={selI === i} class="card" class:on={selI === i} onclick={() => (selI = i)} in:scale={{ start: 0.9, duration: motionMs(180) }}>
							<div class="draw">
								<!-- à l'échelle du plus grand panneau du stock -->
								<span class="sheet" style:width={`${(Math.max(e.w, e.h) / maxSide) * 100}%`} style:aspect-ratio={`${Math.max(e.w, e.h)} / ${Math.min(e.w, e.h)}`} style:background={e.mat ? swatch(infoOf(e.mat).finish) : undefined}>
									{#if e.n > 1}<span class="qty mono">× {e.n}</span>{/if}
								</span>
							</div>
							<span class="nm mono"><span class="dot" style:background={colorOf(i)}></span>{fmt(e)} mm{#if e.use === 'first'}<span class="tag first">{t('stk.use.first')}</span>{:else if e.use === 'off'}<span class="tag off">{t('stk.use.off')}</span>{/if}</span>
							<span class="meta">{e.mat ? t(`mat.${e.mat}`) : t('stk.anyMat')}{e.t ? ` · ${num(e.t, 1)} mm` : ''}</span>
							{#if e.note}<span class="note">{e.note}</span>{/if}
							<span class="bar" class:mine={u.mine} class:off={e.use === 'off'}>
								{#if u.mine}
									{t('stk.mine')}
								{:else}
									<span class="fill" style:width={`${e.n ? (Math.min(u.n, e.n) / e.n) * 100 : 0}%`}></span>
									<em>{t('stk.used', { u: u.n, n: e.n })}</em>
								{/if}
							</span>
						</div>
					{/each}
					<button type="button" class="card add" onclick={add}><Plus size={18} /><span>{t('stk.add')}</span></button>
				</div>
				<aside class="side">
					{#if sel}
						{@const u = usedOf(sel, selI)}
						<h3 class="mono"><span class="dot" style:background={colorOf(selI)}></span>{fmt(sel)} mm</h3>
						{#if plan}
							<svg class="plan" viewBox="-34 -8 {plan.w + 44} {plan.h + 34}" style:max-width="{plan.w + 44}px" style:--hot={colorOf(selI)} aria-hidden="true">
								<rect x="0" y="0" width={plan.w} height={plan.h} rx="2" fill={colorOf(selI)} fill-opacity="0.16" stroke={colorOf(selI)} stroke-width="2" />
								<line x1="0" y1={plan.h + 12} x2={plan.w} y2={plan.h + 12} class="cote" />
								<line x1="0" y1={plan.h + 7} x2="0" y2={plan.h + 17} class="cote" />
								<line x1={plan.w} y1={plan.h + 7} x2={plan.w} y2={plan.h + 17} class="cote" />
								<text x={plan.w / 2} y={plan.h + 24} class="ct">{num(plan.L)}</text>
								<line x1="-12" y1="0" x2="-12" y2={plan.h} class="cote" />
								<line x1="-17" y1="0" x2="-7" y2="0" class="cote" />
								<line x1="-17" y1={plan.h} x2="-7" y2={plan.h} class="cote" />
								<text x="-16" y={plan.h / 2} class="ct" transform="rotate(-90 -16 {plan.h / 2})">{num(plan.S)}</text>
							</svg>
						{/if}
						<dl class="facts">
							<div><dt>{t('stk.d.origin')}</dt><dd>{sel.note || (isOffcut(sel) ? t('stk.d.offcut') : t('stk.d.bought'))}</dd></div>
							{#if sel.at}<div><dt>{t('stk.d.at')}</dt><dd>{dateOf(sel.at)}</dd></div>{/if}
							<div><dt>{t('stk.d.area')}</dt><dd class="mono">{num((sel.w * sel.h) / 1e6, 2)} m²{#if sel.n > 1}&nbsp;× {sel.n}{/if}</dd></div>
							<div><dt>{t('stk.d.here')}</dt><dd>{#if u.mine}{t('stk.mine')}{:else if sel.use === 'off'}{t('stk.d.offNow')}{:else if u.n}{t('stk.d.on', { s: u.sheets.map(nameOf).join(', ') })}{:else if !useStock}{t('stk.d.useOff')}{:else}{t('stk.d.none')}{/if}</dd></div>
						</dl>
						<div class="usage">
							<span class="lbl">{t('stk.use.l')}</span>
							<Seg size="sm" value={sel.use ?? 'auto'} options={USES} label={t('stk.use.l')} onchange={(v) => edit({ use: v === 'auto' ? undefined : v })} />
							<p class="uh">{t(`stk.use.${sel.use ?? 'auto'}.h`)}</p>
							{#if sel.use === 'first' && !u.n && !u.mine && useStock}<p class="uh warn">{t('stk.use.firstNone')}</p>{/if}
						</div>
						<NumField {locale} {texts} label={t('stk.wL')} value={sel.w} suffix="mm" min={100} max={3660} hardMin={50} hardMax={10000} step={10} onchange={(v) => edit({ w: v })} />
						<NumField {locale} {texts} label={t('stk.hL')} value={sel.h} suffix="mm" min={100} max={2070} hardMin={50} hardMax={10000} step={10} onchange={(v) => edit({ h: v })} />
						<NumField {locale} {texts} label={t('stk.qtyL')} value={sel.n} min={1} max={20} hardMin={0} hardMax={999} step={1} onchange={(v) => edit({ n: v })} />
						<NumField {locale} {texts} label={t('stk.tL')} hint={t('stk.t.hint')} value={sel.t} suffix="mm" min={0} max={40} hardMin={0} hardMax={200} step={1} decimals={1} format={(v) => num(v, Number.isInteger(v) ? 0 : 1)} onchange={(v) => edit({ t: v })} />
						<div class="row"><span class="lbl">{t('stk.mat')}</span><Select value={sel.mat} options={matOptions} label={t('stk.mat')} onchange={(v) => edit({ mat: v })} /></div>
						<p class="lbl2"><Layers size={11} /> {t('stk.formats')}</p>
						<div class="chips">
							{#each presets as [w, h] (`${w}x${h}`)}
								<button type="button" class="chip mono" class:on={sel.w === w && sel.h === h} onclick={() => edit({ w, h })}>{num(w)} × {num(h)}</button>
							{/each}
						</div>
						<div class="acts">
							<button type="button" class="ghost" onclick={() => dup(selI)}><Copy size={13} /> {t('stk.dup')}</button>
							<button type="button" class="ghost" onclick={() => del(selI)}><Trash2 size={13} /> {t('stk.del')}</button>
						</div>
					{:else}
						<p class="empty">{t('stk.empty')}</p>
					{/if}
					<p class="hint">{t('stk.hint')}</p>
				</aside>
			</div>
		</div>
	</div>
{/if}

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 85;
		display: grid;
		place-items: center;
		padding: 16px;
		background: rgba(0, 0, 0, 0.6);
		backdrop-filter: blur(3px);
	}
	.box {
		display: flex;
		flex-direction: column;
		width: min(1100px, 100%);
		height: min(760px, calc(100dvh - 32px));
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		border-radius: 10px;
		box-shadow: var(--kit-shadow);
		overflow: hidden;
		font-family: var(--kit-sans);
		color: var(--kit-ink);
	}
	header {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px 14px 12px 20px;
		border-bottom: 1px solid var(--kit-border);
	}
	.where {
		font: 12px var(--kit-sans);
		color: var(--kit-muted);
	}
	.ht {
		flex: 1;
		min-width: 0;
	}
	h2 {
		margin: 0;
		font: 600 17px/1.2 var(--kit-sans);
	}
	header p {
		margin: 4px 0 0;
		font: 12px var(--kit-mono);
		color: var(--kit-muted);
	}
	.use {
		min-width: 230px;
	}
	.x {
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
	.x:hover {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 300px;
		min-height: 0;
		flex: 1;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
		align-content: start;
		gap: 10px;
		padding: 14px;
		overflow-y: auto;
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 8px 8px 9px;
		border: 1px solid var(--kit-border);
		background: var(--kit-surface-2);
		border-radius: 8px;
		cursor: pointer;
		text-align: left;
		color: var(--kit-ink);
		transition: border-color 0.15s;
	}
	.card:hover {
		border-color: var(--kit-faint);
	}
	.card.on {
		border-color: var(--kit-accent);
		box-shadow: 0 0 0 2px var(--kit-accent-soft-strong);
	}
	.draw {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 92px;
		padding: 6px;
		border-radius: 6px;
		background: color-mix(in srgb, var(--kit-bg) 70%, transparent);
	}
	.sheet {
		position: relative;
		max-height: 100%;
		min-width: 24px;
		border-radius: 2px;
		background: #b48d66;
		box-shadow:
			0 1px 0 rgba(255, 255, 255, 0.25) inset,
			0 3px 8px -4px rgba(0, 0, 0, 0.5);
	}
	.qty {
		position: absolute;
		top: 3px;
		right: 4px;
		padding: 1px 5px;
		border-radius: 8px;
		background: rgba(0, 0, 0, 0.55);
		color: #fff;
		font-size: 10.5px;
	}
	.nm {
		font-size: 12.5px;
		font-weight: 600;
	}
	.meta,
	.note {
		font-size: 11.5px;
		color: var(--kit-muted);
	}
	.note {
		font-style: italic;
	}
	.bar {
		position: relative;
		display: block;
		height: 18px;
		margin-top: 2px;
		border-radius: 9px;
		background: var(--kit-surface-3);
		overflow: hidden;
		font-size: 10.5px;
		line-height: 18px;
		text-align: center;
		color: var(--kit-muted);
	}
	.bar.mine {
		color: var(--kit-ink-2);
	}
	.fill {
		position: absolute;
		inset: 0 auto 0 0;
		background: color-mix(in srgb, var(--hot, var(--kit-accent)) 45%, transparent);
		transition: width 0.3s;
	}
	.bar em {
		position: relative;
		font-style: normal;
	}
	.filt {
		grid-column: 1 / -1;
		display: flex;
	}
	.dot {
		display: inline-block;
		width: 9px;
		height: 9px;
		margin-right: 6px;
		border-radius: 50%;
		vertical-align: 0;
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
	}
	.tag {
		margin-left: 6px;
		padding: 1px 6px;
		border-radius: 8px;
		font: 600 10px/1.5 var(--kit-sans);
		vertical-align: 1px;
	}
	.tag.first {
		background: var(--kit-accent-soft);
		color: var(--kit-ink);
		border: 1px solid var(--kit-accent-line);
	}
	.tag.off {
		background: var(--kit-surface-3);
		color: var(--kit-muted);
	}
	.bar.off {
		opacity: 0.5;
	}
	.plan {
		width: 100%;
		height: auto;
		margin: 2px 0 4px;
		overflow: visible;
	}
	.plan .cote {
		stroke: var(--hot, var(--kit-accent));
		stroke-width: 1;
	}
	.plan .ct {
		fill: var(--hot, var(--kit-accent));
		font: 600 10px var(--kit-mono);
		text-anchor: middle;
		dominant-baseline: middle;
	}
	.facts {
		display: grid;
		gap: 4px;
		margin: 0 0 4px;
	}
	.facts div {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		font-size: 12px;
	}
	.facts dt {
		color: var(--kit-muted);
	}
	.facts dd {
		margin: 0;
		text-align: right;
	}
	.usage {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 8px 0 6px;
		border-top: 1px solid var(--kit-border);
		border-bottom: 1px solid var(--kit-border);
		margin-bottom: 4px;
	}
	.uh {
		margin: 0;
		font-size: 11.5px;
		line-height: 1.45;
		color: var(--kit-muted);
	}
	.uh.warn {
		color: var(--kit-warn);
	}
	.card.add {
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 160px;
		border-style: dashed;
		color: var(--kit-muted);
		font: 500 12.5px var(--kit-sans);
	}
	.card.add:hover {
		color: var(--kit-ink);
		border-color: var(--kit-accent);
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 14px 16px;
		border-left: 1px solid var(--kit-border);
		overflow-y: auto;
	}
	.mono {
		font-family: var(--kit-mono);
	}
	h3 {
		margin: 0 0 4px;
		font-size: 15px;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
		align-items: center;
		gap: 10px;
	}
	.lbl {
		color: var(--kit-ink-2);
		font-size: 12.5px;
	}
	.lbl2 {
		display: flex;
		align-items: center;
		gap: 5px;
		margin: 6px 0 0;
		font: 600 11px var(--kit-sans);
		color: var(--kit-muted);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}
	.chip {
		height: 26px;
		padding: 0 9px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		border-radius: 13px;
		font-size: 11.5px;
		cursor: pointer;
	}
	.chip.on {
		border-color: var(--kit-accent);
		background: var(--kit-accent-soft);
		color: var(--kit-ink);
	}
	.acts {
		display: flex;
		gap: 6px;
		margin-top: 6px;
	}
	.ghost {
		flex: 1;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
		height: 30px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		border-radius: var(--kit-radius);
		font: 500 12px var(--kit-sans);
		cursor: pointer;
	}
	.empty,
	.hint {
		margin: 0;
		font: 12px/1.45 var(--kit-sans);
		color: var(--kit-muted);
	}
	.hint {
		margin-top: auto;
		padding-top: 10px;
	}
	@media (max-width: 860px) {
		.body {
			grid-template-columns: 1fr;
			overflow-y: auto;
		}
		.side {
			border-left: 0;
			border-top: 1px solid var(--kit-border);
		}
		.use {
			min-width: 0;
		}
	}
</style>
