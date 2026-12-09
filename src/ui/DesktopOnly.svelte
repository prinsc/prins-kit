<script>
	// Éditeur réservé à un écran d'ordinateur (SlatShape 2026-12-09 : « sur mobile on ne peut pas, c'est trop
	// petit » ; Blondel aussi : « jamais d'éditeur sur téléphone ») : sous 760 px de large, ou en paysage de
	// téléphone (écran tactile bas), on ne monte PAS l'éditeur : un message et le retour à l'accueil. Réactif
	// (fenêtre agrandie = l'éditeur arrive). Rendu serveur : `small` faux, l'outil met `ssr = false` sur l'éditeur.
	// `title`, `text`, `back` (libellé), `href` (accueil) : textes de l'outil ; snippet `logo`.
	import { onMount } from 'svelte';

	let { title = '', text = '', back = '', href = '/', logo, children } = $props();

	const QUERY = '(max-width: 760px), (max-height: 480px) and (pointer: coarse)';
	let small = $state(typeof window !== 'undefined' && window.matchMedia(QUERY).matches);

	onMount(() => {
		const mq = window.matchMedia(QUERY);
		const on = () => (small = mq.matches);
		on();
		mq.addEventListener('change', on);
		return () => mq.removeEventListener('change', on);
	});
</script>

{#if small}
	<main class="kit-desk">
		{#if logo}{@render logo()}{/if}
		<h1>{title}</h1>
		<p>{text}</p>
		<a {href}>{back}</a>
	</main>
{:else}
	{@render children?.()}
{/if}

<style>
	.kit-desk {
		display: grid;
		align-content: center;
		justify-items: start;
		gap: 16px;
		min-height: 100dvh;
		max-width: 460px;
		margin: 0 auto;
		padding: 32px 24px;
		color: var(--kit-ink);
	}
	h1 {
		margin: 12px 0 0;
		font-family: var(--dfont, var(--kit-sans));
		font-size: 28px;
		line-height: 1.1;
		font-weight: var(--d2w, 700);
		letter-spacing: var(--d2t, -0.016em);
	}
	p {
		margin: 0;
		color: var(--kit-ink-2);
		font: 400 15px / 1.55 var(--kit-sans);
		text-wrap: pretty;
	}
	a {
		margin-top: 8px;
		padding: 11px 18px;
		border-radius: var(--kit-radius);
		background: var(--kit-primary);
		color: var(--kit-primary-ink);
		font: 600 14px var(--kit-sans);
		text-decoration: none;
	}
</style>
