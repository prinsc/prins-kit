/**
 * Matières des plaques (demande du 2026-11-16 : « tu as mis MDF, mais on en a d'autres » ;
 * 2026-11-24 : « propose beaucoup plus de matières » et « l'impression sur métal »).
 * Pur : partagé par l'interface (écran Matières, poids, coût, feu, charges), le serveur et les tests.
 *
 * Origine : SlatShape (`engine/materials.js`), devenu le code du kit le 2026-12-13 (Blondel : « préciser la
 * matière, exactement comme dans SlatShape »). Les NOMS et descriptions restent dans chaque outil (`mat.<id>`,
 * `matd.<id>`, `fam.<famille>`, `proc.<procédé>`). `douglas` : ajouté pour les escaliers.
 *
 * Par matière :
 *  - `family` : famille de l'écran Matières (`FAMILIES`) ;
 *  - `density` (kg/m³) : poids des pièces, donc charges sur les fixations ;
 *  - `fire` : classe de réaction au feu (EN 13501-1) habituelle à partir de `fireMin` mm
 *    (`fireThin` en dessous) - valeurs de classement conventionnel (CWFT, EN 13986 pour les
 *    panneaux à base de bois, A1 sans essai pour les métaux) ou de fiches fabricants courantes.
 *    Toujours à confirmer par la déclaration de performance (DoP) du lot acheté ;
 *  - `process` : procédés de découpe possibles (`PROCESSES`) ; le premier est le conseillé ;
 *  - `feed` (mm/min) : avance conseillée à la FRAISE (Ø6 deux dents, 18 000 tr/min) ; 0 = pas à
 *    la fraise (acier, inox…) ;
 *  - `cut` : vitesses de coupe des AUTRES procédés (mm/min) par épaisseur (laser fibre 3 kW pour
 *    les métaux, CO₂ 150 W pour le bois et les plastiques, plasma 65 A, jet d'eau abrasif) ;
 *  - `price` : prix moyen au m² TVAC en Belgique (négoce, 2026), par épaisseur vendue. Ce ne
 *    sont PAS des devis : le tableau est modifiable (Coût) et retenu par navigateur. Métaux :
 *    prix au kilo du négoce × poids au m² ;
 *  - `sheets` : formats courants (L × l, mm) ;
 *  - `finish` : finition 3D proposée quand on choisit la matière ;
 *  - `pull` : tenue d'une vis à bois Ø5 dans le CHANT ou la face (N par mm d'ancrage) ;
 *  - `str` : résistances caractéristiques prudentes dans le plan (MPa) : flexion `m`,
 *    cisaillement `v`, compression locale `c` (charges, `loads.js`) ;
 *  - `ext` : supporte l'extérieur (abrité ou non) sans traitement particulier ;
 *  - `typical` : épaisseur proposée quand on passe à cette matière depuis une épaisseur qu'elle ne vend
 *    pas (métaux : 2 ou 3 mm, pas la plus proche de 18 mm : 10 mm d'acier pèse 80 kg/m²).
 */

/** Procédés de découpe : fraise (défilonneuse CNC), laser, plasma, jet d'eau. */
export const PROCESSES = ['router', 'laser', 'plasma', 'waterjet'];

/** Saignée par défaut (mm) des procédés sans fraise : laser, plasma, jet d'eau. */
export const KERF = { laser: 0.25, plasma: 1.6, waterjet: 1.0 };

/** Familles de l'écran Matières, dans l'ordre d'affichage. */
export const FAMILIES = ['mdf', 'plywood', 'wood', 'board', 'plastic', 'composite', 'metal'];

// vitesses de coupe types (mm/min) par épaisseur, partagées par famille
const CO2_WOOD = { 3: 2400, 6: 1100, 9: 600, 12: 350, 18: 150 };
const CO2_ACRYL = { 3: 1800, 6: 750, 10: 320, 15: 140 };
const WJ_WOOD = { 6: 4500, 12: 2500, 18: 1600, 30: 900 };
const WJ_STONE = { 6: 900, 10: 600, 15: 400, 20: 300 };
const LASER_STEEL = { 1: 26000, 2: 9000, 3: 4500, 5: 3000, 8: 1600, 10: 1200, 15: 700, 20: 450 };
const LASER_INOX = { 1: 28000, 2: 11000, 3: 5000, 5: 2000, 8: 800, 10: 500, 12: 350 };
const LASER_ALU = { 1: 24000, 2: 10000, 3: 4500, 5: 1600, 8: 700, 10: 450 };
const LASER_CU = { 1: 12000, 2: 5000, 3: 2200, 5: 900, 6: 600 };
const PLASMA = { 2: 6500, 3: 5200, 6: 3000, 10: 1700, 12: 1300, 20: 650 };
const PLASMA_ALU = { 3: 6000, 6: 3600, 10: 2200, 12: 1700 };
const WJ_STEEL = { 1: 1400, 3: 520, 6: 260, 10: 150, 20: 70 };
const WJ_SOFT = { 1: 3500, 3: 1500, 6: 750, 10: 420, 20: 200 };

/** Prix au m² d'une tôle : €/kg × densité × épaisseur. */
const metalPrice = (density, eurKg, ts) => Object.fromEntries(ts.map((t) => [t, Math.round(density * t * 1e-3 * eurKg * 2) / 2]));

const WOOD = { process: ['router', 'laser', 'waterjet'], cut: { laser: CO2_WOOD, waterjet: WJ_WOOD } };
const ROUTED = { process: ['router', 'waterjet'], cut: { waterjet: WJ_WOOD } };

export const MATERIALS = [
	// --- MDF ------------------------------------------------------------------------------------
	{ id: 'mdf', family: 'mdf', density: 750, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 7000, finish: 'mdf', pull: 18, str: { m: 20, v: 3.5, c: 10 }, sheets: ['2440x1220', '2800x2070', '3050x1530'], price: { 6: 9, 8: 10, 10: 11.5, 12: 13, 16: 15, 18: 16.5, 19: 17, 22: 20, 25: 23, 30: 28 }, ...WOOD },
	{ id: 'mdf-mr', family: 'mdf', density: 770, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 7000, finish: 'mdf', pull: 18, str: { m: 20, v: 3.5, c: 10 }, sheets: ['2440x1220', '2800x2070', '3050x1220'], price: { 8: 13.5, 10: 15, 12: 17, 16: 20, 18: 22.5, 19: 23, 22: 27, 25: 31 }, ...WOOD },
	{ id: 'mdf-fr', family: 'mdf', density: 780, fire: 'B-s2,d0', fireThin: 'B-s2,d0', fireMin: 0, feed: 6500, finish: 'mdf', pull: 17, str: { m: 18, v: 3, c: 10 }, sheets: ['2440x1220', '3050x1220'], price: { 9: 24, 12: 29, 16: 34, 18: 38, 19: 39, 22: 45, 25: 52 }, ...WOOD },
	{ id: 'mdf-color', family: 'mdf', density: 800, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 6500, finish: 'noir', pull: 18, str: { m: 20, v: 3.5, c: 10 }, sheets: ['2440x1220', '2500x1830'], price: { 8: 38, 12: 46, 16: 54, 19: 60, 25: 75, 30: 90 }, ...WOOD },
	{ id: 'mdf-light', family: 'mdf', density: 560, fire: 'D-s2,d0', fireThin: 'E', fireMin: 12, feed: 7500, finish: 'mdf', pull: 13, str: { m: 14, v: 2.5, c: 7 }, sheets: ['2440x1220', '2800x2070'], price: { 12: 12, 16: 14, 18: 15.5, 19: 16, 22: 19, 25: 22, 30: 26 }, ...WOOD },
	{ id: 'mdf-mela', family: 'mdf', density: 760, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 6500, finish: 'blanc', pull: 18, str: { m: 20, v: 3.5, c: 10 }, sheets: ['2800x2070', '2440x1220'], price: { 8: 15, 10: 17, 12: 19, 16: 22, 18: 24, 19: 25 }, ...ROUTED },
	// --- contreplaqués ---------------------------------------------------------------------------
	{ id: 'cp-bouleau', family: 'plywood', density: 680, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 5000, finish: 'bouleau', pull: 26, str: { m: 30, v: 7, c: 15 }, sheets: ['2500x1250', '3050x1525', '1525x1525'], price: { 6: 24, 9: 30, 12: 38, 15: 46, 18: 54, 21: 63, 24: 72, 30: 92 }, ...WOOD },
	{ id: 'cp-peuplier', family: 'plywood', density: 450, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 6000, finish: 'bouleau', pull: 16, str: { m: 18, v: 4, c: 8 }, sheets: ['2500x1220', '3100x1530'], price: { 8: 13, 10: 15, 12: 18, 15: 21, 18: 25, 22: 30, 25: 34 }, ...WOOD },
	{ id: 'cp-okoume', family: 'plywood', density: 500, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 6000, finish: 'okoume', pull: 18, str: { m: 22, v: 5, c: 9 }, sheets: ['2500x1220', '3100x1530'], price: { 5: 14, 8: 20, 10: 24, 12: 28, 15: 34, 18: 40, 22: 49, 25: 55 }, ...WOOD },
	{ id: 'cp-marine', family: 'plywood', density: 550, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 6000, finish: 'okoume', pull: 20, str: { m: 26, v: 6, c: 10 }, ext: true, sheets: ['2500x1220', '3100x1530'], price: { 10: 36, 12: 42, 15: 52, 18: 60, 22: 72, 25: 82 }, ...WOOD },
	{ id: 'cp-pin', family: 'plywood', density: 520, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 6000, finish: 'pin', pull: 18, str: { m: 20, v: 4.5, c: 9 }, sheets: ['2500x1250', '2440x1220'], price: { 10: 12, 12: 14, 15: 17, 18: 20, 22: 25, 25: 28 }, ...WOOD },
	{ id: 'cp-fr', family: 'plywood', density: 700, fire: 'B-s1,d0', fireThin: 'B-s1,d0', fireMin: 0, feed: 5000, finish: 'bouleau', pull: 26, str: { m: 28, v: 6.5, c: 14 }, sheets: ['2500x1250', '3050x1525'], price: { 9: 52, 12: 62, 15: 74, 18: 86, 21: 98, 24: 110 }, ...WOOD },
	// --- bois massif et lamellés -----------------------------------------------------------------
	{ id: 'chene', family: 'wood', density: 700, fire: 'D-s2,d0', fireThin: 'E', fireMin: 18, feed: 4000, finish: 'chene', pull: 30, str: { m: 20, v: 3, c: 6 }, sheets: ['2440x1220', '3000x1220'], price: { 18: 95, 20: 105, 22: 115, 26: 135, 30: 150, 40: 195 }, ...ROUTED },
	{ id: 'noyer', family: 'wood', density: 650, fire: 'D-s2,d0', fireThin: 'E', fireMin: 18, feed: 4000, finish: 'noyer', pull: 28, str: { m: 20, v: 3, c: 6 }, sheets: ['2500x1220', '3000x1220'], price: { 18: 160, 20: 175, 26: 210, 30: 240, 40: 310 }, ...ROUTED },
	{ id: 'hetre', family: 'wood', density: 720, fire: 'D-s2,d0', fireThin: 'E', fireMin: 18, feed: 4000, finish: 'hetre', pull: 30, str: { m: 22, v: 3.5, c: 7 }, sheets: ['2440x1220', '3000x1220'], price: { 18: 70, 20: 76, 26: 92, 30: 104, 40: 135 }, ...ROUTED },
	{ id: 'frene', family: 'wood', density: 690, fire: 'D-s2,d0', fireThin: 'E', fireMin: 18, feed: 4000, finish: 'frene', pull: 30, str: { m: 22, v: 3.5, c: 7 }, sheets: ['2440x1220', '3000x1220'], price: { 18: 85, 20: 92, 26: 112, 30: 126, 40: 165 }, ...ROUTED },
	{ id: 'pin', family: 'wood', density: 470, fire: 'D-s2,d0', fireThin: 'E', fireMin: 18, feed: 6000, finish: 'pin', pull: 20, str: { m: 16, v: 2.5, c: 5 }, sheets: ['2500x1250', '3000x1250'], price: { 18: 28, 20: 31, 27: 40, 40: 58 }, ...ROUTED },
	{ id: 'douglas', family: 'wood', density: 530, fire: 'D-s2,d0', fireThin: 'E', fireMin: 18, feed: 5000, finish: 'douglas', pull: 22, str: { m: 18, v: 2.5, c: 5 }, ext: true, sheets: ['2500x1250', '3000x1250'], price: { 18: 34, 20: 38, 27: 49, 40: 70 }, ...ROUTED },
	{ id: '3plis', family: 'wood', density: 470, fire: 'D-s2,d0', fireThin: 'E', fireMin: 12, feed: 6000, finish: 'pin', pull: 20, str: { m: 20, v: 3, c: 8 }, sheets: ['2500x1250', '5000x2050'], price: { 19: 36, 27: 46, 42: 66 }, ...ROUTED },
	{ id: 'bambou', family: 'wood', density: 700, fire: 'D-s2,d0', fireThin: 'E', fireMin: 18, feed: 4500, finish: 'bambou', pull: 28, str: { m: 30, v: 4, c: 9 }, sheets: ['2440x1220'], price: { 10: 75, 20: 120, 30: 170, 40: 220 }, ...ROUTED },
	// --- panneaux techniques -----------------------------------------------------------------------
	{ id: 'osb', family: 'board', density: 620, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 6000, finish: 'osb', pull: 18, str: { m: 12, v: 5, c: 8 }, sheets: ['2500x1250', '2440x1220', '2800x1250'], price: { 9: 7, 12: 8.5, 15: 10, 18: 11.5, 22: 14.5, 25: 17 }, ...ROUTED },
	{ id: 'agglo', family: 'board', density: 650, fire: 'D-s2,d0', fireThin: 'E', fireMin: 9, feed: 7000, finish: 'agglo', pull: 12, str: { m: 11, v: 2.5, c: 6 }, sheets: ['2800x2070', '2440x1220'], price: { 8: 6, 10: 6.5, 12: 7, 16: 8, 18: 8.5, 19: 9, 22: 10, 25: 11.5, 30: 14 }, ...ROUTED },
	{ id: 'fibrociment', family: 'board', density: 1600, fire: 'A2-s1,d0', fireThin: 'A2-s1,d0', fireMin: 0, feed: 2500, finish: 'fibrociment', pull: 8, str: { m: 15, v: 3, c: 15 }, ext: true, sheets: ['2500x1250', '3050x1250'], price: { 8: 55, 10: 65, 12: 75, 15: 92 }, process: ['router', 'waterjet'], cut: { waterjet: WJ_STONE } },
	{ id: 'liege', family: 'board', density: 220, fire: 'E', fireThin: 'E', fireMin: 0, feed: 8000, finish: 'liege', pull: 4, str: { m: 1.2, v: 0.5, c: 1 }, sheets: ['1000x600', '915x610'], price: { 10: 28, 15: 38, 20: 48, 30: 68, 50: 105 }, process: ['router', 'laser', 'waterjet'], cut: { laser: CO2_WOOD, waterjet: WJ_WOOD } },
	{ id: 'feutre', family: 'board', density: 190, fire: 'B-s1,d0', fireThin: 'B-s1,d0', fireMin: 0, feed: 8000, finish: 'feutre', pull: 2, str: { m: 1, v: 0.3, c: 0.5 }, sheets: ['2800x1220', '2700x1200'], price: { 9: 45, 12: 58, 24: 95 }, process: ['laser', 'router', 'waterjet'], cut: { laser: { 9: 2500, 12: 1800, 24: 700 }, waterjet: WJ_WOOD } },
	// --- plastiques ----------------------------------------------------------------------------
	{ id: 'pmma', family: 'plastic', density: 1190, fire: 'E', fireThin: 'E', fireMin: 0, feed: 3000, finish: 'blanc', pull: 10, str: { m: 40, v: 10, c: 30 }, sheets: ['3050x2030', '2050x1520'], price: { 3: 45, 4: 58, 5: 70, 6: 84, 8: 110, 10: 135, 12: 162, 15: 200 }, process: ['laser', 'router', 'waterjet'], cut: { laser: CO2_ACRYL, waterjet: WJ_SOFT } },
	{ id: 'pc', family: 'plastic', density: 1200, fire: 'B-s1,d0', fireThin: 'B-s1,d0', fireMin: 0, feed: 3000, finish: 'blanc', pull: 12, str: { m: 50, v: 12, c: 35 }, ext: true, sheets: ['3050x2050', '2050x1250'], price: { 3: 55, 4: 70, 5: 85, 6: 100, 8: 135, 10: 165, 12: 200 }, process: ['router', 'waterjet'], cut: { waterjet: WJ_SOFT } },
	{ id: 'pvc', family: 'plastic', density: 550, fire: 'B-s3,d0', fireThin: 'B-s3,d0', fireMin: 0, feed: 6000, finish: 'blanc', pull: 8, str: { m: 12, v: 4, c: 8 }, ext: true, sheets: ['3050x1560', '2440x1220'], price: { 3: 14, 5: 20, 8: 30, 10: 36, 13: 46, 19: 66 }, process: ['router', 'waterjet'], cut: { waterjet: WJ_SOFT } },
	{ id: 'pehd', family: 'plastic', density: 950, fire: 'E', fireThin: 'E', fireMin: 0, feed: 5000, finish: 'blanc', pull: 14, str: { m: 18, v: 8, c: 12 }, ext: true, sheets: ['3000x1500', '2000x1000'], price: { 6: 45, 8: 58, 10: 70, 12: 82, 15: 100, 20: 130 }, process: ['router', 'waterjet'], cut: { waterjet: WJ_SOFT } },
	// --- composites ----------------------------------------------------------------------------
	{ id: 'hpl', family: 'composite', density: 1400, fire: 'D-s2,d0', fireThin: 'D-s2,d0', fireMin: 0, feed: 3000, finish: 'anthracite', pull: 32, str: { m: 60, v: 10, c: 30 }, ext: true, sheets: ['3050x1300', '4100x1300'], price: { 6: 90, 8: 115, 10: 140, 12: 165, 13: 175 }, process: ['router', 'waterjet'], cut: { waterjet: WJ_SOFT } },
	{ id: 'hpl-fr', family: 'composite', density: 1450, fire: 'B-s1,d0', fireThin: 'B-s1,d0', fireMin: 0, feed: 3000, finish: 'anthracite', pull: 32, str: { m: 60, v: 10, c: 30 }, ext: true, sheets: ['3050x1300', '4100x1300'], price: { 6: 120, 8: 150, 10: 180, 12: 210, 13: 225 }, process: ['router', 'waterjet'], cut: { waterjet: WJ_SOFT } },
	{ id: 'acm', family: 'composite', density: 1380, fire: 'B-s1,d0', fireThin: 'B-s1,d0', fireMin: 0, feed: 6000, finish: 'alu', pull: 10, str: { m: 45, v: 12, c: 30 }, ext: true, sheets: ['3050x1500', '4000x1500'], price: { 3: 30, 4: 38, 6: 60 }, process: ['router', 'waterjet'], cut: { waterjet: WJ_SOFT } },
	{ id: 'solid', family: 'composite', density: 1700, fire: 'B-s1,d0', fireThin: 'B-s1,d0', fireMin: 0, feed: 3500, finish: 'blanc', pull: 20, str: { m: 50, v: 12, c: 40 }, sheets: ['3680x760', '3680x1350'], price: { 6: 120, 12: 190, 19: 270 }, process: ['router', 'waterjet'], cut: { waterjet: WJ_STONE } },
	// --- métaux (découpe laser, plasma, jet d'eau ; 2026-11-24) ---------------------------------
	{ id: 'acier', family: 'metal', typical: 3, density: 7850, fire: 'A1', fireThin: 'A1', fireMin: 0, feed: 0, finish: 'acier', pull: 40, str: { m: 235, v: 135, c: 235 }, sheets: ['2000x1000', '2500x1250', '3000x1500'], price: metalPrice(7850, 1.8, [1, 1.5, 2, 3, 4, 5, 6, 8, 10]), process: ['laser', 'plasma', 'waterjet'], cut: { laser: LASER_STEEL, plasma: PLASMA, waterjet: WJ_STEEL } },
	{ id: 'galva', family: 'metal', typical: 2, density: 7850, fire: 'A1', fireThin: 'A1', fireMin: 0, feed: 0, finish: 'galva', pull: 40, str: { m: 235, v: 135, c: 235 }, ext: true, sheets: ['2000x1000', '2500x1250', '3000x1500'], price: metalPrice(7850, 2.2, [1, 1.5, 2, 2.5, 3]), process: ['laser', 'plasma', 'waterjet'], cut: { laser: LASER_STEEL, plasma: PLASMA, waterjet: WJ_STEEL } },
	{ id: 'inox', family: 'metal', typical: 3, density: 7930, fire: 'A1', fireThin: 'A1', fireMin: 0, feed: 0, finish: 'inox', pull: 40, str: { m: 210, v: 120, c: 210 }, ext: true, sheets: ['2000x1000', '2500x1250', '3000x1500'], price: metalPrice(7930, 5.5, [1, 1.5, 2, 3, 4, 5, 6, 8]), process: ['laser', 'waterjet', 'plasma'], cut: { laser: LASER_INOX, plasma: PLASMA, waterjet: WJ_STEEL } },
	{ id: 'corten', family: 'metal', typical: 3, density: 7850, fire: 'A1', fireThin: 'A1', fireMin: 0, feed: 0, finish: 'corten', pull: 40, str: { m: 355, v: 200, c: 355 }, ext: true, sheets: ['2000x1000', '2500x1250', '3000x1500'], price: metalPrice(7850, 2.4, [2, 3, 4, 5, 6, 8, 10]), process: ['laser', 'plasma', 'waterjet'], cut: { laser: LASER_STEEL, plasma: PLASMA, waterjet: WJ_STEEL } },
	{ id: 'alu', family: 'metal', typical: 3, density: 2660, fire: 'A1', fireThin: 'A1', fireMin: 0, feed: 2500, finish: 'alu', pull: 30, str: { m: 80, v: 50, c: 80 }, ext: true, sheets: ['2000x1000', '2500x1250', '3000x1500'], price: metalPrice(2660, 7, [1, 1.5, 2, 3, 4, 5, 6, 8, 10]), process: ['laser', 'waterjet', 'plasma', 'router'], cut: { laser: LASER_ALU, plasma: PLASMA_ALU, waterjet: WJ_SOFT } },
	{ id: 'laiton', family: 'metal', typical: 2, density: 8500, fire: 'A1', fireThin: 'A1', fireMin: 0, feed: 0, finish: 'laiton', pull: 40, str: { m: 150, v: 90, c: 150 }, sheets: ['2000x1000', '1000x500'], price: metalPrice(8500, 11, [0.8, 1, 1.5, 2, 3]), process: ['laser', 'waterjet'], cut: { laser: LASER_CU, waterjet: WJ_STEEL } },
	{ id: 'cuivre', family: 'metal', typical: 2, density: 8960, fire: 'A1', fireThin: 'A1', fireMin: 0, feed: 0, finish: 'cuivre', pull: 40, str: { m: 70, v: 40, c: 70 }, ext: true, sheets: ['2000x1000', '1000x500'], price: metalPrice(8960, 13, [0.8, 1, 1.5, 2, 3]), process: ['laser', 'waterjet'], cut: { laser: LASER_CU, waterjet: WJ_STEEL } }
];

export const DEFAULT_MATERIAL = 'mdf';

export function materialById(id) {
	return MATERIALS.find((m) => m.id === id) ?? MATERIALS[0];
}

/** Métal (découpe thermique ou jet d'eau, pas de vis dans le chant, finitions métalliques). */
export const isMetal = (id) => materialById(id).family === 'metal';

/** Le procédé est-il possible pour cette matière ? */
export function canCut(id, process) {
	return materialById(id).process.includes(process);
}

/** Procédé conseillé pour une matière (le premier de sa liste). */
export const bestProcess = (id) => materialById(id).process[0];

/** Épaisseurs vendues (mm, croissantes). */
export function thicknessesOf(id) {
	return Object.keys(materialById(id).price ?? {})
		.map(Number)
		.filter((x) => x > 0)
		.sort((a, b) => a - b);
}

/**
 * Épaisseur à prendre dans cette matière : `t` si elle se vend dans ces eaux-là, sinon son épaisseur typique (métaux :
 * 2-3 mm) ou la plus proche de celles qui se vendent.
 */
export function nearestThickness(id, t) {
	const sold = thicknessesOf(id);
	if (!sold.length || !(t > 0)) return t;
	if (t >= sold[0] - 0.01 && t <= sold[sold.length - 1] + 0.01) return t;
	const typ = materialById(id).typical;
	if (typ) return typ;
	return sold.reduce((b, x) => (Math.abs(x - t) < Math.abs(b - t) ? x : b), sold[0]);
}

/** Interpolation d'une table { épaisseur: valeur } ; au-delà, inversement proportionnelle à l'épaisseur. */
function speedAt(table, t) {
	const pts = Object.entries(table ?? {})
		.map(([k, v]) => [Number(k), Number(v)])
		.sort((a, b) => a[0] - b[0]);
	if (!pts.length) return 0;
	if (t <= pts[0][0]) return pts[0][1];
	for (let i = 1; i < pts.length; i++) {
		const [t0, v0] = pts[i - 1];
		const [t1, v1] = pts[i];
		if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
	}
	const [tl, vl] = pts[pts.length - 1];
	return (vl * tl) / t;
}

/**
 * Vitesse de coupe (mm/min) d'une matière, d'un procédé et d'une épaisseur. Fraise : l'avance
 * conseillée (une passe ; les passes sont comptées à part). 0 = impossible.
 */
export function cutSpeed(id, process, t) {
	const m = materialById(id);
	if (!m.process.includes(process)) return 0;
	if (process === 'router') return m.feed;
	return Math.round(speedAt(m.cut?.[process], t));
}

/** Classe de réaction au feu habituelle pour cette épaisseur. */
export function fireClass(id, thickness) {
	const m = materialById(id);
	return thickness >= m.fireMin ? m.fire : m.fireThin;
}

/** Rang d'une Euroclasse (plus petit = meilleur) : A1 < A2 < B < C < D < E < F. */
export function fireRank(cls) {
	const main = String(cls ?? '').trim().split('-')[0].toUpperCase();
	return ['A1', 'A2', 'B', 'C', 'D', 'E', 'F'].indexOf(main);
}

/** Exigences courantes de réaction au feu pour un revêtement mural (Belgique, indicatif). */
export const FIRE_REQUIREMENTS = [
	{ id: 'none', min: 'F' },
	{ id: 'home', min: 'D-s2,d0' },
	{ id: 'erp', min: 'C-s3,d0' },
	{ id: 'erp-escape', min: 'B-s1,d0' },
	{ id: 'high', min: 'A2-s1,d0' }
];

/** La classe `cls` satisfait-elle l'exigence `min` (classe principale, fumées, gouttelettes) ? */
export function fireMeets(cls, min) {
	const parse = (c) => {
		const m = /^(A1|A2|B|C|D|E|F)(?:-s(\d))?(?:,d(\d))?/i.exec(String(c ?? '').replace(/\s/g, ''));
		if (!m) return { r: 6, s: 3, d: 2 };
		// A1 : incombustible, ni fumée ni gouttelettes
		return { r: fireRank(m[1]), s: m[2] ? +m[2] : m[1].toUpperCase() === 'A1' ? 1 : 3, d: m[3] ? +m[3] : m[1].toUpperCase() === 'A1' ? 0 : 2 };
	};
	const a = parse(cls);
	const b = parse(min);
	if (b.r >= 6) return true;
	return a.r <= b.r && a.s <= b.s && a.d <= b.d;
}

/**
 * Prix au m² d'une matière pour une épaisseur : celui du tableau (`prices` remplace les
 * valeurs par défaut, `{ [id]: { [ep]: €/m² } }`), interpolé linéairement entre deux
 * épaisseurs connues, prolongé au prorata au-delà.
 */
export function pricePerM2(id, thickness, prices = null) {
	const table = { ...materialById(id).price, ...(prices?.[id] ?? {}) };
	const pts = Object.entries(table)
		.map(([k, v]) => [Number(k), Number(v)])
		.filter(([k, v]) => Number.isFinite(k) && Number.isFinite(v) && k > 0)
		.sort((a, b) => a[0] - b[0]);
	if (!pts.length) return 0;
	if (thickness <= pts[0][0]) return (pts[0][1] * thickness) / pts[0][0];
	for (let i = 1; i < pts.length; i++) {
		const [t0, p0] = pts[i - 1];
		const [t1, p1] = pts[i];
		if (thickness <= t1) return p0 + ((p1 - p0) * (thickness - t0)) / (t1 - t0);
	}
	const [tl, pl] = pts[pts.length - 1];
	return (pl * thickness) / tl;
}

/** Poids au m² d'une plaque (kg/m²). */
export const kgPerM2 = (id, thickness) => (materialById(id).density * thickness) / 1000;
