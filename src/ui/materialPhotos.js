/**
 * Photos des matières (plaques détourées, WebP transparent 800 × 600) pour l'écran Matières : `materialPhoto(id)` =
 * adresse de l'image, ou null (la pastille de la finition la remplace). Chargées à l'affichage ; images et crédits dans
 * `assets/materials/`. Un import par image, PAS `import.meta.glob` : une fois le kit installé, Vite le saute
 * (`node_modules`) ou le résout depuis `.vite/deps` - plus aucune photo. Origine : SlatShape, kit 0.11.0.
 */
import m_3plis from '../assets/materials/3plis.webp';
import m_acier from '../assets/materials/acier.webp';
import m_acm from '../assets/materials/acm.webp';
import m_agglo from '../assets/materials/agglo.webp';
import m_alu from '../assets/materials/alu.webp';
import m_bambou from '../assets/materials/bambou.webp';
import m_chene from '../assets/materials/chene.webp';
import m_corten from '../assets/materials/corten.webp';
import m_cp_bouleau from '../assets/materials/cp-bouleau.webp';
import m_cp_fr from '../assets/materials/cp-fr.webp';
import m_cp_marine from '../assets/materials/cp-marine.webp';
import m_cp_okoume from '../assets/materials/cp-okoume.webp';
import m_cp_peuplier from '../assets/materials/cp-peuplier.webp';
import m_cp_pin from '../assets/materials/cp-pin.webp';
import m_cuivre from '../assets/materials/cuivre.webp';
import m_feutre from '../assets/materials/feutre.webp';
import m_fibrociment from '../assets/materials/fibrociment.webp';
import m_frene from '../assets/materials/frene.webp';
import m_galva from '../assets/materials/galva.webp';
import m_hetre from '../assets/materials/hetre.webp';
import m_hpl from '../assets/materials/hpl.webp';
import m_hpl_fr from '../assets/materials/hpl-fr.webp';
import m_inox from '../assets/materials/inox.webp';
import m_laiton from '../assets/materials/laiton.webp';
import m_liege from '../assets/materials/liege.webp';
import m_mdf from '../assets/materials/mdf.webp';
import m_mdf_color from '../assets/materials/mdf-color.webp';
import m_mdf_fr from '../assets/materials/mdf-fr.webp';
import m_mdf_light from '../assets/materials/mdf-light.webp';
import m_mdf_mela from '../assets/materials/mdf-mela.webp';
import m_mdf_mr from '../assets/materials/mdf-mr.webp';
import m_noyer from '../assets/materials/noyer.webp';
import m_osb from '../assets/materials/osb.webp';
import m_pc from '../assets/materials/pc.webp';
import m_pehd from '../assets/materials/pehd.webp';
import m_pin from '../assets/materials/pin.webp';
import m_pmma from '../assets/materials/pmma.webp';
import m_pvc from '../assets/materials/pvc.webp';
import m_solid from '../assets/materials/solid.webp';

const BY_ID = {
	'3plis': m_3plis,
	acier: m_acier,
	acm: m_acm,
	agglo: m_agglo,
	alu: m_alu,
	bambou: m_bambou,
	chene: m_chene,
	corten: m_corten,
	'cp-bouleau': m_cp_bouleau,
	'cp-fr': m_cp_fr,
	'cp-marine': m_cp_marine,
	'cp-okoume': m_cp_okoume,
	'cp-peuplier': m_cp_peuplier,
	'cp-pin': m_cp_pin,
	cuivre: m_cuivre,
	feutre: m_feutre,
	fibrociment: m_fibrociment,
	frene: m_frene,
	galva: m_galva,
	hetre: m_hetre,
	hpl: m_hpl,
	'hpl-fr': m_hpl_fr,
	inox: m_inox,
	laiton: m_laiton,
	liege: m_liege,
	mdf: m_mdf,
	'mdf-color': m_mdf_color,
	'mdf-fr': m_mdf_fr,
	'mdf-light': m_mdf_light,
	'mdf-mela': m_mdf_mela,
	'mdf-mr': m_mdf_mr,
	noyer: m_noyer,
	osb: m_osb,
	pc: m_pc,
	pehd: m_pehd,
	pin: m_pin,
	pmma: m_pmma,
	pvc: m_pvc,
	solid: m_solid
};

export const materialPhoto = (id) => BY_ID[id] ?? null;
