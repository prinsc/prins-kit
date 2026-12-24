/**
 * Studio photo (SlatShape, 2026-12-21 ; kit 0.17.0) : formats et calque. Pur, testé.
 *
 * Une photo = la vue 3D TELLE QU'ELLE EST, dans un cadre posé sur elle (le calque) : ce qui est dans le cadre est ce que la
 * photo montrera, au pixel près. Le cadre est le plus grand rectangle du format qui tient dans la vue, moins la place des
 * barres ; la caméra rend ensuite ce sous-rectangle de sa vue (`setViewOffset`), à la taille du format.
 *
 * Tailles : 1 920 px sur le grand côté (assez pour un site, un fil Instagram ou une impression A4), sauf la story
 * (1 080 × 1 920, la taille que garde Instagram). Libellés : `ph.f.<id>` (`:` → `x`).
 */
export const PHOTO_FORMATS = [
	{ id: '16:10', w: 1920, h: 1200 }, // site, portfolio
	{ id: '4:5', w: 1536, h: 1920 }, // fil Instagram : ce qui prend le plus de place
	{ id: '1:1', w: 1600, h: 1600 },
	{ id: '9:16', w: 1080, h: 1920 }, // story, reel
	{ id: '16:9', w: 1920, h: 1080 },
	{ id: '3:4', w: 1440, h: 1920 }
];
export const DEFAULT_FORMAT = '16:10';
export const formatOf = (id) => PHOTO_FORMATS.find((f) => f.id === id) ?? PHOTO_FORMATS[0];
export const formatKey = (id) => `ph.f.${String(id).replace(':', 'x')}`;
/** Photos gardées par projet (dans ce navigateur). */
export const MAX_PHOTOS = 24;

/**
 * Cadre d'un format dans la vue (px, depuis le haut à gauche) : le plus grand rectangle de rapport `aspect` qui tient dans
 * la vue moins les marges `m` { t, r, b, l }, centré dans ce qui reste. Arrondi au pixel, jamais vide.
 */
export function frameIn(W, H, aspect, m = {}) {
	const t = m.t ?? 0;
	const r = m.r ?? 0;
	const b = m.b ?? 0;
	const l = m.l ?? 0;
	const aw = Math.max(1, W - l - r);
	const ah = Math.max(1, H - t - b);
	let w = aw;
	let h = w / aspect;
	if (h > ah) {
		h = ah;
		w = h * aspect;
	}
	w = Math.max(1, Math.floor(w));
	h = Math.max(1, Math.floor(h));
	return { left: Math.round(l + (aw - w) / 2), top: Math.round(t + (ah - h) / 2), w, h };
}

/**
 * Marges du studio photo dans la vue 3D (px) : onglets en haut, sa barre en bas (`barH`, au-dessus des onglets de la
 * vue).
 */
export const studioMargins = (barH = 48) => ({ t: 52, r: 14, b: 64 + barH + 14, l: 14 });

/** Le cadre en fractions de la vue (ce que lit `snap` de la vue). */
export const boxOf = (f, W, H) => ({ x: f.left / W, y: f.top / H, w: f.w / W, h: f.h / H });

/**
 * Sous-rectangle de la caméra pour `setViewOffset(fullW, fullH, x, y, w, h)` : la vue entière à la taille de l'image
 * (le sous-rectangle fait alors exactement width × height pixels, et l'image n'est ni étirée ni décalée).
 */
export function viewOffset(box, width, height) {
	const fullW = width / box.w;
	const fullH = height / box.h;
	return { fullW, fullH, x: box.x * fullW, y: box.y * fullH, w: width, h: height };
}

/** Nom de fichier : `<projet>-03-4x5.jpg`. */
export function photoFile(slug, i, photo) {
	return `${slug || 'photo'}-${String(i + 1).padStart(2, '0')}-${String(photo?.format ?? DEFAULT_FORMAT).replace(':', 'x')}.jpg`;
}

/** Ordre de la galerie : `order` croissant, puis la date de prise. */
export const sortPhotos = (list) => [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.at).localeCompare(String(b.at)));

/** Déplace la photo `id` de `d` places (−1 = avant) ; rend les ids dans le nouvel ordre. */
export function moved(list, id, d) {
	const ids = sortPhotos(list).map((p) => p.id);
	const i = ids.indexOf(id);
	const j = i + d;
	if (i < 0 || j < 0 || j >= ids.length) return ids;
	[ids[i], ids[j]] = [ids[j], ids[i]];
	return ids;
}
