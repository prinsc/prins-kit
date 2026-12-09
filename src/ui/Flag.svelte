<script>
	// Drapeau d'une langue (SlatShape, 2026-11-25 : « dans le choix des langues, mets le drapeau » ; dans le kit le
	// 2026-12-09 pour tous les outils). En SVG : Windows n'affiche pas les drapeaux émoji.
	// fr France, en Royaume-Uni, nl Pays-Bas, es Espagne, ru Russie, sw Tanzanie (le swahili y est langue nationale),
	// de Allemagne, it Italie, pt / pt-BR Brésil (les textes portugais des outils sont brésiliens), pt-PT Portugal.
	// Langue inconnue : un rectangle neutre (l'alignement du menu ne bouge pas).
	let { id = 'fr', size = 16 } = $props();
	const code = $derived(
		(() => {
			const c = String(id).toLowerCase();
			if (c === 'pt-pt') return 'pt-pt';
			if (c === 'pt' || c === 'pt-br') return 'br';
			return c.split('-')[0];
		})()
	);
</script>

<svg class="kit-flag" width={size} height={Math.round(size * 0.7)} viewBox="0 0 30 21" aria-hidden="true">
	{#if code === 'fr'}
		<rect width="10" height="21" fill="#0055a4" /><rect x="10" width="10" height="21" fill="#fff" /><rect x="20" width="10" height="21" fill="#ef4135" />
	{:else if code === 'en'}
		<rect width="30" height="21" fill="#012169" />
		<path d="M0 0 30 21M30 0 0 21" stroke="#fff" stroke-width="4.2" />
		<path d="M0 0 30 21M30 0 0 21" stroke="#c8102e" stroke-width="1.6" />
		<path d="M15 0v21M0 10.5h30" stroke="#fff" stroke-width="7" />
		<path d="M15 0v21M0 10.5h30" stroke="#c8102e" stroke-width="4" />
	{:else if code === 'nl'}
		<rect width="30" height="7" fill="#ae1c28" /><rect y="7" width="30" height="7" fill="#fff" /><rect y="14" width="30" height="7" fill="#21468b" />
	{:else if code === 'es'}
		<rect width="30" height="21" fill="#aa151b" /><rect y="5.25" width="30" height="10.5" fill="#f1bf00" />
	{:else if code === 'ru'}
		<rect width="30" height="7" fill="#fff" /><rect y="7" width="30" height="7" fill="#0039a6" /><rect y="14" width="30" height="7" fill="#d52b1e" />
	{:else if code === 'sw'}
		<rect width="30" height="21" fill="#1eb53a" />
		<path d="M30 0V21H0Z" fill="#00a3dd" />
		<path d="M0 21 30 0" stroke="#fcd116" stroke-width="7" />
		<path d="M0 21 30 0" stroke="#000" stroke-width="4.6" />
	{:else if code === 'de'}
		<rect width="30" height="7" fill="#000" /><rect y="7" width="30" height="7" fill="#dd0000" /><rect y="14" width="30" height="7" fill="#ffce00" />
	{:else if code === 'it'}
		<rect width="10" height="21" fill="#009246" /><rect x="10" width="10" height="21" fill="#fff" /><rect x="20" width="10" height="21" fill="#ce2b37" />
	{:else if code === 'br'}
		<rect width="30" height="21" fill="#009c3b" />
		<path d="M15 2.4 27.4 10.5 15 18.6 2.6 10.5Z" fill="#ffdf00" />
		<circle cx="15" cy="10.5" r="4.7" fill="#002776" />
		<path d="M10.5 9.6q4.5-1.4 9 1.4" stroke="#fff" stroke-width="0.9" fill="none" />
	{:else if code === 'pt-pt'}
		<rect width="30" height="21" fill="#ff0000" /><rect width="12" height="21" fill="#006600" />
		<circle cx="12" cy="10.5" r="3.6" fill="#ffcc00" /><circle cx="12" cy="10.5" r="2.2" fill="#ff0000" />
	{:else}
		<rect width="30" height="21" fill="var(--kit-surface-3, #888)" />
	{/if}
</svg>

<style>
	.kit-flag {
		flex: none;
		display: inline-block;
		border-radius: 2px;
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.18);
		vertical-align: middle;
		overflow: hidden;
	}
</style>
