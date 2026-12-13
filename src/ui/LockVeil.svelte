<script>
	// Par-dessus un écran Pro flouté (valeurs fictives derrière) : une phrase, un bouton. Ni carte ni badge (SlatShape,
	// 2026-11-17 : « je déteste les signatures »). Le parent est en `position: relative` ; il floute et rend inerte
	// l'écran du dessous. Origine : SlatShape (et la copie de Blondel), kit 0.12.0.
	let { text = '', cta = '', onunlock = () => {} } = $props();
</script>

<div class="veil">
	<p>{text}</p>
	<button type="button" onclick={onunlock}>{cta}</button>
</div>

<style>
	.veil {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		padding: 24px;
		text-align: center;
		background: radial-gradient(50% 40% at 50% 50%, color-mix(in srgb, var(--kit-bg) 70%, transparent), transparent 100%);
	}
	p {
		max-width: 460px;
		margin: 0;
		font: 500 14px/1.45 var(--kit-sans);
		color: var(--kit-ink);
		text-wrap: balance;
	}
	button {
		height: 34px;
		padding: 0 16px;
		border: 1px solid var(--kit-primary-line);
		background: var(--kit-primary);
		color: var(--kit-primary-ink);
		border-radius: var(--kit-radius);
		font: 500 13px var(--kit-sans);
		cursor: pointer;
	}
	button:hover {
		background: var(--kit-primary-hover);
	}
	button:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 2px;
	}
</style>
