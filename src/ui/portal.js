/**
 * Sort un élément de son conteneur vers la racine du thème de l'outil (élément `[data-kit-root]`, qui porte
 * les jetons --kit-*, sinon `<body>`) : un parent en `container-type`, `transform` ou `overflow` ne le décale
 * ni ne le coupe plus (SlatShape, 2026-12-08 : bulle d'aide de la carte Scène coupée en mode timeline).
 * Usage : `<div use:portal>…</div>`.
 */
export function portal(node) {
	(document.querySelector('[data-kit-root]') ?? document.body).appendChild(node);
	// ⚠️ Svelte retire un bloc par sa PLAGE de nœuds : un élément déplacé ailleurs y échappe. Si le bloc parent
	// disparaît d'un coup, l'élément resterait à l'écran pour toujours : on l'enlève nous-mêmes.
	return {
		destroy() {
			node.remove();
		}
	};
}
