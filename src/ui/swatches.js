/**
 * Pastilles CSS des finitions 3D (barre Scène, écran Matières quand la photo manque) : un dégradé
 * qui évoque le veinage du bois ou le reflet du métal. Pur. Origine : SlatShape (`swatches.js`), kit 0.11.0.
 */
const SW = {
	noir: ['#1d1d1f', '#2a2a2d', '#18181a'],
	blanc: ['#e7e3dc', '#f4f1ec', '#dfdad2'],
	mdf: ['#a98260', '#c49b74', '#9e7957'],
	anthracite: ['#3e4044', '#52555a', '#38393d'],
	terracotta: ['#a8573a', '#c06a48', '#9c5034'],
	sauge: ['#808e79', '#97a590', '#77846f'],
	chene: ['#c99d6c', '#e2bf8f', '#b98b5c'],
	noyer: ['#5b3a26', '#7d5338', '#4a2e1e'],
	bouleau: ['#e4cfa6', '#f3e3c3', '#d9c094'],
	okoume: ['#c98a68', '#e0a888', '#b97a5a'],
	pin: ['#e8c88e', '#f6dfae', '#d9b57a'],
	douglas: ['#c98f5e', '#e3b184', '#b87d4e'],
	hetre: ['#d9a98a', '#ecc4a8', '#c9967a'],
	frene: ['#eadbc0', '#f7ecd8', '#dccaa8'],
	bambou: ['#dcc07a', '#efd89a', '#cdb068'],
	osb: ['#b98d52', '#d8b47a', '#a77c45', 'osb'],
	agglo: ['#b89a74', '#cfb592', '#a88a66', 'osb'],
	liege: ['#9a6a40', '#b5845a', '#8a5c36', 'osb'],
	fibrociment: ['#85867f', '#9d9e98', '#7a7b75'],
	feutre: ['#606266', '#727478', '#5a5c60'],
	acier: ['#45484c', '#8d9196', '#3d4044', 'metal'],
	galva: ['#8e9297', '#d0d4d8', '#878b90', 'metal'],
	inox: ['#a9adb2', '#eef0f2', '#a0a4a9', 'metal'],
	corten: ['#6e3218', '#a4552e', '#7a3a1c'],
	alu: ['#b8bcc0', '#f2f4f6', '#b0b4b8', 'metal'],
	laiton: ['#a67f2c', '#ecd08a', '#9c7626', 'metal'],
	cuivre: ['#a3593a', '#e6a183', '#985034', 'metal']
};

/** Les trois teintes d'une finition (claire au milieu) et son genre ('metal', 'osb') : textures 3D, aperçus. */
export const swatchTones = (id) => SW[id] ?? null;

/** Fond CSS d'une finition (null : la couleur unie de la finition suffit). */
export function swatch(id) {
	const s = SW[id];
	if (!s) return null;
	const [a, b, c, kind] = s;
	if (kind === 'metal') return `linear-gradient(135deg, ${a} 0%, ${b} 38%, ${a} 52%, ${b} 70%, ${c} 100%)`;
	if (kind === 'osb') return `radial-gradient(circle at 30% 35%, ${b} 0 18%, transparent 19%), radial-gradient(circle at 70% 60%, ${c} 0 22%, transparent 23%), linear-gradient(100deg, ${a}, ${b} 45%, ${c})`;
	return `linear-gradient(100deg, ${a}, ${b} 40%, ${c})`;
}
