// Catalogues de la scène 3D (finitions, murs, sols, ambiances, ciels, plinthes, plantes, lampes, tapis) - module PUR,
// sans three : un outil peut normaliser ses réglages de scène sans charger la 3D. `scene.js` les réexporte.
export const FINISHES = [
	// 2026-11-24 : la texture de la MATIÈRE des lamelles (faces et tranche : plis, âme, peaux…)
	{ id: 'matiere', label: 'Matière', color: '#ffffff', roughness: 0.7 },
	{ id: 'chene', label: 'Chêne', color: '#ffffff', roughness: 0.62, tex: 'oak_veneer_01' },
	{ id: 'noyer', label: 'Noyer', color: '#d9c2ae', roughness: 0.55, tex: 'american_walnut_veneer' },
	{ id: 'bouleau', label: 'Bouleau', color: '#fff3dc', roughness: 0.66, tex: 'oak_veneer_01', tint: 1.18 },
	{ id: 'noir', label: 'Noir mat', color: '#1d1d1f', roughness: 0.68 },
	{ id: 'blanc', label: 'Blanc', color: '#efece6', roughness: 0.78 },
	{ id: 'mdf', label: 'MDF brut', color: '#b48d66', roughness: 0.9 },
	{ id: 'anthracite', label: 'Anthracite', color: '#46484c', roughness: 0.6 },
	{ id: 'terracotta', label: 'Terracotta', color: '#b5603e', roughness: 0.8 },
	{ id: 'sauge', label: 'Vert sauge', color: '#8c9a84', roughness: 0.75 },
	// 2026-11-24 : finitions des nouvelles matières (bois teintés sur le placage chêne, panneaux,
	// MÉTAUX : `metal` = metalness, reflets de l'ambiance)
	{ id: 'okoume', label: 'Okoumé', color: '#f0c6a8', roughness: 0.64, tex: 'oak_veneer_01', tint: 1.05 },
	{ id: 'pin', label: 'Pin', color: '#ffe7b8', roughness: 0.66, tex: 'oak_veneer_01', tint: 1.15 },
	{ id: 'hetre', label: 'Hêtre', color: '#ffd9c0', roughness: 0.6, tex: 'oak_veneer_01', tint: 1.1 },
	{ id: 'frene', label: 'Frêne', color: '#fff0de', roughness: 0.62, tex: 'oak_veneer_01', tint: 1.22 },
	{ id: 'bambou', label: 'Bambou', color: '#f5dc9c', roughness: 0.55, tex: 'oak_veneer_01', tint: 1.12 },
	{ id: 'osb', label: 'OSB', color: '#c9a46a', roughness: 0.92 },
	{ id: 'agglo', label: 'Aggloméré', color: '#c4a882', roughness: 0.95 },
	{ id: 'fibrociment', label: 'Fibre-ciment', color: '#8f908c', roughness: 0.9 },
	{ id: 'liege', label: 'Liège', color: '#a8764a', roughness: 0.97 },
	{ id: 'feutre', label: 'Feutre gris', color: '#6d6f72', roughness: 1 },
	{ id: 'acier', label: 'Acier brut', color: '#5b5e62', roughness: 0.45, metal: 1 },
	{ id: 'galva', label: 'Galvanisé', color: '#a9adb1', roughness: 0.38, metal: 1 },
	{ id: 'inox', label: 'Inox brossé', color: '#c8cbce', roughness: 0.3, metal: 1 },
	{ id: 'corten', label: 'Corten', color: '#8a4424', roughness: 0.85, metal: 0.35 },
	{ id: 'alu', label: 'Aluminium', color: '#d4d7da', roughness: 0.35, metal: 1 },
	{ id: 'laiton', label: 'Laiton', color: '#c9a24c', roughness: 0.3, metal: 1 },
	{ id: 'cuivre', label: 'Cuivre', color: '#c27454', roughness: 0.32, metal: 1 }
];

/** Mur : texture CC0 + couleur (multipliée si `tint`) ; `tile` = côté d'un motif en m. */
export const WALL_MATERIALS = [
	{ id: 'peinture', label: 'Peinture lisse', tex: 'plastered_wall_04', tile: 1.6, tint: true, hex: true },
	{ id: 'beton', label: 'Béton lissé', tex: 'concrete_floor_worn_001', tile: 2.4, hex: true },
	{ id: 'crepi', label: 'Crépi', tex: 'rough_concrete', tile: 0.9, tint: true, hex: true },
	{ id: 'chaux', label: 'Enduit à la chaux', tex: 'grey_plaster', tile: 1.8, tint: true, hex: true },
	// brique : relief RÉEL en qualité Rendu (carte de hauteur, 2 cm), pas de pavage (l'appareil se casserait)
	{ id: 'brique', label: 'Brique', tex: 'brick_wall_001', tile: 1.4, disp: 0.022 },
	{ id: 'terre', label: 'Enduit terre', tex: 'clay_plaster', tile: 1.8, hex: true },
	{ id: 'uni', label: 'Uni', tex: null, tint: true }
];

export const WALL_COLORS = ['#f1eee8', '#d9d6d0', '#c9c1b4', '#9a958d', '#5d5c58', '#2f2f2e', '#b9a690', '#7d8a7c'];

export const FLOORS = [
	{ id: 'chevron', label: 'Parquet chevron', tex: 'herringbone_parquet', tile: 1.6 },
	{ id: 'parquet', label: 'Parquet', tex: 'rectangular_parquet', tile: 2 },
	// 2026-12-14 (« ajoute plus de types de sol ») : textures et vignettes faites par `scripts/floors/build.py`
	{ id: 'chene', label: 'Chêne clair', tex: 'laminate_floor_02', tile: 1.7 },
	{ id: 'noyer', label: 'Noyer', tex: 'wood_floor', tile: 1.7 },
	{ id: 'terrasse', label: 'Terrasse en bois', tex: 'wood_planks_grey', tile: 1.5 },
	{ id: 'beton', label: 'Béton', tex: 'concrete_floor_worn_001', tile: 2.6, hex: true },
	{ id: 'terrazzo', label: 'Terrazzo', tex: 'terrazzo_tiles', tile: 2 },
	{ id: 'pierre', label: 'Pierre claire', tex: 'marble_01', tile: 1.5 },
	{ id: 'ardoise', label: 'Ardoise', tex: 'granite_tile', tile: 2.3 },
	{ id: 'damier', label: 'Damier', tex: 'floor_tiles_06', tile: 3 },
	{ id: 'losange', label: 'Carrelage en losange', tex: 'interior_tiles', tile: 1.9 },
	{ id: 'tomette', label: 'Terre cuite', tex: 'patterned_terracotta_tiling', tile: 2.15 },
	{ id: 'hexagone', label: 'Hexagones', tex: 'hexagonal_concrete_paving', tile: 1.6 },
	{ id: 'gravier', label: 'Gravier', tex: 'gravel_floor_02', tile: 2, hex: true },
	{ id: 'herbe', label: 'Herbe', tex: 'forrest_ground_01', tile: 2, hex: true },
	{ id: 'moquette', label: 'Moquette', tex: 'dirty_carpet', tile: 0.6, hex: true, tint: true },
	{ id: 'resine', label: 'Résine brillante', tex: null, tint: true, rough: 0.16 },
	{ id: 'uni', label: 'Uni', tex: null, tint: true }
];

/** Sols à teinter (uni, résine, moquette) : couleurs proposées (2026-12-08). */
export const FLOOR_COLORS = ['#8d8a85', '#d8d3ca', '#b9ae9c', '#6f6a63', '#4a4742', '#2a2927', '#8a6f55', '#5d6b5c'];

export const AMBIANCES = [
	{ id: 'jour', label: 'Jour', hdri: 'small_empty_room_1', env: 0.75, sun: 2.4, sunColor: '#fff5ea', exposure: 1.0, spot: 18 },
	{ id: 'soir', label: 'Soirée', hdri: 'lythwood_room', env: 0.45, sun: 1.1, sunColor: '#ffd6a8', exposure: 0.95, spot: 26 },
	{ id: 'galerie', label: 'Galerie', hdri: 'small_empty_room_1', env: 0.12, sun: 0.25, sunColor: '#ffffff', exposure: 1.05, spot: 34 }
];

/**
 * Ciels (2026-12-02 : « une skybox réaliste, pas juste du blanc ou du noir ; pouvoir retirer le mur ; du
 * choix ») : HDRI Poly Haven CC0 en 2k (`static/assets/scene/sky/`), montrés en FOND et qui éclairent la
 * scène. `u` / `el` : où est le soleil dans l'image (mesuré : barycentre des pixels les plus clairs) ; le ciel
 * est tourné pour que son soleil tombe dans la direction de la lumière (azimut de Scène › Lumière).
 * `horizon` : couleur linéaire de l'horizon (le brouillon du sol s'y fond). Choisir un ciel retire le mur du
 * fond (`backdrop`), qu'on peut remettre.
 */
export const SKIES = [
	{ id: 'nuageux', hdri: 'kloofendal_48d_partly_cloudy_puresky', u: 0.595, el: 48, sun: 2.6, sunColor: '#fff4e6', env: 1, exposure: 1, horizon: [0.432, 0.464, 0.562] },
	{ id: 'clair', hdri: 'syferfontein_18d_clear_puresky', u: 0.599, el: 18.5, sun: 3, sunColor: '#fff1de', env: 0.9, exposure: 1, horizon: [0.554, 0.601, 0.563] },
	{ id: 'couvert', hdri: 'kloofendal_overcast_puresky', u: 0.591, el: 30, sun: 0.35, sunColor: '#ffffff', env: 1.15, exposure: 1.05, horizon: [0.659, 0.698, 0.777] },
	{ id: 'couchant', hdri: 'belfast_sunset_puresky', u: 0.599, el: 4, sun: 2.2, sunColor: '#ffb070', env: 0.8, exposure: 0.95, horizon: [4.742, 2.738, 1.375] },
	{ id: 'crepuscule', hdri: 'qwantani_dusk_2_puresky', u: 0.6, el: 11, sun: 0.6, sunColor: '#ffc9b0', env: 1, exposure: 1, horizon: [1.011, 0.685, 0.84] },
	{ id: 'nuit', hdri: 'qwantani_night_puresky', u: 0.625, el: 10, sun: 0.15, sunColor: '#b8c8ff', env: 0.45, exposure: 0.9, horizon: [1.69, 2.221, 2.232] },
	{ id: 'prairie', hdri: 'rosendal_plains_2', u: 0.6, el: 52, sun: 2.8, sunColor: '#fff3e0', env: 1, exposure: 1, horizon: [0.236, 0.257, 0.256] }
];
export const skyOf = (id) => SKIES.find((s) => s.id === id) ?? null;

/** Plinthe : profil de la section (cf. `plinthProfile`). */
export const PLINTHS = [
	{ id: 'droite', label: 'Droite' },
	{ id: 'arrondie', label: 'Arrondie' },
	{ id: 'chanfrein', label: 'Chanfrein' },
	{ id: 'moulure', label: 'Moulurée' },
	{ id: 'aucune', label: 'Aucune' }
];
export const PLINTH_COLORS = ['#f2f0ec', '#e4ddd0', '#bdb7ad', '#6b6862', '#2b2a28', '#a77d52'];

/**
 * Plantes : le ficus lyre du pack fourni (deux pots dans le même fichier : on masque l'autre),
 * et deux plantes CC0 de Poly Haven (glTF tel quel, textures 1k). `small` = taille de la
 * plante de droite quand les deux côtés portent la même (évite les jumelles).
 */
export const PLANTS = [
	{ id: 'ficus', label: 'Ficus lyre · panier', file: 'ficus.glb', hide: ['Pot'], scale: 0.92, small: 0.8, margin: 0.55, z: 0.5 },
	{ id: 'ficus-pot', label: 'Ficus lyre · pot blanc', file: 'ficus.glb', hide: ['Basket', 'Fiber'], scale: 0.92, small: 0.8, margin: 0.5, z: 0.45 },
	{ id: 'arbuste', label: 'Arbuste · terre cuite', file: 'plants/potted_plant_01/potted_plant_01_1k.gltf', scale: 1.1, small: 0.9, margin: 0.5, z: 0.45 },
	{ id: 'syngonium', label: 'Syngonium · pot rond', file: 'plants/potted_plant_02/potted_plant_02_1k.gltf', scale: 1.15, small: 0.95, margin: 0.55, z: 0.5 }
];

/** Fenêtres de la pièce (murs latéraux) : la lumière du soleil entre par elles. */
/** Lampes : spots encastrés, suspensions (ampoule + fil jusqu'au plafond), appliques rasantes. */
export const LAMP_TYPES = ['spots', 'pendants', 'wallwash', 'none'];
/** Réglages fins par type (mm, °) quand la personne n'a rien choisi (`null` dans le projet). */
export const LAMP_DEFAULTS = {
	// angle = ouverture TOTALE du faisceau (les spots d'origine : 69°, les appliques : 55°)
	spots: { height: 1200, offset: 220, angle: 70 },
	pendants: { height: -150, offset: 600, angle: 70 },
	wallwash: { height: 280, offset: 60, angle: 55 },
	none: { height: 1200, offset: 220, angle: 70 }
};
/** Rubans LED : au-dessus, en dessous, DERRIÈRE les lamelles (halo sur le mur). */
export const LED_POSITIONS = ['none', 'top', 'bottom', 'back', 'both'];
/**
 * Tapis : les 7 du pack fourni (même relief, une texture par tapis, 2,32 × 3,50 m) - ⚠️ licence
 * à vérifier avant la mise en ligne - et des tapis unis (texture tissée générée).
 */
export const RUGS = [
	{ id: 'aucun' },
	{ id: 'persan', tex: 'rug-1' },
	{ id: 'tribal', tex: 'rug-2' },
	{ id: 'medaillon', tex: 'rug-3' },
	{ id: 'floral', tex: 'rug-4' },
	{ id: 'ivoire', tex: 'rug-5' },
	{ id: 'nuit', tex: 'rug-6' },
	{ id: 'creme', tex: 'rug-7' },
	{ id: 'lin', color: '#cdbfa6' },
	{ id: 'gris', color: '#77736d' },
	{ id: 'noir', color: '#2a2826' }
];
