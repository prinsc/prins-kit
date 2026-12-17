/**
 * Rideaux de la scène (2026-11-18 : « plus réaliste, comme un vrai tissu ; quand ça touche le sol,
 * comme un drap par terre ; de l'irrégularité ; pas de vraie physique, trop gourmand »).
 *
 * Tout est PROCÉDURAL, calculé une fois par taille de rideau, sans simulation :
 * - plis IRRÉGULIERS : pas (18-42 cm) et profondeur variables le long du rideau, plis qui
 *   dérivent doucement avec la hauteur, profil asymétrique (devant rond, creux serré), plis qui
 *   s'ouvrent près du sol ;
 * - au sol, le tissu CASSE puis S'ÉTALE comme un drap : profil en J (cassure à 12-32 cm,
 *   courbe, nappe à plat), les plis deviennent des bourrelets couchés, bosses de tissu, ourlet
 *   ondulé (portée 16-52 cm, plus loin devant les plis), qui touche le sol ;
 * - ombre d'occlusion PAR SOMMET (fond des plis, ourlet) + ombre de contact sur le sol : le
 *   tissu « pèse » même en qualité Édition, sans ombres portées ;
 * - matière : texture de velours générée (`fabricMaps`) : stries du poil, zones écrasées, grain.
 *
 * Repère du viewer : mur en z = 0, x le long du mur, y vers le haut. Le rideau suit une
 * demi-ellipse (centre `cx`, demi-axes `rx` le long du mur, `rz` vers la pièce), visible de
 * l'INTÉRIEUR seulement.
 */
import * as THREE from 'three';
import { HEX_GLSL } from './scene.js';

/** Mètres par tuile de texture. */
const TILE = 0.45;
/** Rangées du profil au sol, de l'ourlet à la cassure (exclue). */
const PUDDLE_ROWS = 15;
/** Rangées de la cassure (12-32 cm, variable) à 1 m : sans elles, une ligne droite à hauteur fixe. */
const RISE_ROWS = 8;
const RISE_TOP = 1;

function rng(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
/** Bruit de valeur 1D lisse dans [-1, 1], déterministe (période 512). */
function noise1(seed) {
	const r = rng(seed);
	const v = Float32Array.from({ length: 512 }, () => r() * 2 - 1);
	return (x) => {
		const i = Math.floor(x);
		const f = x - i;
		const t = f * f * (3 - 2 * f);
		const a = v[i & 511];
		return a + (v[(i + 1) & 511] - a) * t;
	};
}
/** Bruit de valeur 2D lisse dans [-1, 1], déterministe. */
function noise2(seed) {
	const h = (i, j) => {
		let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1442695041)) | 0;
		n = Math.imul(n ^ (n >>> 13), 1274126177);
		return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
	};
	return (x, y) => {
		const i = Math.floor(x);
		const j = Math.floor(y);
		let fx = x - i;
		let fy = y - j;
		fx = fx * fx * (3 - 2 * fx);
		fy = fy * fy * (3 - 2 * fy);
		const a = h(i, j);
		const b = h(i + 1, j);
		const c = h(i, j + 1);
		const d = h(i + 1, j + 1);
		return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
	};
}
const smooth = (a, b, x) => {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
const u01 = (v) => 0.5 + 0.5 * v;

/** Hauteurs de `a` à `end` : pas `step` jusqu'à `b`, puis de plus en plus lâche (× `grow`). */
function rowsUp(a, b, end, step, grow = 1.3) {
	const out = [];
	const n = Math.max(1, Math.ceil((b - a) / step));
	for (let i = 0; i <= n; i++) out.push(a + ((b - a) * i) / n);
	for (let y = b, s = (b - a) / n; y < end; ) {
		s *= grow;
		y = Math.min(end, y + s);
		out.push(y);
	}
	return out;
}

/**
 * Géométrie du rideau.
 * @param {object} o
 * @param {number} o.cx centre de l'ellipse le long du mur (m)
 * @param {number} o.rx demi-axe le long du mur (m)
 * @param {number} o.rz demi-axe vers la pièce (m)
 * @param {number} [o.floorY] hauteur du sol (m)
 * @param {boolean} [o.floor] sol présent : le tissu s'y étale ; sinon il descend à l'infini
 * @param {number} [o.top] hauteur « infinie » (m)
 * @param {[number, number]} [o.dense] plage de hauteurs (m) maillée finement (là où on regarde)
 * @param {number} [o.seed]
 * @returns {{ geometry: THREE.BufferGeometry, shadow: THREE.BufferGeometry | null, columns: number, rows: number }}
 */
export function curtainGeometry({ cx, rx, rz, floorY = 0, floor = true, top = 400, dense = [0, 3], seed = 7 }) {
	// 1. demi-ellipse échantillonnée finement → abscisse curviligne, colonnes à pas constant
	const M = 4096;
	const tab = new Float64Array(M + 1);
	for (let i = 1, px = cx - rx, pz = 0; i <= M; i++) {
		const th = (i / M) * Math.PI;
		const x = cx - rx * Math.cos(th);
		const z = rz * Math.sin(th);
		tab[i] = tab[i - 1] + Math.hypot(x - px, z - pz);
		px = x;
		pz = z;
	}
	const arc = tab[M];
	const n = Math.max(160, Math.min(2000, Math.round(arc / 0.022)));

	const nLam = noise1(seed + 1);
	const nAmp = noise1(seed + 2);
	const nBreak = noise1(seed + 3);
	const nReach = noise1(seed + 4);
	const nReach2 = noise1(seed + 5);
	const nBulge = noise1(seed + 6);
	const nDrift = noise2(seed + 7);
	const nAmp2 = noise2(seed + 8);
	const nLump = noise2(seed + 9);
	const nDrift2 = noise2(seed + 10);
	const nPleat = noise1(seed + 11);
	const nFlare = noise1(seed + 12);
	const nFloor = noise2(seed + 13);

	const S = new Float64Array(n + 1);
	const EX = new Float64Array(n + 1);
	const EZ = new Float64Array(n + 1);
	const NX = new Float64Array(n + 1); // normale SORTANTE de l'ellipse (vers l'arrière du rideau)
	const NZ = new Float64Array(n + 1);
	const PHI = new Float64Array(n + 1);
	const AMP = new Float64Array(n + 1);
	const FLARE = new Float64Array(n + 1); // hauteur d'évasement du bas, variable
	for (let k = 0, i = 0, phi = 0; k <= n; k++) {
		const s = (arc * k) / n;
		while (i < M - 1 && tab[i + 1] < s) i++;
		const f = (s - tab[i]) / Math.max(1e-12, tab[i + 1] - tab[i]);
		const th = ((i + Math.min(1, Math.max(0, f))) / M) * Math.PI;
		S[k] = s;
		EX[k] = cx - rx * Math.cos(th);
		EZ[k] = rz * Math.sin(th);
		const gx = -Math.cos(th) / rx;
		const gz = Math.sin(th) / rz;
		const gl = Math.hypot(gx, gz) || 1;
		NX[k] = gx / gl;
		NZ[k] = gz / gl;
		// pas des plis variable (≈ 18 à 42 cm) : la phase s'accumule le long du rideau
		if (k) phi += ((2 * Math.PI) / (0.3 * (1 + 0.3 * nLam(s / 1.1) + 0.15 * nLam(s / 0.31 + 50)))) * (arc / n);
		PHI[k] = phi;
		// profondeur : lente le long du rideau, et pli par pli
		AMP[k] = 0.036 * Math.max(0.3, 1 + 0.35 * nAmp(s / 0.75) + 0.25 * nPleat(s / 0.22));
		FLARE[k] = 0.22 + 0.4 * u01(nFlare(s / 0.55));
	}

	// déplacement d'un pli VERS LA PIÈCE (0 = fond du pli) ; `fP` ∈ [0, 1] : 1 = sommet du pli
	let fF = 0;
	let fP = 0;
	const fold = (k, h, extra = 0) => {
		const hn = Math.max(-40, Math.min(40, h));
		// les plis dérivent en descendant : ils se rejoignent, se séparent, penchent un peu
		const ph = PHI[k] + 2.2 * nDrift(S[k] / 0.9, hn / 2.6) + 0.8 * nDrift2(S[k] / 0.4, hn / 1.3) + extra;
		// un peu asymétrique
		const w = (Math.sin(ph) + 0.22 * Math.sin(2 * ph + 0.9)) / 1.22;
		fP = Math.max(0, Math.min(1, (1 - w) / 2));
		// près du sol, le tissu s'ouvre (plus ou moins haut selon l'endroit)
		const flare = floor ? 1 + 0.5 * Math.exp(-Math.max(0, h) / FLARE[k]) : 1;
		fF = 2 * AMP[k] * (1 + 0.22 * nAmp2(S[k] / 2.1, hn / 3.1)) * flare * fP;
	};

	// 2. rangées : au sol, profil (ourlet → cassure) ; puis le tissu pendu jusqu'à l'« infini »
	let hang;
	if (floor) hang = rowsUp(RISE_TOP, Math.max(4.6, dense[1] - floorY), top - floorY, 0.15);
	else {
		const lo = Math.min(dense[0], dense[1] - 1);
		const below = [];
		for (let y = lo, s = 0.15; y > -top; ) {
			s *= 1.3;
			y = Math.max(-top, y - s);
			below.push(y);
		}
		hang = [...below.reverse(), ...rowsUp(lo, dense[1], top, 0.15)];
	}
	const R = (floor ? PUDDLE_ROWS + RISE_ROWS : 0) + hang.length;
	const V = (n + 1) * R;
	const pos = new Float32Array(V * 3);
	const uv = new Float32Array(V * 2);
	const col = new Float32Array(V * 3);
	const DEND = floor ? new Float64Array(n + 1) : null;
	let vi = 0;
	const put = (k, back, inward, y, v, ao) => {
		// back : vers l'arrière (normale sortante) ; inward : vers la pièce
		const o = back - inward;
		pos[vi * 3] = EX[k] + NX[k] * o;
		pos[vi * 3 + 1] = y;
		pos[vi * 3 + 2] = Math.max(0.005, EZ[k] + NZ[k] * o);
		uv[vi * 2] = S[k] / TILE;
		uv[vi * 2 + 1] = v / TILE;
		col[vi * 3] = col[vi * 3 + 1] = col[vi * 3 + 2] = ao;
		vi++;
	};
	const pleatAO = () => 1 - 0.32 * Math.pow(1 - fP, 1.6);

	const Q = [];
	const cum = new Float64Array(PUDDLE_ROWS + 1);
	for (let k = 0; k <= n; k++) {
		const s = S[k];
		const back = 2 * AMP[k];
		if (floor) {
			// aux deux bouts (contre le mur), la nappe se réduit
			const ends = 0.3 + 0.7 * smooth(0, 0.6, Math.min(s, arc - s));
			const yb = 0.12 + 0.2 * u01(nBreak(s / 0.65)); // cassure
			const reach = (0.22 + 0.3 * u01(nReach(s / 0.8)) + 0.12 * u01(nReach2(s / 2.7))) * ends;
			fold(k, 0);
			const dEnd = reach + 0.3 * fF; // l'ourlet avance devant les plis
			DEND[k] = dEnd;
			const dLand = 0.4 * reach;
			const bul = (0.03 + 0.09 * u01(nBulge(s / 0.5))) * ends;
			Q.length = 0;
			Q.push([dEnd + 0.004, 0], [dEnd - 0.006, 0.006]);
			for (let i = 1; i <= 6; i++) Q.push([dEnd - 0.006 + ((dLand - dEnd + 0.006) * i) / 6, 0.006]);
			// le J de la cassure : Bézier (posé à plat → vertical)
			const b0 = [dLand, 0.006];
			const b1 = [dLand * 0.45, 0.006];
			const b2 = [bul, yb * 0.42];
			const b3 = [0, yb];
			for (let i = 1; i <= 8; i++) {
				const t = i / 8;
				const m = 1 - t;
				const c0 = m * m * m;
				const c1 = 3 * m * m * t;
				const c2 = 3 * m * t * t;
				const c3 = t * t * t;
				Q.push([c0 * b0[0] + c1 * b1[0] + c2 * b2[0] + c3 * b3[0], c0 * b0[1] + c1 * b1[1] + c2 * b2[1] + c3 * b3[1]]);
			}
			// Q : PUDDLE_ROWS points + la cassure ; longueur de tissu depuis la cassure (v continu)
			cum[PUDDLE_ROWS] = 0;
			for (let i = PUDDLE_ROWS - 1; i >= 0; i--) cum[i] = cum[i + 1] + Math.hypot(Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1]);
			for (let i = 0; i < PUDDLE_ROWS; i++) {
				const [d, h0] = Q[i];
				const fromHem = dEnd - d;
				// bosses du tissu tassé : ni sur l'ourlet, ni à la cassure
				const env = smooth(0.015, 0.07, fromHem) * (1 - smooth(0.45 * yb, yb, h0));
				const h = h0 + 0.035 * Math.max(0, nLump(s / 0.3, d / 0.16) + 0.15) * env;
				const a = Q[Math.max(0, i - 1)];
				const b = Q[i + 1];
				let td = b[0] - a[0];
				let th = b[1] - a[1];
				const tl = Math.hypot(td, th) || 1;
				td /= tl;
				th /= tl;
				// normale avant du tissu : vers la pièce quand il pend, vers le haut quand il est couché
				const nd = th;
				const nh = -td;
				// au sol, les bourrelets dérivent encore : le tissu tombé n'est jamais rangé
				fold(k, h, 1.6 * nFloor(s / 0.45, d / 0.18) * smooth(0.3 * dLand, dLand + 0.05, d));
				// couché, un pli devient un bourrelet moins haut ; l'ourlet, lui, touche le sol
				const mult = (0.35 + 0.65 * Math.abs(nd)) * smooth(0, 0.06, fromHem);
				// ourlet plus sombre ; à plat, un peu moins clair (le reflet du velours le blanchit)
				const ao = pleatAO() * (0.8 + 0.2 * smooth(0, 0.05, fromHem)) * (1 - 0.12 * Math.max(0, nh));
				put(k, back, d + fF * mult * nd, floorY + Math.max(0.0025, h + fF * mult * nh), yb - cum[i], ao);
			}
			for (let i = 0; i < RISE_ROWS; i++) {
				const h = yb + ((RISE_TOP - yb) * i) / RISE_ROWS;
				fold(k, h);
				put(k, back, fF, floorY + h, h, pleatAO());
			}
		}
		for (const h of hang) {
			fold(k, h);
			put(k, back, fF, floor ? floorY + h : h, h, pleatAO());
		}
	}

	const idx = new Uint32Array(n * (R - 1) * 6);
	let ii = 0;
	for (let k = 1; k <= n; k++)
		for (let j = 0; j < R - 1; j++) {
			const a = (k - 1) * R + j;
			const c = k * R + j;
			// tournées vers l'intérieur (la scène) : même sens qu'avant
			idx[ii++] = a;
			idx[ii++] = a + 1;
			idx[ii++] = c;
			idx[ii++] = a + 1;
			idx[ii++] = c + 1;
			idx[ii++] = c;
		}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
	geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
	geometry.setIndex(new THREE.BufferAttribute(idx, 1));
	geometry.computeVertexNormals();

	// 3. ombre de contact sur le sol, autour de l'ourlet (dégradé noir → transparent)
	let shadow = null;
	if (floor) {
		// commence juste sous l'ourlet (sous la nappe, le sol est caché)
		const ring = [
			[-0.006, 0.42],
			[0.02, 0.24],
			[0.12, 0]
		];
		const sp = new Float32Array((n + 1) * ring.length * 3);
		const sc = new Float32Array((n + 1) * ring.length * 4);
		let q = 0;
		for (let k = 0; k <= n; k++)
			for (const [dd, al] of ring) {
				const o = 2 * AMP[k] - (DEND[k] + dd);
				sp[q * 3] = EX[k] + NX[k] * o;
				sp[q * 3 + 1] = floorY + 0.0006;
				sp[q * 3 + 2] = Math.max(0.005, EZ[k] + NZ[k] * o);
				sc[q * 4 + 3] = al;
				q++;
			}
		const si = [];
		const RR = ring.length;
		for (let k = 1; k <= n; k++)
			for (let j = 0; j < RR - 1; j++) {
				const a = (k - 1) * RR + j;
				const c = k * RR + j;
				si.push(a, c, a + 1, a + 1, c, c + 1);
			}
		shadow = new THREE.BufferGeometry();
		shadow.setAttribute('position', new THREE.BufferAttribute(sp, 3));
		// des normales, même pour un MeshBasicMaterial : la passe GTAO (Rendu) les lit, sans elles = NaN = noir
		const sn = new Float32Array(sp.length);
		for (let i = 1; i < sn.length; i += 3) sn[i] = 1;
		shadow.setAttribute('normal', new THREE.BufferAttribute(sn, 3));
		shadow.setAttribute('color', new THREE.BufferAttribute(sc, 4));
		shadow.setIndex(si);
	}
	return { geometry, shadow, columns: n + 1, rows: R };
}

/**
 * Velours généré (tuile sans couture, `size` px pour `TILE` m) : luminosité, rugosité (canal
 * vert) et normales. Stries verticales du poil, zones écrasées (plus brillantes), grain fin.
 * `sheen` : force du reflet du velours (RVB, poil écrasé = taches qui brillent autrement) et
 * rugosité de ce reflet (alpha).
 * @returns {{ color: Uint8Array, rough: Uint8Array, normal: Uint8Array, sheen: Uint8Array, size: number }} RVBA
 */
export function fabricData(size = 512, seed = 3) {
	const N = size;
	// bruit périodique sur la tuile : px × py cellules
	const per = (px, py, s) => {
		const r = rng(s);
		const g = Float32Array.from({ length: px * py }, () => r() * 2 - 1);
		return (x, y) => {
			const fx = x * px;
			const fy = y * py;
			const i = Math.floor(fx);
			const j = Math.floor(fy);
			let tx = fx - i;
			let ty = fy - j;
			tx = tx * tx * (3 - 2 * tx);
			ty = ty * ty * (3 - 2 * ty);
			const i0 = ((i % px) + px) % px;
			const i1 = (i0 + 1) % px;
			const j0 = ((j % py) + py) % py;
			const j1 = (j0 + 1) % py;
			const a = g[j0 * px + i0];
			const b = g[j0 * px + i1];
			const c = g[j1 * px + i0];
			const d = g[j1 * px + i1];
			return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
		};
	};
	// stries : serrées en travers, longues en hauteur (le poil couché dans le sens du tombé)
	const stA = per(48, 2, seed);
	const stB = per(96, 3, seed + 1);
	const stC = per(192, 5, seed + 2);
	// zones écrasées : larges taches
	const blA = per(3, 4, seed + 3);
	const blB = per(6, 7, seed + 4);
	const blC = per(12, 13, seed + 5);
	// grain du poil
	const grA = per(256, 256, seed + 6);
	const grB = per(128, 96, seed + 7);
	const r = rng(seed + 8);
	const H = new Float32Array(N * N);
	const color = new Uint8Array(N * N * 4);
	const rough = new Uint8Array(N * N * 4);
	const normal = new Uint8Array(N * N * 4);
	const sheen = new Uint8Array(N * N * 4);
	const clamp8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
	for (let y = 0; y < N; y++)
		for (let x = 0; x < N; x++) {
			const u = x / N;
			const v = y / N;
			const st = 0.35 * stA(u, v) + 0.4 * stB(u, v) + 0.3 * stC(u, v);
			const bl = 0.55 * blA(u, v) + 0.3 * blB(u, v) + 0.15 * blC(u, v);
			const gr = 0.6 * grA(u, v) + 0.4 * grB(u, v);
			const fine = r() * 2 - 1;
			const i = y * N + x;
			H[i] = 0.5 * st + 0.45 * gr + 0.18 * fine + 0.3 * bl;
			const c = 0.92 * (1 + 0.09 * st + 0.1 * bl + 0.04 * gr + 0.03 * fine);
			const ro = 0.84 + 0.08 * bl - 0.05 * st + 0.03 * fine;
			// velours écrasé : le reflet varie bien plus que la teinte
			const sh = 0.72 + 0.26 * bl + 0.14 * st + 0.04 * gr;
			const sr = 0.85 - 0.12 * bl + 0.05 * fine;
			color[i * 4] = color[i * 4 + 1] = color[i * 4 + 2] = clamp8(c);
			color[i * 4 + 3] = 255;
			rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = clamp8(ro);
			rough[i * 4 + 3] = 255;
			sheen[i * 4] = sheen[i * 4 + 1] = sheen[i * 4 + 2] = clamp8(sh);
			sheen[i * 4 + 3] = clamp8(sr);
		}
	const k = 1.6;
	for (let y = 0; y < N; y++)
		for (let x = 0; x < N; x++) {
			const dx = H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)];
			const dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
			let nx = -dx * k;
			let ny = -dy * k;
			const l = Math.hypot(nx, ny, 1);
			const i = (y * N + x) * 4;
			normal[i] = Math.round((nx / l) * 127.5 + 127.5);
			normal[i + 1] = Math.round((ny / l) * 127.5 + 127.5);
			normal[i + 2] = Math.round((1 / l) * 127.5 + 127.5);
			normal[i + 3] = 255;
		}
	return { color, rough, normal, sheen, size: N };
}

let maps = null;
/** Textures du velours (générées une fois, ~512 px). */
export function fabricMaps(anisotropy = 8) {
	if (maps) return maps;
	const { color, rough, normal, sheen, size } = fabricData();
	const tex = (data) => {
		const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.magFilter = THREE.LinearFilter;
		t.minFilter = THREE.LinearMipmapLinearFilter;
		t.generateMipmaps = true;
		t.anisotropy = anisotropy;
		t.colorSpace = THREE.NoColorSpace;
		t.needsUpdate = true;
		return t;
	};
	maps = { map: tex(color), roughnessMap: tex(rough), normalMap: tex(normal), sheenMap: tex(sheen) };
	return maps;
}

/**
 * Velours des rideaux (celui de SlatShape) : teinte `color`, reflet éclairci, plis assombris par sommet. `hex` : pavage
 * stochastique de la teinte et du reflet (qualité Rendu ; ~4 ms par image sur un petit GPU quand le rideau remplit
 * l'écran). Changer `userData.hex` puis `needsUpdate = true` pour basculer.
 */
export function velvetMaterial({ color = '#5c1f24', anisotropy = 8, hex = false } = {}) {
	const m = fabricMaps(anisotropy);
	const mat = new THREE.MeshPhysicalMaterial({
		color,
		roughness: 1, // la carte porte la rugosité (zones écrasées plus brillantes)
		map: m.map,
		roughnessMap: m.roughnessMap,
		normalMap: m.normalMap,
		normalScale: new THREE.Vector2(0.6, 0.6),
		sheen: 1,
		sheenRoughness: 0.4,
		sheenColorMap: m.sheenMap, // velours écrasé : le reflet change par taches
		vertexColors: true, // fond des plis, ourlet
		side: THREE.FrontSide
	});
	mat.userData.hex = !!hex;
	mat.onBeforeCompile = (shader) => {
		if (!mat.userData.hex) return;
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', `#include <common>\n${HEX_GLSL}`)
			.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'ssHex( map, vMapUv ) * mix(0.92, 1.06, ssNoise(vMapUv * 0.37))'))
			.replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment.replace('texture2D( sheenColorMap, vSheenColorMapUv )', 'ssHex( sheenColorMap, vSheenColorMapUv )'));
	};
	mat.customProgramCacheKey = () => (mat.userData.hex ? 'velvet-hex' : 'velvet');
	tintVelvet(mat, color);
	return mat;
}

/** Nouvelle teinte du velours (reflet : la teinte éclaircie). */
export function tintVelvet(mat, color) {
	const c = new THREE.Color(color || '#5c1f24');
	mat.color.copy(c);
	mat.sheenColor.copy(c.clone().lerp(new THREE.Color('#ffffff'), 0.25));
}
