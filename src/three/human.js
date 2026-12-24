/**
 * Silhouette humaine en carton (venue de SlatShape, kit 0.17.0) : un adulte debout, pour juger d'un coup d'œil de la
 * taille d'un mur, d'une sculpture, d'un meuble. Dessin maison (aucune image, aucune licence) : la découpe et son chevalet.
 *
 * `humanOutline(h)` (PUR, testé) : le contour, de face, bras le long du corps, en mm (y = 0 aux pieds, x = 0 au milieu),
 * fermé, sens trigonométrique. La moitié droite est décrite par des points de passage ; entre deux ANGLES (aisselle,
 * entrejambe, pointe et talon du pied, bout des doigts) la ligne est une courbe de Catmull-Rom centripète, puis le tout
 * est retourné pour la moitié gauche.
 * `buildHuman(THREE, { height })` : la découpe extrudée (carton de 6 mm, faces kraft, tranche claire), en MÈTRES.
 * `humanSpot(box, side, gap)` (PUR) : où la poser à côté d'un objet, tournée un peu vers lui.
 */
/** Taille de référence du dessin (mm). */
export const HUMAN_REF = 1750;
/** Épaisseur du carton (mm). */
export const CARD_T = 6;

// moitié droite, du haut du crâne à l'entrejambe ; `c` = angle (la courbe s'y arrête et repart)
const RIGHT = [
	[0, 1750, 1],
	[44, 1741],
	[71, 1704],
	[79, 1646],
	[73, 1588],
	[57, 1541],
	[39, 1512],
	[41, 1490],
	[47, 1468, 1],
	[96, 1450],
	[160, 1434],
	[204, 1412],
	[228, 1372],
	[237, 1302],
	[241, 1200],
	[246, 1082],
	[255, 962],
	[262, 856],
	[272, 800],
	[266, 742],
	[244, 712, 1],
	[220, 728],
	[211, 790],
	[207, 856],
	[199, 962],
	[191, 1082],
	[182, 1196],
	[173, 1286, 1],
	[166, 1222],
	[150, 1122],
	[141, 1042],
	[152, 962],
	[170, 880],
	[173, 782],
	[161, 622],
	[143, 482],
	[133, 334],
	[120, 156],
	[114, 64, 1],
	[150, 34],
	[164, 10, 1],
	[150, 0, 1],
	[52, 0, 1],
	[56, 64, 1],
	[53, 156],
	[49, 334],
	[45, 484],
	[35, 640],
	[19, 760],
	[0, 798, 1]
];

/** Catmull-Rom centripète entre p1 et p2 (p0, p3 : voisins), `n` points de p1 (compris) à p2 (exclu). */
function crSegment(p0, p1, p2, p3, n, out) {
	const d = (a, b) => Math.max(1e-6, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
	const t0 = 0;
	const t1 = t0 + d(p0, p1);
	const t2 = t1 + d(p1, p2);
	const t3 = t2 + d(p2, p3);
	const lerp = (a, b, ta, tb, t) => {
		const k = (t - ta) / (tb - ta || 1);
		return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
	};
	for (let i = 0; i < n; i++) {
		const t = t1 + ((t2 - t1) * i) / n;
		const a1 = lerp(p0, p1, t0, t1, t);
		const a2 = lerp(p1, p2, t1, t2, t);
		const a3 = lerp(p2, p3, t2, t3, t);
		const b1 = lerp(a1, a2, t0, t2, t);
		const b2 = lerp(a2, a3, t1, t3, t);
		out.push(lerp(b1, b2, t1, t2, t));
	}
}

/** Moitié droite lissée (du haut du crâne à l'entrejambe). */
function rightHalf(steps) {
	const out = [];
	for (let i = 0; i < RIGHT.length - 1; i++) {
		const p1 = RIGHT[i];
		const p2 = RIGHT[i + 1];
		// un angle ne se lisse pas : la courbe prend son voisin comme lui-même (tangente le long du segment)
		const p0 = p1[2] || i === 0 ? p1 : RIGHT[i - 1];
		const p3 = p2[2] || i + 2 >= RIGHT.length ? p2 : RIGHT[i + 2];
		crSegment(p0, p1, p2, p3, steps, out);
	}
	out.push(RIGHT[RIGHT.length - 1].slice(0, 2));
	return out;
}

/**
 * Contour d'un adulte de `height` mm (défaut 1750), fermé (sans répéter le premier point), sens trigonométrique.
 * @returns {[number, number][]}
 */
export function humanOutline(height = HUMAN_REF, steps = 6) {
	const k = height / HUMAN_REF;
	const r = rightHalf(steps).map(([x, y]) => [x * k, y * k]);
	// r : du crâne à l'entrejambe par la droite (sens horaire) ; l : de l'entrejambe au crâne par la gauche (miroir),
	// sans doubler les deux points du milieu. Retourné : sens trigonométrique.
	const l = r
		.slice(1, -1)
		.reverse()
		.map(([x, y]) => [-x, y]);
	return [...r, ...l].reverse();
}

/** Aire (mm², signée : > 0 = sens trigonométrique). */
export function outlineArea(pts) {
	let a = 0;
	for (let i = 0; i < pts.length; i++) {
		const [x1, y1] = pts[i];
		const [x2, y2] = pts[(i + 1) % pts.length];
		a += x1 * y2 - x2 * y1;
	}
	return a / 2;
}

/**
 * La découpe en 3D (`shade` < 1 : carton plus foncé, pour une scène très éclairée qui le blanchirait) (mètres) : carton extrudé, faces kraft, tranche claire, chevalet derrière. Pieds en y = 0, face vers +z.
 * @param {typeof import('three')} THREE
 */
export function buildHuman(THREE, { height = HUMAN_REF, shade = 1 } = {}) {
	const pts = humanOutline(height).map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000));
	const shape = new THREE.Shape(pts);
	const t = CARD_T / 1000;
	const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 1 });
	geo.translate(0, 0, -t / 2);
	geo.computeVertexNormals();
	const face = new THREE.MeshStandardMaterial({ color: '#b98f60', roughness: 0.92, metalness: 0 });
	const edge = new THREE.MeshStandardMaterial({ color: '#dcc29b', roughness: 0.96, metalness: 0 });
	face.color.multiplyScalar(shade);
	edge.color.multiplyScalar(shade);
	const g = new THREE.Group();
	g.name = 'human';
	const cut = new THREE.Mesh(geo, [face, edge]);
	cut.castShadow = true;
	cut.receiveShadow = true;
	g.add(cut);
	// chevalet : une bande de carton pliée derrière, du dos au sol (comme les présentoirs en carton)
	const H = height / 1000;
	const len = H * 0.5;
	const tilt = 0.42;
	const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, len, t), face);
	leg.position.set(0, (len * Math.cos(tilt)) / 2, -t / 2 - (len * Math.sin(tilt)) / 2);
	leg.rotation.x = tilt;
	leg.castShadow = true;
	g.add(leg);
	g.userData.dispose = () => {
		geo.dispose();
		leg.geometry.dispose();
		face.dispose();
		edge.dispose();
	};
	return g;
}

/**
 * Place de la silhouette à côté d'un objet posé au sol : à `gap` de son flanc au moins, un peu en retrait, tournée vers lui.
 * @param {{ min: { x: number, z: number }, max: { x: number, z: number } }} box  boîte de l'objet
 * @param {'left' | 'right'} side   vu de face
 * @param {number} gap              du flanc de l'objet au bras, même unité que la boîte
 * @param {number} half             demi-largeur de la silhouette, même unité
 * @returns {{ x: number, z: number, ry: number }}
 */
export function humanSpot(box, side, gap, half) {
	const s = side === 'right' ? 1 : -1;
	const cx = (box.min.x + box.max.x) / 2;
	const cz = (box.min.z + box.max.z) / 2;
	// un objet étroit et long (un cheval de face) : assez écartée pour ne pas passer derrière lui de trois quarts
	const flank = Math.max((box.max.x - box.min.x) / 2, 0.8 * ((box.max.z - box.min.z) / 2));
	return { x: cx + s * (flank + gap + half), z: cz - half * 0.5, ry: -s * 0.28 };
}
