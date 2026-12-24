import test from 'node:test';
import assert from 'node:assert/strict';
import { PHOTO_FORMATS, formatOf, formatKey, frameIn, boxOf, viewOffset, photoFile, sortPhotos, moved, DEFAULT_FORMAT } from './photoFormats.js';

test('studio photo : formats, tailles et libellés', () => {
	assert.equal(new Set(PHOTO_FORMATS.map((f) => f.id)).size, PHOTO_FORMATS.length);
	for (const f of PHOTO_FORMATS) {
		const [a, b] = f.id.split(':').map(Number);
		assert.ok(Math.abs(f.w / f.h - a / b) < 1e-3, f.id);
		assert.ok(Math.max(f.w, f.h) <= 1920 && Math.min(f.w, f.h) >= 1080, f.id);
	}
	assert.equal(formatOf('inconnu').id, DEFAULT_FORMAT);
	assert.equal(formatKey('16:10'), 'ph.f.16x10');
});

test('studio photo : le cadre tient dans la vue, au bon rapport, centré dans la place libre', () => {
	const m = { t: 52, r: 16, b: 150, l: 16 };
	for (const [W, H] of [[1400, 800], [900, 1000], [600, 420]])
		for (const f of PHOTO_FORMATS) {
			const a = f.w / f.h;
			const fr = frameIn(W, H, a, m);
			assert.ok(fr.left >= m.l && fr.top >= m.t && fr.left + fr.w <= W - m.r && fr.top + fr.h <= H - m.b, `${W}×${H} ${f.id}`);
			assert.ok(Math.abs(fr.w / fr.h - a) < 0.02, `${W}×${H} ${f.id} : ${fr.w}×${fr.h}`);
			// il touche la place libre d'un côté au moins (le plus grand possible)
			assert.ok(fr.w >= W - m.l - m.r - 2 || fr.h >= H - m.t - m.b - 2, `${W}×${H} ${f.id}`);
			const cx = fr.left + fr.w / 2;
			assert.ok(Math.abs(cx - (m.l + (W - m.l - m.r) / 2)) <= 1);
		}
	// une vue minuscule donne quand même un cadre
	assert.ok(frameIn(10, 10, 1, { t: 40, b: 40 }).w >= 1);
});

test('studio photo : le sous-rectangle de la caméra fait exactement la taille de l’image', () => {
	const W = 1400;
	const H = 800;
	const fr = frameIn(W, H, 4 / 5, { t: 52, b: 150 });
	const box = boxOf(fr, W, H);
	const o = viewOffset(box, 1536, 1920);
	assert.ok(Math.abs(o.w - 1536) < 1e-9 && Math.abs(o.h - 1920) < 1e-9);
	// même rapport que la vue : l'image n'est ni étirée ni écrasée
	assert.ok(Math.abs(o.fullW / o.fullH - W / H) < 0.02, `${o.fullW / o.fullH} vs ${W / H}`);
	// le sous-rectangle est à la même place que le cadre
	assert.ok(Math.abs(o.x / o.fullW - fr.left / W) < 1e-9 && Math.abs(o.y / o.fullH - fr.top / H) < 1e-9);
	assert.ok(o.x + o.w <= o.fullW + 1e-6 && o.y + o.h <= o.fullH + 1e-6);
});

test('studio photo : noms de fichiers, ordre de la galerie', () => {
	assert.equal(photoFile('buste', 2, { format: '4:5' }), 'buste-03-4x5.jpg');
	assert.equal(photoFile('', 0, {}), 'photo-01-16x10.jpg');
	const list = [
		{ id: 'c', order: 2, at: '2026-12-21T10:00:00Z' },
		{ id: 'a', order: 0, at: '2026-12-21T10:02:00Z' },
		{ id: 'b', order: 0, at: '2026-12-21T10:03:00Z' }
	];
	assert.deepEqual(sortPhotos(list).map((p) => p.id), ['a', 'b', 'c']);
	assert.deepEqual(moved(list, 'c', -1), ['a', 'c', 'b']);
	assert.deepEqual(moved(list, 'a', -1), ['a', 'b', 'c']);
	assert.deepEqual(moved(list, 'x', 1), ['a', 'b', 'c']);
});
