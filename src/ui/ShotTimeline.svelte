<script>
	// Timeline du studio vidéo (2026-11-19 : « il me faudrait une timeline pour mieux gérer toute
	// la partie vidéo » ; « choisir plusieurs keys pour changer la valeur qu'on veut » ; « pouvoir
	// enregistrer sous notre mouvement » ; « le point que la caméra filme doit pouvoir bouger »).
	// En haut : lecture, clés (précédente, poser, suivante, supprimer), clé auto, lissé / linéaire,
	// boucle, Mouvements (prêts, les miens, fichier), Enregistrer sous, Enregistrer la vidéo, fermer.
	// Dessous, à gauche l'INSPECTEUR des clés choisies (caméra X/Y/Z, visée X/Y/Z, instant, angle,
	// durée : une valeur va à toutes) ; à droite la règle (clic / glisser = aller à un instant) et la
	// piste (clic = une clé, Maj+clic = en ajouter, glisser une clé = la déplacer avec son groupe,
	// glisser dans le vide = choisir au cadre, double-clic dans le vide = poser une clé).
	// Passée dans le kit le 2026-12-17 (Blondel la reprend) : textes (`t`, `num`), champ numérique (`NumField`), raccourcis
	// (`kbd`), mouvements prêts (`presets`, `presetLabel`), « Mes mouvements » (`library`, `createShotLibrary`) et marque des
	// fichiers (`moveFormat`) viennent de l'outil.
	import { untrack } from 'svelte';
	import Switch from './Switch.svelte';
	import KitNumField from './NumField.svelte';
	import { SkipBack, Play, Pause, ChevronLeft, ChevronRight, DiamondPlus, Diamond, Trash2, Spline, Minus, Repeat, Waypoints, Video, X, Save, Download, FolderOpen, CopyPlus, Aperture } from 'lucide-svelte';
	import { tooltip } from '../tooltip.js';
	import { pop } from './motion.js';
	import { SHOT_MAX_KEYS, keyField, moveToFile, moveFromFile } from '../three/shot.js';
	import { TL_H } from './shotStudio.svelte.js';
	import { videoAspect } from '../three/videoFormat.js';

	let {
		studio,
		look = $bindable(),
		wall = { W: 1, H: 1 },
		recording = 0,
		canRecord = false,
		onrecord = () => {},
		t, // (clé, variables) → texte de l'outil (clés `vs.*`, `cam.duration`, `cam.recordBtn`, `cam.recordPro`)
		num = (v, d = 0) => Number(v).toFixed(d),
		NumField = KitNumField, // champ numérique de l'outil (ses textes, sa langue)
		kbd = () => '', // raccourci d'une action (« (K) »), ou ''
		presets = [], // mouvements prêts (ids), dans l'ordre du menu
		presetLabel = (id) => id,
		library = null, // createShotLibrary(…) : « Mes mouvements » de ce navigateur
		moveFormat = 'kltk-move', // marque des fichiers de mouvement (`<nom>.<marque>.json`)
		durationDef = 12, // durée par défaut (s, flèche ↺)
		fovDef = 38 // angle d'une clé qui n'en a pas (°)
	} = $props();
	const lib = $derived(library ?? { listMoves: () => [], saveMove: () => null, removeMove: () => [], findMove: () => null });
	const slug = (x) =>
		String(x ?? '')
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '');
	function download(name, text, type) {
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob([text], { type }));
		a.download = name;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 4000);
	}

	const shot = $derived(studio.shot);
	const keys = $derived(shot?.keys ?? []);
	const dur = $derived(studio.duration);
	const picked = $derived(studio.picked.filter((i) => i < keys.length));
	const leadKey = $derived(keys[studio.lead >= 0 ? studio.lead : picked[0]] ?? null);
	const canDelete = $derived(keys.length > 1 && (picked.length > 0 || studio.keyHere() >= 0));
	const canDup = $derived(picked.length > 0 || studio.keyHere() >= 0);
	// focale équivalente en 24 × 36 de l'angle VERTICAL : le grand côté (36) en vertical, le petit (24) en paysage
	const focal = (fov) => Math.round((videoAspect(look?.videoFormat) < 1 ? 18 : 12) / Math.tan((fov * Math.PI) / 360));

	// --- inspecteur : mm affichés (X depuis le bord gauche du mur, Y au-dessus du sol, Z devant le
	// mur), mètres de la scène dans les clés ----------------------------------------------------
	const toShow = (field, v) => (field === 'f' ? v : field[1] === 'y' ? (v - studio.floorY) * 1000 : v * 1000);
	const toScene = (field, v) => (field === 'f' ? v : field[1] === 'y' ? v / 1000 + studio.floorY : v / 1000);
	const shown = (field) => (leadKey ? Math.round(toShow(field, keyField(leadKey, field)) * 10) / 10 : null);
	const mixed = (field) => {
		if (picked.length < 2) return false;
		const tol = field === 'f' ? 0.05 : 5e-4;
		const vals = picked.map((i) => keyField(keys[i], field)).filter((v) => v != null);
		return vals.some((v) => Math.abs(v - vals[0]) > tol);
	};
	const AXES = [
		['x', 'vs.x.h'],
		['y', 'vs.y.h'],
		['z', 'vs.z.h']
	];

	// --- règle et piste --------------------------------------------------------------------
	let laneW = $state(600);
	let lane = $state(null);
	const PAD = 10; // marge de part et d'autre de la règle (px)
	const pxs = $derived(Math.max(1, laneW - 2 * PAD) / dur);
	const xOf = (s) => PAD + s * pxs;
	const ticks = $derived.by(() => {
		const major = pxs >= 46 ? 1 : pxs >= 22 ? 2 : pxs >= 9 ? 5 : 10;
		const minor = major / (major <= 2 ? 4 : 5);
		const out = [];
		for (let s = 0; s <= dur + 1e-6; s += minor) out.push({ s, m: Math.abs(s / major - Math.round(s / major)) < 1e-6 });
		return out;
	});
	const timeAt = (e) => {
		const r = lane.getBoundingClientRect();
		return Math.min(dur, Math.max(0, (e.clientX - r.left - PAD) / pxs));
	};
	const xIn = (e) => e.clientX - lane.getBoundingClientRect().left;

	let drag = null;
	let box = $state(null); // cadre de sélection { a, b } (px)
	function downLane(e) {
		if (e.button !== 0) return;
		e.preventDefault();
		studio.pause();
		const add = e.shiftKey || e.metaKey || e.ctrlKey;
		const ki = e.target.closest('[data-k]')?.dataset.k;
		e.currentTarget.setPointerCapture(e.pointerId);
		if (ki != null) {
			const i = +ki;
			// une clé déjà choisie : on garde le groupe (pour le déplacer) ; Maj : ajouter / retirer
			if (add) studio.select(i, true);
			else if (!studio.picked.includes(i)) studio.seekKey(i);
			else studio.lead = i;
			drag = { key: i, x0: e.clientX, moved: false, add };
		} else if (e.target.closest('.ruler')) {
			drag = { head: true };
			studio.seek(timeAt(e));
		} else drag = { box: true, x0: xIn(e), add, keep: add ? [...studio.picked] : [], t: timeAt(e), moved: false };
	}
	function moveLane(e) {
		if (!drag) return;
		if (drag.head) return studio.seek(timeAt(e));
		if (drag.key != null) {
			if (drag.add) return;
			if (!drag.moved && Math.abs(e.clientX - drag.x0) < 3) return;
			drag.moved = true;
			studio.moveKeyTime(drag.key, timeAt(e), false);
			return;
		}
		const x = xIn(e);
		if (!drag.moved && Math.abs(x - drag.x0) < 3) return;
		drag.moved = true;
		const a = Math.min(drag.x0, x);
		const b = Math.max(drag.x0, x);
		box = { a, b };
		studio.setPicked(
			keys.map((k, i) => [xOf(k.u * dur), i]).filter(([kx]) => kx >= a - 6 && kx <= b + 6).map(([, i]) => i),
			drag.keep
		);
	}
	function upLane(e) {
		if (!drag) return;
		if (drag.key != null) {
			if (drag.moved) studio.moveKeyTime(drag.key, timeAt(e), true);
			else if (!drag.add && studio.picked.length > 1) studio.seekKey(drag.key); // clic sur une clé du groupe : elle seule
		} else if (drag.box && !drag.moved) {
			// clic dans le vide : aller à cet instant (Maj : garder la sélection)
			if (!drag.add) studio.clearSel();
			studio.seek(drag.t);
		}
		drag = null;
		box = null;
	}
	function dblLane(e) {
		if (e.target.closest('[data-k]') || e.target.closest('.ruler')) return;
		studio.seek(timeAt(e));
		studio.addKey();
	}

	// --- Mouvements : prêts, les miens, fichier -------------------------------------------
	let menu = $state(false);
	let moves = $state([]);
	let note = $state(null); // { text, err }
	let fileInput = $state(null);
	let current = $state(''); // nom du mouvement ouvert ou enregistré en dernier
	function flash(text, err = false) {
		note = { text, err };
		setTimeout(() => note?.text === text && (note = null), err ? 5000 : 2200);
	}
	function openMenu() {
		moves = lib.listMoves();
		menu = !menu;
		saving = false;
	}
	function applyReady(id) {
		menu = false;
		current = '';
		studio.fromPreset(id);
	}
	function applyMine(m) {
		menu = false;
		current = m.name;
		studio.applyMove(m);
	}
	const fileName = (name) => `${slug(name) || 'move'}.${moveFormat}.json`;
	function downloadMove(m) {
		download(fileName(m.name), moveToFile(m, moveFormat), 'application/json');
	}
	function deleteMine(m) {
		moves = lib.removeMove(m.id);
	}
	async function openFile(f) {
		if (!f) return;
		try {
			const m = moveFromFile(await f.text(), moveFormat);
			menu = false;
			current = m.name || f.name.replace(new RegExp(`\\.${moveFormat}\\.json$|\\.json$`, 'i'), '');
			studio.applyMove(m);
		} catch {
			flash(t('vs.moves.bad'), true);
		}
	}

	// --- Enregistrer sous ------------------------------------------------------------------
	let saving = $state(false);
	let saveName = $state('');
	let nameInput = $state(null);
	const replacing = $derived(saving && saveName.trim() ? lib.findMove(saveName) : null);
	function openSave() {
		menu = false;
		saving = !saving;
		if (saving) {
			saveName = current || t('vs.save.def', { n: lib.listMoves().length + 1 });
			setTimeout(() => nameInput?.select(), 30);
		}
	}
	const entry = () => ({ name: saveName.trim(), shot, wall, duration: dur, format: look?.videoFormat });
	function doSave() {
		if (!saveName.trim() || !shot) return;
		const list = lib.saveMove(entry());
		if (!list) return flash(t('vs.save.fail'), true);
		current = saveName.trim();
		saving = false;
		flash(t('vs.save.done'));
	}
	function doDownload() {
		if (!saveName.trim() || !shot) return;
		current = saveName.trim();
		downloadMove(entry());
		saving = false;
	}
	const fmtT = (s) => `${num(s, 1)}`;

	// --- durée totale, tapée dans l'horloge (2026-12-20 : « sur une animation de 5 secondes, si j'ai envie de l'écourter à 3
	// secondes, je peux le modifier directement dans la timeline ») ---------------------------------------------------------
	// Même soir : « ma dernière clé à 9 secondes, je mets 9 secondes : elle doit être à 9 secondes » : les clés gardent leur
	// instant en secondes (`studio.setDuration`, comme le champ Durée de l'inspecteur et celui de la carte Vidéo). Entrée ou
	// sortie du champ = appliquer, Échap = annuler, ↑ ↓ = une seconde (Maj : un dixième). Bornes : 1 à 180 s.
	const DUR_MIN = 1;
	const DUR_MAX = 180;
	let durText = $state('');
	let durEditing = $state(false);
	const durShown = $derived(durEditing ? durText : fmtT(dur));
	function durParse(text) {
		const v = Number(String(text).replace(/\s/g, '').replace(',', '.'));
		return Number.isFinite(v) && v > 0 ? Math.round(Math.min(DUR_MAX, Math.max(DUR_MIN, v)) * 10) / 10 : null;
	}
	function durSet(v) {
		if (v == null || !look || Math.abs(v - dur) < 1e-9) return;
		studio.setDuration(v); // les clés gardent leur instant en secondes
	}
	function durKey(e) {
		e.stopPropagation(); // les raccourcis du studio (Espace, flèches…) n'y touchent pas
		if (e.key === 'Enter') return void e.currentTarget.blur();
		if (e.key === 'Escape') {
			durText = fmtT(dur);
			durEditing = false;
			return void e.currentTarget.blur();
		}
		if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
			e.preventDefault();
			const v = durParse(durText) ?? dur;
			durSet(durParse(v + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 0.1 : 1)));
			durText = fmtT(dur);
		}
	}
	function durCommit() {
		if (durEditing) durSet(durParse(durText));
		durEditing = false;
	}
	// une durée plus courte que l'instant en cours : la tête de lecture revient à la fin
	$effect(() => {
		const d = dur;
		untrack(() => studio.time > d + 1e-6 && studio.seek(d));
	});
</script>

<svelte:window onpointerdown={(e) => (menu || saving) && !e.target.closest('.pops') && ((menu = false), (saving = false))} />

<!-- `data-ondo="solid"` : la mascotte n'y entre jamais, elle se pose dessus (2026-12-17, `ondo/physics.js`) -->
<div class="stl" style:height="{TL_H}px" data-ondo="top cling solid">
	<div class="bar">
		<div class="grp">
			<button type="button" class="ib" aria-label={t('vs.start')} use:tooltip={t('vs.start') + kbd('vt.start')} onclick={() => studio.seek(0)}><SkipBack size={14} /></button>
			<button type="button" class="ib play" class:on={studio.playing} aria-label={studio.playing ? t('vs.pause') : t('vs.play')} use:tooltip={(studio.playing ? t('vs.pause') : t('vs.play')) + kbd('vt.play')} onclick={() => studio.toggle()}>
				{#if studio.playing}<Pause size={14} />{:else}<Play size={14} />{/if}
			</button>
			<span class="clock mono"
				><b>{fmtT(studio.time)}</b> /
				<input
					class="dur mono"
					type="text"
					inputmode="decimal"
					autocomplete="off"
					spellcheck="false"
					aria-label={t('cam.duration')}
					use:tooltip={t('cam.duration')}
					style:width="{Math.max(2, durShown.length) + 0.6}ch"
					value={durShown}
					onfocus={(e) => ((durText = fmtT(dur)), (durEditing = true), e.currentTarget.select())}
					oninput={(e) => (durText = e.currentTarget.value)}
					onkeydown={durKey}
					onblur={durCommit}
				/> s</span
			>
			<span class="sep"></span>
			<button type="button" class="ib" aria-label={t('vs.key.prev')} use:tooltip={t('vs.key.prev') + kbd('vt.prev')} onclick={() => studio.stepKey(-1)}><ChevronLeft size={14} /><Diamond size={10} /></button>
			<button type="button" class="ib key" class:hot={studio.moved} aria-label={studio.keyHere() >= 0 ? t('vs.key.set') : t('vs.key.add')} use:tooltip={(keys.length >= SHOT_MAX_KEYS && studio.keyHere() < 0 ? t('vs.key.max', { n: SHOT_MAX_KEYS }) : studio.keyHere() >= 0 ? t('vs.key.set') : t('vs.key.add')) + kbd('vt.key')} onclick={() => studio.addKey()}><DiamondPlus size={15} /></button>
			<button type="button" class="ib" aria-label={t('vs.key.next')} use:tooltip={t('vs.key.next') + kbd('vt.next')} onclick={() => studio.stepKey(1)}><Diamond size={10} /><ChevronRight size={14} /></button>
			<button type="button" class="ib" aria-label={t('vs.key.dup')} use:tooltip={t('vs.key.dup.tip') + kbd('vt.dup')} disabled={!canDup} onclick={() => studio.duplicate()}><CopyPlus size={14} /></button>
			<button type="button" class="ib danger" aria-label={t('vs.key.del')} use:tooltip={t('vs.key.del') + kbd('vt.del')} disabled={!canDelete} onclick={() => studio.deleteSel()}><Trash2 size={14} /></button>
			<span class="kname mono" use:tooltip={t('vs.sel.tip')}>
				{#if picked.length > 1}{t('vs.keys.n', { n: picked.length })} / {keys.length}{:else if picked.length === 1}{t('vs.key.n', { n: picked[0] + 1 })} / {keys.length}{:else}- / {keys.length}{/if}
			</span>
			<span class="lens mono" use:tooltip={t('vs.lens')}><Aperture size={12} /> {num(studio.fov, 0)}° · {focal(studio.fov)} mm</span>
			{#if note}<span class="note" class:err={note.err}>{note.text}</span>{/if}
		</div>
		<div class="grp right">
			<span class="auto" use:tooltip={t('vs.auto.tip')}><Switch label={t('vs.auto')} bind:checked={studio.auto} /></span>
			<div class="seg" role="radiogroup" aria-label={t('vs.interp')} use:tooltip={t('vs.interp.tip')}>
				<button type="button" role="radio" aria-checked={shot?.interp !== 'linear'} class:on={shot?.interp !== 'linear'} aria-label={t('vs.interp.smooth')} onclick={() => studio.setInterp('smooth')}><Spline size={13} /><span class="lbl">{t('vs.interp.smooth')}</span></button>
				<button type="button" role="radio" aria-checked={shot?.interp === 'linear'} class:on={shot?.interp === 'linear'} aria-label={t('vs.interp.linear')} onclick={() => studio.setInterp('linear')}><Minus size={13} /><span class="lbl">{t('vs.interp.linear')}</span></button>
			</div>
			<button type="button" class="ib" class:on={studio.loop} aria-pressed={studio.loop} aria-label={t('vs.loop')} use:tooltip={t('vs.loop')} onclick={() => (studio.loop = !studio.loop)}><Repeat size={14} /></button>
			<div class="pops">
				<button type="button" class="tb" class:on={menu} aria-expanded={menu} use:tooltip={t('vs.from.tip')} onclick={openMenu}><Waypoints size={13} /><span class="lbl">{t('vs.moves')}</span></button>
				<button type="button" class="tb" class:on={saving} aria-expanded={saving} use:tooltip={t('vs.save.tip')} onclick={openSave}><Save size={13} /><span class="lbl">{t('vs.save')}</span></button>
				{#if menu}
					<div class="menu" data-ondo="top hang cling float" transition:pop={{ origin: 'bottom right', y: 6 }}>
						<h5>{t('vs.moves.mine')}</h5>
						{#each moves as m (m.id)}
							<div class="mine" use:tooltip={t('vs.moves.apply.tip')}>
								<button type="button" class="pick" onclick={() => applyMine(m)}>
									<span class="mn">{m.name}</span>
									<span class="mm mono">{t('vs.moves.meta', { n: m.shot.keys.length, d: num(m.duration, 0), f: m.format ?? '16:9' })}</span>
								</button>
								<button type="button" class="mi" aria-label={t('vs.moves.dl')} use:tooltip={t('vs.moves.dl')} onclick={() => downloadMove(m)}><Download size={13} /></button>
								<button type="button" class="mi danger" aria-label={t('vs.moves.del')} use:tooltip={t('vs.moves.del')} onclick={() => deleteMine(m)}><Trash2 size={13} /></button>
							</div>
						{:else}
							<p class="empty">{t('vs.moves.none')}</p>
						{/each}
						<button type="button" class="row" onclick={() => fileInput?.click()}><FolderOpen size={13} /> {t('vs.moves.open')}</button>
						<h5>{t('vs.moves.ready')}</h5>
						{#each presets as id (id)}
							<button type="button" class="row" onclick={() => applyReady(id)}>{presetLabel(id)}</button>
						{/each}
					</div>
				{/if}
				{#if saving}
					<form class="menu save" data-ondo="top hang cling float" transition:pop={{ origin: 'bottom right', y: 6 }} onsubmit={(e) => (e.preventDefault(), doSave())}>
						<label for="shot-name">{t('vs.save.name')}</label>
						<input id="shot-name" type="text" maxlength="80" bind:value={saveName} bind:this={nameInput} autocomplete="off" spellcheck="false" />
						{#if replacing}<p class="warn">{t('vs.save.replace', { name: replacing.name })}</p>{/if}
						<div class="sbtns">
							<button type="submit" class="tb go" disabled={!saveName.trim()}><Save size={13} /> {t('vs.save.go')}</button>
							<button type="button" class="tb" disabled={!saveName.trim()} onclick={doDownload}><Download size={13} /> {t('vs.moves.dl')}</button>
						</div>
					</form>
				{/if}
				<input type="file" accept=".json,application/json" hidden bind:this={fileInput} onchange={(e) => (openFile(e.currentTarget.files?.[0]), (e.currentTarget.value = ''))} />
			</div>
			<button type="button" class="tb rec" class:busy={recording > 0} disabled={recording > 0} use:tooltip={canRecord ? '' : t('cam.recordPro')} onclick={onrecord}>
				<Video size={13} /><span class="lbl">{recording > 0 ? `${Math.round(recording * 100)} %` : t('cam.recordBtn')}</span>
			</button>
			<button type="button" class="ib" aria-label={t('vs.close')} use:tooltip={t('vs.close')} onclick={() => studio.close()}><X size={14} /></button>
		</div>
	</div>
	<div class="body">
		<div class="insp" title={picked.length > 1 ? t('vs.multi.tip') : undefined}>
			{#if picked.length}
				{#each [['p', 'vs.pos'], ['q', 'vs.aim']] as [part, label] (part)}
					<div class="irow">
						<span class="rl" class:aim={part === 'q'}>{t(label)}</span>
						{#each AXES as [ax, hint] (ax)}
							{@const f = part + ax}
							<NumField compact label={ax.toUpperCase()} hint={t(hint)} value={shown(f)} mixed={mixed(f)} suffix="mm" min={ax === 'z' ? 0 : -100000} max={100000} hardMin={-100000} hardMax={200000} step={10} onchange={(v) => studio.setField(f, toScene(f, v))} />
						{/each}
					</div>
				{/each}
				<div class="irow">
					<span class="rl">{t('vs.key')}</span>
					<NumField compact label={t('vs.time')} value={leadKey ? leadKey.u * dur : 0} suffix="s" decimals={2} step={0.1} min={0} max={dur} onchange={(v) => studio.setField('t', v)} />
					<NumField compact label={t('vs.fov')} hint={t('vs.fov.h', { mm: focal(leadKey?.f ?? (look.fov ?? fovDef)) })} value={leadKey?.f ?? (look.fov ?? fovDef)} mixed={mixed('f')} suffix="°" decimals={0} step={1} min={15} max={75} hardMin={8} hardMax={110} onchange={(v) => studio.setField('f', v)} />
					<NumField compact label={t('cam.duration')} value={look.pathDuration} onchange={(v) => studio.setDuration(v)} def={durationDef} suffix="s" min={4} max={60} hardMin={1} hardMax={180} step={1} />
				</div>
			{:else}
				<div class="irow one">
					<span class="rl">{t('vs.key')}</span>
					<NumField compact label={t('cam.duration')} value={look.pathDuration} onchange={(v) => studio.setDuration(v)} def={durationDef} suffix="s" min={4} max={60} hardMin={1} hardMax={180} step={1} />
				</div>
				<p class="none">{t('vs.none')}</p>
			{/if}
		</div>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="lane" bind:this={lane} bind:clientWidth={laneW} onpointerdown={downLane} onpointermove={moveLane} onpointerup={upLane} onpointercancel={upLane} ondblclick={dblLane} aria-label={t('vs.ruler')}>
			<div class="ruler">
				{#each ticks as tk (tk.s)}
					<span class="tick" class:m={tk.m} style:left="{xOf(tk.s)}px">{#if tk.m}<em>{num(tk.s, 0)}</em>{/if}</span>
				{/each}
			</div>
			<div class="track">
				{#if keys.length > 1}
					<span class="span" style:left="{xOf(keys[0].u * dur)}px" style:width="{(keys[keys.length - 1].u - keys[0].u) * dur * pxs}px"></span>
				{/if}
				{#each keys as k, i (i)}
					<span class="kd" class:on={picked.includes(i)} class:lead={i === studio.lead} data-k={i} style:left="{xOf(k.u * dur)}px" use:tooltip={`${t('vs.key.n', { n: i + 1 })} · ${num(k.u * dur, 2)} s - ${t('vs.key.drag')}`}></span>
				{/each}
				{#if box}<span class="box" style:left="{box.a}px" style:width="{box.b - box.a}px"></span>{/if}
			</div>
			<span class="head" style:left="{xOf(studio.time)}px"></span>
		</div>
	</div>
</div>

<style>
	.stl {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		display: flex;
		flex-direction: column;
		border-top: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		color: var(--kit-ink-2);
		font: 500 12px/1 var(--kit-sans);
		container-type: inline-size;
		z-index: 6;
	}
	/* un menu ouvert (Mouvements, Enregistrer sous) passe devant les onglets de la vue (`ViewDock`, z 7), relevés juste
	   au-dessus de la timeline : ils en cachaient le bas, et le bouton Enregistrer ne se cliquait plus */
	.stl:has(.menu) {
		z-index: 8;
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		height: 40px;
		flex: none;
		padding: 0 8px;
		border-bottom: 1px solid var(--kit-border);
	}
	.grp {
		display: flex;
		align-items: center;
		gap: 3px;
		min-width: 0;
	}
	.grp.right {
		gap: 6px;
	}
	.ib,
	.tb {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 2px;
		height: 28px;
		min-width: 28px;
		padding: 0 5px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--kit-ink-2);
		border-radius: var(--kit-radius);
		cursor: pointer;
	}
	.tb {
		gap: 6px;
		padding: 0 9px;
		border-color: var(--kit-border-2);
		background: var(--kit-surface-2);
		font: inherit;
		white-space: nowrap;
	}
	.ib:hover:not(:disabled),
	.tb:hover:not(:disabled) {
		color: var(--kit-ink);
		background: var(--kit-surface-2);
		border-color: var(--kit-border-2);
	}
	.ib.on,
	.tb.on {
		color: var(--kit-ink);
		background: color-mix(in srgb, var(--kit-accent) 22%, transparent);
		border-color: var(--kit-accent-line);
	}
	.ib:disabled,
	.tb:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.ib.play {
		border-color: var(--kit-border-2);
		background: var(--kit-surface-2);
	}
	/* la caméra a quitté le trajet (clé auto coupée) : poser une clé */
	.ib.key.hot {
		color: var(--kit-primary-ink, #08140d);
		background: var(--hot, var(--kit-accent));
		border-color: var(--hot, var(--kit-accent));
	}
	.tb.rec {
		color: var(--kit-err);
		border-color: color-mix(in srgb, var(--kit-err) 40%, transparent);
	}
	.tb.rec.busy {
		color: var(--kit-ink);
	}
	.clock {
		min-width: 92px;
		white-space: nowrap;
		padding: 0 6px;
		color: var(--kit-muted);
		font-size: 12px;
	}
	.clock b {
		color: var(--kit-ink);
		font-weight: 600;
	}
	/* la durée totale se tape ici : un champ qui se lit comme le texte de l'horloge, souligné pour dire qu'on peut la changer */
	.dur {
		box-sizing: content-box;
		height: 18px;
		margin: 0 1px;
		padding: 0 2px;
		border: 0;
		border-bottom: 1px dashed var(--kit-border-2);
		border-radius: 3px 3px 0 0;
		background: transparent;
		color: var(--kit-ink-2);
		font: inherit;
		text-align: center;
		outline: none;
		cursor: text;
	}
	.dur:hover {
		color: var(--kit-ink);
		border-bottom-color: var(--kit-accent-line);
		background: var(--kit-surface-2);
	}
	.dur:focus {
		color: var(--kit-ink);
		border-bottom: 1px solid var(--kit-accent);
		background: var(--kit-surface-2);
	}
	.kname {
		padding-left: 6px;
		color: var(--kit-muted);
		font-size: 11.5px;
		white-space: nowrap;
	}
	.lens {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-left: 8px;
		padding: 0 6px;
		height: 20px;
		border-radius: 4px;
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		font-size: 11px;
		white-space: nowrap;
	}
	.note {
		margin-left: 8px;
		color: var(--kit-ok, var(--hot, var(--kit-accent)));
		font-size: 11.5px;
		line-height: 1.4; /* la barre est à 1 : avec overflow, le bas du g d'« Enregistré » était coupé */
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.note.err {
		color: var(--kit-err);
	}
	.sep {
		width: 1px;
		height: 18px;
		margin: 0 5px;
		background: var(--kit-border-2);
	}
	.auto {
		display: inline-flex;
		white-space: nowrap;
	}
	.seg {
		display: inline-flex;
		gap: 2px;
		padding: 2px;
		border: 1px solid var(--kit-border-2);
		border-radius: var(--kit-radius);
		background: var(--kit-surface-2);
	}
	.seg button {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 24px;
		padding: 0 8px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--kit-ink-2);
		border-radius: 4px;
		font: inherit;
		cursor: pointer;
	}
	.seg button.on {
		color: var(--kit-ink);
		background: var(--kit-surface-3);
		border-color: var(--kit-border-2);
	}
	.pops {
		position: relative;
		display: flex;
		gap: 6px;
	}
	.menu {
		position: absolute;
		right: 0;
		bottom: calc(100% + 6px);
		z-index: 10;
		display: flex;
		flex-direction: column;
		width: 280px;
		max-height: min(70vh, 520px);
		overflow-y: auto;
		padding: 6px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		border-radius: var(--kit-radius);
		box-shadow: var(--kit-shadow);
	}
	.menu h5 {
		margin: 6px 6px 4px;
		font: 600 11px/1.2 var(--kit-sans);
		color: var(--kit-muted);
	}
	.menu .row,
	.mine .pick {
		display: flex;
		align-items: center;
		gap: 7px;
		min-height: 28px;
		padding: 0 8px;
		border: 0;
		background: none;
		color: var(--kit-ink-2);
		text-align: left;
		border-radius: 4px;
		font: inherit;
		cursor: pointer;
	}
	.menu .row:hover,
	.mine .pick:hover {
		color: var(--kit-ink);
		background: var(--kit-surface-2);
	}
	.mine {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.mine .pick {
		flex: 1;
		min-width: 0;
		flex-direction: column;
		align-items: flex-start;
		justify-content: center;
		gap: 3px;
		padding: 5px 8px;
	}
	.mn {
		max-width: 100%;
		line-height: 1.35; /* sinon le bas des g, p, y d'un nom est coupé */
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--kit-ink);
	}
	.mm {
		font-size: 10.5px;
		color: var(--kit-muted);
	}
	.mi {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border: 0;
		background: none;
		color: var(--kit-muted);
		border-radius: 4px;
		cursor: pointer;
	}
	.mi:hover {
		color: var(--kit-ink);
		background: var(--kit-surface-2);
	}
	.empty {
		margin: 2px 8px 6px;
		font-size: 11.5px;
		line-height: 1.4;
		color: var(--kit-muted);
	}
	.save {
		gap: 6px;
		padding: 10px;
	}
	.save label {
		font-size: 11.5px;
		color: var(--kit-muted);
	}
	.save input {
		height: 30px;
		padding: 0 9px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink);
		border-radius: var(--kit-radius);
		font: 500 12.5px/1 var(--kit-sans);
		outline: none;
	}
	.save input:focus {
		border-color: var(--kit-accent);
		box-shadow: 0 0 0 2px var(--kit-accent-soft);
	}
	.warn {
		margin: 0;
		font-size: 11px;
		color: var(--kit-warn);
	}
	.sbtns {
		display: flex;
		gap: 6px;
		margin-top: 2px;
	}
	.tb.go {
		color: var(--kit-ink);
		border-color: var(--kit-accent-line);
		background: color-mix(in srgb, var(--kit-accent) 22%, transparent);
	}
	/* vue étroite : les boutons gardent leur icône seule */
	@container (max-width: 1180px) {
		.lbl {
			display: none;
		}
	}
	@container (max-width: 820px) {
		.kname,
		.auto,
		.lens,
		.note {
			display: none;
		}
	}
	.body {
		display: flex;
		flex: 1;
		min-height: 0;
	}
	/* inspecteur des clés choisies */
	.insp {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 4px;
		width: 448px;
		flex: 0 0 auto;
		padding: 4px 10px;
		border-right: 1px solid var(--kit-border);
	}
	.irow {
		display: grid;
		grid-template-columns: 48px repeat(3, minmax(0, 1fr));
		align-items: center;
		gap: 8px;
	}
	.irow.one {
		grid-template-columns: 48px minmax(0, 1fr);
	}
	.rl {
		font: 600 11px/1.1 var(--kit-sans);
		color: var(--kit-ink-2);
	}
	.rl.aim {
		color: var(--kit-muted);
	}
	.none {
		margin: 2px 0 0;
		font-size: 11.5px;
		line-height: 1.4;
		color: var(--kit-muted);
	}
	.lane {
		position: relative;
		flex: 1;
		min-width: 0;
		overflow: hidden;
		cursor: crosshair;
		touch-action: none;
		user-select: none;
	}
	.ruler {
		position: relative;
		height: 22px;
		border-bottom: 1px solid var(--kit-border);
		cursor: ew-resize;
	}
	.tick {
		position: absolute;
		bottom: 0;
		width: 1px;
		height: 5px;
		background: var(--kit-border-2);
	}
	.tick.m {
		height: 9px;
		background: var(--kit-faint);
	}
	.tick em {
		position: absolute;
		left: 4px;
		bottom: 6px;
		font: 500 10px/1 var(--kit-mono);
		font-style: normal;
		color: var(--kit-muted);
		white-space: nowrap;
	}
	.track {
		position: relative;
		height: calc(100% - 23px);
	}
	.span {
		position: absolute;
		top: 50%;
		height: 2px;
		margin-top: -1px;
		background: color-mix(in srgb, var(--hot, var(--kit-accent)) 55%, transparent);
	}
	.kd {
		position: absolute;
		top: 50%;
		width: 11px;
		height: 11px;
		margin: -6px 0 0 -6px;
		transform: rotate(45deg);
		border: 1.5px solid var(--kit-ink-2);
		background: var(--kit-surface-3);
		border-radius: 2px;
		cursor: grab;
	}
	.kd:hover {
		border-color: var(--kit-ink);
	}
	.kd.on {
		border-color: var(--hot, var(--kit-accent));
		background: var(--hot, var(--kit-accent));
	}
	.kd.lead {
		box-shadow: 0 0 0 2px var(--kit-surface), 0 0 0 3.5px var(--hot, var(--kit-accent));
	}
	.box {
		position: absolute;
		top: 4px;
		bottom: 4px;
		border: 1px dashed var(--hot, var(--kit-accent));
		background: color-mix(in srgb, var(--hot, var(--kit-accent)) 10%, transparent);
		border-radius: 3px;
		pointer-events: none;
	}
	.head {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2px;
		margin-left: -1px;
		background: var(--hot, var(--kit-accent));
		pointer-events: none;
	}
	.head::before {
		content: '';
		position: absolute;
		top: 0;
		left: -4px;
		width: 10px;
		height: 8px;
		background: var(--hot, var(--kit-accent));
		clip-path: polygon(0 0, 100% 0, 50% 100%);
	}
</style>
