import test from 'node:test';
import assert from 'node:assert/strict';
import { MAT_ANGLES, MAT_BODY, MAT_HEAD, MAT_SIDES, MAT_UNIFORMS, gridSteps, matDim, matPlan } from './cutMat.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const whole = (x) => assert.ok(Math.abs(x - Math.round(x)) < 1e-6, `${x} n’est pas entier`);

test('tapis : le cadre entoure l’objet, tombe sur le quadrillage, et le tapis va bien plus loin', () => {
	for (const size of [0.05, 0.2, 0.9, 1.5, 2.9, 5, 11, 30])
		for (const [w, d] of [[size, size * 0.3], [size * 0.3, size], [size, size], [size, size * 0.02]]) {
			const p = matPlan({ w, d, h: size / 2, size });
			const [x0, z0, x1, z1] = p.foot;
			near(x1 - x0, w);
			near(z1 - z0, d);
			// l'objet reste au milieu de la vue : le cadre n'est décalé que de moins d'un demi-carreau
			near((x0 + x1) / 2 + p.cx, 0);
			near((z0 + z1) / 2 + p.cz, 0);
			assert.ok(Math.abs(p.cx) <= p.fine && Math.abs(p.cz) <= p.fine);
			// du zéro (coin avant gauche de l'objet) aux quatre bords du cadre : un nombre entier de petits carreaux
			for (const v of [x0 + p.w / 2, p.w / 2 - x0, p.d / 2 - z1, z1 + p.d / 2]) whole(v / p.fine);
			assert.ok(x0 - -p.w / 2 >= 0.16 * size - 1e-9 && p.w / 2 - x1 >= 0.16 * size - 1e-9);
			whole(p.strong / p.fine);
			whole(p.strong / p.small);
			assert.ok(p.radius < p.margin);
			// il remplit la vue, même au plus loin où la caméra peut reculer
			assert.ok(p.reach[0] >= 4 * size && p.reach[1] > 3 * p.reach[0]);
			for (const l of p.labels) assert.ok(Math.abs(l.x) <= p.w / 2 + 1.3 * p.margin && Math.abs(l.z) <= p.d / 2 + 1.3 * p.margin && MAT_SIDES[l.side], l.text);
			assert.ok(p.labels.length < 420, `${size} : ${p.labels.length} textes`);
		}
	assert.deepEqual(gridSteps(1.5), { fine: 0.1, strong: 0.5, small: 0.1 });
});

test('tapis : le zéro des règles est au coin de l’objet, sur les quatre côtés', () => {
	const p = matPlan({ w: 1.8, d: 0.62, h: 1.52, size: 1.8, title: 'Origami' });
	const [x0, , , z1] = p.foot;
	for (const l of p.labels.filter((l) => l.kind === 'num' || l.kind === 'small')) {
		const v = l.side % 2 === 0 ? l.x - x0 : z1 - l.z; // mesuré depuis le coin avant gauche
		assert.equal(l.text, `${Math.round(v * 100)}`);
	}
	const big = p.labels.filter((l) => l.kind === 'num' && l.side === 0).map((l) => l.text);
	assert.deepEqual(big, ['0', '50', '100', '150', '200']);
	assert.deepEqual(p.labels.filter((l) => l.kind === 'angle').map((l) => l.text), MAT_ANGLES.map((a) => `${a}°`));
});

test('tapis : les vraies cotes de l’objet, au milieu de leur trait, ou à côté s’il est trop court', () => {
	const p = matPlan({ w: 1.8, d: 0.62, h: 1.52, size: 1.8, title: 'Origami' });
	const dims = p.labels.filter((l) => l.kind === 'dim');
	assert.deepEqual(dims.map((l) => l.text), ['180 cm', '62 cm', '180 cm', '62 cm']);
	near(dims[0].x, (p.foot[0] + p.foot[2]) / 2);
	near(dims[1].z, (p.foot[1] + p.foot[3]) / 2);
	assert.ok(p.gap[0] > 0 && p.gap[1] > 0);
	const names = p.labels.filter((l) => l.kind === 'name');
	assert.ok(names.length === 2 && names.every((l) => l.text.includes('ORIGAMI') && l.text.includes('□ 10 cm') && l.text.includes('152 cm')));
	const flat = matPlan({ w: 1, d: 0.02, h: 0.5, size: 1 });
	assert.equal(flat.gap[1], 0);
	const none = matPlan({ w: 1, d: 1, size: 1 }); // scène vide : des règles, aucune cote
	assert.deepEqual([none.gap, none.labels.filter((l) => l.kind === 'dim').length], [[-1, -1], 0]);
	assert.ok(flat.labels.filter((l) => l.kind === 'dim' && l.side % 2).every((l) => Math.abs(l.z - (flat.foot[1] + flat.foot[3]) / 2) > 0.01));
});

test('cotes : millimètres d’un petit objet, mètres d’un grand, écriture de la langue', () => {
	assert.equal(matDim(0.124), '12.4 cm');
	assert.equal(matDim(1.504), '150 cm');
	assert.equal(matDim(12.4), '12.40 m');
	assert.equal(matDim(0.124, (v, d) => v.toFixed(d).replace('.', ',')), '12,4 cm');
	const p = matPlan({ w: 5, d: 2, size: 5 });
	assert.deepEqual(p.labels.filter((l) => l.side === 0 && (l.kind === 'num' || l.kind === 'small')).slice(0, 4).map((l) => l.text), ['0', '0.5', '1', '1.5']);
});

test('dessin : chaque uniforme déclaré est fourni, et l’inverse', () => {
	const asked = [...MAT_HEAD.matchAll(/uniform (\w+) (\w+);/g)].map((m) => m[2]).sort();
	for (const [, type, name] of MAT_HEAD.matchAll(/uniform (\w+) (\w+);/g)) {
		const v = MAT_UNIFORMS[name];
		assert.equal(type, v === null ? 'sampler2D' : typeof v === 'string' ? 'vec3' : Array.isArray(v) ? `vec${v.length}` : 'float', name);
	}
	assert.deepEqual(asked, Object.keys(MAT_UNIFORMS).sort());
	for (const u of asked) assert.ok((MAT_HEAD + MAT_BODY).split(u).length > 2, `${u} ne sert pas`);
});

test('tapis : les chiffres d’une règle ne se chevauchent jamais', () => {
	for (const size of [0.12, 0.29, 0.5, 0.9, 1.13, 1.19, 1.8, 2.9, 5, 11, 20]) {
		const p = matPlan({ w: size, d: 0.75 * size, h: size, size, title: 'Origami' });
		for (const side of [0, 1]) {
			const row = p.labels.filter((l) => l.side === side && (l.kind === 'num' || l.kind === 'small')).map((l) => ({ at: side ? -l.z : l.x, half: 0.31 * l.h * l.text.length, text: l.text })).sort((a, b) => a.at - b.at);
			for (let i = 1; i < row.length; i++) assert.ok(row[i].at - row[i].half > row[i - 1].at + row[i - 1].half, `${size} m : ${row[i - 1].text} touche ${row[i].text}`);
		}
	}
});
