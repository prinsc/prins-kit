<script>
	// Un symbole en isométrie QUI SE DESSINE (SlatShape, fenêtre Pro, 2026-12-09 ; kit 0.15.0 pour Blondel) : la grille
	// apparaît, les arêtes se tracent en vue éclatée (les pièces levées attendent au-dessus), les faces se remplissent,
	// puis les pièces levées descendent et s'emboîtent. Une seule fois : ensuite plus rien ne bouge (au survol, elles se
	// soulèvent un peu). Sans animation (réglage du système) : l'image finale tout de suite. Fait pour une scène SOMBRE
	// (grille claire). `geo` = `isoExtrude(…)` (`isoMark.js`) ; `color` = couleur de la face avant (dessus plus clair,
	// flanc plus sombre).
	let { geo, color = 'var(--kit-accent)' } = $props();
	const vb = $derived(`${geo.box[0]} ${geo.box[1]} ${geo.box[2] - geo.box[0]} ${geo.box[3] - geo.box[1]}`);
	const uid = $props.id();
	// rang de chaque face dans le dessin (les arêtes se tracent l'une après l'autre)
	const ranked = $derived.by(() => {
		let k = 0;
		return geo.pieces.map((p) => ({ ...p, faces: p.faces.map((f) => ({ ...f, k: k++ })) }));
	});
	const mix = (s) => `color-mix(in srgb, var(--top) ${Math.round((1 - s) * 100)}%, var(--side))`;
	const x0 = $derived(geo.box[0]);
	const y0 = $derived(geo.box[1]);
	const x1 = $derived(geo.box[2]);
	const y1 = $derived(geo.box[3]);
</script>

<svg class="iso" viewBox={vb} preserveAspectRatio="xMidYMid meet" aria-hidden="true" style:--c={color}>
	<defs>
		<pattern id="{uid}-grid" width={geo.grid.w} height={geo.grid.h} patternUnits="userSpaceOnUse">
			<path d="M0 0V{geo.grid.h}M{geo.grid.w / 2} 0V{geo.grid.h}M0 {geo.grid.h}L{geo.grid.w} 0M0 0L{geo.grid.w} {geo.grid.h}" />
		</pattern>
		<radialGradient id="{uid}-fade" cx="50%" cy="50%" r="50%">
			<stop offset="0" stop-color="#fff" />
			<stop offset="1" stop-color="#fff" stop-opacity="0" />
		</radialGradient>
		<mask id="{uid}-mask" maskContentUnits="userSpaceOnUse">
			<rect x={x0 - 400} y={y0 - 60} width={x1 - x0 + 800} height={y1 - y0 + 120} fill="url(#{uid}-fade)" />
		</mask>
	</defs>
	<rect class="grid" x={x0 - 400} y={y0 - 60} width={x1 - x0 + 800} height={y1 - y0 + 120} fill="url(#{uid}-grid)" mask="url(#{uid}-mask)" />
	{#if geo.frame}<path class="frame" d={geo.frame} pathLength="1" />{/if}
	{#each ranked as p (p.name)}
		<g class="piece" class:lifted={p.lift > 0} style:--lift="{p.lift}px">
			<g class="hover">
				{#each p.faces as f (f.k)}
					{#if f.fills}
						{#each f.fills as s, j (j)}
							<path class="face fill" d={s.d} style:fill={mix(s.shade)} style:stroke={mix(s.shade)} style:--k={f.k} />
						{/each}
					{:else}
						<path class="face {f.kind}" d={f.d} fill-rule="evenodd" style:--k={f.k} />
					{/if}
				{/each}
				{#each p.faces as f (f.k)}
					<path class="edge" d={f.d} pathLength="1" style:--k={f.k} />
				{/each}
			</g>
		</g>
	{/each}
</svg>

<style>
	.iso {
		--top: color-mix(in srgb, var(--c) 45%, #fff);
		--side: color-mix(in srgb, var(--c) 52%, #000);
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.grid {
		opacity: 0;
		animation: fade 0.7s ease 0.05s forwards;
	}
	pattern path {
		fill: none;
		stroke: rgb(255 255 255 / 0.1);
		stroke-width: 1.8;
	}
	.frame {
		fill: none;
		stroke: var(--c);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation:
			draw 0.6s cubic-bezier(0.5, 0, 0.2, 1) 0.1s forwards,
			dim 0.5s ease 1.5s forwards;
	}
	.edge {
		fill: none;
		stroke: var(--c);
		stroke-width: 1.3;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: draw 0.5s cubic-bezier(0.5, 0, 0.2, 1) calc(0.25s + var(--k) * 55ms) forwards;
	}
	.face {
		opacity: 0;
		animation: fade 0.35s ease calc(0.95s + var(--k) * 40ms) forwards;
	}
	/* un segment d'arrondi touche le suivant : un trait de sa couleur bouche le liseré entre les deux */
	.face.fill {
		stroke-width: 0.4;
	}
	.face.front {
		fill: var(--c);
	}
	.face.top {
		fill: var(--top);
	}
	.face.side {
		fill: var(--side);
	}
	/* les pièces levées pendant le dessin descendent et s'emboîtent */
	.piece.lifted {
		transform: translateY(calc(var(--lift) * -1));
		animation: land 0.6s cubic-bezier(0.3, 1.45, 0.55, 1) 1.45s forwards;
	}
	.hover {
		transition: transform 0.35s cubic-bezier(0.3, 1.4, 0.5, 1);
	}
	.iso:hover .lifted .hover {
		transform: translateY(-6px);
	}
	@keyframes draw {
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes fade {
		to {
			opacity: 1;
		}
	}
	@keyframes dim {
		to {
			opacity: 0.22;
		}
	}
	@keyframes land {
		to {
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.grid,
		.frame,
		.edge,
		.face,
		.piece.lifted {
			animation: none;
			opacity: 1;
			stroke-dashoffset: 0;
			transform: none;
		}
		.frame {
			opacity: 0.22;
		}
		.hover {
			transition: none;
		}
	}
</style>
