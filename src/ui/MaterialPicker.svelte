<script>
	// Écran « Matières » commun aux outils (origine : SlatShape, 2026-11-24 ; kit 0.11.0) : familles à gauche, cartes au
	// centre (photo, sinon la pastille de la finition), fiche à droite (épaisseurs vendues, formats, découpe, densité,
	// feu, poids, prix). Cliquer une carte montre sa fiche ; « Choisir » (ou un double-clic) la prend. L'écran reste
	// ouvert : on compare, on choisit aussi la matière des autres pièces ; Échap ou ✕ le ferme.
	//
	// Le composant ne décide RIEN : il montre et appelle. L'outil dit ce qui est en place (`current`, `thickness`,
	// `format`, `process`) et applique les choix (`onchoose`, `onthickness`, `onformat`, `onprocess`, `onsame`).
	//  - `targets` : [{ value, label, choose }] pièces à régler (`choose` = texte du bouton) ; `target` (bindable) ;
	//  - `materials` : ids proposés (défaut : toutes) ; `bar` : pièce en barre (main courante…), ni épaisseur ni format ;
	//  - `same` : « comme … » (bouton qui remet la matière de référence), '' = pas de bouton ;
	//  - `pro` faux : poids et prix floutés, clic → `onlocked` ; `prices` : tableau modifié { id: { ép: €/m² } } ;
	//  - textes : `t(clé, variables)` et `num(valeur, décimales)` de l'outil, clés `mp.*`, `mat.*`, `matd.*`, `fam.*`,
	//    `proc.*`, `mach.speed` (celles de SlatShape).
	import { X, Search, Flame, CloudSun, Check, Scissors } from 'lucide-svelte';
	import { flip } from 'svelte/animate';
	import { scale } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Seg from './Seg.svelte';
	import ProMark from './ProMark.svelte';
	import { tooltip } from '../tooltip.js';
	import { pop, veil, motionMs } from './motion.js';
	import { swatch } from './swatches.js';
	import { materialPhoto } from './materialPhotos.js';
	import { MATERIALS, FAMILIES, materialById, fireClass, fireMeets, pricePerM2, kgPerM2, thicknessesOf, nearestThickness, cutSpeed, isMetal } from '../cnc/materials.js';

	let {
		open = $bindable(false),
		targets = [],
		target = $bindable(''),
		current = '',
		thickness = 18,
		bar = false,
		materials = null,
		format = '',
		process = '',
		same = '',
		note = '',
		pro = true,
		prices = null,
		t = (k) => k,
		num = (v, d = 0) => Number(v).toFixed(d),
		onchoose = () => {},
		onsame = () => {},
		onthickness = () => {},
		onformat = () => {},
		onprocess = null,
		onlocked = () => {}
	} = $props();

	let fam = $state('all');
	let q = $state('');
	let fFire = $state(false);
	let fExt = $state(false);
	let picked = $state(null);

	const list = $derived(materials ? MATERIALS.filter((m) => materials.includes(m.id)) : MATERIALS);
	const families = $derived(FAMILIES.filter((f) => list.some((m) => m.family === f)));
	// fiche affichée : celle qu'on a cliquée, sinon la matière en place
	const sel = $derived(materialById(picked ?? (current || list[0]?.id)));
	// rouvert, ou autre pièce à régler : la fiche revient à la matière en place
	$effect(() => {
		target;
		if (open) picked = null;
	});
	// …et la grille la montre (elle peut être tout en bas)
	let grid = $state(null);
	$effect(() => {
		target;
		if (!open || !grid) return;
		const el = grid.querySelector('.card.on');
		if (el) grid.scrollTop = Math.max(0, el.offsetTop - (grid.clientHeight - el.offsetHeight) / 2);
	});
	$effect(() => {
		if (fam !== 'all' && !families.includes(fam)) fam = 'all';
	});

	const fold = (s) =>
		String(s)
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase();
	const tFor = (id) => (bar ? 30 : nearestThickness(id, thickness));
	const shown = $derived.by(() => {
		const needle = fold(q.trim());
		return list.filter((m) => {
			if (fam !== 'all' && m.family !== fam) return false;
			if (fFire && !fireMeets(fireClass(m.id, tFor(m.id)), 'B-s2,d0')) return false;
			if (fExt && !m.ext) return false;
			if (!needle) return true;
			return fold(`${t(`mat.${m.id}`)} ${t(`matd.${m.id}`)} ${t(`fam.${m.family}`)} ${m.id}`).includes(needle);
		});
	});
	const count = (f) => (f === 'all' ? list.length : list.filter((m) => m.family === f).length);
	const n1 = (v) => num(v, v < 10 && !Number.isInteger(v) ? 1 : 0);
	const selT = $derived(tFor(sel.id));
	const chooseLabel = $derived(targets.find((x) => x.value === target)?.choose ?? t('mp.choose'));
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && open && (open = false)} />

{#snippet picture(id, finish, lazy)}
	{#if materialPhoto(id)}<img src={materialPhoto(id)} alt="" loading={lazy ? 'lazy' : undefined} />{/if}
{/snippet}

{#snippet value(text)}
	{#if pro}{text}{:else}<button type="button" class="locked" onclick={onlocked} aria-label={t('mp.locked')} use:tooltip={t('mp.locked')}><ProMark deco />{text}</button>{/if}
{/snippet}

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="scrim" transition:veil onclick={() => (open = false)}>
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="box" transition:pop={{ y: 10, start: 0.96, duration: 200 }} role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="mp-t" onclick={(e) => e.stopPropagation()}>
			<header>
				<div class="ht">
					<h2 id="mp-t">{t('mp.title')}</h2>
					<p>{t('mp.sub', { n: list.length, f: families.length })}</p>
				</div>
				{#if targets.length > 1}
					<div class="for">
						<span>{t('mp.for')}</span>
						<Seg size="sm" options={targets.map(({ value, label }) => ({ value, label }))} bind:value={target} label={t('mp.for')} />
					</div>
				{/if}
				<button type="button" class="x" aria-label={t('mp.close')} onclick={() => (open = false)}><X size={15} /></button>
			</header>
			<div class="body">
				<nav class="fams" aria-label={t('mp.title')}>
					<label class="search">
						<Search size={13} />
						<input type="search" bind:value={q} placeholder={t('mp.search')} aria-label={t('mp.search')} />
					</label>
					{#each ['all', ...families] as f (f)}
						<button type="button" class="fam" class:on={fam === f} onclick={() => (fam = f)}>
							<span>{f === 'all' ? t('mp.all') : t(`fam.${f}`)}</span>
							<em class="mono">{count(f)}</em>
						</button>
					{/each}
					<div class="filters">
						<button type="button" class="chip" class:on={fFire} aria-pressed={fFire} onclick={() => (fFire = !fFire)}><Flame size={12} /> {t('mp.f.fire')}</button>
						<button type="button" class="chip" class:on={fExt} aria-pressed={fExt} onclick={() => (fExt = !fExt)}><CloudSun size={12} /> {t('mp.f.ext')}</button>
					</div>
				</nav>
				<div class="grid" role="listbox" aria-label={t('mp.title')} bind:this={grid}>
					<!-- filtrer : les cartes glissent à leur nouvelle place (FLIP), entrent en échelle, sortent en fondu. La carte
					     qui part est sortie du flux par Svelte (position absolue + translate) : la grille est `relative` et la
					     carte n'anime jamais `transform` en CSS (sinon la compensation glisse) -->
					{#each shown as m (m.id)}
						<button type="button" role="option" aria-selected={sel.id === m.id} class="card" class:on={sel.id === m.id} onclick={() => (picked = m.id)} ondblclick={() => onchoose(m.id, nearestThickness(m.id, thickness))} animate:flip={{ duration: motionMs(300), easing: cubicOut }} in:scale={{ start: 0.9, opacity: 0, duration: motionMs(240), delay: motionMs(90), easing: cubicOut }} out:scale={{ start: 0.92, opacity: 0, duration: motionMs(120) }}>
							<span class="ph" class:photo={!!materialPhoto(m.id)} style:background={materialPhoto(m.id) ? null : swatch(m.finish)}>
								{@render picture(m.id, m.finish, true)}
								{#if current === m.id}<span class="cur"><Check size={11} /> {t('mp.current')}</span>{/if}
							</span>
							<span class="nm">{t(`mat.${m.id}`)}</span>
							<span class="meta mono">{t(`fam.${m.family}`)} · {fireClass(m.id, tFor(m.id))}</span>
						</button>
					{:else}
						<p class="none">{t('mp.none')}</p>
					{/each}
				</div>
				<aside class="sheet">
					<div class="big" class:photo={!!materialPhoto(sel.id)} style:background={materialPhoto(sel.id) ? null : swatch(sel.finish)}>
						{@render picture(sel.id, sel.finish, false)}
					</div>
					<h3>{t(`mat.${sel.id}`)}</h3>
					<p class="desc">{t(`matd.${sel.id}`)}</p>
					{#if isMetal(sel.id) && !bar}<p class="metal">{t('mp.metal')}</p>{/if}
					<dl>
						<div><dt>{t('mp.density')}</dt><dd>{t('mp.density.v', { d: num(sel.density) })}</dd></div>
						<div><dt>{t('mp.fire', { t: n1(selT) })}</dt><dd>{fireClass(sel.id, selT)}</dd></div>
						{#if !bar}
							<div><dt>{t('mp.weight', { t: n1(selT) })}</dt><dd>{@render value(t('mp.weight.v', { w: num(kgPerM2(sel.id, selT), 1) }))}</dd></div>
							<div><dt>{t('mp.price', { t: n1(selT) })}</dt><dd>{@render value(t('mp.price.v', { p: num(pricePerM2(sel.id, selT, prices), 1) }))}</dd></div>
						{/if}
						<div><dt>{t('mp.ext')}</dt><dd>{sel.ext ? t('mp.yes') : t('mp.no')}</dd></div>
					</dl>
					{#if !bar}
						<p class="lbl">{t('mp.thick')}</p>
						<div class="chips">
							{#each thicknessesOf(sel.id) as th (th)}
								<button type="button" class="chip mono" class:on={Math.abs(th - thickness) < 0.01 && current === sel.id} use:tooltip={t('mp.thick.tip', { t: n1(th) })} onclick={() => (current === sel.id ? onthickness(th) : onchoose(sel.id, th))}>{n1(th)}</button>
							{/each}
						</div>
						<p class="lbl">{t('mp.formats')}</p>
						<div class="chips">
							{#each sel.sheets as f (f)}
								<button type="button" class="chip mono" class:on={current === sel.id && f === format} use:tooltip={t('mp.formats.tip', { f: f.replace('x', ' × ') })} onclick={() => onformat(sel.id, ...f.split('x').map(Number))}>{f.replace('x', ' × ')}</button>
							{/each}
						</div>
						<p class="lbl"><Scissors size={11} /> {t('mp.process')}</p>
						<div class="chips">
							{#each sel.process as p, i (p)}
								{#if onprocess}
									<button type="button" class="chip" class:on={process === p} use:tooltip={`${t(`proc.${p}.tip`)} ${t('mach.speed', { v: num(cutSpeed(sel.id, p, selT)), m: t(`mat.${sel.id}`), t: n1(selT) })}`} onclick={() => onprocess(p)}>{t(`proc.${p}`)}</button>
								{:else}
									<span class="chip still" class:on={i === 0} use:tooltip={t(`proc.${p}.tip`)}>{t(`proc.${p}`)}</span>
								{/if}
							{/each}
						</div>
					{/if}
					<div class="go">
						<button type="button" class="primary" disabled={current === sel.id} onclick={() => onchoose(sel.id, nearestThickness(sel.id, thickness))}>{chooseLabel}</button>
						{#if same}<button type="button" class="ghost" onclick={onsame}>{same}</button>{/if}
						{#if note}<p class="note" role="status">{note}</p>{/if}
					</div>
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
		width: min(1180px, 100%);
		height: min(800px, calc(100dvh - 32px));
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		color: var(--kit-ink);
		font-family: var(--kit-sans);
		border-radius: 10px;
		box-shadow: var(--kit-shadow);
		overflow: hidden;
	}
	header {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px 14px 12px 20px;
		border-bottom: 1px solid var(--kit-border);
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
	.for {
		flex-wrap: wrap;
		justify-content: flex-end;
		display: flex;
		align-items: center;
		gap: 8px;
		font: 12px var(--kit-sans);
		color: var(--kit-muted);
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
		grid-template-columns: 210px minmax(0, 1fr) 320px;
		min-height: 0;
		flex: 1;
	}
	.fams {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 10px;
		border-right: 1px solid var(--kit-border);
		overflow-y: auto;
	}
	.search {
		display: flex;
		align-items: center;
		gap: 6px;
		height: 30px;
		padding: 0 8px;
		margin-bottom: 8px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		border-radius: var(--kit-radius);
		color: var(--kit-muted);
	}
	.search input {
		flex: 1;
		min-width: 0;
		border: 0;
		background: none;
		color: var(--kit-ink);
		font: 12.5px var(--kit-sans);
		outline: none;
	}
	.fam {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		height: 30px;
		padding: 0 10px;
		border: 1px solid transparent;
		background: none;
		color: var(--kit-ink-2);
		font: 500 12.5px var(--kit-sans);
		border-radius: 6px;
		cursor: pointer;
		text-align: left;
	}
	.fam em {
		font-style: normal;
		font-size: 11px;
		color: var(--kit-faint);
	}
	.fam:hover {
		background: var(--kit-surface-2);
	}
	.fam.on {
		background: var(--kit-accent-soft);
		border-color: var(--kit-accent-line);
		color: var(--kit-ink);
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 12px;
		padding-top: 10px;
		border-top: 1px solid var(--kit-border);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 26px;
		padding: 0 9px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		font: 500 11.5px var(--kit-sans);
		border-radius: 13px;
		cursor: pointer;
	}
	.chip.mono {
		font-family: var(--kit-mono);
	}
	.chip.still {
		cursor: default;
	}
	.chip:hover {
		border-color: var(--kit-faint);
		color: var(--kit-ink);
	}
	.chip.on {
		border-color: var(--kit-accent);
		background: var(--kit-accent-soft);
		color: var(--kit-ink);
	}
	.grid {
		position: relative;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		align-content: start;
		gap: 10px;
		padding: 12px;
		overflow-y: auto;
		overflow-x: hidden;
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 6px 6px 8px;
		border: 1px solid var(--kit-border);
		background: var(--kit-surface-2);
		border-radius: 8px;
		cursor: pointer;
		text-align: left;
		color: var(--kit-ink);
		/* survol en `translate` (propriété à part) : `transform` reste libre pour FLIP et la sortie */
		transition: border-color 0.15s, translate 0.15s;
	}
	.card:hover {
		border-color: var(--kit-faint);
		translate: 0 -1px;
	}
	.card.on {
		border-color: var(--kit-accent);
		box-shadow: 0 0 0 2px var(--kit-accent-line);
	}
	.ph {
		position: relative;
		display: block;
		aspect-ratio: 4 / 3;
		border-radius: 5px;
		overflow: hidden;
		background: var(--kit-surface-3);
	}
	/* photos DÉTOURÉES (WebP transparent, 2026-11-25) : le fond blanc et l'ombre viennent d'ici */
	.ph.photo,
	.big.photo {
		background: #fff;
	}
	.ph img,
	.big img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		box-sizing: border-box;
		padding: 5%;
		object-fit: contain;
		filter: drop-shadow(0 6px 7px rgba(0, 0, 0, 0.22)) drop-shadow(0 1px 1.5px rgba(0, 0, 0, 0.18));
	}
	.cur {
		position: absolute;
		left: 5px;
		bottom: 5px;
		display: inline-flex;
		align-items: center;
		gap: 3px;
		padding: 2px 6px;
		border-radius: 9px;
		background: var(--kit-hot, var(--kit-accent));
		color: var(--kit-hot-ink, #0b1f16);
		font: 600 10.5px var(--kit-sans);
	}
	.nm {
		font: 600 12.5px/1.25 var(--kit-sans);
		padding: 0 2px;
	}
	.meta {
		font-size: 10.5px;
		color: var(--kit-muted);
		padding: 0 2px;
	}
	.none {
		grid-column: 1 / -1;
		color: var(--kit-muted);
		font: 13px var(--kit-sans);
	}
	.sheet {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 14px 16px;
		border-left: 1px solid var(--kit-border);
		overflow-y: auto;
	}
	.big {
		position: relative;
		aspect-ratio: 16 / 10;
		border-radius: 8px;
		overflow: hidden;
		flex: none;
	}
	h3 {
		margin: 4px 0 0;
		font: 600 16px/1.2 var(--kit-sans);
	}
	.desc {
		margin: 0;
		font: 13px/1.45 var(--kit-sans);
		color: var(--kit-ink-2);
	}
	.metal {
		margin: 0;
		padding: 8px 10px;
		border-radius: 6px;
		background: var(--kit-surface-2);
		border: 1px solid var(--kit-border);
		font: 12px/1.45 var(--kit-sans);
		color: var(--kit-ink-2);
	}
	dl {
		display: grid;
		gap: 4px;
		margin: 4px 0;
	}
	dl div {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		font: 12.5px var(--kit-sans);
	}
	dt {
		color: var(--kit-muted);
	}
	dd {
		margin: 0;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-family: var(--kit-mono);
		font-size: 12px;
	}
	/* valeur réservée : floutée, un clic propose de l'ouvrir */
	.locked {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 0;
		border: 0;
		background: none;
		color: transparent;
		text-shadow: 0 0 6px var(--kit-ink-2);
		font: inherit;
		cursor: pointer;
	}
	.lbl {
		display: flex;
		align-items: center;
		gap: 5px;
		margin: 6px 0 0;
		font: 600 11px var(--kit-sans);
		letter-spacing: 0.02em;
		color: var(--kit-muted);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}
	.go {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin-top: auto;
		padding-top: 12px;
	}
	.primary {
		height: 36px;
		border: 1px solid var(--kit-primary-line);
		border-radius: var(--kit-radius);
		background: var(--kit-primary);
		color: var(--kit-primary-ink);
		font: 600 13px var(--kit-sans);
		cursor: pointer;
	}
	.primary:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.ghost {
		height: 30px;
		border: 1px solid var(--kit-border-2);
		background: none;
		border-radius: var(--kit-radius);
		color: var(--kit-ink-2);
		font: 500 12px var(--kit-sans);
		cursor: pointer;
	}
	.note {
		margin: 0;
		font: 12px/1.4 var(--kit-sans);
		color: var(--kit-ink-2);
	}
	@media (max-width: 900px) {
		.body {
			grid-template-columns: 1fr;
			grid-template-rows: auto minmax(0, 1fr) auto;
			overflow-y: auto;
		}
		.fams {
			flex-direction: row;
			flex-wrap: wrap;
			border-right: 0;
			border-bottom: 1px solid var(--kit-border);
		}
		.sheet {
			border-left: 0;
			border-top: 1px solid var(--kit-border);
		}
	}
</style>
