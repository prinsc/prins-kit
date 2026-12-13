# Roadbook de l'UI commune (2026-12-09)

Demande d'Eléazar (2026-12-09) :
- « Les menus, ça doit être des fenêtres à part, exactement comme sur SlatShape ! Le menu des langues pareil, il
  faut le drapeau COMME sur SlatShape ! »
- « J'ai un nouveau projet (FacetShape) qui devra utiliser au maximum les composants de Blondel et SlatShape. »
- Plus tôt le même jour : « c'est SlatShape qui a la vérité, il doit faire passer le fonctionnement dans prins-kit, et
  Blondel et gen-schema doivent le récupérer ».

## Règles
- **SlatShape = la référence visuelle et de comportement. Le kit = la seule source du code.** Un composant générique
  (pas propre aux lamelles, aux escaliers, aux schémas ni aux plaques) vit dans le kit. Les outils l'importent ou
  l'enveloppent (textes traduits, préférences, icônes métier). Jamais de copie locale qui divergerait.
- Le kit ne contient aucune traduction : les textes arrivent en props, et il ne lit que des jetons `--kit-*`.
- Chaque outil pose `data-kit-root` sur sa racine (cible de `portal`) et branche `motion.enabled` sur sa préférence
  « animations ».
- **Pas d'attribut `title=` natif** sur un bouton ou un lien, partout : `use:tooltip={…}`.
- **Pro = `ProMark` du kit (paillettes), jamais « PRO » écrit**, et seulement là où la personne n'a PAS la fonction ;
  un abonné ne voit AUCUNE marque (ni étincelle, ni anneau gratuit, ni légende). Les pages marketing (`/pro`,
  `/fonctionnalites`) gardent leurs marques.
- Méthode pour chaque composant déplacé :
  1. Partir de la version SlatShape et convertir ses jetons en `--kit-*`.
  2. Mettre les textes en props et l'exporter dans `src/index.js`.
  3. Inscrire une ligne dans `CHANGELOG.md`.
  4. Lancer `npm pack`, puis `npm i --no-save ../prins-kit/prinsc-prins-kit-<v>.tgz` dans CHAQUE outil.
  5. Relancer les serveurs de dev avec `vite dev --force`, sinon erreur 500 (« X is not exported »).
  6. Dans chaque outil : tests, build, puis capture comparée à SlatShape.
- **Publier le kit (tag `v*`) = toujours demander à Eléazar.** Aucun outil n'est déployé avec un kit non publié.

## Les consommateurs
| Outil | Kit | Langues | État |
|---|---|---|---|
| SlatShape (`../slatshape`) | 0.13.0 | fr en nl es ru sw | référence ; ses copies sont déjà supprimées (Check, Switch, Seg, LoadBar, Select, SlotNumber) |
| Blondel (`../blondel`) | 0.13.0 | fr nl en de es it pt(-BR) | étapes, infobulle, Menu, LangMenu, Modal (fenêtre Pro) |
| gen-schema (`../gen-schema`) | 0.7.0 local | fr nl en | infobulle, Menu, LangMenu, Modal, Select |
| Origami (`../origami`, ex-FacetShape) | **0.5.0** | fr en | **copies** de SlatShape (TopBar, Section, NumField, Seg, Select, Switch, Check, Help, Split, FpsMeter, LoadBar, HistoryMenu, SettingsModal, Flag, Eye, tooltip, motion) ; absent du registre `TOOLS` |

## Inventaire : d'où vient chaque brique
Légende : ✅ dans le kit · 🟡 encore dans SlatShape (à déplacer) · ✗ l'outil n'en a pas · 📋 copie locale à remplacer.

| Brique | Kit | SlatShape | Blondel | gen-schema | Origami |
|---|---|---|---|---|---|
| Infobulle (bulle qui glisse), `pop` / `veil` / `motionMs`, `portal` | ✅ | kit | kit | kit | 📋 |
| `Modal` (petite fenêtre) | ✅ | 🟡 chaque fenêtre a sa coquille | ProModal | Modal | 📋 SettingsModal |
| **`Window` (grande fenêtre à volets : liste à gauche, détail à droite)** | ✗ | 🟡 ExportPanel, MaterialPanel, StockPanel, ModelPanel, SellModal | ✗ (ExportMenu = menu déroulant) | ✗ | 📋 ExportPanel |
| `Menu` (déroulant) | ✅ | 🟡 AccountMenu | AccountMenu | AccountMenu | — |
| `LangMenu` | ✅ | kit | kit, **sans drapeau** | kit, **sans drapeau** | — |
| **`Flag`** (drapeaux SVG) | ✗ | 🟡 6 langues | ✗ | ✗ | 📋 |
| `HistoryMenu` (historique nommé) | ✗ | 🟡 | ✗ (annuler / rétablir seuls) | ✗ | 📋 |
| `SettingsModal` (interface, animations, raccourcis) | ✗ | 🟡 + `shortcuts.js` | ✗ | SettingsPanel + KeybindsPanel | 📋 |
| `Section`, `NumField`, `Seg`, `Switch`, `Check`, `Select`, `Help`, `Split`, `LoadBar`, `SlotNumber`, `SlotText` | ✅ | kit | kit (Section, NumField, Help) | Select | 📋 |
| `Eye` (voir dans la 3D) | ✗ | 🟡 | ✗ | ✗ | 📋 |
| `FpsMeter` | ✗ | 🟡 | ✗ | ✗ | 📋 |
| `LockVeil` (écran Pro flouté) | ✅ | kit | kit | ✗ | ✗ |
| Découpe : `MaterialPicker`, `MaterialButton`, `NestSheets`, `StockPanel`, `GcodeSim`, `PlayBar`, `ToolRow`, `PartsApart`, `PriceTable` | ✅ | kit | kit | ✗ | 📋 SheetsView (sa vue reste à lui) |
| `ViewDock` (barre des vues + boutons des panneaux), `PanelEdge` (bord de panneau) | ✅ | kit | kit | ✗ | 📋 |
| `Tour` (tutoriel par étapes) | ✗ | 🟡 (repris de gen-schema) | copie | copie | TutorialPanel |
| `TopBar` (logo, contexte, actions, langue, Ko-fi, outils, thème, compte) | ✗ | 🟡 | TopBar maison | barres maison | 📋 |
| `DesktopOnly`, `ProMark`, `TipNote` | ✅ | kit | DesktopOnly | ✗ | ✗ |
| Fenêtre Pro (Gate / Offer / ProModal) : même grammaire | ✗ | 🟡 GateModal, OfferModal | ProModal | ✗ | ✗ (pas encore de Pro) |
| Nuage du compte (`CloudMark`, fusion des projets) | ✗ | ? | 🟡 | 🟡 | ✗ |
| Bandeau cookies (`ConsentBanner`) | ✗ | 🟡 | ✗ | ✗ | ✗ |
| 3D : prises de vue, vidéo image par image, timeline, HDRI / textures, rendu crayon | ✗ | 🟡 `lib/three` | ✗ | ✗ | ✗ |

## Étapes (dans l'ordre recommandé)

### K0 - Publier 0.7.0 (en attente de l'accord d'Eléazar)
Tag `v0.7.0`, puis `npm i @prinsc/prins-kit@0.7.0` dans SlatShape, Blondel et gen-schema, tests, build, commits.
Débloque le déploiement des trois outils.

### K1 - Barre du haut identique partout (kit 0.8)
Fait le 2026-12-09 (dans 0.7.0 local) : `Flag` + drapeaux par défaut dans `LangMenu`.
- **`Flag` dans le kit**. Toutes les langues des outils : fr, en, nl, es, ru, sw, de, it, pt (drapeau du **Brésil** :
  les textes portugais de Blondel sont en pt-BR). `LangMenu` montre le drapeau **par défaut**, comme SlatShape (bouton
  et liste). Le `Flag` de SlatShape et celui d'Origami disparaissent.
- **`HistoryMenu`** dans le kit (étapes nommées : ce qui a changé, avant → après ; saut à une étape). Blondel le
  branche sur son historique (`undo` / `redo` de `store.svelte.js`, à doter de libellés). gen-schema ensuite.
- **`TopBar`** commune (coquille à snippets : marque, contexte, actions) : SlatShape, Blondel, Origami, puis
  gen-schema.
- `AccountMenu` : une seule version (le kit a `Menu` ; mettre la coquille commune dans le kit, l'URL du studio en
  prop).

### K2 - Les menus deviennent des fenêtres (kit 0.9)
Fait le 2026-12-09 (dans 0.7.0 local) : `Window` ; Exporter de SlatShape dessus ; Exporter de Blondel (remplace
`ExportMenu`). Reste : les autres fenêtres de SlatShape, Partager et Paramètres de Blondel, gen-schema.
- **`Window`** dans le kit : la grammaire d'ExportPanel / MaterialPanel de SlatShape. Voile, grande boîte, liste à
  gauche par familles avec la pastille qui glisse d'un choix à l'autre, détail et réglages à droite, pied d'actions
  (bouton principal, ligne de résumé), Échap, focus, portail.
- SlatShape passe ExportPanel, MaterialPanel, StockPanel, ModelPanel et SellModal sur `Window`, et ShareModal,
  SettingsModal, GateModal et OfferModal sur `Modal`. Aucun changement visible : c'est le test.
- **Blondel** :
  - fenêtre **Exporter** à la place d'`ExportMenu`, avec les familles Atelier, Présentation et Projet, les réglages
    CNC dans l'UI, et le nombre de feuilles des gabarits (V2 de `../blondel/ROADBOOK-V2.md`) ;
  - fenêtre **Partager** (lien de partage + lien client) ;
  - fenêtre **Paramètres** (interface, animations, raccourcis).
- **gen-schema** : SettingsPanel, KeybindsPanel et les fenêtres Feedback / Lead passent sur `Modal` / `Window`.
- **`SettingsModal`** commune : interface (un seul menu ouvert, animations) et raccourcis modifiables. La liste des
  raccourcis est fournie par l'outil.
- Fenêtre Pro commune (coquille de GateModal / OfferModal / ProModal ; textes, prix et liens en props).

### Découpe commune (kit 0.11 et 0.12, 2026-12-13) : fait
Matières (écran, bouton, photos, table), panneaux imbriqués, stock, simulation, prix d'achat, écran Pro flouté : une
seule version, dans le kit. SlatShape et Blondel dessus, sans copie ; moteur de SlatShape compris (`geometry`,
`offset`, `nesting`, `dxf`, `gcode`, `cam`, relecture). Vérifié : les fichiers de découpe de SlatShape sont identiques
au bit près avant et après. Reste local : l'outil « Chutes » de la vue Plaques (SlatShape seul s'en sert).

### K3 - Coquille de l'éditeur (kit 0.10)
`Eye`, `FpsMeter`, `Tour` (une seule version pour quatre outils), barre d'état (FPS, chargements), panneau de droite
redimensionnable (`Split`), dock d'onglets de vue en bas au centre. Blondel : c'est la V1 de son roadbook.

### K4 - Origami sur le kit
Passer Origami de 0.5 à la dernière version publiée et supprimer toutes ses copies (voir l'inventaire). L'ajouter
au registre `TOOLS` (`ToolSwitcher`, cf. son `TODO.md`). Ses parties propres (PlateView, VertexBar, InspectBar,
SheetsView) restent chez lui. Peut démarrer dès K1 pour les briques déjà dans le kit.

### K5 - 3D commune (`@prinsc/prins-kit/three`)
Note du 2026-12-09 : Blondel a reçu le comportement de caméra de SlatShape (pivot sous le pointeur, zoom vers la surface,
amorti) dans `blondel/src/routes/lib/camera-rig.js`, sur SON gréement (le plan ⇄ 3D empêche OrbitControls : azimut
libre à la verticale). À réunir avec `pivotOrbit.js` de SlatShape quand la 3D passera dans le kit.
Depuis `slatshape/src/routes/lib/three` : prises de vue (`shot`, `handheld`, `pivotOrbit`), formats vidéo,
enregistrement image par image (WebCodecs + `mp4-muxer`), timeline (`ShotTimeline`), vue Plateau, chargement HDRI /
textures Poly Haven, rendu crayon, qualité Rendu (GTAO, profondeur de champ). Prérequis des matières, de la scène et
de la vidéo de Blondel (V3 à V5) et de la vidéo de montage d'Origami. Les mouvements prêts (`shotTemplates`)
restent dans chaque outil.

### K6 - Compte et site
`CloudMark` + fusion des projets (Blondel, gen-schema), `ConsentBanner`, pied de page / navigation du site si
Origami et Blondel adoptent les pages `/pro` et `/fonctionnalites` de SlatShape.

## Coût en langues
Une brique déplacée ne coûte rien en traduction (textes en props). Une brique **adoptée** par un outil demande ses
textes dans toutes ses langues : jusqu'à 7 pour Blondel, 3 pour gen-schema, 2 pour Origami.
