/**
 * Les murs d'une pièce en maillages (`room.js` donne le plan) : ruban du mur, plinthe, sol à la forme de la pièce. Tout ne
 * se voit que de l'INTÉRIEUR : la caméra passe derrière un mur sans que rien ne la gêne. UV en mètres.
 */
import * as THREE from 'three';

function build(tris, normals, uvs) {
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
	return g;
}

/**
 * Une section (`[épaisseur depuis le mur, hauteur]`, du sol vers le haut) promenée le long du plan ; coupes d'onglet aux
 * angles droits.
 * @param {ReturnType<import('./room.js').roomOutline>} line
 * @param {[number, number][]} section
 */
export function sweep(line, section) {
	const P = [];
	const N = [];
	const T = [];
	let run = 0; // longueur le long de la section (v de la texture)
	for (let j = 0; j + 1 < section.length; j++) {
		const [t0, h0] = section[j];
		const [t1, h1] = section[j + 1];
		const l = Math.hypot(t1 - t0, h1 - h0);
		if (l < 1e-7) continue;
		const ny = -(t1 - t0) / l;
		const nt = (h1 - h0) / l;
		for (let i = 0; i + 1 < line.length; i++) {
			const a = line[i];
			const b = line[i + 1];
			if (b.s - a.s < 1e-7) continue;
			const at = (p, t, h) => [p.x + p.ox * t, h, p.z + p.oz * t];
			const n = (p) => [p.nx * nt, ny, p.nz * nt];
			const q = [
				[at(a, t0, h0), n(a), [a.s, run]],
				[at(a, t1, h1), n(a), [a.s, run + l]],
				[at(b, t1, h1), n(b), [b.s, run + l]],
				[at(b, t0, h0), n(b), [b.s, run]]
			];
			for (const k of [0, 1, 2, 0, 2, 3]) {
				P.push(...q[k][0]);
				N.push(...q[k][1]);
				T.push(...q[k][2]);
			}
		}
		run += l;
	}
	return build(P, N, T);
}

/** Le mur, du sol à `height`. */
export const wallGeometry = (line, height) => sweep(line, [[0, 0], [0, height]]);

/** Le sol, à la forme de la pièce. */
export function floorGeometry(line) {
	const pts = [];
	for (const p of line.slice(0, -1)) {
		const q = pts[pts.length - 1];
		if (!q || Math.hypot(p.x - q.x, -p.z - q.y) > 1e-6) pts.push(new THREE.Vector2(p.x, -p.z));
	}
	return new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2);
}
