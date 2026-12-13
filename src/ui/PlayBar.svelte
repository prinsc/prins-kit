<script>
	// Bandeau d'appel pleine largeur (« Simuler la découpe ») : rond de lecture, titre, phrase, action à droite.
	// Snippet `mark` : marque Pro devant l'action. Origine : SlatShape (vue « Plaques », 2026-11-17), kit 0.12.0.
	import { Play } from 'lucide-svelte';

	let { title = '', text = '', go = '', mark, onclick = () => {} } = $props();
</script>

<button type="button" class="kit-play" {onclick}>
	<span class="pl"><Play size={16} /></span>
	<span class="tx"><strong>{title}</strong><em>{text}</em></span>
	<span class="go">{@render mark?.()}{go} →</span>
</button>

<style>
	.kit-play {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		margin-bottom: 14px;
		padding: 12px 14px;
		border: 1px solid var(--kit-accent-line);
		background: linear-gradient(120deg, color-mix(in srgb, var(--kit-accent) 24%, var(--kit-surface)) 0%, var(--kit-surface) 70%);
		color: var(--kit-ink);
		border-radius: 10px;
		text-align: left;
		cursor: pointer;
		transition:
			border-color 0.15s,
			transform 0.15s,
			box-shadow 0.15s;
	}
	.kit-play:hover {
		border-color: var(--kit-accent);
		transform: translateY(-1px);
		box-shadow: var(--kit-shadow);
	}
	.kit-play:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 2px;
	}
	.pl {
		display: grid;
		place-items: center;
		flex: none;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		background: var(--kit-accent);
		color: var(--kit-accent-ink, #0b1f16);
	}
	.tx {
		display: flex;
		flex-direction: column;
		gap: 2px;
		flex: 1;
		min-width: 0;
	}
	strong {
		font: 600 14px var(--kit-sans);
	}
	em {
		font: 12px/1.4 var(--kit-sans);
		font-style: normal;
		color: var(--kit-muted);
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		flex: none;
		font: 600 12.5px var(--kit-sans);
		color: var(--kit-accent);
		white-space: nowrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.kit-play:hover {
			transform: none;
		}
	}
</style>
