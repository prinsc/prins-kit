# prins-kit - kit partagé des outils kltk

Paquet npm **`@prinsc/prins-kit`**, consommé par les outils gratuits de kltk.be, chacun dans
son repo et sur son sous-domaine :

| Outil | Repo | Déploiement |
|---|---|---|
| Blondel (calcul d'escalier) | `../blondel` | `blondel.kltk.be` (Coolify) |
| Gen-Schema (schémas électriques) | `../gen-schema` | `gen-schema.kltk.be` (Coolify) |
| SlatShape (murs en lamelles, CNC) | `../slatshape` | `slat-shape.kltk.be` (provisoire) |

**Source de vérité de l'UI** (demande du 2026-11-24 : « SlatShape est la version la plus aboutie,
prins-kit doit en être la source principale ; mes outils sont très proches et les prochains le
seront aussi ») : une brique d'interface ou un module de fabrication qui sert à deux outils vit ICI,
jamais en copie dans les outils.

Design d'ensemble : `eleazar-portfolio-v2/docs/superpowers/specs/2026-10-18-outils-repos-separes-design.md`.

## Ce que contient le kit (et rien d'autre)

| Export | Rôle |
|---|---|
| `@prinsc/prins-kit/studio.css` | jetons `--kit-*` sur `.kit-root`, clair via `data-theme="light"` ; styles `.kit-tooltip` |
| `@prinsc/prins-kit/fonts.css` | Inter (variable) + IBM Plex Mono 400/500/700, fichiers dans `src/fonts/` |
| `tooltip` (alias `tip`) | action `use:tooltip={'texte'}` : bulle unique qui glisse d'un bouton à l'autre (styles injectés, `.kit-tip`) |
| `motion`, `motionMs`, `pop`, `veil`, `cascade`, `fold` | micro-animations (`fold` = dépliage animé d'un `<details>`, `cascade` = entrée décalée d'une liste) ; `motion.enabled` = préférence de l'outil, « réduire les animations » l'emporte |
| `Seg`, `Switch`, `Check` | segments (`wrap`), interrupteur, case à cocher maison (jamais d'`<input type="checkbox">`) |
| `NumField` | champ numérique gratté ; `format` / `parse` (unités de l'outil), `def` (↺), `min`/`max` = plage conseillée, `hardMin`/`hardMax`, `texts`, snippets `help` / `eye` |
| `ViewDock`, `PanelEdge` | cadre d'un éditeur : barre des vues en bas (onglets, pièce choisie, un bouton de chaque côté pour afficher ou cacher les panneaux ; une vue à plusieurs outils, `subs`, ouvre au-dessus de son onglet une petite barre d'icônes (le dessin des barres d'outils)), bord d'un panneau (largeur, repli, clavier ; calculs dans `ui/panelEdge.js`). La grille et la mémoire (largeurs, ouvert / replié) restent dans l'outil |
| `Help`, `Split`, `LoadBar` | bulle « ? » (`title`, `body`, `aria`, `media` = illustration sous le texte), deux panneaux redimensionnables (`storageKey`, `labels`), barre de chargement |
| `@prinsc/prins-kit/cnc` (+ `/cnc/geometry`, `/offset`, `/nesting`, `/dxf`, `/gcode`, `/cam`, `/gcode-parse`) | fabrication numérique (code de SlatShape) : imbrication (fil du bois `turn`, miroir `flip`, stock, chutes), DXF R12 / SVG (poches `POCHE_<p>`, perçages borgnes), G-code Mach3 (poches, perçages borgnes), relecture. JS pur |
| `@prinsc/prins-kit/cnc/materials` | table des matières (densité, feu, prix au m², épaisseurs et formats vendus, avance, procédés), JS pur ; prix = ordres de grandeur TVAC |
| `MaterialPicker`, `MaterialButton`, `materialPhoto`, `swatch`, `swatchTones` (aussi `/swatches`) | écran « Matières » et son bouton, photos, pastilles |
| `NestSheets`, `StockPanel`, `OffcutPanel`, `Tour`, `PlayBar`, `ToolRow`, `PartsApart` | panneaux imbriqués (sélection, chutes, stock ; `titleOf`, `overlay`), panneaux en stock (`infoOf`, `nameOf`), panneau « Chutes », guide par étapes, bandeau « Simuler », rangée de boutons, pièces à faire à part |
| `@prinsc/prins-kit/cnc/stock` | lignes du stock (ajouter, retrouver, modifier, couleur), JS pur ; où il est gardé reste dans l'outil |
| `PriceTable`, `LockVeil` | prix d'achat au m² modifiables, écran Pro flouté |
| `reveal`, `revealAll`, `scrub` (aussi `/scroll`) | animations au défilement des pages du site |
| `BottomBlur` | flou progressif du bas de l'écran des pages d'un site (`hidden` ; `--bblur` = sa hauteur, pour ce qui reste collé en bas) |
| `IsoMark` + `@prinsc/prins-kit/iso` (`isoExtrude`, `isoPoint`, `arcPoints`) | symbole en isométrie qui se dessine puis s'emboîte (fenêtres Pro de SlatShape et de Blondel) ; les pièces (contours, trous, arrondis) viennent de l'outil, le moteur est JS pur |
| `sideFor`, `sideOf` | côté d'ouverture d'un menu qui reste dans la fenêtre (`LangMenu`, `ToolSwitcher`, `Menu` s'en servent) |
| `@prinsc/prins-kit/testing` | `textKeys('NestSheets', …)` : clés de texte demandées par les écrans du kit. Chaque outil teste qu'il les a |
| `@prinsc/prins-kit/sim` | `GcodeSim` : simulation d'usinage (demande `three`), nourrie par le G-code réel |
| `@prinsc/prins-kit/three` (+ `/shot`, `/tour`, `/handheld`, `/videoFormat`, `/post`, `/record`, `/catalog`, `/scene`, `/surfaces`, `/curtain`, `/director`, `/paper`) | 3D « mise en scène » commune (code de SlatShape, 0.14.0) : plans de caméra en clés, présentation, filmé au téléphone, formats vidéo (JS pur, testés), qualité Rendu, vidéo MP4 image par image, catalogue et surfaces de la scène, rideaux, vue Plateau (`DirectorView(source, …)`), rendu Papier (`PaperRenderer`). Demande `three` (et `mp4-muxer` pour la vidéo) |
| `@prinsc/prins-kit/stage` | écrans de mise en scène d'une vue 3D (0.17.0, Origami le premier) : `StageStudio` (onglets Scène / Vidéo / Photo, Édition / Rendu, Réaliste / Papier, timeline et Plateau, Présenter, enregistrement), `SceneCard`, `VideoCard`, `PhotoBar`, `PhotoStudio`. L'outil donne un `api` : contrat en tête de `StageStudio.svelte` |
| `three/{look,stage,objectMoves,film,skins,metal}` | leur moteur : réglages bornés, plateau en mètres (sa propre scène), mouvements autour d'un objet, film, finitions |
| `three/cameraLeash`, `three/pivotOrbit`, `three/studioGestures` | caméra : ne jamais perdre l'objet (la laisse, à appeler à chaque image), tourner autour du point sous le curseur, Alt + glisser / Alt + molette |
| `three/pace` | cadence du rendu réaliste (interne à `stage`) : moins fin pendant le geste, pleine finesse à l'arrêt. ⚠️ L'écart entre deux images ne dit PAS le temps de la carte (le navigateur en empile puis se fige) : mesurer par `createClock` (borne à borne, deux images d'attente au plus). Départ à 1,6 point par point d'écran : plus bas, la différence saute aux yeux |
| `three/room`, `three/roomMesh`, `ui/RoomPlan` | pièce autour de l'objet (PUR : plan, place, distances, plinthe), ses maillages, son petit plan. L'objet ne bouge jamais : c'est la pièce qui se décale. Place en % de ce qui est libre, donc jamais dans un mur |
| `three/workSet`, `three/cutMat`, `three/cutMatMesh` | fond d'une vue de travail et TAPIS DE DÉCOUPE sur TOUTE la scène (jamais un petit carré : Eléazar déteste), cotes et règles depuis le coin de l'objet (`cutMat` PUR : plan, textes, GLSL ; `cutMatMesh` : fibres, chiffres). Couleurs hors `toneMapping` (`WORK_THEMES`). C'est un sol : rester discret. ⚠️ Les textures lues à une échelle qui change par paliers veulent `textureGrad` (sinon un trait à chaque palier) |
| `three/isoView` | vue isométrique (PUR) : la caméra de l'outil, objectif de 2°, très loin. Tout ce qui dépend de la DISTANCE (plan proche, laisse, flou, brume) demande `isIso(camera)` |
| `three/rehearse` | rien ne se compile ni ne se dessine pour la première fois dans une vraie image. ⚠️ Un tampon n'a pas d'`uuid` : pour la carte, la recette dépend de ses échantillons et de son format (image d'un geste sans MSAA ≠ image à l'arrêt : apprendre les DEUX). ⚠️ `getProgramInfoLog`, `readPixels` et une toile redimensionnée attendent TOUTE la file de la carte : seulement file vide (`drained`). ⚠️ Mesurer avec les caches de shaders déjoués, sans capture d'écran pendant la mesure (elle fige 1 s) |
| `three/stand` | socle (PUR) : un PROFIL de bord promené le long du contour. Nouveau bord = une entrée dans `STAND_EDGES` et `edgeProfile` ; sa vignette (`edgeIcon`) suit |
| `three/upLights` | place des spots au sol (PUR) ; les lampes sont dans `stage` |
| `three/human` | silhouette en carton (mètres). ⚠️ Très éclairée elle blanchit : `shade` |
| `three/turnStage` | vue 3D d'un menu « Modèle 3D » (`TurnStage`, classe à étendre : Origami `three/modelStage.js`) : anneaux, flèches, cubes, vues prêtes |
| `EditorBar` + `@prinsc/prins-kit/spots.css` | barre du haut des éditeurs (logo, contexte, actions, menus, action principale ; boutons `.ic`, `.ghost`, `.export`), menus « spots » (la partie survolée reste claire ; `spots` sur le conteneur, `data-spot` sur la racine, teinte `--kit-spot-shade`) |
| `ShotTimeline`, `ShotStudio`, `createShotLibrary`, `SurfaceTiles`, `CamGrid`, `CamGridPick` | timeline du studio vidéo et son état (durée tapée dans l'horloge ; toute durée passe par `studio.setDuration`, les clés gardent leur instant en secondes : `retimeShot` de `three/shot.js`), « Mes mouvements », tuiles des surfaces, quadrillage de la caméra qui filme |
| `SupportCard` + `KOFI_URL`, `KOFI_BLUE` | encart Ko-fi (`ko-fi.com/eleazar_k`), assets officiels Ko-fi (AVIF) dans `src/assets/` |
| `KofiCup` | tasse officielle Ko-fi (`size`, `alt`), pour le bouton de soutien des barres d'outils |
| `ToolSwitcher` + `TOOLS`, `toolHref`, `pick`, `toolById` | menu « Outils kltk », registre des outils |
| `BlondelLogo` | logo de Blondel (2026-12-11) : `size` = hauteur du B, `name` = logo entier (nom en `currentColor`, B vert selon le thème), `mono`. Tracés GÉNÉRÉS dans `blondel-brand.js` par `blondel/docs/logo/kit/build.py` (aussi exportés : `BLONDEL_SYMBOL`, `BLONDEL_WORD`, `BLONDEL_METRICS`, `BLONDEL_COLORS`) : ne jamais les retoucher à la main |
| `@prinsc/prins-kit/server` | `createLeadHandler`, `createFeedbackHandler` (relais vers admin.kltk.be) |
| `@prinsc/prins-kit/auth` | comptes par le studio : `createViewerHandle` (`locals.supabase` + `locals.viewer`), `createLoginHandler` (`/auth/login`, pose le `state`), `createSsoHandler` (`/auth/sso`, exige ce `state`), `createLogoutHandler`, `loginUrl` (→ `/auth/login` de l'outil), `studioUrl` ; `viewerHandle` (viewer nul) pour un outil sans compte. Voir l'en-tête de `src/auth/index.js` |

Photos des matières : `src/assets/materials/<id>.webp` + une ligne dans `src/ui/materialPhotos.js` ; comment les faire :
`../slatshape/scripts/materials/README.md` (dépôt privé : ce dépôt-ci est PUBLIC, n'y mettre ni notes de compte, ni liens
personnels). Une matière ou un prix se corrige ICI, jamais dans un outil.

Règles :
- **Pas d'i18n propre.** Tout texte visible arrive en prop. Seules exceptions : noms/taglines
  du registre `TOOLS` et textes du sélecteur (`SWITCHER_TEXT`), qui n'appartiennent à aucun outil.
- **Les composants ne lisent QUE des `--kit-*`.** Les outils aliasent leurs anciens noms
  (`--panel: var(--kit-surface)`), jamais l'inverse.
- **Le kit ne lit jamais l'environnement.** Les handlers serveur reçoivent `apiKey` en fonction.
- `src/cnc/` est du **JS pur** (aucun DOM, aucun Svelte), comme `src/server/` et `src/auth/`.
- `src/server/` et `src/auth/` sont du **Node pur** (aucun import SvelteKit, aucun `.svelte`) :
  testés par `node --test`, importables depuis un `+server.js` sans tirer de composant.
- **Paquet source, sans build** : on publie `src/` tel quel (JS + `.svelte` + CSS). Le champ
  `svelte` / la condition d'export `svelte` laissent vite-plugin-svelte compiler dans l'outil.
  Ne pas introduire de TypeScript ni d'étape de build sans raison.
- `svelte` et `lucide-svelte` en `peerDependencies`. Pas d'icône Zap/éclair.
- Ajouter un outil = une entrée dans `TOOLS` (`id`, `url`, `icon`, `langs`, `name`, `tagline`)
  + une icône dans `ToolSwitcher` si ce n'est ni `stairs` (logo de Blondel) ni `network`.

## Changer quelque chose dans le kit

Depuis n'importe quel outil, modifier le kit est autorisé sans demander (utilisateur, 2026-10-19).

1. Modifier ici, `npm test`.
2. `npm version patch` (correctif) ou `minor` (nouveauté / API changée : en `0.x` une mineure
   peut casser), noter dans `CHANGELOG.md`.
3. Publier : `git push --follow-tags` (le workflow `.github/workflows/publish.yml` publie sur
   tag `v*` une fois le *trusted publisher* configuré sur npmjs.com), sinon à la main
   `npm publish --access public`.
4. Dans chaque outil concerné : `npm i @prinsc/prins-kit@<version>`, `npm test`, `npm run build`,
   commit du lockfile, push → Coolify redéploie. Dependabot ouvre aussi la PR tout seul.

Tester avant de publier : `npm pack` ici, puis dans l'outil
`npm i ../prins-kit/prinsc-prins-kit-<version>.tgz` - **sans commiter** ce `package.json`
(un `file:` ne se résout pas sur Coolify), ou `npm link`.

Tant qu'une version n'est pas publiée et adoptée par un outil, elle n'existe pas pour lui :
c'est voulu (le lockfile fige la version, une modif du kit ne casse jamais un outil en douce).
