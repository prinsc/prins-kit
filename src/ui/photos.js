/**
 * Photos d'un studio photo (SlatShape, 2026-12-21 ; kit 0.17.0), gardées dans CE navigateur, projet par projet : une photo
 * de 1 920 px pèse 0,3 à 1 Mo, trop pour partir dans le projet à chaque enregistrement. Une base IndexedDB par outil :
 *
 *   const store = createPhotoStore('origami-photos');
 *
 * Une fiche : `{ id, project, at, order, format, w, h, view, shot, blob (JPEG), thumb (data URL, 360 px de large) }`.
 * N'échoue jamais : stockage bloqué = liste vide.
 */
const STORE = 'photos';

export function createPhotoStore(DB) {
	let dbp = null;
	function open() {
		dbp ??= new Promise((resolve, reject) => {
			const req = indexedDB.open(DB, 1);
			req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('project', 'project');
			req.onsuccess = () => resolve(req.result);
			req.onerror = () => reject(req.error);
		}).catch((e) => {
			dbp = null;
			throw e;
		});
		return dbp;
	}

	function run(mode, fn) {
		return open().then(
			(db) =>
				new Promise((resolve, reject) => {
					const t = db.transaction(STORE, mode);
					let out;
					t.oncomplete = () => resolve(out);
					t.onerror = () => reject(t.error);
					t.onabort = () => reject(t.error);
					out = fn(t.objectStore(STORE));
				})
		);
	}

	const all = (store, project) =>
		new Promise((resolve, reject) => {
			const r = store.index('project').getAll(project);
			r.onsuccess = () => resolve(r.result ?? []);
			r.onerror = () => reject(r.error);
		});

	const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join('');

	/** Les photos d'un projet (non triées : `sortPhotos`). */
	async function listPhotos(project) {
		if (!project) return [];
		try {
			let out = [];
			await run('readonly', async (s) => (out = await all(s, project)));
			return out;
		} catch {
			return [];
		}
	}

	/** Ajoute une photo (`blob`, `thumb`, `w`, `h`, `format`, `view`, `shot`) ; rend la fiche, ou null. */
	async function addPhoto(project, p) {
		if (!project || !p?.blob) return null;
		try {
			const list = await listPhotos(project);
			const rec = { id: newId(), project, at: new Date().toISOString(), order: list.reduce((m, x) => Math.max(m, x.order ?? 0), -1) + 1, format: p.format, w: p.w, h: p.h, view: p.view ?? null, shot: p.shot ?? null, blob: p.blob, thumb: p.thumb ?? null };
			await run('readwrite', (s) => s.put(rec));
			return rec;
		} catch {
			return null;
		}
	}

	async function deletePhoto(id) {
		try {
			await run('readwrite', (s) => s.delete(id));
			return true;
		} catch {
			return false;
		}
	}

	/** Nouvel ordre d'un projet (ids dans l'ordre voulu). */
	async function setOrder(project, ids) {
		try {
			const list = await listPhotos(project);
			await run('readwrite', (s) => {
				for (const p of list) {
					const k = ids.indexOf(p.id);
					if (k >= 0 && p.order !== k) s.put({ ...p, order: k });
				}
			});
			return true;
		} catch {
			return false;
		}
	}

	/** Les photos d'un projet passent à un autre (copie : nouvel id). */
	async function movePhotos(from, to) {
		if (!from || !to || from === to) return;
		try {
			const list = await listPhotos(from);
			await run('readwrite', (s) => list.forEach((p) => s.put({ ...p, project: to })));
		} catch {
			/* rien à faire */
		}
	}

	/** Projet supprimé : ses photos aussi. */
	async function deletePhotosOf(project) {
		try {
			const list = await listPhotos(project);
			await run('readwrite', (s) => list.forEach((p) => s.delete(p.id)));
		} catch {
			/* rien à faire */
		}
	}

	return { listPhotos, addPhoto, deletePhoto, setOrder, movePhotos, deletePhotosOf };
}
