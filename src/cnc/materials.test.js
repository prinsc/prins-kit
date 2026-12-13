import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, FAMILIES, PROCESSES, materialById, thicknessesOf, nearestThickness, pricePerM2, kgPerM2, cutSpeed, canCut, fireMeets, fireClass } from './materials.js';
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
