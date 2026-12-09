<script>
	// Marque discrète des fonctions Pro (SlatShape, 2026-11-18, puis le kit) ; clic → page Pro de l'outil
	// (nouvel onglet par défaut : l'éditeur reste ouvert). Pro = l'ÉTINCELLE dorée (choisie le 2026-11-25) ;
	// gratuit (`free`) = anneau vert. Un <span> : il peut vivre dans un bouton.
	// `href` : page Pro (null = pas de lien) ; `tip` : infobulle (texte de l'outil) ; `deco` : simple emblème
	// (ni lien, ni focus, ni bulle) ; `onclick` : remplace la navigation (ex. ouvrir la fenêtre Pro de l'outil).
	import { tooltip } from '../tooltip.js';
	let { free = false, newTab = true, deco = false, href = null, tip = '', onclick = null } = $props();
	// dégradé de l'étincelle : un id par instance (plusieurs marques sur la page)
	const pid = $props.id();
	const gid = `pm-g${pid}`;
	function go(e) {
		e.preventDefault();
		e.stopPropagation();
		if (onclick) return onclick(e);
		if (!href) return;
		if (newTab) window.open(href, '_blank', 'noopener');
		else location.href = href;
	}
</script>

{#if free}
	<span class="pm free" role="img" aria-label={tip} use:tooltip={tip}><span class="d"></span></span>
{:else if deco}
	<span class="pm v-spark deco" aria-hidden="true">
		<svg viewBox="0 0 14 14"><defs><linearGradient id={gid} x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="#fff7b8" /><stop offset="0.5" stop-color="#ffd84a" /><stop offset="1" stop-color="#f5a000" /></linearGradient></defs><path d="M7 0.8 8.3 5.7 13.2 7 8.3 8.3 7 13.2 5.7 8.3 0.8 7 5.7 5.7Z" fill={`url(#${gid})`} /></svg>
		<span class="tw tr"></span><span class="tw bl"></span>
	</span>
{:else}
	<span class="pm v-spark" role="link" tabindex="0" aria-label={tip} use:tooltip={tip} onclick={go} onpointerdown={(e) => e.stopPropagation()} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && go(e)}>
		<!-- étincelle dorée + deux mini-étoiles qui scintillent tour à tour (haut à droite, bas à gauche) -->
		<svg viewBox="0 0 14 14" aria-hidden="true"><defs><linearGradient id={gid} x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="#fff7b8" /><stop offset="0.5" stop-color="#ffd84a" /><stop offset="1" stop-color="#f5a000" /></linearGradient></defs><path d="M7 0.8 8.3 5.7 13.2 7 8.3 8.3 7 13.2 5.7 8.3 0.8 7 5.7 5.7Z" fill={`url(#${gid})`} /></svg>
		<span class="tw tr"></span><span class="tw bl"></span>
	</span>
{/if}

<style>
	.pm {
		--pm-a: var(--hot, #3ecf8e);
		--pm-b: color-mix(in srgb, var(--hot, #3ecf8e) 50%, #e2ff4a);
		display: inline-grid;
		place-items: center;
		width: 14px;
		height: 14px;
		flex: none;
		vertical-align: middle;
		border-radius: 50%;
		cursor: pointer;
	}
	.pm svg {
		width: 12px;
		height: 12px;
		overflow: visible;
		transition: transform 0.15s ease, filter 0.15s ease;
	}
	.pm:hover svg,
	.pm:focus-visible svg {
		transform: scale(1.25);
	}
	.pm:focus-visible {
		outline: 2px solid var(--pm-a);
		outline-offset: 1px;
	}
	/* pastille de l'anneau « gratuit » */
	.d {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: #ffe474;
		transition: transform 0.12s ease, box-shadow 0.12s ease;
	}
	/* étincelle (2026-11-25, choisie : « en jaune, avec effet de dégradé, des minis étoiles autour, une
	   mini animation ») : l'étoile respire à peine ; deux mini-étoiles apparaissent puis s'éteignent
	   tour à tour, avec un long repos. Transform + opacity seulement (composées par le GPU). */
	.v-spark {
		position: relative;
		overflow: visible;
	}
	.v-spark svg {
		filter: drop-shadow(0 0 2px rgba(255, 196, 40, 0.65));
		animation: pm-breathe 3.2s ease-in-out infinite;
	}
	.v-spark:hover svg,
	.v-spark:focus-visible svg {
		animation: none;
		transform: scale(1.3) rotate(45deg);
	}
	.tw {
		position: absolute;
		width: 5px;
		height: 5px;
		background: linear-gradient(135deg, #fffbd6, #ffd84a 55%, #f5a000);
		clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
		opacity: 0;
		transform: scale(0);
		pointer-events: none;
		animation: pm-twinkle 3.2s ease-in-out infinite;
	}
	.tw.tr {
		top: -3px;
		right: -4px;
	}
	.tw.bl {
		bottom: -2px;
		left: -3px;
		width: 4px;
		height: 4px;
		animation-delay: 0.55s;
	}
	/* au survol : les deux mini-étoiles jaillissent ensemble, plus vite */
	.v-spark:hover .tw {
		animation-duration: 1.1s;
		animation-delay: 0s;
	}
	.v-spark:hover .tw.bl {
		animation-delay: 0.18s;
	}
	@keyframes pm-breathe {
		0%,
		100% {
			transform: scale(1);
		}
		12% {
			transform: scale(1.12) rotate(8deg);
		}
		30% {
			transform: scale(1);
		}
	}
	@keyframes pm-twinkle {
		0% {
			opacity: 0;
			transform: scale(0) rotate(0deg);
		}
		10% {
			opacity: 1;
			transform: scale(1) rotate(45deg);
		}
		24% {
			opacity: 0;
			transform: scale(0.2) rotate(90deg);
		}
		100% {
			opacity: 0;
			transform: scale(0) rotate(90deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.v-spark svg,
		.tw {
			animation: none;
		}
		.tw {
			opacity: 0.9;
			transform: scale(0.8);
		}
	}
	/* réglage « Animations » coupé (Paramètres) : étoiles posées, immobiles */
	:global(.nomotion) .v-spark svg,
	:global(.nomotion) .tw {
		animation: none;
	}
	:global(.nomotion) .tw {
		opacity: 0.9;
		transform: scale(0.8);
	}
	.deco {
		cursor: default;
	}
	/* gratuit : un anneau vert, rien à cliquer */
	.free {
		cursor: default;
	}
	.free .d {
		background: transparent;
		box-shadow: inset 0 0 0 1.5px var(--kit-accent, #3ecf8e);
	}
	.free:hover .d {
		transform: none;
	}
</style>
