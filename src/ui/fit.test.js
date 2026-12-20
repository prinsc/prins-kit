import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sideFor } from './fit.js';

test('sideFor : le côté préféré quand il tient', () => {
	// bouton en haut à droite d'un écran de 1200 : calé à droite
	assert.equal(sideFor({ left: 1100, right: 1140 }, 180, 1200), 'right');
	assert.equal(sideFor({ left: 20, right: 100 }, 180, 1200, 'left'), 'left');
});

test("sideFor : bascule quand le menu sortirait de l'écran", () => {
	// menu des langues à gauche du menu plein écran d'un téléphone (390 px) : calé à gauche
	assert.equal(sideFor({ left: 20, right: 100 }, 180, 390), 'left');
	// bouton tout à droite, préférence gauche : calé à droite
	assert.equal(sideFor({ left: 340, right: 370 }, 180, 390, 'left'), 'right');
});

test('sideFor : aucun côté ne tient, le plus large', () => {
	assert.equal(sideFor({ left: 40, right: 80 }, 300, 320), 'left');
	assert.equal(sideFor({ left: 240, right: 280 }, 300, 320), 'right');
});
