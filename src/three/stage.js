/**
 * PLATEAU de mise en scène d'un objet (kit 0.17.0 : « tout ce qui est décor, photo, vidéo, rendu et papier, on peut le
 * mettre dans le kit ») : une sculpture, un meuble, un luminaire posé dans un décor réaliste. Sol, mur, socle,
 * rideaux de velours, spots sur rail, anneau lumineux, contre-jour de couleur, soleil, ciels, effets, rendu Papier.
 *
 * Sa PROPRE scène, en MÈTRES (y vers le haut, l'objet posé sur y = 0, sa face vers +z) : l'outil garde la sienne pour
 * travailler, et ne partage que le `renderer`. Il pose l'objet dans `stage.subject`, donne sa boîte (`setSubject`), ses
 * réglages (`setLook`, cf. `look.js`), recopie sa caméra (`sync`) et appelle `render()`.
 *
 *   const stage = createStage({ renderer, base: '/assets/scene', onChange: () => (dirty = true) });
 *   stage.subject.add(mesh);  stage.setSubject(box);  stage.setLook(look);  stage.resize(w, h);
 *   stage.sync(camera, 0.001, target);  stage.render();
 *
 * Reflets : le métal vit de ce qu'il reflète. L'environnement de l'objet est donc une photo du décor lui-même (rideaux,
 * anneau, sol, ambiance derrière), prise du centre de l'objet et refaite quand le décor change (`capture`) ; le reste de
 * la scène est éclairé par l'ambiance.
 *
 * Taille : tout se règle sur l'objet (30 cm ou 6 m) : distances d'après son rayon, puissances d'après le carré des
 * distances. Un réglage « automatique » (0 ou null) suit l'objet ; `auto()` dit ce qu'il vaut.
 *
 * Autour de l'objet : rien, un mur derrière lui, ou une PIÈCE (`room.js` : de carrée à ronde, l'objet au milieu, contre un
 * mur, dans un angle…). L'objet ne bouge jamais, c'est la pièce qui se décale. Rideaux tout autour : ils ferment la scène, la
 * pièce ne se voit plus.
 *
 * Mur et rideaux ne se voient que de l'intérieur : la caméra passe derrière sans que rien ne la gêne.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WALL_MATERIALS, FLOORS, AMBIANCES, skyOf, kelvinColor, hexify } from './scene.js';
import { STAND_MATERIALS } from './look.js';
import { createSceneAssets } from './surfaces.js';
import { createPost, applyPost, disposePost, restPost, stepGrain } from './post.js';
import { rehearse, compiling, meet, breathe, drained, texturesOf } from './rehearse.js';
import { createPace, createClock, QUEUE, REST } from './pace.js';
import { roomAuto, roomBox, roomOutline, placeInRoom, wallDistance, insideRoom, plinthProfile } from './room.js';
import { sweep, wallGeometry, floorGeometry } from './roomMesh.js';
import { edgeSize, standGeometry } from './stand.js';
import { upPlaces } from './upLights.js';
import { calmHighlights } from './metal.js';
import { isIso } from './isoView.js';
import { buildHuman, humanSpot, HUMAN_REF } from './human.js';
import { curtainGeometry, velvetMaterial, tintVelvet } from './curtain.js';
import { PaperRenderer, PAPER } from './paper.js';

/** Seuil du halo (valeur linéaire) : au-dessus d'un mur blanc au soleil, sous les lampes. */
const BLOOM_AT = 1.8;
/** Points lumineux répartis sur l'anneau (chacun se paie à chaque pixel ; ses reflets, eux, viennent de la photo du décor). */
const RING_LIGHTS = 3;
const RING_POWER = 11.4; // puissance de tout l'anneau, partagée entre ses points
/** Un mur, un sol, une plinthe ne brillent jamais : leur lumière reste sous le seuil du halo, même contre une lampe. */
const MATT_MAX = (BLOOM_AT * 0.85).toFixed(3);
/** Rideaux tout autour, taille automatique : du centre au rideau (m), au moins. */
const ROUND_MIN = 5.5;
/** Part de l'ambiance que gardent les rideaux fermés et leur sol. */
const WASH = { drapes: 0.46, floor: 0.4 };
/** Spots qui portent une ombre (au-delà, trop de cartes d'ombre pour une matière). */
const SPOT_SHADOWS = 3;
const UP_SHADOWS = 2;
/** Mouvement de caméra qui ne se voit pas (écart sur la vue projetée). */
const STILL = 3e-4;
/** L'ampoule de la barre 3D : la même scène, plus claire. */
const BRIGHT = 1.8;
/** Teinte du lointain des murs qu'on ne peint pas. */
const FAR = { beton: '#a6a39e', brique: '#8d6d5b', terre: '#b0967a' };
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Matière qui se fond dans la couleur du fond loin de l'objet (opaque : une transparence noircirait l'occlusion). */
function fadeSurface(mat, U, key) {
	hexify(mat);
	mat.userData.hex = false;
	const hex = mat.onBeforeCompile;
	mat.onBeforeCompile = (sh, r) => {
		hex(sh, r);
		Object.assign(sh.uniforms, U);
		sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStage;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStage = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
		sh.fragmentShader = sh.fragmentShader
			.replace('#include <common>', '#include <common>\nuniform vec2 uFade;\nuniform vec2 uFadeY;\nuniform vec3 uBg;\nvarying vec3 vStage;')
			.replace('#include <opaque_fragment>', `outgoingLight *= ${MATT_MAX} / max( ${MATT_MAX}, max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ) );\noutgoingLight = mix( outgoingLight, uBg, max( smoothstep( uFade.x, uFade.y, length( vStage.xz ) ), smoothstep( uFadeY.x, uFadeY.y, vStage.y ) ) );\n#include <opaque_fragment>`);
	};
	mat.customProgramCacheKey = () => `stage-${key}-${mat.userData.hex ? 'hex' : 'plain'}`;
	return mat;
}

/** UV en mètres d'une géométrie quelconque, par face (sa plus grande direction). */
function meterUV(g) {
	const p = g.attributes.position;
	const n = g.attributes.normal;
	const uv = g.attributes.uv ?? g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)).attributes.uv;
	for (let i = 0; i < p.count; i++) {
		const ax = Math.abs(n.getX(i));
		const ay = Math.abs(n.getY(i));
		const az = Math.abs(n.getZ(i));
		if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i), p.getZ(i));
		else if (ax >= az) uv.setXY(i, p.getZ(i), p.getY(i));
		else uv.setXY(i, p.getX(i), p.getY(i));
	}
	uv.needsUpdate = true;
	return g;
}

/** Socle (`stand.js`) en géométrie three. */
function standMesh(o) {
	const d = standGeometry(o);
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(d.position, 3));
	g.setAttribute('normal', new THREE.BufferAttribute(d.normal, 3));
	g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
	g.setIndex(new THREE.BufferAttribute(d.index, 1));
	return g;
}

/**
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {string} [o.base]      dossier des images (`tex/`, `hdri/`, `sky/`)
 * @param {() => void} [o.onChange]  quelque chose est arrivé (texture, reflets) : redessiner
 * @param {(label: { key: string, n: string }, p: Promise<any>, src: string) => Promise<any>} [o.track]
 * @param {(pct: number | null) => void} [o.onLearn] un réglage demande du neuf à la carte (une lampe de plus) : où elle en est
 */
export function createStage({ renderer, base = '/assets/scene', onChange = () => {}, track = (_l, p) => p, onLearn = () => {} }) {
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 500);
	scene.add(camera);
	const aim = new THREE.Vector3(0, 0.5, 0);
	const subject = new THREE.Group();
	subject.name = 'stage-subject';
	scene.add(subject);
	const pmrem = new THREE.PMREMGenerator(renderer);
	const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

	// ce qui charge encore (photo et vidéo attendent la fin : `settle`)
	const pending = new Set();
	const watch = (p) => {
		pending.add(p);
		const done = () => pending.delete(p);
		p.then(done, done);
		return p;
	};
	const assets = createSceneAssets({ renderer, pmrem, base, track: (l, p, src) => watch(track(l, p, src)) });
	const post = {};
	let paper = null;

	let look = null;
	let on = false;
	let w = 1;
	let h = 1;
	let bright = false;
	let expo = 1;
	let ratio = null; // finesse de la chaîne d'effets (null : celle du `renderer`)
	let shadowsDirty = true;
	const pace = createPace();
	const clock = createClock(renderer.getContext(), (ms, at) => pace.took(ms, at));
	const eye = new THREE.Matrix4(); // la caméra de la dernière image (vue et projection)
	const eyeNow = new THREE.Matrix4();
	let nudged = false; // l'objet ou un réglage a changé depuis la dernière image
	let shown = false; // une image a déjà été montrée depuis l'entrée
	let calm = 0; // minuterie de l'image finale
	let fine = ''; // finesse posée sur la chaîne
	const box = new THREE.Box3(new THREE.Vector3(-0.4, 0, -0.4), new THREE.Vector3(0.4, 1.2, 0.4));
	/** L'objet : centre, rayon, hauteur, demi-emprise au sol, dessus. */
	const S = { c: new THREE.Vector3(0, 0.6, 0), R: 0.8, H: 1.2, foot: 0.4, top: 1.2 };

	/* ---------------------------------------------------------- tailles automatiques */
	function auto() {
		const { R, foot } = S;
		const L = look ?? {};
		const lampH = 0.55 * R + 0.25;
		const lampO = Math.min(1.25 * R + 0.25, lampReach());
		const [fx, fz] = footprint();
		const upO = Math.max(Math.hypot(fx, fz) * 0.9, fx, fz) + 0.3 * R + 0.12;
		return {
			standSize: Math.round(standAuto() * 100) * 10,
			standDepth: Math.round((look?.standSize || standAuto() * 1000) / 10) * 10,
			// au plus près de l'objet (un cheval est bien plus long que large)
			standFitW: standFit(0),
			standFitD: standFit(1),
			standEdgeSize: look && look.stand !== 'aucun' ? Math.round(standEdge({ size: null }) * 1000) : 30,
			upOffset: Math.round(upO * 100) * 10,
			upAngle: clamp(Math.round((2 * Math.atan((1.2 * R) / Math.hypot((L.upOffset ?? upO * 1000) / 1000, S.H / 2 + standH()))) / DEG), 20, 120),
			ringDia: Math.round(clamp(2 * foot * 1.05, 0.3, 12) * 100) * 10,
			ringHeight: Math.round((0.32 * R + 0.12) * 100) * 10,
			lampHeight: Math.round(lampH * 100) * 10,
			lampOffset: Math.round(lampO * 100) * 10,
			lampAngle: clamp(Math.round((2 * Math.atan((1.15 * R) / Math.hypot((L.lampHeight ?? lampH * 1000) / 1000 + S.H / 2, (L.lampOffset ?? lampO * 1000) / 1000))) / DEG), 12, 110),
			// tout autour, c'est une pièce : au moins `ROUND_MIN` de chaque côté, plus pour un grand objet
			curtainWidth: Math.round(Math.max(L.curtainRound ? ROUND_MIN : 0, 2.1 * R + 0.9) * 100) * 10,
			curtainDepth: Math.round(Math.max(L.curtainRound ? ROUND_MIN : 0, (L.curtainRound ? 2.1 : 1.5) * R + 0.7) * 100) * 10,
			roomWidth: roomAuto(R) * 1000,
			roomDepth: roomAuto(R) * 1000,
			wallGap: Math.round(Math.max(0.45, 0.75 * R) * 100) * 10,
			// son emprise au sol (demi-largeur, demi-profondeur) : le petit plan de la pièce la dessine
			footX: Math.round(footprint()[0] * 1000),
			footZ: Math.round(footprint()[1] * 1000),
			hang: Math.round(hang() * 1000) // ce qu'il garde libre autour de lui, dans une pièce
		};
	}
	const standH = () => (!look || look.stand === 'aucun' ? 0 : look.standHeight / 1000);
	/** Largeur automatique du socle (m) : l'objet tient sur le dessus, à l'intérieur de son bord. */
	const standAuto = (foot = S.foot) => {
		const top = 2 * foot * 1.18 + 0.06;
		if (!look || look.stand === 'aucun' || look.standEdge === 'droit') return top;
		const h = standH();
		return top + 2 * edgeSize({ edge: look.standEdge, size: look.standEdgeSize == null ? null : look.standEdgeSize / 1000, both: look.standEdgeBoth, hw: top, hd: top, h });
	};
	/** Largeur (0) ou profondeur (1) d'un socle au plus près de l'objet (mm) ; un ovale est plus grand, ses angles manquent. */
	const standFit = (k) => {
		const f = k ? Math.max(-box.min.z, box.max.z) : Math.max(-box.min.x, box.max.x);
		return Math.round(standAuto(Math.max(0.02, f) * (look?.stand === 'rond' ? 1.25 : 1)) * 100) * 10;
	};
	/** Demi-largeur et demi-profondeur du socle (m). */
	const standHalf = () => {
		const w = (look.standSize || standAuto() * 1000) / 2000;
		return [w, look.standDepth ? look.standDepth / 2000 : w];
	};
	/** Taille du bord du socle (m), bornée par ce qu'il peut porter. */
	const standEdge = (o = {}) => {
		const [hw, hd] = standHalf();
		return edgeSize({ edge: look.standEdge, size: look.standEdgeSize == null ? null : look.standEdgeSize / 1000, both: look.standEdgeBoth, hw, hd, h: standH(), ...o });
	};
	const floorY = () => (look ? -standH() : 0);
	/** Demi-largeur et demi-profondeur au sol de l'objet, socle compris (m). */
	function footprint() {
		const [sx, sz] = look && look.stand !== 'aucun' ? standHalf() : [0, 0];
		return [Math.max(sx, -box.min.x, box.max.x, 0.03), Math.max(sz, -box.min.z, box.max.z, 0.03)];
	}
	/** Des rideaux tout autour ferment la scène : eux seuls se voient. */
	const closed = () => !!look && look.curtains && look.curtainRound;
	/** Une tenture derrière l'objet : il lui laisse la place de pendre entre le mur et lui (m). */
	const hang = () => (look?.curtains && !look.curtainRound ? 0.35 : 0);
	/** La pièce où l'objet se trouve : son plan et la place de l'objet (depuis son centre), ou null. */
	let inside = null;
	function planRoom() {
		inside = null;
		if (look.room !== 'piece' || closed()) return;
		const a = auto();
		const [fx, fz] = footprint();
		const b = roomBox({ width: (look.roomWidth ?? a.roomWidth) / 1000, depth: (look.roomDepth ?? a.roomDepth) / 1000, round: look.roomRound }, Math.max(fx, fz) + hang());
		const at = placeInRoom(b, look.roomX, look.roomZ, [fx + hang(), fz + hang()]);
		inside = { ...b, at };
	}
	/** Rayon que le rail des spots ne dépasse pas : près d'un mur il se resserre, sinon il passerait devant l'objet (m). */
	const lampReach = () => {
		const near = inside ? wallDistance(inside, ...inside.at) : look?.room === 'mur' && !closed() ? wallBack() : Infinity;
		return Math.max(0.35 * S.R + 0.1, near - 0.1);
	};
	/** Où pend un rond de rayon `r` au-dessus de l'objet : décalé vers l'intérieur s'il touchait un mur (m, depuis l'objet). */
	function clearOf(r) {
		if (inside) {
			const [x, z] = insideRoom(inside, ...inside.at, r + 0.08);
			return [x - inside.at[0], z - inside.at[1]];
		}
		return [0, look.room === 'mur' && !closed() ? Math.max(0, r + 0.08 - wallBack()) : 0];
	}
	/** Du centre de l'objet au mur derrière lui (`room: 'mur'`), sans rideaux (m). */
	const wallBack = () => (look.wallGap == null ? Math.max(0, -box.min.z) + Math.max(0.45, 0.75 * S.R) : footprint()[1] + look.wallGap / 1000);

	/* ---------------------------------------------------------- sol, fond */
	const U = { uFade: { value: new THREE.Vector2(3, 5) }, uFadeY: { value: new THREE.Vector2(1e5, 1e6) }, uBg: { value: new THREE.Color('#d9d6d0') } };
	const W = { uFade: { value: new THREE.Vector2(3, 5) }, uFadeY: { value: new THREE.Vector2(3, 6) }, uBg: U.uBg };
	const floorMat = fadeSurface(new THREE.MeshStandardMaterial({ color: '#8d8a85', roughness: 0.9 }), U, 'floor');
	const wallMat = fadeSurface(new THREE.MeshStandardMaterial({ color: '#d9d6d0', roughness: 0.95 }), W, 'wall');
	const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), floorMat);
	floor.name = 'stage-floor';
	floor.receiveShadow = true;
	const room = new THREE.Mesh(new THREE.BufferGeometry(), wallMat);
	room.name = 'stage-room';
	room.receiveShadow = true;
	const plinthMat = fadeSurface(new THREE.MeshStandardMaterial({ color: '#f2f0ec', roughness: 0.55 }), { uFade: W.uFade, uFadeY: { value: new THREE.Vector2(1e5, 1e6) }, uBg: U.uBg }, 'plinth');
	const plinth = new THREE.Mesh(new THREE.BufferGeometry(), plinthMat);
	plinth.name = 'stage-plinth';
	plinth.receiveShadow = true;
	const human = new THREE.Group();
	human.name = 'stage-human';
	const standMat = calmHighlights(new THREE.MeshPhysicalMaterial({ color: '#f2f0ec', roughness: 0.6 }));
	const stand = new THREE.Mesh(new THREE.BufferGeometry(), standMat);
	stand.name = 'stage-stand';
	stand.castShadow = stand.receiveShadow = true;
	const drapes = new THREE.Group();
	drapes.name = 'stage-curtains';
	const lights = new THREE.Group();
	lights.name = 'stage-lights';
	const beams = new THREE.Group();
	beams.name = 'stage-beams';
	scene.add(floor, room, plinth, human, stand, drapes, lights, beams);

	const flat = floor.geometry; // un carré ; dans une pièce, le sol a sa forme
	const keys = { floor: '', wall: '', room: '', plinth: '', human: '', stand: '', standMat: '', drapes: '' };
	const surface = (mat, def, sx, sy, color) => watch(assets.applySurface(mat, def, sx, sy, color, { onChange: changed }));
	const changed = () => {
		stale();
		onChange();
	};

	function clearGroup(g) {
		for (const o of [...g.children]) {
			g.remove(o);
			o.traverse((x) => {
				x.geometry?.dispose?.();
				if (x.isLight) x.dispose?.();
				if (x.userData.own) x.material.dispose();
			});
		}
	}

	const curtainSize = () => {
		const a = auto();
		const c = { rx: (look.curtainWidth ?? a.curtainWidth) / 1000, rz: (look.curtainDepth ?? a.curtainDepth) / 1000 };
		// derrière l'objet, dans une pièce : la tenture tient entre les murs (elle est plus petite s'il le faut)
		const holds = ({ rx, rz }) => {
			for (let t = 0; t <= 1; t += 0.05) if (wallDistance(inside, inside.at[0] + Math.cos(t * Math.PI) * rx, inside.at[1] + 0.35 * rz - Math.sin(t * Math.PI) * rz) < 0.06) return false;
			return true;
		};
		if (inside) for (let i = 0; i < 60 && !holds(c); i++) (c.rx *= 0.95), (c.rz *= 0.95);
		return c;
	};

	function buildRoom() {
		const { R, H } = S;
		const sky = skyOf(look.sky);
		const y0 = floorY();
		planRoom();
		const cur = look.curtains ? curtainSize() : null;
		// le sol va jusqu'à l'horizon d'un ciel ; sinon il s'arrête avec le fond de la vue ; dans une pièce, à ses murs
		const FR = sky ? Math.max(45, 18 * R) : Math.max(5, 5.5 * R, cur ? 1.6 * Math.max(cur.rx, cur.rz) + 1 : 0);
		if (inside) U.uFade.value.set(1e5, 1e6);
		else U.uFade.value.set(FR * (sky ? 0.2 : 0.5), FR * 0.98);
		W.uFade.value.copy(U.uFade.value);
		const shift = inside ? [-inside.at[0], -inside.at[1]] : [0, 0]; // le centre de la pièce, vu de l'objet
		const plan = inside ? [inside.hw, inside.hd, inside.r].map((v) => v.toFixed(3)).join() : '';
		floor.visible = look.floor;
		floor.position.set(shift[0], y0, shift[1]);
		const fd = FLOORS.find((f) => f.id === look.floorMaterial) ?? FLOORS[0];
		const fk = `${fd.id}|${look.floorColor}|${inside ? 'plan' : FR.toFixed(2)}`;
		if (fk !== keys.floor) {
			keys.floor = fk;
			surface(floorMat, fd, inside ? 1 : 2 * FR, inside ? 1 : 2 * FR, fd.tint ? look.floorColor : '#ffffff');
		}
		// mur
		const wd = WALL_MATERIALS.find((x) => x.id === look.wallMaterial) ?? WALL_MATERIALS[0];
		const far = wd.tint ? look.wall : (FAR[wd.id] ?? look.wall);
		if (sky) U.uBg.value.setRGB(...sky.horizon.map((v) => Math.min(4, v)), THREE.LinearSRGBColorSpace);
		farColor.set(far);
		const back = wallBack();
		const pk = look.plinth === 'aucune' ? '' : [look.plinth, look.plinthHeight, look.plinthDepth].join();
		const rk = [look.room, R.toFixed(3), H.toFixed(3), y0.toFixed(3), back.toFixed(3), cur ? `${cur.rx}|${cur.rz}` : '', !!sky, plan, pk].join();
		if (rk !== keys.room) {
			keys.room = rk;
			for (const o of [room, plinth]) o.geometry.dispose();
			if (floor.geometry !== flat) floor.geometry.dispose();
			floor.geometry = flat;
			const section = pk ? plinthProfile(look.plinth, look.plinthHeight / 1000, look.plinthDepth / 1000) : null;
			const HW = Math.max(3.4, 5 * R, H * 2.2);
			const real = Math.max(2.8, H * 1.35 + standH()); // sous un ciel, le mur est un vrai mur : ni fondu ni infini
			if (inside) {
				// un arrondi plus serré que la plinthe est épaisse la ferait se croiser : angle droit
				const line = roomOutline({ ...inside, r: section && inside.r < look.plinthDepth / 1000 + 0.01 ? 0 : inside.r }, 36);
				room.geometry = wallGeometry(line, sky ? real : HW);
				plinth.geometry = section ? sweep(line, section) : new THREE.BufferGeometry();
				floor.geometry = floorGeometry(line);
			} else {
				const D = cur ? Math.max(back, cur.rz + 0.35) : back;
				const LW = sky ? Math.max(6, 7 * R) : 2 * FR;
				room.geometry = meterUV(new THREE.PlaneGeometry(LW, sky ? real : HW).translate(0, (sky ? real : HW) / 2, -D));
				const end = (x, s) => ({ x, z: -D, nx: 0, nz: 1, ox: 0, oz: 1, s });
				plinth.geometry = section ? sweep([end(LW / 2, 0), end(-LW / 2, LW)], section) : new THREE.BufferGeometry();
			}
			W.uFadeY.value.set(sky ? 1e5 : y0 + HW * 0.5, sky ? 1e6 : y0 + HW * 0.98);
		}
		floor.scale.set(inside ? 1 : 2 * FR, 1, inside ? 1 : 2 * FR);
		for (const o of [room, plinth]) o.position.set(shift[0], y0, shift[1]);
		room.visible = look.room !== 'aucun' && !(look.room === 'piece' && !inside);
		plinth.visible = room.visible && look.floor && !!pk; // sans sol, rien sur quoi la poser
		plinthMat.color.set(look.plinthColor);
		const wk = `${wd.id}|${look.wall}`;
		if (wk !== keys.wall) {
			keys.wall = wk;
			surface(wallMat, wd, 1, 1, wd.tint ? look.wall : '#ffffff');
		}
		// socle
		stand.visible = look.stand !== 'aucun';
		if (stand.visible) {
			const [hw, hd] = standHalf();
			const sk = [look.stand, hw, hd, look.standHeight, look.standCorner, look.standEdge, look.standEdgeSize, look.standEdgeBoth].join();
			if (sk !== keys.stand) {
				keys.stand = sk;
				stand.geometry.dispose();
				stand.geometry = standMesh({ round: look.stand === 'rond', hw, hd, h: standH(), corner: (look.standCorner / 100) * Math.min(hw, hd), edge: look.standEdge, size: standEdge(), both: look.standEdgeBoth });
			}
			const sd = STAND_MATERIALS.find((x) => x.id === look.standMaterial) ?? STAND_MATERIALS[0];
			const mk = `${sd.id}|${sd.tint ? look.standColor : look.standTint}`;
			if (mk !== keys.standMat) {
				keys.standMat = mk;
				surface(standMat, sd, 1, 1, sd.tint ? look.standColor : look.standTint || sd.base || '#ffffff').then(polishStand);
			}
			polishStand();
		}
		buildDrapes(cur, y0);
		placeHuman(y0, back);
	}

	let captured = null; // la photo du décor (`capture`)
	/** Brillance du socle : sa rugosité, puis un vernis (à refaire quand sa texture arrive). */
	function polishStand() {
		const sd = STAND_MATERIALS.find((x) => x.id === look.standMaterial) ?? STAND_MATERIALS[0];
		const g = look.standGloss == null ? null : look.standGloss / 100;
		const tex = !!standMat.roughnessMap;
		const was = [standMat.roughness, standMat.clearcoat, standMat.metalness].join();
		standMat.metalness = sd.metal ? 1 : 0;
		standMat.roughness = g == null ? (tex ? 1 : (sd.rough ?? 0.95)) : tex ? 1.25 - 1.1 * g : 0.95 - 0.88 * g;
		// au-delà de la moitié, un vernis par-dessus ; un métal, lui, se polit
		standMat.clearcoat = sd.metal ? 0 : clamp(((g ?? (sd.gloss ?? 0) / 100) - 0.5) * 2, 0, 1);
		standMat.clearcoatRoughness = 0.06;
		mirrorStand();
		if (was !== [standMat.roughness, standMat.clearcoat, standMat.metalness].join()) changed();
	}
	/** Un socle poli ou verni reflète le décor, comme l'objet ; un socle mat n'a que l'ambiance. */
	function mirrorStand() {
		const env = standMat.metalness || standMat.clearcoat > 0 ? (captured?.texture ?? null) : null;
		if (!standMat.envMap !== !env) standMat.needsUpdate = true;
		standMat.envMap = env;
	}

	/** Silhouette en carton, debout à côté de l'objet ; de l'autre côté s'il n'y a pas la place. */
	function placeHuman(y0, back) {
		human.visible = look.human && look.floor;
		if (!human.visible) return;
		if (keys.human !== look.humanHeight) {
			keys.human = look.humanHeight;
			for (const c of [...human.children]) {
				c.userData.dispose();
				human.remove(c);
			}
			human.add(buildHuman(THREE, { height: look.humanHeight, shade: 0.7 }));
		}
		const half = (0.272 * look.humanHeight) / HUMAN_REF;
		const spot = (side) => {
			const p = humanSpot(box, side, look.humanDist / 1000, half);
			if (inside) {
				const [x, z] = insideRoom(inside, p.x + inside.at[0], p.z + inside.at[1], half + 0.05);
				const q = { x: x - inside.at[0], z: z - inside.at[1], ry: p.ry };
				return { ...q, off: Math.hypot(q.x - p.x, q.z - p.z) };
			}
			if (look.room === 'mur') p.z = Math.max(p.z, -back + 0.3); // la place de son chevalet
			return { ...p, off: 0 };
		};
		const other = look.humanSide === 'left' ? 'right' : 'left';
		const a = spot(look.humanSide);
		const b = a.off > 0.15 ? spot(other) : a;
		const p = b.off < a.off ? b : a;
		human.position.set(p.x, y0, p.z);
		human.rotation.y = p.ry;
	}
	const backColor = new THREE.Color('#d9d6d0'); // fond de la vue : le mur au loin, ÉCLAIRÉ (mesuré par `probeFar`)
	const farColor = new THREE.Color('#d9d6d0');

	/**
	 * Couleur du lointain : un carré du mur, tourné vers l'objet, sous le jour et l'ambiance du décor (sans les lampes).
	 * Le sol et le mur s'y fondent, le fond de la vue la prend : ni bord clair ni horizon qui jure, quel que soit le jour.
	 */
	let probe = null;
	const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
	blank.needsUpdate = true;
	function probeFar(dry = false) {
		if (skyOf(look.sky)) return;
		if (!probe) {
			const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
			const s = new THREE.Scene();
			const l = new THREE.DirectionalLight('#ffffff', 1);
			const hm = new THREE.HemisphereLight('#ffffff', '#6a655d', 0.1);
			// 8 m de mur dans 2 pixels : la texture n'y laisse que sa teinte moyenne
			const g = new THREE.PlaneGeometry(8, 8);
			for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, g.attributes.position.getX(i), g.attributes.position.getY(i));
			s.add(new THREE.Mesh(g, mat), l, l.target, hm);
			const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 40);
			cam.position.z = 20;
			probe = { s, l, hm, mat, cam, rt: new THREE.WebGLRenderTarget(2, 2, { type: THREE.FloatType }), px: new Float32Array(4) };
		}
		const { s, l, hm, mat, cam, rt, px } = probe;
		mat.color.copy(room.visible ? wallMat.color : farColor);
		mat.map = (room.visible && wallMat.map) || blank; // toujours une image : un seul programme
		l.color.copy(sun.color);
		l.intensity = sun.intensity;
		l.position.copy(sun.position).sub(sun.target.position);
		hm.intensity = hemi.intensity;
		s.environment = envTex;
		s.environmentIntensity = scene.environmentIntensity;
		s.environmentRotation.copy(scene.environmentRotation);
		const prev = renderer.getRenderTarget();
		const tm = renderer.toneMapping;
		renderer.toneMapping = THREE.NoToneMapping;
		renderer.setRenderTarget(rt);
		renderer.render(s, cam);
		if (!dry) renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px);
		renderer.setRenderTarget(prev);
		renderer.toneMapping = tm;
		if (px[0] + px[1] + px[2] > 0) backColor.setRGB(px[0], px[1], px[2], THREE.LinearSRGBColorSpace);
		U.uBg.value.copy(backColor);
	}

	/* ---------------------------------------------------------- rideaux */
	let velvet = null;
	const contact = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
	function buildDrapes(cur, y0) {
		const k = cur ? [cur.rx, cur.rz, y0, look.curtainRound, look.floor, S.R.toFixed(3)].join() : '';
		if (k !== keys.drapes) {
			keys.drapes = k;
			clearGroup(drapes);
			if (cur) {
				if (!velvet) {
					velvet = velvetMaterial({ color: look.curtainColor, anisotropy: aniso, hex: true });
					velvet.sheen = 0.45; // sous un anneau de lampes, le reflet du velours dessinerait chaque ourlet en clair
				}
				// derrière l'objet : la demi-ellipse retournée, avancée pour que ses bouts passent devant ; tout autour : deux
				const z = look.curtainRound ? 0 : 0.35 * cur.rz;
				for (const front of look.curtainRound ? [false, true] : [false]) {
					const { geometry, shadow } = curtainGeometry({ cx: 0, rx: cur.rx, rz: cur.rz, floorY: 0, floor: look.floor, top: 60, dense: [0, Math.max(2.4, 1.5 * S.H)], seed: front ? 23 : 7 });
					const g = new THREE.Group();
					const m = new THREE.Mesh(geometry, velvet);
					m.receiveShadow = true;
					g.add(m);
					if (shadow) {
						const c = new THREE.Mesh(shadow, contact);
						c.userData.noAO = true;
						c.position.y = 0.001;
						g.add(c);
					}
					g.position.set(0, y0, z);
					if (!front) g.rotation.y = Math.PI;
					drapes.add(g);
				}
			}
		}
		if (cur && velvet) tintVelvet(velvet, look.curtainColor);
	}

	/* ---------------------------------------------------------- lumières */
	const sun = new THREE.DirectionalLight('#ffffff', 2);
	sun.shadow.mapSize.set(4096, 4096);
	sun.shadow.bias = -0.0003;
	sun.shadow.normalBias = 0.012;
	sun.shadow.radius = 4;
	const hemi = new THREE.HemisphereLight('#ffffff', '#6a655d', 0.1);
	const head = new THREE.PointLight('#fff8ee', 0, 0, 2);
	camera.add(head);
	scene.add(sun, sun.target, hemi);

	const black = new THREE.MeshStandardMaterial({ color: '#1b1b1c', roughness: 0.5, metalness: 0.4 });
	const ringMetal = new THREE.MeshStandardMaterial({ color: '#2f2f30', roughness: 0.35, metalness: 0.8 });
	const ringGlow = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, side: THREE.DoubleSide });
	const lampGlow = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
	const upGlow = lampGlow.clone();
	const beamMat = new THREE.ShaderMaterial({
		// `uGround` : hauteur du sol (m) et marge où le faisceau s'y fond (un spot posé dessus en est coupé net) ; marge 0 = non
		uniforms: { uColor: { value: new THREE.Color('#ffffff') }, uPower: { value: 0.1 }, uGround: { value: new THREE.Vector2(0, 0) } },
		vertexShader: /* glsl */ `varying vec2 vU; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vU = uv; vY = ( modelMatrix * vec4(position,1.) ).y; vec4 p = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
		fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uPower; uniform vec2 uGround; varying vec2 vU; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); if ( uGround.y > 0. ) edge *= mix( 1., smoothstep( 0., uGround.y, vY - uGround.x ), smoothstep( 0., 0.3, 1. - vU.y ) ); gl_FragColor = vec4(uColor * uPower * edge * pow(vU.y, 2.2), 1.); }`,
		transparent: true,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		side: THREE.DoubleSide
	});
	const upBeamMat = beamMat.clone();
	const tempColor = (temp, custom) => (custom ? new THREE.Color(custom) : kelvinColor(temp));
	const ambianceOf = () => skyOf(look.sky) ?? AMBIANCES.find((x) => x.id === look.ambiance) ?? AMBIANCES[0];

	function shadowSpot(s, far, size = 1024) {
		s.castShadow = true;
		s.shadow.mapSize.set(size, size);
		s.shadow.bias = -0.0004;
		s.shadow.normalBias = 0.012;
		s.shadow.radius = 5;
		s.shadow.camera.near = 0.05;
		s.shadow.camera.far = far;
	}
	const cable = (x, y, z, up) => {
		const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, up, 6), black);
		c.position.set(x, y + up / 2, z);
		return c;
	};

	function buildLights() {
		clearGroup(lights);
		clearGroup(beams);
		const { c, R, top } = S;
		const a = auto();
		const amb = ambianceOf();
		const up = Math.max(3, 4 * R); // suspentes : le plafond est hors champ
		// spots sur un rail rond, au-dessus et autour de l'objet, tournés vers lui
		if (look.lampType === 'spots') {
			const r = Math.min((look.lampOffset ?? a.lampOffset) / 1000, lampReach());
			const y = top + (look.lampHeight ?? a.lampHeight) / 1000;
			const half = clamp(((look.lampAngle ?? a.lampAngle) * DEG) / 2, 0.04, 1.3);
			const col = tempColor(look.lampTemp, look.lampColor);
			const n = look.lampCount;
			const g = new THREE.Group();
			const rail = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.05, r), Math.min(0.009, 0.004 + R * 0.004), 10, 128).rotateX(Math.PI / 2), black);
			const [ox, oz] = clearOf(r);
			rail.position.set(ox, y, oz);
			g.add(rail);
			for (let i = 0; i < 3; i++) g.add(cable(ox + Math.sin(i * 2.094 + 0.5) * r, y, oz + Math.cos(i * 2.094 + 0.5) * r, up));
			const k = clamp(R * 0.9, 0.35, 1.6); // taille des projecteurs
			lampGlow.color.copy(col).multiplyScalar(3 * Math.max(0.15, look.lampPower));
			beamMat.uniforms.uColor.value.copy(col);
			beamMat.uniforms.uPower.value = 0.16 * look.lampPower;
			for (let i = 0; i < n; i++) {
				const az = (38 + (360 * i) / n) * DEG;
				const p = new THREE.Vector3(ox + Math.sin(az) * r, y - 0.07 * k, oz + Math.cos(az) * r);
				const dir = c.clone().sub(p);
				const d = Math.max(0.2, dir.length());
				dir.normalize();
				const spot = new THREE.SpotLight(col, (0.24 * look.lampPower * (amb.spot ?? 24) * (d / 1.5) ** 2) / Math.sqrt(n / 3), 0, half, 0.65, 2);
				spot.position.copy(p).addScaledVector(dir, 0.09 * k);
				spot.target.position.copy(c);
				if (look.shadows && i < SPOT_SHADOWS) shadowSpot(spot, d + 3 * R + standH());
				g.add(spot, spot.target);
				// le projecteur : un tube noir et sa lentille
				const can = new THREE.Group();
				can.position.copy(p);
				can.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
				const body = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * k, 0.032 * k, 0.13 * k, 28), black);
				const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026 * k, 28).rotateX(Math.PI / 2), lampGlow);
				lens.position.y = -0.0655 * k;
				can.add(body, lens);
				g.add(can, cable(p.x, p.y, p.z, 0.07 * k));
				if (look.lampBeam) {
					const len = d + R * 0.9;
					const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * k, 0.03 * k + Math.tan(half) * len, len, 64, 1, true).translate(0, -len / 2, 0), beamMat);
					b.position.copy(can.position).addScaledVector(dir, 0.066 * k);
					b.quaternion.copy(can.quaternion);
					b.userData.noAO = true;
					beams.add(b);
				}
			}
			lights.add(g);
		}
		// spots posés au sol, autour du socle, tournés vers l'objet
		if (look.upLights) {
			const y0 = floorY();
			const k = clamp(R * 0.8, 0.3, 1.4);
			const r = (look.upOffset ?? a.upOffset) / 1000;
			const half = clamp(((look.upAngle ?? a.upAngle) * DEG) / 2, 0.04, 1.3);
			const col = tempColor(look.upTemp, look.upColor);
			const goal = new THREE.Vector3(c.x, box.min.y + (S.H * look.upAim) / 100, c.z);
			const cur = look.curtains ? curtainSize() : null;
			const pad = 0.07 * k + 0.05;
			const keep = (x, z) => {
				if (inside) {
					const [ix, iz] = insideRoom(inside, inside.at[0] + x, inside.at[1] + z, pad);
					[x, z] = [ix - inside.at[0], iz - inside.at[1]];
				} else if (look.room === 'mur' && !closed()) z = Math.max(z, pad - wallBack());
				if (cur && look.curtainRound) {
					const q = Math.hypot(x / (cur.rx - 0.3), z / (cur.rz - 0.3));
					if (q > 1) [x, z] = [x / q, z / q];
				} else if (cur) z = Math.max(z, 0.3 - 0.65 * cur.rz);
				return [x, z];
			};
			const g = new THREE.Group();
			g.userData.low = true; // posés au sol : jamais devant l'objet (`hung`)
			upGlow.color.copy(col).multiplyScalar(3 * Math.max(0.15, look.upPower));
			upBeamMat.uniforms.uColor.value.copy(col);
			upBeamMat.uniforms.uPower.value = 0.085 * look.upPower;
			upBeamMat.uniforms.uGround.value.set(y0, 0.55 * R + 0.1);
			upPlaces({ n: look.upCount, turn: look.upTurn, r, foot: footprint(), keep }).forEach(({ x, z }, i) => {
				const p = new THREE.Vector3(x, y0 + 0.075 * k, z);
				const dir = goal.clone().sub(p);
				const d = Math.max(0.2, dir.length());
				dir.normalize();
				const spot = new THREE.SpotLight(col, (0.27 * look.upPower * (amb.spot ?? 24) * (d / 1.5) ** 2) / Math.sqrt(look.upCount / 3), 0, half, 0.8, 2);
				spot.position.copy(p).addScaledVector(dir, 0.075 * k);
				spot.target.position.copy(goal);
				if (look.shadows && i < UP_SHADOWS) shadowSpot(spot, d + 4 * R + 3);
				g.add(spot, spot.target);
				if (look.floor) {
					// le projecteur : une embase ronde, un tube court et sa lentille
					const can = new THREE.Group();
					can.position.copy(p);
					can.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
					const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * k, 0.03 * k, 0.1 * k, 28, 1, false), black);
					const lens = new THREE.Mesh(new THREE.CircleGeometry(0.031 * k, 28).rotateX(-Math.PI / 2), upGlow);
					lens.position.y = 0.0505 * k;
					can.add(body, lens);
					const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.046 * k, 0.05 * k, 0.014 * k, 36), black);
					foot.position.set(x, y0 + 0.007 * k, z);
					const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008 * k, 0.008 * k, 0.07 * k, 12), black);
					stem.position.set(x, y0 + 0.04 * k, z);
					for (const o of [body, foot, stem]) o.receiveShadow = true;
					g.add(can, foot, stem);
				}
				if (look.upBeam) {
					const len = d + R * 0.9;
					const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * k, 0.03 * k + Math.tan(half * 0.62) * len, len, 64, 24, true).translate(0, -len / 2, 0), upBeamMat);
					b.position.copy(p).addScaledVector(dir, 0.052 * k);
					b.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
					b.userData.noAO = true;
					beams.add(b);
				}
			});
			lights.add(g);
		}
		// anneau lumineux, pile au-dessus de l'objet : le halo naît du ruban, les points et le spot central éclairent
		if (look.ring) {
			const rr = (look.ringDia || a.ringDia) / 2000;
			const y = top + (look.ringHeight || a.ringHeight) / 1000;
			const band = look.ringBand / 1000;
			const col = tempColor(look.ringTemp, look.ringColor);
			const g = new THREE.Group();
			const [ox, oz] = clearOf(rr + 0.012);
			g.position.set(ox, y + band / 2, oz);
			const e = 0.012;
			const shell = new THREE.Mesh(new THREE.CylinderGeometry(rr + e, rr + e, band, 160, 1, true), ringMetal);
			const glow = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, band * 0.8, 160, 1, true), ringGlow);
			const lip = new THREE.Mesh(new THREE.RingGeometry(rr, rr + e, 160).rotateX(Math.PI / 2), ringGlow);
			lip.position.y = -band / 2;
			const cap = new THREE.Mesh(new THREE.RingGeometry(rr, rr + e, 160).rotateX(-Math.PI / 2), ringMetal);
			cap.position.y = band / 2;
			g.add(shell, glow, lip, cap);
			for (let i = 0; i < 3; i++) g.add(cable(Math.cos(i * 2.094 + 0.3) * (rr + e / 2), band / 2, Math.sin(i * 2.094 + 0.3) * (rr + e / 2), up));
			ringGlow.color.copy(col).multiplyScalar(3.2 * Math.max(0.15, look.ringPower));
			const d = y - c.y;
			const s = (d / 1.8) ** 2 * look.ringPower;
			for (let i = 0; i < RING_LIGHTS; i++) {
				const t = (i / RING_LIGHTS) * Math.PI * 2;
				const pl = new THREE.PointLight(col, (RING_POWER / RING_LIGHTS) * s, 0, 2);
				pl.position.set(Math.cos(t) * rr * 0.92, -band * 0.6, Math.sin(t) * rr * 0.92);
				g.add(pl);
			}
			const spot = new THREE.SpotLight(col, 11 * s, 0, Math.PI / 2.6, 1, 2);
			spot.position.y = -band;
			spot.target.position.set(-ox, c.y - y, -oz); // l'objet, pile dessous ou un peu à côté
			if (look.shadows) shadowSpot(spot, y - floorY() + 0.5, 2048);
			g.add(spot, spot.target);
			lights.add(g);
		}
		// contre-jour : deux lampes de couleur derrière l'objet, un liseré de chaque côté
		if (look.rim) {
			const col = new THREE.Color(look.rimColor);
			for (const az of [152, 208]) {
				const d = 2.6 * R + 0.4;
				const s = new THREE.SpotLight(col, 7 * look.rimPower * (d / 1.5) ** 2, 0, Math.atan((1.5 * R) / d), 0.8, 2);
				s.position.set(Math.sin(az * DEG) * d, c.y + 0.75 * R, Math.cos(az * DEG) * d);
				s.target.position.copy(c);
				lights.add(s, s.target);
			}
		}
	}

	/** Le jour qui entre : plein, tamisé par des rideaux derrière l'objet, presque rien s'ils l'entourent. */
	const daylight = () => (!look.curtains ? 1 : look.curtainRound ? 0.04 : 0.45);

	function placeSun() {
		const amb = ambianceOf();
		const day = daylight();
		const az = look.lightAzimuth * DEG;
		const el = look.lightElevation * DEG;
		const { c, R } = S;
		const reach = R * (1.35 + Math.min(3, 0.9 / Math.tan(el))) + standH();
		const d = 3 * reach + 2;
		sun.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d).add(c);
		sun.target.position.copy(c);
		sun.color.set(amb.sunColor);
		sun.intensity = amb.sun * day;
		sun.castShadow = look.shadows && day > 0.1 && amb.sun > 0.2;
		const cam = sun.shadow.camera;
		Object.assign(cam, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: d + 2 * reach });
		cam.updateProjectionMatrix();
		// les rideaux entourent l'objet : le soleil les traverse (ils n'ont pas d'ombre)
		hemi.intensity = 0.12 * day + 0.02;
		const sky = skyOf(look.sky);
		// ciel tourné pour que SON soleil soit du côté de la lumière
		const turn = sky ? Math.PI / 2 - az - (sky.u - 0.5) * 2 * Math.PI : 0;
		scene.backgroundRotation.set(0, turn, 0);
		scene.environmentRotation.set(0, turn, 0);
	}

	/**
	 * Rideaux tout autour : à 5 m et plus, les lampes de l'objet ne les atteignent plus (ils finissaient noirs, le sol
	 * aussi). Ils gardent donc un peu de l'ambiance choisie, eux et le sol ; l'objet, lui, reste éclairé par ses lampes.
	 */
	function wash() {
		const round = look.curtains && look.curtainRound;
		const amb = ambianceOf().env ?? 1;
		for (const [m, k] of [
			[velvet, WASH.drapes],
			[floorMat, WASH.floor]
		]) {
			if (!m) continue;
			m.envMap = round ? envTex : null;
			m.envMapIntensity = round ? k * amb : 1;
		}
	}

	/* ---------------------------------------------------------- ambiance et reflets */
	let studio = null; // salle neutre, si l'image de l'ambiance manque
	let envTex = null;
	let skyBg = null;
	let token = 0;
	let ambKey = '';
	function applyAmbiance() {
		const sky = skyOf(look.sky);
		const amb = ambianceOf();
		expo = amb.exposure;
		scene.environmentIntensity = amb.env * daylight() * (sky ? 1 : 0.85) + (look.curtains ? 0.03 : 0);
		const k = sky ? `s:${sky.id}` : `a:${amb.id}`;
		if (k === ambKey) return;
		ambKey = k;
		const me = ++token;
		if (!sky) skyBg = null;
		watch(sky ? assets.loadSky(sky) : assets.loadHDR(amb.hdri).then((env) => ({ env, bg: null })))
			.then(({ env, bg }) => {
				if (me !== token) return;
				envTex = env;
				skyBg = bg;
				changed();
			})
			.catch(() => {
				if (me !== token) return;
				ambKey = ''; // image absente : l'ambiance d'avant reste, ou une salle neutre
				if (envTex) return;
				envTex = studio ??= pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
				changed();
			});
	}

	let mirrored = false; // une vraie photo du décor a été prise
	let captureAt = 0; // 0 : à jour ; sinon l'heure à laquelle refaire les reflets
	/** Le décor a changé : reflets à refaire, dès que ça se calme (`now` : tout de suite). */
	function stale(now = false) {
		shadowsDirty = true;
		captureAt = now || !captured ? 1 : performance.now() + 140;
	}
	const subjectMats = () => {
		const out = new Set();
		subject.traverse((o) => o.isMesh && [].concat(o.material).forEach((m) => m.isMeshStandardMaterial && out.add(m)));
		return out;
	};
	/** Le décor vu du centre de l'objet, préfiltré : ce que le métal reflète. */
	function capture(dry = false) {
		captureAt = 0;
		mirrored = !dry;
		probeFar(dry);
		const vis = [subject.visible, beams.visible, stand.visible];
		const bg = scene.background;
		subject.visible = beams.visible = false;
		stand.visible = false;
		scene.environment = envTex;
		wash();
		scene.background = skyBg ?? envTex;
		// scène ouverte (rien, ou un seul mur) : le métal reflète la salle de l'ambiance ; nettes, ses fenêtres le blanchissaient
		scene.backgroundIntensity = skyBg ? 1 : ambianceOf().env * daylight() * 0.6;
		scene.backgroundBlurriness = skyBg ? 0 : 0.5;
		const tm = renderer.toneMapping;
		const next = pmrem.fromScene(scene, 0, 0.04, 400, { size: 256, position: new THREE.Vector3(S.c.x, S.c.y, S.c.z) });
		renderer.toneMapping = tm;
		captured?.dispose();
		captured = next;
		[subject.visible, beams.visible, stand.visible] = vis;
		scene.background = bg;
		scene.backgroundIntensity = 1;
		scene.backgroundBlurriness = 0;
		for (const m of subjectMats()) {
			const fresh = !m.envMap;
			m.envMap = captured.texture;
			m.envMapIntensity = m.userData.env ?? 1;
			if (fresh) m.needsUpdate = true;
		}
		mirrorStand();
	}

	/* ---------------------------------------------------------- vie */
	let backstage = false; // `open` prépare la première image : rien ne se dessine encore
	let again = false; // un réglage a changé pendant ce temps
	let turn = 0; // l'ouverture en cours (la quitter l'annule)
	function build() {
		if (!on || !look) return;
		if (backstage) return void (again = true); // `open` refera un tour
		buildRoom();
		buildLights();
		placeSun();
		applyAmbiance();
		if (post.composer) tunePost();
		stale();
		onChange();
	}
	function tunePost() {
		applyPost(post, look, { dof: look.dof, w, h, threshold: BLOOM_AT });
		// `thickness` à la taille de l'objet : à 1,2 m, il laissait un halo sombre sur un mur pourtant loin derrière lui
		post.gtao.updateGtaoMaterial({ radius: clamp(0.2 * S.R, 0.04, 0.5), distanceExponent: 1.5, thickness: clamp(0.18 * S.R, 0.04, 0.5), scale: 1, samples: 16, distanceFallOff: 1 });
		if (post.bloom) post.bloom.radius = 0.6;
	}

	/** Mise en scène (`normLook`). */
	function setLook(next) {
		look = next;
		nudged = true;
		build();
	}

	/** Boîte de l'objet (m), posé sur y = 0. */
	function setSubject(b) {
		if (b.isEmpty()) return;
		box.copy(b);
		const s = b.getSize(new THREE.Vector3());
		const cx = Math.max(Math.abs(b.min.x), Math.abs(b.max.x));
		const cz = Math.max(Math.abs(b.min.z), Math.abs(b.max.z));
		S.c.set(0, (Math.max(0, b.min.y) + b.max.y) / 2, 0);
		S.H = Math.max(0.05, b.max.y);
		S.top = b.max.y;
		S.foot = Math.max(0.05, Math.min(Math.hypot(cx, cz), Math.max(cx, cz) * 1.15));
		S.R = Math.max(0.08, 0.5 * Math.hypot(s.x, s.y, s.z));
		build();
	}

	/**
	 * La caméra de l'outil (n'importe quelle unité : `scale` la ramène en mètres), avec son cadrage (`setViewOffset`) et le
	 * point qu'elle vise.
	 */
	function sync(src, scale = 1, target = null) {
		camera.position.copy(src.position).multiplyScalar(scale);
		camera.quaternion.copy(src.quaternion);
		camera.fov = src.fov;
		camera.aspect = src.aspect;
		camera.view = src.view ? { ...src.view } : null;
		if (target) aim.copy(target).multiplyScalar(scale);
		const d = camera.position.distanceTo(S.c);
		// vue isométrique : la caméra est très loin ; le plan de coupe passe devant l'objet, à l'intérieur du décor (ce qui
		// serait entre elle et lui, un rideau par exemple, est coupé)
		camera.near = isIso(src) ? Math.max(0.2, d - Math.max(2.2 * S.R + standH(), 2.4)) : clamp((d - 1.6 * S.R) * 0.3, 0.01, 0.2);
		camera.far = Math.max(120, d + 60 * S.R);
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
	}

	function resize(width, height) {
		w = Math.max(1, width);
		h = Math.max(1, height);
		pace.reset();
		post.composer?.setSize(w, h);
	}

	/** Dessine l'image dans le canevas du `renderer`. `t` : instant imposé du grain (vidéo). */
	function render(t = null) {
		if (!on || !look || backstage) return;
		// la carte n'a pas fini les images d'avant : on repasse (en empiler retarderait la vue derrière la souris)
		if (t == null && clock.waiting >= QUEUE) return onChange();
		// un réglage demande des programmes neufs (une lampe de plus) : l'image d'avant reste pendant qu'ils se compilent
		if (t == null && !prepared()) return onChange();
		paint(t);
	}

	/** Ce dont dépendent les programmes : lampes allumées, matières à l'image, effets, style. */
	function castList() {
		const n = [];
		scene.traverseVisible((o) => {
			if (o.isLight) n.push(o.type + (o.castShadow ? '*' : ''));
			else if (o.material) for (const m of [].concat(o.material)) n.push(`${m.id}.${m.version}`);
		});
		return `${look.renderStyle}|${post.composer?.passes.map((p) => (p.enabled ? 1 : 0)).join('')}|${look.fxBloom > 0}|${n.join()}`;
	}
	let cast = ''; // la liste déjà répétée
	let since = 0;
	let lesson = ''; // la liste en cours de répétition
	const known = new Map(); // liste → ce que la carte a déjà dessiné une fois
	let swift = false; // répéter l'image d'un geste (sans MSAA), pas celle de l'arrêt : pour la carte, ce sont deux recettes
	const act = (o) => rehearse(renderer, () => paint(null, true), o);
	function prepared() {
		lamps();
		const list = castList();
		if (list === cast) return (since = 0), true;
		if (lesson === list) return false;
		since ||= performance.now(); // des réglages qui changent sans cesse : au bout de 10 s, on dessine quand même
		if (performance.now() - since < 10000) {
			const r = act({ max: 3 });
			if (r.fresh || r.skipped || r.waiting) {
				const me = turn;
				lesson = list;
				learn({ gone: () => me !== turn || lesson !== list || castList() !== list, step: (_key, pct) => onLearn((pct - 0.4) / 0.6) })
					.then((ok) => ok && (cast = list))
					.finally(() => {
						if (lesson === list) (lesson = ''), onLearn(null);
						onChange();
					});
				return false;
			}
		}
		cast = list;
		lesson = '';
		since = 0;
		return true;
	}
	/**
	 * La carte apprend l'image à venir par petits pas, en l'attendant à chacun : programmes demandés par paquets, compilés à
	 * côté, puis un premier dessin de chaque matière dans les tampons. Faux si on a dû s'arrêter.
	 */
	async function learn({ gone, step = () => {} }) {
		let r;
		let asked = 0;
		do {
			if (gone()) return false;
			r = act({ max: 3 });
			asked += r.fresh;
			step('shaders', 0.4 + 0.15 * (asked / (asked + r.skipped || 1)));
			await breathe();
		} while (r.skipped);
		const most = Math.max(1, compiling(renderer));
		for (let left = most, t0 = performance.now(); left && performance.now() - t0 < 30000; left = compiling(renderer)) {
			if (gone()) return false;
			step('shaders', 0.55 + 0.35 * (1 - left / most));
			await new Promise((ok) => setTimeout(ok, 40));
		}
		await drained(renderer);
		while (!gone() && meet(renderer)) await breathe();
		// déjà vu avec les mêmes lampes (Rendu rouvert) : rien à refaire
		const list = castList();
		const drawn = known.get(list) ?? new Set();
		known.delete(list);
		known.set(list, drawn);
		if (known.size > 12) known.delete(known.keys().next().value);
		try {
			for (swift of [true, false])
				do {
					if (gone()) return false;
					r = act({ real: drawn });
					step('mirror', (swift ? 0.9 : 0.95) + 0.04 * (drawn.size / (drawn.size + r.skipped)));
					await drained(renderer);
					await breathe();
				} while (r.skipped);
		} finally {
			swift = false;
		}
		return !gone();
	}

	/** Rail, projecteurs, anneau et câbles : vus de haut et de loin (isométrique), ils passent devant l'objet. Leur lumière reste. */
	function hung() {
		const out = [];
		lights.traverse((o) => o.isMesh && !o.parent.userData.low && !o.parent.parent?.userData.low && out.push(o));
		return out;
	}

	/** Lampe de la caméra ; éteinte, elle sort de la scène : une lampe à 0 se calcule comme les autres. */
	function lamps() {
		const dist = Math.max(0.3, camera.position.distanceTo(aim));
		head.visible = !!look.headlight && look.headlightPower > 0;
		head.intensity = head.visible ? 1.5 * look.headlightPower * dist * dist : 0;
		if (post.bokeh) post.bokeh.enabled = !!look.dof && !isIso(camera); // décidé ici : `castList` en dépend
		return dist;
	}

	/** L'image. `dry` : répétition (`rehearse.js`), rien ne se dessine ni ne se règle. */
	function paint(t = null, dry = false) {
		const saved = { tm: renderer.toneMapping, ex: renderer.toneMappingExposure, auto: renderer.shadowMap.autoUpdate };
		renderer.shadowMap.autoUpdate = false;
		renderer.shadowMap.needsUpdate = shadowsDirty || dry;
		const dist = lamps(); // avant les reflets : une lampe de plus ou de moins, et tout se compile deux fois
		if (dry ? !mirrored : captureAt && performance.now() >= captureAt) {
			renderer.shadowMap.needsUpdate = true;
			capture(dry);
			renderer.shadowMap.needsUpdate = true; // la prise s'est faite sans l'objet : ses ombres reviennent
		}
		shadowsDirty = false;
		scene.environment = envTex;
		wash();
		scene.background = skyBg ?? backColor;
		const moving = t == null && !dry && inMotion();
		if (look.renderStyle === 'dessin') {
			paper ??= new PaperRenderer(renderer);
			renderer.shadowMap.autoUpdate = true;
			const sz = box.getSize(new THREE.Vector3());
			const span = Math.max(sz.x, sz.z) * 1.5 + standH();
			paper.render(scene, camera, {
				subject: [subject],
				hide: [beams],
				colors: [
					[floor, PAPER.floor],
					[room, PAPER.wall],
					[plinth, PAPER.wall],
					[human, PAPER.mount],
					[drapes, PAPER.wall],
					[stand, PAPER.mount]
				],
				box: { w: span, h: S.H * 1.2 + standH(), x: 0, y: S.c.y },
				focus: dist
			});
			shadowsDirty = true; // la lampe du papier a pris la place des ombres
		} else {
			if (!post.composer) {
				Object.assign(post, createPost(renderer, scene, camera, w, h));
				fine = '';
				tunePost();
			}
			// tampons neufs : cette image-là ne se chronomètre pas ; la répétition prend les vrais (l'antialiasing change ce que la carte apprend)
			const fresh = finesse(t != null, dry ? swift : moving, dry);
			if (!dry) clock.start();
			if (post.bokeh.enabled) {
				post.bokeh.uniforms.focus.value = dist;
				post.bokeh.uniforms.aperture.value = 0.0032 * (1.2 / Math.max(0.15, S.R));
			}
			if (look.grain && !dry) stepGrain(post, t);
			renderer.toneMapping = THREE.NeutralToneMapping;
			renderer.toneMappingExposure = expo * (bright ? BRIGHT : 1);
			const over = isIso(camera) ? hung().filter((o) => o.visible) : [];
			for (const o of over) o.visible = false;
			post.composer.render();
			for (const o of over) o.visible = true;
			if (moving) clock.mark(fresh ? null : pace.level);
		}
		renderer.toneMapping = saved.tm;
		renderer.toneMappingExposure = saved.ex;
		renderer.shadowMap.autoUpdate = saved.auto;
		if (saved.auto) renderer.shadowMap.needsUpdate = true;
		if (dry) {
			shadowsDirty = true; // ni les ombres ni les reflets de la répétition ne valent
			captureAt ||= 1;
			return;
		}
		if (captureAt) onChange(); // reflets à refaire bientôt : la boucle doit repasser
	}

	/** La vue bouge-t-elle ? (caméra, objet, réglage qu'on glisse) ; quand ça s'arrête, une dernière image en pleine finesse. */
	function inMotion() {
		const now = performance.now();
		eyeNow.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
		// la fin d'un geste amorti (moins d'un quart de pixel) ne compte plus : l'image finale vient plus tôt
		const turned = shown && eyeNow.elements.some((x, i) => Math.abs(x - eye.elements[i]) > STILL * Math.max(1, Math.abs(x)));
		if (!shown || turned) eye.copy(eyeNow);
		if (shown && (turned || nudged)) pace.move(now);
		nudged = false;
		shown = true;
		const m = pace.moving(now);
		clearTimeout(calm);
		if (m) calm = setTimeout(onChange, REST + 20);
		return m;
	}
	/** Finesse de la chaîne d'effets : complète pour une photo ou une vidéo, sinon selon la carte et le mouvement. Vrai si elle change. */
	function finesse(final, moving, dry = false) {
		const full = ratio ?? renderer.getPixelRatio();
		const f = final ? { ratio: full, msaa: 4 } : pace.fit(full, moving);
		const share = final ? 1 : 0.5;
		const key = `${w}x${h}@${f.ratio}/${f.msaa}/${share}`;
		// la toile suit pendant le geste (le navigateur l'agrandit) : une grande toile coûte même quand le calcul est petit ;
		// jamais pendant une répétition : elle montre encore l'image d'avant, la toucher l'effacerait
		const cloth = moving ? Math.min(full, Math.max(1, f.ratio)) : full;
		if (!final && !dry && renderer.getPixelRatio() !== cloth) renderer.setPixelRatio(cloth);
		if (key === fine) return false;
		fine = key;
		post.gtao.share = share;
		post.scenePass.samples = f.msaa;
		post.composer.setPixelRatio(f.ratio); // refait les tampons de toutes les passes
		return true;
	}

	/** Tout est chargé (textures, ambiance) et les reflets sont à jour ? Attend au plus `ms`. */
	async function settle(ms = 12000) {
		const end = performance.now() + ms;
		do {
			await Promise.race([Promise.allSettled([...pending]), new Promise((r) => setTimeout(r, Math.max(0, end - performance.now())))]);
			await new Promise((r) => setTimeout(r, 0));
		} while (pending.size && performance.now() < end);
		if (captureAt) captureAt = 1;
	}

	/** Suréchantillonnage de la chaîne (photo, vidéo). */
	function setPixelRatio(pr) {
		ratio = pr; // posé à la prochaine image (`finesse`)
	}

	/** Allume le plateau et le prépare d'un trait (la page attend) ; `open` fait la même chose sans la figer. */
	function enter() {
		if (on) return;
		on = true;
		shown = nudged = false;
		build();
	}

	/**
	 * Allume le plateau SANS FIGER LA PAGE : décor, images, programmes, reflets se préparent par petits pas ; la vue d'avant
	 * reste à l'écran, vivante. Rend vrai quand la première image peut se dessiner d'un coup, faux si on l'a quitté avant.
	 * @param {{ step?: (key: 'set' | 'images' | 'shaders' | 'mirror', pct: number) => void }} [o]  où on en est (0 → 1)
	 */
	async function open({ step = () => {} } = {}) {
		if (on) return !backstage;
		const me = ++turn;
		const gone = () => me !== turn;
		on = backstage = true;
		shown = nudged = false;
		try {
			do {
				again = false;
				step('set', 0.02);
				await breathe();
				for (const f of [buildRoom, buildLights, () => (placeSun(), applyAmbiance(), post.composer && tunePost())]) {
					if (gone()) return false;
					f();
					await breathe();
				}
				// les images : la plupart arrivent ensemble, puis la carte les reçoit une par une
				const all = Math.max(1, pending.size);
				const end = performance.now() + 15000;
				while (pending.size && !gone() && performance.now() < end) {
					step('images', 0.1 + 0.3 * (1 - pending.size / all));
					await Promise.race([...pending, new Promise((r) => setTimeout(r, 400))].map((p) => p.catch(() => {})));
				}
				for (const x of texturesOf(scene)) {
					if (gone()) return false;
					await x.image.decode?.().catch(() => {});
					renderer.initTexture(x);
					await breathe();
				}
				if (!(await learn({ gone, step }))) return false;
			} while (again && !gone());
			if (gone()) return false;
			cast = castList();
			stale(true);
			onChange();
			return true;
		} finally {
			if (!gone()) backstage = false;
		}
	}

	/** La vue repasse en Édition : la chaîne d'effets rend sa mémoire, le décor et les programmes restent prêts. */
	function leave() {
		if (!on) return;
		on = backstage = false;
		turn++;
		clearTimeout(calm);
		clock.clear();
		if (ratio) renderer.setPixelRatio(ratio); // la toile d'un geste en cours
		restPost(post);
		paper?.dispose();
		paper = null;
	}

	function dispose() {
		leave();
		disposePost(post);
		token++;
		for (const g of [lights, beams, drapes]) clearGroup(g);
		for (const o of [floor, room, plinth, stand]) o.geometry.dispose();
		flat.dispose();
		for (const c of human.children) c.userData.dispose();
		for (const m of [floorMat, wallMat, plinthMat, standMat, black, ringMetal, ringGlow, lampGlow, upGlow, beamMat, upBeamMat, contact, velvet]) m?.dispose();
		for (const p of [...assets.texCache.values(), ...assets.hdrCache.values()]) p.then((t) => [t?.bg, t?.env, t].forEach((x) => x?.dispose?.())).catch(() => {});
		captured?.dispose();
		studio?.dispose();
		probe?.rt.dispose();
		probe?.mat.dispose();
		blank.dispose();
		sun.dispose();
		pmrem.dispose();
	}

	return {
		scene,
		camera,
		aim,
		subject,
		post,
		get on() {
			return on;
		},
		get floorY() {
			return floorY();
		},
		/** L'objet, pour les mouvements de caméra (`objectMoves.js`). */
		get frame() {
			return { c: S.c.toArray(), R: S.R, H: S.H, floorY: floorY() };
		},
		get busy() {
			return backstage || !!lesson || pending.size > 0;
		},
		auto,
		setLook,
		setSubject,
		/** Matières ou forme de l'objet changées (mêmes dimensions) : ombres et reflets à refaire. */
		touch: () => (stale(), onChange()),
		/** L'objet bouge (éclaté, montage) : ses ombres suivent. */
		moved: () => (shadowsDirty = nudged = true),
		setBright: (v) => ((bright = !!v), onChange()),
		sync,
		resize,
		setPixelRatio,
		render,
		settle,
		enter,
		open,
		leave,
		dispose,
		/** Ce que la vue Plateau du studio ne montre pas (`DirectorView`). */
		helpers: () => [beams]
	};
}
