import test from 'node:test';
import assert from 'node:assert/strict';
import { rehearse, compiling, meet } from './rehearse.js';

/** Un faux `renderer` : juste ce que la répétition touche. */
function fake() {
	const log = { drawn: 0, cleared: 0, read: 0 };
	const r = {
		target: { samples: 0, texture: { colorSpace: 'lin', type: 1, format: 1 } },
		info: { programs: [] },
		getRenderTarget: () => r.target,
		renderBufferDirect: () => log.drawn++,
		clear: () => log.cleared++,
		compile: (o) => {
			const id = o.material.id;
			if (!r.info.programs.some((p) => p.id === id)) r.info.programs.push({ id, ready: false, isReady() { return this.ready; }, getUniforms: () => log.read++ });
		}
	};
	const geometry = { id: 1, index: null, attributes: { position: {} } };
	const draw = () => {
		r.clear();
		for (const id of [1, 2, 3, 4, 5]) r.renderBufferDirect({}, { id: 9, isScene: true }, geometry, { id, version: 0, side: 0 }, { id }, null);
	};
	return { r, log, draw };
}

test('répétition : les programmes se demandent par paquets, rien ne se dessine ni ne s’efface', () => {
	const { r, log, draw } = fake();
	const { renderBufferDirect, clear } = r;
	const a = rehearse(r, draw, { max: 2 });
	assert.deepEqual([a.fresh, a.skipped, a.waiting], [2, 3, 2]);
	rehearse(r, draw, { max: 2 });
	const c = rehearse(r, draw, { max: 2 });
	assert.equal(c.skipped, 0);
	assert.equal(compiling(r), 5);
	assert.deepEqual([log.drawn, log.cleared], [0, 0]);
	assert.equal(r.renderBufferDirect, renderBufferDirect); // tout est remis en place
	assert.equal(r.clear, clear);
});

test('répétition : même si l’image échoue, le renderer est rendu intact', () => {
	const { r } = fake();
	const { renderBufferDirect } = r;
	assert.throws(() => rehearse(r, () => { throw new Error('non'); }));
	assert.equal(r.renderBufferDirect, renderBufferDirect);
});

test('premiers dessins : une fois par matière et par tampon, jamais dans la toile', () => {
	const { r, log, draw } = fake();
	const real = new Set();
	r.target = null;
	assert.equal(rehearse(r, draw, { real }).skipped, 0);
	assert.equal(log.drawn, 0);
	r.target = { samples: 0, texture: { type: 1, format: 1 } };
	rehearse(r, draw, { real, ms: 1000 });
	rehearse(r, draw, { real, ms: 1000 });
	assert.equal(log.drawn, 5);
	// le même objet dans un tampon d'un autre genre (l'image après les reflets) : à refaire, sinon il se paie au premier dessin
	r.target = { samples: 4, texture: { type: 1, format: 1 } };
	rehearse(r, draw, { real, ms: 1000 });
	assert.equal(log.drawn, 10);
});

test('fiches des programmes : seulement les prêts, une seule fois', () => {
	const { r, log, draw } = fake();
	rehearse(r, draw);
	assert.equal(meet(r), 0);
	assert.equal(log.read, 0);
	for (const p of r.info.programs) p.ready = true;
	meet(r, 1000);
	meet(r, 1000);
	assert.equal(log.read, 5);
});

test('premiers dessins : une seule matière éclairée par tranche (la carte y passe un quart de seconde)', () => {
	const { r, log } = fake();
	const geometry = { id: 1, index: null, attributes: { position: {} } };
	const draw = () => { for (const id of [1, 2, 3]) r.renderBufferDirect({}, null, geometry, { id, version: 0, side: 0, isMeshStandardMaterial: true }, { id }, null); };
	const real = new Set();
	const left = [1, 2, 3, 4].map(() => rehearse(r, draw, { real, ms: 1000 }).skipped);
	assert.deepEqual(left, [2, 1, 0, 0]);
	assert.equal(log.drawn, 3);
});
