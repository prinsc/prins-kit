<script>
	// Quadrillage de composition par-dessus la caméra qui filme (jamais dans la vidéo) : `box` = cadre en px dans son
	// parent positionné, `kind` = CAM_GRIDS, `portrait` = vidéo verticale. Tracés : `camGridShapes` (camGrid.js).
	import { camGridShapes } from './camGrid.js';

	let { box = null, kind = 'none', portrait = false } = $props();
	const shapes = $derived(camGridShapes(kind, box, portrait));
</script>

{#if box && kind !== 'none'}
	<svg class="cgrid" style:left="{box.left}px" style:top="{box.top}px" style:width="{box.w}px" style:height="{box.h}px" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
		{#each shapes.R as r, i (i)}<rect x={r.x} y={r.y} width={r.w} height={r.h} class:dash={r.dash} vector-effect="non-scaling-stroke" />{/each}
		{#each shapes.L as l, i (i)}<line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} class:soft={l.soft} vector-effect="non-scaling-stroke" />{/each}
	</svg>
{/if}

<style>
	.cgrid {
		position: absolute;
		pointer-events: none;
		overflow: visible;
		filter: drop-shadow(0 0 1px rgba(0, 0, 0, 0.7));
	}
	.cgrid line,
	.cgrid rect {
		fill: none;
		stroke: rgba(255, 255, 255, 0.62);
		stroke-width: 1;
	}
	.cgrid line.soft {
		stroke: rgba(255, 255, 255, 0.32);
	}
	.cgrid rect.dash {
		stroke-dasharray: 5 4;
	}
</style>
