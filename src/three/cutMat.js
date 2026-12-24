/**
 * TAPIS DE DÉCOUPE de maquettiste, posé sous l'objet dans la vue de travail (demande d'Eléazar, 2026-12-23) : vert émeraude,
 * quadrillage au millimètre, règles, angles, dorures, et un velours ras.
 *
 * Il couvre TOUTE la scène (« je déteste le fait que tu l'aies mis en tout petit ») et se perd au loin dans le fond. Ses
 * mesures servent (« que les mesures aient un vrai intérêt ») : le ZÉRO est au coin avant gauche de l'objet, le quadrillage
 * part de là ; un cadre doré délimite la zone de travail, ses quatre côtés sont des règles, lisibles de chaque côté, et une
 * cote dorée y donne la largeur et la profondeur exactes de l'objet, reportées depuis son emprise au sol.
 *
 * Il reste un SOL : tout y est peu contrasté. Les traits fins (le centimètre, puis le millimètre) n'apparaissent qu'en
 * s'approchant, les petits chiffres aussi.
 *
 * Ce qu'il coûte : il est dessiné par la matière du sol (`workSet.js`), en un seul passage ; le cadre et les règles ne se
 * calculent que là où ils sont. Le velours est UNE petite image de fibres, fabriquée au démarrage et lue trois fois ; sa
 * finesse suit la distance de la caméra : de loin comme de près, on voit des fibres de la même taille à l'écran.
 *
 *   matPlan({ w, d, h, size })   carreaux, cadre, cotes, textes et leur place, en mètres
 *   MAT_HEAD / MAT_BODY          le dessin (GLSL), à glisser dans la matière du sol ; `MAT_UNIFORMS` = ce qu'il demande
 *
 * Module PUR (sans three.js). L'image des fibres et les chiffres : `cutMatMesh.js`.
 */
/**
 * Pas (m) d'après la plus grande dimension de l'objet (m) : petits carreaux, grands carreaux (gros chiffres), petits chiffres.
 */
export function gridSteps(size) {
	if (size < 0.3) return { fine: 0.01, strong: 0.05, small: 0.01 };
	if (size < 1.2) return { fine: 0.01, strong: 0.1, small: 0.05 };
	if (size < 3) return { fine: 0.1, strong: 0.5, small: 0.1 };
	if (size < 12) return { fine: 0.1, strong: 1, small: 0.5 };
	return { fine: 1, strong: 5, small: 1 };
}

/** Angles tracés depuis le coin avant gauche du cadre (degrés). */
export const MAT_ANGLES = [30, 45, 60];
/** Où le tapis commence à se perdre dans le fond, et où il a disparu (× la taille de l'objet). */
export const MAT_REACH = [4.5, 17];
/** Côtés du cadre : vers qui leurs textes sont tournés. `r` = le sens de lecture, `u` = le haut des lettres (x, z). */
export const MAT_SIDES = [
	{ id: 'front', r: [1, 0], u: [0, -1] },
	{ id: 'right', r: [0, -1], u: [-1, 0] },
	{ id: 'back', r: [-1, 0], u: [0, 1] },
	{ id: 'left', r: [0, 1], u: [1, 0] }
];

/** Une cote lisible : au millimètre sous 30 cm, au centimètre sous 10 m, puis en mètres. */
export function matDim(m, num = (v, d) => v.toFixed(d)) {
	if (m < 0.3) return `${num(m * 100, 1)} cm`;
	if (m < 9.995) return `${num(m * 100, 0)} cm`;
	return `${num(m, 2)} m`;
}

/**
 * Le tapis sous un objet de `w` × `d` au sol, haut de `h`, dont la plus grande dimension est `size` (m).
 * Repère : le milieu du CADRE, x vers la droite, z vers celui qui regarde ; (`cx`, `cz`) = où il est, depuis le milieu de
 * l'objet (moins d'un demi-carreau : le cadre tombe sur le quadrillage, qui part du coin de l'objet).
 * @param {{ w: number, d: number, h?: number, size: number, title?: string, num?: (v: number, digits: number) => string }} o
 * @returns {{ w: number, d: number, cx: number, cz: number, foot: number[], margin: number, radius: number, fine: number, strong: number,
 *   small: number, big: number, arc: number, gap: number[], reach: number[],
 *   labels: { text: string, x: number, z: number, h: number, align: 'left' | 'center' | 'right', side: number, kind: 'num' | 'small' | 'angle' | 'dim' | 'name' }[] }}
 *   `w`, `d` = l'intérieur du cadre ; `foot` = l'emprise de l'objet [x0, z0, x1, z1] ; `margin` = la bande des règles ;
 *   `gap` = la place du texte dans les deux cotes (demi-largeur ; -1 : pas de cote) ; `h` à 0 = rien n'est encore posé
 */
export function matPlan({ w, d, h = 0, size, title = '', num = (v, k) => v.toFixed(k) }) {
	const { fine, strong, small } = gridSteps(size);
	const pad = 0.16 * size;
	const up = (x) => Math.ceil(x / fine - 1e-6) * fine; // sur le quadrillage
	const [before, W, D] = [up(pad), up(pad) + up(w + pad), up(pad) + up(d + pad)];
	// l'objet dans le cadre : son coin avant gauche est à `before` du bord gauche et du bord avant
	const x0 = -W / 2 + before;
	const z1 = D / 2 - before;
	const foot = [x0, z1 - d, x0 + w, z1];
	const margin = 0.17 * size;
	const arc = Math.max(1, Math.round((0.3 * Math.min(W, D)) / fine)) * fine;
	const labels = [];
	const metres = strong >= 1; // sous un grand objet, on compte en mètres
	const say = (m) => (metres ? num(m, Number.isInteger(+m.toFixed(6)) ? 0 : 1) : num(m * 100, 0));
	const little = Math.min(0.11 * margin, 0.3 * small);
	// un grand nombre et son petit voisin ne se touchent pas (un chiffre fait 0,62 de large) : au-delà de 100, il rétrécit
	const digits = say(Math.max(W, D) - before).length;
	const big = Math.min(0.2 * margin, Math.max(little, (0.86 * small) / (0.31 * digits) - little));
	const dimH = 0.22 * margin;
	const gap = [w, d].map((len) => {
		if (!h) return -1; // rien de posé : ni cote ni emprise
		const half = (matDim(len, num).length * 0.8 * dimH) / 2 + 0.4 * dimH;
		return 2 * half < 0.75 * len ? half : 0; // trop court pour son texte : il se pose à côté
	});
	MAT_SIDES.forEach((S, side) => {
		const wide = side % 2 === 0; // devant et derrière : la largeur ; à droite et à gauche : la profondeur
		const [span, at] = wide ? [W, D / 2] : [D, W / 2];
		/** `v` depuis le zéro, le long du côté ; `out` depuis le bord intérieur du cadre, vers l'extérieur. */
		const put = (v, out, o) => {
			const along = wide ? x0 + v : z1 - v;
			const off = at + out;
			labels.push({ x: wide ? along : side === 1 ? off : -off, z: wide ? (side === 0 ? off : -off) : along, side, align: 'center', ...o });
		};
		const end = span - before;
		for (let i = 0; i * small <= end + 1e-6; i++) {
			const v = i * small;
			const strongOne = Math.abs(v / strong - Math.round(v / strong)) < 1e-6;
			put(v, strongOne ? 0.27 * margin : 0.215 * margin, { text: say(v), h: strongOne ? big : little, kind: strongOne ? 'num' : 'small' });
		}
		if (!h) return;
		const len = wide ? w : d;
		const k = wide ? 0 : 1;
		const text = matDim(len, num);
		if (gap[k]) put(len / 2, 0.6 * margin, { text, h: dimH, kind: 'dim' });
		else {
			// à côté de la cote, du côté où finit la lecture
			const right = side === 0 || side === 1;
			put(right ? len + 0.5 * dimH : -0.5 * dimH, 0.6 * margin, { text, h: dimH, kind: 'dim', align: 'left' });
		}
	});
	for (const a of MAT_ANGLES) {
		const r = arc + 0.16 * margin;
		const t = (a * Math.PI) / 180;
		labels.push({ text: `${a}°`, x: -W / 2 + Math.cos(t) * r, z: D / 2 - Math.sin(t) * r, h: 0.12 * margin, align: 'center', side: 0, kind: 'angle' });
	}
	// hors du cadre, devant et derrière : le nom, ce que vaut un carreau, la hauteur de l'objet
	const line = [title.toUpperCase(), `□ ${matDim(fine, (v) => `${+v.toFixed(2)}`)}`, h > 0 ? `↕ ${matDim(h, num)}` : ''].filter(Boolean).join('   ·   ');
	const outer = D / 2 + 1.22 * margin;
	labels.push({ text: line, x: -W / 2 - 0.85 * margin, z: outer, h: 0.13 * margin, align: 'left', side: 0, kind: 'name' });
	labels.push({ text: line, x: W / 2 + 0.85 * margin, z: -outer, h: 0.13 * margin, align: 'left', side: 2, kind: 'name' });
	return { w: W, d: D, cx: -(foot[0] + foot[2]) / 2, cz: -(foot[1] + foot[3]) / 2, foot, margin, radius: 0.1 * margin, fine, strong, small, big: 10 * strong, arc, gap, reach: MAT_REACH.map((k) => k * size), labels };
}

/* ── le dessin ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** Uniformes du tapis et leur valeur de départ (`cutMatMesh.js` en fait des objets three) : nombre, `[x, y…]`, `'#couleur'`, null = image. */
export const MAT_UNIFORMS = {
	uMatOn: 0,
	uMat: '#0d5542',
	uMatLight: '#18745a',
	uGold: '#b98e3e',
	uGoldHi: '#f3dc9b',
	uInk: '#d5f5e4',
	uInkA: 0.3,
	uMatA: 1, // opacité de l'étoffe : le fond de la vue passe au travers
	uFur: 0.1,
	uHalf: [1, 1], // moitié de l'intérieur du cadre (m)
	uFoot: [-0.5, -0.5, 0.5, 0.5], // l'emprise de l'objet : x0, z0, x1, z1 (m, depuis le milieu du cadre)
	uRim: [0.1, 0.05, 0.2, 0.5], // bande des règles, arrondi, longueur des dorures, rayon du rapporteur (m)
	uCell: [0.1, 0.5, 5], // petits, grands et très grands carreaux (m)
	uGap: [0.1, 0.1], // place du texte dans les cotes (demi-largeur, m)
	uReach: [5, 17], // où il commence à se perdre dans le fond, où il a disparu (m)
	uUnit: 1, // unités de la scène par mètre
	uFibre: null
};

export const MAT_HEAD = /* glsl */ `
uniform float uMatOn; uniform vec3 uMat; uniform vec3 uMatLight; uniform vec3 uGold; uniform vec3 uGoldHi; uniform vec3 uInk; uniform float uInkA; uniform float uMatA; uniform float uFur;
uniform vec2 uHalf; uniform vec4 uFoot; uniform vec4 uRim; uniform vec3 uCell; uniform vec2 uGap; uniform vec2 uReach; uniform float uUnit; uniform sampler2D uFibre;
float rbox( vec2 p, vec2 b, float r ) { vec2 q = abs( p ) - b + r; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r; }
// un trait de demi-largeur w autour de d = 0 (w et px dans l'unité de d), jamais plus fin que l'écran : il pâlit
float trait( float d, float w, float px ) {
	float h = max( w, 0.5 * px );
	return ( 1.0 - smoothstep( h - 0.5 * px, h + 0.5 * px, abs( d ) ) ) * min( 1.0, w / h + 0.35 );
}
// 1 entre a et b
float entre( float x, float a, float b ) { return step( a, x ) * step( x, b ); }
// un trait tous les s : effacé quand les traits se serrent trop à l'écran
vec2 rules( vec2 p, vec2 d, float s, float px ) {
	vec2 u = p / s, e = max( d / s, vec2( 1e-6 ) );
	vec2 g = abs( fract( u - 0.5 ) - 0.5 ) / e;
	return ( 1.0 - smoothstep( px * 0.5 - 0.5, px * 0.5 + 0.5, g ) ) * ( 1.0 - smoothstep( 0.07, 0.24, e ) );
}
// velours : la même image de fibres à deux échelles voisines, choisies d'après la taille d'un pixel au sol
float fibres( vec2 p, vec2 dx, vec2 dy ) {
	float l = clamp( log2( sqrt( length( dx ) * length( dy ) ) * 512.0 * 0.62 / 0.05 ), 0.0, 9.0 );
	float t = 0.05 * exp2( floor( l ) );
	float a = textureGrad( uFibre, p / t, dx / t, dy / t ).r;
	float b = textureGrad( uFibre, p.yx / ( 2.0 * t ) + 0.37, dx.yx / ( 2.0 * t ), dy.yx / ( 2.0 * t ) ).r;
	return mix( a, b, fract( l ) );
}
// une cote : v = le long (0 = le milieu), k = vers l'extérieur ; demi-longueur l, à la distance at, texte de demi-largeur g ;
// son trait, ses deux arrêts, et ses lignes de rappel depuis l'objet (k = -back)
float cote( float v, float k, float l, float g, float back, float at, float m, vec2 e ) {
	float a = abs( v );
	float line = trait( k - at, 0.006 * m, e.y ) * entre( a, g, l );
	float stop = trait( a - l, 0.009 * m, e.x ) * entre( k, at - 0.09 * m, at + 0.09 * m );
	float call = 0.5 * trait( a - l, 0.0, e.x ) * entre( k, - back, at - 0.09 * m );
	return max( line, max( stop, call ) );
}
`;

/** Écrit dans `o` (prémultiplié) le tapis ; `uPx` = pixels par point. */
export const MAT_BODY = /* glsl */ `
	if ( uMatOn > 0.5 ) {
		vec2 p = ( vWork.xz - uCenter ) / uUnit;
		vec2 dx = dFdx( p ), dy = dFdy( p );
		vec2 fw = abs( dx ) + abs( dy );
		float px = max( 1e-6, 0.5 * ( length( dx ) + length( dy ) ) );
		float haze = 1.0 - smoothstep( uReach.x, uReach.y, length( p ) );
		haze *= haze;
		if ( haze > 0.002 ) {
			float m = uRim.x;
			vec2 full = uHalf + m;
			float fib = fibres( p, dx, dy ) - 0.5;
			float ns = 2.6 * m;
			float nap = textureGrad( uFibre, p.yx / ns + 0.11, dx.yx / ns, dy.yx / ns ).r - 0.5;
			vec3 view = normalize( cameraPosition - vWork );
			float frame = rbox( p, full, uRim.y );
			float zone = 1.0 - smoothstep( - px, px, frame );

			// l'étoffe : couchée par endroits, plus claire à contre-poil (vue rasante) et sous la lampe
			vec3 c = mix( uMat, uMatLight, 0.62 * exp( - 0.55 * dot( p, p ) / dot( full, full ) ) + 0.1 * zone );
			c = mix( c, uMatLight, 0.5 * pow( 1.0 - clamp( view.y, 0.0, 1.0 ), 3.0 ) );
			c *= 1.0 + uFur * ( 2.6 * fib + 0.7 * nap );

			// quadrillage, depuis le coin avant gauche de l'objet : très grands carreaux, grands, petits, centimètres, millimètres
			float ing = 1.0 - smoothstep( - px, px, rbox( p, uHalf, 0.0 ) );
			vec2 q = p - uFoot.xw;
			vec2 g5 = rules( q, fw, uCell.z, uPx * 1.6 ), g4 = rules( q, fw, uCell.y, uPx * 1.5 ), g3 = rules( q, fw, uCell.x, uPx );
			vec2 g2 = rules( q, fw, 0.01, uPx ), g1 = rules( q, fw, 0.001, uPx );
			float ink = max( max( max( g4.x, g4.y ), 0.5 * max( g3.x, g3.y ) ), max( 0.36 * max( g2.x, g2.y ), 0.2 * max( g1.x, g1.y ) ) );
			ink = max( ink, max( g5.x, g5.y ) );
			// la bande des règles n'est pas quadrillée ; hors du cadre, plus discret
			ink *= mix( 0.52, ing, zone );

			// le cadre : règles sur ses quatre côtés, cotes de l'objet, angles, dorures
			float gold = 0.0;
			if ( zone > 0.0 ) {
				vec2 out2 = abs( p ) - uHalf; // sortie du quadrillage, sur chaque axe
				vec2 at = step( out2.yx, vec2( px ) ); // en face d'un côté, pas dans un coin
				vec2 fwq = max( fw, vec2( 1e-6 ) );
				ink = max( ink, 0.9 * max( trait( out2.x, 0.0, fwq.x * uPx ) * at.x, trait( out2.y, 0.0, fwq.y * uPx ) * at.y ) );
				// graduations : x se lit devant et derrière (k.x = la distance au bord avant ou arrière), z à droite et à gauche
				vec2 k = out2.yx;
				float len = m * 0.05;
				vec2 on = step( vec2( 0.0 ), k ) * at.yx;
				vec2 b4 = on * step( k, vec2( len * 2.0 ) ), b3 = on * step( k, vec2( len * 1.4 ) ), b2 = on * step( k, vec2( len * 0.9 ) );
				vec2 rul = max( max( g4 * b4, 0.8 * g3 * b3 ), max( 0.6 * g2, 0.35 * g1 ) * b2 );
				ink = max( ink, 1.5 * max( rul.x, rul.y ) );

				// l'emprise de l'objet : un pointillé
				vec2 fc = 0.5 * ( uFoot.xy + uFoot.zw ), fh = 0.5 * ( uFoot.zw - uFoot.xy );
				vec2 fo = abs( p - fc ) - fh;
				float ds = 0.12 * m;
				float dash = max( trait( fo.x, 0.0, fwq.x * uPx ) * step( fo.y, 0.0 ) * step( fract( p.y / ds ), 0.6 ), trait( fo.y, 0.0, fwq.y * uPx ) * step( fo.x, 0.0 ) * step( fract( p.x / ds ), 0.6 ) );
				float laid = step( 0.0, uGap.x ); // un objet est posé
				ink = max( ink, 1.7 * dash * laid );

				// ses cotes : la largeur devant et derrière, la profondeur à droite et à gauche
				gold = cote( p.x - fc.x, out2.y, fh.x, uGap.x, uHalf.y - ( p.y > 0.0 ? uFoot.w : - uFoot.y ), 0.6 * m, m, fwq.xy );
				gold = max( gold, cote( p.y - fc.y, out2.x, fh.y, uGap.y, uHalf.x - ( p.x > 0.0 ? uFoot.z : - uFoot.x ), 0.6 * m, m, fwq.yx ) ) * laid;

				// angles depuis le coin avant gauche du cadre, et leur rapporteur
				vec2 v = vec2( p.x + uHalf.x, uHalf.y - p.y );
				float ray = max( trait( v.x * 0.5 - v.y * 0.8660254, 0.0, px * uPx ), max( trait( ( v.x - v.y ) * 0.7071068, 0.0, px * uPx ), trait( v.x * 0.8660254 - v.y * 0.5, 0.0, px * uPx ) ) );
				float rv = length( v ), th = degrees( atan( v.y, max( v.x, 1e-6 ) ) );
				float arc = trait( rv - uRim.w, 0.0, px * uPx );
				float t5 = abs( fract( th / 5.0 - 0.5 ) - 0.5 ) * radians( 5.0 ) * rv;
				float t10 = step( abs( fract( th / 10.0 - 0.5 ) - 0.5 ), 0.2 );
				float tick = trait( t5, 0.0, px * uPx ) * step( uRim.w - m * ( 0.04 + 0.04 * t10 ), rv ) * step( rv, uRim.w );
				ink = max( ink, max( 0.7 * ray, 1.3 * max( arc, tick ) ) * ing * step( 0.0, min( v.x, v.y ) ) );

				// dorures : un filet tout autour, une bande et ses losanges dans les coins
				float g = 0.42 * m;
				vec2 co = full - abs( p );
				float far1 = max( co.x, co.y ), L = uRim.z;
				gold = max( gold, 0.6 * trait( - frame - 0.3 * g, 0.01 * g, px ) );
				gold = max( gold, trait( - frame - 0.12 * g, 0.045 * g, px ) * ( 1.0 - smoothstep( L - px, L + px, far1 ) ) );
				vec2 lz = abs( vec2( min( co.x, co.y ) - 0.12 * g, far1 - L - 0.17 * g ) );
				gold = max( gold, 1.0 - smoothstep( - px, px, ( lz.x + lz.y * 0.75 ) - 0.1 * g ) );
				vec2 cc = co - 0.3 * g; // coin du filet
				float rc = length( cc ), quarter = step( 0.0, min( cc.x, cc.y ) );
				gold = max( gold, quarter * trait( rc - 0.5 * g, 0.02 * g, px ) );
				gold = max( gold, quarter * 0.8 * trait( rc - 0.62 * g, 0.008 * g, px ) );
			}
			c = mix( c, uInk, min( 1.0, uInkA * ink * ( 1.0 + 1.6 * fib ) ) );
			if ( gold > 0.0 ) {
				vec3 h = normalize( view + vec3( -0.45, 0.8, 0.4 ) );
				float shine = pow( clamp( h.y, 0.0, 1.0 ), 24.0 );
				vec3 gc = mix( uGold, uGoldHi, clamp( 0.25 + shine + 0.9 * fib + 0.12 * sin( ( p.x + p.y ) * 21.0 / m ), 0.0, 1.0 ) );
				c = mix( c, gc, clamp( gold, 0.0, 1.0 ) * ( 0.82 + 0.5 * fib ) );
			}
			o = over( o, c, haze * uMatA );
		}
	}
`;
