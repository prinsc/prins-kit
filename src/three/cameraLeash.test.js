import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leashFar, leashPose, leashControls } from './cameraLeash.js';

const box = { min: [-1, 0, -1], max: [1, 2, 1] };
const R = Math.sqrt(3);
const vec = (x, y, z) => ({ x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; } });
const rig = (p, q, fov = 35, aspect = 1.6) => ({ object: { position: vec(...p), fov, aspect }, target: vec(...q), minDistance: 0.1, maxDistance: 1e9 });
const gap = (c) => Math.hypot(c.object.position.x - c.target.x, c.object.position.y - c.target.y, c.object.position.z - c.target.z);

test('dans les bornes : rien ne bouge', () => {
	const c = rig([0, 1, 6], [0, 1, 0]);
	assert.equal(leashControls(c, box), false);
	assert.deepEqual([c.object.position.x, c.object.position.y, c.object.position.z], [0, 1, 6]);
	assert.ok(c.maxDistance > 6 && c.maxDistance < 40, String(c.maxDistance));
});

test('la borne suit l’objectif : l’objet garde la même taille à l’image', () => {
	for (const fov of [12, 35, 75]) {
		const d = leashFar(R, fov, 1.6, 0.25);
		assert.ok(Math.abs(R / d / Math.tan((fov * Math.PI) / 360) - 0.25) < 1e-9);
	}
	assert.ok(leashFar(R, 35, 0.5) > leashFar(R, 35, 1.6), 'vue étroite : plus de recul');
});

test('parti à l’infini : la vue revient, sans tourner, et l’objet est à l’image', () => {
	const c = rig([900, 400, 800], [500, 300, 400]);
	const dir = (o) => [o.object.position.x - o.target.x, o.object.position.y - o.target.y, o.object.position.z - o.target.z].map((v) => v / gap(o));
	const before = dir(c);
	leashControls(c, box, { hold: true }); // une pose de film : reprise à la main, elle revient petit à petit
	const g0 = Math.hypot(c.target.x, c.target.z);
	leashControls(c, box);
	assert.ok(Math.hypot(c.target.x, c.target.z) > 0.6 * g0, 'pas de saut');
	let n = 0;
	while (leashControls(c, box) && ++n < 200);
	assert.ok(n < 100, `${n} images`);
	dir(c).forEach((v, i) => assert.ok(Math.abs(v - before[i]) < 1e-6));
	const far = leashFar(R, 35, 1.6);
	assert.ok(Math.hypot(c.object.position.x, c.object.position.y - 1, c.object.position.z) <= far * 1.001);
	assert.ok(Math.abs(c.target.x) <= 1 + 0.36 * R && c.target.y <= 2 + 0.36 * R);
});

test('à la borne, reculer ne fait plus rien ; approcher et tourner restent libres', () => {
	const far = leashFar(R, 35, 1.6);
	const c = rig([0, 1, far], [0, 1, 0]);
	leashControls(c, box);
	assert.ok(Math.abs(c.maxDistance - far) < 1e-6);
	const near = leashPose({ p: [0.5, 1, 1.5], q: [0.5, 1, 1] }, box, { far });
	assert.deepEqual(near.p.map((v) => +v.toFixed(6)), [0.5, 1, 1.5]);
});

test('une pose de film hors des bornes n’est pas touchée (`hold`)', () => {
	const c = rig([0, 1, 90], [0, 1, 0]);
	assert.equal(leashControls(c, box, { hold: true }), false);
	assert.equal(c.object.position.z, 90);
	assert.ok(c.maxDistance >= 90, 'OrbitControls ne la coupe pas non plus');
});

test('un geste lancé fort ne passe pas la borne', () => {
	const c = rig([0, 1, 10], [0, 1, 0]);
	leashControls(c, box);
	for (let i = 0; i < 20; i++) {
		c.target.x += 50;
		c.object.position.x += 50;
		leashControls(c, box);
		assert.ok(c.target.x <= 1 + (0.35 + 0.12) * R + 1e-9, String(c.target.x));
	}
	for (let i = 0; i < 40; i++) leashControls(c, box);
	assert.ok(c.target.x <= 1 + 0.36 * R);
});
