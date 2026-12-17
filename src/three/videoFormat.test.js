import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIDEO_FORMATS, videoFormat, videoAspect, frameFit } from './videoFormat.js';

test('formats : 16:9 par défaut (anciens projets), 9:16 vertical en 1080 × 1920', () => {
	assert.equal(videoFormat(undefined).id, '16:9');
	assert.equal(videoFormat('n’importe quoi').id, '16:9');
	assert.deepEqual(videoFormat('9:16'), { id: '9:16', width: 1080, height: 1920 });
	assert.ok(Math.abs(videoAspect('16:9') - 16 / 9) < 1e-9);
	assert.ok(Math.abs(videoAspect('9:16') - 9 / 16) < 1e-9);
	// H.264 : dimensions paires, une image ≤ 1920 × 1088 en macroblocs (niveau 4.0)
	for (const f of VIDEO_FORMATS) {
		assert.equal(f.width % 2, 0);
		assert.equal(f.height % 2, 0);
		assert.ok(Math.ceil(f.width / 16) * Math.ceil(f.height / 16) <= 8192);
	}
});

test('cadrage paysage inchangé : le mur entier', () => {
	const a = 16 / 9;
	assert.equal(frameFit(4.8, 2.5, a), Math.max(2.5, 4.8 / a) / 2);
	assert.equal(frameFit(9, 3, a), Math.max(3, 9 / a) / 2);
	assert.equal(frameFit(1, 3, a), 1.5); // mur haut : toute la hauteur
});

test('cadrage vertical : entre « toute la hauteur » et « toute la largeur »', () => {
	const a = 9 / 16;
	for (const [W, H] of [
		[4.8, 2.5],
		[9, 3],
		[2, 2]
	]) {
		const f = frameFit(W, H, a);
		assert.ok(f >= H / 2 - 1e-9, `trop serré pour ${W} × ${H}`);
		assert.ok(f <= W / a / 2 + 1e-9, `plus loin que le mur entier pour ${W} × ${H}`);
		// le mur garde une vraie place dans l'image : au moins 40 % de la hauteur
		assert.ok(H / (2 * f) >= 0.4, `mur trop petit pour ${W} × ${H} : ${H / (2 * f)}`);
	}
	// mur étroit et haut : tout le mur, comme en paysage
	assert.equal(frameFit(0.8, 3, a), 1.5);
	// toujours fini, même pour un aspect absurde
	assert.ok(Number.isFinite(frameFit(4, 2, 0)));
});
