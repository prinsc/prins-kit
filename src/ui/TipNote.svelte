<script>
	// Sous ce qui est réservé à Pro : un mot sur Ko-fi (SlatShape, puis le kit). `text` / `btn` : textes de l'outil.
	import { Coffee } from 'lucide-svelte';
	import { KOFI_URL } from '../support.js';

	let { text = '', btn = 'Ko-fi', compact = false } = $props();
</script>

<div class="tip" class:compact>
	<p>{text}</p>
	<a class="kofi" href={KOFI_URL} target="_blank" rel="noopener"><Coffee size={13} /> {btn}</a>
</div>

<style>
	.tip {
		display: flex;
		align-items: center;
		gap: 10px 12px;
		flex-wrap: wrap;
		padding: 10px 12px;
		border: 1px dashed var(--kit-border-2);
		background: var(--kit-surface-2);
		border-radius: var(--kit-radius);
	}
	p {
		flex: 1 1 200px;
		margin: 0;
		font-size: 12.5px;
		line-height: 1.45;
		color: var(--kit-ink-2);
		/* pas de mot seul sur la dernière ligne (2026-12-03) */
		text-wrap: pretty;
	}
	.compact p {
		font-size: 11.5px;
	}
	.kofi {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 28px;
		padding: 0 10px;
		border: 1px solid color-mix(in srgb, #72a5f2 70%, #000);
		background: #72a5f2;
		color: #10233f;
		border-radius: var(--kit-radius);
		font: 600 12px/1 var(--kit-sans);
		text-decoration: none;
		white-space: nowrap;
	}
	.kofi:hover {
		background: #86b3f5;
	}
	.kofi:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 2px;
	}
</style>
