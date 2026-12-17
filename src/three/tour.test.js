import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTours, tourAt, tourTotal } from './tour.js';

// les mouvements prêts de SlatShape servent de jeu d'essai
const PHONE_PATHS = ['glisse', 'balaye', 'rasant', 'montee', 'devoile'];
const DESKTOP = ['orbite', 'travelling', 'approche', 'detail', 'revele', 'grue', 'spirale', 'recul', 'vertigo'];
const { normTour, tourSegments, TOUR_IDS, DESKTOP_PATHS, pathsFor } = createTours({ desktop: DESKTOP, phone: PHONE_PATHS });

test('normTour : vide par défaut (on compose soi-même, 2026-12-08)', () => {
	assert.deepEqual(normTour(null, 9), []);
	assert.deepEqual(normTour(undefined, 9, '9:16'), []);
	assert.deepEqual(pathsFor('9:16'), PHONE_PATHS);
	assert.equal(DESKTOP_PATHS.length + PHONE_PATHS.length + 1, TOUR_IDS.length);
});

test('tourSegments : seulement les modèles du format de la vidéo (2026-12-08)', () => {
	const list = [{ id: 'orbite', d: 5 }, { id: 'glisse', d: 6 }, { id: 'perso', d: 4 }];
	assert.deepEqual(tourSegments(list, { hasShot: true }), [{ id: 'orbite', d: 5 }, { id: 'perso', d: 4 }]);
	assert.deepEqual(tourSegments(list, { hasShot: true, format: '9:16' }), [{ id: 'glisse', d: 6 }, { id: 'perso', d: 4 }]);
});

test('normTour : ordre gardé, inconnus, doublons et décochés (anciens projets) écartés, durées bornées', () => {
	const l = normTour([{ id: 'detail', d: 4 }, { id: 'zoom' }, { id: 'orbite', d: 999 }, { id: 'grue', on: false }, { id: 'detail', d: 8 }, null, { id: 'perso', d: 0.2 }], 12);
	assert.deepEqual(l.map((x) => [x.id, x.d, x.on]), [['detail', 4, true], ['orbite', 180, true], ['perso', 1, true]]);
});

test('tourSegments : cochés seulement, « Personnalisé » seulement avec un plan', () => {
	const list = [{ id: 'perso', d: 5 }, { id: 'grue', d: 6 }, { id: 'recul', d: 7, on: false }];
	assert.deepEqual(tourSegments(list, { hasShot: true }), [{ id: 'perso', d: 5 }, { id: 'grue', d: 6 }]);
	assert.deepEqual(tourSegments(list, { hasShot: false }), [{ id: 'grue', d: 6 }]);
	assert.equal(tourTotal(tourSegments(list, { hasShot: true })), 11);
});

test('tourAt : le bon mouvement, son avancement, boucle ou fin tenue', () => {
	const s = [{ id: 'a', d: 4 }, { id: 'b', d: 6 }];
	assert.deepEqual(tourAt(s, 0), { i: 0, t: 0, start: 0 });
	assert.deepEqual(tourAt(s, 2), { i: 0, t: 0.5, start: 0 });
	assert.deepEqual(tourAt(s, 7), { i: 1, t: 0.5, start: 4 });
	assert.deepEqual(tourAt(s, 50), { i: 1, t: 1, start: 4 });
	assert.deepEqual(tourAt(s, 12, true), { i: 0, t: 0.5, start: 0 });
	assert.equal(tourAt([], 1), null);
});

test('présentation : « Mes mouvements » copiés dans le projet, rangés, au bon format', async () => {
	const { normMoves, isMove } = await import('./tour.js');
	const shot = { keys: [{ u: 0, p: [0, 1, 3], q: [0, 1, 0] }, { u: 1, p: [2, 1, 3], q: [1, 1, 0] }], interp: 'smooth' };
	const moves = normMoves([{ id: 'mAB-12', name: ' Mon travelling ', format: '16:9', shot }, { id: 'v1', name: 'Vertical', format: '9:16', shot }, { id: 'bad', shot: null }, { id: 'mab12', shot }]);
	assert.deepEqual(moves.map((m) => m.id), ['mab12', 'v1'], 'ids nettoyés, sans doublon ni plan invalide');
	assert.equal(moves[0].name, 'Mon travelling');
	assert.ok(isMove('mv:mab12') && !isMove('orbite') && !isMove('mv:'));
	const list = normTour([{ id: 'mv:mab12', d: 9, on: true }, { id: 'orbite', d: 5, on: true }, { id: 'mv:inconnu', d: 3 }], 12, '16:9', moves);
	assert.deepEqual(list.slice(0, 2), [{ id: 'mv:mab12', d: 9, on: true }, { id: 'orbite', d: 5, on: true }], 'ordre gardé, inconnu ignoré');
	assert.equal(list.length, 2, 'mouvement absent de la liste : pas ajouté');
	const segs = tourSegments(list, { format: '16:9', moves });
	assert.deepEqual(segs, [{ id: 'mv:mab12', d: 9 }, { id: 'orbite', d: 5 }]);
	assert.deepEqual(tourSegments([{ id: 'mv:v1', d: 7, on: true }], { format: '9:16', moves }), [{ id: 'mv:v1', d: 7 }], 'mouvement vertical en 9:16');
	assert.equal(tourSegments([{ id: 'mv:v1', d: 7, on: true }], { format: '16:9', moves }).length, 0, 'pas dans une vidéo 16:9');
});
