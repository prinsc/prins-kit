import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeDrag, edgeKey, FOLD } from './panelEdge.js';

test('bord de panneau : le glissé borne la largeur, puis replie', () => {
	const b = { min: 240, max: 600 };
	assert.deepEqual(edgeDrag(320.4, b), { open: true, width: 320 });
	assert.deepEqual(edgeDrag(900, b), { open: true, width: 600 });
	assert.deepEqual(edgeDrag(FOLD, b), { open: true, width: 240 }); // entre le repli et le minimum : le minimum
	assert.deepEqual(edgeDrag(FOLD - 1, b), { open: false, width: null });
	// fenêtre trop petite (max < min) : jamais sous le minimum
	assert.deepEqual(edgeDrag(500, { min: 240, max: 100 }), { open: true, width: 240 });
});

test('bord de panneau : au clavier, les flèches suivent le côté du panneau', () => {
	const s = { open: true, width: 300, min: 240, max: 600 };
	assert.deepEqual(edgeKey('ArrowRight', false, { ...s, side: 'left' }), { open: true, width: 316 });
	assert.deepEqual(edgeKey('ArrowRight', false, { ...s, side: 'right' }), { open: true, width: 284 });
	assert.deepEqual(edgeKey('ArrowLeft', true, { ...s, side: 'right' }), { open: true, width: 364 });
	assert.deepEqual(edgeKey('ArrowLeft', true, { ...s, side: 'left' }), { open: true, width: 240 });
	assert.deepEqual(edgeKey('ArrowLeft', false, { ...s, side: 'left', width: 240 }), { open: false, width: null });
	assert.deepEqual(edgeKey('ArrowRight', false, { ...s, side: 'left', open: false }), { open: true, width: 240 });
	assert.deepEqual(edgeKey('Enter', false, s), { open: false, width: null });
	assert.deepEqual(edgeKey('End', false, s), { open: true, width: 600 });
	assert.equal(edgeKey('a', false, s), null);
});
