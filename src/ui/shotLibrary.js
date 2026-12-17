/**
 * « Mes mouvements » (SlatShape, 2026-11-19 : « il faut pouvoir enregistrer sous notre mouvement » ; passé dans le kit le
 * 2026-12-17) : les mouvements de caméra gardés par nom, dans CE navigateur (localStorage), pour les réappliquer à
 * n'importe quel sujet (mur, escalier). Chaque entrée garde la taille du sujet d'origine (`wall` : { W, H }, m) :
 * appliquée ailleurs, elle est mise à l'échelle (`rescaleShot`). `key` = la clé du stockage, propre à chaque outil.
 */
import { normShot } from '../three/shot.js';

export function createShotLibrary(KEY, MAX = 100) {

	function valid(m) {
		return m && typeof m.id === 'string' && typeof m.name === 'string' && normShot(m.shot);
	}

	/** Les mouvements gardés, du plus récent au plus ancien. */
	function listMoves() {
		try {
			const a = JSON.parse(localStorage.getItem(KEY) || '[]');
			return Array.isArray(a) ? a.filter(valid).map((m) => ({ ...m, shot: normShot(m.shot) })) : [];
		} catch {
			return [];
		}
	}

	function write(list) {
		try {
			localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
			return true;
		} catch {
			return false;
		}
	}

	/** Mouvement du même nom (à la casse près), ou null. */
	function findMove(name) {
		const n = String(name ?? '').trim().toLowerCase();
		return n ? (listMoves().find((m) => m.name.trim().toLowerCase() === n) ?? null) : null;
	}

	/**
	 * Garde un mouvement sous `name` (le même nom REMPLACE l'ancien). → la liste, ou null si le
	 * navigateur refuse (stockage plein ou bloqué).
	 */
	function saveMove({ name, shot, wall, duration, format }) {
		const clean = normShot(shot);
		const n = String(name ?? '').trim().slice(0, 80);
		if (!clean || !n) return null;
		const old = findMove(n);
		const entry = { id: old?.id ?? `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: n, at: new Date().toISOString(), wall: { W: +wall?.W || 0, H: +wall?.H || 0 }, duration: +duration || 12, format: format ?? '16:9', shot: clean };
		const list = [entry, ...listMoves().filter((m) => m.id !== entry.id)];
		return write(list) ? list : null;
	}

	function removeMove(id) {
		const list = listMoves().filter((m) => m.id !== id);
		write(list);
		return list;
	}

	return { listMoves, saveMove, removeMove, findMove };
}
