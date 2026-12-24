/**
 * Studio vidéo (SlatShape, 2026-11-19 ; passé dans le kit le 2026-12-17 : Blondel le reprend) : l'état de la timeline et ses gestes, entre la vue 3D (la caméra
 * qui filme), la vue Plateau et la barre du bas. Le plan vit dans `look.shot` (réglages du
 * projet : enregistré, annulable) ; pendant qu'on TIRE des clés (temps ou poignée), un brouillon
 * (`draft`) évite d'écrire le projet à chaque mouvement de souris : il est posé au lâcher.
 *
 * Sélection (2026-11-19 : « choisir plusieurs keys pour changer la valeur qu'on veut ») :
 * `picked` = les clés choisies (clic = une, Maj+clic = ajouter / retirer, cadre glissé sur la
 * piste, Ctrl+A), `lead` = la dernière cliquée (ses valeurs dans l'inspecteur, les poignées du
 * Plateau sur elle). Une valeur tapée va à TOUTES les clés choisies ; tirer l'une d'elles (dans le
 * temps, ou sa poignée) déplace tout le groupe du même décalage. La sélection ne suit pas la tête
 * de lecture ; poser une clé (K, clé auto) la choisit.
 */
import { evalShot, setKey, moveKeys, offsetKeys, setKeysField, deleteKeys, keyAt, rescaleShot, retimeShot, pasteKeys, duplicateAt } from '../three/shot.js';
import { videoAspect } from '../three/videoFormat.js';

/** Images par seconde de la vidéo : les instants se calent dessus. */
export const FPS = 30;
/** Hauteur de la timeline (px) : la vue 3D et les onglets de la vue se posent au-dessus. */
export const TL_H = 136;

const plain = (s) => (s ? JSON.parse(JSON.stringify(s)) : null);
const samePose = (a, b) => [...a.p, ...a.q].every((x, i) => Math.abs(x - [...b.p, ...b.q][i]) < 2e-4) && Math.abs((a.f ?? 0) - (b.f ?? a.f ?? 0)) < 0.02;

export class ShotStudio {
	on = $state(false);
	time = $state(0); // secondes
	picked = $state([]); // clés choisies (rangs)
	lead = $state(-1); // clé « principale » de la sélection
	part = $state('p'); // poignée du Plateau : 'p' caméra, 'q' point visé
	playing = $state(false);
	loop = $state(false);
	auto = $state(true); // clé auto
	moved = $state(false); // la caméra a quitté le trajet (clé auto coupée)
	draft = $state.raw(null);
	fov = $state(32); // angle de la caméra qui filme (°), affiché dans la timeline
	clip = $state.raw(null); // clés copiées (Ctrl+C), collées à la tête de lecture (Ctrl+V)

	/** @param {() => any} getLook @param {() => any} getViewer */
	constructor(getLook, getViewer) {
		this.getLook = getLook;
		this.getViewer = getViewer;
		this.raf = 0;
		this.base = null; // plan au début d'un glisser (les décalages partent de lui)
	}

	get look() {
		return this.getLook();
	}
	get viewer() {
		return this.getViewer();
	}
	/** Plan en cours (brouillon, sinon celui du projet), en objet simple. */
	get shot() {
		return this.draft ?? plain(this.look?.shot);
	}
	get duration() {
		return Math.max(1, +this.look?.pathDuration || 12);
	}
	/** Le sol, en mètres de la scène (le bas du panneau est à 0) : celui de la vue si elle le dit (socle), sinon `floorGap`. */
	get floorY() {
		const y = this.viewer?.floorY;
		if (Number.isFinite(y)) return y;
		return -Math.max(0, +this.look?.floorGap || 0) / 1000;
	}
	u(t = this.time) {
		return Math.min(1, Math.max(0, t / this.duration));
	}
	snap(t) {
		return Math.min(this.duration, Math.max(0, Math.round(t * FPS) / FPS));
	}
	/** Rang de la clé sous la tête de lecture (à une demi-image près), ou -1. */
	keyHere(shot = this.shot) {
		return keyAt(shot, this.u(), 0.5 / (FPS * this.duration));
	}

	// --- sélection -------------------------------------------------------------------------
	select(i, add = false) {
		if (i == null || i < 0) return this.clearSel();
		if (!add) {
			this.picked = [i];
			this.lead = i;
		} else if (this.picked.includes(i)) {
			this.picked = this.picked.filter((x) => x !== i);
			if (this.lead === i) this.lead = this.picked.at(-1) ?? -1;
		} else {
			this.picked = [...this.picked, i].sort((a, b) => a - b);
			this.lead = i;
		}
	}
	/** Les clés `idx` (cadre glissé), ajoutées à `keep` (Maj). */
	setPicked(idx, keep = []) {
		this.picked = [...new Set([...keep, ...idx])].sort((a, b) => a - b);
		if (!this.picked.includes(this.lead)) this.lead = idx.at(-1) ?? this.picked.at(-1) ?? -1;
	}
	selectAll() {
		const n = this.shot?.keys?.length ?? 0;
		this.picked = Array.from({ length: n }, (_, i) => i);
		if (!this.picked.includes(this.lead)) this.lead = n ? Math.max(0, this.keyHere()) : -1;
	}
	clearSel() {
		this.picked = [];
		this.lead = -1;
	}
	/** Après un Ctrl+Z (le nombre de clés a pu changer) : la sélection reste valable. */
	validate() {
		const n = this.shot?.keys?.length ?? 0;
		if (this.picked.some((i) => i >= n)) this.picked = this.picked.filter((i) => i < n);
		if (this.lead >= n) this.lead = this.picked.at(-1) ?? -1;
	}

	// --- studio ---------------------------------------------------------------------------
	/**
	 * Ouvre le studio. Un mouvement prêt choisi devient des clés (« Détail rasant » donne ses clés,
	 * qu'on retouche) ; un mouvement déjà personnalisé reprend ses clés.
	 */
	open() {
		const v = this.viewer;
		const look = this.look;
		if (!v || !look) return;
		v.setStudio(true);
		this.on = true;
		if (look.cameraPath !== 'perso' || !look.shot?.keys?.length) this.fromPreset(look.cameraPath === 'perso' ? 'orbite' : look.cameraPath);
		else this.seek(Math.min(this.time, this.duration));
	}

	close() {
		this.pause();
		this.draft = null;
		this.base = null;
		this.on = false;
		this.viewer?.setStudio(false);
	}

	/**
	 * Durée totale (s), d'où qu'elle se change (horloge de la timeline, inspecteur, carte Vidéo de l'outil) : les clés du
	 * plan sur mesure gardent leur instant EN SECONDES (`retimeShot`). Pendant un même geste (grattage, flèches, saisies
	 * à moins de 0,8 s l'une de l'autre), on repart toujours du plan d'avant le geste : descendre puis remonter ne perd
	 * aucune clé.
	 */
	setDuration(d) {
		const look = this.look;
		if (!look) return;
		const to = Math.min(180, Math.max(1, +d || 0));
		const from = this.duration;
		if (Math.abs(to - from) < 1e-9) return;
		if (look.cameraPath === 'perso' && look.shot?.keys?.length) {
			const cur = plain(look.shot);
			const now = performance.now();
			const g = this.retiming;
			const base = g && now - g.at < 800 && g.sig === JSON.stringify(cur) ? g : { shot: cur, from };
			const s = retimeShot(base.shot, base.from, to);
			if (s) {
				look.shot = s;
				this.retiming = { shot: base.shot, from: base.from, at: now, sig: JSON.stringify(s) };
				const n = s.keys.length;
				if (this.picked.some((i) => i >= n)) this.picked = this.picked.filter((i) => i < n);
				if (this.lead >= n) this.lead = this.picked.at(-1) ?? -1;
			}
		}
		look.pathDuration = to;
		if (this.on) this.seek(Math.min(this.time, to), false);
	}
	retiming = null;

	/** Pose le plan dans le projet (et passe la vidéo en « Personnalisé »). */
	commit(shot) {
		this.draft = null;
		this.base = null;
		const look = this.look;
		if (!shot || !look) return;
		look.shot = shot;
		if (look.cameraPath !== 'perso') look.cameraPath = 'perso';
	}

	/** Montre un plan (brouillon ou posé) et recale la caméra sur la tête de lecture. */
	show(s) {
		this.viewer?.setShot(s);
		this.viewer?.setShotTime(this.u());
	}

	seek(t, snap = true) {
		this.time = snap ? this.snap(t) : Math.min(this.duration, Math.max(0, t));
		this.moved = false;
		this.viewer?.setShotTime(this.u());
	}

	/** Aller à une clé ; `add` (Maj) : l'ajouter / la retirer de la sélection sans bouger. */
	seekKey(i, add = false) {
		const k = this.shot?.keys?.[i];
		if (!k) return;
		if (add) return this.select(i, true);
		this.select(i);
		this.seek(k.u * this.duration, false);
	}

	toggle() {
		if (this.playing) this.pause();
		else this.play();
	}

	play() {
		if (this.playing || !this.viewer) return;
		if (this.time >= this.duration - 1e-3) this.time = 0;
		this.playing = true;
		const t0 = performance.now() - this.time * 1000;
		const step = () => {
			if (!this.playing) return;
			let t = (performance.now() - t0) / 1000;
			if (t >= this.duration) {
				if (this.loop) t %= this.duration;
				else {
					this.playing = false;
					this.seek(this.duration);
					return;
				}
			}
			this.time = t;
			this.viewer?.setShotTime(this.u());
			this.raf = requestAnimationFrame(step);
		};
		this.raf = requestAnimationFrame(step);
	}

	pause() {
		if (!this.playing) return;
		this.playing = false;
		cancelAnimationFrame(this.raf);
		this.time = this.snap(this.time);
	}

	// --- clés ------------------------------------------------------------------------------
	/** Pose (ou met à jour) la clé sous la tête de lecture avec la pose de la caméra, et la choisit. */
	addKey() {
		const v = this.viewer;
		if (!v || !this.on) return false;
		this.pause();
		const r = setKey(this.shot, { u: this.u(), ...v.getPose() }, 0.5 / (FPS * this.duration));
		if (r.index < 0) return false;
		this.commit(r.shot);
		this.select(r.index);
		this.moved = false;
		return true;
	}

	/** Supprime les clés choisies (sinon celle sous la tête de lecture) ; il en reste au moins une. */
	deleteSel() {
		const s = this.shot;
		const idx = this.chosen();
		if (!s || !idx.length || s.keys.length <= 1) return;
		const next = deleteKeys(s, idx);
		this.commit(next);
		this.clearSel();
		this.show(next);
	}

	/** Les clés choisies (sinon celle sous la tête de lecture). */
	chosen() {
		return this.picked.length ? this.picked : [this.keyHere()].filter((i) => i >= 0);
	}

	/**
	 * Dupliquer les clés choisies (2026-11-19) : à la tête de lecture si elle est libre, sinon juste
	 * après le groupe (1 s plus loin, ou à mi-chemin de la clé suivante). Les doubles sont choisis et la
	 * tête va sur le premier : bouger la caméra le modifie aussitôt (clé auto).
	 */
	duplicate() {
		const s = this.shot;
		const idx = this.chosen();
		if (!s || !idx.length) return false;
		this.pause();
		const u0 = duplicateAt(s, idx, this.u(), 1 / this.duration, 0.5 / (FPS * this.duration));
		const r = u0 == null ? null : pasteKeys(s, idx.map((i) => s.keys[i]), u0, 0.5 / (FPS * this.duration));
		if (!r?.index.length) return false;
		this.commit(r.shot);
		this.setPicked(r.index);
		this.lead = r.index[0];
		this.show(r.shot);
		this.seek(r.shot.keys[r.index[0]].u * this.duration, false);
		return true;
	}

	copy() {
		const s = this.shot;
		const idx = this.chosen();
		if (!s || !idx.length) return false;
		this.clip = idx.map((i) => JSON.parse(JSON.stringify(s.keys[i])));
		return true;
	}

	/** Colle les clés copiées : la première à la tête de lecture, les autres à leurs écarts. */
	paste() {
		if (!this.clip?.length || !this.on) return false;
		this.pause();
		const r = pasteKeys(this.shot, this.clip, this.u(), 0.5 / (FPS * this.duration));
		if (!r?.index.length) return false;
		this.commit(r.shot);
		this.setPicked(r.index);
		this.lead = r.index[0];
		this.show(r.shot);
		return true;
	}

	/** Clé précédente (`dir` -1) ou suivante (+1) par rapport à la tête de lecture. */
	stepKey(dir) {
		const K = this.shot?.keys ?? [];
		const u = this.u();
		const eps = 0.5 / (FPS * this.duration);
		const k = dir < 0 ? K.filter((x) => x.u < u - eps).at(-1) : K.find((x) => x.u > u + eps);
		if (k) this.seekKey(K.indexOf(k));
	}

	/** Les clés que touche un geste sur la clé `i` : la sélection si elle en fait partie, sinon elle seule. */
	group(i) {
		return this.picked.includes(i) ? this.picked : [i];
	}

	/**
	 * Tirer une clé dans la timeline : son instant, et celui de tout le groupe choisi (même
	 * décalage, sans dépasser les voisines). La tête de lecture suit la clé tirée.
	 */
	moveKeyTime(i, t, done) {
		this.base ??= this.shot;
		const k = this.base?.keys?.[i];
		if (!k) return;
		const s = moveKeys(this.base, this.group(i), this.snap(t) / this.duration - k.u);
		this.time = s.keys[i].u * this.duration;
		if (done) this.commit(s);
		else this.draft = s;
		this.show(s);
	}

	/** Tirer une poignée du Plateau : position (`p`) ou point visé (`q`), tout le groupe du même décalage. */
	moveKeyPoint(i, part, xyz, done) {
		this.base ??= this.shot;
		const k = this.base?.keys?.[i];
		if (!k) return;
		const d = xyz.map((x, c) => x - k[part][c]);
		const s = offsetKeys(this.base, this.group(i), part, d);
		if (!s) return;
		if (done) this.commit(s);
		else this.draft = s;
		this.show(s);
	}

	/**
	 * Une valeur de l'inspecteur pour toutes les clés choisies. `field` : `px py pz qx qy qz` (m,
	 * repère de la scène) ou `f` (°), ou `t` (instant, s : la clé principale, le groupe suit).
	 */
	setField(field, value) {
		const s = this.shot;
		if (!s || !this.picked.length || !Number.isFinite(value)) return;
		if (field === 't') return this.moveKeyTime(this.lead >= 0 ? this.lead : this.picked[0], value, true);
		const next = setKeysField(s, this.picked, field, value);
		this.commit(next);
		this.show(next);
	}

	setInterp(interp) {
		const s = this.shot;
		if (!s || s.interp === interp) return;
		const next = { ...s, interp };
		this.commit(next);
		this.show(next);
	}

	/** Remplace les clés par celles d'un mouvement prêt (cadré pour le format de la vidéo). */
	fromPreset(kind) {
		const v = this.viewer;
		const look = this.look;
		if (!v || !look) return;
		const s = v.presetShot(kind, videoAspect(look.videoFormat));
		if (!s) return;
		this.commit(s);
		this.clearSel();
		v.setShot(s);
		this.seek(0);
	}

	/** Un mouvement enregistré (« Mes mouvements », fichier) : adapté à ce mur, avec sa durée. */
	applyMove(m) {
		const v = this.viewer;
		const look = this.look;
		if (!v || !look || !m?.shot) return;
		const s = m.wall ? rescaleShot(m.shot, m.wall, { W: v.dims.W, H: v.dims.H }) : m.shot;
		if (Number.isFinite(m.duration) && m.duration > 0) look.pathDuration = m.duration;
		this.commit(s);
		this.clearSel();
		v.setShot(s);
		this.seek(0);
	}

	/** La personne a fini de bouger la caméra (vue de gauche) : clé auto, ou « caméra hors trajet ». */
	settled() {
		const v = this.viewer;
		if (!this.on || this.playing || !v) return;
		const cur = evalShot(this.shot, this.u());
		if (cur && samePose(v.getPose(), cur)) return;
		if (this.auto) this.addKey();
		else this.moved = true;
	}
}
