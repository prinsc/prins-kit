import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, FAMILIES, PROCESSES, materialById, thicknessesOf, nearestThickness, pricePerM2, kgPerM2, cutSpeed, canCut, fireMeets, fireClass, isMetal } from './materials.js';
import { swatch, swatchTones } from '../ui/swatches.js';

test('matières : ids uniques, famille, procédé, formats, prix et finition valides', () => {
	assert.equal(new Set(MATERIALS.map((m) => m.id)).size, MATERIALS.length);
	for (const m of MATERIALS) {
		assert.ok(FAMILIES.includes(m.family), m.id);
		assert.ok(m.density > 100, m.id);
		assert.ok(m.process.length && m.process.every((p) => PROCESSES.includes(p)), m.id);
		assert.ok(m.sheets.length && m.sheets.every((f) => /^\d+x\d+$/.test(f)), m.id);
		assert.ok(thicknessesOf(m.id).length, m.id);
		for (const p of m.process) assert.ok(cutSpeed(m.id, p, thicknessesOf(m.id)[0]) > 0, `${m.id} ${p}`);
	}
});

test('épaisseur la plus proche : gardée dans la plage vendue, ramenée en dehors, typique pour un métal', () => {
	assert.equal(nearestThickness('chene', 40), 40);
	assert.equal(nearestThickness('chene', 35), 35);
	assert.equal(nearestThickness('cp-bouleau', 40), 30);
	assert.equal(nearestThickness('acier', 40), 3);
});

test('prix et poids : interpolés, prix modifiés pris en compte', () => {
	assert.equal(pricePerM2('chene', 40), 195);
	assert.equal(pricePerM2('chene', 40, { chene: { 40: 210 } }), 210);
	assert.ok(pricePerM2('chene', 35) > 150 && pricePerM2('chene', 35) < 195);
	assert.equal(kgPerM2('chene', 40), 28);
	assert.equal(canCut('acier', 'router'), false);
	assert.equal(fireMeets(fireClass('mdf-fr', 18), 'B-s2,d0'), true);
	assert.equal(materialById('inconnue').id, MATERIALS[0].id);
});

test('pastilles : les bois et métaux ont leurs teintes', () => {
	for (const m of MATERIALS) assert.ok(swatchTones(m.finish) && swatch(m.finish), `${m.id} → ${m.finish}`);
});

// repris de SlatShape (2026-12-13) : ces règles sont celles du kit
test('matières : fraise possible ⇔ avance donnée, résistances complètes', () => {
	for (const m of MATERIALS) {
		assert.equal(m.process.includes('router'), m.feed >= 1000, `${m.id} : avance fraise`);
		assert.ok(m.str && m.str.m > 0 && m.str.v > 0 && m.str.c > 0, `${m.id} : résistances`);
		assert.ok(m.pull > 0 && Object.keys(m.price).length >= 2, m.id);
		assert.match(m.fire, /^(A1|A2|B|C|D|E|F)/);
	}
});

test('prix au m² : interpolé, au prorata sous la plus petite épaisseur', () => {
	const mid = pricePerM2('mdf', 17);
	assert.ok(mid > 15 && mid < 16.5);
	assert.ok(Math.abs(pricePerM2('mdf', 3) - 4.5) < 1e-9);
	// acier 2 mm : 15,7 kg/m² à 1,8 €/kg
	assert.ok(Math.abs(pricePerM2('acier', 2) - 28.5) <= 0.5);
});

test('feu : classe selon l’épaisseur, exigence satisfaite ou non', () => {
	assert.equal(fireClass('mdf', 18), 'D-s2,d0');
	assert.equal(fireClass('mdf', 6), 'E');
	assert.ok(fireMeets('B-s1,d0', 'B-s2,d0') && fireMeets('B-s2,d0', 'C-s3,d0') && fireMeets('A2-s1,d0', 'B-s1,d0'));
	assert.ok(!fireMeets('D-s2,d0', 'B-s1,d0'));
	assert.ok(!fireMeets('B-s2,d0', 'B-s1,d0'), 'fumées s2 > s1');
	assert.ok(fireMeets('A1', 'A2-s1,d0'), 'A1 sans s/d = incombustible');
});

test('métal : laser, plasma, jet d’eau, pas à la fraise (sauf alu) ; plus épais = plus lent', () => {
	assert.ok(isMetal('acier') && isMetal('alu') && !isMetal('mdf'));
	assert.ok(canCut('acier', 'laser') && canCut('alu', 'router'));
	assert.equal(cutSpeed('acier', 'router', 3), 0);
	assert.ok(cutSpeed('acier', 'laser', 2) > cutSpeed('acier', 'laser', 5));
	assert.ok(Math.abs(cutSpeed('acier', 'laser', 40) - (450 * 20) / 40) < 1);
	assert.equal(fireClass('inox', 2), 'A1');
});
