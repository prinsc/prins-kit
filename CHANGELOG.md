# Changelog

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions [semver](https://semver.org/lang/fr/).
Tant qu'on est en `0.x`, une version MINEURE (`0.2.0`) peut casser l'API : les outils
dépendent de `^0.1.0`, qui n'accepte que les correctifs `0.1.x`.

## [0.16.3] - 2026-12-21

Demande de SlatShape : « pour les explications les plus complexes… en dessous du texte, une petite animation qui montre
exactement ce que ce truc-là va faire ».

### Ajouté
- `Help` : `media` (snippet, facultatif) = une illustration SOUS le texte (dessin animé, image). La bulle s'élargit
  (320 px au lieu de 290) et choisit le côté qui a la place pour sa hauteur.

### Modifié
- `Help` : une bulle plus haute que la place disponible est ramenée dans l'écran sans changer de côté ; si elle couvre
  alors son bouton, elle passe à côté de lui (à droite, sinon à gauche).

## [0.16.2] - 2026-12-20

Demandes de SlatShape : « sur une animation de 5 secondes, l'écourter à 3 directement dans la timeline » ; « ma dernière
clé à 9 secondes, je mets 9 secondes : elle doit être à 9 secondes » ; « le g est coupé » ; « Ondo apparaît devant mon truc ».

### Ajouté
- `ShotTimeline` : le total de l'horloge (« 1,2 / 5,0 s ») se tape (Entrée, Échap, ↑ ↓ = 1 s, Maj = 0,1 s, 1 à 180 s).
- `ShotStudio.setDuration(d)` : la seule porte pour changer la durée (horloge, inspecteur, carte Vidéo de l'outil). Les
  clés gardent leur instant en secondes ; plus court = coupé comme au montage (une clé posée là où était la caméra, les
  suivantes tombent) ; plus long = la caméra attend. Un même geste (< 0,8 s) repart du plan d'avant lui.
- `retimeShot(shot, from, to)` (`three/shot.js`, JS pur, testé).

### Modifié
- `normShot` garde les instants des clés au millionième (au millième, 3,5 s devenait 3,49 s sur 180 s).
- Menus de `ShotTimeline`, `CamGridPick` et bulle de `Help` : `data-ondo` (`float`), pour que la mascotte de l'outil
  s'efface quand ils s'ouvrent par-dessus elle.

### Corrigé
- `ShotTimeline` : « Enregistré dans Mes mouvements » et les noms des mouvements n'ont plus le bas des lettres coupé
  (hauteur de ligne de 1 héritée de la barre) ; un menu ouvert passe devant la barre des vues de l'outil, qui cachait le
  bouton « Enregistrer ».

## [0.16.1] - 2026-12-20

### Modifié
- `ViewDock` : les outils d'une vue ne sont plus des bulles rondes mais une petite barre d'icônes au-dessus de l'onglet,
  le dessin des barres d'outils (cadre arrondi, boutons sans bord, survol et choix comme la barre 3D de SlatShape), qui
  apparaît par un fondu et un léger glissé depuis l'onglet (« pas fan des bulles, pas la direction artistique de l'outil ;
  plutôt de petits boutons comme pour les rayons X »).

## [0.16.0] - 2026-12-20

Demande de SlatShape : « quand la souris passe au-dessus de Plaques, deux petites bulles qui s'ouvrent au-dessus de
l'onglet : on clique directement sur lamelle ou sur végétal ; juste deux petites icônes », pour ouvrir le même onglet sur
l'un ou l'autre de ses outils.

### Ajouté
- `ViewDock` : une vue peut avoir plusieurs outils, `subs` [{ id, label, icon }] (à partir de deux) et `sub` (celui qu'elle
  montre) ; `onsub(view, sub)`. Des bulles rondes, l'icône seule (le nom en infobulle et pour les lecteurs d'écran),
  sortent de son onglet en ressort, l'une après l'autre, au survol, au clic (doigt) ou par ↑ au clavier, et y rentrent ;
  Échap ou un clic ailleurs les ferme. L'onglet ne change pas. Sans `subs`, rien ne change.
- `centerIn` (`ui/fit.js`, JS pur, testé) : un menu centré sur son déclencheur qui reste dans la vue.

## [0.15.1] - 2026-12-20

### Corrigé
- `Modal` et `Window` : Échap ne ferme plus que la fenêtre du dessus. Dans Blondel, la fenêtre Pro s'ouvre par-dessus la
  fenêtre Exporter et Échap fermait les deux d'un coup (chacune écoutait `window` sans savoir qui était au-dessus).
  Nouvelle pile de calques `ui/layers.js` (`layer`, `escapes`, pure, testée) : un calque monte à l'ouverture, descend à
  la fermeture ; Échap n'est pris que par celui du dessus et jamais deux fois (`defaultPrevented`), quel que soit l'ordre
  de montage des composants. Rien à changer dans les outils.

## [0.15.0] - 2026-12-20

Demandes de Blondel : « l'effet comme sur SlatShape, avec le flou en bas de l'écran » ; le menu des langues du menu plein
écran d'un téléphone sortait de l'écran ; « sur SlatShape on a fait le logo en 3D en isométrique et une petite animation,
faudrait faire pareil ici ». Les deux outils passent sur ces briques (plus de copie dans SlatShape).

### Ajouté
- `BottomBlur` : flou progressif du bas de l'écran des pages d'un site (huit couches cumulées, sans palier), effacé en haut
  et en bas de page ; `hidden` (menu plein écran ouvert). Pose `--bblur` sur `:root` (ce qui reste collé en bas s'en écarte).
- `IsoMark` + `@prinsc/prins-kit/iso` (`isoExtrude`, `isoPoint`, `arcPoints`, JS pur, testé) : un symbole extrudé en
  isométrie qui se dessine (grille, arêtes en vue éclatée, faces, pièces levées qui s'emboîtent), sorti du `IsoLogo` de
  SlatShape. Pièces = contours avec trous et arrondis ; flancs cachés retirés, flancs qui se suivent sans angle vif
  réunis en une face (une teinte par segment). `color` = face avant.
- `sideFor`, `sideOf` (`ui/fit.js`) : le côté où ouvrir un menu pour qu'il reste dans la fenêtre.
- `LangMenu` : `up` (s'ouvre vers le haut, pied de page).

### Modifié
- `LangMenu`, `ToolSwitcher` : calés sous le bord droit du bouton, ou sous le bord gauche s'ils sortiraient de l'écran.
- `Menu` : `align` 'right' / 'left' bascule de côté dans le même cas.

## [0.14.0] - 2026-12-17

Demande : « toute l'interface de Blondel doit ressembler à celle de SlatShape… le rendu 3D, la timeline, tout ce genre de
choses ». La 3D « mise en scène » de SlatShape (rendu, scène, vidéo, timeline) passe ici ; SlatShape garde des relais
(aucun changement visible), Blondel s'en sert.

### Ajouté
- `@prinsc/prins-kit/three` (demande `three`, dépendance optionnelle ; `mp4-muxer` aussi, pour la vidéo) :
  - `three/shot` : plans de caméra en clés `{ u, p, q, f }` (`evalShot`, `fitShot`, `setKey`, `normShot`, fichiers de
    mouvement `moveToFile` / `moveFromFile`, `rescaleShot`) ; `three/tour` : présentation (`createTours`, `tourAt`,
    `tourTotal`, `tourBlend`) ; `three/handheld` : « filmé au téléphone » (`humanize`, `humanizeBlend`, `handFor`…) ;
    `three/videoFormat` : 16:9 et 9:16. JS pur, testés.
  - `three/post` : qualité « Rendu » (tons, GTAO, halo, profondeur de champ) ; `applyPost(…, { threshold })` règle le
    seuil du halo ; les pixels NaN ou infinis sont neutralisés avant le halo (sinon un seul pixel blanchissait l'image).
  - `three/record` : vidéo MP4 image par image (`pickCodec`, `videoEncoder`, `cancelled`).
  - `three/catalog` (pur) + `three/scene` + `three/surfaces` : matières, sols, murs et ciels (catalogue CC0 ; chaque
    outil héberge ses fichiers) ; `three/curtain` : rideaux procéduraux, `velvetMaterial`, `tintVelvet`.
  - `three/director` : vue PLATEAU du studio vidéo (la scène en argile vue d'ailleurs, la caméra qui filme, le trajet, les
    clés et leurs poignées). L'outil lui passe une `source` : `scene`, `camera`, `aim`, `offline`, `subject()`,
    `helpers()`. Cadre sur le plus serré des deux angles (panneau étroit) et cadre le premier trajet reçu.
  - `three/paper` : rendu « Papier » (maquette en carton : studio fixe, creux, bords, fibres) ; `PaperRenderer`, `PAPER`.
- `ShotTimeline`, `ShotStudio`, `TL_H`, `FPS` : la timeline du studio vidéo (lecture, clés, clé auto, lissé / linéaire,
  inspecteur, « Partir d'un mouvement », « Mes mouvements », Enregistrer). Textes (`t`), champ numérique (`NumField`),
  raccourcis (`kbd`), mouvements prêts (`presets`, `presetLabel`), marque des fichiers (`moveFormat`) : de l'outil.
- `createShotLibrary(key)` : « Mes mouvements » d'un outil, dans le navigateur (testé).
- `SurfaceTiles` : tuiles des surfaces de la scène.
- `EditorBar` : la barre du haut des éditeurs (logo, contexte, actions, menus, action principale) et ses boutons
  `.ic`, `.ghost`, `.export` ; SlatShape et Blondel l'utilisent.
- `@prinsc/prins-kit/spots.css` : menus « spots » (la partie survolée reste claire, les autres s'assombrissent ;
  classe `spots` sur le conteneur, `data-spot` sur la racine) ; teinte `--kit-spot-shade` par thème.
- `CamGrid`, `CamGridPick`, `CAM_GRIDS`, `camGridShapes` : quadrillage de composition de la caméra du studio (tiers,
  nombre d'or, grille 4 × 4, zones sûres), à l'écran seulement ; tracés purs et testés.

## [0.13.0] - 2026-12-13

Demande : « comme dans SlatShape, des boutons à droite et à gauche dans le menu du bas pour afficher ou cacher les
menus de gauche ou de droite ; dans le kit, car ce sera pareil dans tous nos logiciels ».

### Ajouté
- `ViewDock` : barre des vues d'un éditeur (onglets, pièce choisie et son œil), avec de part et d'autre un bouton qui
  affiche ou cache le panneau de gauche et celui de droite (`bind:left`, `bind:right`). `reserve` : place gardée à
  droite, la barre reste centrée tant qu'elle peut ; vue étroite : les icônes seules. `mark(v)` : marque Pro.
- `PanelEdge` : bord d'un panneau de côté (`side`) : glisser, replier, double-clic, flèches au clavier. Il remplace la
  copie de Blondel (à gauche) et les deux de SlatShape, qui n'avaient ni clavier ni largeur retenue au repli.

## [0.12.0] - 2026-12-13

Demande : « on ne doit pas avoir deux fois le même code, tout doit être sur prins-kit, des briques communes au maximum ».
SlatShape passe sur les briques de découpe de la 0.11.0 et perd ses copies ; ce que la vue « Plaques » et l'onglet
« Coût » avaient encore en double (SlatShape et Blondel) arrive ici.

### Ajouté
- `PlayBar` : bandeau d'appel (« Simuler la découpe ») ; snippet `mark` pour la marque Pro.
- `ToolRow` : rangée de petits boutons au-dessus d'une vue (`button.on`, `.hint`, `.ok`).
- `PartsApart` : pièces « à faire à part » (pastilles à choisir, flèche pour remettre, ou simple texte).
- `PriceTable` : tableau des prix d'achat au m², modifiable. Clés `co.prices`, `co.prices.p`, `co.prices.reset`,
  `co.allMats`, `co.lessMats`, `mat.<id>`.
- `LockVeil` : phrase et bouton par-dessus un écran Pro flouté.
- `@prinsc/prins-kit/cnc/stock` (JS pur) : lignes du stock (`addLines`, `patchLine`, `sameLine`, `stockColor`).
- `setSkip` (`cnc/nesting`) : retirer des pièces des plaques ou les y remettre, une par une ou par famille.
- `@prinsc/prins-kit/scroll` : `reveal`, `revealAll`, `scrub` et `live` sans tirer les composants.
- `@prinsc/prins-kit/testing` : `textKeys('NestSheets', …)`, les clés de texte que demande un écran du kit, pour que
  chaque outil TESTE qu'elles existent chez lui (une clé absente s'affiche telle quelle à l'écran).
- `NestSheets` : `chosen` (mot sur la plaque montrée), `hotOffcut`, `labelMin`, `onstock` (l'étiquette « du stock »
  devient un bouton), contenu entre le zoom et les plaques (`children`), `show(i)` ; plaque du stock teintée et
  bordée de sa couleur ; contours intérieurs en magenta, comme leur couche DXF.
- `StockPanel` : snippet `status` (état de l'enregistrement dans le compte), `texts` et `locale` pour ses champs.

### Corrigé
- `StockPanel` : une plaque ajoutée n'était pas choisie (fiche vide), et supprimer l'avant-dernière choisissait mal :
  le rang était lu après la mise à jour de la liste.
- `MaterialPicker` : l'étiquette « choisie » suit l'encre de l'accent (illisible sur un accent foncé, thème clair de
  SlatShape).

## [0.11.0] - 2026-12-13

Demande : « sur SlatShape on a tout un truc concernant la découpe, on peut simuler la découpe… ici on n'a pas ça »
(Blondel). Tout vient de SlatShape, textes en props (`t(clé, variables)`, `num(valeur, décimales)`), jetons `--kit-*`.

### Ajouté
- `@prinsc/prins-kit/cnc/materials` (JS pur) : la table des matières (familles, densité, feu, épaisseurs vendues et prix
  au m², formats, avance, procédés) et ses calculs (`materialById`, `pricePerM2`, `kgPerM2`, `thicknessesOf`,
  `nearestThickness`, `fireClass`, `canCut`, `bestProcess`, `cutSpeed`, `isMetal`). Douglas ajouté (prix ESTIMÉS, pas
  encore de photo).
- `MaterialPicker` : écran « Matières » (familles, recherche, filtres, photos, fiche avec épaisseurs, formats, découpe).
  Clés `mp.*`, `mat.<id>`, `matd.<id>`, `fam.<famille>`, `proc.<procédé>(.tip)`, `mach.speed`. À l'ouverture, la grille
  montre la matière en place.
- `MaterialButton` : le bouton qui l'ouvre (pastille, nom, mesure) ; « comme la matière de référence » = nom estompé.
- `NestSheets` : panneaux imbriqués (pièces, poches, chutes, stock, sélection, panneaux par ligne). Clés `sh.*`,
  `oc.label`. `len(mm, dernière)` : cotes dans l'unité de l'outil.
- `StockPanel` : panneaux en stock et chutes (auto, en priorité, de côté). Clés `stk.*`.
- `@prinsc/prins-kit/sim` : `GcodeSim`, simulation d'usinage (three.js, dépendance facultative). Clés `sim.*`.
- `swatch`, `swatchTones` (aussi `@prinsc/prins-kit/swatches`, sans Svelte), `materialPhoto`.
- `normStock` : `src` (projet qui a laissé la chute), `use` (`first` / `off`), `at` (date).

### Corrigé (bugs présents dans SlatShape jusqu'à son passage à la 0.12.0)
- Simulation : les vitesses ×1 à ×200 ne changeaient RIEN (l'effet lisait `speed` derrière un `if (sim)` encore nul :
  jamais abonné) ; même chose pour le thème. ×50 d'office.
- Simulation : la plaque tient entière dans l'image quels que soient son format et la fenêtre (3 m : elle débordait).
- Infobulle au-dessus des fenêtres (`z-index` 210).

### À savoir
- Photos : un `import` par image, jamais `import.meta.glob` (Vite saute `node_modules` et, en dev, résout le motif
  depuis `.vite/deps` : aucune photo, sans erreur).

## [0.10.0] - 2026-12-12

### Ajouté
- `fold` (`use:fold`, `ui/motion.js`) : dépliage animé d'un `<details>` dans les deux sens (FAQ, lignes de tableau),
  contenu en cascade (`items`), interruptible, classe `closing` pendant la fermeture. Natif sans JS ou sans animations.
- `cascade(els, …)` : entrée décalée d'une liste qui vient d'apparaître à la suite d'un geste.

### Changé
- `Menu`, `LangMenu`, `ToolSwitcher` : les lignes entrent l'une après l'autre (16 ms d'écart) ; `ToolSwitcher` s'ouvre
  avec la même échelle + fondu que les autres menus (il apparaissait d'un coup) ; le chevron de `LangMenu` se retourne.

## [0.9.1] - 2026-12-12

### Corrigé
- `SlotNumber` (et donc `SlotText`) : dans Safari zoomé (Cmd +), chaque rouleau s'arrêtait ENTRE deux chiffres. La
  hauteur des cases et le décalage de la bande étaient en `lh` ; avec `line-height: normal`, Safari 27 applique le
  zoom deux fois à `height: 1lh` (115 % : case de 33 px pour une ligne de 29). Plus aucun `lh` : cases à leur hauteur
  naturelle, bande décalée en % d'elle-même. Vérifié dans Safari 27.2 à 100, 115 et 150 %.

## [0.9.0] - 2026-12-11

### Changé (cassant pour Blondel seulement)
- Logo de Blondel : le nom passe en **Unbounded 600 vectorisé** (la typographie du logo de SlatShape), à droite du B
  (capitales = la moitié du B, centrées sur lui). Le B (symbole) ne change pas, mais `BLONDEL_SYMBOL` est recalé en
  y = 0 (boîte 136 × 150). `BLONDEL_WORD` = le logo horizontal (627,4 × 150 ; `letters` : le B puis chaque lettre du
  nom). `BLONDEL_METRICS` : mesures du B + `name` (police, capitale, hauteur d'x, ligne de base, écart). Généré par
  `blondel/docs/logo/kit/build.py`.

### Ajouté
- `BLONDEL_WORDMARK` : le nom seul (tracé, x, largeur, écart depuis le B).
- `reveal`, `scrub` (`ui/scrollFx.js`) : animations au défilement des pages du site, venues de l'accueil de SlatShape
  (qui garde pour l'instant sa copie `lib/scrollFx.js` : à remplacer par celles-ci). Suivent `motion.enabled` et
  « réduire les animations ». `revealAll()` montre d'un coup les blocs en attente ; `reveal` l'appelle tout seul
  avant un saut vers une ancre de la page (clic sur un lien `#…`, `hashchange`, page ouverte avec un `#`) : sinon le
  saut visait un bloc encore décalé, qui remontait ensuite sous la barre collante. Les pages coupent la transition
  sur `.still`.

## [0.8.1] - 2026-12-11 (jamais publié seul : parti avec la 0.9.0)

### Corrigé
- `SlotNumber` (et donc `SlotText`) : des rouleaux pouvaient rester figés entre deux chiffres (page /pro de
  SlatShape, même sans glisser). Une bande n'est un calque (`will-change`) que pendant qu'elle tourne : au repos
  le navigateur la repeint à sa vraie place. Une boucle d'images perdue (rAF qui ne revient pas, onglet caché)
  est relancée, puis les rouleaux sont posés net sur leur chiffre. Moins de calques au repos, aussi.

## [0.7.0] - 2026-12-09

### Ajouté
Demande du 2026-12-09 : « les menus, les popups, les tooltips (animations etc.) communs à SlatShape ; pas deux
fois le code, tout dans prins-kit, tous mes projets le récupèrent ». Origine : SlatShape. Textes en props,
jetons `--kit-*` seulement.
- `portal` : sort un élément vers la racine du thème (`[data-kit-root]`, sinon `<body>`). Les outils posent
  `data-kit-root` sur leur racine.
- `Modal` : fenêtre commune (voile + boîte en `pop`, en-tête titre / icône / croix, snippets `head` et `foot`,
  `width`, `flush`, `dismissable`, Échap, focus).
- `Menu` : menu déroulant (snippet `trigger`, classes `kit-item` / `kit-mhead` / `kit-msep`, `align`, `up`).
- `Select` : liste déroulante maison (clavier, première lettre, en portail).
- `Section` : étape repliable SANS numéro (résumé replié, pastille d'alerte, `open` + `ontoggle`).
- `SlotNumber` / `SlotText` : chiffres qui roulent (`SlotText` reçoit le `t` de l'outil).
- `ProMark` (étincelle dorée Pro / anneau gratuit, `href`, `tip`, `onclick`), `TipNote` (mot Ko-fi),
  `DesktopOnly` (pas d'éditeur sous 760 px ni en paysage de téléphone).
- `LangMenu` : menu des langues de SlatShape (liens toujours dans le DOM, ouverture en échelle + fondu,
  `options` [{ id, label, name }], `href(id)`, `onpick`). Blondel et gen-schema l'utilisent. **Drapeaux par
  défaut** (`flags={false}` pour les retirer, snippet `flag` pour les remplacer).
- `Window` : grande fenêtre à volets (la fenêtre Exporter de SlatShape) : liste par familles à gauche, pastille qui
  glisse, détail qui s'efface puis remonte bloc par bloc (Web Animations, mêmes courbes que GSAP), classes de détail
  `kit-wtitle`, `kit-wdesc`, `kit-wtext`, `kit-wwarn`, `kit-wrow`, `kit-wlbl`, `kit-wsub`, `kit-wgo`, `kit-wbtn`.
  SlatShape (Exporter) et Blondel (Exporter) l'utilisent.
- `Flag` : drapeaux SVG de SlatShape + de, it, pt / pt-BR (Brésil), pt-PT ; langue inconnue = rectangle neutre.

### Modifié
- `tooltip` : `use:tooltip={{ text, place: 'left' }}` (bulle à gauche du bouton).
- `NumField` : trois zones (vert conseillé, orange jusqu'à `warnMin` / `warnMax`, rouge au-delà),
  `texts.limit` / `texts.over`.
- `Check` : `bare` (case seule). `Help` : sortie en portail (plus coupée par un conteneur).

## [0.6.0] - 2026-11-25

### Ajouté
- **SlatShape** dans le registre `TOOLS` (`slat-shape.kltk.be`, domaine provisoire ; langues
  fr, en, nl, es, ru) et son icône (`slats`) dans `ToolSwitcher`. Type `Lang` : `ru` ajouté.
- **Fabrication numérique `@prinsc/prins-kit/cnc`** (2026-11-24) : le code CNC de SlatShape devient
  celui du kit, pour Blondel et les suivants. JS pur, testé (`src/cnc/cnc.test.js`). Sous-chemins
  `/cnc/geometry`, `/cnc/offset`, `/cnc/nesting`, `/cnc/dxf`, `/cnc/gcode`, `/cnc/cam`,
  `/cnc/gcode-parse` (un outil qui garde le générateur côté serveur importe les sous-chemins).
  - imbrication : skyline + comblement, groupes par matière / épaisseur, stock de plaques et chutes
    réutilisables (portés par la session SlatShape) ; nouveau par pièce : `turn: false` (pas de
    quart de tour : fil du bois) et `flip: false` (pas de miroir : face finie) ;
  - DXF R12 / SVG : couches `POCHE_<prof>` (poches) et `PERCAGE_<prof>` (perçages borgnes),
    `partEntities` ; G-code Mach3 : poches vidées en anneaux concentriques (`pocketRings`,
    `cam.stepover`), perçages borgnes, en-tête `app` (`(Blondel - …)`, `(SlatShape - …)`).
- **Briques d'interface** (2026-11-24, origine SlatShape) : `Seg` (`wrap`), `Switch`, `Check`,
  `NumField` (format / parse en props, ↺ valeur par défaut, plage conseillée, snippets `help` et
  `eye`, `texts`), `Help` (bulle « ? », `title` / `body` / `aria`), `Split` (deux panneaux
  redimensionnables, `storageKey`, `labels`), `LoadBar`, `motion` / `motionMs` / `pop` / `veil`.
  Jetons `--kit-*` seulement, aucun texte en dur hors des valeurs par défaut anglaises de `Split`.

### Modifié
- **Infobulle** (`tooltip` / `tip`) : celle de SlatShape, une bulle unique qui apparaît (échelle +
  fondu) puis GLISSE d'un bouton à l'autre. Même usage. Styles injectés (`.kit-tip`) ; les styles
  `.kit-tooltip` de `studio.css` sont retirés. Respecte `motion.enabled` et « réduire les
  animations ».

## [0.5.0] - 2026-11-10

### Modifié (cassant)
- **Buy Me a Coffee remplacé par Ko-fi** (`ko-fi.com/eleazar_k`). `BMC_URL` n'existe plus :
  importer `KOFI_URL`. Assets BMC retirés de `src/assets/`, remplacés par les fichiers
  officiels Ko-fi (`kofi-cup.avif`, `kofi-button.avif`, AVIF tels que publiés sur
  more.ko-fi.com/brand-assets).
- `SupportCard` : couleurs Ko-fi (bleu `#72a5f2` des boutons officiels), bouton
  « Support me on Ko-fi ». Classe racine `.kofi`, `id` par défaut `kit-kofi-h`. Le `alt` passé
  doit dire ce que l'image écrit (« Support me on Ko-fi », traduit).

### Ajouté
- `KofiCup` : la tasse officielle Ko-fi (`size`, `alt`), pour le bouton de soutien des barres
  d'outils. `KOFI_BLUE` : le bleu des boutons officiels.

## [0.4.0] - 2026-10-26

### Sécurité
- **Injection de session sur `/auth/sso` corrigée.** Sans lien entre le navigateur qui lance la
  connexion et celui qui revient, n'importe qui pouvait demander au studio un jeton pour SON
  compte, copier l'adresse de retour et la faire ouvrir à quelqu'un d'autre : la victime était
  connectée au compte de l'attaquant, et ses projets s'y enregistraient.
  - `createLoginHandler({ studio })` (`GET /auth/login`, **nouvelle route obligatoire**) : pose un
    `state` aléatoire dans un cookie httpOnly `__Host-kltk_sso_state` (1 h) et le glisse dans le
    `next` envoyé au studio.
  - `createSsoHandler()` n'échange plus le jeton que si le `state` revenu est celui du cookie
    (comparaison à temps constant). Le cookie est consommé à chaque retour.

### Modifié (cassant)
- `loginUrl(next, { signup })` rend `/auth/login?next=<chemin>` (route de l'outil) au lieu de
  l'adresse du studio. L'option `studio` passe à `createLoginHandler`. Un lien
  `studio/sso?next=…` construit à la main n'a pas de `state` : son retour est refusé.

## [0.3.0] - 2026-10-24

### Ajouté
- `@prinsc/prins-kit/auth` branché (Blondel en premier) : le studio (`studio.kltk.be`) porte les
  comptes, l'outil n'a que sa session, dans un cookie httpOnly sur son propre domaine.
  - `createViewerHandle({ createServerClient, url, key, plan })` : `locals.supabase` (droits de la
    personne connectée) + `locals.viewer` (`{ id, email, plan }`). `createServerClient` est passé
    par l'outil : le kit n'a toujours aucune dépendance Supabase.
  - `createSsoHandler()` (`GET /auth/sso`) : échange le jeton à usage unique du studio contre une
    session de l'outil.
  - `createLogoutHandler()` (`POST /auth/logout`).
  - `studioUrl(path, { org })`, `safePath(next)`, `STUDIO_URL`.

### Modifié
- `loginUrl(next, { signup })` vise `https://studio.kltk.be/sso?next=…` (avant : la page de
  connexion d'admin.kltk.be, jamais branchée). `viewerHandle` (viewer nul) reste pour les outils
  sans compte.

## [0.2.0] - 2026-10-19

### Ajouté
- `BlondelLogo` : le nouveau logo de Blondel (marches en cubes isométriques), en ligne, faces
  sombres en `currentColor`. Le menu des outils l'affiche pour Blondel.

### Retiré
- `StairsIcon` (ancien tracé en escalier), remplacé par `BlondelLogo`. Aucun outil ne l'importait.

### Modifié
- `peerDependencies.svelte` : `^5.20.0` (`$props.id`).

## [0.1.0] - 2026-10-18

Première version, extraite des outils du portfolio (`/outils/calcul-escalier`, `/outils/gen-schema`).

### Ajouté
- `studio.css` : jetons `--kit-*` (sombre par défaut, clair via `data-theme="light"`), styles de l'infobulle.
- `fonts.css` : Inter (variable) + IBM Plex Mono 400/500/700, auto-hébergées.
- `tooltip` (alias `tip`) : action d'infobulle, fusion des deux copies.
- `SupportCard` : encart Buy Me a Coffee (textes en props) + `BMC_URL`.
- `ToolSwitcher` + registre `TOOLS` (`toolHref`, `pick`, `toolById`) : menu « Outils kltk ».
- `StairsIcon` : marque de Blondel.
- `@prinsc/prins-kit/server` : `createLeadHandler`, `createFeedbackHandler` (relais vers l'admin studio).
- `@prinsc/prins-kit/auth` : contrat `Viewer`, `viewerHandle` (pose `locals.viewer = null`), `loginUrl`.
