<script>
	// Mode PHOTO d'une vue 3D (SlatShape, 2026-12-21 ; kit 0.17.0). Trois choses par-dessus la 3D, qui reste libre (tourner,
	// zoomer ; la scène se règle à côté) :
	//  - le CALQUE du format : ce qui est dedans est ce que la photo montrera (`photoFormats.js` : `frameIn`) ; survoler un
	//    autre format le dessine en pointillé ; quadrillage de composition ;
	//  - la BARRE : formats, vues prêtes, dernières photos, Prendre la photo, Terminé ;
	//  - la GALERIE (voir, télécharger, ranger, supprimer), au-dessus de la barre.
	// `photos` : un `PhotoStudio` ; `snap({ width, height, box })` → canvas ; `views` : [{ id, label, icon }] vues prêtes.
	// Textes `t(clé)` : `ph.*` (dont `ph.f.<format>`), `vs.grid*`.
	import '../stage.css';
	import CamGrid from './CamGrid.svelte';
	import CamGridPick from './CamGridPick.svelte';
	import { Camera, ArrowLeft, ArrowRight, Images, X, Download, Trash2 } from 'lucide-svelte';
	import { fade } from 'svelte/transition';
	import { tooltip } from '../tooltip.js';
	import { pop, motionMs } from './motion.js';
	import { PHOTO_FORMATS, MAX_PHOTOS, formatOf, formatKey, frameIn, boxOf, photoFile, studioMargins } from './photoFormats.js';

	let {
		photos,
		snap = null,
		frame = (id, box) => {}, // vue prête : l'objet dans le cadre `box` (fractions de la vue)
		fit = null, // le cadre vient de changer : l'outil recule si l'objet, entier dans la vue, dépasse du cadre
		views = [],
		view = $bindable(null),
		vw = 0,
		vh = 0,
		bottom = 64, // place du dock de l'outil, sous la barre (px)
		grid = $bindable('none'),
		t,
		num = (v) => String(v),
		fileBase = 'photo',
		ondone = () => {}
	} = $props();

	let barH = $state(0);
	let hover = $state(null); // format survolé : dessiné en pointillé
	let gallery = $state(false);
	let pick = $state(null); // photo montrée en grand

	const f = $derived(formatOf(photos.format));
	const margins = $derived({ ...studioMargins(barH), b: bottom + barH + 14 });
	const box = $derived(vw > 40 && vh > 40 ? frameIn(vw, vh, f.w / f.h, margins) : null);
	const ghost = $derived(hover && hover !== f.id && box ? frameIn(vw, vh, formatOf(hover).w / formatOf(hover).h, margins) : null);
	const list = $derived(photos.list);
	const big = $derived(list.find((p) => p.id === pick) ?? list.at(-1) ?? null);
	const bigI = $derived(big ? list.indexOf(big) : -1);
	const errText = $derived(!photos.error ? '' : photos.error === 'storage' ? t('ph.err.storage') : t('ph.err', { e: photos.error }));

	// ouverture du studio, autre format : rien ne doit être coupé sans qu'on l'ait voulu
	let fitted = '';
	$effect(() => {
		if (!box || !barH || fitted === f.id) return;
		fitted = f.id;
		fit?.(boxOf(box, vw, vh));
	});

	async function shoot() {
		if (!box || photos.busy || photos.full) return;
		const p = await photos.take(snap, boxOf(box, vw, vh), view);
		if (p) pick = p.id;
	}
	function frameView(v) {
		frame(v, box ? boxOf(box, vw, vh) : null);
		view = v;
	}
	function openGallery(id = null) {
		if (id) pick = id;
		gallery = id ? true : !gallery;
	}
	function onkey(e) {
		if (e.key !== 'Escape' || e.defaultPrevented) return;
		if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
		e.preventDefault();
		if (gallery) gallery = false;
		else if (!photos.busy) ondone();
	}
</script>

<svelte:window onkeydown={onkey} />

{#if box}
	<!-- le calque : dehors voilé, dedans = la photo -->
	<div class="layer" aria-hidden="true" transition:fade={{ duration: motionMs(160) }}>
		<div class="pframe" style:left="{box.left}px" style:top="{box.top}px" style:width="{box.w}px" style:height="{box.h}px">
			<span class="plabel">{f.id} · {t(formatKey(f.id))} · {num(f.w)} × {num(f.h)}</span>
			{#key photos.flash}{#if photos.flash}<span class="flash"></span>{/if}{/key}
		</div>
		{#if ghost}
			<div class="pghost" style:left="{ghost.left}px" style:top="{ghost.top}px" style:width="{ghost.w}px" style:height="{ghost.h}px"><span class="plabel">{hover} · {t(formatKey(hover))}</span></div>
		{/if}
	</div>
	<CamGrid {box} kind={grid} portrait={f.h > f.w} />
	<div class="gridat" style:left="{box.left}px" style:top="{box.top}px" style:width="{box.w}px"><CamGridPick bind:value={grid} {t} /></div>
{/if}

{#if gallery}
	<section class="ppane gal" style:bottom="{bottom + barH + 10}px" data-ondo="top hang cling float" aria-label={t('ph.gallery')} transition:pop={{ y: 8, start: 0.97, duration: 170, origin: 'bottom center', base: 'translateX(-50%)' }}>
		<header>
			<strong>{t('ph.gallery')}</strong>
			<span class="n">{list.length} / {MAX_PHOTOS}</span>
			<span class="sp"></span>
			<button type="button" class="x" aria-label={t('ph.close')} onclick={() => (gallery = false)}><X size={13} /></button>
		</header>
		{#if big}
			<div class="hero"><img src={big.url} alt="" /></div>
			<div class="acts">
				<span class="meta">{String(bigI + 1).padStart(2, '0')} · {big.format} · {num(big.w)} × {num(big.h)}</span>
				<span class="sp"></span>
				<button type="button" class="mini" aria-label={t('ph.earlier')} use:tooltip={t('ph.earlier')} disabled={bigI <= 0} onclick={() => photos.move(big.id, -1)}><ArrowLeft size={13} /></button>
				<button type="button" class="mini" aria-label={t('ph.later')} use:tooltip={t('ph.later')} disabled={bigI >= list.length - 1} onclick={() => photos.move(big.id, 1)}><ArrowRight size={13} /></button>
				<button type="button" class="mini" aria-label={t('ph.download')} use:tooltip={t('ph.download')} onclick={() => photos.download(big, photoFile(fileBase, bigI, big))}><Download size={13} /></button>
				<button type="button" class="mini danger" aria-label={t('ph.delete')} use:tooltip={t('ph.delete')} onclick={() => photos.remove(big.id)}><Trash2 size={13} /></button>
			</div>
			<div class="grid">
				{#each list as p, i (p.id)}
					<button type="button" class="th" class:on={p.id === big.id} aria-label={`${t('ph.gallery')} ${i + 1}`} onclick={() => (pick = p.id)}><img src={p.thumb ?? p.url} alt="" style:aspect-ratio="{p.w} / {p.h}" /></button>
				{/each}
			</div>
		{:else}
			<p class="empty">{t('ph.none')}</p>
		{/if}
		<p class="note">{t('ph.kept')}</p>
	</section>
{/if}

<div class="pbar kst-bar" style:bottom="{bottom}px" bind:offsetHeight={barH} role="toolbar" aria-label={t('ph.h')} data-ondo="top hang cling" transition:pop={{ y: 10, start: 0.96, duration: 180, origin: 'bottom center', base: 'translateX(-50%)' }}>
	<p class="hint"><b>{t('ph.h')}</b>{photos.full ? t('ph.full', { n: MAX_PHOTOS }) : t('ph.hint')}</p>
	<div class="fmts" role="radiogroup" aria-label={t('ph.format')}>
		{#each PHOTO_FORMATS as x (x.id)}
			<button type="button" role="radio" class="fmt" class:on={x.id === f.id} aria-checked={x.id === f.id} aria-label={`${x.id} · ${t(formatKey(x.id))}`} use:tooltip={`${t(formatKey(x.id))} · ${num(x.w)} × ${num(x.h)}`} onmouseenter={() => (hover = x.id)} onmouseleave={() => (hover = null)} onfocus={() => (hover = x.id)} onblur={() => (hover = null)} onclick={() => photos.setFormat(x.id)}>
				<i class="ar" style:--a={x.w / x.h}></i><span>{x.id}</span>
			</button>
		{/each}
	</div>
	<div class="row">
		{#if views.length}
			<div class="views">
				{#each views as v (v.id)}
					<button type="button" class="ic" class:on={view === v.id} aria-label={v.label} use:tooltip={v.label} onclick={() => frameView(v.id)}><v.icon size={15} /></button>
				{/each}
			</div>
		{/if}
		<div class="thumbs">
			{#each list.slice(-4) as p (p.id)}
				<button type="button" class="tb ph" style:aspect-ratio="{p.w} / {p.h}" aria-label={t('ph.gallery')} onclick={() => openGallery(p.id)} transition:pop={{ start: 0.6, duration: 200 }}><img src={p.thumb ?? p.url} alt="" /></button>
			{/each}
			<button type="button" class="tb all" class:on={gallery} aria-label={t('ph.gallery')} use:tooltip={t('ph.gallery')} onclick={() => openGallery()}><Images size={14} /><span>{list.length}</span></button>
		</div>
		<button type="button" class="primary shoot" onclick={shoot} disabled={!snap || photos.busy || photos.full || !box}><Camera size={16} /> {photos.busy ? '…' : t('ph.take')}</button>
		<button type="button" class="ghost" onclick={() => ondone()} disabled={photos.busy}>{t('ph.done')}</button>
	</div>
	{#if errText}<p class="err" role="alert">{errText}</p>{/if}
</div>

<style>
	.layer {
		position: absolute;
		inset: 0;
		pointer-events: none;
		overflow: hidden;
	}
	.pframe,
	.pghost {
		position: absolute;
		box-sizing: border-box;
	}
	.pframe {
		outline: 1px solid color-mix(in srgb, #fff 70%, transparent);
		box-shadow: 0 0 0 100vmax color-mix(in srgb, var(--kit-bg) 66%, transparent);
		transition:
			left 0.22s ease,
			top 0.22s ease,
			width 0.22s ease,
			height 0.22s ease;
	}
	.pghost {
		border: 1px dashed color-mix(in srgb, #fff 75%, transparent);
	}
	.plabel {
		position: absolute;
		left: 8px;
		top: 8px;
		padding: 3px 7px;
		border-radius: 5px;
		background: rgba(16, 16, 16, 0.62);
		color: #f2f2f2;
		font: 500 11px/1.2 var(--kit-mono);
		white-space: nowrap;
		backdrop-filter: blur(4px);
	}
	.pghost .plabel {
		top: auto;
		bottom: 8px;
	}
	.flash {
		position: absolute;
		inset: 0;
		background: #fff;
		animation: flash 0.45s ease-out forwards;
	}
	@keyframes flash {
		from {
			opacity: 0.85;
		}
		to {
			opacity: 0;
		}
	}
	.gridat {
		position: absolute;
		height: 50px;
		pointer-events: none;
	}
	.gridat :global(.gridpick) {
		pointer-events: auto;
	}
	.pbar {
		position: absolute;
		left: 50%;
		z-index: 5;
		display: flex;
		flex-direction: column;
		gap: 8px;
		width: max-content;
		max-width: calc(100% - 24px);
		box-sizing: border-box;
		padding: 11px 12px 12px;
		border: 1px solid var(--kit-border-2);
		border-radius: 12px;
		background: color-mix(in srgb, var(--kit-surface) 92%, transparent);
		backdrop-filter: blur(10px);
		box-shadow: var(--kit-shadow);
		transform: translateX(-50%);
	}
	.hint {
		margin: 0 4px;
		font-size: 12px;
		line-height: 1.4;
		color: var(--kit-muted);
	}
	.hint b {
		margin-right: 6px;
		color: var(--kit-ink);
		font-weight: 600;
	}
	.fmts {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.fmt {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 28px;
		padding: 0 9px;
		border: 1px solid var(--kit-border-2);
		border-radius: 7px;
		background: transparent;
		color: var(--kit-ink-2);
		font: 500 12px/1 var(--kit-mono);
		cursor: pointer;
	}
	.fmt:hover {
		color: var(--kit-ink);
		border-color: var(--kit-ink-2);
	}
	.fmt.on {
		border-color: var(--kit-accent);
		background: color-mix(in srgb, var(--kit-accent) 14%, transparent);
		color: var(--kit-ink);
	}
	/* petit rectangle au rapport du format */
	.ar {
		display: block;
		width: calc(14px * min(1, var(--a)));
		height: calc(14px * min(1, 1 / var(--a)));
		border: 1.5px solid currentColor;
		border-radius: 2px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 10px;
	}
	.views {
		display: flex;
		gap: 2px;
	}
	.ic {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		padding: 0;
		border: 1px solid transparent;
		border-radius: 8px;
		background: transparent;
		color: var(--kit-ink-2);
		cursor: pointer;
	}
	.ic:hover,
	.ic.on {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	.ic.on {
		border-color: var(--kit-border-2);
	}
	.thumbs {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.tb {
		display: grid;
		place-items: center;
		width: 44px;
		height: 32px;
		padding: 0;
		overflow: hidden;
		border: 1px solid var(--kit-border-2);
		border-radius: 6px;
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		cursor: pointer;
	}
	/* vignettes de la barre : au rapport de la photo, jamais recadrées */
	.tb.ph {
		width: auto;
		max-width: 58px;
	}
	.tb img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.tb.all {
		display: inline-flex;
		gap: 4px;
		width: auto;
		padding: 0 8px;
		font: 500 12px/1 var(--kit-mono);
	}
	.tb.all.on,
	.tb:hover {
		border-color: var(--kit-accent);
		color: var(--kit-ink);
	}
	.primary,
	.ghost {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		height: 34px;
		padding: 0 14px;
		border-radius: var(--kit-radius);
		font: 600 13px/1 var(--kit-sans);
		white-space: nowrap;
		cursor: pointer;
	}
	.primary {
		border: 0;
		background: var(--kit-accent);
		color: var(--kit-accent-ink, #04140c);
	}
	.primary:hover:not(:disabled) {
		filter: brightness(1.08);
	}
	.ghost {
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		font-weight: 500;
	}
	.ghost:hover:not(:disabled) {
		color: var(--kit-ink);
	}
	.primary:disabled,
	.ghost:disabled {
		opacity: 0.55;
		cursor: default;
	}
	.shoot {
		height: 36px;
		padding: 0 16px;
	}
	.err {
		margin: 0 4px;
		color: var(--kit-err);
		font-size: 12px;
	}
	/* galerie : au-dessus de la barre */
	.ppane {
		position: absolute;
		left: 50%;
		z-index: 6;
		display: flex;
		flex-direction: column;
		gap: 10px;
		width: min(560px, calc(100% - 24px));
		max-height: calc(100% - 200px);
		box-sizing: border-box;
		padding: 12px 14px 14px;
		border: 1px solid var(--kit-border-2);
		border-radius: 12px;
		background: var(--kit-surface);
		box-shadow: var(--kit-shadow);
		transform: translateX(-50%);
		overflow: auto;
	}
	.ppane header {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.ppane header strong {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font: 600 14px/1.2 var(--kit-sans);
	}
	.n,
	.meta {
		color: var(--kit-muted);
		font: 500 12px/1 var(--kit-mono);
	}
	.sp {
		flex: 1;
	}
	.x {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border: 0;
		border-radius: var(--kit-radius);
		background: none;
		color: var(--kit-muted);
		cursor: pointer;
	}
	.x:hover {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	/* la photo ENTIÈRE (2026-12-22 : « il faut que la photo soit visible, elle est cropée ») : dans une grille, la rangée
	   prenait la hauteur de l'image (son % de hauteur ne compte pas pour la taille de la rangée), le cadre la coupait.
	   L'image est posée dans le cadre, contenue. */
	.hero {
		position: relative;
		height: min(340px, 42vh);
		border-radius: 8px;
		background: var(--kit-surface-2);
		overflow: hidden;
	}
	.hero img {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.mini {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		padding: 0;
		border: 1px solid var(--kit-border-2);
		border-radius: 7px;
		background: transparent;
		color: var(--kit-ink-2);
		cursor: pointer;
	}
	.mini:hover:not(:disabled) {
		color: var(--kit-ink);
		background: var(--kit-surface-2);
	}
	.mini.danger:hover:not(:disabled) {
		color: var(--kit-err);
	}
	.mini:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.th {
		height: 52px;
		padding: 0;
		overflow: hidden;
		border: 1px solid var(--kit-border-2);
		border-radius: 6px;
		background: var(--kit-surface-2);
		cursor: pointer;
	}
	.th img {
		display: block;
		height: 100%;
		width: auto;
	}
	.th.on {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
	.empty,
	.note {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--kit-ink-2);
	}
	.note {
		color: var(--kit-muted);
		font-size: 12px;
	}
</style>
