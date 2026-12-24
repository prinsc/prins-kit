/**
 * Le film d'une vue 3D (kit 0.17.0 ; moteur de Blondel, 2026-12-17) : la caméra suit des mouvements à la suite (fondu de
 * l'un à l'autre, « filmé au téléphone »), en direct (essai, Présenter) ou image par image (vidéo MP4). PUR sauf `record` :
 * ne connaît ni three.js ni la scène ; l'outil lui donne ses poses et reçoit celle à poser.
 *
 *   const film = createFilm({ pose: (id, u) => ({ p, q, f }), current: () => pose, apply: (pose, info) => {} });
 *   film.play({ segs: [{ id, d }], loop, hand, seed, onEnd, onSegment });   film.step(performance.now())   film.stop()
 *   const blob = await film.record({ segs, format, canvas, begin, draw, end, onProgress });
 *
 * `apply(pose, { id, u, T })` : pose `{ p, q, f, rot }` (`rot` = la main du téléphone [lacet, tangage, roulis]), et le
 * mouvement en cours avec son avancement : une vue peut animer son sujet en même temps (une sculpture qui s'assemble).
 */
import { tourAt, tourBlend, tourTotal } from './tour.js';
import { handFor, humanizeBlend } from './handheld.js';
import { videoFormat } from './videoFormat.js';
import { pickCodec, videoEncoder, cancelled } from './record.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const clean = (segs) => (segs ?? []).map((s) => ({ id: s.id, d: Math.max(1, +s.d || 8) }));

export function createFilm({ pose, current, apply }) {
	let film = null; // { segs, loop, t0, from, hand, seed, onEnd, onSegment, seg }
	let recording = false;
	let stopRec = false;

	/** Pose à l'instant `T` : le mouvement, fondu depuis la fin du précédent (1,5 s au plus). */
	function tourPose(f, T) {
		const at = tourAt(f.segs, T, f.loop);
		const seg = f.segs[at.i];
		const lap = Math.floor(T / Math.max(1e-6, tourTotal(f.segs)));
		const prev = at.i > 0 ? f.segs[at.i - 1] : f.loop && lap > 0 ? f.segs.at(-1) : null;
		const from = prev ? (pose(prev.id, 1) ?? current()) : f.from;
		const to = pose(seg.id, at.t) ?? current();
		const b = tourBlend(seg.d);
		const k = from && at.t < b ? ease(at.t / b) : 1;
		return { pose: k < 1 ? { p: mix3(from.p, to.p, k), q: mix3(from.q, to.q, k), f: from.f + (to.f - from.f) * k } : to, at, seg, prev };
	}
	/** Ce que la caméra filme à l'instant `T` (s) : trajet, fondu, puis la main du téléphone. */
	function poseAt(f, T) {
		const { at, seg, prev, pose: base } = tourPose(f, T);
		const b = handFor(f.hand, seg.id);
		const a = prev ? handFor(f.hand, prev.id) : b;
		const info = { id: seg.id, u: at.t, i: at.i, T };
		if (!(a > 0) && !(b > 0)) return { pose: base, info };
		const bl = tourBlend(seg.d);
		const s = prev && at.t < bl ? ease(at.t / bl) : 1;
		return { pose: humanizeBlend((t) => tourPose(f, t).pose, T, { a, b, s, seed: f.seed, duration: f.loop ? Infinity : tourTotal(f.segs) }), info };
	}
	const put = (f, T) => {
		const r = poseAt(f, T);
		apply(r.pose, r.info);
		return r;
	};

	/** Joue les mouvements ; part d'où est la caméra (`cut` : directement sur le premier). */
	function play({ segs, loop = false, cut = false, hand = {}, seed = 1, onEnd = () => {}, onSegment = () => {} }) {
		const list = clean(segs);
		if (!list.length) return false;
		stop(false);
		film = { segs: list, loop, t0: performance.now(), from: cut ? null : current(), hand, seed, onEnd, onSegment, seg: -1 };
		return true;
	}
	function stop(ended = false) {
		const f = film;
		if (!f || recording) return;
		film = null;
		f.onEnd(ended);
	}
	/** Une image de l'essai (à chaque tour de la boucle de dessin). Rend vrai si la caméra a bougé. */
	function step(now) {
		const f = film;
		if (!f || recording) return false;
		const T = Math.max(0, (now - f.t0) / 1000);
		const total = tourTotal(f.segs);
		if (!f.loop && T >= total) {
			put(f, total);
			stop(true);
			return true;
		}
		const { info } = put(f, T);
		if (info.i !== f.seg) {
			f.seg = info.i;
			f.onSegment(info.id, info.i);
		}
		return true;
	}
	/** Passe au mouvement suivant (présentation). */
	function next() {
		const f = film;
		if (!f) return;
		const total = tourTotal(f.segs);
		const T = (performance.now() - f.t0) / 1000;
		const at = tourAt(f.segs, T, f.loop);
		const left = f.segs[at.i].d * (1 - at.t);
		if (!f.loop && T + left >= total) return stop(true);
		f.t0 -= left * 1000;
	}

	/**
	 * Vidéo MP4 : chaque image rendue à SON instant, hors temps réel. `begin(w, h)` met la vue à la taille du format,
	 * `draw(T)` la dessine dans `canvas`, `end()` la remet (toujours appelé). Erreur `codec` si le navigateur ne sait pas
	 * encoder, `cancelled` si on annule. `fps` : 30.
	 */
	async function record({ segs, format = '16:9', fps = 30, hand = {}, seed = 1, canvas, begin = () => {}, draw = () => {}, end = () => {}, onProgress = () => {} }) {
		const list = clean(segs);
		if (!list.length) throw new Error('empty');
		if (recording) throw new Error('busy');
		const F = videoFormat(format);
		const codec = await pickCodec(F.width, F.height, fps);
		if (!codec) throw Object.assign(new Error('codec'), { codec: true });
		stop(false);
		recording = true;
		stopRec = false;
		let enc = null;
		try {
			await begin(F.width, F.height);
			film = { segs: list, loop: false, t0: 0, from: null, hand, seed, onEnd: () => {}, onSegment: () => {}, seg: -1 };
			enc = await videoEncoder({ width: F.width, height: F.height, fps, codec });
			const total = tourTotal(list);
			const n = Math.max(2, Math.round(total * fps));
			for (let i = 0; i < n; i++) {
				if (stopRec) throw cancelled();
				const T = (i / (n - 1)) * total;
				put(film, T);
				draw(T);
				await enc.add(canvas, i);
				onProgress((i + 1) / n);
			}
			return await enc.finish();
		} finally {
			enc?.close();
			film = null;
			recording = false;
			await end();
		}
	}

	return {
		play,
		stop: () => stop(false),
		step,
		next,
		record,
		cancel: () => (stopRec = true),
		poseAt: (T) => (film ? poseAt(film, T) : null),
		get active() {
			return !!film;
		},
		get recording() {
			return recording;
		}
	};
}
