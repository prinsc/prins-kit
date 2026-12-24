/**
 * Gestes de la caméra qui filme, timeline ouverte (SlatShape, 2026-11-19 ; kit 0.17.0) :
 *  - Alt+glisser : elle tourne SUR ELLE-MÊME (tête panoramique) : elle reste en place, le point visé bouge ;
 *  - Alt+molette : zoom de l'OBJECTIF (l'angle change, la caméra ne bouge pas) ; la clé auto garde l'angle.
 * Pris en CAPTURE sur le conteneur : les contrôles d'orbite ne les voient pas.
 *
 *   const off = studioGestures(container, { controls, active: () => studio, onStart, onHeld, onMove, onLens });
 *
 * `onStart()` : la personne prend la caméra (couper l'élan, un film) ; `onHeld(bool)` : bouton tenu, lâché ; `onMove()` : la
 * vue a bougé ; `onLens(f)` : nouvel angle (°).
 */
import * as THREE from 'three';

export function studioGestures(container, { controls, active, onStart = () => {}, onHeld = () => {}, onMove = () => {}, onLens = () => {} }) {
	const dom = controls.domElement;
	const camera = controls.object;
	let head = null;
	const mine = (e) => active() && e.altKey && e.target === dom;
	const move = (e) => {
		if (!head) return;
		const dx = e.clientX - head.x;
		const dy = e.clientY - head.y;
		head = { x: e.clientX, y: e.clientY };
		// toute la hauteur de la vue = l'angle de vue : l'image suit la souris
		const k = (camera.fov * Math.PI) / 180 / Math.max(1, dom.clientHeight);
		const s = new THREE.Spherical().setFromVector3(controls.target.clone().sub(camera.position));
		s.theta -= dx * k;
		s.phi = Math.min(Math.PI - 0.05, Math.max(0.05, s.phi + dy * k));
		controls.target.copy(camera.position).add(new THREE.Vector3().setFromSpherical(s));
		camera.lookAt(controls.target);
		onMove();
	};
	const up = () => {
		head = null;
		onHeld(false);
		window.removeEventListener('pointermove', move);
		window.removeEventListener('pointerup', up);
		window.removeEventListener('pointercancel', up);
	};
	const down = (e) => {
		if (e.button !== 0 || !mine(e)) return;
		e.stopPropagation();
		e.preventDefault();
		onStart();
		onHeld(true);
		head = { x: e.clientX, y: e.clientY };
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
		window.addEventListener('pointercancel', up);
	};
	const wheel = (e) => {
		if (!mine(e)) return;
		e.preventDefault();
		e.stopPropagation();
		onStart();
		const f = Math.min(110, Math.max(8, camera.fov * Math.exp((e.deltaY || e.deltaX) * 0.0015)));
		camera.fov = f;
		camera.updateProjectionMatrix();
		onLens(f);
		onMove();
	};
	container.addEventListener('pointerdown', down, { capture: true });
	container.addEventListener('wheel', wheel, { capture: true, passive: false });
	return () => {
		if (head) up();
		container.removeEventListener('pointerdown', down, { capture: true });
		container.removeEventListener('wheel', wheel, { capture: true });
	};
}
