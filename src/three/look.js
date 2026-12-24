/**
 * Réglages d'une mise en scène 3D (kit 0.17.0 : « tout ce qui est décor, photo, vidéo, édition, rendu et papier, on peut
 * le mettre dans le kit, ça va être la même chose partout ») : qualité, sol, fond, socle, rideaux, lampes, anneau lumineux,
 * soleil, ciel, effets, caméra, vidéo. Module PUR (sans three.js) : un outil normalise et enregistre sa scène sans charger
 * la 3D. Noms des réglages : ceux de SlatShape (`wallMaterial`, `lampCount`, `fxBloom`…) et de Blondel (`ringDia`…).
 *
 *   const { LOOK_DEFAULTS, normLook, lookDiff } = createLook({ tours, defaults: { floorMaterial: 'beton' }, fields });
 *
 * `defaults` : les défauts propres à l'outil ; `fields` : ses réglages en plus, `{ clé: (valeur, défaut) => valeur bornée }`
 * (leur défaut est dans `defaults`). Longueurs en mm, angles en °. `null` ou 0 (selon le réglage) = automatique.
 */
import { WALL_MATERIALS, FLOORS, AMBIANCES, SKIES, PLINTHS } from './catalog.js';
import { normHand } from './handheld.js';
import { normShot } from './shot.js';
import { STAND_EDGES } from './stand.js';
import { normMoves } from './tour.js';
import { VIDEO_FORMATS } from './videoFormat.js';

export const LOOK_V = 1;
/** Autour de l'objet : rien (le sol se fond dans le fond de la vue), un mur derrière lui, une pièce fermée (`room.js`). */
export const ROOMS = ['aucun', 'mur', 'piece'];
/** Formes de pièce toutes prêtes : l'arrondi de ses angles, en % (0 = angles droits, 100 = ronde). */
export const ROOM_SHAPES = [
	{ id: 'carree', round: 0 },
	{ id: 'arrondie', round: 30 },
	{ id: 'ronde', round: 100 }
];
/** Places toutes prêtes dans la pièce, en % de ce qui est libre (x : vers la droite, z : vers l'avant). */
export const ROOM_PLACES = [
	{ id: 'milieu', x: 0, z: 0 },
	{ id: 'mur', x: 0, z: -100 },
	{ id: 'angle', x: -100, z: -100 }
];
/** Socle sous l'objet. */
export const STANDS = ['aucun', 'rond', 'carre'];
/**
 * Matières du socle : `tex` = texture de la scène, `tint` = prend la couleur `standColor` (les autres se teintent si on veut :
 * `standTint`), `metal`, `gloss` = brillance naturelle (%), `base` = sa teinte naturelle,
 * `img` = nom de la vignette s'il n'est pas celui de la matière.
 */
export const STAND_MATERIALS = [
	{ id: 'uni', tex: null, tint: true, rough: 0.6, gloss: 39 },
	{ id: 'laque', tex: null, tint: true, rough: 0.14, gloss: 92 },
	{ id: 'metal', tex: null, tint: true, metal: true, rough: 0.34, gloss: 68 },
	{ id: 'platre', tex: 'grey_plaster', tile: 1.6, tint: true, gloss: 12, img: 'mur-chaux' },
	{ id: 'beton', tex: 'concrete_floor_worn_001', tile: 1.4, gloss: 22 },
	{ id: 'pierre', tex: 'marble_01', tile: 1.5, gloss: 22 },
	{ id: 'ardoise', tex: 'granite_tile', tile: 2.3, gloss: 22 },
	{ id: 'terrazzo', tex: 'terrazzo_tiles', tile: 1.6, gloss: 22 },
	{ id: 'chene', tex: 'laminate_floor_02', tile: 1.7, gloss: 22 },
	{ id: 'noyer', tex: 'wood_floor', tile: 1.7, gloss: 22 },
	{ id: 'cheneMassif', tex: 'oak_veneer_01', tile: 1.2, gloss: 22, img: 'chene-massif' },
	{ id: 'noyerMassif', tex: 'american_walnut_veneer', tile: 1.2, base: '#d29a72', gloss: 22, img: 'noyer-massif' }
];
export const STAND_COLORS = ['#f2f0ec', '#d8d3ca', '#8d8a85', '#4a4742', '#1d1d1f', '#5c1f24', '#1f2f4a', '#c9a24c'];
/** Teintes d'une matière à texture (elles s'y mêlent : le bois garde ses veines). */
export const STAND_TINTS = ['#ead9bd', '#c79a68', '#8f5f3d', '#6b625a', '#8d9a8c', '#8c4a48', '#5a6d8c'];
export const CURTAIN_COLORS = ['#5c1f24', '#2b2b2e', '#d8cbb5', '#1f2f4a', '#2f4a3a', '#efe9df', '#8a5a3c'];
export const RIM_COLORS = ['#6aa8ff', '#ff7a3d', '#ff4fd8', '#1fef9b', '#ffffff'];

const BASE = {
	v: LOOK_V,
	quality: 'edition', // 'edition' (vue de travail) | 'rendu'
	renderStyle: 'realiste', // 'realiste' | 'dessin' (maquette en papier)
	// surfaces
	room: 'mur',
	wallMaterial: 'peinture',
	wall: '#d9d6d0',
	wallGap: null, // mm : du dos de l'objet au mur (`room: 'mur'`)
	roomRound: 0, // % : arrondi des angles de la pièce (0 = droits, 100 = ronde)
	roomWidth: null, // mm
	roomDepth: null, // mm
	roomX: 0, // place de l'objet dans la pièce, % de ce qui est libre (−100 = contre le mur de gauche, 100 = de droite)
	roomZ: 0, // (−100 = contre le mur du fond, 100 = contre celui de devant)
	plinth: 'droite',
	plinthHeight: 80, // mm
	plinthDepth: 15, // mm
	plinthColor: '#f2f0ec',
	floor: true,
	floorMaterial: 'beton',
	floorColor: '#8d8a85',
	stand: 'aucun',
	standMaterial: 'uni',
	standColor: '#dcd9d3',
	standHeight: 200, // mm
	standSize: 0, // mm (Ø ou côté), 0 = d'après l'objet
	standDepth: 0, // mm, 0 = comme la largeur (sinon : un ovale, un rectangle)
	standCorner: 0, // % : arrondi des angles d'un socle carré
	standEdge: 'droit', // dessin du bord (`stand.js`)
	standEdgeSize: null, // mm, null = d'après la hauteur
	standEdgeBoth: false, // le même bord en bas
	standTint: '', // teinte d'une matière à texture ('' = naturelle)
	standGloss: null, // % : de mat à verni, null = celle de la matière
	// lumière
	sky: 'none',
	ambiance: 'jour',
	lightAzimuth: 35, // ° (0 = de face, 90 = de la droite)
	lightElevation: 50,
	shadows: true,
	lampType: 'spots', // 'spots' | 'none'
	lampCount: 3,
	lampPower: 1,
	lampTemp: 3200, // K
	lampColor: '', // '' = d'après la température
	lampHeight: null, // mm au-dessus de l'objet
	lampOffset: null, // mm entre l'axe de l'objet et les spots
	lampAngle: null, // ° (ouverture totale)
	lampBeam: false, // faisceaux visibles
	upLights: false, // spots posés au sol, tournés vers l'objet
	upCount: 3,
	upPower: 1,
	upTemp: 3000,
	upColor: '',
	upOffset: null, // mm entre l'axe de l'objet et les spots
	upAngle: null, // ° (ouverture totale)
	upAim: 50, // % de la hauteur de l'objet : ce qu'ils visent
	upTurn: 0, // ° : tourner l'ensemble autour de l'objet
	upBeam: false,
	ring: false, // anneau lumineux au-dessus de l'objet
	ringDia: 0, // mm, 0 = d'après l'objet
	ringHeight: 0, // mm au-dessus de l'objet, 0 = automatique
	ringBand: 60, // mm : hauteur du ruban
	ringPower: 1,
	ringTemp: 3000,
	ringColor: '',
	rim: false, // contre-jour de couleur, derrière l'objet
	rimPower: 1,
	rimColor: '#6aa8ff',
	headlight: false,
	headlightPower: 1,
	// décor
	curtains: false,
	curtainColor: '#5c1f24',
	curtainRound: false, // tout autour (sinon : derrière)
	curtainWidth: null, // mm : demi-largeur
	curtainDepth: null, // mm : recul
	human: false, // silhouette en carton, pour la taille
	humanSide: 'left', // 'left' | 'right'
	humanDist: 500, // mm : du flanc de l'objet à la silhouette
	humanHeight: 1750, // mm
	// caméra et effets
	fov: 35,
	ao: true,
	dof: false,
	grain: false,
	fxGrain: 50,
	fxVignette: 50,
	fxChroma: 0,
	fxBloom: 20,
	fxWarm: 0,
	fxContrast: 0,
	fxSat: 0,
	// vidéo
	videoFormat: '16:9',
	cameraPath: 'orbite',
	pathDuration: 10, // s
	pathDistance: 100, // %
	shot: null, // plan sur mesure de la timeline
	tour: [], // présentation composée : [{ id, d, on }]
	moves: [], // « Mes mouvements » de la présentation, copiés dans le projet
	hand: {}, // filmé au téléphone, par mouvement (%)
	handheldLens: true,
	handheldSeed: 1
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lookNum = (lo, hi) => (v, d) => (Number.isFinite(+v) && v !== '' && v !== null && v !== undefined ? clamp(+v, lo, hi) : d);
/** Nombre ou `null` (automatique). */
export const lookAuto = (lo, hi) => (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : clamp(+v, lo, hi));
export const lookBool = (v, d) => (typeof v === 'boolean' ? v : d);
export const lookColor = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
/** Couleur, ou '' = d'après la température. */
const tint = (v) => (v === '' ? '' : lookColor(v, ''));
export const lookOneOf = (list) => (v, d) => (list.includes(v) ? v : d);
const ids = (list) => list.map((x) => x.id);

/**
 * @param {object} o
 * @param {ReturnType<import('./tour.js').createTours>} o.tours  mouvements de caméra de l'outil
 * @param {object} [o.defaults]
 * @param {Record<string, (v: any, d: any, raw: any) => any>} [o.fields]
 */
export function createLook({ tours, defaults = {}, fields = {} }) {
	const LOOK_DEFAULTS = { ...BASE, ...defaults };
	const RULES = {
		quality: lookOneOf(['edition', 'rendu']),
		renderStyle: lookOneOf(['realiste', 'dessin']),
		room: lookOneOf(ROOMS),
		wallMaterial: lookOneOf(ids(WALL_MATERIALS)),
		wall: lookColor,
		wallGap: lookAuto(0, 20000),
		roomRound: lookNum(0, 100),
		roomWidth: lookAuto(1000, 40000),
		roomDepth: lookAuto(1000, 40000),
		roomX: lookNum(-100, 100),
		roomZ: lookNum(-100, 100),
		plinth: lookOneOf(ids(PLINTHS)),
		plinthHeight: lookNum(5, 1200),
		plinthDepth: lookNum(2, 300),
		plinthColor: lookColor,
		floor: lookBool,
		floorMaterial: lookOneOf(ids(FLOORS)),
		floorColor: lookColor,
		stand: lookOneOf(STANDS),
		standMaterial: lookOneOf(ids(STAND_MATERIALS)),
		standColor: lookColor,
		standHeight: lookNum(10, 3000),
		standSize: lookNum(0, 20000),
		standDepth: lookNum(0, 20000),
		standCorner: lookNum(0, 100),
		standEdge: lookOneOf(STAND_EDGES),
		standEdgeSize: lookAuto(1, 1000),
		standEdgeBoth: lookBool,
		standTint: tint,
		standGloss: lookAuto(0, 100),
		sky: lookOneOf(['none', ...ids(SKIES)]),
		ambiance: lookOneOf(ids(AMBIANCES)),
		lightAzimuth: (v, d) => (((Number.isFinite(+v) && v !== null && v !== '' ? +v : d) % 360) + 360) % 360,
		lightElevation: lookNum(3, 88),
		shadows: lookBool,
		lampType: lookOneOf(['spots', 'none']),
		lampCount: (v, d) => Math.round(lookNum(1, 8)(v, d)),
		lampPower: lookNum(0, 10),
		lampTemp: lookNum(1500, 10000),
		lampColor: tint,
		lampHeight: lookAuto(0, 20000),
		lampOffset: lookAuto(0, 20000),
		lampAngle: lookAuto(5, 150),
		lampBeam: lookBool,
		upLights: lookBool,
		upCount: (v, d) => Math.round(lookNum(1, 6)(v, d)),
		upPower: lookNum(0, 10),
		upTemp: lookNum(1500, 10000),
		upColor: tint,
		upOffset: lookAuto(0, 20000),
		upAngle: lookAuto(5, 150),
		upAim: lookNum(0, 100),
		upTurn: lookNum(-180, 180),
		upBeam: lookBool,
		ring: lookBool,
		ringDia: lookNum(0, 20000),
		ringHeight: lookNum(0, 20000),
		ringBand: lookNum(10, 400),
		ringPower: lookNum(0, 10),
		ringTemp: lookNum(1500, 10000),
		ringColor: tint,
		rim: lookBool,
		rimPower: lookNum(0, 10),
		rimColor: lookColor,
		headlight: lookBool,
		headlightPower: lookNum(0.1, 10),
		curtains: lookBool,
		curtainColor: lookColor,
		curtainRound: lookBool,
		curtainWidth: lookAuto(200, 40000),
		curtainDepth: lookAuto(200, 40000),
		human: lookBool,
		humanSide: lookOneOf(['left', 'right']),
		humanDist: lookNum(0, 10000),
		humanHeight: lookNum(400, 2300),
		fov: lookNum(8, 110),
		ao: lookBool,
		dof: lookBool,
		grain: lookBool,
		fxGrain: lookNum(0, 200),
		fxVignette: lookNum(0, 150),
		fxChroma: lookNum(0, 200),
		fxBloom: lookNum(0, 200),
		fxWarm: lookNum(-100, 100),
		fxContrast: lookNum(-100, 100),
		fxSat: lookNum(-100, 100),
		videoFormat: lookOneOf(ids(VIDEO_FORMATS)),
		cameraPath: lookOneOf(tours.TOUR_IDS),
		pathDuration: lookNum(1, 180),
		pathDistance: lookNum(25, 400),
		handheldLens: lookBool,
		handheldSeed: (v, d) => Math.round(lookNum(1, 9999)(v, d)),
		...fields
	};

	/** Mise en scène complète et bornée (valeur inconnue ou abîmée → défaut). */
	function normLook(s) {
		const raw = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
		const out = { v: LOOK_V };
		for (const [k, rule] of Object.entries(RULES)) out[k] = raw[k] === undefined ? structuredClone(LOOK_DEFAULTS[k]) : rule(raw[k], LOOK_DEFAULTS[k], raw);
		// un ciel ne se voit pas derrière des rideaux que personne n'a demandés (`defaults.curtains` de l'outil)
		if (out.sky !== 'none' && raw.curtains === undefined) out.curtains = false;
		out.shot = normShot(raw.shot);
		out.moves = normMoves(raw.moves);
		out.tour = tours.normTour(raw.tour, out.pathDuration, out.videoFormat, out.moves);
		out.hand = normHand(raw.hand, null, tours.TOUR_IDS);
		return out;
	}

	/** Ce qui s'écarte des défauts (projet, lien : court) ; null si rien. */
	function lookDiff(s) {
		const n = normLook(s);
		const out = {};
		for (const [k, v] of Object.entries(n)) if (JSON.stringify(v) !== JSON.stringify(LOOK_DEFAULTS[k])) out[k] = v;
		if (n.sky !== 'none') out.curtains = n.curtains; // dit en clair : sans elle, `normLook` les retire sous un ciel
		return Object.keys(out).length ? { v: LOOK_V, ...out } : null;
	}
	return { LOOK_DEFAULTS, normLook, lookDiff };
}
