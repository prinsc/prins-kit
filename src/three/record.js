/**
 * Vidéo SANS À-COUPS (SlatShape, 2026-11-18 : « quand j'exporte la vidéo, il y a des freeze » ; passée dans le kit le
 * 2026-12-17). Chaque image est rendue à SON instant (t = i / fps), hors temps réel, puis encodée par WebCodecs (H.264,
 * sinon VP9 ou AV1) dans un MP4 (`mp4-muxer`, chargé à la demande : dépendance de l'outil). Une image lente rallonge
 * l'export, jamais la vidéo. Sans WebCodecs : `liveRecorder` (MediaRecorder, en temps réel).
 *
 * Le rendu de chaque image (pose de la caméra, post-traitement, taille du canevas) reste au viewer de l'outil :
 *   const codec = await pickCodec(w, h, fps);
 *   const enc = await videoEncoder({ width: w, height: h, fps, codec });
 *   try { for (i…) { draw(i); await enc.add(canvas, i); } return await enc.finish(); } finally { enc.close(); }
 */

/** Codec vidéo que le navigateur sait encoder (WebCodecs) : `{ mux, codec }` (H.264, sinon VP9, sinon AV1), ou null. */
export async function pickCodec(width, height, fps, bitrate = 16_000_000) {
	if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
	for (const [mux, codec] of [
		['avc', 'avc1.640028'],
		['vp9', 'vp09.00.40.08'],
		['av1', 'av01.0.08M.08']
	]) {
		try {
			const r = await VideoEncoder.isConfigSupported({ codec, width, height, bitrate, framerate: fps });
			if (r.supported) return { mux, codec };
		} catch {
			/* codec inconnu */
		}
	}
	return null;
}

/**
 * Encodeur MP4 image par image. `add(canvas, i)` encode l'image `i` (une image clé toutes les 2 s) et attend que la
 * file d'encodage redescende (6 images au plus : la page respire) ; `finish()` → Blob `video/mp4` ; `close()` toujours.
 */
export async function videoEncoder({ width, height, fps = 30, codec, bitrate = 16_000_000 }) {
	const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
	const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: codec.mux, width, height, frameRate: fps }, fastStart: 'in-memory' });
	let failed = null;
	const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => (failed = e) });
	enc.configure({ codec: codec.codec, width, height, bitrate, framerate: fps });
	return {
		async add(canvas, i) {
			if (failed) throw failed;
			const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
			enc.encode(frame, { keyFrame: i % (fps * 2) === 0 });
			frame.close();
			while (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4));
			await new Promise((r) => setTimeout(r, 0));
		},
		async finish() {
			await enc.flush();
			if (failed) throw failed;
			muxer.finalize();
			return new Blob([muxer.target.buffer], { type: 'video/mp4' });
		},
		close() {
			if (enc.state !== 'closed') enc.close();
		}
	};
}

/** Type que MediaRecorder sait écrire (MP4 d'abord), ou null. */
export function liveType() {
	const types = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
	return types.find((t) => globalThis.MediaRecorder?.isTypeSupported?.(t)) ?? null;
}

/** Erreur « annulé » (bouton Annuler du voile d'enregistrement) : `e.cancelled`. */
export const cancelled = () => Object.assign(new Error('cancel'), { cancelled: true });
