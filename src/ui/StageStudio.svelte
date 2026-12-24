<script>
	// Mise en scène d'une vue 3D (SlatShape ; kit 0.17.0 : « tout ce qui est décor, photo, vidéo, édition, rendu et papier,
	// on peut le mettre dans le kit, ça va être la même chose partout »). Enveloppe la vue de l'outil (`children` = son
	// canevas) et pose dessus : onglets Scène | Vidéo | Photo, qualité Édition | Rendu, style Réaliste | Papier ; les
	// cartes ; le studio vidéo (caméra | Plateau, timeline) ; le studio photo ; Présenter ; enregistrement et chargements.
	//
	// `look` : les réglages (`createLook`). `api` : ce que la vue sait faire (elle seule touche à la 3D) :
	//   setStage(look, on)        applique la scène, allume ou éteint le Rendu (peut charger la 3D réaliste)
	//   ready()                   → Promise : le Rendu est prêt
	//   auto()                    tailles automatiques (mm)
	//   play({ segs, loop, cut, onSegment, onEnd })  stop()  next()
	//   record({ segs, format, onProgress }) → Blob  cancelRecord()
	//   snap({ width, height, box }) → canvas        frame(vue, box)  fit?(box)  setFrameAspect(a | null)
	//   setStudio(on) setShot(plan) setShotTime(u) getPose() presetShot(id, aspect) dims floorY camera  (`ShotStudio`)
	//   director()                source de la vue Plateau (`DirectorView`)
	//   clearLoadErrors()
	// La vue prévient par `api.onCamSettled`, `onUserStart`, `onFov`, `onLoad`, `onLearn`, posés ici ; et par `onOpen({ key, pct })`
	// tant que le Rendu se prépare en coulisses (`stage.open`), puis `onOpen(null)` : l'Édition reste visible dessous.
	import '../stage.css';
	import { untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import { Palette, Clapperboard, Camera, Pencil, Sparkles, StickyNote, X, SkipForward } from 'lucide-svelte';
	import Split from './Split.svelte';
	import CamGrid from './CamGrid.svelte';
	import CamGridPick from './CamGridPick.svelte';
	import LoadBar from './LoadBar.svelte';
	import SceneCard from './SceneCard.svelte';
	import VideoCard from './VideoCard.svelte';
	import PhotoBar from './PhotoBar.svelte';
	import ShotTimeline from './ShotTimeline.svelte';
	import KitNumField from './NumField.svelte';
	import { ShotStudio, TL_H } from './shotStudio.svelte.js';
	import { tooltip } from '../tooltip.js';
	import { veil, motionMs } from './motion.js';
	import { videoFormat } from '../three/videoFormat.js';
	import { isMove, moveTourId, tourTotal } from '../three/tour.js';

	let {
		look = $bindable(),
		def = {},
		api = null,
		tours,
		active = true, // la vue 3D est à l'écran et libre (sinon : tout se ferme, Édition)
		presenting = false,
		photos = null, // `PhotoStudio`, ou null : pas d'onglet Photo
		photoViews = [],
		card = $bindable(null), // null | 'scene' | 'video'
		studioOn = $bindable(false), // la timeline est ouverte (l'outil range ses barres)
		live = $bindable(false), // la vue est en Rendu
		grid = $bindable('none'),
		bottom = 64, // place du dock de l'outil (px)
		t,
		num = (v, d = 0) => Number(v).toFixed(d),
		NumField = KitNumField,
		library = null,
		moveFormat = 'kltk-move',
		kbd = () => '',
		hit = null, // (événement, action) → le raccourci `vt.*` de l'outil ? ; null : pas de raccourcis
		busy = () => false, // (événement) → on tape dans un champ
		fileBase = 'video',
		base = '/assets/scene',
		theme = 'dark',
		accent = '#1fef9b',
		each = true,
		splitKey = 'video-studio',
		splitLabels = undefined,
		help = undefined,
		material = undefined,
		decor = undefined,
		children,
		onvideo = (blob, info) => {}, // { format, name, ext }
		onpresent = null,
		onerror = (e) => {}
	} = $props();

	let sceneTab = $state('mat');
	let videoTab = $state('move');
	let playing = $state(false);
	let left = $state(0);
	let countdown = 0;
	let recording = $state(0);
	let segment = $state(''); // mouvement en cours pendant une présentation
	let load = $state.raw(null);
	let making = $state.raw(null); // { key, pct } : le Rendu se prépare
	let learning = $state.raw(null); // 0 → 1 : la carte apprend ce qu'un réglage demande de neuf (l'image d'avant reste)
	let auto = $state.raw({});
	let photoView = $state(null);
	let error = $state('');
	let errTimer = 0;

	const photoOn = $derived(!!photos?.on && active && !presenting);
	const vfmt = $derived(videoFormat(look.videoFormat));
	// la photo, la timeline, un essai et la présentation montrent toujours le Rendu, sans toucher au réglage du projet
	const show = $derived(active && (look.quality === 'rendu' || photoOn || studio.on || presenting || playing || recording > 0));
	$effect(() => {
		live = show;
	});

	const studio = new ShotStudio(
		() => look,
		() => api
	);
	$effect(() => {
		studioOn = studio.on;
	});
	if (import.meta.env?.DEV && typeof window !== 'undefined') window.__studio = studio;

	// la scène part vers la vue à chaque réglage ; les tailles automatiques reviennent (affichées dans la carte)
	$effect(() => {
		const a = api;
		const L = $state.snapshot(look);
		const on = show;
		untrack(() => {
			const p = a?.setStage(L, on);
			const read = () => (auto = a?.auto?.() ?? {});
			if (p?.then) p.then(read, fail);
			else if (on) read();
		});
	});
	$effect(() => {
		const a = api;
		if (!a) return;
		a.onLoad = (s) => {
			load = s;
			if (s.done >= s.total) auto = a.auto?.() ?? {};
		};
		a.onOpen = (s) => {
			// la barre ne recule jamais (un réglage changé en route refait un tour)
			making = s && { key: s.key, pct: Math.max(s.pct, making?.pct ?? 0) };
			if (!s) auto = a.auto?.() ?? {};
		};
		a.onLearn = (pct) => (learning = pct == null ? null : Math.max(pct, learning ?? 0));
		a.onCamSettled = () => studio.settled();
		a.onUserStart = () => {
			studio.pause();
			photoView = null; // on a tourné : plus une vue prête
			if (playing && !presenting) stop();
		};
		a.onFov = (f) => (studio.fov = Math.round(f * 10) / 10);
		return () => {
			studio.pause();
			clearInterval(countdown);
			a.onLoad = a.onOpen = a.onLearn = a.onCamSettled = a.onUserStart = a.onFov = null;
		};
	});

	function fail(e) {
		if (e?.cancelled) return;
		error = e?.codec ? t('rec.codec') : (e?.message ?? String(e));
		clearTimeout(errTimer);
		errTimer = setTimeout(() => (error = ''), 6000);
		onerror(e);
	}

	/* ---------------------------------------------------------- cartes */
	function toggle(c) {
		if (photos?.on && c === 'video') photos.on = false;
		card = card === c ? null : c;
		// ce qu'on règle doit se voir : la carte ouvre le Rendu
		if (card && look.quality !== 'rendu') look.quality = 'rendu';
	}
	function setQuality(q) {
		look.quality = q;
		if (q === 'edition') {
			card = null;
			if (studio.on) studio.close();
		}
	}
	function togglePhoto() {
		photos.on = !photos.on;
	}
	$effect(() => {
		if (!photoOn) return;
		untrack(() => {
			if (card === 'video') card = null;
			if (studio.on) studio.close();
			stop();
		});
	});
	// la vue n'est plus là (autre onglet, présentation) : tout se ferme
	$effect(() => {
		if (active && !presenting) return;
		untrack(() => {
			card = null;
			if (photos?.on) photos.on = false;
			if (studio.on) studio.close();
			if (!presenting) stop();
		});
	});

	/* ---------------------------------------------------------- essai, présentation */
	const hasShot = $derived(!!look.shot?.keys?.length);
	const tourSegs = $derived(tours.tourSegments(look.tour, { hasShot, duration: look.pathDuration, format: look.videoFormat, moves: look.moves }));
	const name = (id) => (isMove(id) ? (look.moves?.find((m) => moveTourId(m) === id)?.name ?? id) : t(`cam.${id}`));

	/** Le mouvement choisi, UNE fois, avec le décompte. */
	async function play() {
		playing = true; // allume le Rendu
		left = look.pathDuration;
		try {
			await api.ready();
		} catch (e) {
			playing = false;
			return fail(e);
		}
		if (!playing) return;
		const d = Math.max(1, look.pathDuration);
		const t0 = performance.now();
		clearInterval(countdown);
		countdown = setInterval(() => (left = Math.max(0, d - (performance.now() - t0) / 1000)), 100);
		api.play({ segs: [{ id: look.cameraPath, d }], loop: false, cut: true, onEnd: ended });
	}
	function ended() {
		clearInterval(countdown);
		left = 0;
		playing = false;
		segment = '';
	}
	function stop() {
		if (playing) api?.stop();
		ended();
	}
	// Présenter : la présentation composée, sinon les modèles du format à la suite, en boucle, du mouvement choisi
	$effect(() => {
		if (!presenting || !api) return;
		let gone = false;
		untrack(async () => {
			let segs = $state.snapshot(tourSegs);
			if (!segs.length) {
				const ids = [...tours.pathsFor(vfmt.id)];
				const i = Math.max(0, ids.indexOf(look.cameraPath));
				segs = [...ids.slice(i), ...ids.slice(0, i)].map((id) => ({ id, d: look.pathDuration }));
			}
			try {
				await api.ready();
			} catch (e) {
				return fail(e);
			}
			if (gone) return;
			playing = true;
			api.play({ segs, loop: true, onSegment: (id) => (segment = id), onEnd: ended });
		});
		return () => {
			gone = true;
			untrack(() => {
				api?.stop();
				ended();
			});
		};
	});

	/* ---------------------------------------------------------- vidéos */
	async function film(segs, onProgress) {
		return api.record({ segs, format: vfmt.id, onProgress });
	}
	async function run(fn) {
		if (!api || recording) return;
		stop();
		studio.pause();
		recording = 0.001; // allume le Rendu, pose le voile
		try {
			await api.ready();
			await fn((p) => (recording = Math.max(0.001, p)));
		} catch (e) {
			fail(e);
		} finally {
			recording = 0;
		}
	}
	const record = () => run(async (tell) => onvideo(await film([{ id: look.cameraPath, d: look.pathDuration }], tell), { format: vfmt.id, name: look.cameraPath, ext: 'mp4' }));
	/** La présentation : `one` = une vidéo (tout à la suite), `each` = un ZIP d'une vidéo par mouvement. */
	function exportTour(mode) {
		const segs = $state.snapshot(tourSegs);
		if (!segs.length) return;
		return run(async (tell) => {
			if (mode === 'one') return onvideo(await film(segs, tell), { format: vfmt.id, name: 'presentation', ext: 'mp4' });
			const total = Math.max(1e-6, tourTotal(segs));
			const { zipSync } = await import('fflate');
			const files = {};
			let done = 0;
			for (const [i, s] of segs.entries()) {
				const blob = await film([s], (p) => tell((done + p * s.d) / total));
				done += s.d;
				files[`${String(i + 1).padStart(2, '0')}-${s.id.replace(/\W+/g, '-')}.mp4`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
			}
			onvideo(new Blob([zipSync(files)], { type: 'application/zip' }), { format: vfmt.id, name: 'presentation', ext: 'zip' });
		});
	}

	/* ---------------------------------------------------------- timeline (studio vidéo) */
	let opening = false;
	async function openStudio() {
		if (studio.on) return studio.close();
		if (opening) return;
		opening = true;
		stop();
		look.quality = 'rendu';
		try {
			await api.ready();
			card = null;
			studio.open();
			studio.fov = Math.round(api.camera.fov * 10) / 10;
		} catch (e) {
			fail(e);
		} finally {
			opening = false;
		}
	}
	// brouillon (on tire une clé) → la vue ; sinon le plan du projet
	$effect(() => {
		const d = studio.draft;
		const s = $state.snapshot(look.shot);
		untrack(() => api?.setShot(d ?? s ?? null));
	});
	// plan changé hors du studio (Ctrl+Z) : la caméra reprend sa place sur le trajet
	$effect(() => {
		look.shot;
		untrack(() => {
			if (studio.on && !studio.playing && !studio.draft) {
				api?.setShotTime(studio.u());
				studio.validate();
			}
		});
	});
	const KEYS = [
		['vt.play', () => studio.toggle()],
		['vt.key', () => studio.addKey()],
		['vt.prev', () => studio.stepKey(-1)],
		['vt.next', () => studio.stepKey(1)],
		['vt.start', () => studio.seek(0)],
		['vt.all', () => studio.selectAll()],
		['vt.dup', () => studio.duplicate()],
		['vt.copy', () => studio.copy()],
		['vt.paste', () => studio.paste()],
		['vt.del', () => studio.deleteSel()]
	];
	// en CAPTURE : les raccourcis de la timeline passent avant ceux de l'outil (Espace, K, Suppr, Ctrl+C…)
	function onkey(e) {
		if (e.key === 'Escape' && !e.defaultPrevented && active && !presenting && !busy(e)) {
			// d'abord ce qui bouge, ensuite ce qui est ouvert
			if (playing) {
				e.preventDefault();
				e.stopPropagation();
				return stop();
			}
			if (studio.on && studio.picked.length) return studio.clearSel();
			if (card && !photoOn) {
				e.preventDefault();
				e.stopPropagation();
				card = null;
			}
			return;
		}
		if (!studio.on || !active || presenting || !hit || busy(e) || e.repeat) return;
		const act = KEYS.find(([id]) => hit(e, id));
		if (!act) return;
		e.preventDefault();
		e.stopPropagation();
		if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); // Espace le « cliquerait » en plus
		act[1]();
	}

	/* ---------------------------------------------------------- cadres */
	let camW = $state(0);
	let camH = $state(0);
	// la caméra qui filme, EXACTEMENT au format de la vidéo ; Présenter en vertical : un téléphone au centre
	const phone = $derived(presenting && vfmt.width < vfmt.height);
	const host = $derived.by(() => {
		if ((!studio.on && !phone) || camW < 40 || camH < 40) return null;
		const a = vfmt.width / vfmt.height;
		const top = phone ? 18 : 48;
		const under = phone ? 18 : 56;
		const w = Math.max(20, Math.min(camW - 24, (camH - top - under) * a));
		const h = w / a;
		return { left: (camW - w) / 2, top: top + (camH - top - under - h) / 2, w, h };
	});
	const guide = $derived(card === 'video' && !presenting && !studio.on && vfmt.width < vfmt.height);
	$effect(() => {
		api?.setFrameAspect?.(guide ? vfmt.width / vfmt.height : null);
	});

	/* ---------------------------------------------------------- vue Plateau */
	let dirHost = $state(null);
	let director = $state.raw(null);
	$effect(() => {
		const el = dirHost;
		const src = el && api?.director?.();
		if (!src) return;
		let d = null;
		let gone = false;
		import('../three/director.js').then(({ DirectorView }) => {
			if (gone) return;
			d = new DirectorView(src, el, {
				onPickKey: (i, part, add) => {
					studio.part = part;
					studio.seekKey(i, add);
				},
				onMoveKey: (i, part, xyz, done) => studio.moveKeyPoint(i, part, xyz, done)
			});
			d.setAccent(accent);
			d.setBackground(theme === 'light' ? '#e4e4e2' : '#1b1b1b');
			director = d;
		});
		return () => {
			gone = true;
			d?.dispose();
			director = null;
		};
	});
	$effect(() => {
		const d = director;
		const args = [studio.shot, [...studio.picked], studio.lead, studio.part];
		untrack(() => d?.setShot(...args));
	});
	$effect(() => {
		director?.setBackground(theme === 'light' ? '#e4e4e2' : '#1b1b1b');
	});
</script>

<svelte:window onkeydowncapture={onkey} />

<div class="stage" class:presenting class:studio={studio.on} style:--kst-tl={studio.on ? `${TL_H}px` : '0px'}>
	<!-- studio vidéo : à gauche la caméra qui filme, à droite le Plateau ; sinon la vue seule (le canevas reste le même) -->
	<div class="work" style:bottom={studio.on ? `${TL_H}px` : '0'}>
		<Split storageKey={splitKey} solo={!studio.on} init={0.56} min={220} {...splitLabels ? { labels: splitLabels } : {}}>
			{#snippet first()}
				<div class="cam" bind:clientWidth={camW} bind:clientHeight={camH}>
					<div class="host" class:framed={!!host} class:phone style:left={host ? `${host.left}px` : null} style:top={host ? `${host.top}px` : null} style:width={host ? `${host.w}px` : null} style:height={host ? `${host.h}px` : null}>{@render children?.()}</div>
					<CamGrid box={studio.on ? host : null} kind={grid} portrait={vfmt.width < vfmt.height} />
					{#if studio.on}<CamGridPick bind:value={grid} {t} />{/if}
				</div>
			{/snippet}
			{#snippet second()}
				<div class="dir">
					<div class="dirhost" bind:this={dirHost}></div>
					<div class="dirbar">
						<span class="dirname">{t('vs.stage')}</span>
						{#each ['top', 'three', 'side', 'fit'] as v (v)}
							<button type="button" onclick={() => director?.view(v)}>{t(`vs.view.${v}`)}</button>
						{/each}
					</div>
					{#if studio.lead >= 0}
						<div class="dirbar second" role="radiogroup" aria-label={t('vs.handle')}>
							{#each ['p', 'q'] as h (h)}
								<button type="button" role="radio" class:on={studio.part === h} aria-checked={studio.part === h} onclick={() => (studio.part = h)}>{t(`vs.handle.${h}`)}</button>
							{/each}
						</div>
					{/if}
					<p class="dirhint">{t('vs.stage.tip')}</p>
				</div>
			{/snippet}
		</Split>
	</div>

	{#if guide}
		<!-- cadre de la vidéo verticale : ce qui est dedans = ce que la vidéo montrera -->
		<div class="guide" style:--a={vfmt.width / vfmt.height} transition:veil aria-hidden="true"><div class="gframe"></div></div>
	{/if}
	{#if photoOn}
		<PhotoBar {photos} snap={async (o) => (await api.ready(), api.snap(o))} frame={(v, box) => api.frame(v, box)} fit={(box) => api.fit?.(box)} views={photoViews} bind:view={photoView} vw={camW} vh={camH} {bottom} bind:grid {t} {num} {fileBase} ondone={() => (photos.on = false)} />
	{/if}

	{#if active && !presenting}
		<div class="tl kst-bar" data-ondo="top hang cling">
			<div class="tabs" role="tablist" tabindex="-1" aria-label={t('sc.scene')}>
				<button type="button" role="tab" class:on={card === 'scene'} aria-selected={card === 'scene'} aria-label={t('sc.scene')} onclick={() => toggle('scene')} use:tooltip={t('sc.scene.tip')}><Palette size={13} /> <span>{t('sc.scene')}</span></button>
				<button type="button" role="tab" class:on={card === 'video'} aria-selected={card === 'video'} aria-label={t('sc.video')} onclick={() => toggle('video')} use:tooltip={t('vs.chip.tip')}><Clapperboard size={13} /> <span>{t('sc.video')}</span></button>
				{#if photos}
					<button type="button" role="tab" class:on={photoOn} aria-selected={photoOn} aria-label={t('ph.chip')} onclick={togglePhoto} use:tooltip={t('ph.chip.tip')}><Camera size={13} /> <span>{t('ph.chip')}</span>{#if photos.list.length}<em>{photos.list.length}</em>{/if}</button>
				{/if}
			</div>
			{#if !photoOn}
				<div class="tabs q" role="radiogroup" aria-label={t('sc.quality')}>
					<button type="button" role="radio" class:on={look.quality !== 'rendu'} aria-checked={look.quality !== 'rendu'} aria-label={t('sc.edition')} onclick={() => setQuality('edition')} use:tooltip={t('sc.edition.tip')}><Pencil size={13} /> <span>{t('sc.edition')}</span></button>
					<button type="button" role="radio" class:on={look.quality === 'rendu'} aria-checked={look.quality === 'rendu'} aria-label={t('sc.rendu')} onclick={() => setQuality('rendu')} use:tooltip={t('sc.rendu.tip')}><Sparkles size={13} /> <span>{t('sc.rendu')}</span></button>
				</div>
			{/if}
			{#if show}
				<div class="tabs q" role="radiogroup" aria-label={t('sc.style')}>
					<button type="button" role="radio" class:on={look.renderStyle !== 'dessin'} aria-checked={look.renderStyle !== 'dessin'} aria-label={t('sc.style.real')} onclick={() => (look.renderStyle = 'realiste')} use:tooltip={t('sc.style.real.tip')}><Camera size={13} /> <span>{t('sc.style.real')}</span></button>
					<button type="button" role="radio" class:on={look.renderStyle === 'dessin'} aria-checked={look.renderStyle === 'dessin'} aria-label={t('sc.style.sketch')} onclick={() => (look.renderStyle = 'dessin')} use:tooltip={t('sc.style.sketch.tip')}><StickyNote size={13} /> <span>{t('sc.style.sketch')}</span></button>
				</div>
			{/if}
		</div>
		{#if card === 'scene'}
			<SceneCard bind:look {def} {auto} {t} {NumField} {base} bind:tab={sceneTab} {help} {material} {decor} onclose={() => (card = null)} />
		{:else if card === 'video'}
			<VideoCard bind:look {def} {t} {NumField} {studio} {tours} {library} dims={api?.dims ?? { W: 1, H: 1 }} bind:tab={videoTab} {playing} {left} {recording} {each} {help} onplay={play} onstop={stop} onrecord={record} onexport={exportTour} {onpresent} onstudio={openStudio} onclose={() => (card = null)} />
		{/if}
	{/if}

	{#if studio.on && !presenting}
		<ShotTimeline {studio} bind:look wall={api?.dims ?? { W: 1, H: 1 }} {recording} canRecord onrecord={record} {t} {num} {NumField} {kbd} presets={tours.TOUR_PRESETS} presetLabel={(id) => t(`cam.${id}`)} {library} {moveFormat} durationDef={def.pathDuration} fovDef={def.fov} />
	{/if}

	{#if presenting && segment}
		<!-- présentation : le mouvement en cours, et « suivant » -->
		<div class="tour"><span>{name(segment)}</span><button type="button" aria-label={t('cam.next')} use:tooltip={t('cam.next')} onclick={() => api?.next()}><SkipForward size={14} /></button></div>
	{/if}

	{#if show && making}
		<!-- la vue d'Édition reste dessous, vivante ; une ouverture courte ne montre rien (délai de l'animation) -->
		<div class="opening" out:fade={{ duration: motionMs(280) }}>
			<div class="opbox" role="status" aria-live="polite">
				<strong><Sparkles size={15} /> {t('open.h')}</strong>
				<span class="opbar" role="progressbar" aria-label={t('open.h')} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(making.pct * 100)}><i style:transform={`scaleX(${making.pct})`}></i></span>
				<span class="opstep"><span>{t(`open.${making.key}`)}</span><span class="oppct">{Math.round(making.pct * 100)} %</span></span>
				<p>{t('open.note')}</p>
			</div>
		</div>
	{:else if show && load && (load.total > load.done || load.errors.length)}
		<div class="loadbox" style:bottom="{(studio.on ? TL_H : 0) + bottom}px">
			<LoadBar compact label={load.total > load.done ? `${t('load.scene')} · ${load.label ? t(load.label.key, { n: load.label.n }) : ''}` : ''} detail={load.total > load.done ? `${load.done} / ${load.total}` : ''} pct={load.total ? load.done / load.total : 1} errors={load.errors.map((n) => t('load.err', { n: String(n).split('/').pop() }))} />
			{#if load.errors.length && load.total <= load.done}<button type="button" class="kst-x" aria-label={t('sc.close')} onclick={() => ((load = null), api?.clearLoadErrors?.())}><X size={12} /></button>{/if}
		</div>
	{/if}

	{#if show && learning != null && !making && !(load && load.total > load.done)}
		<div class="loadbox late" style:bottom="{(studio.on ? TL_H : 0) + bottom}px"><LoadBar compact label={t('open.h')} detail="" pct={learning} errors={[]} /></div>
	{/if}

	{#if recording > 0}
		<!-- le canevas passe à la taille de la vidéo : un voile dit où on en est -->
		<div class="recveil" transition:fade={{ duration: motionMs(160) }}>
			<div class="recbox">
				<span class="recdot"></span>
				<strong>{t('rec.on')}</strong>
				<span class="recpct">{Math.round(recording * 100)} %</span>
				<span class="recbar"><i style:transform={`scaleX(${recording})`}></i></span>
				<p>{t('rec.wait')}</p>
				<button type="button" class="kst-btn" onclick={() => api?.cancelRecord()}>{t('rec.cancel')}</button>
			</div>
		</div>
	{/if}
	{#if error}<div class="err" role="alert">{error}</div>{/if}
</div>

<style>
	.stage {
		position: absolute;
		inset: 0;
		container-type: size;
		container-name: kstage;
	}
	.work {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		display: flex;
	}
	.cam {
		position: relative;
		flex: 1;
		min-width: 0;
		min-height: 0;
	}
	.stage.studio .cam {
		background: color-mix(in srgb, var(--kit-bg) 72%, #000);
	}
	.stage.presenting .cam {
		background: #0b0c0d;
	}
	.host {
		position: absolute;
		inset: 0;
	}
	.host.framed {
		right: auto;
		bottom: auto;
		box-shadow: 0 0 0 1px var(--kit-border-2);
	}
	.host.framed.phone {
		border-radius: 22px;
		overflow: hidden;
		box-shadow:
			0 0 0 1px rgba(255, 255, 255, 0.08),
			0 18px 60px rgba(0, 0, 0, 0.55);
	}
	/* onglets du haut */
	.tl {
		position: absolute;
		top: 10px;
		left: 10px;
		z-index: 11;
		display: flex;
		align-items: center;
		gap: 6px;
		font-family: var(--kit-sans);
	}
	.tabs,
	.dirbar {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 2px;
		border: 1px solid var(--kit-border-2);
		background: color-mix(in srgb, var(--kit-surface) 92%, transparent);
		border-radius: var(--kit-radius);
		backdrop-filter: blur(6px);
	}
	.tabs button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 26px;
		padding: 0 10px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--kit-ink-2);
		border-radius: var(--kit-radius);
		font: 500 12.5px/1 var(--kit-sans);
		white-space: nowrap;
		cursor: pointer;
	}
	.tabs button:hover,
	.tabs button.on {
		color: var(--kit-ink);
	}
	.tabs button.on {
		background: var(--kit-surface-3);
		border-color: var(--kit-border-2);
	}
	.tabs em {
		min-width: 16px;
		padding: 1px 5px;
		border-radius: 999px;
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		font: 600 10.5px/1.3 var(--kit-mono);
		font-style: normal;
		text-align: center;
	}
	/* cadre de la vidéo verticale */
	.guide {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.gframe {
		position: absolute;
		left: 50%;
		top: 50%;
		height: min(100cqh, calc(100cqw / var(--a)));
		aspect-ratio: var(--a);
		transform: translate(-50%, -50%);
		outline: 1px solid color-mix(in srgb, var(--kit-ink) 45%, transparent);
		box-shadow: 0 0 0 100vmax color-mix(in srgb, var(--kit-bg) 62%, transparent);
	}
	/* vue Plateau */
	.dir {
		position: relative;
		flex: 1;
		min-width: 0;
		min-height: 0;
		background: var(--kit-bg);
	}
	.dirhost {
		position: absolute;
		inset: 0;
		touch-action: none;
	}
	.dirbar {
		position: absolute;
		right: 10px;
		top: 10px;
	}
	.dirbar.second {
		top: 48px;
	}
	.dirname {
		padding: 0 8px;
		color: var(--kit-muted);
		font: 500 12px/1 var(--kit-sans);
	}
	.dirbar button {
		height: 26px;
		padding: 0 9px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--kit-ink-2);
		border-radius: 4px;
		font: 500 12px/1 var(--kit-sans);
		white-space: nowrap;
		cursor: pointer;
	}
	.dirbar button:hover,
	.dirbar button.on {
		color: var(--kit-ink);
		background: var(--kit-surface-3);
		border-color: var(--kit-border-2);
	}
	.dirhint {
		position: absolute;
		left: 10px;
		bottom: 58px;
		max-width: 70%;
		margin: 0;
		padding: 5px 9px;
		border-radius: var(--kit-radius);
		background: color-mix(in srgb, var(--kit-bg) 86%, transparent); /* le sol du décor peut être clair ou sombre */
		color: var(--kit-ink-2);
		font: 400 11.5px/1.4 var(--kit-sans);
		pointer-events: none;
	}
	/* présentation */
	.tour {
		position: absolute;
		left: 50%;
		bottom: 22px;
		z-index: 6;
		transform: translateX(-50%);
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 3px 3px 3px 12px;
		border: 1px solid var(--kit-border-2);
		background: color-mix(in srgb, var(--kit-surface) 80%, transparent);
		color: var(--kit-ink-2);
		border-radius: 999px;
		font: 500 12px/1 var(--kit-sans);
		backdrop-filter: blur(8px);
	}
	.tour button {
		display: grid;
		place-items: center;
		width: 30px;
		height: 28px;
		border: 0;
		background: transparent;
		color: inherit;
		border-radius: 999px;
		cursor: pointer;
	}
	.tour button:hover {
		color: var(--kit-ink);
		background: var(--kit-surface-2);
	}
	/* chargements, enregistrement, erreur */
	/* une préparation courte ne montre rien */
	.loadbox.late {
		animation: opening 0.2s 0.35s both;
	}
	.loadbox {
		position: absolute;
		left: 50%;
		z-index: 7;
		transform: translateX(-50%);
		display: flex;
		align-items: flex-start;
		gap: 6px;
		width: min(380px, calc(100% - 20px));
		box-sizing: border-box;
		padding: 8px 10px;
		border: 1px solid var(--kit-border-2);
		background: color-mix(in srgb, var(--kit-surface) 94%, transparent);
		border-radius: var(--kit-radius);
		box-shadow: var(--kit-shadow);
		backdrop-filter: blur(6px);
	}
	.opening {
		position: absolute;
		inset: 0;
		z-index: 10;
		display: grid;
		place-items: center;
		pointer-events: none; /* on peut encore tourner autour de l'objet */
		background: color-mix(in srgb, var(--kit-bg) 42%, transparent);
		animation: opening 0.2s 0.16s both;
	}
	@keyframes opening {
		from {
			opacity: 0;
		}
	}
	.opbox {
		display: grid;
		gap: 10px;
		width: min(330px, calc(100% - 32px));
		box-sizing: border-box;
		padding: 16px 18px 14px;
		border: 1px solid var(--kit-border-2);
		border-radius: var(--kit-radius);
		background: var(--kit-surface);
		box-shadow: var(--kit-shadow);
		color: var(--kit-ink);
		font: 400 12.5px/1.4 var(--kit-sans);
	}
	.opbox strong {
		display: flex;
		align-items: center;
		gap: 7px;
		font-weight: 600;
		font-size: 14.5px;
	}
	.opbox strong :global(svg) {
		color: var(--kit-accent);
	}
	.opbar {
		position: relative;
		height: 5px;
		overflow: hidden;
		border-radius: 3px;
		background: var(--kit-surface-3);
	}
	.opbar i {
		position: absolute;
		inset: 0;
		border-radius: 3px;
		background: var(--kit-accent);
		transform-origin: 0 50%;
		transition: transform 0.35s ease-out;
	}
	/* un reflet qui passe : dessiné par le compositeur, il continue même quand la page calcule */
	.opbar::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, transparent, color-mix(in srgb, #fff 45%, transparent), transparent);
		animation: opsheen 1.3s linear infinite;
		will-change: transform;
	}
	@keyframes opsheen {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(100%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.opbar::after {
			animation: none;
			opacity: 0;
		}
	}
	.opstep {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		color: var(--kit-ink-2);
	}
	.oppct {
		font-family: var(--kit-mono);
		font-variant-numeric: tabular-nums;
		color: var(--kit-muted);
	}
	.opbox p {
		margin: 0;
		color: var(--kit-muted);
		font-size: 11.5px;
	}
	.recveil {
		position: absolute;
		inset: 0;
		z-index: 30;
		display: grid;
		place-items: center;
		background: color-mix(in srgb, var(--kit-bg) 94%, transparent);
		backdrop-filter: blur(14px);
	}
	.recbox {
		display: grid;
		justify-items: center;
		gap: 10px;
		width: min(360px, 86%);
		text-align: center;
		font-family: var(--kit-sans);
		color: var(--kit-ink);
	}
	.recbox strong {
		font: 600 17px/1.2 var(--kit-sans);
		letter-spacing: -0.01em;
	}
	.recdot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: #ff4a4a;
		box-shadow: 0 0 0 6px color-mix(in srgb, #ff4a4a 22%, transparent);
	}
	.recpct {
		font: 600 30px/1.1 var(--kit-mono);
		font-variant-numeric: tabular-nums;
	}
	.recbar {
		position: relative;
		width: 100%;
		height: 3px;
		overflow: hidden;
		border-radius: 2px;
		background: var(--kit-border-2);
	}
	.recbar i {
		position: absolute;
		inset: 0;
		background: var(--kit-accent);
		transform-origin: left;
		transition: transform 0.2s linear;
	}
	.recbox p {
		margin: 0;
		color: var(--kit-muted);
		font-size: 12.5px;
	}
	.err {
		position: absolute;
		left: 50%;
		bottom: 64px;
		z-index: 31;
		transform: translateX(-50%);
		padding: 8px 12px;
		border: 1px solid color-mix(in srgb, var(--kit-err) 45%, transparent);
		background: color-mix(in srgb, var(--kit-surface) 94%, var(--kit-err));
		color: var(--kit-ink);
		border-radius: var(--kit-radius);
		font: 500 12.5px/1.4 var(--kit-sans);
	}
	/* vue étroite : qualité et style en icônes ; très étroite ou studio ouvert : tout en icônes */
	@container kstage (max-width: 1080px) {
		.tabs.q span {
			display: none;
		}
	}
	@container kstage (max-width: 700px) {
		.tabs span {
			display: none;
		}
	}
	.stage.studio .tabs span {
		display: none;
	}
</style>
