// Entrée navigateur / composants. Le serveur a la sienne (`@prinsc/prins-kit/server`),
// pour qu'un `+server.js` ne tire jamais de composant Svelte.
export { tooltip, tooltip as tip } from './tooltip.js';
export { KOFI_URL, KOFI_BLUE } from './support.js';
export { TOOLS, SWITCHER_TEXT, pick, toolById, toolHref } from './tools.js';
export { default as SupportCard } from './SupportCard.svelte';
export { default as KofiCup } from './KofiCup.svelte';
export { default as ToolSwitcher } from './ToolSwitcher.svelte';
export { default as BlondelLogo } from './BlondelLogo.svelte';
// tracés et couleurs du logo de Blondel (GÉNÉRÉS par blondel/docs/logo/kit/build.py) : page /marque de Blondel
export { BLONDEL_METRICS, BLONDEL_SYMBOL, BLONDEL_WORDMARK, BLONDEL_WORD, BLONDEL_COLORS } from './blondel-brand.js';
// Briques d'interface communes (origine : SlatShape, la plus aboutie ; kit 0.6.0). Textes en props,
// jetons --kit-* seulement.
export { motion, motionMs, pop, veil, cascade, fold } from './ui/motion.js';
// animations au défilement des pages du site (accueils de SlatShape et de Blondel)
export { reveal, revealAll, scrub } from './ui/scrollFx.js';
export { default as Seg } from './ui/Seg.svelte';
export { default as Switch } from './ui/Switch.svelte';
export { default as Check } from './ui/Check.svelte';
export { default as NumField } from './ui/NumField.svelte';
export { default as Help } from './ui/Help.svelte';
export { default as Split } from './ui/Split.svelte';
export { default as LoadBar } from './ui/LoadBar.svelte';
// kit 0.7.0 : menus, fenêtres, listes, étapes, chiffres qui roulent (SlatShape → kit, sans copie)
export { portal } from './ui/portal.js';
export { default as Modal } from './ui/Modal.svelte';
export { default as Window } from './ui/Window.svelte';
export { default as Menu } from './ui/Menu.svelte';
export { default as Select } from './ui/Select.svelte';
export { default as LangMenu } from './ui/LangMenu.svelte';
export { default as Flag } from './ui/Flag.svelte';
export { default as Section } from './ui/Section.svelte';
export { default as SlotNumber } from './ui/SlotNumber.svelte';
export { default as SlotText } from './ui/SlotText.svelte';
export { default as ProMark } from './ui/ProMark.svelte';
export { default as TipNote } from './ui/TipNote.svelte';
export { default as DesktopOnly } from './ui/DesktopOnly.svelte';
// kit 0.15.0 : flou progressif du bas de l'écran des sites (SlatShape → kit), symbole en isométrie qui se dessine
// (fenêtres Pro de SlatShape et de Blondel), côté d'ouverture d'un menu qui reste dans l'écran
export { default as BottomBlur } from './ui/BottomBlur.svelte';
export { default as IsoMark } from './ui/IsoMark.svelte';
export { isoExtrude, isoPoint, arcPoints } from './ui/isoMark.js';
export { sideFor, sideOf } from './ui/fit.js';
// kit 0.11.0 : découpe (SlatShape → kit) : écran Matières et son bouton, pastilles et photos des matières, plaques
// imbriquées. Le simulateur d'usinage a sa propre entrée (`@prinsc/prins-kit/sim`, il demande `three`).
export { default as MaterialPicker } from './ui/MaterialPicker.svelte';
export { default as MaterialButton } from './ui/MaterialButton.svelte';
export { default as NestSheets } from './ui/NestSheets.svelte';
export { default as StockPanel } from './ui/StockPanel.svelte';
// kit 0.17.0 : panneau « Chutes » de la vue des plaques et guide par étapes (SlatShape → kit), repris par Origami
export { default as OffcutPanel } from './ui/OffcutPanel.svelte';
export { default as Tour } from './ui/Tour.svelte';
export { swatch, swatchTones } from './ui/swatches.js';
export { materialPhoto } from './ui/materialPhotos.js';
// kit 0.12.0 : le reste de la vue « Plaques » et de l'onglet « Coût », écrit deux fois jusque-là
export { default as PlayBar } from './ui/PlayBar.svelte';
export { default as ToolRow } from './ui/ToolRow.svelte';
export { default as PartsApart } from './ui/PartsApart.svelte';
export { default as PriceTable } from './ui/PriceTable.svelte';
export { default as LockVeil } from './ui/LockVeil.svelte';
// kit 0.13.0 : le cadre d'un éditeur : barre des vues (en bas) et bords des panneaux de côté
export { default as ViewDock } from './ui/ViewDock.svelte';
export { default as SurfaceTiles } from './ui/SurfaceTiles.svelte';
// Studio vidéo (timeline à clés), « Mes mouvements » : ceux de SlatShape, repris par Blondel (2026-12-17)
export { default as ShotTimeline } from './ui/ShotTimeline.svelte';
export { ShotStudio, TL_H, FPS } from './ui/shotStudio.svelte.js';
export { createShotLibrary } from './ui/shotLibrary.js';
export { default as EditorBar } from './ui/EditorBar.svelte';
export { default as CamGrid } from './ui/CamGrid.svelte';
export { default as CamGridPick } from './ui/CamGridPick.svelte';
export { CAM_GRIDS, camGridShapes } from './ui/camGrid.js';

export { default as PanelEdge } from './ui/PanelEdge.svelte';
