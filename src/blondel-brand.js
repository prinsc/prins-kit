// GÉNÉRÉ par blondel/docs/logo/kit/build.py : ne pas modifier à la main (relancer le script).
// Logo Blondel (2026-12-11) : « Blondel » dessiné de zéro, chaque lettre a un nez de marche (coin haut-droit
// arrondi) ; le B a le profil de deux marches et sert de symbole. y vers le bas, ligne de base à 160.

/** Mesures du dessin (unités) : fût, traverse, hauteur d'x, capitale, ascendante, nez, approche, giron du B. */
export const BLONDEL_METRICS = { stem: 30, bar: 26, xh: 112, cap: 150, asc: 160, nose: 14, gap: 16, giron: 34, base: 160, bUpper: 102, bLower: 78 };

/** Le symbole (le B) : boîte 136 × 150 posée en y = 10. */
export const BLONDEL_SYMBOL = { x: 0, y: 10, w: 136, h: 150, d: 'M0 10H88A14 14 0 0 1 102 24V82H122A14 14 0 0 1 136 96V160H0ZM30 36V82H72V36ZM30 108V134H106V108Z' };

/** Le nom : 676 × 160, une entrée par lettre (le B en premier). */
export const BLONDEL_WORD = {
	w: 676,
	h: 160,
	letters: [
		{ ch: 'B', x: 0, w: 136, d: 'M0 10H88A14 14 0 0 1 102 24V82H122A14 14 0 0 1 136 96V160H0ZM30 36V82H72V36ZM30 108V134H106V108Z' },
		{ ch: 'l', x: 152, w: 30, d: 'M152 0H168A14 14 0 0 1 182 14V160H152Z' },
		{ ch: 'o', x: 198, w: 96, d: 'M198 48H280A14 14 0 0 1 294 62V160H198ZM228 74V134H264V74Z' },
		{ ch: 'n', x: 310, w: 96, d: 'M310 48H392A14 14 0 0 1 406 62V160H376V74H340V160H310Z' },
		{ ch: 'd', x: 422, w: 96, d: 'M422 48H488V0H504A14 14 0 0 1 518 14V160H422ZM452 74V134H488V74Z' },
		{ ch: 'e', x: 534, w: 96, d: 'M534 48H616A14 14 0 0 1 630 62V117H564V134H630V160H534ZM564 74V91H600V74Z' },
		{ ch: 'l', x: 646, w: 30, d: 'M646 0H662A14 14 0 0 1 676 14V160H646Z' }
	]
};

/** Couleurs (CMJN approché par un profil générique : à valider sur épreuve). */
export const BLONDEL_COLORS = {"green": {"hex": "#3ecf8e", "rgb": [62, 207, 142], "cmyk": [54, 0, 49, 0]}, "greenLight": {"hex": "#16a06a", "rgb": [22, 160, 106], "cmyk": [79, 4, 73, 3]}, "forest": {"hex": "#0f3424", "rgb": [15, 52, 36], "cmyk": [82, 38, 74, 64]}, "ink": {"hex": "#121212", "rgb": [18, 18, 18], "cmyk": [75, 71, 66, 76]}, "white": {"hex": "#ffffff", "rgb": [255, 255, 255], "cmyk": [0, 0, 0, 0]}};
