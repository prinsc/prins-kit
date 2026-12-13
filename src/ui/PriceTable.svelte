<script>
	// Tableau des prix d'achat au m², par matière et par épaisseur, modifiable (onglet « Coût » de SlatShape et de
	// Blondel). Une valeur à soi est entourée. Le composant ne garde rien : `own` = { matière: { épaisseur: €/m² } } et
	// `onset(id, épaisseur, valeur)`, `onreset()`. `ids` : matières du projet ; `all` : toutes (bouton « plus »).
	// Textes : `t` / `num` de l'outil, clés `co.prices`, `co.prices.p`, `co.prices.reset`, `co.allMats`, `co.lessMats`,
	// `mat.<id>`. Origine : SlatShape, kit 0.12.0.
	import { RotateCcw } from 'lucide-svelte';
	import { materialById, thicknessesOf } from '../cnc/materials.js';

	let {
		ids = [],
		all = [],
		own = {},
		thicknesses = thicknessesOf,
		t = (k) => k,
		num = (v, d = 0) => Number(v).toFixed(d),
		onset = () => {},
		onreset = () => {}
	} = $props();

	let more = $state(false);
	const rows = $derived(more ? all : all.filter((id) => ids.includes(id)));
</script>

<div class="kit-prices">
	<header>
		<h3>{t('co.prices')}</h3>
		<button type="button" class="ghost" onclick={onreset}><RotateCcw size={12} /> {t('co.prices.reset')}</button>
	</header>
	<p>{t('co.prices.p')}</p>
	<div class="rows">
		{#each rows as id (id)}
			<div class="row">
				<span class="nm">{t(`mat.${id}`)}</span>
				<div class="cells">
					{#each thicknesses(id) as th (th)}
						{@const mine = own[id]?.[th]}
						<label class:edited={mine != null}>
							<span>{num(th, Number.isInteger(th) ? 0 : 1)} mm</span>
							<input type="number" min="0" step="0.5" value={mine ?? materialById(id).price[th]} onchange={(e) => onset(id, th, Math.max(0, Number(e.currentTarget.value) || 0))} />
						</label>
					{/each}
				</div>
			</div>
		{/each}
	</div>
	<button type="button" class="link" onclick={() => (more = !more)}>{more ? t('co.lessMats') : t('co.allMats')}</button>
</div>

<style>
	.kit-prices {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
		font-family: var(--kit-sans);
		color: var(--kit-ink);
		container-type: inline-size;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	h3 {
		margin: 0;
		font: 600 13.5px/1.3 var(--kit-sans);
	}
	p {
		margin: 0;
		font-size: 12px;
		line-height: 1.45;
		color: var(--kit-muted);
	}
	.rows {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-top: 8px;
	}
	.row {
		display: grid;
		grid-template-columns: 190px minmax(0, 1fr);
		gap: 10px;
		align-items: center;
	}
	.nm {
		font-size: 12.5px;
		color: var(--kit-ink-2);
	}
	.cells {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 2px;
		font: 10.5px var(--kit-mono);
		color: var(--kit-muted);
	}
	input {
		width: 66px;
		height: 26px;
		padding: 0 6px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink);
		border-radius: 4px;
		font: 500 12px var(--kit-mono);
		text-align: right;
	}
	.edited input {
		border-color: var(--kit-accent);
	}
	.ghost {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 26px;
		padding: 0 9px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink-2);
		border-radius: var(--kit-radius);
		font: 500 11.5px var(--kit-sans);
		cursor: pointer;
	}
	.ghost:hover {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	.link {
		align-self: flex-start;
		margin-top: 8px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--kit-accent);
		font: 500 12px var(--kit-sans);
		cursor: pointer;
	}
	button:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
	@container (max-width: 560px) {
		.row {
			grid-template-columns: 1fr;
		}
	}
</style>
