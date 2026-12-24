/**
 * État d'un studio photo (SlatShape, 2026-12-21 ; kit 0.17.0) : ouvert ou non, format, photos du projet, prise en cours.
 * Partagé entre la vue 3D (`PhotoBar`, dans `StageStudio`) et l'outil (dossier de projet, fiche, « Télécharger »…).
 *
 *   export const photos = new PhotoStudio({ store: createPhotoStore('origami-photos'), prefsKey: 'origami-photo' });
 *   photos.load(projectId);      // à l'ouverture d'un projet
 *   photos.on = true;            // ouvre le studio (la vue passe en Rendu le temps du cadrage)
 */
import { PHOTO_FORMATS, DEFAULT_FORMAT, MAX_PHOTOS, formatOf, sortPhotos, moved } from './photoFormats.js';

const toBlob = (c, q = 0.92) => new Promise((r) => c.toBlob(r, 'image/jpeg', q));

/** Vignette : 360 px de large, JPEG. */
function thumbOf(c) {
	const t = document.createElement('canvas');
	t.width = 360;
	t.height = Math.round((360 * c.height) / c.width);
	const ctx = t.getContext('2d');
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(c, 0, 0, t.width, t.height);
	return t.toDataURL('image/jpeg', 0.8);
}

export class PhotoStudio {
	on = $state(false);
	project = $state(null);
	list = $state.raw([]); // fiches triées, avec `url` (objet) pour l'affichage
	busy = $state(false);
	error = $state('');
	flash = $state(0); // une prise = un éclair
	format = $state(DEFAULT_FORMAT);

	/** @param {{ store: ReturnType<import('./photos.js').createPhotoStore>, prefsKey?: string }} o */
	constructor({ store, prefsKey = '' }) {
		this.store = store;
		this.prefsKey = prefsKey;
		this.token = 0;
		try {
			const f = prefsKey && JSON.parse(localStorage.getItem(prefsKey) ?? 'null')?.format;
			if (PHOTO_FORMATS.some((x) => x.id === f)) this.format = f;
		} catch {
			/* stockage bloqué, ou rendu côté serveur */
		}
	}

	get full() {
		return this.list.length >= MAX_PHOTOS;
	}

	setFormat(id) {
		this.format = formatOf(id).id;
		try {
			if (this.prefsKey) localStorage.setItem(this.prefsKey, JSON.stringify({ format: this.format }));
		} catch {
			/* stockage bloqué */
		}
	}

	/** Les photos du projet ouvert (à l'ouverture, ou après un changement d'id). */
	async load(project) {
		const k = ++this.token;
		this.project = project ?? null;
		const list = sortPhotos(await this.store.listPhotos(project));
		if (k !== this.token) return;
		for (const p of this.list) URL.revokeObjectURL(p.url);
		this.list = list.map((p) => ({ ...p, url: URL.createObjectURL(p.blob) }));
	}

	/** Prend la photo. `snap({ width, height, box })` → canvas ; `box` = le cadre (fractions de la vue) ; `view` : vue prête. */
	async take(snap, box, view = null) {
		if (!snap || this.busy || this.full || !this.project) return null;
		this.busy = true;
		this.error = '';
		try {
			const f = formatOf(this.format);
			const canvas = await snap({ width: f.w, height: f.h, box });
			const blob = await toBlob(canvas);
			if (!blob) throw new Error('image');
			const rec = await this.store.addPhoto(this.project, { blob, thumb: thumbOf(canvas), w: f.w, h: f.h, format: f.id, view });
			if (!rec) throw new Error('storage');
			this.list = [...this.list, { ...rec, url: URL.createObjectURL(blob) }];
			this.flash++;
			return rec;
		} catch (e) {
			this.error = e?.message || String(e);
			return null;
		} finally {
			this.busy = false;
		}
	}

	async remove(id) {
		const p = this.list.find((x) => x.id === id);
		if (!p || !(await this.store.deletePhoto(id))) return;
		URL.revokeObjectURL(p.url);
		this.list = this.list.filter((x) => x.id !== id);
	}

	async move(id, d) {
		const ids = moved(this.list, id, d);
		const byId = new Map(this.list.map((p) => [p.id, p]));
		this.list = ids.map((k, i) => ({ ...byId.get(k), order: i }));
		await this.store.setOrder(this.project, ids);
	}

	download(p, name) {
		const url = URL.createObjectURL(p.blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = name;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 4000);
	}
}
