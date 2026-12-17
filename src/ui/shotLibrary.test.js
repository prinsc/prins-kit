import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShotLibrary } from './shotLibrary.js';

const store = () => {
	const s = {};
	globalThis.localStorage = { getItem: (k) => s[k] ?? null, setItem: (k, v) => (s[k] = String(v)) };
	return s;
};
const shot = { keys: [{ u: 0, p: [0, 1, 3], q: [0, 1, 0], f: 30 }, { u: 1, p: [2, 1, 3], q: [0, 1, 0], f: 30 }] };

test('Mes mouvements : par outil, le même nom remplace, retirer', () => {
	const s = store();
	const A = createShotLibrary('outil-a');
	const B = createShotLibrary('outil-b');
	assert.equal(A.saveMove({ name: 'Glisse', shot, wall: { W: 2, H: 1 }, duration: 8, format: '9:16' }).length, 1);
	assert.equal(A.saveMove({ name: 'glisse ', shot, wall: { W: 2, H: 1 }, duration: 9 }).length, 1, 'même nom : remplacé');
	assert.equal(A.findMove('GLISSE').duration, 9);
	assert.equal(B.listMoves().length, 0, 'chaque outil sa liste');
	assert.ok(s['outil-a'] && !s['outil-b']);
	assert.equal(A.saveMove({ name: '', shot }), null);
	assert.equal(A.removeMove(A.findMove('glisse').id).length, 0);
});
