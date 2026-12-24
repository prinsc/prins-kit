import test from 'node:test';
import assert from 'node:assert/strict';
import { ISO_DIR, ISO_FOV, isIso, isoClip, isoSwitch } from './isoView.js';

const cam = () => ({ position: { x: 3, y: 2, z: 5 }, fov: 35, near: 0.1, far: 100, updates: 0, updateProjectionMatrix() { this.updates++; } });
const T = { x: 0.5, y: 1, z: 0 };
const dist = (c) => Math.hypot(c.position.x - T.x, c.position.y - T.y, c.position.z - T.z);
const shown = (c) => 1 / (dist(c) * Math.tan((c.fov * Math.PI) / 360)); // taille à l'écran d'un objet posé au point visé

test('isométrique : l’objet garde sa taille à l’écran, et on revient exactement', () => {
	const c = cam();
	const was = { ...c.position };
	const s = shown(c);
	isoSwitch(c, T, true, { fov: 35 });
	assert.equal(c.fov, ISO_FOV);
	assert.ok(isIso(c));
	assert.ok(Math.abs(shown(c) / s - 1) < 1e-9);
	assert.ok(dist(c) > 90, 'elle recule vraiment');
	isoSwitch(c, T, false, { fov: 35 });
	assert.ok(!isIso(c));
	for (const a of ['x', 'y', 'z']) assert.ok(Math.abs(c.position[a] - was[a]) < 1e-9);
	assert.equal(c.updates, 2);
	assert.deepEqual(ISO_DIR, [1, 1, 1]);
});

test('isométrique : fuyantes presque parallèles, plans de coupe serrés autour de l’objet', () => {
	const c = cam();
	isoSwitch(c, T, true, { fov: 35 });
	// un même objet, un mètre plus loin : à peine plus petit
	assert.ok(1 / (dist(c) + 1) / (1 / dist(c)) > 0.98);
	assert.ok(isoClip(c, T, 4, 20));
	assert.ok(Math.abs(c.near - (dist(c) - 4)) < 1e-9 && Math.abs(c.far - (dist(c) + 20)) < 1e-9);
	assert.ok(!isoClip(c, T, 4, 20), 'rien ne bouge : rien à refaire');
	c.position = { x: 0.6, y: 1, z: 0 };
	isoClip(c, T, 4, 20);
	assert.ok(c.near > 0, 'jamais derrière elle');
});
