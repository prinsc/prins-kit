import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layer, escapes } from './layers.js';

const esc = () => ({ key: 'Escape', defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } });

test('calques : seul celui du dessus est « top », et il redescend à sa fermeture', () => {
	const below = layer();
	const above = layer();
	below.raise();
	assert.equal(below.top, true);
	above.raise();
	assert.equal(above.top, true);
	assert.equal(below.top, false);
	above.drop();
	assert.equal(below.top, true);
	below.drop();
	assert.equal(below.top, false);
});

test('calques : rouvrir un calque le remet au-dessus', () => {
	const a = layer();
	const b = layer();
	a.raise();
	b.raise();
	a.raise();
	assert.equal(a.top, true);
	assert.equal(b.top, false);
	a.drop();
	b.drop();
});

test('Échap : la fenêtre du dessus ferme, celle du dessous non, quel que soit l’ordre des écouteurs', () => {
	for (const aboveFirst of [true, false]) {
		const below = layer();
		const above = layer();
		below.raise();
		above.raise();
		const closed = [];
		const handlers = {
			above: (e) => escapes(e, above) && (e.preventDefault(), closed.push('above'), above.drop()),
			below: (e) => escapes(e, below) && (e.preventDefault(), closed.push('below'), below.drop())
		};
		const e = esc();
		// `drop()` tout de suite = le pire cas (Svelte a déjà retiré la fenêtre fermée de la pile avant l'écouteur suivant)
		for (const k of aboveFirst ? ['above', 'below'] : ['below', 'above']) handlers[k](e);
		assert.deepEqual(closed, ['above'], `ordre ${aboveFirst ? 'dessus puis dessous' : 'dessous puis dessus'}`);
		assert.equal(below.top, true);
		below.drop();
	}
});

test('Échap : une autre touche, ou un Échap déjà pris, ne ferme rien', () => {
	const l = layer();
	l.raise();
	assert.equal(escapes({ key: 'Enter', defaultPrevented: false }, l), false);
	assert.equal(escapes({ key: 'Escape', defaultPrevented: true }, l), false);
	assert.equal(escapes({ key: 'Escape', defaultPrevented: false }, l), true);
	l.drop();
});
