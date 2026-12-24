/**
 * Tapis de découpe (`cutMat.js`), côté three.js : ses uniformes, l'image des fibres du velours, et les chiffres en un seul maillage.
 */
import * as THREE from 'three';
import { MAT_SIDES, MAT_UNIFORMS } from './cutMat.js';

const VEC = [null, null, THREE.Vector2, THREE.Vector3, THREE.Vector4];

/** Uniformes du tapis, à partager avec la matière du sol. Couleurs : valeurs d'écran, écrites telles quelles. */
export function matUniforms() {
	const out = {};
	for (const [k, v] of Object.entries(MAT_UNIFORMS)) out[k] = { value: Array.isArray(v) ? new VEC[v.length](...v) : typeof v === 'string' ? new THREE.Color().setStyle(v, THREE.LinearSRGBColorSpace) : v };
	return out;
}

/** Une image qui se répète, couverte de fibres courtes (gris, moyenne ≈ 0,5). Toujours la même. */
export function furTexture(n = 512) {
	const cv = document.createElement('canvas');
	cv.width = cv.height = n;
	const x = cv.getContext('2d');
	x.fillStyle = '#6e6e6e';
	x.fillRect(0, 0, n, n);
	let s = 7;
	const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
	x.lineCap = 'round';
	for (let i = 0; i < 9000; i++) {
		const px = rnd() * n;
		const py = rnd() * n;
		const a = -1.1 + (rnd() - 0.5) * 2.4 + 0.5 * Math.sin((px / n) * 2 * Math.PI) * Math.cos((py / n) * 2 * Math.PI); // couchées à peu près du même côté
		const l = 6 + rnd() * 11;
		const dx = Math.cos(a) * l;
		const dy = Math.sin(a) * l;
		const bend = (rnd() - 0.5) * 6;
		const v = Math.round(70 + rnd() * 150);
		x.lineWidth = 1 + rnd() * 0.9;
		for (const ox of px < 24 ? [0, n] : px > n - 24 ? [0, -n] : [0])
			for (const oy of py < 24 ? [0, n] : py > n - 24 ? [0, -n] : [0]) {
				for (const [o, col] of [[1.1, 'rgb(0 0 0 / 0.35)'], [0, `rgb(${v} ${v} ${v} / 0.75)`]]) {
					x.strokeStyle = col;
					x.beginPath();
					x.moveTo(px + ox + o, py + oy + o);
					x.quadraticCurveTo(px + ox + o + dx / 2 - (dy / l) * bend, py + oy + o + dy / 2 + (dx / l) * bend, px + ox + o + dx, py + oy + o + dy);
					x.stroke();
				}
			}
	}
	// moyenne ramenée à 0,5 : de loin, l'image s'efface sans changer la couleur du tapis
	const im = x.getImageData(0, 0, n, n);
	const out = new Uint8Array(n * n);
	let sum = 0;
	for (let i = 0; i < out.length; i++) sum += im.data[4 * i];
	const k = 127.5 - sum / out.length;
	for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, im.data[4 * i] + k));
	const t = new THREE.DataTexture(out, n, n, THREE.RedFormat);
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.magFilter = THREE.LinearFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.generateMipmaps = true;
	t.anisotropy = 8;
	t.needsUpdate = true;
	return t;
}

const FONT = (px) => `600 ${px}px Archivo, "Helvetica Neue", Arial, sans-serif`;

/**
 * Chiffres et mentions du tapis : un maillage de rectangles couchés, une seule image. Se remplit par `update(plan)`.
 * Couleurs écrites telles quelles à l'écran, comme le sol.
 */
export function matLabels() {
	const cv = document.createElement('canvas');
	const map = new THREE.CanvasTexture(cv);
	map.anisotropy = 8;
	map.generateMipmaps = true;
	map.minFilter = THREE.LinearMipmapLinearFilter;
	const mat = new THREE.ShaderMaterial({
		uniforms: { uMap: { value: map }, uInk: { value: new THREE.Color() }, uGold: { value: new THREE.Color() }, uA: { value: 0.5 }, uTall: { value: 1 } },
		vertexShader: 'attribute float gold; varying vec2 vUv; varying float vG; void main() { vUv = uv; vG = gold; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
		// un texte trop petit à l'écran s'efface au lieu de baver (uTall : hauteur des capitales dans l'image)
		fragmentShader: `uniform sampler2D uMap; uniform vec3 uInk; uniform vec3 uGold; uniform float uA; uniform float uTall; varying vec2 vUv; varying float vG;
void main() {
	float tall = uTall / max( 1e-6, length( vec2( dFdx( vUv.y ), dFdy( vUv.y ) ) ) );
	float a = texture2D( uMap, vUv ).a * mix( uA, 0.95, vG ) * smoothstep( 3.0, 7.0, tall );
	gl_FragColor = vec4( mix( uInk, uGold, vG ), a );
}`,
		transparent: true,
		depthWrite: false,
		toneMapped: false
	});
	const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
	mesh.name = 'work-mat-text';
	mesh.frustumCulled = false;
	mesh.renderOrder = -899; // juste après le sol, avant tout le reste
	mesh.raycast = () => {};
	let key = '';
	return {
		mesh,
		colors({ ink, gold, a }) {
			mat.uniforms.uInk.value.copy(ink);
			mat.uniforms.uGold.value.copy(gold);
			mat.uniforms.uA.value = a;
		},
		/** @param {ReturnType<import('./cutMat.js').matPlan>} plan @param {number} unit unités de la scène par mètre */
		update(plan, unit) {
			const k = JSON.stringify(plan.labels) + unit;
			if (k === key) return;
			key = k;
			// les textes rangés côte à côte dans l'image
			const px = 64;
			const row = px * 1.5;
			const x = cv.getContext('2d');
			x.font = FONT(px);
			const texts = [...new Set(plan.labels.map((l) => l.text))].map((t) => [t, Math.ceil(x.measureText(t).width) + 12]);
			const wide = Math.max(1024, ...texts.map(([, w]) => w + 8)); // la ligne du nom peut être longue
			const cells = new Map();
			let cx = 4;
			let cy = 0;
			for (const [t, w] of texts) {
				if (cx + w > wide) ((cx = 4), (cy += row));
				cells.set(t, { x: cx, y: cy, w });
				cx += w + 12;
			}
			cv.width = wide;
			cv.height = Math.max(64, Math.ceil(cy + row));
			x.font = FONT(px);
			x.fillStyle = '#fff';
			x.textBaseline = 'middle';
			for (const [t, c] of cells) x.fillText(t, c.x + 6, c.y + row / 2 + 2);
			const pos = [];
			const uv = [];
			const gold = [];
			const idx = [];
			for (const l of plan.labels) {
				const c = cells.get(l.text);
				const s = (l.h / (px * 0.72)) * unit; // `h` = hauteur des capitales
				const w = c.w * s;
				const h = row * s;
				// tourné vers celui qui regarde de ce côté du cadre : `r` = sens de lecture, `u` = haut des lettres
				const { r, u } = MAT_SIDES[l.side ?? 0];
				const a = l.align === 'center' ? -w / 2 : l.align === 'right' ? -w : 0;
				const at = (e, f) => pos.push(l.x * unit + r[0] * e + u[0] * f, 0, l.z * unit + r[1] * e + u[1] * f);
				const n = pos.length / 3;
				at(a, h / 2), at(a + w, h / 2), at(a + w, -h / 2), at(a, -h / 2);
				const [u0, u1] = [c.x / cv.width, (c.x + c.w) / cv.width];
				const [v0, v1] = [1 - c.y / cv.height, 1 - (c.y + row) / cv.height];
				uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
				for (let i = 0; i < 4; i++) gold.push(l.kind === 'name' || l.kind === 'dim' ? 1 : 0);
				idx.push(n, n + 3, n + 2, n, n + 2, n + 1);
			}
			mat.uniforms.uTall.value = (px * 0.72) / cv.height;
			mesh.geometry.dispose();
			const g = (mesh.geometry = new THREE.BufferGeometry());
			g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
			g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
			g.setAttribute('gold', new THREE.Float32BufferAttribute(gold, 1));
			g.setIndex(idx);
			map.dispose(); // l'image a pu changer de taille
			map.needsUpdate = true;
		},
		dispose() {
			mesh.geometry.dispose();
			mat.dispose();
			map.dispose();
		}
	};
}
