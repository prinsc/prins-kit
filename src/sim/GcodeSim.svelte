<script>
	// Simulation d'usinage : le G-code EXACT d'une plaque, rejoué : fraise, passes (couches), rainures et poches
	// creusées, temps machine estimé, ligne en cours. Origine : SlatShape (2026-11-17), kit 0.11.0 (entrée à part
	// `@prinsc/prins-kit/sim` : elle demande `three`, que tous les outils n'ont pas).
	//
	// Textes : `t(clé, variables)` de l'outil, clés `sim.*` (liste dans CHANGELOG 0.11.0) ; `num(valeur, décimales)`.
	import Seg from '../ui/Seg.svelte';
	import LoadBar from '../ui/LoadBar.svelte';
	import Select from '../ui/Select.svelte';
	import { pop, veil } from '../ui/motion.js';
	import { onMount, untrack } from 'svelte';
	import { Play, Pause, RotateCcw, X, Square, Box, Crosshair } from 'lucide-svelte';
	import { parseGcode, PASS_COLORS, RAPID } from '../cnc/gcode-parse.js';

	/**
	 * `load(i)` : texte G-code de la plaque i. `count` : nombre de plaques. `tones(i)` : teintes de la matière de la
	 * plaque i (`swatchTones`), ou null (MDF). `labelOf(i)` : nom de la plaque dans la liste (« P1 »).
	 */
	let {
		open = $bindable(false),
		index = $bindable(0),
		count = 1,
		load = async () => '',
		tones = () => null,
		labelOf = (i) => `P${i + 1}`,
		dark = true,
		t = (k) => k,
		num = (v, d = 0) => Number(v).toFixed(d)
	} = $props();

	let host = $state(null);
	let sim = null;
	let prog = $state.raw(null);
	let status = $state({ label: '', pct: 0, errors: [] });
	let time = $state(0);
	let playing = $state(false);
	let speed = $state(50);
	let cur = $state.raw(null);
	let token = 0;
	let follow = $state(false);
	let camView = $state('iso');
	function setView(v) {
		camView = v;
		follow = false;
		sim?.setFollow(false);
		sim?.view(v);
	}
	function toggleFollow() {
		follow = !follow;
		camView = follow ? 'tool' : camView;
		sim?.setFollow(follow);
	}

	const fmt = (s) => {
		s = Math.max(0, Math.round(s));
		const h = Math.floor(s / 3600);
		const m = Math.floor((s % 3600) / 60);
		const ss = String(s % 60).padStart(2, '0');
		return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m}:${ss}`;
	};
	const passes = $derived(prog ? Array.from({ length: prog.info.passes }, (_, k) => ({ k: k + 1, z: prog.top - Math.min(prog.info.t + 1, (k + 1) * prog.info.passDepth) })) : []);
	const lineWin = $derived.by(() => {
		if (!prog || !cur) return [];
		const at = cur.move.line;
		const out = [];
		for (let i = Math.max(0, at - 3); i <= Math.min(prog.lines.length - 1, at + 3); i++) out.push({ i, s: prog.lines[i], on: i === at });
		return out;
	});

	onMount(() => {
		let gone = false;
		import('./gcodeSim.js').then(({ GcodeSim }) => {
			if (gone || !host) return;
			sim = new GcodeSim(host);
			sim.setDark(dark);
			sim.speed = speed;
			sim.onTick = (tt, c) => {
				time = tt;
				cur = c;
				if (!sim.playing) playing = false;
			};
			fetchSheet(index);
		});
		return () => {
			gone = true;
			sim?.dispose();
			sim = null;
		};
	});
	// la valeur est lue AVANT `sim` (variable ordinaire, posée plus tard) : sinon l'effet ne s'y abonne jamais
	$effect(() => {
		const d = dark;
		sim?.setDark(d);
	});
	$effect(() => {
		const v = speed;
		if (sim) sim.speed = v;
	});
	// autre plaque choisie
	let shown = -1;
	$effect(() => {
		const i = index;
		untrack(() => {
			if (sim && i !== shown) fetchSheet(i);
		});
	});

	async function fetchSheet(i) {
		shown = i;
		const my = ++token;
		sim?.pause();
		playing = false;
		prog = null;
		status = { label: t('sim.load.server', { n: i + 1 }), pct: 0.35, errors: [] };
		try {
			const text = await load(i);
			if (my !== token) return;
			if (!text) throw new Error(t('sim.err.empty'));
			status = { label: t('sim.load.parse'), pct: 0.8, errors: [] };
			await new Promise((r) => setTimeout(r, 0));
			const p = parseGcode(text);
			if (!p.moves.length) throw new Error(t('sim.err.empty'));
			prog = p;
			sim?.setWood(tones(i) ?? ['#8a6d4c', '#c7a77f', '#b89a74']);
			sim?.load(p);
			status = { label: '', pct: 1, errors: [] };
		} catch (e) {
			if (my === token) status = { ...status, errors: [e?.message ?? String(e)] };
		}
	}

	function toggle() {
		if (!sim || !prog) return;
		if (playing) sim.pause();
		else sim.play();
		playing = sim.playing;
	}
	function restart() {
		sim?.setTime(0);
	}
	function scrub(e) {
		sim?.setTime(+e.currentTarget.value);
	}
	function onKey(e) {
		if (!open) return;
		if (e.key === 'Escape') open = false;
		else if (e.code === 'Space' && !['INPUT', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)) {
			e.preventDefault();
			toggle();
		}
	}
</script>

<svelte:window onkeydown={onKey} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" transition:veil onclick={() => (open = false)}>
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="box" transition:pop={{ y: 10, start: 0.97, duration: 200 }} role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="sim-t" onclick={(e) => e.stopPropagation()}>
		<header>
			<h2 id="sim-t">{t('sim.title')}</h2>
			<div class="pick">
				<span>{t('sim.sheet')}</span>
				<span class="psel"><Select size="sm" bind:value={index} label={t('sim.sheet')} options={Array.from({ length: count }, (_, i) => ({ value: i, label: labelOf(i) }))} /></span>
			</div>
			<span class="grow"></span>
			<button type="button" class="x" aria-label={t('sim.close')} onclick={() => (open = false)}><X size={15} /></button>
		</header>
		<div class="body">
			<div class="stage">
				<div class="host" bind:this={host}></div>
				{#if prog}
					<!-- vues prêtes : plus besoin de se battre avec la caméra -->
					<div class="views">
						<button type="button" class:on={camView === 'top' && !follow} onclick={() => setView('top')}><Square size={13} /> {t('sim.view.top')}</button>
						<button type="button" class:on={camView === 'iso' && !follow} onclick={() => setView('iso')}><Box size={13} /> {t('sim.view.iso')}</button>
						<button type="button" class:on={follow} aria-pressed={follow} onclick={toggleFollow}><Crosshair size={13} /> {t('sim.view.follow')}</button>
					</div>
					<p class="navhint">{t('sim.nav')}</p>
				{/if}
				{#if !prog}
					<div class="wait"><LoadBar label={status.label} pct={status.pct} errors={status.errors} /></div>
				{/if}
			</div>
			<aside>
				{#if prog}
					<dl class="stats">
						<div><dt>{t('sim.duration')}</dt><dd>{fmt(prog.duration)}</dd></div>
						<div><dt>{t('sim.cut')}</dt><dd>{num(prog.cut / 1000, 1)} m</dd></div>
						<div><dt>{t('sim.rapid')}</dt><dd>{num(prog.rapid / 1000, 1)} m</dd></div>
						<div><dt>{t('sim.sheetDims')}</dt><dd>{num(prog.info.w)} × {num(prog.info.h)} × {num(prog.info.t, 1)}</dd></div>
						<div><dt>{t('sim.tool')}</dt><dd>Ø {num(prog.info.tool, 1)} mm</dd></div>
					</dl>
					<h3>{t('sim.passes')}</h3>
					<ul class="passes">
						{#each passes as p (p.k)}
							<li class:on={cur && !cur.move.rapid && cur.move.layer === p.k}><span class="chip" style:background={PASS_COLORS[(p.k - 1) % PASS_COLORS.length]}></span>{t('sim.pass', { n: p.k, z: num(p.z, 1) })}</li>
						{/each}
						<li><span class="chip dash"></span>{t('sim.rapids')}</li>
					</ul>
					{#if cur}
						<h3>{t('sim.now')}</h3>
						<p class="now mono">X {num(cur.pos[0], 1)} · Y {num(cur.pos[1], 1)} · Z {num(cur.pos[2], 2)}<br />{cur.move.rapid ? t('sim.g0') : `F ${num(cur.move.f)} mm/min`}</p>
						<pre class="code">{#each lineWin as l (l.i)}<span class:on={l.on}><em>{l.i + 1}</em>{l.s}
</span>{/each}</pre>
					{/if}
					<p class="note">{t('sim.note', { r: num(RAPID) })}</p>
				{/if}
			</aside>
		</div>
		<footer>
			<button type="button" class="play" disabled={!prog} aria-label={playing ? t('sim.pause') : t('sim.play')} onclick={toggle}>
				{#if playing}<Pause size={15} />{:else}<Play size={15} />{/if}
			</button>
			<button type="button" class="ic" disabled={!prog} aria-label={t('sim.restart')} onclick={restart}><RotateCcw size={14} /></button>
			<input class="tl" type="range" min="0" max={prog?.duration ?? 1} step="0.1" value={time} disabled={!prog} oninput={scrub} aria-label={t('sim.timeline')} />
			<span class="mono time">{fmt(time)} / {fmt(prog?.duration ?? 0)}</span>
			<Seg size="sm" options={[1, 10, 50, 200].map((v) => ({ value: v, label: `×${v}` }))} bind:value={speed} label={t('sim.speed')} />
		</footer>
	</div>
</div>

<style>
	.psel {
		display: inline-block;
		width: 96px;
	}
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 88;
		display: grid;
		place-items: center;
		padding: 16px;
		background: rgba(0, 0, 0, 0.6);
		backdrop-filter: blur(3px);
	}
	.box {
		display: flex;
		flex-direction: column;
		width: min(1280px, 100%);
		height: min(860px, calc(100dvh - 32px));
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		color: var(--kit-ink);
		font-family: var(--kit-sans);
		border-radius: 10px;
		box-shadow: var(--kit-shadow);
		overflow: hidden;
	}
	header,
	footer {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		border-bottom: 1px solid var(--kit-border);
	}
	footer {
		border-top: 1px solid var(--kit-border);
		border-bottom: 0;
		flex-wrap: wrap;
	}
	h2 {
		margin: 0;
		font: 600 15px var(--kit-sans);
	}
	.pick {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		color: var(--kit-muted);
	}
	.grow {
		flex: 1;
	}
	.x,
	.ic,
	.play {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		border-radius: var(--kit-radius);
		cursor: pointer;
	}
	.play {
		width: 38px;
		border-color: var(--kit-primary-line);
		background: var(--kit-primary);
		color: var(--kit-primary-ink);
	}
	button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.body {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 270px;
	}
	.stage {
		position: relative;
		min-width: 0;
	}
	.host {
		position: absolute;
		inset: 0;
	}
	.views {
		position: absolute;
		left: 10px;
		top: 10px;
		display: flex;
		gap: 2px;
		padding: 2px;
		border: 1px solid var(--kit-border-2);
		background: color-mix(in srgb, var(--kit-surface) 90%, transparent);
		border-radius: var(--kit-radius);
		backdrop-filter: blur(6px);
	}
	.views button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 28px;
		padding: 0 10px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--kit-ink-2);
		border-radius: 4px;
		font: 500 12px var(--kit-sans);
		cursor: pointer;
	}
	.views button:hover {
		color: var(--kit-ink);
	}
	.views button.on {
		color: var(--kit-ink);
		background: var(--kit-surface-3);
		border-color: var(--kit-border-2);
	}
	.navhint {
		position: absolute;
		left: 12px;
		bottom: 8px;
		margin: 0;
		font-size: 11px;
		color: var(--kit-faint);
		pointer-events: none;
	}
	.wait {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 16px;
		background: var(--kit-bg);
	}
	aside {
		overflow-y: auto;
		padding: 12px 14px;
		border-left: 1px solid var(--kit-border);
		font-size: 12px;
	}
	.stats {
		margin: 0;
	}
	.stats div {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		padding: 4px 0;
		border-bottom: 1px dashed var(--kit-border);
	}
	dt {
		color: var(--kit-muted);
	}
	dd {
		margin: 0;
		font: 500 12px var(--kit-mono);
	}
	h3 {
		margin: 14px 0 6px;
		font: 600 12px var(--kit-sans);
		color: var(--kit-ink-2);
	}
	.passes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.passes li {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 2px 6px;
		border-radius: 4px;
		color: var(--kit-ink-2);
	}
	.passes li.on {
		background: var(--kit-surface-3);
		color: var(--kit-ink);
	}
	.chip {
		width: 14px;
		height: 4px;
		border-radius: 2px;
	}
	.chip.dash {
		background: repeating-linear-gradient(90deg, #7a8594 0 3px, transparent 3px 5px);
	}
	.mono {
		font-family: var(--kit-mono);
	}
	.now {
		margin: 0;
		font-size: 11.5px;
		line-height: 1.5;
	}
	.code {
		margin: 8px 0 0;
		padding: 6px 0;
		border-radius: 4px;
		background: var(--kit-surface-2);
		font: 10.5px/1.55 var(--kit-mono);
		white-space: pre;
		overflow: hidden;
	}
	.code span {
		display: block;
		padding: 0 8px;
		color: var(--kit-muted);
	}
	.code span.on {
		background: color-mix(in srgb, var(--kit-accent) 22%, transparent);
		color: var(--kit-ink);
	}
	.code em {
		display: inline-block;
		width: 44px;
		font-style: normal;
		color: var(--kit-faint);
	}
	.note {
		margin: 14px 0 0;
		font-size: 11px;
		line-height: 1.45;
		color: var(--kit-faint);
	}
	.tl {
		flex: 1;
		min-width: 160px;
		accent-color: var(--kit-accent);
	}
	.time {
		min-width: 110px;
		font-size: 11.5px;
		color: var(--kit-ink-2);
	}
	@media (max-width: 860px) {
		.body {
			grid-template-columns: 1fr;
			grid-template-rows: minmax(0, 1fr) 180px;
		}
		aside {
			border-left: 0;
			border-top: 1px solid var(--kit-border);
		}
	}
</style>
