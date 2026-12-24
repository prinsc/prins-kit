// Mise en scène d'une vue 3D (kit 0.17.0) : `@prinsc/prins-kit/stage`. Entrée à part, comme `/sim` : elle demande `three`
// (vue Plateau) et, pour exporter une vidéo par mouvement, `fflate` ; les vidéos, `mp4-muxer`.
// Le moteur (sans composant) : `@prinsc/prins-kit/three/{look,stage,film,metal,skins,objectMoves}`.
export { default as StageStudio } from '../ui/StageStudio.svelte';
export { default as SceneCard } from '../ui/SceneCard.svelte';
export { default as VideoCard } from '../ui/VideoCard.svelte';
export { default as PhotoBar } from '../ui/PhotoBar.svelte';
export { PhotoStudio } from '../ui/photoStudio.svelte.js';
export { createPhotoStore } from '../ui/photos.js';
export { PHOTO_FORMATS, MAX_PHOTOS, formatOf, formatKey, frameIn, boxOf, viewOffset, photoFile, studioMargins } from '../ui/photoFormats.js';
