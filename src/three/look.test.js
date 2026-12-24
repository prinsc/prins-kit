import test from 'node:test';
import assert from 'node:assert/strict';
import { createLook, ROOMS } from './look.js';
import { createTours } from './tour.js';
import { OBJECT_DESKTOP, OBJECT_PHONE, OBJECT_MOVES, objectPose, fitObject } from './objectMoves.js';
import { createFilm } from './film.js';

const tours = createTours({ desktop: OBJECT_DESKTOP, phone: OBJECT_PHONE });
const L = createLook({ tours, defaults: { floorMaterial: 'chene', skin: 'auto' }, fields: { skin: (v, d) => (['auto', 'corten'].includes(v) ? v : d) } });

test('look : vide = défauts (de l’outil compris), rien à enregistrer', () => {
	const n = L.normLook(null);
	assert.equal(n.floorMaterial, 'chene');
	assert.equal(n.skin, 'auto');
	assert.deepEqual(n, L.normLook(n));
	assert.equal(L.lookDiff(null), null);
	assert.ok(ROOMS.includes(n.room));
	for (const k of Object.keys(L.LOOK_DEFAULTS)) assert.ok(k in n, k);
});

test('look : un ciel ouvre les rideaux par défaut, sauf s’ils sont demandés ; plus de rotonde', () => {
	assert.deepEqual(ROOMS, ['aucun', 'mur', 'piece']);
	const C = createLook({ tours, defaults: { room: 'aucun', curtains: true, curtainRound: true } });
	assert.equal(C.normLook(null).curtains, true);
	assert.equal(C.normLook({ sky: 'nuageux' }).curtains, false);
	assert.equal(C.normLook({ sky: 'nuageux', curtains: true }).curtains, true);
	assert.equal(C.normLook({ room: 'rotonde' }).room, 'aucun'); // scène gardée d'avant
	// aller-retour par ce qui est enregistré
	for (const o of [{ sky: 'nuageux' }, { sky: 'nuageux', curtains: true }, { curtains: false }]) {
		const n = C.normLook(o);
		assert.deepEqual(C.normLook(C.lookDiff(n)), n);
	}
});

test('look : valeurs abîmées bornées, automatique gardé, champ propre à l’outil', () => {
	const n = L.normLook({ ringDia: 1e9, lampCount: 3.6, lampHeight: null, lampOffset: 'x', wall: 'rouge', room: 'cave', lightAzimuth: -30, ringColor: '', lampColor: '#ABCDEF', skin: 'corten', cameraPath: 'inconnu', fxWarm: -900, tour: [{ id: 'grue', d: 5 }, { id: 'nope' }] });
	assert.equal(n.ringDia, 20000);
	assert.equal(n.lampCount, 4);
	assert.equal(n.lampHeight, null);
	assert.equal(n.lampOffset, null);
	assert.equal(n.wall, L.LOOK_DEFAULTS.wall);
	assert.equal(n.room, L.LOOK_DEFAULTS.room);
	assert.equal(n.lightAzimuth, 330);
	assert.equal(n.lampColor, '#abcdef');
	assert.equal(n.skin, 'corten');
	assert.equal(n.cameraPath, 'orbite');
	assert.equal(n.fxWarm, -100);
	assert.deepEqual(n.tour, [{ id: 'grue', d: 5, on: true }]);
	const d = L.lookDiff(n);
	assert.deepEqual(L.normLook(d), n);
	assert.ok(!('floorMaterial' in d));
});

test('mouvements : jamais sous le sol, continus, l’objet reste visé et devant la caméra', () => {
	const frame = { c: [0.1, 0.6, -0.1], R: 0.9, H: 1.2, floorY: -0.2 };
	for (const aspect of [16 / 9, 9 / 16])
		for (const id of OBJECT_MOVES) {
			let prev = null;
			for (let i = 0; i <= 200; i++) {
				const s = objectPose(id, frame, i / 200, { aspect });
				assert.ok(s.p[1] >= frame.floorY + 0.05, `${id} sous le sol`);
				assert.ok([...s.p, ...s.q, s.f].every(Number.isFinite), id);
				const aim = Math.hypot(...s.q.map((v, k) => v - frame.c[k]));
				assert.ok(aim < frame.R, `${id} vise à côté (${aim})`);
				const dist = Math.hypot(...s.p.map((v, k) => v - frame.c[k]));
				assert.ok(dist > frame.R * 0.9, `${id} entre dans l’objet (${dist.toFixed(2)})`);
				if (prev) assert.ok(Math.hypot(...s.p.map((v, k) => v - prev.p[k])) < 0.35, `${id} saute à ${i}`);
				prev = s;
			}
		}
	assert.equal(objectPose('nope', frame, 0), null);
	assert.ok(fitObject(1, 35, 9 / 16) > fitObject(1, 35, 16 / 9));
});

test('film : enchaîne, fond d’un mouvement à l’autre, dit où il en est, s’arrête', () => {
	const seen = [];
	const got = [];
	let ended = null;
	const f = createFilm({ pose: (id, u) => ({ p: [id === 'a' ? u : 10 + u, 0, 0], q: [0, 0, 0], f: 40 }), current: () => ({ p: [-5, 0, 0], q: [0, 0, 0], f: 40 }), apply: (p, info) => got.push([info.id, p.p[0]]) });
	const now = performance.now();
	assert.equal(f.play({ segs: [] }), false);
	assert.ok(f.play({ segs: [{ id: 'a', d: 4 }, { id: 'b', d: 4 }], onSegment: (id) => seen.push(id), onEnd: (e) => (ended = e) }));
	f.step(now + 0);
	assert.ok(got.at(-1)[1] < -4.5, 'part d’où est la caméra');
	f.step(now + 3990);
	assert.ok(Math.abs(got.at(-1)[1] - 1) < 0.02);
	f.step(now + 4030);
	assert.equal(got.at(-1)[0], 'b');
	assert.ok(got.at(-1)[1] < 1.5, 'fondu : pas de saut');
	f.step(now + 7000);
	assert.ok(got.at(-1)[1] > 10);
	f.step(now + 9000);
	assert.deepEqual(seen, ['a', 'b']);
	assert.equal(ended, true);
	assert.equal(f.active, false);
});

test('finitions : ids uniques, une pastille ou une teinte', async () => {
	const { SKINS, skinOf } = await import('./skins.js');
	assert.equal(new Set(SKINS.map((s) => s.id)).size, SKINS.length);
	for (const s of SKINS) assert.ok(s.tint || s.sw, s.id);
	assert.equal(skinOf('corten').map, 'rust');
	assert.equal(skinOf('nope'), null);
});
