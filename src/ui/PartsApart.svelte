<script>
	// Pièces « à faire à part » : hors des plaques imbriquées, toujours dans le projet. Une ligne par famille : pastilles
	// (clic = choisir la pièce, flèche = la remettre) ou un simple texte (`refs`, `note`) pour ce qui n'a pas sa place sur
	// une plaque. Origine : SlatShape (vue « Plaques », 2026-11-18), kit 0.12.0.
	//  - `rows` : [{ key, label, parts?: [{ id, name, tip?, back? }], refs?, note? }] ; `back` faux = ne revient jamais ;
	//  - `selection` : ids choisis ; `onpick(id, ajouter)` ; `onback(ids)` (null = tout remettre, si `reset`) ;
	//  - `backLabel(nom)` : infobulle de la flèche.
	import { PackageOpen, Undo2 } from 'lucide-svelte';
	import { tooltip } from '../tooltip.js';

	let { title = '', text = '', rows = [], selection = [], reset = '', backLabel = (n) => n, onpick = () => {}, onback = () => {} } = $props();
	const sel = $derived(new Set(selection));
	const canReset = $derived(!!reset && rows.some((r) => r.parts?.some((p) => p.back !== false)));
</script>

{#if rows.length}
	<section class="kit-apart">
		<header>
			<PackageOpen size={14} />
			<strong>{title}</strong>
			{#if canReset}<button type="button" class="all" onclick={() => onback(null)}><Undo2 size={12} /> {reset}</button>{/if}
		</header>
		{#if text}<p>{text}</p>{/if}
		{#each rows as r (r.key)}
			<div class="row">
				<span class="k">{r.label}</span>
				{#each r.parts ?? [] as p (p.id)}
					<span class="chip" class:sel={sel.has(p.id)}>
						<button type="button" class="id" use:tooltip={p.tip ?? ''} onclick={(e) => onpick(p.id, e.shiftKey || e.metaKey || e.ctrlKey)}>{p.name ?? p.id}</button>
						{#if p.back !== false}<button type="button" class="back" aria-label={backLabel(p.name ?? p.id)} use:tooltip={backLabel(p.name ?? p.id)} onclick={() => onback([p.id])}><Undo2 size={11} /></button>{/if}
					</span>
				{/each}
				{#if r.refs}<span class="refs">{r.refs}</span>{/if}
				{#if r.note}<em>{r.note}</em>{/if}
			</div>
		{/each}
	</section>
{/if}

<style>
	.kit-apart {
		margin-bottom: 14px;
		padding: 10px 12px;
		border: 1px dashed var(--kit-accent-line);
		background: var(--kit-surface);
		border-radius: var(--kit-radius);
		font-family: var(--kit-sans);
	}
	header {
		display: flex;
		align-items: center;
		gap: 7px;
		min-height: 26px;
		color: var(--kit-ink);
		font-size: 13px;
	}
	strong {
		flex: 1;
		font-weight: 600;
	}
	.all {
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
	.all:hover {
		color: var(--kit-ink);
		border-color: var(--kit-accent-line);
	}
	p {
		margin: 6px 0 8px;
		font-size: 12px;
		color: var(--kit-muted);
	}
	.row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px;
		min-height: 24px;
		margin-top: 4px;
		font-size: 11.5px;
		color: var(--kit-ink-2);
	}
	.k {
		min-width: 92px;
		padding-right: 8px;
		color: var(--kit-muted);
	}
	.row em {
		margin-left: 4px;
		font-style: normal;
		color: var(--kit-muted);
	}
	.refs,
	.id {
		font-family: var(--kit-mono);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		border: 1px solid var(--kit-border-2);
		border-radius: 999px;
		background: var(--kit-surface-2);
		overflow: hidden;
	}
	.chip.sel {
		border-color: var(--kit-accent);
		background: var(--kit-accent-soft);
	}
	.chip button {
		display: inline-flex;
		align-items: center;
		height: 22px;
		padding: 0 7px;
		border: 0;
		background: none;
		color: var(--kit-ink-2);
		font-size: 11px;
		cursor: pointer;
	}
	.chip .back {
		padding: 0 6px 0 3px;
		color: var(--kit-muted);
	}
	.chip button:hover {
		color: var(--kit-accent);
	}
	button:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: -2px;
	}
</style>
