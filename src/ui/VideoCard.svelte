<script>
	// Carte VIDÉO d'une vue 3D (SlatShape, kit 0.17.0). Mouvement : modèles par format, « filmé au téléphone », timeline,
	// durée, distance, angle ; lancer, enregistrer. Présentation : la suite des mouvements qu'on compose, à montrer ou à
	// exporter (une vidéo, ou une par mouvement). `tours` = `createTours(…)` de l'outil ; textes `t(clé)` (`cam.* vs.* hh.*
	// pr.* sc.*` ; `cam.<mouvement>` et `cam.<mouvement>.tip` pour chaque mouvement prêt).
	import '../stage.css';
	import { Clapperboard, Presentation, X, RectangleHorizontal, RectangleVertical, Smartphone, Dices, Film, Play, Square, Video, GripVertical, Plus, FileArchive } from 'lucide-svelte';
	import Switch from './Switch.svelte';
	import Check from './Check.svelte';
	import Select from './Select.svelte';
	import KitNumField from './NumField.svelte';
	import { tooltip } from '../tooltip.js';
	import { pop } from './motion.js';
	import { videoFormat } from '../three/videoFormat.js';
	import { HAND_DEFAULT, handFor, handForce, toggleHand, setHandForce, phoneFov } from '../three/handheld.js';
	import { isMove, moveTourId, normMoves, tourTotal } from '../three/tour.js';
	import { rescaleShot } from '../three/shot.js';

	let {
		look = $bindable(),
		def = {},
		t,
		NumField = KitNumField,
		studio, // `ShotStudio` : la timeline
		tours,
		library = null, // `createShotLibrary(…)` : « Mes mouvements »
		dims = { W: 1, H: 1 }, // taille du sujet (m) : un mouvement gardé s'y met à l'échelle
		tab = $bindable('move'),
		playing = false,
		left = 0, // secondes restantes de l'essai
		recording = 0, // 0 = non, sinon l'avancement
		each = false, // l'outil sait rendre un ZIP (une vidéo par mouvement)
		help = undefined,
		onplay = () => {},
		onstop = () => {},
		onrecord = () => {},
		onexport = (mode) => {}, // 'one' | 'each'
		onpresent = null,
		onstudio = () => {},
		onclose = () => {}
	} = $props();

	const FORMATS = $derived([
		{ f: '16:9', label: 'cam.models.desk', ids: tours.DESKTOP_PATHS, icon: RectangleHorizontal },
		{ f: '9:16', label: 'cam.models.phone', ids: tours.PHONE_PATHS, icon: RectangleVertical }
	]);
	const vfmt = $derived(videoFormat(look.videoFormat));
	function pickModel(id, f) {
		look.videoFormat = f;
		if (studio.on) studio.fromPreset(id);
		else look.cameraPath = id;
	}

	// filmé au téléphone, PAR MOUVEMENT : réglage du mouvement choisi
	const handId = $derived(look.cameraPath ?? 'orbite');
	const handOn = $derived(handFor(look.hand, handId) > 0);
	const phoneLens = $derived(handOn && look.handheldLens !== false);
	const setHandOn = (id, on) => (look.hand = toggleHand(look.hand ?? {}, id, on));
	const setHandF = (id, v) => (look.hand = setHandForce(look.hand ?? {}, id, v));
	const handAll = () => {
		const f = handForce(look.hand, handId);
		look.hand = Object.fromEntries(tours.TOUR_IDS.map((id) => [id, f]));
	};

	// --- Présentation : ce qu'on compose, dans l'ordre
	const hasShot = $derived(!!look.shot?.keys?.length);
	const full = $derived(tours.normTour(look.tour, look.pathDuration, look.videoFormat, look.moves));
	const inFormat = (it) => (it.id === 'perso' ? hasShot : tours.pathFormat(it.id, look.moves) === vfmt.id);
	let drag = $state.raw(null); // { id, rows: [milieu y], list }
	const view = $derived((drag?.list ?? full).filter(inFormat));
	const segs = $derived(tours.tourSegments(look.tour, { hasShot, duration: look.pathDuration, format: look.videoFormat, moves: look.moves }));
	const secs = $derived(Math.round(tourTotal(segs)));
	const fmtDur = (s) => (s >= 60 ? t('pr.dur.ms', { m: Math.floor(s / 60), s: s % 60 }) : t('pr.dur.s', { s }));
	const label = (id) => (isMove(id) ? (look.moves?.find((m) => moveTourId(m) === id)?.name ?? id) : t(`cam.${id}`));
	const mine = $derived(tab === 'tour' ? (library?.listMoves() ?? []) : []);
	const key = (id) => String(id ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24);
	const addable = $derived(mine.filter((m) => (m.format ?? '16:9') === vfmt.id && !(look.moves ?? []).some((x) => x.id === key(m.id))));
	const options = $derived([
		...[...tours.pathsFor(vfmt.id), ...(hasShot ? ['perso'] : [])].filter((id) => !full.some((x) => x.id === id)).map((id) => ({ value: `p:${id}`, label: t(`cam.${id}`) })),
		...addable.map((m) => ({ value: `m:${m.id}`, label: m.name, hint: t('pr.mine.tag', { d: Math.round(m.duration || 12) }) }))
	]);
	function add(v) {
		const id = v.slice(2);
		if (v.startsWith('p:')) {
			look.tour = [...full.filter((x) => x.id !== id), { id, d: look.pathDuration ?? 10, on: true }];
			return;
		}
		const m = mine.find((x) => x.id === id);
		if (!m) return;
		const shot = m.wall?.W && m.wall?.H ? rescaleShot(m.shot, m.wall, { W: dims.W, H: dims.H }) : m.shot;
		const [mv] = normMoves([{ id: m.id, name: m.name, format: m.format, shot }]);
		if (!mv) return;
		const moves = [...(look.moves ?? []).filter((x) => x.id !== mv.id), mv];
		const list = tours.normTour(look.tour, look.pathDuration, look.videoFormat, moves).filter((x) => x.id !== moveTourId(mv));
		look.moves = moves;
		look.tour = [...list, { id: moveTourId(mv), d: Math.max(2, Math.min(60, Math.round(m.duration || look.pathDuration || 10))), on: true }];
	}
	function drop(id) {
		look.tour = full.filter((x) => x.id !== id);
		if (isMove(id)) look.moves = (look.moves ?? []).filter((m) => moveTourId(m) !== id);
	}
	const setTour = (id, patch) => (look.tour = full.map((x) => (x.id === id ? { ...x, ...patch } : x)));
	let ul = $state(null);
	function dragStart(e, id) {
		if (e.button !== 0 || !ul) return;
		e.preventDefault();
		e.currentTarget.setPointerCapture(e.pointerId);
		const rows = [...ul.querySelectorAll('li')].map((li) => {
			const r = li.getBoundingClientRect();
			return r.top + r.height / 2;
		});
		drag = { id, rows, list: full };
	}
	function dragMove(e) {
		if (!drag) return;
		const vis = drag.list.filter(inFormat);
		const j = Math.min(vis.length - 1, drag.rows.filter((y) => y < e.clientY).length);
		const from = vis.findIndex((it) => it.id === drag.id);
		if (from === j || from < 0) return;
		const next = [...vis];
		const [it] = next.splice(from, 1);
		next.splice(j, 0, it);
		drag = { ...drag, list: [...next, ...drag.list.filter((x) => !next.includes(x))] };
	}
	function dragEnd() {
		if (!drag) return;
		look.tour = drag.list;
		drag = null;
	}
	const pct = $derived(`${Math.round(recording * 100)} %`);
</script>

<div class="kst-card spots" data-ondo="top hang cling float" transition:pop={{ origin: 'top left' }}>
	<div class="kst-head"><strong>{t('sc.video')}</strong>{@render help?.('video')}<button type="button" class="kst-x" aria-label={t('sc.close')} onclick={onclose}><X size={13} /></button></div>
	<div class="kst-stabs" style:--n={2} role="tablist" aria-label={t('sc.video')}>
		<button type="button" role="tab" class:on={tab === 'move'} aria-selected={tab === 'move'} onclick={() => (tab = 'move')}><Clapperboard size={13} /> {t('vs.tab.move')}</button>
		<button type="button" role="tab" class:on={tab === 'tour'} aria-selected={tab === 'tour'} onclick={() => (tab = 'tour')}><Presentation size={13} /> {t('pr.tab')}</button>
	</div>
	{#if tab === 'tour'}
		<p class="kst-hint">{t('pr.p')}</p>
		<ul class="tlist" bind:this={ul}>
			{#each view as it (it.id)}
				{@const hon = handFor(look.hand, it.id) > 0}
				<li class:held={drag?.id === it.id}>
					<span class="grip" role="button" tabindex="-1" aria-label={t('pr.drag')} use:tooltip={t('pr.drag')} onpointerdown={(e) => dragStart(e, it.id)} onpointermove={dragMove} onpointerup={dragEnd} onpointercancel={dragEnd}><GripVertical size={13} /></span>
					<span class="name" class:mine={isMove(it.id)}><span>{label(it.id)}</span><button type="button" class="drop" aria-label={t('pr.mine.drop')} use:tooltip={t('pr.mine.drop')} onclick={() => drop(it.id)}><X size={12} /></button></span>
					<button type="button" class="hand" class:on={hon} aria-pressed={hon} aria-label={t('hh.on')} use:tooltip={t('hh.row.tip')} onclick={() => setHandOn(it.id, !hon)}><Smartphone size={13} /></button>
					<span><NumField compact label="" value={it.d} suffix="s" min={2} max={60} hardMin={1} hardMax={180} step={1} onchange={(v) => setTour(it.id, { d: v })} /></span>
					{#if hon}
						<span class="force"><NumField compact label={t('hh.amount')} value={handForce(look.hand, it.id)} suffix="%" min={5} max={100} hardMin={1} hardMax={200} step={5} onchange={(v) => setHandF(it.id, v)} /></span>
					{/if}
				</li>
			{/each}
		</ul>
		<div class="add">
			{#if options.length}
				<Plus size={13} />
				<Select size="sm" value={null} placeholder={t('pr.add')} label={t('pr.add')} {options} onchange={add} />
			{:else}
				<span class="kst-hint">{t('pr.mine.all')}</span>
			{/if}
		</div>
		<div class="total">
			<span class="mono">{segs.length ? t('pr.total', { n: segs.length, d: fmtDur(secs) }) : t('pr.empty')}</span>
			{#if full.length}<button type="button" class="kst-link" onclick={() => ((look.tour = []), (look.moves = []))}>{t('pr.reset')}</button>{/if}
		</div>
		<div class="acts col">
			{#if onpresent}<button type="button" class="kst-btn" onclick={onpresent}><Presentation size={13} /> {t('pr.go')}</button>{/if}
			<button type="button" class="kst-btn rec" disabled={recording > 0 || !segs.length} use:tooltip={t('pr.exp.one.tip')} onclick={() => onexport('one')}><Video size={13} /> <span>{recording > 0 ? pct : t('pr.exp.one')}</span></button>
			{#if each}<button type="button" class="kst-btn" disabled={recording > 0 || !segs.length} use:tooltip={t('pr.exp.each.tip')} onclick={() => onexport('each')}><FileArchive size={13} /> {t('pr.exp.each')}</button>{/if}
		</div>
	{:else}
		<!-- modèles en deux sections : choisir un modèle choisit aussi le format de la vidéo -->
		<div class="grp">
			<span class="gl">{t('cam.models')}</span>
			{#each FORMATS as sec (sec.f)}
				{@const f = videoFormat(sec.f)}
				<div class="msec" class:cur={vfmt.id === sec.f}>
					<button type="button" class="mhead" aria-pressed={vfmt.id === sec.f} onclick={() => (look.videoFormat = sec.f)}>
						<sec.icon size={13} /> <span>{t(sec.label)}</span> <em class="mono">{f.id} · {f.width} × {f.height}</em>
					</button>
					<div class="kst-list">
						{#each sec.ids as id (id)}
							<button type="button" class="kst-chip" class:on={look.cameraPath === id} use:tooltip={t(`cam.${id}.tip`)} onclick={() => pickModel(id, sec.f)}>{t(`cam.${id}`)}{#if handFor(look.hand, id) > 0}<Smartphone size={11} aria-label={t('hh.on')} />{/if}</button>
						{/each}
					</div>
				</div>
			{/each}
			{#if hasShot}
				<div class="kst-list">
					<button type="button" class="kst-chip" class:on={look.cameraPath === 'perso'} onclick={() => (look.cameraPath = 'perso')}>{t('cam.perso')}{#if handFor(look.hand, 'perso') > 0}<Smartphone size={11} aria-label={t('hh.on')} />{/if}</button>
				</div>
			{/if}
		</div>
		<div class="grp phone" class:on={handOn}>
			<div class="hhead" use:tooltip={t('hh.tip')}>
				<Smartphone size={14} />
				<span class="hsw"><Switch label={t('hh.on')} checked={handOn} onchange={(v) => setHandOn(handId, v)} /></span>
			</div>
			<span class="kst-hint">{t('hh.for', { m: t(`cam.${handId}`) })}</span>
			{#if handOn}
				<NumField label={t('hh.amount')} hint={t('hh.amount.hint')} value={handForce(look.hand, handId)} def={HAND_DEFAULT} onchange={(v) => setHandF(handId, v)} suffix="%" min={5} max={100} hardMin={1} hardMax={200} step={5} />
				<span use:tooltip={t('hh.lens.tip')}><Check bind:checked={look.handheldLens}>{t('hh.lens')}</Check></span>
				<div class="hrow">
					<button type="button" class="kst-btn" use:tooltip={t('hh.take.tip')} onclick={() => (look.handheldSeed = (Math.round(look.handheldSeed) % 9000) + 1 + Math.floor(Math.random() * 900))}><Dices size={13} /> {t('hh.take')}</button>
					<button type="button" class="kst-link" onclick={handAll}>{t('hh.all')}</button>
				</div>
			{/if}
		</div>
		<button type="button" class="tlbtn" class:on={studio.on} onclick={onstudio} use:tooltip={t('vs.open.tip')}><Film size={14} /> <span>{studio.on ? t('vs.close') : t('vs.open')}</span></button>
		<!-- les clés du plan sur mesure gardent leur instant en secondes (`studio.setDuration`) -->
		<NumField label={t('cam.duration')} value={look.pathDuration} onchange={(v) => studio.setDuration(v)} def={def.pathDuration} suffix="s" min={4} max={60} hardMin={1} hardMax={180} step={1} />
		{#if look.cameraPath === 'perso'}
			<p class="kst-hint">{t('vs.perso.hint')}</p>
		{:else}
			<NumField label={t('cam.distance')} hint={t('cam.distance.hint')} bind:value={look.pathDistance} def={def.pathDistance} suffix="%" min={40} max={200} hardMin={25} hardMax={400} step={5} />
			<!-- objectif du téléphone : il impose son angle aux mouvements -->
			<NumField label={t('cam.fov')} hint={phoneLens ? t('hh.fov', { f: Math.round(phoneFov(vfmt.width / vfmt.height)) }) : t('cam.fov.hint')} bind:value={look.fov} def={def.fov} suffix="°" min={15} max={75} hardMin={8} hardMax={110} step={1} disabled={phoneLens} />
		{/if}
		<div class="acts">
			<button type="button" class="kst-btn" class:on={playing} onclick={() => (playing ? onstop() : onplay())}>
				{#if playing}<Square size={13} /> {t('cam.stop')} <span class="mono">{left.toFixed(1)} s</span>{:else}<Play size={13} /> {t('cam.play')}{/if}
			</button>
			<button type="button" class="kst-btn rec" onclick={onrecord} disabled={recording > 0} use:tooltip={t('cam.record', { w: vfmt.width, h: vfmt.height })}><Video size={13} /> <span>{recording > 0 ? pct : t('cam.recordBtn')}</span></button>
		</div>
		<p class="kst-hint note">{t('cam.video.p')}</p>
	{/if}
</div>

<style>
	.mono {
		font-family: var(--kit-mono);
	}
	.grp {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 2px 0 8px;
	}
	.gl {
		font-size: 12.5px;
		color: var(--kit-ink-2);
	}
	/* modèles par format : la section du format de la vidéo ressort */
	.msec {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 7px 8px 8px;
		border: 1px solid var(--kit-border);
		border-radius: var(--kit-radius);
		transition:
			border-color 0.15s,
			background 0.15s;
	}
	.msec.cur {
		border-color: var(--kit-accent-line);
		background: var(--kit-accent-soft);
	}
	.mhead {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--kit-ink);
		font: 600 12px var(--kit-sans);
		text-align: left;
		cursor: pointer;
	}
	.mhead em {
		margin-left: auto;
		font-style: normal;
		font-weight: 400;
		font-size: 10.5px;
		color: var(--kit-muted);
	}
	.phone {
		gap: 8px;
		padding: 8px 0 10px;
		border-top: 1px solid var(--kit-border);
	}
	.hhead {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--kit-muted);
	}
	.phone.on .hhead {
		color: var(--kit-accent);
	}
	.hsw {
		flex: 1;
		color: var(--kit-ink);
	}
	.hrow {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 8px;
	}
	.tlbtn {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 8px;
		width: 100%;
		height: 32px;
		box-sizing: border-box;
		margin: 6px 0 10px;
		padding: 0 14px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink);
		border-radius: var(--kit-radius);
		font: 500 12.5px/1 var(--kit-sans);
		cursor: pointer;
	}
	.tlbtn:hover,
	.tlbtn.on {
		border-color: var(--kit-accent-line);
		background: var(--kit-accent-soft-strong, var(--kit-accent-soft));
	}
	.acts {
		display: flex;
		flex: none;
		gap: 6px;
		margin-top: 6px;
	}
	.acts.col {
		flex-direction: column;
	}
	.acts.col button {
		justify-content: center;
	}
	.note {
		margin-top: 8px;
	}
	/* présentation */
	.tlist {
		display: flex;
		flex-direction: column;
		gap: 2px;
		margin: 6px 0 0;
		padding: 0;
		list-style: none;
	}
	.tlist li {
		display: grid;
		grid-template-columns: 18px minmax(0, 1fr) 26px 86px;
		align-items: center;
		gap: 6px;
		padding: 2px 4px;
		border: 1px solid transparent;
		border-radius: var(--kit-radius);
	}
	.tlist li.held {
		border-color: var(--kit-accent-line);
		background: var(--kit-accent-soft);
	}
	.grip {
		display: grid;
		place-items: center;
		height: 24px;
		color: var(--kit-faint);
		cursor: grab;
		touch-action: none;
	}
	.grip:hover {
		color: var(--kit-ink);
	}
	.name {
		display: flex;
		align-items: center;
		gap: 2px;
		min-width: 0;
	}
	.name > span {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 12.5px;
	}
	.name.mine > span::before {
		content: '★ ';
		color: var(--kit-accent);
	}
	.drop,
	.hand {
		display: grid;
		place-items: center;
		padding: 0;
		border: 1px solid transparent;
		border-radius: 4px;
		background: none;
		color: var(--kit-faint);
		cursor: pointer;
	}
	.drop {
		flex: none;
		width: 20px;
		height: 20px;
	}
	.drop:hover {
		color: var(--kit-err);
	}
	.hand {
		width: 26px;
		height: 24px;
	}
	.hand:hover {
		color: var(--kit-ink);
		border-color: var(--kit-border-2);
	}
	.hand.on {
		color: var(--kit-ink);
		background: var(--kit-accent-soft);
		border-color: var(--kit-accent-line);
	}
	.force {
		grid-column: 2 / -1;
		padding: 0 0 4px 26px;
	}
	.add {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 6px 4px 0;
		color: var(--kit-muted);
	}
	.add :global(.sel) {
		flex: 1;
		min-width: 0;
	}
	.total {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin: 6px 4px 2px;
		font-size: 11.5px;
		color: var(--kit-muted);
	}
</style>
