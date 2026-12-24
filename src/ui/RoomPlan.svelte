<script>
	// Petit PLAN de la pièce vu de dessus (kit 0.17.0 : « où se trouve l'objet par rapport au centre : près d'un mur, au
	// milieu ») : on tire l'objet à la souris, au doigt ou aux flèches ; les distances aux murs suivent. Le mur du fond est en
	// haut, la personne qui regarde en bas. `x` / `z` : % de la place libre (`three/room.js`) ; tailles en mm.
	import { roomBox, roomOutline, placeInRoom, placeToPercent, wallGaps } from '../three/room.js';

	let { width, depth, round = 0, x = $bindable(0), z = $bindable(0), footX = 300, footZ = 300, hang = 0, label = '' } = $props();

	const foot = $derived([footX / 1000, footZ / 1000]);
	const free = $derived(foot.map((v) => v + hang / 1000));
	const box = $derived(roomBox({ width: width / 1000, depth: depth / 1000, round }, Math.max(...free)));
	const at = $derived(placeInRoom(box, x, z, free));
	const gaps = $derived(wallGaps(box, at, foot));
	// le plan remplit toujours la même place : `u` = taille d'un trait fin, à l'échelle de la pièce
	const u = $derived(Math.max(box.hw * 1.3, box.hd * 2) / 100);
	const pad = $derived(u * 5);
	const path = $derived(
		roomOutline(box, 16)
			.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(4)} ${p.z.toFixed(4)}`)
			.join('') + 'Z'
	);
	const m = (v) => `${v.toLocaleString(typeof document === 'undefined' ? undefined : document.documentElement.lang || undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
	const dims = $derived([
		{ id: 'back', v: gaps.back, a: [at[0], at[1] - foot[1]], b: [at[0], at[1] - foot[1] - gaps.back] },
		{ id: 'front', v: gaps.front, a: [at[0], at[1] + foot[1]], b: [at[0], at[1] + foot[1] + gaps.front] },
		{ id: 'left', v: gaps.left, a: [at[0] - foot[0], at[1]], b: [at[0] - foot[0] - gaps.left, at[1]] },
		{ id: 'right', v: gaps.right, a: [at[0] + foot[0], at[1]], b: [at[0] + foot[0] + gaps.right, at[1]] }
	]);

	let svg = $state(null);
	let grab = $state(null); // écart entre le doigt et le centre de l'objet
	const point = (e) => {
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
		return [p.x, p.y];
	};
	/** Près d'un axe, l'objet s'y pose : le milieu se retrouve sans viser. */
	const snap = (v) => (Math.abs(v) < 5 ? 0 : v);
	function put(px, pz) {
		const [a, b] = placeToPercent(box, px, pz, free);
		x = snap(a);
		z = snap(b);
	}
	function down(e) {
		if (e.button) return;
		const [px, pz] = point(e);
		const on = Math.abs(px - at[0]) <= foot[0] + u * 4 && Math.abs(pz - at[1]) <= foot[1] + u * 4;
		grab = on ? [px - at[0], pz - at[1]] : [0, 0]; // à côté de l'objet : il vient sous le doigt
		svg.setPointerCapture(e.pointerId);
		if (!on) put(px, pz);
		e.preventDefault();
		svg.focus({ preventScroll: true });
	}
	function move(e) {
		if (!grab) return;
		const [px, pz] = point(e);
		put(px - grab[0], pz - grab[1]);
	}
	const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
	function key(e) {
		const k = KEYS[e.key];
		if (!k) return;
		e.preventDefault();
		e.stopPropagation();
		const s = e.shiftKey ? 20 : 5;
		x = Math.min(100, Math.max(-100, x + k[0] * s));
		z = Math.min(100, Math.max(-100, z + k[1] * s));
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<svg
	bind:this={svg}
	class="kst-plan"
	class:held={!!grab}
	viewBox={`${-box.hw - pad} ${-box.hd - pad} ${2 * (box.hw + pad)} ${2 * (box.hd + pad)}`}
	role="application"
	aria-label={label}
	tabindex="0"
	onpointerdown={down}
	onpointermove={move}
	onpointerup={() => (grab = null)}
	onpointercancel={() => (grab = null)}
	onkeydown={key}
>
	<path d={path} class="walls" stroke-width={u * 1.6} />
	<path d={`M${-box.hw} 0H${box.hw}M0 ${-box.hd}V${box.hd}`} class="axis" stroke-width={u * 0.4} stroke-dasharray={`${u * 1.4} ${u * 1.8}`} />
	{#each dims as d (d.id)}
		{#if d.v > u * 3}
			<path d={`M${d.a[0]} ${d.a[1]}L${d.b[0]} ${d.b[1]}`} class="dim" stroke-width={u * 0.5} />
		{/if}
		{#if d.v > u * (d.id === 'left' || d.id === 'right' ? 26 : 13)}
			<text x={(d.a[0] + d.b[0]) / 2} y={(d.a[1] + d.b[1]) / 2 + u * 2.2} font-size={u * 6.4} stroke-width={u * 2.6} text-anchor="middle">{m(d.v)}</text>
		{/if}
	{/each}
	<rect class="thing" x={at[0] - foot[0]} y={at[1] - foot[1]} width={foot[0] * 2} height={foot[1] * 2} rx={Math.min(foot[0], foot[1]) * 0.35} stroke-width={u * 0.8} />
	<!-- sa face, vers la personne qui regarde -->
	<path class="face" d={`M${at[0] - u * 2.2} ${at[1] + foot[1] - u * 3}l${u * 2.2} ${u * 2.2}l${u * 2.2} ${-u * 2.2}`} stroke-width={u * 0.9} />
</svg>

<style>
	.kst-plan {
		display: block;
		width: 100%;
		max-height: 220px;
		border-radius: 6px;
		background: var(--kit-surface-2);
		cursor: grab;
		touch-action: none;
		outline: none;
		user-select: none;
		-webkit-user-select: none;
	}
	.kst-plan.held {
		cursor: grabbing;
	}
	.kst-plan:focus-visible {
		box-shadow: 0 0 0 2px var(--kit-accent-line, var(--kit-accent));
	}
	.walls {
		fill: var(--kit-surface);
		stroke: var(--kit-ink-2);
		stroke-linejoin: miter;
	}
	.axis {
		fill: none;
		stroke: var(--kit-border-2);
	}
	.dim {
		fill: none;
		stroke: var(--kit-faint);
	}
	text {
		fill: var(--kit-ink-2);
		stroke: var(--kit-surface);
		paint-order: stroke;
		stroke-linejoin: round;
		font-family: var(--kit-sans);
		font-weight: 500;
	}
	.thing {
		fill: var(--kit-accent-soft-strong, var(--kit-accent-soft));
		stroke: var(--kit-accent);
	}
	.face {
		fill: none;
		stroke: var(--kit-accent);
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
