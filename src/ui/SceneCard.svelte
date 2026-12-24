<script>
	// Carte SCÈNE d'une vue 3D (SlatShape, kit 0.17.0) : quatre onglets. Matières (celle de l'objet, par l'outil ; fond,
	// sol, socle), Lumière (ciel, ambiance, soleil, spots en haut et au sol, anneau, contre-jour, lampe de la caméra), Décor (rideaux et ce
	// que l'outil ajoute), Effets (angle de vue, finition de l'image). `look` = réglages de `createLook` (`three/look.js`).
	// Le fond : rien, un mur, ou une pièce (forme, taille, place de l'objet sur un petit plan : `RoomPlan`), et sa plinthe.
	// Aucun texte ici : `t(clé)` (clés `sc.* room.* plinth.* hu.* wall.* floor.* stand.* sky.* amb.* sun.* lamp.* ring.* rim.* head.*
	// cur.* sfx.* cam.*` : `textKeys('SceneCard')`).
	import '../stage.css';
	import { Layers, Sun, Sofa, Wand, X, Sparkles } from 'lucide-svelte';
	import Seg from './Seg.svelte';
	import Switch from './Switch.svelte';
	import SurfaceTiles from './SurfaceTiles.svelte';
	import RoomPlan from './RoomPlan.svelte';
	import KitNumField from './NumField.svelte';
	import { tooltip } from '../tooltip.js';
	import { pop } from './motion.js';
	import { WALL_MATERIALS, WALL_COLORS, FLOORS, FLOOR_COLORS, AMBIANCES, SKIES, skyOf, PLINTHS, PLINTH_COLORS } from '../three/catalog.js';
	import { ROOMS, ROOM_SHAPES, ROOM_PLACES, STANDS, STAND_MATERIALS, STAND_COLORS, STAND_TINTS, CURTAIN_COLORS, RIM_COLORS } from '../three/look.js';
	import { STAND_EDGES, edgeIcon } from '../three/stand.js';

	let {
		look = $bindable(),
		def = {}, // valeurs par défaut (flèches ↺) : `LOOK_DEFAULTS`
		auto = {}, // tailles automatiques du plateau, en mm (`stage.auto()`)
		t,
		NumField = KitNumField,
		base = '/assets/scene',
		tab = $bindable('mat'),
		help = undefined, // snippet(id) : la bulle « ? » de l'outil
		material = undefined, // snippet : ce que l'outil règle sur son objet (en tête de Matières)
		decor = undefined, // snippet : ses éléments de décor (sous les rideaux)
		onclose = () => {}
	} = $props();

	const TABS = [
		{ id: 'mat', icon: Layers },
		{ id: 'light', icon: Sun },
		{ id: 'decor', icon: Sofa },
		{ id: 'fx', icon: Wand }
	];
	const skyOn = $derived(!!skyOf(look.sky));
	/** Des rideaux tout autour : ni fond, ni ciel, ni soleil ne se voient. */
	const closed = $derived(!!look.curtains && !!look.curtainRound);
	// un ciel réaliste retire ce qui le cacherait (mur, rideaux tout autour) et pose le soleil à la hauteur de celui de
	// l'image ; « Aucun » remet le décor d'avant
	let had = null;
	function pickSky(id) {
		const s = skyOf(id);
		const skyWas = skyOn;
		if (s && !skyWas) had = { room: look.room, curtains: look.curtains };
		look.sky = s ? id : 'none';
		if (s) {
			look.room = 'aucun';
			if (closed) look.curtains = false;
			look.lightElevation = Math.max(3, Math.min(88, Math.round(s.el)));
		} else if (skyWas) {
			look.room = had?.room ?? def.room ?? look.room;
			look.curtains = had?.curtains ?? def.curtains ?? look.curtains;
		}
	}
	/** Un mur ou une pièce qu'on vient de choisir se voit : des rideaux qui le cachaient s'ouvrent. */
	function pickRoom(id) {
		look.room = id;
		if (id !== 'aucun' && closed) look.curtains = false;
	}
	const wallOn = $derived(look.room !== 'aucun' && !closed);
	const shape = $derived(ROOM_SHAPES.find((s) => s.round === look.roomRound)?.id ?? null);
	const place = $derived(ROOM_PLACES.find((p) => p.x === look.roomX && p.z === look.roomZ)?.id ?? null);
	const wallDef = $derived(WALL_MATERIALS.find((w) => w.id === look.wallMaterial));
	const floorDef = $derived(FLOORS.find((f) => f.id === look.floorMaterial));
	const standDef = $derived(STAND_MATERIALS.find((s) => s.id === look.standMaterial));
	const graded = $derived(look.fxChroma !== (def.fxChroma ?? 0) || look.fxBloom !== (def.fxBloom ?? 0) || !!look.fxWarm || !!look.fxContrast || !!look.fxSat);
	const real = $derived(look.renderStyle !== 'dessin');
</script>

{#snippet colors(list, key, label, on = true)}
	<div class="kst-list">
		{#each list as c (c)}
			<button type="button" class="kst-dot" class:on={on && look[key] === c} style:--c={c} aria-label={`${label} ${c}`} onclick={() => (look[key] = c)}></button>
		{/each}
		<label class="kst-dot pick" class:on={!!look[key] && !list.includes(look[key])} use:tooltip={t('sc.otherColor')}>
			<input type="color" value={look[key] || '#ffd9a8'} oninput={(e) => (look[key] = e.currentTarget.value)} aria-label={`${label} : ${t('sc.otherColor')}`} />
		</label>
	</div>
{/snippet}
{#snippet light(power, temp, color)}
	<NumField label={t('lamp.power')} bind:value={look[power]} def={def[power]} suffix="×" min={0.1} max={3} hardMin={0} hardMax={10} step={0.1} decimals={1} />
	<div class="kst-row">
		<NumField label={t('lamp.temp')} hint={t('lamp.temp.hint')} bind:value={look[temp]} def={def[temp]} suffix="K" min={2200} max={6500} hardMin={1500} hardMax={10000} step={100} />
		<label class="kst-dot pick" class:on={!!look[color]} use:tooltip={t('lamp.color')}>
			<input type="color" value={look[color] || '#ffd9a8'} oninput={(e) => (look[color] = e.currentTarget.value)} aria-label={t('lamp.color')} />
		</label>
	</div>
	{#if look[color]}<button type="button" class="kst-chip lone" onclick={() => (look[color] = '')}>{t('lamp.colorReset')}</button>{/if}
{/snippet}
{#snippet size(key, label, hint, lo, hi, hard)}
	<!-- `null` ou 0 : la taille suit l'objet ; elle s'affiche quand même -->
	<NumField {label} {hint} value={look[key] || auto[key] || 0} onchange={(v) => (look[key] = v)} min={lo} max={hi} hardMin={0} hardMax={hard} step={10} />
{/snippet}

<div class="kst-card spots" data-ondo="top hang cling float" transition:pop={{ origin: 'top left' }}>
	<div class="kst-head"><strong>{t('sc.scene')}</strong>{@render help?.('scene')}<button type="button" class="kst-x" aria-label={t('sc.close')} onclick={onclose}><X size={13} /></button></div>
	<div class="kst-stabs" role="tablist" aria-label={t('sc.scene')}>
		{#each TABS as x (x.id)}
			<button type="button" role="tab" class:on={tab === x.id} aria-selected={tab === x.id} onclick={() => (tab = x.id)}><x.icon size={13} /> {t(`sc.tab.${x.id}`)}</button>
		{/each}
	</div>

	{#if tab === 'mat'}
		{@render material?.()}
		<section class="kst-sg">
			<h4>{t('sc.g.room')}</h4>
			<Seg size="sm" options={ROOMS.map((v) => ({ value: v, label: t(`room.${v}`) }))} value={look.room} onchange={pickRoom} label={t('sc.g.room')} />
			{#if wallOn && look.room === 'mur'}
				<NumField label={t('room.gap')} hint={t('room.gap.hint')} value={look.wallGap ?? auto.wallGap ?? 600} onchange={(v) => (look.wallGap = v)} min={0} max={3000} hardMin={0} hardMax={20000} step={10} />
				{#if look.wallGap != null}<button type="button" class="kst-chip lone" onclick={() => (look.wallGap = null)}>{t('sc.auto')}</button>{/if}
			{:else if wallOn}
				<h5>{t('room.shape')}</h5>
				<Seg size="sm" options={ROOM_SHAPES.map((s) => ({ value: s.id, label: t(`room.shape.${s.id}`) }))} value={shape} onchange={(id) => (look.roomRound = ROOM_SHAPES.find((s) => s.id === id).round)} label={t('room.shape')} />
				<NumField label={t('room.round')} hint={t('room.round.hint')} bind:value={look.roomRound} def={def.roomRound} suffix="%" min={0} max={100} step={1} />
				<NumField label={t('room.width')} value={look.roomWidth ?? auto.roomWidth ?? 6000} onchange={(v) => (look.roomWidth = v)} min={2000} max={15000} hardMin={1000} hardMax={40000} step={50} />
				<NumField label={t('room.depth')} value={look.roomDepth ?? auto.roomDepth ?? 6000} onchange={(v) => (look.roomDepth = v)} min={2000} max={15000} hardMin={1000} hardMax={40000} step={50} />
				{#if look.roomWidth != null || look.roomDepth != null}<button type="button" class="kst-chip lone" onclick={() => ((look.roomWidth = null), (look.roomDepth = null))}>{t('sc.auto')}</button>{/if}
				<h5>{t('room.place')}</h5>
				<div class="kst-list">
					{#each ROOM_PLACES as p (p.id)}
						<button type="button" class="kst-chip" class:on={place === p.id} onclick={() => ((look.roomX = p.x), (look.roomZ = p.z))}>{t(`room.at.${p.id}`)}</button>
					{/each}
				</div>
				<RoomPlan width={look.roomWidth ?? auto.roomWidth ?? 6000} depth={look.roomDepth ?? auto.roomDepth ?? 6000} round={look.roomRound} bind:x={look.roomX} bind:z={look.roomZ} footX={auto.footX} footZ={auto.footZ} hang={auto.hang} label={t('room.plan')} />
				<p class="kst-hint">{t('room.plan.hint')}</p>
				<h5>{t('sc.g.wall')}</h5>
			{/if}
			{#if wallOn}
				<SurfaceTiles items={WALL_MATERIALS} value={look.wallMaterial} color={look.wall} label={t('sc.g.wall')} nameOf={(id) => t(`wall.${id}`)} base={`${base}/floor`} file="mur-" onpick={(id) => (look.wallMaterial = id)} />
			{/if}
			{#if closed}
				<p class="kst-hint">{t('room.hid')}</p>
			{:else if look.room === 'aucun' ? !skyOn : wallDef?.tint}{@render colors(WALL_COLORS, 'wall', t('sc.g.room'))}{/if}
		</section>
		{#if wallOn && look.floor}
			<section class="kst-sg">
				<h4>{t('sc.g.plinth')}</h4>
				<div class="kst-list">
					{#each PLINTHS as p (p.id)}
						<button type="button" class="kst-chip" class:on={look.plinth === p.id} onclick={() => (look.plinth = p.id)}>{t(`plinth.${p.id}`)}</button>
					{/each}
				</div>
				{#if look.plinth !== 'aucune'}
					{@render colors(PLINTH_COLORS, 'plinthColor', t('sc.g.plinth'))}
					<NumField label={t('plinth.h')} bind:value={look.plinthHeight} def={def.plinthHeight} min={20} max={300} hardMin={5} hardMax={1200} step={5} />
					<NumField label={t('plinth.d')} bind:value={look.plinthDepth} def={def.plinthDepth} min={5} max={60} hardMin={2} hardMax={300} step={1} />
				{/if}
			</section>
		{/if}
		<section class="kst-sg">
			<h4>{t('sc.g.floor')}<em>{look.floor ? t(`floor.${look.floorMaterial}`) : ''}</em></h4>
			<Switch label={t('sc.floor')} bind:checked={look.floor} />
			{#if look.floor}
				<SurfaceTiles items={FLOORS} value={look.floorMaterial} color={look.floorColor} label={t('sc.g.floor')} nameOf={(id) => t(`floor.${id}`)} base={`${base}/floor`} onpick={(id) => (look.floorMaterial = id)} />
				{#if floorDef?.tint}{@render colors(FLOOR_COLORS, 'floorColor', t('sc.g.floor'))}{/if}
			{/if}
		</section>
		<section class="kst-sg">
			<h4>{t('sc.g.stand')}</h4>
			<Seg size="sm" options={STANDS.map((v) => ({ value: v, label: t(`stand.${v}`) }))} bind:value={look.stand} label={t('sc.g.stand')} />
			{#if look.stand !== 'aucun'}
				<SurfaceTiles items={STAND_MATERIALS} value={look.standMaterial} color={look.standColor} label={t('sc.g.stand')} nameOf={(id) => t(`floor.${id}`)} base={`${base}/floor`} onpick={(id) => (look.standMaterial = id)} />
				<h5>{t('stand.color')}</h5>
				{#if standDef?.tint}{@render colors(STAND_COLORS, 'standColor', t('stand.color'))}
				{:else}
					{@render colors(STAND_TINTS, 'standTint', t('stand.color'))}
					{#if look.standTint}<button type="button" class="kst-chip lone" onclick={() => (look.standTint = '')}>{t('stand.natural')}</button>{/if}
				{/if}
				<NumField label={t('stand.gloss')} hint={t('stand.gloss.hint')} value={look.standGloss ?? standDef?.gloss ?? 30} def={standDef?.gloss} onchange={(v) => (look.standGloss = v === standDef?.gloss ? null : v)} suffix="%" min={0} max={100} step={1} />
				<h5>{t('stand.edge')}<em>{t(`stand.edge.${look.standEdge}`)}</em></h5>
				<div class="edges" role="radiogroup" aria-label={t('stand.edge')}>
					{#each STAND_EDGES as e (e)}
						<button type="button" role="radio" class:on={look.standEdge === e} aria-checked={look.standEdge === e} aria-label={t(`stand.edge.${e}`)} use:tooltip={t(`stand.edge.${e}`)} onclick={() => (look.standEdge = e)}><svg viewBox="0 0 28 28" aria-hidden="true"><path d={edgeIcon(e)} /></svg></button>
					{/each}
				</div>
				{#if look.standEdge !== 'droit'}
					<NumField label={t('stand.edge.size')} hint={t('sc.auto.hint')} value={look.standEdgeSize ?? auto.standEdgeSize ?? 30} onchange={(v) => (look.standEdgeSize = v)} min={2} max={200} hardMin={1} hardMax={1000} step={1} />
					{#if look.standEdgeSize != null}<button type="button" class="kst-chip lone" onclick={() => (look.standEdgeSize = null)}>{t('sc.auto')}</button>{/if}
					<Switch label={t('stand.edge.both')} bind:checked={look.standEdgeBoth} />
				{/if}
				<h5>{t('stand.dims')}</h5>
				<NumField label={t('stand.h')} bind:value={look.standHeight} def={def.standHeight} min={20} max={1200} hardMin={10} hardMax={3000} step={10} />
				{@render size('standSize', t('stand.size'), t('sc.auto.hint'), 200, 4000, 20000)}
				{@render size('standDepth', t('stand.depth'), t('stand.depth.hint'), 200, 4000, 20000)}
				{#if auto.standFitW && (look.standSize !== auto.standFitW || look.standDepth !== auto.standFitD)}<button type="button" class="kst-chip lone" onclick={() => ((look.standSize = auto.standFitW), (look.standDepth = auto.standFitD))}>{t('stand.fit')}</button>{/if}
				{#if look.standSize || look.standDepth}<button type="button" class="kst-chip lone" onclick={() => ((look.standSize = 0), (look.standDepth = 0))}>{t('sc.auto')}</button>{/if}
				{#if look.stand === 'carre'}<NumField label={t('stand.corner')} bind:value={look.standCorner} def={def.standCorner} suffix="%" min={0} max={100} step={1} />{/if}
			{/if}
		</section>
	{:else if tab === 'light'}
		<section class="kst-sg">
			<h4>{t('sc.g.ring')}</h4>
			<Switch label={t('ring.on')} bind:checked={look.ring} />
			{#if look.ring}
				{@render light('ringPower', 'ringTemp', 'ringColor')}
				{@render size('ringDia', t('ring.dia'), t('sc.auto.hint'), 200, 4000, 20000)}
				{@render size('ringHeight', t('ring.height'), t('sc.auto.hint'), 50, 3000, 20000)}
				<NumField label={t('ring.band')} bind:value={look.ringBand} def={def.ringBand} min={20} max={200} hardMin={10} hardMax={400} step={5} />
				{#if look.ringDia || look.ringHeight}
					<button type="button" class="kst-chip lone" onclick={() => ((look.ringDia = 0), (look.ringHeight = 0))}>{t('sc.auto')}</button>
				{/if}
			{/if}
		</section>
		<section class="kst-sg">
			<h4>{t('sc.g.lamps')}</h4>
			<Switch label={t('lamp.on')} checked={look.lampType === 'spots'} onchange={(v) => (look.lampType = v ? 'spots' : 'none')} />
			{#if look.lampType === 'spots'}
				<NumField label={t('lamp.count')} bind:value={look.lampCount} def={def.lampCount} suffix="" min={1} max={8} step={1} />
				{@render light('lampPower', 'lampTemp', 'lampColor')}
				<Switch label={t('lamp.beam')} bind:checked={look.lampBeam} />
				<h5>{t('sc.g.place')}</h5>
				{@render size('lampHeight', t('lamp.height'), t('sc.auto.hint'), 100, 4000, 20000)}
				{@render size('lampOffset', t('lamp.offset'), t('sc.auto.hint'), 100, 5000, 20000)}
				<NumField label={t('lamp.angle')} hint={t('sc.auto.hint')} value={look.lampAngle ?? auto.lampAngle ?? 40} onchange={(v) => (look.lampAngle = v)} suffix="°" min={10} max={110} hardMin={5} hardMax={150} step={1} />
				{#if look.lampHeight != null || look.lampOffset != null || look.lampAngle != null}
					<button type="button" class="kst-chip lone" onclick={() => ((look.lampHeight = null), (look.lampOffset = null), (look.lampAngle = null))}>{t('sc.auto')}</button>
				{/if}
			{/if}
		</section>
		<section class="kst-sg">
			<h4>{t('sc.g.up')}</h4>
			<Switch label={t('up.on')} bind:checked={look.upLights} />
			{#if look.upLights}
				<NumField label={t('lamp.count')} bind:value={look.upCount} def={def.upCount} suffix="" min={1} max={6} step={1} />
				{@render light('upPower', 'upTemp', 'upColor')}
				<Switch label={t('lamp.beam')} bind:checked={look.upBeam} />
				<h5>{t('sc.g.place')}</h5>
				<NumField label={t('up.aim')} hint={t('up.aim.hint')} bind:value={look.upAim} def={def.upAim} suffix="%" min={0} max={100} step={1} />
				{@render size('upOffset', t('lamp.offset'), t('sc.auto.hint'), 100, 5000, 20000)}
				<NumField label={t('up.turn')} bind:value={look.upTurn} def={def.upTurn} suffix="°" min={-180} max={180} step={1} />
				<NumField label={t('lamp.angle')} hint={t('sc.auto.hint')} value={look.upAngle ?? auto.upAngle ?? 50} onchange={(v) => (look.upAngle = v)} suffix="°" min={10} max={120} hardMin={5} hardMax={150} step={1} />
				{#if look.upOffset != null || look.upAngle != null}
					<button type="button" class="kst-chip lone" onclick={() => ((look.upOffset = null), (look.upAngle = null))}>{t('sc.auto')}</button>
				{/if}
			{/if}
		</section>
		<section class="kst-sg">
			<h4>{t('sc.g.rim')}</h4>
			<Switch label={t('rim.on')} bind:checked={look.rim} />
			{#if look.rim}
				{@render colors(RIM_COLORS, 'rimColor', t('sc.g.rim'))}
				<NumField label={t('lamp.power')} bind:value={look.rimPower} def={def.rimPower} suffix="×" min={0.1} max={3} hardMin={0} hardMax={10} step={0.1} decimals={1} />
			{/if}
		</section>
		<section class="kst-sg">
			<h4>{t('sky.label')}</h4>
			<div class="skies" role="radiogroup" aria-label={t('sky.label')}>
				<button type="button" role="radio" aria-checked={!skyOn} class="sky none" class:on={!skyOn} onclick={() => pickSky('none')}><span class="th"></span><span>{t('sky.none')}</span></button>
				{#each SKIES as s (s.id)}
					<button type="button" role="radio" aria-checked={look.sky === s.id} class="sky" class:on={look.sky === s.id} onclick={() => pickSky(s.id)}>
						<img class="th" src={`${base}/sky/${s.hdri}.jpg`} alt="" loading="lazy" /><span>{t(`sky.${s.id}`)}</span>
					</button>
				{/each}
			</div>
			{#if !skyOn}
				<h5>{t('amb.label')}</h5>
				<Seg size="sm" options={AMBIANCES.map((a) => ({ value: a.id, label: t(`amb.${a.id}`) }))} bind:value={look.ambiance} label={t('amb.label')} />
			{/if}
		</section>
		<section class="kst-sg">
			<h4>{t('sc.g.sun')}</h4>
			{#if look.curtains}<p class="kst-hint">{t(look.curtainRound ? 'cur.closed' : 'cur.half')}</p>{/if}
			<NumField label={t('sun.az')} hint={t('sun.az.hint')} bind:value={look.lightAzimuth} def={def.lightAzimuth} suffix="°" min={0} max={360} step={1} />
			<NumField label={t('sun.el')} bind:value={look.lightElevation} def={def.lightElevation} suffix="°" min={3} max={88} step={1} />
			<Switch label={t('sc.shadows')} bind:checked={look.shadows} />
		</section>
		<section class="kst-sg">
			<h4>{t('head.label')}</h4>
			<Switch label={t('head.on')} bind:checked={look.headlight} />
			{#if look.headlight}<NumField label={t('lamp.power')} bind:value={look.headlightPower} def={def.headlightPower} suffix="×" min={0.2} max={3} hardMin={0.1} hardMax={10} step={0.1} decimals={1} />{/if}
		</section>
	{:else if tab === 'decor'}
		<section class="kst-sg">
			<h4>{t('cur.label')}</h4>
			<Switch label={t('cur.on')} bind:checked={look.curtains} />
			{#if look.curtains}
				<Seg size="sm" options={[{ value: false, label: t('cur.back') }, { value: true, label: t('cur.round') }]} bind:value={look.curtainRound} label={t('cur.label')} />
				{@render colors(CURTAIN_COLORS, 'curtainColor', t('cur.color'))}
				<NumField label={t('cur.width')} hint={t('cur.width.hint')} value={look.curtainWidth ?? auto.curtainWidth ?? 2000} onchange={(v) => (look.curtainWidth = v)} min={500} max={10000} hardMin={200} hardMax={40000} step={50} />
				<NumField label={t('cur.depth')} hint={t('cur.depth.hint')} value={look.curtainDepth ?? auto.curtainDepth ?? 2000} onchange={(v) => (look.curtainDepth = v)} min={500} max={12000} hardMin={200} hardMax={40000} step={50} />
				{#if look.curtainWidth != null || look.curtainDepth != null}
					<button type="button" class="kst-chip lone" onclick={() => ((look.curtainWidth = null), (look.curtainDepth = null))}>{t('sc.auto')}</button>
				{/if}
			{/if}
		</section>
		<section class="kst-sg">
			<h4>{t('hu.label')}</h4>
			<Switch label={t('hu.on')} bind:checked={look.human} />
			{#if look.human && !look.floor}
				<p class="kst-hint">{t('hu.nofloor')}</p>
			{:else if look.human}
				<Seg size="sm" options={['left', 'right'].map((v) => ({ value: v, label: t(`hu.${v}`) }))} bind:value={look.humanSide} label={t('hu.side')} />
				<NumField label={t('hu.dist')} bind:value={look.humanDist} def={def.humanDist} min={0} max={3000} hardMin={0} hardMax={10000} step={50} />
				<NumField label={t('hu.height')} bind:value={look.humanHeight} def={def.humanHeight} min={1000} max={2000} hardMin={400} hardMax={2300} step={10} />
			{/if}
		</section>
		{@render decor?.()}
	{:else}
		<section class="kst-sg">
			<h4>{t('sc.g.camera')}</h4>
			<NumField label={t('cam.fov')} hint={t('cam.fov.hint')} bind:value={look.fov} def={def.fov} suffix="°" min={15} max={75} hardMin={8} hardMax={110} step={1} />
		</section>
		<section class="kst-sg">
			<h4>{t('sc.g.effects')}</h4>
			{#if real}
				<Switch label={t('sc.ao')} bind:checked={look.ao} />
				<Switch label={t('sc.dof')} bind:checked={look.dof} />
				<Switch label={t('sc.grain')} bind:checked={look.grain} />
				{#if look.grain}
					<NumField label={t('sfx.grain')} bind:value={look.fxGrain} def={def.fxGrain} suffix="%" min={0} max={100} hardMax={200} step={1} />
					<NumField label={t('sfx.vignette')} bind:value={look.fxVignette} def={def.fxVignette} suffix="%" min={0} max={100} hardMax={150} step={1} />
				{/if}
				<NumField label={t('sfx.chroma')} hint={t('sfx.chroma.hint')} bind:value={look.fxChroma} def={def.fxChroma} suffix="%" min={0} max={100} hardMax={200} step={1} />
				<NumField label={t('sfx.bloom')} hint={t('sfx.bloom.hint')} bind:value={look.fxBloom} def={def.fxBloom} suffix="%" min={0} max={100} hardMax={200} step={1} />
				<h5>{t('sfx.grade')}</h5>
				<NumField label={t('sfx.warm')} hint={t('sfx.warm.hint')} bind:value={look.fxWarm} def={0} suffix="" min={-100} max={100} step={1} />
				<NumField label={t('sfx.contrast')} bind:value={look.fxContrast} def={0} suffix="" min={-100} max={100} step={1} />
				<NumField label={t('sfx.sat')} hint={t('sfx.sat.hint')} bind:value={look.fxSat} def={0} suffix="" min={-100} max={100} step={1} />
				{#if graded}
					<button type="button" class="kst-chip lone" onclick={() => Object.assign(look, { fxChroma: def.fxChroma ?? 0, fxBloom: def.fxBloom ?? 0, fxWarm: 0, fxContrast: 0, fxSat: 0 })}>{t('sfx.reset')}</button>
				{/if}
			{:else}
				<p class="kst-hint">{t('sc.fx.hint')}</p>
				<button type="button" class="kst-chip lone" onclick={() => (look.renderStyle = 'realiste')}><Sparkles size={12} /> {t('sc.fx.go')}</button>
			{/if}
		</section>
	{/if}
</div>

<style>
	/* bords du socle : le profil, vu en coupe */
	.edges {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 6px;
	}
	.edges button {
		display: grid;
		place-items: center;
		height: 38px;
		padding: 0;
		border: 1px solid var(--kit-border-2);
		border-radius: 6px;
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		cursor: pointer;
	}
	.edges svg {
		width: 24px;
		height: 24px;
	}
	.edges path {
		fill: currentColor;
		fill-opacity: 0.28;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linejoin: round;
	}
	.edges button:hover {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.edges button.on {
		color: var(--kit-accent);
		border-color: var(--kit-accent-line);
		background: var(--kit-accent-soft-strong, var(--kit-accent-soft));
	}
	/* ciels : vignettes de l'image panoramique */
	.skies {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
		gap: 6px;
	}
	.sky {
		display: grid;
		gap: 4px;
		padding: 3px 3px 5px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		border-radius: 6px;
		font: 500 11px/1.1 var(--kit-sans);
		text-align: left;
		cursor: pointer;
	}
	.sky span:last-child {
		padding-left: 3px;
	}
	.sky .th {
		display: block;
		width: 100%;
		aspect-ratio: 2 / 1;
		object-fit: cover;
		border-radius: 4px;
	}
	.sky.none .th {
		background: linear-gradient(180deg, var(--kit-surface-3), var(--kit-border-2));
	}
	.sky:hover {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.sky.on {
		color: var(--kit-ink);
		border-color: var(--kit-accent-line);
		background: var(--kit-accent-soft-strong, var(--kit-accent-soft));
	}
</style>
