/**
 * Finitions d'un objet en métal (kit 0.17.0) : tôles brutes, polies, oxydées, peintes. Catalogue PUR (sans three.js) :
 * l'outil normalise ses réglages et dessine ses pastilles sans charger la 3D. Les matières se font avec `metal.js`.
 *
 * `metal` / `rough` : métal et rugosité ; `map` : relief et taches dessinés par `metal.js` ; `tint` : à teinter ;
 * `sw` : pastille (CSS). Les libellés sont ceux de l'outil (par l'id).
 */
export const SKINS = [
	{ id: 'inox-brosse', color: '#cfd2d5', metal: 1, rough: 0.34, map: 'brush', aniso: 0.55, sw: 'repeating-linear-gradient(90deg, #aeb2b6 0 1px, #d9dcdf 1px 3px, #c3c7ca 3px 4px)' },
	{ id: 'inox-poli', color: '#e2e5e8', metal: 1, rough: 0.07, sw: 'linear-gradient(135deg, #fff 0 18%, #6f757b 34%, #eef0f2 52%, #8a9096 70%, #fff)' },
	{ id: 'acier-brut', color: '#74777b', metal: 1, rough: 0.5, map: 'mill', sw: 'linear-gradient(135deg, #8b8e92, #55585c 60%, #6d7074)' },
	{ id: 'acier-bleui', color: '#39465e', metal: 1, rough: 0.3, map: 'mill', sw: 'linear-gradient(135deg, #6f7fa3, #26304a 55%, #4b3b4f)' },
	{ id: 'galva', color: '#b7bbbf', metal: 1, rough: 0.42, map: 'spangle', sw: 'conic-gradient(#c9cdd0, #9ba0a4, #d6d9dc, #a9aeb2, #c2c6c9, #959a9e, #c9cdd0)' },
	{ id: 'alu', color: '#dadde0', metal: 1, rough: 0.36, map: 'brush', aniso: 0.4, sw: 'linear-gradient(135deg, #f0f2f4, #b9bdc1)' },
	{ id: 'corten', color: '#ad9b90', metal: 0.15, rough: 0.9, map: 'rust', sw: 'radial-gradient(circle at 30% 30%, #b8622f, #7a3a1c 60%, #94491f)' },
	{ id: 'laiton', color: '#d8ae52', metal: 1, rough: 0.24, map: 'brush', aniso: 0.35, sw: 'linear-gradient(135deg, #f4dc94, #a97c26)' },
	{ id: 'cuivre', color: '#d5835e', metal: 1, rough: 0.24, map: 'brush', aniso: 0.35, sw: 'linear-gradient(135deg, #f3b495, #97482a)' },
	{ id: 'patine', color: '#ffffff', metal: 0.35, rough: 0.8, map: 'patina', sw: 'radial-gradient(circle at 65% 35%, #6fb7a0 0 38%, #4f8c7c 55%, #7a4f36 78%)' },
	{ id: 'bronze', color: '#8d6239', metal: 1, rough: 0.34, map: 'mill', sw: 'linear-gradient(135deg, #b98a5a, #55371c)' },
	{ id: 'or', color: '#f2c35c', metal: 1, rough: 0.13, sw: 'linear-gradient(135deg, #fff0b8, #c48a1d 60%, #ffe08a)' },
	{ id: 'peint-mat', color: '#ffffff', metal: 0, rough: 0.78, tint: true, sw: null },
	{ id: 'peint-satin', color: '#ffffff', metal: 0, rough: 0.42, tint: true, sw: null },
	{ id: 'laque', color: '#ffffff', metal: 0, rough: 0.4, coat: 1, tint: true, sw: null }
];
export const skinOf = (id) => SKINS.find((s) => s.id === id) ?? null;
/** Couleurs proposées pour une finition à teinter. */
export const SKIN_COLORS = ['#1d1d1f', '#f1eee8', '#c4321f', '#e8a317', '#1f4fd8', '#2f6b4f', '#d86f9a', '#6b6862'];
