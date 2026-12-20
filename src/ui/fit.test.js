import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sideFor, centerIn } from './fit.js';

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

test('centerIn : centré quand il tient, ramené dans la vue sinon', () => {
	assert.equal(centerIn(600, 200, 0, 1200), 600);
	assert.equal(centerIn(40, 200, 0, 1200), 108); // trop à gauche : 8 px du bord
	assert.equal(centerIn(1190, 200, 0, 1200), 1092);
	assert.equal(centerIn(320, 200, 300, 900), 408); // la vue ne commence pas au bord de la fenêtre
	assert.equal(centerIn(40, 400, 0, 300), 150); // plus large que la vue : au milieu
});
