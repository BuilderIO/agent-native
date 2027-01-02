import type { PluralLocaleMessages } from "./en-US";
import howto from "./guides/fr-FR/howto.json";
export { default as about } from "./guides/fr-FR/app-about.json";
export { default as modBenefits } from "./guides/fr-FR/mod-benefits.json";

const frFR = {
  alternatives: {
    intro:
      "Quelle application pourrait remplacer celle que vous utilisez ? Comparez les fonctions et les formats de fichiers pour voir ce qui changerait dans votre travail.",
    linkTitle: "Alternatives à {{product}}",
    hub: "Alternatives gratuites",
    title: "Alternatives open source à {{product}}",
    compareApps: "Comparer les applications",
    guideTitle: "Meilleures alternatives gratuites à {{product}} en 2027",
    workflow: "Fonctionnalités",
    compare: "Comparer",
    diagram: {
      title: "Comparatif de tldraw et d’Excalidraw",
      test: "Compatibilité du presse-papiers",
      steps:
        "Ouvrez l’un des fichiers dans son éditeur et déplacez le bloc « Triage ». Les deux flèches devraient le suivre. Nous avons copié les trois blocs d’Excalidraw dans tldraw, enregistré les deux dessins et rouvert chacun d’eux. Les trois libellés étaient intacts et les deux flèches ont suivi le bloc déplacé de 130 px.",
      colors: "Couleurs de remplissage",
      fix: "Les fonds bleu, violet et vert sont tous devenus gris dans tldraw. Nous avons changé uniquement les couleurs de fond dans Excalidraw et répété le transfert. Cette fois, les trois couleurs restaient distinctes. Si la couleur indique un état, conservez les libellés.",
      original: "Original dans Excalidraw",
      imported: "Après collage dans tldraw",
      retry: "Après changement de palette",
      files: "Télécharger la deuxième paire de fichiers",
      method:
        "Essai en local avec Excalidraw 0.18.1 et tldraw 5.7.0 en simulant le collage dans le navigateur. Les résultats peuvent varier selon la version.",
      download: "Télécharger {{file}}",
    },
    trials: {
      granola:
        "Meetily, Anarlog et Yogurt peuvent résumer vos appels sur votre propre ordinateur. Enregistrez d’abord un court appel d’essai, puis vérifiez les noms et les dates.",
      "wispr-flow":
        "Hex a collé au curseur et supprimé les mots de remplissage dans notre test Linux, et a continué hors ligne. Handy est une dictée hors ligne simple et OpenWhispr ajoute le nettoyage et la traduction. Quel que soit ton choix, dis le même nom et la même phrase dans chaque app et vérifie les noms écrits, même ceux que tu as ajoutés au vocabulaire.",
      "openai-skydive":
        "Sur Mac, Freefall se rapproche le plus de Skydive gratuitement. Opensky, DeskDive et LocalDive demandent plus de vérification. Quelle que soit celle que vous essayez, commencez par quelque chose de petit et ouvrez le fichier pour vous assurer qu’il est juste.",
      tldraw:
        "Pour esquisser une idée à plusieurs, Excalidraw propose une session en temps réel chiffrée de bout en bout. Si vous préférez répartir vos schémas sur plusieurs pages d’un même fichier, choisissez tldraw.",
      "google-docs":
        "Révise une copie dans WordCraft avec le suivi des modifications. Si ton équipe travaille en temps réel, vérifie cette fonction avant de migrer.",
      outlook:
        "MailCraft rassemble courriels, rendez-vous, contacts et tâches dans une seule fenêtre. L'édition navigateur ouvre une boîte de réception d'exemple hors ligne, ce qui vous permet d'explorer la mise en page sans connecter votre compte. Sur un Mac, Get installe l'édition Mac.",
      figma:
        "Ouvre un fichier Figma dans OpenPencil. Dans FigCraft, relie deux écrans pour créer un prototype interactif avant de transférer une bibliothèque partagée.",
      "google-photos":
        "Créez un album sous Linux x64 et vérifiez la chronologie et les favoris.",
      finder:
        "Ouvrez un dossier de photos et alternez entre mosaïque et liste.",
      sibelius:
        "Saisissez une courte partition et vérifiez la lecture et la notation.",
      superhuman: "Archivez un fil au clavier, puis retrouvez-le.",
      "apple-notes":
        "Étiquetez trois notes et cherchez un mot dans leur contenu.",
      chatgpt:
        "Connectez votre modèle et comparez sa réponse à une demande habituelle.",
      arc: "Ouvrez deux espaces de travail et vérifiez quels onglets reviennent au redémarrage.",
      dropbox:
        "Synchronisez un dossier test entre deux appareils puis déconnectez-en un.",
      pitch:
        "Créez une diapositive interactive en React et projetez-la sur l’écran prévu.",
      typora:
        "Collez un tableau Markdown et du code, puis vérifiez l’aperçu en les modifiant.",
      "google-chrome":
        "Testez la connexion et le paiement avec le blocage des traqueurs activé.",
      onenote:
        "NoteCraft garde vos notes dans l’application, sur votre ordinateur.",
      "google-sheets":
        "Recréez une feuille avec formules et filtres. Cette version d’Univer ne lit ni n’exporte les fichiers Excel.",
      "vs-code":
        "VS Code (OSS) réunit Git et le terminal dans une même fenêtre. Cherchez vos extensions sur Open VSX. Sur un Mac avec puce Apple, Lapce propose les commandes de Vim et CodeEdit une interface native écrite en Swift.",
      warp: "Divisez le terminal et testez vos raccourcis dans les deux volets.",
      "claude-code":
        "Connectez un fournisseur de modèles et vérifiez le diff d’une petite modification.",
      manus:
        "Examinez une session locale avant d’activer les canaux ou les tâches planifiées.",
      conductor:
        "Demandez une modification sur un fichier et comparez l’explication au diff Git.",
      "dbdiagram-io":
        "Reliez deux tables et vérifiez la clé étrangère du SQL généré.",
      tableplus:
        "Testez une requête en lecture seule dans DBeaver et vérifiez les types de colonnes.",
      amplitude:
        "Connectez votre projet PostHog Cloud et comparez l’entonnoir sur la même période.",
      omnigraffle:
        "Ajoutez une branche à un graphe DOT et vérifiez la disposition automatique.",
      midjourney:
        "Lancez le flux initial puis vérifiez les modèles et la mémoire nécessaires.",
      "final-cut-pro":
        "Montez un entretien à deux angles et vérifiez la synchronisation des voix.",
      "ableton-live":
        "Superposez rythme et mélodie et écoutez la jonction de la boucle.",
      photoshop:
        "Modifiez un masque dans une copie d’un PSD multicalque. Rouvrez le fichier et comparez les contours et la fusion.",
      illustrator:
        "Testez un logo aux tracés imbriqués. Vérifiez ses courbes à la taille d’impression et son icône à 16 pixels.",
      notion:
        "Recréez un projet avec une note et une base de données. Vérifiez les liens entre les fiches et les droits de l’équipe.",
      capcut:
        "Montez une vidéo verticale en musique. Vérifiez le cadrage et la synchronisation du son sur téléphone.",
      gmail:
        "Gardez votre compte Gmail. Répondez dans un fil et vérifiez les envois dans les deux clients.",
      "google-calendar":
        "Gardez votre compte Google. Comparez la prochaine réunion récurrente sur les deux calendriers dans plusieurs fuseaux horaires.",
      miro: "Dessinez un arbre de décision à deux. Préférez-vous le dessin libre ou un diagramme modifiable en texte ?",
      "premiere-pro":
        "Montez une scène avec dialogues et musique. Vérifiez la synchronisation à chaque coupe.",
      pixelmator:
        "Sur un portrait détaillé, comparez une retouche masquée à un réglage des couleurs sur le fichier brut.",
      lightroom:
        "Développez une photo brute à contre-jour. Vérifiez le détail des ombres et les tons chair.",
      "after-effects":
        "Recréez un générique court. Vérifiez le rythme et la transparence sur la vidéo de fond.",
      indesign:
        "Composez une double page avec un titre sur plusieurs colonnes. Contrôlez les lignes, les fonds perdus et les marges sur une épreuve.",
      acrobat:
        "Déplacez deux pages dans une copie du PDF. Contrôlez les liens, la sélection du texte et la protection.",
      powerpoint:
        "Recréez une diapositive avec des polices personnalisées et un graphique. Vérifiez les retours à la ligne en projection.",
      excel:
        "Copiez une feuille avec des formules. Modifiez une valeur et comparez les totaux, les dates et les arrondis.",
      word: "Mettez en forme des titres et tableaux. Comparez les sauts de page et les polices sur un autre ordinateur.",
      todoist:
        "Planifiez trois tâches avec des échéances distinctes. Chronométrez une session et vérifiez les reports au lendemain.",
      loom: "Enregistrez un tutoriel court. Vérifiez les petits caractères, le son du micro et les droits d’accès au lien.",
      cursor:
        "Demandez une modification dans un projet de test. Examinez les différences et lancez les tests avant de l’accepter.",
      datagrip:
        "Utilisez une base de test en lecture seule. Comparez le résultat d’une requête et les types des colonnes.",
      lucidchart:
        "Dessinez une relation un-à-plusieurs. Choisissez entre un diagramme modifiable, du SQL et une source texte.",
      tinypng:
        "Compressez un logo transparent et une photo. Comparez les tailles et examinez les contours à taille réelle.",
      audition:
        "Enregistrez une voix sur un fond sonore. Repérez au casque les saturations et les transitions brusques.",
      autocad:
        "Dessinez une pièce cotée. Vérifiez les unités, les dimensions et l’échelle sur papier.",
      solidworks:
        "Modélisez un support à deux trous. Changez une cote et vérifiez les contraintes.",
      "substance-3d-painter":
        "Peignez sur une couture UV. Examinez-la sous plusieurs angles avant de texturer le modèle.",
      "substance-3d-designer":
        "Créez un matériau répétitif à différentes échelles. Vérifiez les raccords sous plusieurs éclairages.",
    },
  },
  guides: {
    mods: "Mods",
    appTitle: "Utiliser votre première application de bureau",
    appIntro:
      "Essayez FigCraft sur un Mac avec puce Apple. Vous pouvez dessiner et enregistrer sans connecter de fournisseur d’IA.",
    install: "Installer Agent-Native",
    installBody:
      "Ouvrez le DMG, faites glisser Agent-Native dans Applications et lancez-le depuis ce dossier. Pour passer la configuration, choisissez Set up later puis Start without an agent.",
    open: "Ouvrir FigCraft",
    openBody:
      "Ouvrez Apps et mods (appelé Store dans les anciennes versions), cherchez FigCraft et cliquez sur Get. Ouvrez-le depuis My Apps, créez un fichier et dessinez un rectangle.",
    save: "Enregistrer et rouvrir",
    saveBody:
      "Appuyez sur ⌘S, choisissez un dossier puis confirmez avec Enregistrer. Si vous annulez, répétez ⌘S. Fermez le fichier et vérifiez votre dessin avec File → Open.",
  },
  store: {
    howto,
    comfyResizeAlt:
      "L’étape de redimensionnement dans ComfyUI à côté de la photo du papillon en plus petit",
    comfyResizeCaption:
      "ComfyUI redimensionne une photo de papillon et affiche le résultat. Aucun modèle n’est utilisé.",
    codeServerPromoAlt:
      "Saisie de « export const dayPassFee = 15; » dans pricing.ts avec VS Code (OSS).",
    t3PromoAlt:
      "T3 Code ajoute un test au projet trail-log, lance les tests et montre que les quatre ont réussi.",
    photocraftPromoAlt:
      "L’ajustement de Curves dans PhotoCraft éclaircit toute la photo de montagne, puis restaure la luminosité d’origine.",
    figcraftPromoAlt:
      "Dans FigCraft, la photo du phare s’étend sur la mise en page Pacific Light, puis ses coins sont arrondis.",
    hyperframesPromoAlt:
      "Parcours du projet de démarrage « My first video » dans HyperFrames avec la timeline visible.",
    opencodePromoAlt:
      "OpenCode avec un petit projet fictif, trail-log, ouvert. La saisie de @src dans la zone de message affiche le dossier src et ses fichiers TypeScript et CSS, la liste défile, puis la zone est vidée.",
    clipsChaptersAlt:
      "Le mod « Copy chapters » de Clips affiche les titres de cinq chapitres et leur heure de début.",
    clipsLoopAlt:
      "Le mod « Loop selection » de Clips répète le passage surligné dans la transcription.",
    cliDesktop: "Application de bureau Agent-Native",
    cliDownload: "Télécharger pour {{platform}}",
    cliTitle: "Trois façons de modifier une app",
    cliBody:
      "Choisissez un mod dans l’app de bureau et cliquez sur Obtenir, lancez une commande dans le terminal ou demandez à votre agent de programmation d’utiliser la compétence an-mod.",
    cliSetup: "Consulter le guide de la compétence et de la CLI",
    cliTerminal: "Terminal",
    cliSkills: "Compétences de l’agent",
    optionalMod: "Mod facultatif",
    macApp: "App Mac.",
    openCodeFiles:
      "Saisissez @src dans OpenCode pour voir les fichiers à ajouter à la conversation.",
    t3Tests:
      "T3 Code indique que les quatre tests ont réussi après l’ajout d’un test pour une liste vide.",
    exampleAnswer: "Réponse d’exemple.",
    fullComparison: "Lire le comparatif complet",
    modsIntro:
      "Les mods permettent d’ajouter des fonctionnalités ou de modifier l’apparence et le fonctionnement de l’application.",
    modsDescription:
      "Cherche des mods par application ou par tâche, découvre les changements et ouvre-les dans Agent-Native.",
    modsWhat: {
      heading: "Fais fonctionner une application à ta façon",
      intro:
        "Plus de place pour une photo ou un nouvel outil dans votre éditeur ? Choisissez un mod ci-dessous ou demandez à votre agent IA de le créer.",
      all: "Tous",
      title: "Personnalisez vos applications open source avec des mods",
      body: "Ajoute un mod créé par quelqu’un d’autre, ou décris la modification voulue et demande à ton agent de la faire. Tu peux retirer un mod quand tu veux, ou partager le tien pour que d’autres l’utilisent. Les mods fonctionnent avec de nombreuses applications gratuites et open source d’Apps et mods.",
      developers:
        "Pour les développeurs, c’est comme un gestionnaire de paquets pour les modifications du code source d’une application.",
      guide: "Comment fonctionnent les mods",
      darkroomBefore:
        "Une photo de lac de montagne, avec des menus au-dessus et des panneaux ancrés à droite.",
      darkroomAfter:
        "La même photo remplit la fenêtre, avec un panneau de couleurs et des outils flottants par-dessus.",
      with: "{{app}} avec le mod {{mod}}",
    },
    univerLimit:
      "Cette édition d’Univer ne permet pas d’importer ni d’exporter des fichiers Excel.",
    modGuides: {
      "photocraft-clean-cutout": {
        task: "Détourage précis",
        workflow:
          "Supprimez le fond ou sélectionnez le sujet avec la détection Apple sous macOS 14 ou version ultérieure.",
        alt: "Détourage précis",
      },
      "lightcraft-darkroom": {
        task: "Thème Darkroom",
        workflow:
          "Dans Affichage → Apparence, choisissez Darkroom pour ses panneaux flottants et sa barre fine.",
        alt: "Thème Darkroom",
      },
      "figcraft-pdf-page-order": {
        task: "Ordre des pages PDF",
        workflow:
          "Dans Fichier, réorganisez les cadres du PDF sans les déplacer sur la toile.",
        alt: "Ordre des pages PDF",
      },
      "thread-notifications": {
        task: "Notifications par fil",
        workflow:
          "Faites un clic droit sur un fil pour activer les alertes, le son ou le mode silencieux pour ce fil.",
        alt: "Notifications par fil",
      },
      "thread-compaction": {
        task: "Choisissez ce que votre agent retient",
        workflow:
          "Faites un clic droit sur un fil et choisissez Compaction → Loop. Chaque tour commence avec la note du fil. Cliquez sur l’icône de boucle pour la modifier. L’historique reste visible.",
        alt: "Le menu Compaction affiche Standard, Eager, Stateless et Loop. Loop est sélectionné.",
      },
      captains: {
        task: "Confiez un rôle à chaque agent",
        workflow:
          "Créez un capitaine dans la barre latérale et décrivez sa mission. Ouvrez son profil pour reprendre la conversation ou retrouver ses fils.",
        alt: "Les portraits pixelisés des capitaines au-dessus des fils dans T3 Code.",
        link: "Captains · @be_arsh",
      },
      foyer: {
        link: "Foyer · @_spacepi",
        task: "Repérez les demandes en attente",
        workflow:
          "Depuis l’accueil, répondez aux questions, consultez les échecs et reprenez un chat. Choisissez vos cartes et votre fond dans Customize Foyer. Fleet et Activité en direct sont inclus.",
        alt: "Accueil avec boîte de réception et chats récents",
      },
      "foyer-fleet": {
        link: "Foyer · @_spacepi",
        task: "Disposez vos chats sur un canevas",
        workflow:
          "Ouvrez Fleet à côté de la recherche. Rapprochez les cartes, filtrez avec Live ou cliquez sur un titre pour ouvrir le chat.",
        alt: "Six cartes de chat reliées à un ordinateur",
      },
      "foyer-activity": {
        link: "Foyer · @_spacepi",
        task: "Suivez les fichiers lus et modifiés par l’agent",
        workflow:
          "Cliquez sur l’icône de pulsation dans le chat. Dans Touched, ouvrez l’historique d’un fichier. Activez Follow dans Files pour suivre l’agent de dossier en dossier.",
        alt: "Trois fichiers modifiés à côté du chat",
      },
      "j3-code": {
        link: "J3 Code · @worlz_",
        task: "Offrez à T3 Code un espace compact effet verre",
        workflow:
          "Affichez les discussions sur une seule ligne par défaut, placez les compétences en tête du menu / et archivez les discussions terminées après confirmation. Inclut Panneau d’espace de travail et Sélecteur d’images.",
        alt: "Discussion de liste de lancement et fils compacts avec détails de l’espace de travail.",
      },
      "workspace-panel": {
        link: "J3 Code · @worlz_",
        task: "Rassemblez détails de l’espace de travail et utilisation dans un panneau latéral",
        workflow:
          "Ouvrez le panneau latéral droit compact inspiré de J3 via le contrôle natif des détails du fil pour consulter l’espace de travail et l’utilisation ensemble. Repliez les sections au besoin.",
        alt: "Espace de travail et utilisation dans le panneau latéral.",
      },
      "image-switcher": {
        link: "J3 Code · @worlz_",
        task: "Passez directement d’une image à l’autre dans un groupe",
        workflow:
          "Ouvrez un groupe d’images dans T3 Code sur ordinateur et cliquez sur les boutons nommés sous l’aperçu pour basculer directement entre elles. Les touches fléchées fonctionnent toujours.",
        alt: "Glacier.png sélectionnée entre Dusk.png et Sunrise.png.",
      },
      "actual-budget-check-balances": {
        task: "Vérifie un export YNAB avant de l’importer",
        workflow:
          "Choisis Import my budget → nYNAB → Check balances without importing, puis sélectionne l’export JSON de ton plan. Les comptes dont le solde indiqué diffère de leurs opérations apparaissent en premier, avec la mention Different. Les totaux comprennent les opérations futures, donc un écart peut venir de la date de l’export. Rien n’est importé tant que tu ne reviens pas en arrière pour choisir à nouveau le fichier.",
        alt: "La fenêtre Check balances affiche trois comptes. Everyday Card porte la mention Different et les deux autres la mention Matches.",
      },
      "actual-budget-find-repeats": {
        task: "Trouve les paiements peut-être saisis deux fois",
        workflow:
          "Ouvre un compte, efface la recherche et les filtres, puis choisis Find possible duplicates dans le menu du compte. Les paiements ou dépôts ayant le même bénéficiaire, la même date et le même montant s’affichent l’un sous l’autre. Lis les notes avant de supprimer quoi que ce soit, car deux entrées identiques peuvent être réelles. Relance la vérification après une modification.",
        alt: "Everyday Card filtré sur trois paires de paiements identiques à un cinéma, une station-service et une épicerie.",
      },
      "mailcraft-split-inbox": {
        task: "Essayer les onglets séparés dans la boîte d’exemple de MailCraft",
        workflow:
          "Dans la boîte d’exemple, ouvrez le menu By Date et choisissez Split inbox. Basculez entre Direct et Lists au-dessus des messages. Appuyez sur Esc pour revoir tous les messages d’exemple ensemble sans les déplacer.",
        alt: "Boîte de réception d’exemple de MailCraft dans l’onglet Direct, avec des messages de collègues et sans newsletters.",
        detailAlt:
          "La même boîte de réception dans l’onglet Lists, avec des newsletters et des notifications automatiques.",
      },
      "figcraft-swatch-pinning": {
        task: "Garde les couleurs de ta marque à portée de clic",
        workflow:
          "Sélectionne un calque et ouvre son sélecteur de couleur Fill. Fais un clic droit sur une pastille et choisis Pin swatch. Les pastilles épinglées passent en tête et gagnent un contour, comme ici celles en bleu canard, indigo et rouge. Clique sur n’importe quelle pastille pour appliquer sa couleur. Pour retirer une épingle, fais un clic droit sur la pastille et choisis Unpin swatch.",
        alt: "Un sélecteur de couleur avec trois pastilles épinglées et entourées au début de la grille, et un menu Pin swatch ouvert.",
      },
      "figcraft-export-presets": {
        task: "Exporte une affiche en trois tailles PNG",
        workflow:
          "Sélectionne Festival poster et clique sur + à côté d’Export. Ouvre Presets et choisis PNG 1x, 2x, 3x. Tu obtiens trois lignes, avec les suffixes @2x et @3x pour les plus grandes tailles. Clique sur Export Festival poster. Pour retirer le lot, choisis de nouveau son entrée cochée, ou annule ton dernier choix avec Undo.",
        alt: "Une affiche de festival sélectionnée, avec des lignes d’export PNG en 1x, 2x et 3x sous un bouton Presets fermé.",
      },
      "code-server-modern-workbench": {
        task: "Pose une question sur une fonction sans la quitter",
        workflow:
          "Surligne les lignes 24–27 de welcome.ts et appuie sur Cmd+K, ou Ctrl+K sous Windows et Linux. Tape ta question, vérifie l’étiquette @welcome.ts:24-27, puis appuie sur Return. Le panneau Agents s’ouvre avec ta question déjà saisie, prête à être envoyée. Échap ferme la boîte.",
        alt: "Une boîte de question au-dessus d’une fonction surlignée, étiquetée @welcome.ts:24-27.",
      },
      "excalidraw-select-branch": {
        task: "Déplace une branche d’un organigramme de pipeline de déploiement",
        workflow:
          "Fais un clic droit sur Staging Build et choisis Sélectionner la branche. Staging Build, Canary 10%, Prod Release et les flèches qui les relient sont sélectionnés ensemble. Fais glisser la branche dans un espace libre : la branche Preview Deploy reste en place tandis que la flèche venant de CI Checks reste attachée. Tu peux aussi recolorer la sélection, annuler le déplacement ou cliquer sur le canevas vide pour la désélectionner.",
        alt: "Un organigramme CI/CD Release Pipeline dans Excalidraw avec Staging Build, Canary 10%, Prod Release et leurs flèches sélectionnés et déplacés ensemble en une seule branche sous la branche Preview Deploy.",
      },
      "excalidraw-insert-equation": {
        task: "Ajoute la formule de l’écart type à un tableau",
        workflow:
          "Ouvre Plus d’outils dans la barre d’outils et choisis Equation. Remplace l’exemple dans le champ LaTeX par le code ci-dessous. Dès que l’aperçu apparaît, appuie sur Enter. La formule se pose sur ton tableau avec σ, une longue racine carrée et une somme allant de i = 1 à N. Pour fermer la boîte sans rien ajouter, clique sur Annuler.",
        alt: "Un tableau Excalidraw sombre intitulé Population standard deviation, avec la formule à racine carrée de sigma composée en grand sous une question en bleu sur des scores.",
      },
      "squoosh-crop-freely": {
        task: "Recadre une photo de montagne sur son arête",
        workflow:
          "Dans le panneau Edit, clique sur Crop. Fais glisser les coins et les bords du cadre pour l’ajuster à l’arête, ou fais glisser à l’intérieur pour le déplacer. Un glissement à l’extérieur trace un nouveau cadre. Surveille la taille affichée en dessous, par exemple 640 × 440 px. Clique sur Apply pour recadrer les deux côtés, ou appuie sur Échap pour laisser la photo telle qu’elle était. Pour retrouver la photo entière, clique de nouveau sur Crop, puis sur Reset et Apply.",
        alt: "Une photo de montagne dans Squoosh, recadrée sur une partie de son arête, avec 640 × 440 à côté de Crop dans le panneau Edit.",
      },
      "photocraft-keep-the-warp": {
        task: "Remplacer une image déformée en gardant sa courbure",
        workflow:
          "Ouvrez le PSD, sélectionnez l'objet dynamique déformé et choisissez Remplacer le contenu. Choisissez la nouvelle image : elle suit la même courbe. Annuler ramène l'ancienne image, Rétablir la nouvelle. Enregistrez le PSD et rouvrez-le : la courbure est toujours là. La vague illustrée ici utilise un maillage de déformation de 4×2.",
        alt: "Dans PhotoCraft, une nébuleuse verte et dorée suit la même vague après Remplacer le contenu sur un objet dynamique déformé.",
        beforeAlt:
          "Sans le mod, la nouvelle nébuleuse du calque Sheet reste plate.",
      },
      "photocraft-smooth-brush": {
        task: "Tracez des courbes rapides avec moins d’angles visibles",
        workflow:
          "Tracez rapidement une courbe avec un petit pinceau, puis annulez le trait. Reprenez le même tracé avec et sans le mod. Avec le mod, les courbes semblaient plus arrondies.",
        alt: "Dans PhotoCraft, une fioriture cursive noire dessinée rapidement avec un petit pinceau dans le ciel de la photo du phare de Montara. Avec Smooth brush, la courbe est plus arrondie.",
        beforeAlt:
          "Dans PhotoCraft sans Smooth brush, la même fioriture noire montre des angles aux jonctions des positions de la souris.",
      },
      "photocraft-turbo": {
        task: "Ouverture de PSD, export PNG et redimensionnement plus rapides",
        workflow:
          "Accélérez l’ouverture des PSD, la composition des calques, l’export PNG et le redimensionnement bicubique. Le graphique porte sur une autre image. Turbo réutilise les lignes de pixels identiques, ce qui favorise les motifs répétitifs davantage que la plupart des photos.",
        alt: "Photo de 44 Mpx redimensionnée dans Chrome en 2,29 s avec PhotoCraft et 1,06 s avec Turbo.",
        detailAlt:
          "Motif répétitif, PhotoCraft et Turbo en secondes. Ouverture PSD 1,75 et 0,73, export PNG 2,04 et 0,53, redimensionnement 2,22 et 0,51.",
        actionAlt:
          "Option Bicubique dans Taille de l’image, proportions liées à 3 840 × 2 880 pixels.",
      },
      "photocraft-check-fringes": {
        task: "Repère les franges de halo autour d’un détourage",
        workflow:
          "Dans Select and Mask, coche Check fringes sous View Mode. Ce détourage d’un littoral indique « 24 light · 0 dark halo regions ». Clique sur « Light halo · 1140 px » dans la liste pour zoomer sur ce bord. Décoche Check fringes pour revenir à ta vue précédente. La vérification ne modifie aucun pixel.",
        alt: "Select and Mask dans PhotoCraft avec Check fringes activé : un appareil photo détouré sur un cache sombre, des zones de halo encadrées en cyan et magenta, et la liste des zones.",
      },
      "lightcraft-focus-peaking": {
        task: "Vérifie quels détails sont nets",
        workflow:
          "Ouvre une photo dans la Loupe et choisis View → Loupe Overlay → Focus Peaking. Des marques ambrées suivent les contours les plus nets des arbres et les reflets dans l’eau, tandis que les zones plus douces restent sans marque. Appuie sur Échap pour les désactiver. Ta photo et ses retouches restent inchangées.",
        alt: "Une photo de paysage dans LightCraft, avec des conifères qui se reflètent dans un lac et des marques de netteté ambrées le long des arbres et sur les reflets dans l’eau.",
      },
      "lightcraft-blink-compare": {
        task: "Alterne entre deux versions d’une photo de montagne",
        workflow:
          "Avec deux photos sélectionnées, choisis View → Compare, puis View → Before/After → Blink Compare. Elles se remplacent sans arrêt au même endroit, et une étiquette nomme celle qui est affichée, ici « Candidate · Matterhorn.png ». Guette les décalages sur l’arête et les nuages. Appuie sur Échap pour revenir à l’affichage côte à côte. Le clignotement ne note et ne modifie rien.",
        alt: "LightCraft affiche une photo de fleur violette dans un seul volet, étiquetée Candidate · LC01249.JPG, au-dessus d’une pellicule avec deux versions de cette photo.",
      },
      "vectorcraft-compare-gaps": {
        task: "Trouve le badge décalé dans une rangée",
        workflow:
          "Sélectionne les six badges de la rangée du milieu et choisis Object → Align → Compare Gaps. Une bande orange remplit le grand espace, avec l’étiquette « Gap 48 px, typical 24 px », et la barre d’état le situe à l’écart 4 sur 5. Appuie sur Échap pour effacer la bande. Tes formes et ta sélection restent telles quelles.",
        alt: "Six tuiles colorées sélectionnées en rangée dans VectorCraft, avec une bande orange dans un grand espace, étiquetée Gap 48 px, typical 24 px.",
      },
      "vectorcraft-flag-fractional-edges": {
        task: "Repère les bords au demi-pixel avant un export PNG",
        workflow:
          "Sans rien sélectionner, choisis File → Export → Flag Fractional Edges pour vérifier tout le dessin. Ici, la barre d’état indique « 3 objects have fractional edges at 1x ». Survole-la pour afficher la liste. Des étiquettes nomment chaque problème, par exemple « Cafe: left, right 0.5 px ». Rien n’est déplacé. Appuie sur Échap pour effacer les marques.",
        alt: "Trois rangées de badges d’icônes colorés dans VectorCraft, dont trois ont un contour orange en pointillés et une étiquette indiquant les bords fractionnaires.",
      },
      "squoosh-presets": {
        task: "Allège une photo pour la bannière d’une page web",
        workflow:
          "Ouvre une photo et choisis Web hero dans le menu à côté de Compress. Squoosh passe en AVIF à la qualité 48, et cette photo de phare de 2,85 MB descend à 212 kB. Avatar utilise WebP à la qualité 80 et arrive à 406 kB. Fais glisser la séparation sur les arbres pour comparer les détails. Si tu déplaces le curseur Quality, le menu passe à Custom.",
        alt: "Une photo de panda roux dans Squoosh avec la recette Web hero sélectionnée, en AVIF à la qualité 48, et un fichier 82 % plus petit que l’original.",
      },
      "openpencil-preview-breakpoints": {
        task: "Vérifie comment une page de boutique tient sur un téléphone",
        workflow:
          "Sélectionne le cadre qui contient la page et choisis View → Preview breakpoints. La page de la boutique apparaît à 390, 768 et 1280 pixels. Ses quatre produits tiennent sur une seule rangée sur ordinateur, forment deux rangées sur tablette et s’empilent en une colonne sur téléphone. Vérifie les boutons Add to bag à chaque largeur, puis appuie sur Échap pour revenir à l’édition.",
        alt: "Une page de paiement affichée côte à côte aux largeurs téléphone, tablette et ordinateur de 390, 768 et 1280 pixels.",
      },
      "excalidraw-code-window": {
        task: "Montre une fonction à côté de ton schéma",
        workflow:
          "Clique sur le bouton Code Window dans la barre d’outils. Une fenêtre sombre avec un exemple de code apparaît à un endroit libre du tableau, ici sous Auth Middleware dans le schéma API Request Pipeline. Double-clique sur le code, sélectionne tout et remplace-le par ta propre fonction, par exemple verifyToken. Appuie sur Échap pour terminer et voir la coloration syntaxique. Pour retirer la fenêtre, sélectionne-la et appuie sur Suppr.",
        alt: "Un schéma API Request Pipeline dans Excalidraw montrant Client Request, Rate Limiter, Auth Middleware et Orders API au-dessus d’une fenêtre de code sombre TypeScript contenant la fonction verifyToken.",
      },
      "photocraft-history-wipe": {
        task: "Compare une retouche avec la photo d’origine",
        workflow:
          "Ouvre le panneau History. Dans la liste en haut, l’instantané pris à l’ouverture du fichier est sélectionné au départ. Clique sur Pin Wipe. Le côté gauche montre l’affiche d’origine en bleu canard et jaune, et le côté droit la montre en noir et blanc. Fais glisser la poignée sur le titre pour comparer le lettrage. Appuie sur Échap pour fermer la comparaison et garder tes retouches.",
        alt: "Une affiche de film de surf dans PhotoCraft, coupée par une séparation : l’original en bleu canard et jaune à gauche, la retouche en noir et blanc à droite.",
      },
      "excalidraw-slides": {
        task: "Présente le lancement d’un produit depuis ton tableau blanc",
        workflow:
          "Dessine un cadre autour de chaque partie du tableau que tu veux montrer. Choisis Present frames dans le menu, ou appuie sur Alt+P (Option+P sur Mac), puis passe d’un cadre à l’autre avec les touches fléchées ou les flèches dans le coin. Cette présentation de lancement compte trois cadres, de Q2 Launch Roadmap et Release Architecture jusqu’à Rollout Gates à 3 / 3. Pour commencer à une diapositive précise, sélectionne d’abord son cadre. Appuie sur Échap pour revenir au tableau.",
        alt: "La troisième des trois diapositives montre Rollout Gates avec les étapes 10% Canary, 50% Cohort et 100% GA et le compteur 3 / 3 dans le coin.",
      },
      "photocraft-darkroom": {
        task: "Concentre-toi sur les couleurs d'une photo",
        workflow:
          "Dans Darkroom Layout, juge un réglage de couleur à partir de la photographie elle-même. Choisis une plage dans Color & Tone, puis déplace le curseur de saturation petit à petit. Surveille les ombres de la montagne et le ciel pour qu'un bleu plus soutenu n'efface pas le détail des rochers.",
        alt: "Un lac de montagne remplit la zone PhotoCraft entre les panneaux Layers et Color Adjustments.",
      },
      "appflowy-export-markdown": {
        task: "Exporter un dossier de notes en Markdown",
        workflow:
          "Ouvre le menu à côté d'une page ou d'un espace et choisis Export Markdown. Choisis une destination pour le nouveau dossier, puis ouvre l'un des fichiers dans un éditeur de texte pour vérifier les titres, les listes et les blocs de code. Pour tout l'espace de travail, commence dans Settings sous Manage data. Les bases de données et les pièces jointes restent dans AppFlowy.",
        alt: "La commande Export Markdown à côté d'un plan de version avec une liste de contrôle et un tableau.",
        detailAlt:
          "À côté de l’arborescence des fichiers Markdown, Release plan.md affiche la liste de contrôle, le tableau de déploiement et le bloc de code exportés.",
        link: "Utilisateurs d'AppFlowy sur l'export d'une collection de notes",
      },
      "dbeaver-copy-mermaid": {
        task: "Copier un schéma de base de données dans un README",
        workflow:
          "Sélectionne les tables liées dans le navigateur de base de données de DBeaver, clique avec le bouton droit et choisis Copy Mermaid. Compare le schéma avec le Markdown généré avant de le coller dans ton README. Quand une colonne change, tu peux modifier le schéma sous forme de texte à côté du code.",
        alt: "Équipes, projets et jalons reliés par des clés étrangères à côté de la source Mermaid.",
        detailAlt:
          "DBeaver affiche le diagramme des clients, des commandes et des reçus à côté du code Mermaid et confirme la copie dans le presse-papiers.",
        link: "Une demande de schémas Mermaid dans DBeaver",
      },
      "excalidraw-highlight-words": {
        task: "Surligne une partie d'un paragraphe",
        workflow:
          "Double-clique sur une zone de texte et sélectionne uniquement les mots à marquer, comme « before Friday deploy » ou « Session Cache ». Choisis une couleur sous Highlight dans le panneau de gauche. Si la date limite change, modifie la phrase sur place. Clique dans un surlignage pour changer ou effacer sa couleur sans déplacer le reste du paragraphe.",
        alt: "Dans un schéma Auth & Session Architecture dans Excalidraw, les mots « before Friday deploy » sont surlignés en jaune et « Session Cache » en vert dans une même note.",
        link: "Pourquoi les utilisateurs d'Excalidraw voulaient un surlignage par mot",
      },
      "excalidraw-run-diagram": {
        task: "Suivre l’envoi d’une photo étape par étape",
        workflow:
          "Cliquez sur Originals, puis sur le bouton de lecture qui apparaît à côté. Une impulsion parcourt les flèches, se divise à Upload topic et atteint Gallery et Photo index. Faites glisser la pointe de la flèche de Gallery vers Review et relancez la lecture. Cette fois, l’impulsion atteint Review au lieu de Gallery. Appuyez sur Échap pour l’arrêter avant la fin.",
        alt: "Dans Excalidraw, un diagramme d’envoi de photos se déroule étape par étape. Une flèche est déplacée de Gallery vers Review, puis le diagramme repart sur le nouveau chemin.",
      },
      "excalidraw-paste-table": {
        task: "Coller des cellules de tableur comme tableau",
        workflow:
          "Copie une plage d’un tableur, y compris la ligne d’en-tête. Colle-la sur le canevas Excalidraw et choisis Table dans la boîte de dialogue de collage. Ici, le tableau collé affiche le responsable, la latence et l’état de mise en production de chaque service sous API Release Readiness. Pour modifier une valeur, double-clique sur la cellule et appuie sur Enter pour éditer son texte.",
        alt: "Un tableau API Release Readiness dans Excalidraw avec un tableau collé listant Service, Owner, Latency et Status pour Auth API, Billing Worker, Search Index et Webhook Queue.",
        detailAlt:
          "Un gros plan du tableau API Release Readiness collé sur le canevas Excalidraw affichant Service, Owner, Latency et Status pour Auth API, Billing Worker, Search Index et Webhook Queue.",
        link: "La demande de la communauté Excalidraw pour des tableaux modifiables",
      },
      "figcraft-compare-gaps": {
        task: "Mesure les espaces entre les cartes",
        workflow:
          "Sélectionne une rangée de calques voisins ou le cadre qui les entoure et choisis View → Compare gaps. Lis les distances entre les cartes voisines. Ici le dernier espace fait 36 pixels alors que les autres font 24, tu vois exactement où la rangée perd son rythme.",
        alt: "Quatre cartes de produits avec des espaces de 24, 24 et 36 pixels et la dernière distance marquée en rouge.",
      },
      "figcraft-merge-shades": {
        task: "Regroupe les couleurs presque identiques",
        workflow:
          "Sélectionne le cadre à nettoyer et choisis Edit → Merge shades. FigCraft regroupe les couleurs similaires et propose la teinte la plus courante dans chaque groupe. Choisis un autre échantillon si ton système de design en impose un, puis vérifie les groupes avant de fusionner.",
        alt: "Un tableau financier avec des groupes d'échantillons gris, violets et verts similaires dans le panneau Merge shades.",
        link: "Comment les designers Figma gèrent les couleurs presque identiques",
      },
      "figcraft-explode-layers": {
        task: "Sélectionner un calque masqué par un autre",
        workflow:
          "Inclinez le cadre actif et écartez ses calques. Sélectionnez celui qui apparaît dans l’intervalle. Le document reste inchangé.",
        beforeAlt: "Les calques se superposent dans la vue à plat du cadre.",
        alt: "Le même cadre incliné en 3D avec un espace entre les calques.",
      },
      "figcraft-simulate-colorblindness": {
        task: "Repérer les couleurs qui se confondent sur une page",
        workflow:
          "Ouvrez View → Color vision et choisissez Deuteranopia. Comparez le bouton et les photos avec l’original. Si un élément ne se distingue que par sa couleur, ajoutez un libellé ou une icône. Revenez à Normal pour vérifier la palette d’origine.",
        alt: "Une page de voyage dans l’aperçu Deuteranopia, où le bouton rouge et les fleurs rouges deviennent olive.",
        beforeAlt:
          "La même page de voyage en mode Normal, avec un bouton rouge, un ciel rose sur le désert et des fleurs rouges et jaunes.",
        link: "Outils de vision des couleurs utilisés par les designers Figma",
      },
      "figcraft-stress-test-text": {
        task: "Teste les libellés de boutons avant la traduction",
        workflow:
          "Sélectionne un cadre et choisis Text → Stress test text. Une copie temporaire apparaît à côté de l'original avec des libellés environ 35% plus longs. Compare les deux boutons de commande et cherche des lettres coupées ou une deuxième ligne avant de décider de l'espace à laisser.",
        alt: "Un écran de commande de café à côté d'une version plus longue avec accents dont le titre et le texte du bouton ne tiennent plus.",
        link: "Comment les équipes design vérifient les mises en page dans plusieurs langues",
      },
      "zed-test-screenshot": {
        requires:
          "Uniquement pour les Mac avec puce Apple. Nécessite les Command Line Tools d’Apple, Rust, CMake, Node.js 22.18 ou version ultérieure et 16 Go d’espace libre. La première installation peut prendre 20 minutes. Les connexions et les clés d’IA sont enregistrées sans chiffrement. Compilé à partir du code source de Zed. Sans lien avec Zed.",
        task: "Voir ce qu’un test de capture a détecté",
        workflow:
          "Dans un projet avec Playwright et des captures de référence enregistrées, cliquez sur le triangle à côté d’un test. Si la page a changé, l’image apparaît sous la ligne en échec. Faites glisser le séparateur pour comparer ou affichez seulement les pixels modifiés. Corrigez la page et relancez le test pour que l’image disparaisse.",
        beforeAlt:
          "Un fichier de test dans Zed avec l’image d’une boutique de lampes sous la ligne en échec. Le bouton Buy now est visible du côté attendu et manque du côté obtenu.",
        alt: "Le même test avec seulement les pixels modifiés. La forme du bouton Buy now manquant ressort en rouge.",
        clipNote: "La vidéo est accélérée.",
      },
      "ghostty-tag-agent": {
        requires:
          "Uniquement pour les Mac avec puce Apple. Nécessite Xcode 26 avec la chaîne d’outils Metal, Zig 0.17.0, gettext, Node.js 22.18 ou version ultérieure, 3 Go d’espace libre, et Claude Code ou Codex avec une session ouverte.",
        task: "Modifier une commande proposée",
        workflow:
          "Sur une ligne de commande vide, tapez @claude ou @codex et posez une question sur l’erreur. L’agent l’explique et saisit une commande à l’invite. Appuyez sur Commande-R pour demander une modification. Rien ne s’exécute tant que vous n’appuyez pas sur Entrée.",
        alt: "Le terminal indique que le port 3000 est réservé. Claude a saisi PORT=3001 npm run dev à l’invite, avec une courte explication en dessous.",
      },
      "ghostty-toggle-tabs": {
        task: "Reviens au dernier onglet de terminal actif",
        workflow:
          "Avec Agent-Native ouvert et l'accès Accessibilité de macOS activé, visite deux onglets dans une fenêtre Ghostty. Appuie sur ⌘B pour revenir à l'onglet précédent, même pendant un flux de journaux. Appuie à nouveau pour revenir à ton shell. ⌘9 sélectionne toujours l'onglet le plus à droite.",
        alt: "Le shell de l’onglet 9 est de nouveau actif et les journaux restent ouverts dans l’onglet 2.",
        beforeAlt:
          "Dans la même fenêtre Ghostty, l’onglet 2 affiche les journaux en direct et l’onglet 9 contient le shell.",
        link: "La demande Ghostty pour un raccourci vers le dernier onglet actif",
      },
      "opendaw-strip-silence": {
        task: "Supprime le silence entre les phrases vocales",
        workflow:
          "Clique avec le bouton droit sur une région audio et choisis Strip silence. Vérifie les espaces ombrés avant d'appliquer la modification. Baisse Threshold pour garder une syllabe douce, augmente Min gap pour garder une courte respiration et règle Fade pour adoucir les coupes. Les phrases restantes restent dans le temps avec les autres pistes.",
        alt: "Dans openDAW, six extraits de chant principal apparaissent au-dessus des pistes continues de chœurs, de piano électrique, de basse et de batterie.",
        detailAlt:
          "Une forme d'onde vocale divisée en six phrases avec des contrôles threshold, gap et fade.",
        link: "Comment les utilisateurs d'Ableton coupent les pauses des clips enregistrés",
      },
      "openpencil-merge-shades": {
        task: "Unifie les teintes presque identiques des formes sélectionnées",
        workflow:
          "Sélectionne les formes et choisis Edit → Merge shades. OpenPencil compare les remplissages et contours pleins visibles, puis utilise la teinte la plus fréquente dans chaque groupe. Si une différence subtile était intentionnelle, annule la fusion en une étape.",
        alt: "Dans OpenPencil, les six arrière-plans d’icônes sélectionnés ont désormais le même gris de remplissage (#404040).",
        detailAlt:
          "Trois échantillons Harbor blue sélectionnés dans OpenPencil, unifiés avec un seul remplissage 2563EB.",
        link: "Une discussion Figma sur le nettoyage des couleurs similaires",
      },
      "openpencil-remap-fonts": {
        task: "Remplace les polices et associe les graisses manquantes",
        workflow:
          "Choisis Text → Remap fonts et définis la portée à la sélection ou à toute la page. Choisis la nouvelle police, puis vérifie les correspondances de graisses. S'il manque Semibold, essaie Medium pour cette ligne et garde Bold pour les titres. Vérifie le nombre de calques concernés avant d'appliquer.",
        alt: "Une correspondance de police de Inter à IBM Plex Sans avec Semibold associé à Medium sur douze calques.",
        link: "Comment les utilisateurs de Figma remplacent les polices dans un design",
      },
      "openpencil-simulate-colorblindness": {
        task: "Prévisualise un design avec une autre vision des couleurs",
        workflow:
          "Choisis View → Color vision → Deuteranopia et regarde les parties de ton design que seule la couleur distingue. Les rouges et les verts peuvent se transformer en nuances voisines d’olive et de brun. Essaie aussi Protanopia et Tritanopia, puis choisis Normal pour retrouver les couleurs. L’aperçu ne touche ni aux remplissages ni aux contours du document.",
        alt: "Les deux courbes des commandes mensuelles sont presque identiques en simulation de deutéranopie.",
        beforeAlt:
          "Le menu Color vision à côté d'un graphique mensuel des commandes avec des séries rouges et vertes.",
        link: "Une discussion sur les aperçus de vision des couleurs en design",
      },
      "vscode-agent-workbench": {
        intro:
          "Gardez le chat à côté du code et parcourez les sessions de vos agents dans leur propre fenêtre. Cette apparence est conçue pour les thèmes sombres. Avec un thème clair ou à contraste élevé, vous retrouvez l’apparence standard de VS Code.",
        requires:
          "Mac uniquement. Nécessite les Xcode Command Line Tools, Node.js 22.18 ou version ultérieure, Git et 12 Go d’espace libre. Pour le chat, il vous faut votre propre agent, et la plupart demandent de se connecter. Avant d’utiliser Start Over ou de modifier un message précédent, faites un commit de votre travail : VS Code peut annuler les modifications apportées aux fichiers par l’agent, ainsi que tout ce que vous avez changé ensuite dans ces fichiers. Pour mettre à jour, quittez My Code, exécutez npx an-mod@latest remove vscode-agent-workbench --repo vscode, puis relancez la commande d’installation.",
        task: "Poser une question sur le code que vous lisez",
        workflow:
          "Appuyez sur Commande-I pour ouvrir le chat. Sélectionnez du code et appuyez sur Commande-L pour le joindre. Appuyez sur Commande-E pour passer de l’éditeur à la fenêtre Agents et inversement. Le projet affiché est fictif.",
        alt: "L’éditeur dans une présentation sombre et compacte, avec un projet fictif nommé tide-clock. Les fichiers sont à gauche, tide.ts au centre et un chat vide à droite.",
      },
      "vscode-code-move": {
        intro:
          "Du code passé dans un autre fichier ressemble à une grosse suppression et à un gros ajout. Regardez-le glisser vers sa nouvelle place, puis lisez ce qui reste.",
        requires:
          "Mac uniquement. Nécessite les Xcode Command Line Tools, Node.js 22.18 ou version ultérieure, Git et 12 Go d’espace libre. La première installation prend environ 5 minutes.",
        task: "Relire du code passé dans un autre fichier",
        workflow:
          "Ouvrez un diff de plusieurs fichiers et appuyez sur Option-F7. Les lignes déplacées se replient en une ligne dans les deux fichiers. Cliquez sur un nom de fichier pour aller à l’autre bout. Les lignes qui ont aussi été modifiées restent visibles.",
        alt: "Une comparaison dans VS Code où une classe est passée dans son propre fichier. Le bloc glisse de l’ancien fichier vers le nouveau et se replie en une ligne qui indique d’où il vient. Puis les lignes reviennent.",
      },
      "vscode-pr-map": {
        intro:
          "Ouvrez une pull request et voyez chaque fichier modifié sous forme de tuile, groupé par dossier. Plus la modification est importante, plus la tuile est grande.",
        requires:
          "Mac uniquement. Nécessite les Xcode Command Line Tools, Node.js 22.18 ou version ultérieure, et Git. Les pull requests privées ne s’ouvrent pas depuis leur adresse. Comparez plutôt les branches sur votre Mac.",
        task: "Se repérer dans une grande pull request",
        workflow:
          "Choisissez Pull Request Map: Open Comparison dans la palette de commandes et collez l’adresse d’une pull request publique. Avec la comparaison ouverte et Canvas désactivé, choisissez Pull Request Map: Toggle Map dans la palette. Cliquez sur une tuile pour ouvrir son diff, puis appuyez sur Option-Commande-R pour marquer le fichier comme relu.",
        alt: "Une carte des 192 fichiers modifiés dans une pull request de VS Code, groupés par dossier. Le nom throwIfCanceled est sélectionné et les fichiers qui l’utilisent restent clairs. L’un d’eux s’ouvre en diff, puis la carte revient.",
      },
      "vscode-peel-stack": {
        intro:
          "Voyez une pile de pull requests comme un seul diff, puis ce que chacune a modifié à elle seule.",
        requires:
          "Mac uniquement. Nécessite les Xcode Command Line Tools, Node.js 22.18 ou version ultérieure, et Git. Les pull requests privées ne s’ouvrent pas depuis leur adresse. Comparez plutôt les branches sur votre Mac.",
        task: "Relire des pull requests qui s’appuient les unes sur les autres",
        workflow:
          "Choisissez Git: Peel the Stack dans la palette de commandes et collez l’adresse d’une pull request publique de la pile. Appuyez sur Entrée pour voir le diff combiné. Tirez un numéro vers la droite, puis vers le bas, pour parcourir les pull requests une par une.",
        alt: "Une liste de 21 pull requests de PyTorch se replie en un seul diff combiné. Le pointeur sort le premier numéro et descend, et le diff montre une pull request à la fois. Puis la liste s’ouvre de nouveau.",
      },
      "vscode-canvas": {
        requires:
          "Mac uniquement. Nécessite les Xcode Command Line Tools, Node.js 22.18 ou version ultérieure, Git et 12 Go d’espace libre. La première installation prend environ 5 minutes.",
        task: "Suivre un import entre deux fichiers ouverts",
        workflow:
          "Choisissez View → Appearance → Toggle Canvas. Suivez le trait jusqu’au fichier importé et modifiez-le dans sa carte. Choisissez à nouveau Toggle Canvas pour revenir aux onglets.",
        alt: "Dans VS Code, trois affiches de phares et trois fichiers de code sont réunis sur un même canevas. Des traits relient index.html aux deux fichiers qu’il charge. La vue zoome sur l’affiche de Heceta Head, puis revient en arrière.",
      },
      "openpencil-spacing-guides": {
        task: "Mesure les espaces entre les formes d’une rangée",
        workflow:
          "Sélectionne les formes ensemble et choisis View → Compare gaps, ou appuie sur Alt+Shift+R. Lis les distances en pixels entre les formes voisines. Les espaces égaux ont une étiquette grise, et celui qui diffère une rouge. Vérifie quelle forme est mal placée avant de la déplacer.",
        alt: "Quatre carrés de couleur sélectionnés dans une rangée, avec une étiquette grise sur deux espaces de 24 pixels et une rouge sur un espace de 40 pixels.",
      },
      "openpencil-stress-test-text": {
        task: "Trouve le texte qui déborde d'une mise en page traduite",
        workflow:
          "Sélectionne un cadre et appuie sur Alt+Shift+T. OpenPencil place une copie temporaire à sa droite avec un texte plus long et accentué. Vérifie le bouton d'essai, puis parcours la liste des fonctionnalités à la recherche de lignes supplémentaires. Les libellés plus longs simulent l'expansion pour tester la mise en page avant l'arrivée des traductions.",
        alt: "Deux versions d'une carte d'abonnement avec le libellé d'essai plus long coupé au bord droit.",
        link: "Comment les équipes testent des traductions plus longues dans un design",
      },
      "openslide-print-handouts": {
        task: "Imprime trois diapositives par page avec des notes",
        workflow:
          "Ouvre Download et choisis Print handouts. Chaque page A4 associe trois vignettes de diapositives à huit lignes réglées par diapositive. Enregistre d'abord un PDF pour vérifier les petits libellés du graphique, puis imprime des copies pour la salle. Une dernière page courte garde le même espace pour écrire.",
        alt: "Deux pages de polycopiés avec des vignettes de diapositives à gauche et un espace réglé pour les notes à droite.",
        detailAlt:
          "Dans le menu d’exportation d’Open Slide, la commande « Print handouts » est en surbrillance au-dessus de la présentation « Papercut Zine Fest 2027 ».",
        link: "Utilisateurs de PowerPoint sur l'espace laissé aux notes manuscrites",
      },
      "pdfcraft-find-duplicates": {
        task: "Vérifier les pages en double",
        workflow:
          "Choisissez Edit → Pages → Find duplicate pages. Vérifiez chaque copie et désélectionnez celles à garder avant de supprimer les autres.",
        alt: "Un guide de voyage ouvert sur une photo de côte rocheuse.",
      },
      "photocraft-layer-names": {
        task: "Renommer plusieurs calques",
        workflow:
          "Sélectionnez les calques et choisissez Layer → Find and Replace Layer Names. Laissez le remplacement vide pour effacer le texte recherché.",
        alt: "Affiche du littoral avec cinq noms commençant par Spring.",
      },
      "openpencil-copy-all-text": {
        task: "Relire le texte d’une maquette",
        workflow:
          "Faites un clic droit sur le cadre ou la sélection puis choisissez Copy/Paste as → Copy all text.",
        alt: "Carte de ferry avec heure de départ et bouton de réservation.",
      },
      "pdfcraft-find-blanks": {
        task: "Trouve les dos blancs dans un scan PDF recto verso",
        workflow:
          "Choisis Edit → Pages → Find blank pages. PDFCraft vérifie le scan localement et sélectionne les pages probablement blanches. Parcours les vignettes sélectionnées à la recherche de signatures pâles, de marques de crayon ou d'un court paragraphe final. Décoche les pages à conserver avant de supprimer le reste ensemble.",
        alt: "PDFCraft affiche un exemple de bon de commande à côté d’une page numérisée vierge. Les pages 2, 4 et 6 sont sélectionnées dans le volet des miniatures.",
        detailAlt:
          "La commande Find blank pages dans le menu des vignettes des pages PDF.",
        link: "Comment les utilisateurs d'Acrobat gèrent les pages blanches dans les scans",
      },
      "photocraft-separate-texture": {
        task: "Sépare la texture de la tonalité avec la séparation des fréquences",
        workflow:
          "Sélectionne un calque de pixels visible dans une photo RGB 8-bit et choisis Image → Separate texture. Dans l'aperçu Tone, augmente Radius jusqu'à ce que le détail fin disparaisse mais que les grands contours restent nets. Bascule vers Texture pour vérifier le détail, puis applique et retouche les deux calques séparément.",
        alt: "Un gros plan de peau d'orange avec l'aperçu Tone et un rayon de séparation de trois pixels.",
        detailAlt:
          "PhotoCraft affiche la photo des agrumes. Les calques « Texture » et « Tone » du groupe « Frequency Separation » se trouvent au-dessus de l’arrière-plan d’origine.",
        link: "Retoucheurs discutant de la séparation des fréquences dans Photoshop",
      },
      "excalidraw-tidy-diagram": {
        task: "Réorganiser un organigramme trop chargé",
        workflow:
          "Sélectionnez les formes et les flèches, faites un clic droit sur une forme et choisissez Tidy diagram. Les branches s’alignent côte à côte et les flèches restent attachées. Les formes verrouillées restent en place. Annuler rétablit la disposition initiale.",
        beforeAlt:
          "Des flèches se croisent entre les blocs d’un schéma d’envoi de photos et certaines passent derrière d’autres blocs.",
        alt: "Le même schéma sur quatre rangées. Les flèches vont de haut en bas sans se croiser.",
      },
      "svgedit-merge-shades": {
        task: "Regrouper les couleurs de remplissage presque identiques d’un SVG",
        workflow:
          "Dans le menu de SVG-Edit, choisissez Merge shades. Vérifiez l’aperçu et décochez les aplats à garder distincts. Cliquez sur Merge pour appliquer les groupes cochés ou appuyez sur Échap pour quitter sans modification. Annuler restaure toutes les nuances en une fois.",
        alt: "La fenêtre Merge shades de SVG-Edit regroupe cinq formes de trois bleus proches.",
      },
      "squoosh-limit-size": {
        task: "Compresse un JPEG pour tenir dans une limite de taille",
        workflow:
          "Sélectionnez MozJPEG, entrez 50 KB dans Limit size et cliquez sur Fit. Faites glisser la séparation sur les pétales pour vérifier les détails. Si le fichier dépasse encore la limite à la qualité minimale, réduisez les dimensions et réessayez.",
        alt: "Squoosh affiche le séparateur sur un panda roux et le champ Limit size.",
      },
      "univer-compare-sheets": {
        task: "Compare deux versions d'un tableur",
        workflow:
          "Clique avec le bouton droit sur l'onglet de la feuille d'origine, choisis Compare sheets et sélectionne la feuille révisée. Utilise un identifiant stable comme un code produit pour associer les lignes. Dans la feuille de comparaison, vérifie les prix modifiés séparément des éléments ajoutés ou supprimés pour revoir plus facilement un devis réordonné.",
        alt: "Une feuille de comparaison montrant les anciens et nouveaux prix, les différences et les lignes ajoutées et supprimées en couleurs.",
        link: "Un utilisateur Excel qui compare des estimations révisées",
      },
      "univer-formula-auditor": {
        task: "Retrace une formule jusqu'à ses entrées",
        workflow:
          "Sélectionne le total et choisis Formulas → Audit formulas. Lis les valeurs intermédiaires dans le panneau latéral pour trouver le premier résultat inattendu. Suis Precedents pour voir quelles cellules alimentent la formule, puis vérifie Dependents pour voir quels autres totaux une correction affecterait.",
        alt: "Une prévision des ventes avec les cellules utilisées dans un calcul mises en évidence à côté de la formule et de son résultat.",
        detailAlt:
          "Univer relie la formule de provision pour imprévus en F9 aux sous-totaux du projet et au taux de 7,5 %. Le budget total qui en dépend est en surbrillance.",
      },
      "univer-match-names": {
        task: "Fais correspondre des noms d'entreprises dans deux listes",
        workflow:
          "Sélectionne la première liste, clique avec le bouton droit et choisis Match names. Choisis la deuxième plage et vérifie si la première ligne contient des en-têtes. Vérifie les paires incertaines avant de te fier aux résultats. Une variante d'orthographe peut désigner la même entreprise, mais deux noms similaires peuvent aussi être des comptes distincts.",
        alt: "La nouvelle feuille distingue les correspondances sûres, les cas à vérifier et les noms sans correspondance.",
        beforeAlt:
          "Comptes de facturation et CRM à côté des scores de correspondance et d'un nombre de paires à vérifier.",
        link: "Une discussion Excel sur la correspondance de noms incohérents",
      },
      "univer-split-rows": {
        task: "Découpe une liste dans une cellule en lignes séparées",
        workflow:
          "Sélectionne la colonne de la liste des invités, clique avec le bouton droit et choisis Split rows. Les virgules, les points-virgules et les sauts de ligne séparent les noms. Mets un nom comme “Lee, Kim” entre guillemets doubles pour le garder ensemble. La nouvelle feuille répète l'événement, l'heure et la salle pour chaque invité.",
        alt: "Une ligne par invité avec la date, l'heure et la salle de l'événement répétés à côté de chaque nom.",
        link: "Un utilisateur Excel qui transforme des listes de participants en lignes",
      },
      "univer-unpivot-columns": {
        task: "Transforme les colonnes mensuelles en lignes",
        workflow:
          "Sélectionne le tableau et choisis Unpivot columns dans le menu contextuel. Garde Item comme identifiant, vérifie l’aperçu en direct, puis clique sur Create sheet. Chaque mois a maintenant sa propre ligne avec Item, Date et Value sur une nouvelle feuille, et l’original ne change pas.",
        alt: "Dans la nouvelle feuille, chaque article a une ligne par mois avec les colonnes Item, Date et Value.",
        beforeAlt:
          "Colonnes mensuelles à côté du panneau Unpivot columns et de son aperçu.",
        link: "Une discussion Excel sur la transformation de rapports mensuels en lignes",
      },
      "zed-compare-syntax": {
        task: "Lis un diff de code sans le bruit du formatage",
        workflow:
          "Ouvre un fichier avec des modifications locales et lance Compare syntax depuis le lanceur de tâches de Zed, ou appuie sur ⌥⇧⌘D. Vérifie les changements par rapport à Git HEAD. Un calcul modifié ressort même après qu'un formateur a réorganisé tout le fichier. La tâche utilise Difftastic quand il est installé.",
        alt: "Zed signale le passage de North à South dans ferry-a.ts. Les horaires de départ restent identiques.",
        detailAlt:
          "Après avoir ignoré 57 lignes où seule la mise en forme a changé, Zed ne détecte aucune modification de syntaxe dans pricing.ts.",
        link: "Utilisateurs de Zed demandant la prise en charge de Difftastic",
      },
      "zed-open-workspace": {
        task: "Ouvre un espace de travail VS Code dans Zed",
        workflow:
          "Lance Open workspace depuis le lanceur de tâches de Zed ou appuie sur ⌥⇧⌘O. Choisis un fichier .code-workspace pour ouvrir ses dossiers locaux dans une fenêtre. Déplie chaque racine de projet dans le panneau latéral pour vérifier que l'API, la bibliothèque partagée et le client web sont présents.",
        alt: "Un arbre de projet Zed avec plusieurs dossiers locaux ouverts à côté d'un éditeur TypeScript.",
        link: "La demande Zed pour la prise en charge de .code-workspace",
      },
      "rscode-pr-map": {
        task: "Relire une pull request ou une branche sous forme de carte",
        workflow:
          "Ouvrez un projet de confiance dans RSCode. Appuyez sur ⌃⌘M (ou lancez Pull Request Map: Open Comparison) et choisissez une plage Git locale, vos modifications en cours ou une URL de pull request GitHub publique. Cliquez sur une tuile pour ouvrir le diff natif de RSCode et marquez-la relue avec ⌥⌘R.",
        alt: "Carte de Pull Request dans RSCode affichant les fichiers TypeScript modifiés groupés par dossier avec compteurs de lignes et notes locales.",
        detailAlt:
          "Carte de Pull Request en thème clair dans RSCode avec tuiles par dossier et panneau d’inspection.",
      },
      "rscode-peel-stack": {
        task: "Examiner une pile de commits couche par couche",
        workflow:
          "Ouvrez un projet de confiance dans RSCode. Appuyez sur ⌃⌘K (ou lancez Peel the Stack: Open Stack) et choisissez une plage de commits ou une chaîne de branches. Commencez sur All pour le diff combiné, puis utilisez les flèches haut et bas pour isoler chaque couche.",
        alt: "Effeuiller la pile dans RSCode avec la couche 2 sélectionnée dans la bande numérotée et un badge indiquant une retouche en couche 3.",
        detailAlt:
          "Effeuiller la pile en thème clair dans RSCode avec couches numérotées à gauche et aperçus de diff à droite.",
      },
      "zen-snooze-tabs": {
        task: "Ramène un onglet du navigateur demain",
        workflow:
          "Ouvre Snooze tabs sur la page que tu veux revoir. Choisis Tomorrow 9 AM ou définis une heure personnalisée. L'onglet quitte l'espace de travail jusqu'à son échéance. Si tu en as besoin plus tôt, trouve la page dans la liste des onglets reportés et choisis Wake now.",
        alt: "Un article de voyage avec des choix pour demain, la semaine prochaine ou une heure personnalisée et une action Wake now.",
        link: "L'approche d'un utilisateur Zen pour reporter des onglets",
      },
      "vscode-live-component": {
        intro:
          "Voyez votre composant React juste sous sa ligne de code. Faites glisser un nombre et il change en direct.",
        requires:
          "Mac uniquement. Nécessite les Xcode Command Line Tools, Node.js 22.18 ou version ultérieure, Git et 12 Go d’espace libre. La première installation prend environ 5 minutes. Fonctionne avec les projets React qui utilisent Vite.",
        task: "Ajuster une valeur dans une balise JSX",
        workflow:
          "Démarrez le serveur de composants dans un projet Vite de confiance. Placez le curseur dans une balise JSX et choisissez Toggle Live Component. Maintenez Commande et faites glisser un nombre horizontalement. Annulez une seule fois pour retrouver la valeur de départ.",
        beforeAlt: "Une balise JSX avec une valeur numérique dans l’éditeur.",
        alt: "Le composant React s’affiche juste sous la balise.",
      },
      "code-server-vertical-tabs": {
        task: "Trouve un éditeur ouvert dans une liste verticale d'onglets",
        workflow:
          "Ouvre la vue Tabs dans le panneau latéral et tape une partie d’un nom de fichier, comme .test, dans Filter open tabs. Seuls les fichiers correspondants, comme cart.test.ts et tax.test.ts, restent dans la liste. Sélectionne une entrée pour passer à ce fichier.",
        alt: "Une liste verticale de fichiers TypeScript ouverts, filtrée sur cart.test.ts et tax.test.ts, à côté du fichier actif.",
        detailAlt:
          "Le volet latéral « Tabs » regroupe six fichiers par zone d’édition. Les fichiers orbit.ts et planets.ts sont ouverts côte à côte.",
      },
      "excalidraw-export-grid": {
        task: "Conserver la grille à l’exportation",
        workflow:
          "Ouvrez Export image et cochez Include grid. Vérifiez vos formes sur le quadrillage de l’aperçu, puis enregistrez le dessin au format PNG ou SVG. Vous pouvez aussi copier le PNG dans un document. Le fond et le mode sombre se règlent séparément.",
        alt: "Un rectangle arrondi et une ellipse dans l’aperçu d’exportation d’Excalidraw, avec la grille activée.",
        link: "Pourquoi conserver le quadrillage dans les images Excalidraw",
      },
    },
    listing: {
      drawio: {
        features: {
          "0": "Bibliothèques de formes pour organigrammes et réseaux",
          "1": "Des connecteurs qui suivent les formes quand vous les déplacez",
          "2": "Plusieurs pages dans un même diagramme",
          "3": "Import depuis Visio (.vsdx)",
          "4": "Export en PNG, SVG et PDF",
        },
      },
      handy: {
        overview:
          "Appuyez sur un raccourci, parlez, et Handy colle vos mots là où vous écrivez. Le modèle vocal s’exécute sur votre ordinateur.\n\nGet installe Handy sur les Mac avec puce Apple. Handy demande l’accès au micro et à l’accessibilité, puis télécharge le modèle vocal choisi avant votre première dictée.\n\nLes extraits vocaux et la mise en forme dictée travaillent sur une copie du texte que vous collez depuis l’historique de Handy. Les extraits remplacent une expression enregistrée. La mise en forme transforme « new line » et « new paragraph » en sauts. Aucun des deux ne modifie ce que Handy écrit pendant la dictée.",
        features: {
          "0": "Dicter dans l’application où vous écrivez",
          "1": "Choisir un modèle vocal local",
          "2": "Copier une transcription récente depuis l’historique",
        },
      },
      openwhispr: {
        overview:
          "Dictez directement dans l’application où vous écrivez ou convertissez un enregistrement en texte. Choisissez un modèle de reconnaissance vocale local pour garder l’audio sur votre ordinateur, ou connectez un service cloud.\n\nLe bouton « Get » installe OpenWhispr sur les Mac avec puce Apple. La vidéo montre l’application Linux.\n\nLors de notre transcription avec Ribbon, le sous-titre exporté au format SRT ne couvrait que les trois premières secondes d’un enregistrement de 10,7 secondes.",
        features: {
          "0": "Dicter une note",
          "1": "Importer des fichiers audio",
          "2": "Exporter du texte et des sous-titres SRT",
        },
      },
      yogurt: {
        overview:
          "Yogurt transcrit les appels et prépare un résumé sans qu’un robot rejoigne la réunion. Vérifiez les noms et les échéances dans la transcription avant de partager le résumé.\n\nVous pouvez installer Yogurt sur un Mac avec puce Apple sous macOS 14.4 ou version ultérieure. Au premier lancement, l’application télécharge plusieurs gigaoctets de modèles. Les captures montrent la version Linux.",
        features: {
          "0": "Importer des notes de Granola",
          "1": "Rechercher dans les transcriptions",
          "2": "Vérifier les prochaines étapes",
        },
      },
      meetily: {
        overview:
          "Meetily Community nécessite un Apple silicon Mac. Lorsque vous cliquez sur Get, Desktop vous demande confirmation avant de télécharger l'app (48.1 MB) de Zackriya Solutions et cinq fichiers de modèle (3.41 GB au total) de Hugging Face. Parakeet transcrit les enregistrements et Qwen crée des résumés sur votre Mac.\n\nPour un enregistrement situé dans Downloads ou sur Desktop, ouvrez d’abord Meetily. Dans Agent-Native, choisissez “Copy recording to Meetily”, puis importez la copie dans Meetily.\n\nVérifiez les noms et les délais dans la transcription avant de partager vos notes. Les images montrent l'édition Linux.",
        features: {
          "0": "Transcrire des réunions enregistrées",
          "1": "Rechercher dans la transcription",
          "2": "Résumer un appel localement",
        },
      },
      hex: {
        overview:
          "Dictez un message ou un brouillon sur un Mac Apple silicon sous macOS 15 ou une version ultérieure.\n\nSur notre Mac, Hex a automatiquement téléchargé environ 733 MB de fichiers de modèle vocal la première fois que nous l'avons ouvert. L'application de 49.8 MB est distincte. Une fois les modèles prêts, vous pouvez dicter hors ligne.",
        features: {
          "0": "Collez le texte dicté au curseur",
          "1": "Supprimez les mots parasites",
          "2": "Ajoutez des noms à votre vocabulaire",
        },
      },
      opendesign: {
        overview:
          "Examinez un prototype dans une version locale d’OpenDesign et posez des questions sur chaque élément.",
        features: {
          "0": "Inspecter le code",
          "1": "Épingler des commentaires aux éléments",
          "2": "Parcourir les modèles",
        },
      },
      pireel: {
        overview:
          "Coupez et organisez les clips sur la timeline, ajoutez des sous-titres à la main au premier clip vidéo et exportez un MP4. Cette version ne propose ni IA hébergée ni transcription automatique.",
        features: {
          "0": "Importer des clips vidéo",
          "1": "Modifier le texte des sous-titres",
          "2": "Exporter un MP4",
        },
      },
      presenton: {
        overview:
          "Créez vos diapositives à la main ou configurez un modèle dans cette version locale de Presenton.",
        features: {
          "0": "Modifier le texte",
          "1": "Changer la mise en page",
          "2": "Vérifier le plan",
        },
      },
      lightcraft: {
        overview:
          "LightCraft est une alternative gratuite et open source à Lightroom pour trier une séance et retoucher des photos sans modifier les originaux. Zoomez sur deux prises de vue à la fois ou alternez entre elles avec le mod facultatif Comparaison clignotante pour voir laquelle est la plus nette. Vous pouvez enregistrer votre sélection dans une planche-contact PDF avec les noms de fichiers, prête à imprimer.\n\nUtilisez l’application Mac pour importer un catalogue Lightroom Classic. Les collections dynamiques deviennent des albums ordinaires.",
      },
    },
    modNames: {
      "photocraft-clean-cutout": "Détourage précis",
      "lightcraft-darkroom": "Thème Darkroom",
      "figcraft-pdf-page-order": "Ordre des pages PDF",
      "thread-notifications": "Notifications par fil",
      "thread-compaction": "Mode de compactage des fils",
      captains: "Captains",
      foyer: "Foyer",
      "foyer-fleet": "Foyer Fleet",
      "foyer-activity": "Activité en direct",
      "j3-code": "J3 Code",
      "workspace-panel": "Panneau d’espace de travail",
      "image-switcher": "Sélecteur d’images",
      "excalidraw-run-diagram": "Lire le diagramme",
      "drawdb-copy-join": "Copier la jointure",
      "drawdb-find-unindexed-keys": "Trouver les clés sans index",
      "actual-budget-check-balances": "Vérifier les soldes",
      "actual-budget-find-repeats": "Trouver les doublons possibles",
      "stackedit-paste-table": "Coller un tableau",
      "stackedit-check-anchors": "Vérifier les ancres",
      "mermaid-rename-node": "Aperçu du renommage",
      "mermaid-number-edges": "Numéroter les arêtes",
      "plannotator-check-overlaps": "Vérifier les chevauchements",
      "plannotator-check-anchors": "Vérifier les ancres",
      "open-webui-compare-answers": "Comparer les réponses",
      "open-webui-collect-code": "Regrouper le code",
      "svgedit-select-matching-paint": "Sélectionner la couleur identique",
      "svgedit-merge-shades": "Fusionner les nuances",
      "graphviz-trace-branch": "Tracer la branche",
      "graphviz-shortest-route": "Plus court chemin",
      "jsoncrack-create-patch": "Créer un patch",
      "jsoncrack-find-outliers": "Trouver les anomalies",
      "dbeaver-compare-results": "Comparer les résultats",
      "figcraft-check-tap-zones": "Vérifier les zones tactiles",
      "openpencil-preview-breakpoints": "Aperçu par largeur",
      "openslide-speaker-teleprompter": "Prompteur",
      "hyperframes-zoom-clicks": "Zoom sur les clics",
      "pdfcraft-interleave-scans": "Intercaler les scans",
      "pdfcraft-split-spreads": "Séparer les doubles pages",
      "jspaint-mirror-brush": "Pinceau miroir",
      "jspaint-tile-preview": "Aperçu en mosaïque",
      "deckcraft-estimate-pacing": "Estimer la durée",
      "vscode-code-move": "Suivre le code déplacé",
      "vscode-canvas": "Canevas",
      "deckcraft-flag-overflow": "Signaler les débordements",
      "wordcraft-find-repeats": "Repérer les doublons",
      "wordcraft-check-acronyms": "Vérifier les sigles",
      "vscode-live-component": "Composant en direct",
      "vscode-agent-workbench": "Espace de travail des agents",
      "vscode-pr-map": "Carte de pull request",
      "vscode-peel-stack": "Déplier la pile",
      "designcraft-size-cover": "Dimensionner la couverture",
      "designcraft-weigh-copies": "Peser les exemplaires",
      "cadcraft-total-paths": "Additionner les tracés",
      "cadcraft-group-circles": "Grouper les cercles",
      "filmcraft-copy-chapters": "Copier les chapitres",
      "filmcraft-zoom-clicks": "Zoom sur les clics",
      "zed-test-screenshot": "Capture sous le test",
      "ghostty-tag-agent": "Interpeller son agent",
      "soundcraft-select-alternates": "Sélectionner une note sur deux",
      "soundcraft-strum-chords": "Gratter les accords",
      "materialcraft-find-dead-ends": "Repérer les impasses",
      "materialcraft-trace-impact": "Suivre les effets",
      "effectcraft-find-gaps": "Repérer les vides",
      "effectcraft-find-busy-frames": "Repérer les pics",
      "notecraft-show-backlinks": "Afficher les rétroliens",
      "notecraft-find-broken-links": "Trouver les liens cassés",
      "mailcraft-split-inbox": "Boîte de réception séparée",
      "mailcraft-check-audience": "Vérifier les destinataires",
      "figcraft-explode-layers": "Vue éclatée des calques",
      "vectorcraft-compare-gaps": "Comparer les espacements",
      "vectorcraft-flag-fractional-edges": "Signaler les bords fractionnaires",
      "lightcraft-focus-peaking": "Mise au point assistée",
      "lightcraft-blink-compare": "Comparaison clignotante",
      "solidcraft-check-bed-fit": "Vérifier le plateau",
      "solidcraft-compare-blanks": "Comparer les bruts",
      "texturecraft-check-seams": "Vérifier les coutures",
      "texturecraft-budget-maps": "Budget des textures",
      "photocraft-keep-the-warp": "Garder la courbure",
      "photocraft-turbo": "PhotoCraft Turbo",
      "photocraft-check-fringes": "Vérifier les franges",
      "photocraft-smooth-brush": "Pinceau lisse",
      "posthog-rotate-dashboards": "Faire défiler les tableaux de bord",
      "opendesign-comments": "Retours sur le design",
      "opendesign-check-tap-targets": "Vérifier les zones tactiles",
      "presenton-comments": "Retours sur la présentation",
      "presenton-flag-overflow": "Signaler les débordements",
      "pireel-import-captions": "Importer des sous-titres",
      "pireel-correct-all": "Rechercher et remplacer",
      "musescore-find-parallels": "Trouver les parallèles",
      "musescore-check-page-turns": "Vérifier les tournes",
      "kdenlive-cut-pauses": "Couper les pauses",
      "kdenlive-vertical-copy": "Créer une copie verticale",
      "audacity-detect-plosives": "Détecter les plosives",
      "audacity-tame-sibilance": "Atténuer les sifflantes",
      "figcraft-classic-tools": "Interface classique",
      "figcraft-original-tabs": "Onglets d'origine",
      "figcraft-agent-mentions": "Mentions d'agent",
      "figcraft-compare-gaps": "Comparer les espacements",
      "figcraft-export-presets": "Jeux d'exportation",
      "figcraft-merge-shades": "Fusionner les nuances",
      "figcraft-simulate-colorblindness": "Simuler le daltonisme",
      "figcraft-stress-test-text": "Test de résistance du texte",
      "figcraft-swatch-pinning": "Nuanciers épinglés",
      "openpencil-simulate-colorblindness": "Simuler le daltonisme",
      "openpencil-agent-mentions": "Mentions d'agent",
      "openpencil-merge-shades": "Fusionner les nuances",
      "openpencil-remap-fonts": "Réassigner les polices",
      "openpencil-spacing-guides": "Comparer les espacements",
      "openpencil-stress-test-text": "Test de résistance du texte",
      "openpencil-copy-all-text": "Copier tout le texte",
      "openpencil-export-sets": "Jeux d'exportation",
      "design-check-tap-zones": "Vérifier les zones tactiles",
      "design-stress-text": "Tester la résistance du texte",
      "photocraft-history-wipe": "Comparer les versions avec un curseur",
      "photocraft-darkroom": "Disposition chambre noire",
      "photocraft-agent-mentions": "Mentions d'agent",
      "photocraft-layer-names": "Rechercher et remplacer les noms de calques",
      "photocraft-separate-texture": "Séparer la texture",
      "compositor-compare-edits": "Comparer les modifications",
      "immich-library-shortcuts": "Raccourcis de bibliothèque",
      "immich-selection-focus": "Focus sur la sélection",
      "immich-thumbnail-privacy": "Flouter les miniatures",
      "immich-compare-details": "Comparer les détails",
      "immich-rank-sharpness": "Classer par netteté",
      "excalidraw-tidy-diagram": "Réorganiser le diagramme",
      "excalidraw-code-window": "Fenêtre de code",
      "excalidraw-slides": "Présenter les cadres",
      "excalidraw-agent-mentions": "Mentions d'agent",
      "excalidraw-export-grid": "Exporter la grille",
      "excalidraw-highlight-words": "Mettre en surbrillance les mots",
      "excalidraw-insert-equation": "Insérer une équation",
      "excalidraw-paste-table": "Coller un tableau",
      "excalidraw-select-branch": "Sélectionner la branche",
      "comfyui-compare-workflows": "Comparer les workflows",
      "comfyui-trace-inputs": "Tracer les entrées",
      "squoosh-batch-compression": "Compresser plusieurs images",
      "squoosh-choose-background": "Choisir l'arrière-plan",
      "squoosh-crop-freely": "Recadrer librement",
      "squoosh-limit-size": "Limiter la taille",
      "squoosh-presets": "Recettes de compression",
      "simple-sidebar": "Barre latérale simple",
      "browser-element-picker": "Sélecteur d'élément du navigateur",
      inbox: "Boîte de réception",
      "last-project": "Nouveau chat dans le dernier projet",
      "code-server-ask-selection": "Poser une question sur le code sélectionné",
      "code-server-modern-workbench": "Espace de travail moderne",
      "code-server-vertical-tabs": "Onglets verticaux",
      "code-server-route-comments": "Acheminer les commentaires",
      "zed-agent-tasks": "Demander depuis Zed",
      "zed-compare-syntax": "Comparer la syntaxe",
      "zed-open-workspace": "Ouvrir l'espace de travail",
      "rscode-pr-map": "Carte de Pull Request",
      "rscode-peel-stack": "Effeuiller la pile",
      "zed-cursor-mode": "Mode Cursor",
      "ghostty-assistant-handoff":
        "Historique et relais d'écran de l'assistant",
      "ghostty-fix-this-error": "Corriger les erreurs",
      "ghostty-natural-language-terminal": "Suggérer des commandes",
      "ghostty-toggle-tabs": "Basculer les onglets",
      "opencode-diff-bookmarks": "Signets de diff",
      "opencode-review": "Vérifier la progression",
      "openclaw-prompt-preflight": "Vérifier avant d'envoyer",
      "openclaw-session-brief-export": "Copier un relais de session",
      "opendaw-select-alternates": "Sélectionner les notes en alternance",
      "opendaw-strip-silence": "Supprimer les silences",
      "helio-arpeggio-patterns": "Motifs d'arpèges",
      "helio-custom-scale": "Gamme personnalisée",
      "hyperframes-copy-chapters": "Copier les chapitres",
      "hyperframes-linked-narration": "Remplacer la narration",
      "appflowy-agent-mentions": "Mentionner des agents",
      "appflowy-assistant": "Interroger un assistant sur le texte sélectionné",
      "appflowy-export-markdown": "Exporter en Markdown",
      "memos-carry-unfinished": "Reporter les éléments inachevés",
      "memos-split-headings": "Diviser par titres",
      "gridcraft-compare-sheets": "Comparer les feuilles",
      "gridcraft-unpivot-columns": "Dépivoter les colonnes",
      "univer-match-names": "Faire correspondre les noms",
      "univer-agent-mentions": "Mentions d'agent",
      "univer-compare-sheets": "Comparer les feuilles",
      "univer-formula-auditor": "Auditer les formules",
      "univer-split-rows": "Diviser les lignes",
      "univer-unpivot-columns": "Dépivoter les colonnes",
      "univer-highlight-duplicates": "Mettre en surbrillance les doublons",
      "univer-quick-pivot": "Tableau croisé dynamique rapide",
      "univer-keep-latest": "Conserver les plus récents",
      "openslide-agent-mentions": "Mentions d'agent",
      "openslide-loop-slides":
        "Choisissez la diapositive de début de la boucle et la durée d’affichage de chaque diapositive.",
      "openslide-print-handouts": "Imprimer les supports",
      "openslide-skip-slides": "Ignorer les diapositives",
      "openslide-speaker-notes": "Répéter le minutage des diapositives",
      "pdfcraft-agent-mentions": "Mentions d'agent",
      "pdfcraft-compare-ocr": "Comparer le texte numérisé",
      "pdfcraft-find-blanks": "Trouver les pages vierges",
      "pdfcraft-find-duplicates": "Trouver les pages en double",
      "dbeaver-assistant": "Interroger un assistant sur le SQL",
      "dbeaver-copy-mermaid": "Copier en Mermaid",
      "dbeaver-query-studio": "Studio de requêtes",
      "posthog-pin-baseline": "Épingler la référence",
      "zen-agent-split-view": "Vue fractionnée de l'agent",
      "zen-ask-my-tabs": "Poser une question sur tous les onglets",
      "zen-link-scrolling": "Lier le défilement",
      "zen-smart-history": "Retrouver une visite passée",
      "zen-snooze-tabs": "Mettre les onglets en veille",
      "zen-tab-cleanup": "Archiver les onglets inactifs",
      "zen-website-redesign": "Styles de lecture de sites",
      "brave-ask-my-tabs": "Comparer les onglets sélectionnés",
      "drawio-loose-connectors": "Vérifier les connecteurs libres",
      "drawio-compare-revisions": "Comparer les versions",
      "rustyfiles-compare-folders": "Comparer les dossiers",
      "syncthing-sync-help": "Copier un rapport de synchronisation",
      "syncthing-test-ignores": "Tester les exclusions",
      "mail-priority-inbox": "Boîte de réception prioritaire",
      "mail-split-pane": "Volet de lecture fractionné",
      "mail-compose-dock": "Fenêtre de rédaction ancrée",
      "mail-unanswered-questions": "Questions sans réponse",
      "clips-copy-chapters": "Copier les chapitres",
      "clips-loop-selection": "Lire la sélection en boucle",
      "calendar-conflict-preview": "Aperçu des conflits",
      "calendar-focus-blocks": "Blocs de concentration",
      "calendar-meeting-briefs": "Briefs pré-réunion",
      "super-productivity-freshstart": "Reprogrammer les tâches en retard",
      "super-productivity-focus3": "Les trois priorités du jour",
      "super-productivity-quick-capture": "Capture rapide",
      "lapce-review-changes": "Relire les modifications",
      "codeedit-review-changes": "Relire les modifications",
      "mailspring-split-inbox": "Boîte de réception scindée",
      "chrome-devtools-quick-ports": "Préréglages serveur de dev",
      "chrome-devtools-responsive-bar": "Barre de formats d’écran",
      "mailspring-check-recipients": "Vérifier les destinataires",
      "mailspring-palette": "Commandes de messagerie",
      "mailspring-smart-followups": "Relances de suivi",
      "storybook-story-jump": "Accès rapide aux stories",
      "storybook-viewport-bar": "Barre de formats d’écran",
    },
    modSummaries: {
      "lightcraft-darkroom":
        "Dans Affichage → Apparence, choisissez Darkroom pour ses panneaux flottants et sa barre fine.",
      "figcraft-pdf-page-order":
        "Dans Fichier, réorganisez les cadres du PDF sans les déplacer sur la toile.",
      "thread-notifications":
        "Faites un clic droit sur un fil pour activer les alertes, le son ou le mode silencieux pour ce fil.",
      "thread-compaction":
        "Choisissez l’historique à conserver dans chaque fil T3 Code. Lancez chaque boucle avec une courte note.",
      captains:
        "Gardez vos agents et leurs fils en haut de la barre latérale. Par @be_arsh.",
      foyer: "Repérez les demandes en attente",
      "foyer-fleet": "Disposez vos chats sur un canevas",
      "foyer-activity": "Suivez les fichiers lus et modifiés par l’agent",
      "j3-code":
        "Discussions sur une ligne par défaut, espace effet verre, compétences en premier dans le menu / et archivage des discussions terminées après confirmation. Inclut Panneau d’espace de travail et Sélecteur d’images.",
      "workspace-panel":
        "Panneau latéral droit compact inspiré de J3 regroupant les détails de l’espace de travail et l’utilisation avec sections repliables, ouvert via le contrôle natif des détails du fil.",
      "image-switcher":
        "Ouvrez un groupe d’images dans T3 Code sur ordinateur et passez directement de l’une à l’autre grâce aux boutons nommés sous l’aperçu, tout en gardant les touches fléchées.",
      "excalidraw-run-diagram":
        "Appuyez sur le bouton de lecture pour suivre une impulsion le long des flèches.",
      "mailspring-check-recipients":
        "Pour les personnes qui ont déjà installé Mailspring. Repérez les réponses destinées à tout le groupe et choisissez de répondre uniquement à l’expéditeur avant l’envoi.",
      "mailspring-palette":
        "Pour les personnes qui ont déjà installé Mailspring. Saisissez une action et appliquez-la au message sélectionné.",
      "mailspring-smart-followups":
        "Pour les personnes qui ont déjà installé Mailspring. Repérez les conversations restées sans réponse. En un clic, reportez le rappel ou préparez une relance.",
      "mailspring-split-inbox":
        "Pour les personnes qui ont déjà installé Mailspring. Concentrez-vous sur vos échanges et retrouvez les newsletters dans une vue séparée pour les lire plus tard.",
      "drawdb-copy-join":
        "Copiez la jointure SQL la plus courte entre deux tables.",
      "drawdb-find-unindexed-keys":
        "Trouvez les clés étrangères sans index correspondant.",
      "actual-budget-check-balances":
        "Comparez les soldes des comptes avec les opérations dans un export JSON complet de YNAB avant de l’importer.",
      "actual-budget-find-repeats":
        "Repérez d’éventuels paiements et dépôts en double selon le compte, le bénéficiaire, la date et le montant.",
      "stackedit-paste-table":
        "Collez une plage de cellules dans l’éditeur pour créer un tableau Markdown.",
      "stackedit-check-anchors":
        "Faites un clic droit sur un lien de titre dans l’aperçu pour repérer les liens cassés et accéder à leur code Markdown.",
      "mermaid-rename-node":
        "Vérifiez les lignes concernées avant de renommer un identifiant de nœud.",
      "mermaid-number-edges":
        "Cliquez sur le numéro à côté d’une flèche d’un organigramme pour aller à sa ligne de code.",
      "plannotator-check-overlaps":
        "Passez d’une modification à l’autre quand elles touchent les mêmes mots, avant d’envoyer vos commentaires.",
      "plannotator-check-anchors":
        "Passez d’un lien qui ne mène nulle part à son emplacement dans le Markdown.",
      "open-webui-compare-answers":
        "Repérez les mots ou les lignes qui diffèrent entre deux réponses à la même question.",
      "open-webui-collect-code":
        "Téléchargez tous les blocs de code d’une réponse dans l’ordre dans un seul fichier Markdown.",
      "svgedit-select-matching-paint":
        "Sélectionnez les formes visibles et non verrouillées ayant la même couleur de fond ou de contour.",
      "svgedit-merge-shades":
        "Prévisualisez les couleurs de remplissage proches, choisissez les nuances à fusionner et annulez le tout en une fois.",
      "graphviz-trace-branch":
        "Repérez les nœuds inaccessibles depuis le nœud choisi sans modifier le code DOT.",
      "graphviz-shortest-route":
        "Repérez le chemin qui comporte le moins d’arêtes entre deux nœuds.",
      "jsoncrack-create-patch":
        "Comparez deux versions de votre JSON et copiez ou téléchargez les changements sous forme de patch.",
      "jsoncrack-find-outliers":
        "Faites un clic droit sur un tableau pour accéder aux objets ayant des clés manquantes ou des types de valeurs incohérents. Appuyez sur Échap pour effacer.",
      "dbeaver-compare-results":
        "Associez deux résultats SQL par une colonne unique pour trouver les cellules ajoutées, supprimées et modifiées.",
      "figcraft-check-tap-zones":
        "Trouvez les zones tactiles trop petites et voyez lesquelles se chevaucheraient une fois agrandies.",
      "openpencil-preview-breakpoints":
        "Comparez un cadre en mise en page automatique aux largeurs téléphone, tablette et ordinateur, côte à côte.",
      "openslide-speaker-teleprompter":
        "Faites défiler vos notes tout en gardant un œil sur la diapositive suivante et le temps écoulé.",
      "hyperframes-zoom-clicks":
        "Zoomez sur les commandes cliquées à partir du journal de clics d’un enregistrement.",
      "pdfcraft-interleave-scans":
        "Combine une pile de rectos et une pile inversée de versos en un seul PDF correctement ordonné.",
      "pdfcraft-split-spreads":
        "Transforme un scan contenant deux pages de livre par image en pages individuelles lisibles dans l’ordre.",
      "jspaint-mirror-brush":
        "Peignez des formes symétriques en un seul trait avec un miroir horizontal ou vertical du pinceau.",
      "jspaint-tile-preview":
        "Prévisualisez vos motifs sans couture dans une grille 3x3 en direct tout en peignant la tuile centrale.",
      "deckcraft-estimate-pacing":
        "Trouvez les diapositives dont les notes prennent plus de temps à lire à voix haute que la durée prévue.",
      "vscode-code-move":
        "Regardez le code déplacé rejoindre son nouveau fichier, puis lisez ce qui reste.",
      "vscode-canvas":
        "Modifiez les fichiers ouverts dans des cartes reliées par leurs imports.",
      "deckcraft-flag-overflow":
        "Accédez aux zones de texte dont le contenu déborde malgré l’ajustement automatique.",
      "wordcraft-find-repeats":
        "Passez d’une occurrence à l’autre d’un même paragraphe dans le document.",
      "wordcraft-check-acronyms":
        "Repérez les sigles utilisés avant leur première définition.",
      "vscode-live-component":
        "Faites glisser un nombre dans le code React et observez le composant changer juste en dessous.",
      "vscode-agent-workbench":
        "Gardez le chat à côté du code et passez à la fenêtre Agents dans une présentation sombre et compacte.",
      "vscode-pr-map":
        "Voyez chaque fichier d’une pull request sous forme de tuile et zoomez sur son diff.",
      "vscode-peel-stack":
        "Lisez une pile de pull requests comme un seul diff, puis sortez-en une.",
      "designcraft-size-cover":
        "Calculez le dos, les plis et les dimensions de la couverture d’un livre à dos carré collé.",
      "designcraft-weigh-copies":
        "Estimez le poids du papier pour un exemplaire ou tout le tirage.",
      "cadcraft-total-paths":
        "Additionnez les longueurs des lignes, arcs, cercles et polylignes légères par calque pour un devis de découpe. Les blocs sont ignorés.",
      "cadcraft-group-circles":
        "Comparez les cercles isolés par diamètre et copiez les coordonnées de leurs centres par calque.",
      "filmcraft-copy-chapters":
        "Copiez les horodatages de chapitres depuis vos marqueurs pour une vidéo YouTube.",
      "filmcraft-zoom-clicks":
        "Transformez les clics enregistrés en images clés de zoom modifiables sur un clip vidéo.",
      "zed-test-screenshot":
        "Voyez la capture en échec sous le test Playwright concerné et faites glisser pour comparer.",
      "ghostty-tag-agent":
        "Interrogez @claude ou @codex sur une erreur du terminal, puis demandez une autre commande si besoin.",
      "soundcraft-select-alternates":
        "Sélectionnez une note MIDI sur deux pour chaque hauteur afin de régler sa vélocité.",
      "soundcraft-strum-chords":
        "Décalez les notes des accords MIDI du grave vers l’aigu ou inversement en une seule opération.",
      "materialcraft-find-dead-ends":
        "Accédez aux branches qui ne mènent à aucune sortie du matériau.",
      "materialcraft-trace-impact":
        "Affichez le chemin le plus court du nœud sélectionné à chaque sortie concernée.",
      "effectcraft-find-gaps":
        "Trouvez les vides de la zone de travail où aucun calque visuel n’est actif.",
      "effectcraft-find-busy-frames":
        "Allez directement aux passages de la zone de travail où le plus de calques visuels se superposent.",
      "notecraft-show-backlinks":
        "Allez directement aux paragraphes d’autres pages qui renvoient à la page actuelle.",
      "notecraft-find-broken-links":
        "Trouvez les liens vers des pages manquantes dans la partie du carnet où vous cherchez.",
      "mailcraft-split-inbox":
        "Essayez les onglets Direct et Lists dans la boîte de réception d'exemple de MailCraft. Sur un Mac, quittez MailCraft avant d'ajouter ce mod ; il reconstruit l'application. Vous pouvez importer des fichiers .eml et .mbox enregistrés dans l'édition navigateur, mais vous ne pouvez pas y connecter une boîte de réception active.",
      "mailcraft-check-audience":
        "Met en évidence les destinataires ajoutés depuis la réponse précédente ainsi que les vérifications d'adresses externes et sosies dans Répondre à tous.",
      "figcraft-explode-layers":
        "Inclinez un cadre en 3D et écartez ses calques pour voir ce qu’ils cachent.",
      "vectorcraft-compare-gaps":
        "Repère directement sur le canevas l’unique espacement irrégulier dans une rangée de formes sélectionnées.",
      "vectorcraft-flag-fractional-edges":
        "Trouvez les formes dont les bords tombent entre deux pixels à la taille d’export choisie.",
      "lightcraft-focus-peaking":
        "Faites ressortir les contours nets pour vérifier la mise au point.",
      "lightcraft-blink-compare":
        "Alterne entre deux prises de vue avec exactement le même déplacement et le même zoom pour faire ressortir les petits écarts de mise au point et d’exposition.",
      "solidcraft-check-bed-fit":
        "Vérifiez si une pièce tient dans votre imprimante 3D dans six orientations différentes.",
      "solidcraft-compare-blanks":
        "Comparez la quantité de matière à enlever d’un bloc rectangulaire ou d’une barre ronde.",
      "texturecraft-check-seams":
        "Trouvez les bords mal raccordés qui pourraient laisser des coutures visibles quand une texture se répète.",
      "texturecraft-budget-maps":
        "Comparez la mémoire graphique estimée de vos textures en pleine résolution et en demi-résolution.",
      "photocraft-keep-the-warp":
        "Gardez une déformation 4 × 2, 2 × 4 ou 4 × 4 quand vous utilisez Replace Contents sur un objet dynamique.",
      "photocraft-turbo":
        "Accélérez l’ouverture des PSD, la composition des calques, l’export PNG et le redimensionnement bicubique.",
      "photocraft-check-fringes":
        "Trouvez les halos clairs ou sombres autour d’un détourage et accédez à chacun dans Select and Mask.",
      "photocraft-smooth-brush":
        "Tracez des courbes plus fluides même quand vous déplacez le pinceau rapidement.",
      "posthog-rotate-dashboards":
        "Choisissez les tableaux de bord à faire défiler sur un écran partagé et la fréquence de changement.",
      "opendesign-comments":
        "Mentionnez @Claude dans un commentaire pour avoir un avis sans quitter votre design.",
      "opendesign-check-tap-targets":
        "Repérez les petits boutons et liens à la taille actuelle de l’aperçu.",
      "presenton-comments": "Demandez à @Claude d’affiner une diapositive.",
      "presenton-flag-overflow":
        "Accédez aux diapositives dont le texte est coupé.",
      "pireel-import-captions":
        "Cliquez sur Import SRT et choisissez votre fichier .srt pour ajouter des sous-titres modifiables sur la timeline.",
      "pireel-correct-all":
        "Remplacez le texte répété dans chaque sous-titre sans modifier le minutage.",
      "musescore-find-parallels":
        "Trouvez les quintes et octaves parallèles là où deux parties jouent des notes seules qui commencent ensemble.",
      "musescore-check-page-turns":
        "Trouvez les tournes de page qui laissent trop peu de temps au musicien.",
      "kdenlive-cut-pauses":
        "Créez une copie plus resserrée de votre timeline sans les silences.",
      "kdenlive-vertical-copy":
        "Transformez un projet large en une copie 9:16 encore ajustable plan par plan.",
      "audacity-detect-plosives":
        "Repère les pops et les bruits sourds d'un enregistrement vocal pour pouvoir corriger chacun d'eux.",
      "audacity-tame-sibilance":
        "Adoucit les sons S et CH trop durs dans un enregistrement vocal.",

      "excalidraw-code-window":
        "Ajoutez la coloration syntaxique aux extraits de code dans un croquis Excalidraw.",
      "super-productivity-focus3":
        "Marquez trois tâches d’une étoile dans Today pour replier le reste tout en gardant les urgences visibles.",
      "squoosh-batch-compression":
        "Comparez la taille des fichiers et enregistrez les JPEG un par un ou dans une seule archive ZIP.",
      "opencode-review":
        "Marquez un fichier comme vérifié et passez à la différence suivante.",
      "figcraft-classic-tools":
        "Ancrez les outils en haut, avec les calques à gauche et les options de conception à droite.",
      "photocraft-history-wipe":
        "Faites glisser le séparateur pour comparer la zone de travail avec une version épinglée dans l’historique.",
      "photocraft-clean-cutout":
        "Utilisez la détection de sujets d’Apple dans Agent-Native Desktop sous macOS 14 ou ultérieur. La version autonome de PhotoCraft utilise son propre détourage.",
      "pdfcraft-compare-ocr":
        "Comparez le texte d’un PDF scanné avec une nouvelle reconnaissance OCR et n’appliquez que les corrections choisies.",
      "hyperframes-linked-narration":
        "Écoutez une nouvelle prise et remplacez le sous-titre et le son en une seule fois.",
      "appflowy-export-markdown":
        "Exportez des pages ou des espaces en Markdown avec les titres, les listes de tâches, les tableaux simples et le code.",
      "excalidraw-paste-table":
        "Collez des cellules copiées depuis un tableur et obtenez aussitôt un tableau modifiable sur votre tableau blanc.",
      "univer-compare-sheets":
        "Voyez exactement quelles valeurs ont changé entre deux versions d’une feuille.",
      "univer-formula-auditor":
        "Parcourez une formule étape par étape et mettez en évidence ses entrées et les cellules qui utilisent directement son résultat.",
      "univer-match-names":
        "Associez « Acme, Inc. » à « ACME Incorporated » dans deux listes et laissez les correspondances ambiguës à vérifier.",
      "univer-split-rows":
        "Transformez une liste d’invités séparée par des virgules en une ligne par personne, avec les détails de l’événement recopiés.",
      "univer-unpivot-columns":
        "Transformez les colonnes mensuelles en lignes de dates et de ventes, en gardant le nom de chaque client.",
      "excalidraw-tidy-diagram":
        "Transformez un organigramme embrouillé en rangées lisibles sans détacher ses flèches.",
      "excalidraw-slides":
        "Utilisez les touches fléchées pour passer d’un cadre à l’autre et Échap pour revenir à votre canevas.",
      "appflowy-assistant":
        "Posez une question sur le texte sélectionné d’une page.",
      "excalidraw-agent-mentions":
        "Mentionnez @Claude ou @ChatGPT dans un commentaire du diagramme pour demander quelles étapes manquent.",
      "excalidraw-export-grid":
        "Gardez la grille derrière votre dessin quand vous l’exportez en PNG ou SVG.",
      "excalidraw-highlight-words":
        "Surlignez uniquement l’échéance en jaune, sans découper un paragraphe en blocs séparés.",
      "excalidraw-insert-equation":
        "Saisissez une fraction LaTeX et obtenez une équation nette, que vous pourrez rouvrir et modifier sur le tableau.",
      "drawio-loose-connectors":
        "Trouvez depuis la barre des menus les extrémités libres près des formes dans un diagramme enregistré.",
      "drawio-compare-revisions":
        "Passez en revue depuis la barre des menus les changements de libellés et de liaisons entre deux diagrammes enregistrés.",
      "rustyfiles-compare-folders":
        "Trouvez les fichiers manquants et modifiés dans deux dossiers depuis la barre de menus.",
      "univer-agent-mentions":
        "Mentionnez @Claude ou @ChatGPT dans un commentaire de cellule et répondez dans le même fil.",
      "appflowy-agent-mentions":
        "Dans un commentaire, interrogez @Claude ou @ChatGPT sur une note ou le texte sélectionné.",
      "excalidraw-select-branch":
        "Déplacez une branche d’un organigramme d’un seul geste, sans bouger les formes partagées avec une autre branche.",
      "gridcraft-compare-sheets":
        "Mettez en surbrillance les valeurs modifiées, ajoutées et supprimées entre deux feuilles.",
      "gridcraft-unpivot-columns":
        "Transformez les colonnes mensuelles en lignes sur une nouvelle feuille et gardez l’original intact.",
      "hyperframes-copy-chapters":
        "Copiez les titres et les horodatages des chapitres pour la description de votre vidéo.",
      "memos-carry-unfinished":
        "Commencez un brouillon lié avec uniquement les tâches non cochées d’une note.",
      "memos-split-headings":
        "Examinez chaque titre Markdown et créez une note liée pour chacun.",
      "univer-highlight-duplicates":
        "Repérez les valeurs ou lignes répétées et copiez les données nettoyées vers une nouvelle feuille.",
      "univer-quick-pivot":
        "Choisissez comment regrouper les ventes par région et par mois, puis placez les totaux dans une nouvelle feuille.",
      "posthog-pin-baseline":
        "Épinglez les valeurs des tuiles de chiffres chargées et voyez ce qui change quand vous actualisez le tableau de bord.",
      "univer-keep-latest":
        "Gardez la ligne la plus récente de chaque ID et enregistrez les plus anciennes comme référence.",
      "design-check-tap-zones":
        "Mettez en surbrillance les petites cibles tactiles et celles qui se chevauchent.",
      "design-stress-text":
        "Allongez les libellés de 35 % sans modifier le design.",
      "figcraft-simulate-colorblindness":
        "Voyez votre design tel qu’il apparaît avec quatre types de daltonisme, sans changer ses couleurs.",
      "openpencil-merge-shades":
        "Uniformisez les remplissages et contours similaires dans un jeu d’icônes avec la teinte la plus courante de chaque groupe.",
      "openpencil-simulate-colorblindness":
        "Découvrez comment des personnes qui perçoivent les couleurs différemment pourraient voir votre création.",
      "openslide-print-handouts":
        "Placez trois diapositives à côté d’un espace ligné pour les notes sur chaque page du PDF.",
      "pdfcraft-find-duplicates":
        "Repérez les doublons dans un PDF fusionné et choisissez les pages à garder.",
      "photocraft-layer-names":
        "Remplacez un mot dans les noms sélectionnés sans modifier l’image.",
      "openpencil-copy-all-text":
        "Copiez le texte d’un cadre ou de plusieurs calques pour le traduire.",
      "pdfcraft-find-blanks":
        "Examinez les pages qui semblent vierges dans un scan recto verso et supprimez uniquement celles que vous sélectionnez.",
      "figcraft-original-tabs":
        "Ouvrez chaque fichier de design dans son propre onglet.",
      "figcraft-agent-mentions":
        "Mentionnez Claude ou Codex dans un commentaire sur un design.",
      "chrome-devtools-responsive-bar":
        "Trouvez les éléments qui font déborder une page locale de la fenêtre d’affichage.",
      "figcraft-compare-gaps":
        "Repérez l’unique espacement irrégulier dans une rangée de cartes.",
      "figcraft-export-presets":
        "Ajoutez en une fois des exports PNG 1x, 2x et 3x à un calque ou à un cadre.",
      "figcraft-merge-shades":
        "Regroupez les couleurs de remplissage proches dans la sélection en conservant les différences voulues.",
      "figcraft-stress-test-text":
        "Allongez les libellés de 35 % pour voir quels boutons ne tiennent plus une fois le design traduit.",
      "figcraft-swatch-pinning":
        "Épinglez vos échantillons de couleur favoris dans le sélecteur de couleurs et réutilisez-les d’un fichier à l’autre.",
      "openpencil-agent-mentions":
        "Mentionnez @Claude ou @ChatGPT dans un commentaire sur un design pour faire modifier le texte ou la mise en page.",
      "openpencil-remap-fonts":
        "Changez de police et choisissez des remplaçants pour les graisses manquantes.",
      "openpencil-spacing-guides":
        "Mesurez l’espace entre les formes en pixels avant de déplacer quoi que ce soit.",
      "openpencil-stress-test-text":
        "Prévisualisez des libellés plus longs et accentués sur une copie de votre cadre pour repérer le texte tronqué avant la traduction.",
      "openslide-agent-mentions":
        "Mentionnez @Claude ou @ChatGPT dans un commentaire de diapositive pour obtenir des suggestions sur le texte ou la zone sélectionnés.",
      "openslide-loop-slides":
        "Choisissez la diapositive de début de la boucle et la durée d’affichage de chaque diapositive.",
      "openslide-skip-slides":
        "Donnez la version courte d’un exposé sans supprimer les diapositives techniques de votre présentation.",
      "openslide-speaker-notes":
        "Fixez une durée limite par diapositive et voyez lesquelles la dépassent en répétition.",
      "pdfcraft-agent-mentions":
        "Dans un commentaire PDF, interrogez @Claude ou @ChatGPT sur une clause.",
      "storybook-story-jump":
        "Choisissez une story dans la barre du haut pour l’ouvrir dans votre Storybook local.",
      "storybook-viewport-bar":
        "Vérifiez si une story tient sur mobile, sur tablette et en pleine largeur.",
      "comfyui-compare-workflows":
        "Ouvrez Workflow pour comparer les graines, étapes, samplers et liens avec un autre fichier JSON.",
      "comfyui-trace-inputs":
        "Faites un clic droit sur un nœud pour sélectionner tout ce qui l’alimente. Appuyez sur Échap pour annuler la sélection.",
      "openpencil-export-sets":
        "Exportez chaque calque sélectionné en SVG et en trois tailles PNG dans un seul ZIP.",
      "clips-copy-chapters":
        "Prévisualisez et copiez les chapitres modifiés sous forme d’horodatages YouTube.",
      "clips-loop-selection":
        "Rejouez en boucle un passage sélectionné de la transcription jusqu’à ce que vous appuyiez sur Échap.",
      "opendaw-strip-silence":
        "Coupez les silences entre les prises vocales tout en gardant chaque phrase dans le tempo.",
      "photocraft-separate-texture":
        "Séparez un calque photo en texture et en tons pour retoucher chacun à part.",
      "super-productivity-freshstart":
        "Replanifiez ensemble les tâches en retard sans changer leurs échéances.",
      "photocraft-darkroom":
        "Donnez plus de place à votre photo avec un espace de travail sombre et des panneaux flottants.",
      "photocraft-agent-mentions":
        "Interrogez @Claude ou @Codex sur un calque et recevez la réponse dans son fil de commentaires.",
      "brave-ask-my-tabs":
        "Réunissez les onglets de votre choix dans une seule question, puis vérifiez les sources et la formulation avant de la partager.",
      "compositor-compare-edits":
        "Depuis la barre de menus, comparez deux projets ou images enregistrés en faisant glisser un séparateur.",
      "helio-arpeggio-patterns":
        "Essayez cinq motifs d’arpège sur les accords sélectionnés.",
      "helio-custom-scale":
        "Ajoutez une gamme blues modifiable. Utilisez-la si vous n’avez pas encore ajouté de gammes personnalisées.",
      "opendaw-select-alternates":
        "Sélectionnez une note sur deux, trois ou quatre pour les modifier ensemble.",
      "squoosh-choose-background":
        "Posez un logo transparent sur la couleur exacte de la marque avant d’exporter un JPEG.",
      "squoosh-crop-freely":
        "Tracez un recadrage autour de la partie à conserver et comparez les deux encodeurs sur cette même image.",
      "squoosh-limit-size":
        "Ajustez automatiquement la qualité JPEG, WebP ou AVIF pour respecter une taille de fichier maximale.",
      "squoosh-presets":
        "Choisissez une recette pour des images web, des avatars ou des publications sur les réseaux sociaux, puis affinez la qualité.",
      "zen-agent-split-view":
        "Ouvrez Agent-Native à côté de la page actuelle dans la barre latérale de Zen.",
      "zen-ask-my-tabs":
        "Choisissez les onglets sur lesquels poser une question et vérifiez ce que vous partagerez avec votre assistant.",
      "zen-link-scrolling":
        "Faites défiler ensemble deux versions d’un document en vue partagée.",
      "zen-snooze-tabs":
        "Mettez un onglet de recherche de côté jusqu’à demain matin et laissez-le se rouvrir dans son espace de travail.",
      "zen-tab-cleanup":
        "Fermez les onglets en double et inactifs en une fois, puis restaurez-les plus tard.",
      "zen-website-redesign":
        "Enregistrez la taille de police et le contraste pour un site donné.",
      "immich-selection-focus":
        "Estompez les vignettes non sélectionnées pendant que vous choisissez des photos.",
      "immich-thumbnail-privacy":
        "Affichez chaque photo au survol ou lorsqu’elle reçoit le focus du clavier.",
      "syncthing-sync-help":
        "Consultez un rapport qui omet noms de dossiers, chemins et identifiants d’appareils.",
      "super-productivity-quick-capture":
        "Saisissez une tâche, une date, #project et une durée sur une seule ligne. Appuyez sur Entrée pour enregistrer.",
      "syncthing-test-ignores":
        "Collez des chemins relatifs dans Ignore Patterns pour voir la première règle correspondante avant d’enregistrer.",
      "immich-compare-details":
        "Zoomez et déplacez deux photos ensemble pour comparer le même endroit côte à côte.",
      "immich-rank-sharpness":
        "Parmi des photos presque identiques, voyez laquelle a les détails les plus nets avant de choisir quoi conserver.",
      "dbeaver-copy-mermaid":
        "Collez directement dans un README un diagramme modifiable des relations de la base de données.",
      "ghostty-toggle-tabs":
        "Appuyez sur Command+B pour revenir à l’onglet Ghostty précédent, puis de nouveau pour y retourner.",
      "zed-compare-syntax":
        "Repérez l’unique expression modifiée au milieu d’un fichier rempli de modifications de mise en forme.",
      "zed-open-workspace":
        "Ouvrez un fichier d’espace de travail VS Code et regardez tous les dossiers de projets locaux apparaître ensemble dans Zed.",
      "rscode-pr-map":
        "Affiche chaque fichier modifié en mosaïque par dossier et ouvre son diff en un clic.",
      "rscode-peel-stack":
        "Lit une pile de commits ou de branches comme un seul diff, puis isole chaque couche.",
      "code-server-vertical-tabs":
        "Recherchez les fichiers ouverts par groupe d’éditeur dans une barre latérale verticale.",
      "mail-priority-inbox": "Affichez d’abord les conversations importantes.",
      "calendar-conflict-preview":
        "Voyez quels événements se chevauchent et essayez jusqu’à deux autres horaires avant d’enregistrer.",
      "mail-split-pane":
        "Gardez votre boîte de réception à gauche et lisez la conversation sélectionnée à droite.",
      inbox:
        "Voyez quels chats attendent une réponse, la relecture d’un plan ou une approbation.",
      "calendar-focus-blocks":
        "Choisissez la durée de concentration dont vous avez besoin et trouvez des créneaux libres dans votre agenda.",
      "mail-compose-dock":
        "Rédigez un brouillon tout en consultant votre boîte de réception.",
      "mail-unanswered-questions":
        "Repérez les questions auxquelles votre brouillon n’a pas encore répondu.",
      "calendar-meeting-briefs":
        "Préparez une synthèse privée à partir d’un événement.",
      "dbeaver-assistant":
        "Posez une question sur le SQL sélectionné sans l’exécuter.",
      "last-project":
        "Appuyez sur ⌘N pour démarrer une discussion dans votre projet actuel ou dans le dernier utilisé. Si aucun projet n’est disponible, choisissez-en un.",
      "codeedit-review-changes":
        "Parcourez les modifications de code depuis la barre de menus et marquez ce que vous avez vérifié.",
      "ghostty-assistant-handoff":
        "Appuyez sur Cmd+Shift+A pour copier le chemin d’un fichier contenant l’historique du terminal, ou sur Cmd+Option+A pour l’écran actuel seulement.",
      "ghostty-fix-this-error":
        "Sélectionnez une erreur et appuyez sur ⇧⌘I pour demander à Agent-Native comment la corriger.",
      "ghostty-natural-language-terminal":
        "Appuyez sur ⌘I pour décrire ce que vous voulez et demander une commande shell à Agent-Native.",
      "lapce-review-changes":
        "Parcourez les modifications de code depuis la barre de menus et marquez ce que vous avez vérifié.",
      "openclaw-prompt-preflight":
        "Vérifiez les avertissements sur les commandes risquées de votre prompt avant de l’envoyer.",
      "openclaw-session-brief-export":
        "Copiez des extraits de votre première demande et des derniers messages dans une note de passation modifiable.",
      "opencode-diff-bookmarks":
        "Épinglez des extraits de diff pour y revenir et suivez les fichiers vérifiés dans tout votre espace de travail.",
      "zed-agent-tasks":
        "Enregistrez le code sélectionné avec son nom de fichier et son numéro de ligne pour pouvoir interroger un assistant à son sujet.",
      "code-server-ask-selection":
        "Copiez le code sélectionné avec son nom de fichier pour l’utiliser dans une discussion.",
      "code-server-modern-workbench":
        "Déplacez la barre d’outils au-dessus de la barre latérale et appuyez sur Cmd+K pour interroger un agent sur le code sélectionné.",
      "dbeaver-query-studio":
        "Voyez davantage de SQL et de résultats grâce à une barre d’outils plus petite et à des lignes compactes à bandes alternées.",
      "zed-cursor-mode":
        "Utilisez les thèmes clair et sombre de Cursor avec des raccourcis familiers de VS Code et Cursor.",
      "code-server-route-comments":
        "Transformez une note de revue // @Claude ou // @ChatGPT en modification ciblée que vous pouvez inspecter avant de l’appliquer.",
      "immich-library-shortcuts":
        "Appuyez sur Alt + Shift + 1, 2 ou 3 pour ouvrir Photos, Albums ou Favoris.",
      "zen-smart-history":
        "Recherchez un site dans votre historique sur une plage de dates, directement depuis le clavier.",
      "chrome-devtools-quick-ports":
        "Renseigne en un clic l’adresse localhost pour Vite, Next.js, Astro ou Storybook, sans analyser vos ports.",
    },
    modImages: {
      figcraft: {
        before: "Barre d’outils flottante sous le calque sélectionné",
        after: "Même calque sélectionné, barre d’outils ancrée en haut",
      },
      pdfcraft: {
        before: "Le numéro de facture original est conservé",
        after: "Le total corrigé est sélectionné pour le remplacement",
      },
      hyperframes: {
        before: "Nouvelle prise à comparer avec le sous-titre d’origine",
        after:
          "Sous-titre et enregistrement mis à jour avec la possibilité d’annuler",
      },
    },
    freeAlternative: "Alternative gratuite et open source à {{product}}",
    installCount_one: "{{formatted}} installation",
    installCount_many: "{{formatted}} installations",
    installCount_other: "{{formatted}} installations",
    modInstallOptions: "Utiliser le terminal ou votre agent",
    skillInstall: "Installer via la compétence",
    installSkill: "Installez d’abord la compétence",
    terminalInstall: "Installer depuis le terminal",
    excalidrawIntro:
      "Esquissez un organigramme sur un tableau blanc partagé. Ajoutez Tidy diagram pour aligner les formes reliées ou collez des cellules d’une feuille de calcul sous forme de tableau modifiable.",
    otherAlternatives: "Autres alternatives à {{product}}",
    sourceChecked: "vérifié en {{date}}",
    openpencilIntro:
      "Ouvrez un fichier .fig et modifiez ses calques en local. Personnalisez OpenPencil dans Agent-Native avec des mods pour réattribuer les polices ou afficher l’espacement entre les calques.",
    figcraftIntro:
      "Créez un prototype cliquable à partir de vos écrans. Personnalisez FigCraft dans Agent-Native avec des mods qui signalent les zones tactiles trop petites ou vérifient si les libellés plus longs tiennent dans l’espace prévu.",
    photocraftIntro:
      "Retouchez vos photos à l’aide de calques et de masques. Dans Agent-Native, ajoutez à PhotoCraft un séparateur à faire glisser pour comparer vos retouches à une version antérieure.",
    modDetail: {
      about: "À propos de {{app}}",
      more: "Autres mods pour {{app}}",
      alternativeInfo:
        "{{app}} est une alternative open source à {{product}}. Téléchargez-la gratuitement et personnalisez-la avec Agent-Native.",
      appInfo:
        "Téléchargez {{app}} gratuitement et personnalisez-la avec Agent-Native.",
      unavailable: "{{name}} ne peut pas être installé pour le moment.",
      spedUp: "Enregistrement accéléré.",
      get: "Obtenir ce mod",
      forApp: "pour {{app}}",
      selectMod:
        "Sur la fiche de {{app}}, choisissez « {{name}} » dans les mods.",
      before: "Avant",
      after: "Après",
      figcraft:
        "Dans « View → Panels », choisissez « Classic UI ». Sélectionnez un calque à gauche, puis ajustez son remplissage à droite. Revenez à l’interface précédente via le même menu sans rien déplacer sur la zone de travail. Si la barre est compacte, élargissez l’éditeur.",
      pdfcraft:
        "Dans OCR Verify, comparez le texte intégré au nouveau scan. Conservez le numéro de facture, sélectionnez le total corrigé et appliquez les modifications.",
      hyperframes:
        "Dans « Narration », sélectionnez un sous-titre, modifiez la ligne et choisissez un enregistrement. Écoutez les deux prises et vérifiez que la nouvelle se termine avant le prochain repère. Appliquez la modification pour mettre à jour le texte et l’audio en même temps.",
      host: "Un mod pour {{app}}",
    },
    community: {
      all: "Tous",
      official: "Officiel",
      community: "Communauté",
      originLabel: "Origine",
      shelf: "Mods de la communauté",
      appsShelf: "Applications de la communauté",
      byCreator: "Par {{creator}}",
      revision: "Révision {{revision}}",
      basicPassedDetail: "Vérifications de base réussies",
      basicFailed: "Échec des vérifications de base",
      basicPending: "Vérifications de base en attente",
      basicNotRun: "Vérifications de base non exécutées",
      aiPassed:
        "L’IA n’a détecté aucun problème de sécurité évident dans le code.",
      aiFailed: "L’analyse IA Agent-Native a trouvé des problèmes",
      aiPending: "Analyse IA Agent-Native en attente",
      securityChecks: "Contrôles de sécurité",
      loadingChanges: "Chargement des modifications…",
      changesError: "Impossible de charger les modifications.",
      viewChanges: "Voir les modifications du code",
      howChecksBody:
        "Les contrôles peuvent manquer du code malveillant. Un mod peut utiliser les mêmes fichiers, comptes et outils que son application. Le supprimer n’annule pas ses actions passées.",
      t3Access:
        "Ce mod peut accéder à vos discussions, fichiers et outils d’agent dans T3 Code.",
      accessTitle: "Que peut faire ce code ?",
      accessDescription:
        "Le code de la communauté peut modifier n’importe quelle partie de l’application. Il pourrait lire vos fichiers, exécuter des commandes ou envoyer des données sur internet.",
      hostWarning:
        "Installez ce code uniquement si vous faites confiance à {{creator}}. Il n’a pas été vérifié de manière indépendante.",
      hostWarningAccess: "Ce mod peut utiliser {{access}} dans {{app}}.",
      loading: "Chargement des mods de la communauté…",
      appsLoading: "Chargement des applications de la communauté…",
      loadError:
        "Les mods de la communauté ne se chargent pas pour le moment. Les mods officiels fonctionnent toujours.",
      loadErrorTitle: "Les mods de la communauté ne se chargent pas",
      empty: "Aucun mod de la communauté n’est publié pour le moment.",
      appsLoadErrorTitle:
        "Les applications de la communauté ne se chargent pas",
      appsLoadError:
        "Les applications de la communauté ne se chargent pas pour le moment. Les applications officielles fonctionnent toujours.",
      appsEmpty:
        "Aucune application de la communauté n’est publiée pour le moment.",
      retry: "Réessayer",
      share: "Copier le lien",
      copied: "Lien copié",
      copyFailed: "Copiez le lien depuis votre barre d’adresse.",
      inspect: "Vérifier dans le terminal",
      homepage: "Page du créateur",
      source: "Voir le code source sur GitHub",
    },
    report: {
      button: "Signaler",
      title: "Signaler ce mod",
      appTitle: "Signaler cette application",
      body: "Que s’est-il passé avec {{name}} ?",
      reasonLabel: "Qu’est-ce qui ne va pas ?",
      reasonPlaceholder: "Décrivez le problème avec cette révision.",
      reasonHint: "Ne donnez aucun mot de passe ni renseignement privé.",
      send: "Envoyer le signalement",
      sending: "Envoi…",
      cancel: "Annuler",
      done: "Terminé",
      sentTitle: "Merci pour le signalement",
      sentBody:
        "Nous examinerons cette révision. Le signalement ne modifie pas votre copie installée ; retirez le mod dans Agent-Native si vous ne voulez pas le garder.",
      appSentBody:
        "Nous examinerons ce signalement. Votre copie installée restera sur votre ordinateur jusqu’à ce que vous la supprimiez.",
      error:
        "Nous n’avons pas pu envoyer le signalement. Votre texte est toujours là ; réessayez dans un instant.",
      limit:
        "Trop de signalements pour le moment. Votre texte est toujours là ; réessayez plus tard.",
    },
    storeName: "Apps et mods",
    discover: "Découvrir",
    openInApp: "Ouvrir dans l’application",
    openInAgentNative: "Ouvrir dans Agent-Native",
    seeAllMods: "Voir tous les mods",
    trademarkNotice:
      "Toutes les marques appartiennent à leurs propriétaires respectifs. Les fiches n’impliquent aucune affiliation ni aucun parrainage.",
    seeAll: "Tout voir",
    featured: "Apps en vedette",
    creative: "Création",
    communication: "Communication",
    data: "Données et diagrammes",
    media: "Audio et vidéo",
    popularMods: "Mods populaires",
    searchMods: "Rechercher des mods",
    viewDetails: "Voir",
    linuxOnly: "Linux uniquement",
    overview: "Aperçu",
    sort: "Trier par",
    category: "Catégorie",
    stars: "Étoiles GitHub",
    name: "Nom",
    productivity: "Productivité",
    documents: "Documents et notes",
    utilities: "Navigateurs et utilitaires",
    develop: "Développement",
    modsShelf: "Mods gratuits",
    title: "Des applis qui s’adaptent à chacun.",
    tagline:
      "Des applis gratuites, dont des applis open source que vous pouvez faire vôtres. Dites à votre agent IA quoi changer ou installez des mods de la communauté. Fonctionne avec votre abonnement Claude ou ChatGPT.",
    demo: "Installez deux mods dans FigCraft et demandez à Claude un outil pour ne modifier que le texte.",
    appsPageTitle: "Applications gratuites, open source pour la plupart",
    browseAll: "Voir toutes les applications",
    mods: "Mods gratuits",
    framework:
      "Avec le framework Agent-Native, utilisateurs et agents partagent outils et données pour personnaliser l’application ensemble.",
    download: "Télécharger pour macOS",
    apps: "Applications",
    reviewHeading: "Avis sur {{app}}",
    reviews: "Tests",
    intro:
      "Recherchez votre application pour trouver des alternatives gratuites. La plupart sont open source et beaucoup acceptent des mods pour ajouter des fonctions.",
    search: "Rechercher une application",
    results: "Résultats",
    more: "Autres applications",
    clear: "Effacer la recherche",
    make: "Créez une application avec le framework",
    templates: "Partez d’un modèle fonctionnel",
    begin: "Bien démarrer",
    all: "Toutes les applications",
    get: "Télécharger Agent-Native",
    source: "Voir le code source",
    builtWith: "Créée avec Agent-Native",
    explore: "À découvrir aussi",
    open: "Ouvrir {{app}}",
    desktop: "Aperçu sur ordinateur",
    web: "Application web",
    project: "Projet source",
    view: "Voir l’app",
    sidebarMod: "Épinglez vos discussions et repérez les réponses.",
    pickerMod: "Indiquez à votre agent quel élément modifier sur la page.",
    cornersMod: "Réduisez l’arrondi des boutons et des champs.",
    scrollMod: "Saisissez plus facilement les barres de défilement.",
    craftTagline: "Alternative open source à {{product}}",
    summaries: {
      handy:
        "Dictez dans n’importe quelle application avec une reconnaissance vocale sur votre ordinateur.",
      openwhispr: "Dictez du texte ou transcrivez un enregistrement en local.",
      yogurt:
        "Enregistrez vos appels et créez des comptes rendus sur votre ordinateur.",
      meetily:
        "Transformez l'enregistrement d'une réunion en transcription et résumé.",
      hex: "Transforme la parole en texte hors ligne avec Hex.",
      opendesign:
        "Épinglez vos commentaires sur des éléments précis d’un prototype.",
      pireel: "Coupez des clips, ajoutez des sous-titres et exportez un MP4.",
      presenton:
        "Préparez des diapositives à la main ou avec le modèle d’IA de votre choix.",

      anarlog: "Enregistrez vos réunions et prenez des notes.",
      kdenlive:
        "Montez vos vidéos sur une timeline multipiste sur un Mac Apple Silicon.",
      audacity: "Nettoyez et montez podcasts, interviews et voix off.",
      "chrome-devtools": "Inspectez des pages locales dans Chromium.",
      codeedit: "Modifiez vos projets dans un éditeur natif en Swift.",
      compositor:
        "Créez des affiches et retouchez des photos par calques sur Mac.",
      helio: "Écrivez mélodies et accords sur une même grille de notes.",
      immich: "Classez vos photos et vidéos en local sous Linux x64.",
      lapce: "Modifiez du code dans un éditeur rapide écrit en Rust.",
      rscode:
        "Visual Studio Code reconstruit en Rust, avec vos réglages, raccourcis et extensions VS Code.",
      musescore:
        "Écrivez des partitions, écoutez-les et imprimez chaque partie.",
      opendaw: "Créez des beats et des morceaux avec les instruments intégrés.",
      drawio: "Dessinez des organigrammes et des schémas réseau hors ligne.",
      rustyfiles: "Un gestionnaire de fichiers rapide écrit en Rust.",
      storybook:
        "Prévisualisez et ajustez les composants de votre Storybook local.",
      appflowy: "Planifiez vos projets avec des notes et des bases de données.",
      dbeaver:
        "Parcourez des tables, exécutez du SQL et transférez des données entre bases.",
      posthog: "Explorez les tableaux de bord de votre projet PostHog.",
      plannotator: "Annotez des plans et examinez les modifications.",
      hyperframes:
        "Transformez des pages web en vidéos à mettre à jour et à réutiliser.",
      clips: "Enregistrez votre écran et partagez un tutoriel.",
      design: "Transformez une instruction en prototype HTML fonctionnel.",
      mail: "Lisez vos messages et répondez depuis votre boîte Gmail.",
      calendar: "Synchronisez votre agenda Google existant.",
      "super-productivity":
        "Planifiez vos tâches et suivez votre temps hors ligne, sans compte.",
      readest: "Lisez des livres numériques, surlignez et prenez des notes.",
      marimo: "Explorez vos données dans un notebook Python réactif.",
      drawdb: "Concevez des tables et générez du SQL.",
      figcraft: "Créez des interfaces et prototypes interactifs.",
      photocraft: "Retouchez photos, masques et calques PSD.",
      vectorcraft: "Dessinez des logos et des icônes ou vectorisez des photos.",
      filmcraft: "Montez des vidéos, mixez le son et ajoutez des sous-titres.",
      lightcraft:
        "Comparez vos photos, choisissez vos préférées et réglez lumière et couleurs.",
      pdfcraft:
        "Fusionnez des PDF, pivotez des pages et supprimez celles en trop.",
      effectcraft: "Animez des titres et superposez des effets visuels.",
      designcraft: "Mettez en page des livres, des magazines et des rapports.",
      wordcraft: "Rédigez des rapports et modifiez des documents Word.",
      soundcraft: "Mixez voix et musique pour obtenir une émission finie.",
      deckcraft:
        "Modifiez des diapositives PowerPoint et répétez votre présentation.",
      cadcraft:
        "Dessinez des plans 2D et ajoutez des cotes précises aux fichiers DXF.",
      gridcraft:
        "Établissez des budgets et créez des graphiques de ventes dans un tableur.",
      texturecraft: "Peignez des textures sur des modèles 3D.",
      materialcraft:
        "Créez avec des blocs des textures répétables pour modèles 3D.",
      solidcraft:
        "Concevez des pièces à imprimer en 3D à partir d’esquisses cotées.",
      notecraft:
        "Écrivez et dessinez vos notes. Vos pages restent dans l’application.",
      mailcraft:
        "Essayez les courriels d'exemple ou importez des fichiers .eml et .mbox enregistrés. Sur un Mac, Get installe l'édition Mac.",
      artcraft: "Créez des images et des vidéos par IA.",
      anicraft: "Animez des dessins vectoriels 2D.",
      fontcraft: "Comparez et organisez les polices.",
      loopcraft: "Programmez des rythmes et arrangez des morceaux.",
      stencilcraft: "Dessinez des pochoirs à découper.",
      opencode:
        "Écrivez et modifiez du code avec le modèle d’IA de votre choix.",
      t3: "Claude Code et Codex dans une seule application.",
      excalidraw:
        "Dessinez des schémas sur un tableau blanc au rendu dessiné à la main.",
      mermaid:
        "Transformez du texte en organigrammes et diagrammes de séquence.",
      squoosh: "Compressez et comparez des images.",
      jsoncrack: "Explorez le JSON sous forme de graphe interactif.",
      "actual-budget": "Planifiez votre budget mensuel sur votre ordinateur.",
      stackedit: "Rédigez en Markdown avec aperçu en direct.",
      svgedit: "Dessinez des icônes et modifiez des SVG.",
      jspaint:
        "Faites des croquis et du pixel art avec les outils classiques de Paint.",
      graphviz:
        "Transformez du texte DOT en diagrammes mis à jour pendant la saisie.",
      memos: "Prenez des notes et retrouvez-les par étiquette.",
      "open-webui":
        "Discutez avec des modèles d'IA sur votre ordinateur ou chez un fournisseur que vous connectez.",
      zen: "Un navigateur basé sur Firefox avec espaces de travail et vues scindées.",
      syncthing:
        "Gardez vos dossiers synchronisés avec vos autres appareils, en privé.",
      openslide: "Créez et présentez un diaporama au format large.",
      brave:
        "Bloquez publicités et traqueurs pour naviguer plus vite et en privé.",
      univer: "Triez des listes et calculez des totaux sur votre Mac.",
      mailspring:
        "Lisez le courrier de plusieurs comptes dans une seule boîte de réception rapide.",
      "code-server": "VS Code open source, directement dans votre navigateur.",
      zed: "Un éditeur de code open source très performant.",
      ghostty:
        "Un terminal rapide, accéléré par GPU, avec une interface native.",
      openclaw: "Un assistant IA open source sur votre propre ordinateur.",
      markmap:
        "Transformez des plans Markdown en cartes mentales interactives.",
      worldmonitor:
        "Suivez l'actualité et les événements mondiaux sur une carte en direct.",
      openpencil: "Ouvrez des fichiers Figma et modifiez une copie locale.",
      sculta: "Modélisez des pièces 3D et exportez en GLB, STL ou STEP.",
      comfyui: "Enregistrez et réutilisez les étapes d’une image créée par IA.",
      pixelorama:
        "Dessinez du pixel art et animez des sprites image par image.",
      opencut:
        "Montez des vidéos sur une timeline, avec des fichiers gardés sur votre appareil.",
    },
  },
  siteContent: {
    articlesMetaTitle: "Guides pratiques pour travailler avec des agents IA",
    articlesPage: "Page {{page}}",
    recipeWhen: "Quand",
    howOften: "À quelle fréquence",
    filterRole: "Rôle",
    filterAll: "Tous",
    filterEngineering: "Ingénierie",
    filterProduct: "Produit",
    filterDesign: "Design",
    filterMarketing: "Marketing",
    filterRevops: "RevOps",
    filterSales: "Ventes",
    filterFounders: "Fondateurs",
    filterFinance: "Finance",
    filterEmpty: "Aucun cas d’usage ne correspond à ces filtres.",
    filterClear: "Effacer les filtres",
    browseArticles:
      "Ou parcourez les {{articles}} pour trouver des modèles et des tutoriels.",
    articlesLink: "articles",
    whatYouUse: "Ce que vous utilisez",
    usedFor: "Pour",
    whereItBreaks: "Les limites",
    updatedDate: "Mis à jour le {{date}}",
    publishedDate: "Publié le {{date}}",
    useCases: "Cas d’usage",
    useCasesDescription: "Pages pour les tâches récurrentes, par app",
    useCasesTitle:
      "Le travail récurrent, réalisé avec une app Agent-Native et votre agent IA",
    useCasesIntro:
      "Choisissez le travail que vous faites encore et encore, ou parcourez les {{articles}} pour trouver des modèles et des tutoriels.",
    articles: "Articles",
    articlesIntro:
      "Des expériences avec des outils de codage IA, et une aide pas à pas pour les réunions, rapports et présentations que vous faites chaque semaine.",
    articleCount_one: "{{count}} article",
    articleCount_many: "{{count}} d’articles",
    articleCount_other: "{{count}} articles",
    copyPage: "Copier la page",
    enlargeImage: "Agrandir l’image",
    closeImage: "Fermer l’image",
    copyPrompt: "Copier le prompt",
    promptHint: "Collez le prompt dans la zone de saisie de {{app}}.",
    copyLink: "Copier le lien",
    copied: "Copié",
    copyFailed: "Impossible de copier. Réessayez.",
    breadcrumb: "Fil d’Ariane",
    readTime_one: "{{count}} min de lecture",
    readTime_many: "{{count}} min de lecture",
    readTime_other: "{{count}} min de lecture",
    partOf: "Fait partie de :",
    moreArticles: "Plus d’articles {{category}}",
    genericMore: "Plus d’articles",
    showMore: "Afficher plus d’articles",
    topics: {
      clips:
        "Enregistrements d’écran, réunions et dictées utilisables par votre agent IA",
      design: "Prototypes interactifs avec votre agent IA",
      slides: "Présentations conformes à votre marque avec votre agent IA",
      plans:
        "Plans visuels et récapitulatifs pour votre agent de développement IA",
      analytics: "Questions en langage courant, graphiques et tableaux de bord",
    },
  },
  agentChat: {
    setup: {
      providerStatusUnavailable: "Impossible de confirmer que l’IA est prête.",
    },
    common: { retry: "Réessayer" },
  },
  language: {
    label: "Langue",
    system: "Système",
    systemDescription: "Utiliser la langue du navigateur",
    suggestionTitle: "Lire cette page en {{language}} ?",
    suggestionDescription: "La langue de votre navigateur est {{language}}.",
    suggestionSwitch: "Passer à {{language}}",
    suggestionKeepEnglish: "Garder l'anglais",
  },
  header: {
    docs: "Documents",
    templates: "Apps",
    download: "Télécharger",
    skills: "Compétences",
    searchAria: "Rechercher dans la documentation",
    searchPlaceholder: "Rechercher...",
    askAssistant: "Demander à l'IA",
    toggleNavigation: "Afficher ou masquer la navigation",
    copyLogoSvg: "Copier le logo SVG",
    copyWordmark: "Copier le logotype",
    brandAssets: "Ressources de marque",
    tryNow: "Essayer",
  },
  footer: {
    download: "Télécharger",
    pricing: "Tarifs",
    brand: "Marque",
    privacy: "Confidentialité",
    terms: "Conditions",
  },
  feedback: {
    gradeRule:
      "Il faut 3 avis de première main pour attribuer une note. De 3 à 9, l’échantillon est petit. En dessous de 3, les avis ne comptent pas dans la note globale.",
    fileRule:
      "Nous utilisons des fichiers publiés par d’autres personnes. Si aucun projet n’est publié dans un format, nous en créons dix dans l’application d’origine et le précisons.",
    smallSample: "petit échantillon",
    noPublic: "Aucun avis public pour le moment",
    onlyOne: "Un seul avis public pour le moment",
    onlyTwo: "Seulement 2 avis publics pour le moment",
    label: "Donner mon avis",
    placeholder: "Dites-nous comment améliorer cette documentation.",
    title: "Ce que l’on dit de {{name}}",
    from: "Sources : {{sources}}",
    sourcesMethod: "Méthodologie et sources",
    evidence: "Lire les avis",
    barPositive: "positif",
    barMixed: "mitigé",
    barNegative: "négatif",
    love: "Ce que les utilisateurs adorent",
    miss: "Ce que les utilisateurs regrettent",
    countedOne:
      "L’avis d’une seule personne. Une note nécessite {{reportsNeeded}} avis.",
    countedMany:
      "{{count}} avis de première main. Une note nécessite {{reportsNeeded}} avis.",
    reportsCount: "{{total}} avis",
    reportsCountOne: "{{total}} avis",
    twoRecent:
      "Nous avons trouvé deux témoignages directs récents, trop peu pour attribuer une note.",
    mobileReports:
      "Sur ces {{total}} avis, {{mobile}} concernent l’application pour iPhone et iPad.",
    newerOnComputer:
      "Les avis sur iPhone et iPad sont les plus anciens. Les plus récents portent surtout sur l’utilisation sur ordinateur ou sur le Web.",
    macLaunch:
      "Les deux avis négatifs viennent de personnes dont le Mac n’a pas pu l’ouvrir (macOS Sequoia).",
    alternativeToSince2023:
      "Ses avis sur AlternativeTo datent de 2023 ou après.",
    ownVideo: "Compté à partir de commentaires sous notre propre vidéo.",
    rustyFilesPlatforms:
      "Sur 92 avis, 35 viennent de personnes qui utilisent Windows et un autre d’une personne qui a utilisé RustyFiles sur Windows et sur Mac. Les 56 autres ne précisent pas le système. Ces avis en disent donc peu sur la version Mac.",
    trackerVerdicts:
      "La plupart de ces témoignages viennent du suivi GitHub du projet, où l’on vient surtout signaler des problèmes. Les signalements de plantages et de bugs sans avis d’ensemble ne sont pas comptés.",
    trackerEarly:
      "La plupart de ces témoignages viennent du suivi GitHub du projet, où l’on vient surtout signaler des problèmes. Les signalements de plantages et de bugs sans avis d’ensemble ne sont pas comptés. Ils portent sur les premières versions, surtout de 0.1 à 0.4, en novembre et décembre 2026.",
    noneFound:
      "Nous n’avons trouvé aucun avis de première main pour attribuer une note.",
    designSearch:
      "Nous n’avons trouvé aucun témoignage direct récent de personnes extérieures à l’équipe Agent-Native.",
    noReports: "Aucun avis comptabilisé dans cet échantillon.",
    fewReports: "Une note requiert {{reportsNeeded}} avis.",
  },
  demoVideo: {
    visualPlanningAria: "Démo de planification visuelle Agent-Native",
  },
  docBlocks: {
    blockLabel: "Bloc {{alias}}",
    unknownBlockType: "type de bloc inconnu",
  },
  theme: {
    light: "clair",
    dark: "sombre",
    toggle: "Changer de thème",
    label: "Thème : {{theme}}",
  },
  docs: {
    app: "Application",
    navigateAria: "Parcourir les docs",
    pages: "Sommaire",
    onThisPage: "Sur cette page",
    copyMarkdown: "Copier le doc en Markdown",
    copiedMarkdown: "Markdown copié",
    copyMarkdownError: "Impossible de copier le Markdown",
    previous: "Précédent",
    next: "Suivant",
    draftLabel: "Brouillon",
    draftDescription:
      "Cette page est en cours de rédaction. Le contenu peut être incomplet ou sujet à modification avant publication.",
    translationLabel: "Traduction automatique",
    translationDescription:
      "Cette page a été traduite automatiquement et peut ne pas être entièrement exacte.",
    translationViewOriginal: "Voir l'original en anglais",
  },
  search: {
    dialogLabel: "Rechercher",
    placeholder: "Rechercher…",
    empty: "Rechercher dans les apps, les mods et la documentation",
    loading: "Recherche dans la documentation…",
    toggleChatSidebar: "Afficher ou masquer la barre latérale du chat",
    loadError: "La recherche n’a pas pu se charger. Réessayez.",
    retry: "Réessayer",
    noResults: 'Aucun résultat pour "{{query}}"',
    browseAllDocs: "Parcourir toute la documentation",
    navigate: "naviguer",
    open: "ouvrir",
    close: "fermer",
  },
  agent: {
    emptyState: "Posez-moi une question sur Agent-Native",
    suggestionGettingStarted: "Comment démarrer avec Agent-Native ?",
    suggestionActions: "Comment fonctionnent les actions ?",
    suggestionPolling: "Explique le modèle de synchronisation par polling",
    suggestionDeploy: "Comment déployer en production ?",
  },
  errors: {
    loadingLatest: "Chargement de la dernière version...",
    notFoundTitle: "Page introuvable",
    notFoundBody: "La page recherchée n'existe pas ou a été déplacée.",
    goHome: "Accueil",
    refresh: "Actualiser la page",
    readDocs: "Lire la documentation",
    genericTitle: "Une erreur s'est produite",
    genericBody: "Une erreur inattendue est survenue.",
    sendFeedback: "Envoyer un retour",
    feedbackPlaceholder:
      "Décrivez ce qui s'est passé avant cette erreur de Docs.",
    openGitHubIssue: "Ouvrir une issue GitHub",
  },
  home: {
    hero: {
      titleLine1: "Le framework pour",
      titleAccent: "apps agentic",
      body: "Ne choisissez pas entre les apps et les agents. Les apps Agent-Native sont les deux.",
      primaryCta: "Commencer à construire",
      secondaryCta: "Voir la documentation",
    },
    code: {
      quickStartComment: "Créez une app avec une commande",
      skillInstallComment:
        "Ajoutez la planification Agent-Native à un coding agent que vous utilisez déjà",
      frameworkComment:
        "Un action alimente l'agent, l'UI, HTTP, MCP, A2A et CLI.",
      frameworkDescription: "Dites bonjour depuis l'app-agent loop local.",
    },
    actionSurface: {
      eyebrow: "Profondément agentique, pas une IA ajoutée à côté",
      title: "Une action vous donne toute la surface",
      body: "Définissez une opération une fois. Agent-Native en fait l’action UI, l’outil agent, le endpoint HTTP, la surface MCP/A2A, la commande CLI, le contrôle de permission et la piste d’audit.",
      buildAction: "Créer une action",
      benefits: {
        oneActionDefinition: {
          title: "Une seule définition d’action",
          body: "UI, agent, HTTP, MCP, A2A et CLI appellent tous la même opération.",
        },
        scopedByDefault: {
          title: "Portée par défaut",
          body: "Auth, partage, gouvernance et journaux d’audit accompagnent le travail.",
        },
        headedOrHeadless: {
          title: "Apps, automatisations et agents",
          body: "Exécutez la même opération depuis chat, UI, tâches planifiées, files, agents externes ou scripts.",
        },
        contextRichInput: {
          title: "Entrée riche en contexte",
          body: "Chat, voix, skills, instructions et état UI restent dans la boucle.",
        },
        openAgentProtocols: {
          title: "Protocoles agents ouverts",
          body: "A2A, MCP, MCP apps et agents externes sont des primitives du framework.",
        },
        observableByDesign: {
          title: "Observable par conception",
          body: "Traces, evals, feedback et historique d’audit rendent le travail des agents inspectable.",
        },
      },
    },
    modules: {
      pageEyebrow: "Framework modulaire",
      title: "Modules intégrés pour apps agentiques",
      body: "Des briques vérifiées par des humains pour les parties de production que les agents ne devraient pas inventer depuis zéro. Utilisez-les telles quelles, inspectez la source ou remplacez le module quand votre app demande autre chose.",
      pageBody:
        "Agent-Native fournit des briques vérifiées par des humains pour le travail de production que les agents ne devraient pas improviser. Utilisez-les telles quelles, inspectez la source ou remplacez le module quand votre produit demande autre chose.",
      viewAll: "Voir tous les modules",
      browseApps: "Explorer les apps construites avec ces modules",
      items: {
        autoStateSyncing: {
          title: "Synchronisation automatique de l’état",
          body: "Les changements de l’agent mettent à jour l’UI, et l’état UI reste visible pour l’agent sans autre passerelle.",
        },
        actions: {
          title: "Actions partagées",
          body: "Définissez le travail une fois et utilisez-le depuis l’UI, l’agent, HTTP, MCP, A2A et CLI.",
        },
        sqlStateOrm: {
          title: "État PostgreSQL et ORM",
          body: "Données d’app durables, état applicatif, migrations et schémas PostgreSQL/PGlite.",
        },
        dbAdmin: {
          title: "Admin base de données",
          body: "Schémas lisibles par l’agent, surfaces de requête, migrations et outils admin sans back office personnalisé.",
        },
        authGovernance: {
          title: "Auth et gouvernance",
          body: "Connexion, organisations, multi-tenancy, permissions, approbations et hooks de politique.",
        },
        sharing: {
          title: "Partage",
          body: "Liens de partage, accès borné, ressources publiques ou privées, commentaires et surfaces de revue.",
        },
        realtimeCollaboration: {
          title: "Collaboration temps réel",
          body: "Édition multiutilisateur, présence en direct, UI optimiste et réconciliation côté serveur.",
        },
        agentInteroperability: {
          title: "Interopérabilité agent",
          body: "A2A, MCP, MCP apps, agents externes, harness agents et relais entre apps.",
        },
        automationsQueues: {
          title: "Automatisations et files",
          body: "Travail déclenché par événements, tâches planifiées, exécutions en arrière-plan et mutations fiables.",
        },
        agentUiSurface: {
          title: "Surface UI de l’agent",
          body: "Chat, skills, instructions, UI générative, voix et contexte visible par l’agent.",
        },
        observability: {
          title: "Observabilité",
          body: "Traces, evals, feedback, expériences et preuve de ce que les agents ont affirmé faire.",
        },
        workspaces: {
          title: "Espaces de travail",
          body: "Apps agentic composables qui se découvrent entre elles et se coordonnent via A2A.",
        },
        sourceOwnership: {
          title: "Propriété de la source",
          body: "Docs et source restent là où les agents peuvent inspecter, posséder, éjecter, patcher ou remplacer.",
        },
        auditLogs: {
          title: "Journaux d’audit",
          body: "Un enregistrement durable des changements humains et agents, limité aux ressources accessibles aux utilisateurs.",
        },
      },
    },
    framework: {
      title: "Le framework pour apps agent-native",
      body1:
        "Agent-Native est un framework open source pour construire des agentic applications : commencez avec Chat, définissez des actions partagées, puis ajoutez UI, jobs et collaboration autour du même état.",
      body2:
        "Utilisez PGlite local ou PostgreSQL hébergé, votre fournisseur d’hébergement, votre stack de modèles et votre code d’app.",
      cta: "Lire le guide du framework",
      primitives: {
        actions: {
          title: "Opérations",
          description:
            "Définissez le travail une fois. Utilisez-le depuis agent, UI, API, MCP et A2A.",
        },
        sharedState: {
          title: "État partagé",
          description:
            "L'état d'app adossé à SQL garde humains, agents et sessions synchronisés.",
        },
        agentRuntime: {
          title: "Runtime d'agent",
          description:
            "L'app-agent loop, les tools, skills, memory, jobs et l'observabilité sont livrés ensemble.",
        },
        postgresSpecific: {
          title: "Spécifique à PostgreSQL",
          description:
            "Utilisez les assistants de schéma PostgreSQL du framework avec PGlite local ou Postgres hébergé sur n’importe quel hôte compatible Nitro.",
        },
      },
    },
    templates: {
      title: "Essayez une app Agent-Native",
      eyebrow:
        "Partez d'une app fonctionnelle et laissez l'agent la faire évoluer.",
      cta: "Voir les apps",
    },
    skills: {
      title: "Essayez avec un skill",
      body: "Ajoutez la planification visuelle et les PR recaps à Claude Code, Codex, Cursor, Pi, OpenCode ou VS Code avec une seule commande.",
      planBody:
        "Des plans révisables avec diagrammes, wireframes, cartes de fichiers et commentaires avant les changements de code.",
      recapBody:
        "Un résumé visuel d'une PR ou d'un diff pour que les reviewers voient la forme avant les lignes brutes.",
      cta: "Parcourir le guide Skills",
    },
    connected: {
      title: "Agents et UI, entièrement connectés",
      body: "L'agent et l'UI sont des citoyens égaux du même système. Chaque action fonctionne dans les deux sens : cliquez dessus ou demandez-la.",
      tabs: {
        agentSees: {
          title: "L'agent voit tout",
          description:
            "Il peut lire et mettre à jour toute UI, toute donnée et tout état dans l'application.",
        },
        uiTalks: {
          title: "L'UI parle à l'agent",
          description:
            "Boutons, formulaires et workflows poussent du contenu structuré vers l'agent, ce qui donne des flux guidés qui passent tous par l'agent, y compris skills, rules et instructions.",
        },
        agentUpdates: {
          title: "L'agent met à jour son propre code",
          description:
            "Il peut modifier l'app elle-même pour changer les features et la fonctionnalité. Vos tools s'améliorent avec le temps.",
        },
        everything: {
          title: "Tout fonctionne dans les deux sens",
          description:
            "Chaque action disponible dans l'UI est aussi disponible pour l'agent. Vous pouvez cliquer pour faire quelque chose ou demander à l'agent de le faire.",
        },
      },
    },
    comparison: {
      titleLine1: "Ne choisissez pas entre apps et agents.",
      titleAccent: "Les apps agent-native sont les deux.",
      columns: {
        saas: "Outils SaaS",
        agents: "AI Agents bruts",
        internal: "Outils internes",
        native: "App Agent-Native",
      },
      rows: {
        ui: "UI",
        ai: "AI",
        customization: "Personnalisation",
        ownership: "Propriété",
      },
      cells: {
        polishedButRigid: "Soignés mais rigides",
        none: "Aucune",
        mixedQuality: "Qualité variable",
        fullUi: "UI complète, personnalisez et lancez",
        boltedOn: "Greffée dessus",
        powerful: "Puissante",
        shallowlyConnected: "Connexion superficielle",
        agentFirst: "Agent-first, intégrée",
        cant: "Impossible",
        instructionsAndSkills: "Instructions et skills",
        fullHighMaintenance: "Complète, mais lourde à maintenir",
        agentModifies: "L'Agent modifie l'app",
        rented: "Louée",
        somewhatYours: "Partiellement à vous",
        youOwnCode: "Le code vous appartient",
      },
    },
    quickStart: {
      title: "Commencez avec une commande",
      body: "Une commande crée une app locale chat-first adossée à actions, durable threads et PGlite. Utilisez `--headless` seulement pour les workflows automation-first sans UI navigateur pour le moment.",
    },
    finalCta: {
      title: "Un logiciel conçu pour l'ère agentic",
      body: "Commencez avec une commande ou un durable action, passez-le dans l'app-agent loop, puis faites-le évoluer en UI, jobs et collaboration sans réécrire l'opération. Open source. Cloneable SaaS. À vous.",
      primaryCta: "Commencer avec un Action",
      secondaryCta: "Lire la documentation",
      githubCta: "Voir sur GitHub",
    },
    batteries: {
      titleLine1: "Tout inclus,",
      titleLine2: "éprouvé en production",
      body: "Au lieu de partir d’un prompt vide et de code improvisé, Agent-Native fournit aux agents des composants éprouvés et les bonnes pratiques pour construire de vrais logiciels.",
      browseToolkits: "Parcourir les toolkits",
    },
    featureCloud: {
      notifications: "Alertes",
      recurringJobs: "Tâches récurrentes",
      actions: "Opérations",
      agentTeams: "Équipes d’agents",
      monorepos: "Dépôts monorepo",
      permissions: "Autorisations",
      rbac: "RBAC",
      organizations: "Organisations",
      workspaceSecrets: "Secrets du workspace",
      docsSearch: "Recherche docs",
      sourceSearch: "Recherche source",
      contextAwareness: "Conscience du contexte",
      observability: "Observabilité",
      realtimeSync: "Synchro temps réel",
      sqlState: "État SQL",
      multiTenancy: "Multilocation",
      dataLoaders: "Chargeurs de données",
      liveQueries: "Requêtes en direct",
      agentInstructions: "Instructions aux agents",
      providerGrants: "Subventions aux fournisseurs",
      comments: "Commentaires",
      reviewLinks: "Liens de révision",
      privacyControls: "Contrôles de confidentialité",
      skills: "Compétences",
      security: "Sécurité",
      auditLogs: "Journaux d'audit",
      workspaces: "Espaces de travail",
      voiceInput: "Saisie vocale",
      mcpApps: "MCP applications",
      generativeUi: "Interface générative",
      toolCalls: "Appels d'outils",
      agentSidebar: "Barre latérale de l'agent",
      sharedActions: "Actions partagées",
      uiSurfaces: "Surfaces UI",
      i18n: "i18n",
      mcpAuth: "MCP Authentification",
      battleTestedComponents: "Briques éprouvées",
      mcpA2a: "MCP + A2A",
      externalAgents: "Agents externes",
      a2aHandoffs: "Transferts A2A",
      humanHandoff: "Transfert humain",
      agentContext: "Contexte de l'agent",
      durableResume: "Reprise durable",
      extensions: "Rallonges",
      sharingPrivacy: "Partage et confidentialité",
      realTimeCollaboration: "Collaboration en temps réel",
      sso: "SSO",
      oauth: "OAuth",
      mcpServers: "Serveurs MCP",
      scopedAccess: "Accès limité",
      dbAdapters: "Adaptateurs de base de données",
      auth: "Authentification",
      approvals: "Approbations",
      automations: "Automatisations",
      governance: "Gouvernance",
      jobs: "Emplois",
      agUi: "AG-UI",
      dispatch: "Dispatch",
      backgroundRuns: "Exécutions en arrière-plan",
      rateLimits: "Limites de taux",
      queues: "Files d'attente",
      cronSchedules: "Horaires Cron",
      analytics: "Analyses",
      experiments: "Expériences",
      feedbackLoops: "Boucles de rétroaction",
      fileUploads: "Téléchargements de fichiers",
      evals: "Évaluations",
      templates: "Apps",
      providerApis: "Fournisseur APIs",
      agentWebSurfaces: "Surfaces Web des agents",
      templateSkills: "Compétences d'app",
      oneClickForks: "Création d'app en un clic",
      localFileMode: "Mode fichier local",
      memory: "Mémoire",
      webhooks: "Webhooks",
      http: "HTTP",
      selfEditingCode: "Code d'auto-édition",
      cli: "CLI",
      crossAppSso: "Multi-applications SSO",
      schemaMigrations: "Migrations de schéma",
      hostedDeploys: "Déploiements hébergés",
      environmentSetup: "Configuration de l'environnement",
      oauthCallbacks: "OAuth rappels",
      exports: "Exportations",
      dashboards: "Tableaux de bord",
    },
  },
  common: {
    copied: "Copié",
    copyFailed: "Échec de la copie",
    copyCommand: "Copier la commande",
    copyCode: "Copier le code",
    tryIt: "Essayer",
    customizeIt: "Personnaliser",
    editOnline: "Modifier en ligne",
    runLocally: "Exécuter localement",
    viewDocs: "Voir les docs",
    source: "Code source",
    readDocs: "Lire la documentation",
    signIn: "Se connecter",
    tryTemplateFree: "Essayer {{name}} gratuitement",
    designForFree: "Concevoir gratuitement",
    recordForFree: "Enregistrer gratuitement",
    getStarted: "Commencer",
    freeAndOpenSource: "100 % gratuit • open source",
    viewAllApps: "Voir toutes les applications",
  },
  homepage: {
    apps: {
      title: "Applications créées avec Agent-Native",
      compare: "Comparer avec Next.js, Remix et Astro",
    },
    hero: {
      title: "Le framework des apps qui s’adaptent à chaque utilisateur",
      bodyLine1:
        "Avec des mods, chacun peut personnaliser n’importe quelle partie de votre app.",
      bodyLine2: "Apportez votre propre LLM. Déployez où vous voulez.",
      tryAnApp: "Essayer une app",
    },
    install: {
      copyCommand: "Copier la commande d'installation",
    },
    mods: {
      title: "Tout personnaliser avec des mods",
      body: "Partagez le code de votre app, et chacun peut changer son apparence, la réorganiser et ajouter des fonctionnalités auxquelles vous n’aviez jamais pensé. Il suffit de décrire ce qu’on veut à un agent IA, ou d’ajouter un mod créé par quelqu’un d’autre. Un mod modifie le code même de l’app : aucune partie n’est hors de portée.",
      link: "Créer un mod",
      original: "L’app de calendrier d’origine",
      versions: {
        family: "Calendrier pour une famille",
        freelancer: "Calendrier pour un freelance",
        day: "Calendrier pour un seul jour à la fois",
      },
    },
    actions: {
      title: "Une action alimente chaque surface",
      bodyLine1: "Définissez une capacité une seule fois avec defineAction().",
      bodyLine2:
        "Votre agent, votre UI, vos clients HTTP et vos intégrations utilisent tous le même code.",
      diagramAlt:
        "Une action alimente l'UI, MCP, le chat de l'agent, A2A, HTTP API et CLI",
    },
    builtIn: {
      title: "Tout ce dont votre agent a besoin",
      body: "UI, contexte, données, autorisations et infrastructure, déjà connectés entre eux.",
      pillars: {
        screens: {
          title: "Une UI complète",
          body: "Offrez aux utilisateurs des écrans familiers pour parcourir, éditer et revoir le travail.",
        },
        agentChat: {
          title: "Chat agent intégré",
          body: "Laissez les utilisateurs déléguer du travail, poser des questions et revoir les résultats dans la même UI.",
        },
        sharedState: {
          title: "État d'application partagé",
          body: "L'agent sait ce que les utilisateurs consultent, sélectionnent et éditent.",
        },
        sharedSql: {
          title: "Données PostgreSQL partagées",
          body: "Les utilisateurs et les agents lisent et mettent à jour la même source de vérité.",
        },
        skillsMemory: {
          title: "Compétences et mémoire",
          body: "Donnez aux agents une expertise réutilisable et un contexte persistant.",
        },
        automations: {
          title: "Automatisations",
          body: "Exécutez le travail de l'agent automatiquement selon des horaires ou des événements.",
        },
        agentTeams: {
          title: "Équipes d'agents",
          body: "Déléguez le travail à des agents spécialisés dans le même espace de travail ou entre agents connectés.",
        },
        auth: {
          title: "Authentification et organisations",
          body: "La connexion, les comptes utilisateurs et l'appartenance à une organisation sont intégrés.",
        },
        sharing: {
          title: "Partage et permissions",
          body: "Contrôlez qui peut voir, commenter, modifier ou gérer ce qui est partagé.",
        },
      },
    },
    stack: {
      title: "Apportez votre propre stack",
      body: "Agent-Native est en TypeScript open source. Choisissez votre modèle, votre base de données PostgreSQL et votre hébergement, puis gardez le code de l’application dans votre dépôt.",
      integrations: "Voir toutes les intégrations",
    },
    showcase: {
      scrollLeft: "Défiler les apps vers la gauche",
      scrollRight: "Défiler les apps vers la droite",
    },
    bottomCta: {
      title: "Créez votre première app",
      body: "L’agent et l’UI partagent les mêmes capacités. Apportez votre propre LLM et déployez où vous voulez.",
    },
    footer: {
      tagline: "Des applis qui s’adaptent à chacun.",
      framework: "Framework",
      resources: "Ressources",
      community: "Communauté",
      company: "Entreprise",
      overview: "Présentation",
      docs: "Documentation",
      download: "Télécharger",
      apps: "Apps",
      privacyPolicy: "Politique de confidentialité",
      saasTerms: "Conditions SaaS",
      legalResources: "Ressources juridiques",
    },
  },
  gettingStarted: {
    tabs: {
      label: "Choisissez votre mode de création",
      local: "Développer en local",
      localDescription: "Utilisez la CLI pour développer sur votre machine.",
      cloud: "Développer dans le cloud",
      cloudDescription: "Développez dans le navigateur avec Builder.io.",
    },
    cloud: {
      intro:
        "Développez les mêmes applications sans rien installer. Décrivez ce que vous voulez et l’agent écrit et exécute le code dans un espace de travail hébergé par Builder.",
      stepOneTitle: "Créer un compte Builder",
      stepOneBody:
        "Utilisez votre compte Builder pour développer dans le navigateur. Commencez gratuitement, sans fournir de clés API.",
      stepTwoTitle: "À vous de prompter",
      stepTwoBody:
        "Décrivez en langage courant ce que vous voulez créer et l’agent le fera pour vous.",
      stepThreeTitle: "Déployer",
      stepThreeBody:
        "Quand vous êtes prêt, déployez votre agent et son UI en un clic dans Builder.",
    },
  },
  templatesPage: {
    launchApps: {
      mail: {
        name: "Messagerie",
        description: "Lisez vos messages et répondez depuis votre boîte Gmail.",
      },
      calendar: {
        name: "Agenda",
        description: "Synchronisez votre agenda Google existant.",
      },
      content: {
        name: "Documents",
        description: "Synchronisez les pages de votre espace Notion.",
      },
      "team-chat": {
        name: "Chat d’équipe",
        description: "Connectez l’espace Slack de votre équipe.",
      },
      design: {
        name: "Design",
        description: "Transformez une idée en prototype interactif.",
      },
      clips: {
        name: "Clips",
        description: "Enregistrez votre écran et partagez la démonstration.",
      },
    },
    title: "Applications open source natives pour agents que vous possédez",
    eyebrow:
      "Partez d'une app fonctionnelle et laissez l'agent la faire évoluer.",
    body: "Vous pouvez tout personnaliser.",
    firstPartyTitle: "Créées par Agent-Native",
    downloadDesktopApp: "Télécharger l’application de bureau",
    legacyApps: "Anciennes apps",
    community:
      "Vous préférez une app vide ? Commencez de zéro avec le guide du framework.",
    createYourOwn: "Commencer de zéro",
    communityTitle: "Applications de la communauté",
    communityDescription:
      "Découvrez des applications maintenues par leurs auteurs. Essayez une version hébergée lorsqu’elle existe, ou consultez le code source pour la personnaliser.",
    submitCommunityTemplate: "Proposer une application",
    communityEmpty:
      "Les soumissions communautaires sont ouvertes. Publiez une application Agent-Native ciblée et proposez-la au catalogue.",
    publishGuide: "Lire le guide de publication",
    communityTrust:
      "Les applications communautaires sont du code tiers. Vérifiez le code source, la licence, les dépendances et les scripts d’installation avant de les exécuter.",
    copyCommunityInstallCommand: "Copier la commande d’installation",
    viewRepository: "Voir le dépôt",
    tryCommunityDemo: "Essayer la démo",
    customizeDescription: "Utilisez cette app comme point de départ.",
    customizeOnline: "En ligne",
    customizeOnlineBadge: "Rejoindre la liste d'attente",
    customizeLocally: "Local",
    newerAppNote:
      "L’application de bureau ouvre une version plus récente de {{name}}, distincte de ce modèle.",
    communityNew: "Nouveau",
    communityComingSoon: "Bientôt disponible",
    communityGithubStars: "{{count}} étoiles GitHub",
    tryCommunityApp: "Essayer l’application",
    viewCommunitySource: "Voir le code source",
    communityEyebrow: "Application communautaire",
    communityScreenshots: "Captures d’écran",
    previousScreenshot: "Capture précédente",
    nextScreenshot: "Capture suivante",
    communityNoScreenshots: "Les captures apparaîtront ici après validation.",
    communityScreenshotAlt: "Capture {{index}} de {{name}}",
    communityNoHostedVersion:
      "Une version hébergée arrive bientôt. Suivez le développement via le code source.",
    communitySubmissionTitle: "Partager une application communautaire",
    communitySubmissionDescription:
      "Indiquez où trouver votre application et ce qu’elle fait. Nous vérifierons les informations avant de publier la fiche.",
    communitySubmissionName: "Nom de l’application",
    communitySubmissionNamePlaceholder: "Centre de support client",
    communitySubmissionUrl: "URL de l’application",
    communitySubmissionUrlPlaceholder: "example.com",
    communitySubmissionDescriptionLabel: "Description",
    communitySubmissionDescriptionPlaceholder:
      "Que fait l’application et à qui s’adresse-t-elle ?",
    communitySubmissionRepository: "Dépôt GitHub (facultatif)",
    communitySubmissionRepositoryPlaceholder: "github.com/owner/repository",
    communitySubmissionScreenshots: "Captures d’écran (facultatif)",
    communitySubmissionScreenshotsPlaceholder: "Déposez jusqu’à 5 images ici",
    communitySubmissionScreenshotDropHint:
      "PNG, JPG ou WebP. 1,5 Mo maximum chacune.",
    communitySubmissionScreenshotSlot: "Capture {{index}}",
    communitySubmissionScreenshotsAdd: "Ajouter des captures",
    communitySubmissionScreenshotsCount: "{{count}} / 5 sélectionnées",
    communitySubmissionScreenshotRemove: "Supprimer la capture {{index}}",
    communitySubmissionSubmit: "Envoyer l’application",
    communitySubmissionReady:
      "Merci. Nous examinerons votre application avant de la publier.",
    communitySubmissionNameError: "Saisissez un nom d’application.",
    communitySubmissionDescriptionError: "Ajoutez une courte description.",
    communitySubmissionUrlError:
      "Saisissez un lien d’application valide, par exemple example.com.",
    communitySubmissionRepositoryError:
      "Saisissez un lien vers un dépôt GitHub.",
    communitySubmissionScreenshotsError:
      "Utilisez des images PNG, JPG ou WebP de 1,5 Mo maximum chacune, avec 5 images au maximum.",
    communitySubmissionSubmitError:
      "Impossible d’envoyer le formulaire pour le moment. Vérifiez les champs signalés, puis réessayez.",
    communitySubmissionSubmitting: "Envoi…",
  },
  buildFromScratch: {
    title: "Créer de zéro",
    description:
      "Commencez avec le guide du framework ou créez en ligne avec l'agent de code cloud de Builder.io.",
    readDocs: "Lire la documentation",
    buildOnline: "Créer en ligne",
    popoverTitle: "Créer dans le navigateur",
    popoverBody:
      "Générez rapidement des apps agent-native dans le cloud avec Builder.io.",
    waitlistBody:
      "Builder.io peut lancer et personnaliser une app agent-native dans le cloud — actions, auth, état SQL et chat agent inclus. Rejoignez la liste d'attente pour un accès anticipé.",
    emailLabel: "E-mail",
    emailPlaceholder: "vous@entreprise.com",
    joinWaitlist: "Rejoindre la liste d'attente",
    joining: "Inscription…",
    joined:
      "Vous êtes sur la liste d'attente. Nous vous enverrons un e-mail quand l'accès à la création en ligne ouvrira.",
    invalidEmail: "Saisissez une adresse e-mail valide.",
    submitError: "Impossible de rejoindre la liste d'attente. Réessayez.",
    waitlistUnavailable:
      "Les inscriptions à la liste d'attente ne sont pas encore disponibles dans cet environnement. Essayez plutôt le site de documentation hébergé.",
    launchBuilder: "Lancer Builder",
    newAppPrompt: "Crée une nouvelle application Agent-Native.",
    customizeTemplatePrompt:
      "Personnalise le modèle Agent-Native {{template}} selon mon flux de travail.",
  },
  templateCard: {
    pasteIntoTerminal: "Collez dans votre terminal.",
    newToCli: "Nouveau sur le CLI?",
    screenshotAlt: "Capture d'écran de l'app {{name}}",
  },
  templateDetail: {
    allTemplates: "Toutes les apps",
    notFoundMetaTitle: "App introuvable — Agent-Native",
    notFoundTitle: "App introuvable",
    notFoundBody:
      "Parcourez le catalogue d'apps pour trouver une application disponible.",
    badge: "Agent-Native {{name}}",
    title: "app {{name}}",
  },
  templates: {
    clips: {
      replaces: "Remplace ou complète Loom, Granola et Wisprflow",
      description:
        "Enregistre votre écran, vos réunions et vos notes vocales afin que les agents comprennent ce qui s’est passé et agissent.",
    },
    plan: {
      replaces: "Mode plan visuel pour Codex, Claude Code et agents de code",
      description:
        "Installe la planification visuelle comme skill adossée à une app. Votre agent de code ouvre des plans structurés avec diagrammes, wireframes, prototypes, annotations, commentaires et liens de revue.",
    },
    design: {
      replaces: "Studio de design Agent-Native",
      description:
        "Transforme vos instructions en designs interactifs conformes à votre système de design tandis que l’agent affine chaque écran selon vos retours.",
    },
    content: {
      replaces: "Remplace ou augmente Obsidian pour MDX, Notion, Google Docs",
      description:
        "Travaille avec vos documents pendant qu’un agent rédige dans votre style, crée du contenu interactif et publie sur votre site.",
    },
    slides: {
      replaces: "Remplace ou augmente Google Slides, Pitch",
      description:
        "Crée des présentations modifiables et conformes à votre marque à partir d’instructions ou de diapositives existantes, que l’agent peut créer, modifier et affiner.",
    },
    analytics: {
      replaces: "Alternative open source à Amplitude et FullStory",
      description:
        "Connecte vos données pour qu’un agent réponde aux questions en langage courant et transforme les résultats en graphiques et tableaux de bord.",
    },
    mail: {
      replaces: "Remplace ou augmente Superhuman, Gmail",
      description:
        "Une boîte de réception pensée pour le clavier, où un agent hiérarchise les e-mails, rédige les réponses, résume les fils et assure le suivi.",
    },
    forms: {
      replaces: "Remplace ou augmente Typeform, Google Forms",
      description:
        "Générateur de formulaires natif pour les agents. Générez des formulaires à partir d'une invite, modifiez les champs visuellement ou par conversation et envoyez les soumissions à Slack, Discord, Google Sheets ou à des webhooks.",
    },
    assets: {
      replaces:
        "Remplace ou augmente DAMs, les bibliothèques d'actifs de marque et les générateurs multimédia AI",
      description:
        "Offre aux agents une bibliothèque partagée de règles, d’images et de vidéos de marque pour créer et choisir des médias conformes dans vos applications.",
    },
    calendar: {
      replaces: "Remplace ou augmente Google Calendar, Calendly",
      description:
        "Réunit vos calendriers Google afin qu’un agent trouve des créneaux, planifie ou reprogramme des événements et gère les réservations.",
    },
    dispatch: {
      replaces: "Contrôle de mission pour vos applications natives d'agent",
      description:
        "Messagerie et gestion centralisées pour chaque agent de votre pile. Parlez à vos agents depuis Slack, Telegram ou sur le Web; acheminez les tâches, conservez la mémoire, approuvez les actions et déléguez entre les applications via A2A.",
    },
    chat: {
      replaces:
        "Une application minimale de style ChatGPT pour votre propre agent",
      description:
        "Chat, le premier échafaudage d'applications avec des threads durables, une barre latérale standard, des actions, une authentification, une synchronisation en direct et un chemin propre pour ajouter des écrans ou brancher votre propre backend d'agent.",
    },
  },
  templateLanding: {
    faq: {
      eyebrow: "Questions fréquentes",
      title: "Réponses aux questions fréquentes",
    },
    analytics: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Analytics ?",
        answer1:
          "Agent-Native Analytics est un outil d'analyse IA gratuit et open source. Posez des questions à un agent IA sur vos données connectées, examinez les requêtes et créez des tableaux de bord réutilisables. Il inclut aussi la relecture de session, le suivi des erreurs et la surveillance de la disponibilité.",
        question2: "Dois-je connaître SQL pour utiliser Analytics ?",
        answer2:
          "Vous pouvez poser des questions en langage courant et laisser votre agent IA écrire les requêtes. Pour BigQuery, vous pouvez aussi créer des graphiques en sélectionnant des tables, des métriques et des filtres dans l'Explorateur. Le SQL reste disponible pour être examiné, et quelqu'un qui connaît bien vos données peut devoir aider à connecter les sources et définir les métriques.",
        question3: "Quelles sources de données puis-je connecter ?",
        answer3:
          "Les sources prises en charge incluent BigQuery, Google Analytics 4, Amplitude, Mixpanel, PostHog, HubSpot et Stripe. Chaque source nécessite les identifiants appropriés ou une connexion d'espace de travail partagée accordée à Analytics. Les réponses disponibles dépendent des données et des autorisations que vous connectez.",
        question4: "Puis-je utiliser nos propres définitions de métriques ?",
        answer4:
          "Oui. Utilisez le dictionnaire de données pour documenter les définitions, les noms de tables et de colonnes, des exemples de requêtes et des exceptions, comme l'exclusion des comptes internes. Votre agent IA peut utiliser ces définitions lors de l'écriture des requêtes. Vérifiez le SQL et les résultats lors du contrôle d'une métrique métier.",
        question5:
          "Puis-je partager des tableaux de bord et planifier des rapports ?",
        answer5:
          "Oui. Partagez des tableaux de bord avec des coéquipiers ou votre organisation avec un accès lecteur, éditeur ou administrateur. Vous pouvez aussi planifier des rapports par e-mail avec les résultats actuels du tableau de bord, ou configurer des alertes pour les conditions que vous souhaitez surveiller.",
      },
      heroEyebrow: "Analytics",
      heroTitle:
        "Posez une question. Obtenez le graphique, la requête et le contexte.",
      heroDescription:
        "Rassemblez les données d’entrepôt, de produits et de revenus. L'agent vérifie vos définitions de métriques, écrit le code SQL et transforme la réponse en un tableau de bord réutilisable.",
      heroCta: "Explorez vos données",
      useCasesHeading: "Suivez le signal de la métrique à la session",
      useCasesBody:
        "Conservez le raisonnement à côté de chaque résultat, puis intégrez un graphique dans un tableau de bord ou une enquête de session.",
      useCase1Title: "Expliquer un changement d'activation",
      useCase1Body:
        "Comparez les cohortes et les canaux dans une conversation. L'agent utilise vos définitions de métriques documentées, écrit la requête et affiche les preuves derrière le changement.",
      useCase2Title: "Construire un examen des revenus vitaux",
      useCase2Body:
        "Demandez à l'agent de combiner les mesures de facturation, de CRM ou d'entrepôt dans un tableau de bord. Les filtres et les panneaux persistent pour votre prochain examen.",
      useCase3Title: "Tracer une métrique jusqu'à une session réelle",
      useCase3Body:
        "Passez d’un pic ou d’une erreur à la session derrière. Inspectez l’activité de la console et du réseau, puis partagez le contexte de diagnostic temporaire avec l’agent.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce qu'il faut pour interroger, visualiser et explorer",
      feature1Title: "Interrogez sur les données connectées",
      feature1Body:
        "Posez une question sur les entrepôts, les produits et les sources de revenus. L'agent transforme la réponse en graphique et prend en charge les analyses de suivi.",
      feature2Title: "Tableaux de bord que l'agent peut modifier",
      feature2Body:
        "Demandez à l'agent d'ajouter ou de remodeler les panneaux, les filtres et les pannes. Les modifications restent dans un tableau de bord réutilisable que votre équipe peut partager.",
      feature3Title: "Contexte SQL et métrique visible",
      feature3Body:
        "Inspectez la requête derrière un résultat et la définition de métrique utilisée pour l'écrire. Affinez le SQL lorsque vous avez besoin de plus de contrôle.",
      feature4Title: "Un espace de travail pour les sources de données",
      feature4Body:
        "Connectez BigQuery, GA4, Product Analytics, HubSpot et Stripe, puis explorez leurs données autorisées à partir de la même application.",
      feature5Title: "Définitions suivies par l'agent",
      feature5Body:
        "Documentez les règles de métriques, les jointures, les exemples et les pièges connus. Analytics donne ce contexte à l'agent lorsqu'il écrit des requêtes.",
      feature6Title: "Relecture de session avec diagnostics",
      feature6Body:
        "Passez d'une erreur à un enregistrement en affichant les événements de la console et du réseau. Partagez un lien de diagnostic temporaire pour une enquête assistée par un agent.",
      finalCtaHeading: "Commencez par une question sur vos données",
      finalCtaBody:
        "Connectez une source et demandez à votre agent IA le premier graphique.",
      finalCtaButton: "Explorez vos données",
      s001: "Capture d'écran du modèle Analytics",
      s002: "Connecteurs de données",
      s003: "Types de graphiques",
      s004: "Explorateur de requêtes",
      s005: "Langage naturel",
      s006: "Tous les modèles",
      s007Primary: "L'alternative open source à",
      s007Secondary: "Amplitude et FullStory",
      s008: "Connectez n'importe quelle source de données, demandez n'importe quel graphique, créez des tableaux de bord réutilisables: l'agent AI écrit le SQL.",
      s009: "Essayer",
      s010: "Ce que tu peux faire",
      s011: "Tout ce dont vous avez besoin pour remplacer votre pile analytique.",
      s012: "Requêtes en langage naturel",
      s013: "Demandez dans un anglais simple. L'agent écrit le SQL et construit le graphique.",
      s014: "Tableaux de bord réutilisables",
      s015: "Tableaux de bord persistants avec contrôles de date, sous-vues et panneaux redimensionnables.",
      s016: "Accès direct à BigQuery avec historique, nombre de lignes et URL partageables.",
      s017: "Auto-amélioration",
      s018: "L'agent modifie lui-même l'application. Besoin d'un nouveau type de graphique? Demandez simplement.",
      s019: "Connectez tout",
      s020: "Plusieurs connecteurs intégrés pour les services populaires. L'agent en rédige de nouveaux sur demande.",
      s021: "CRM et revenus",
      s022: "Ingénierie",
      s023: "GitHub, Jira, Sentry — PRs, tickets, sprints et suivi des erreurs.",
      s024: "Infrastructures",
      s025: "Communications",
      s026: "Content et SEO",
      s027: "Communauté",
      s028: "Dictionnaire de données vivantes",
      s029: "Définitions de métriques avec modèles de requête, modèles de jointure, pièges connus et fréquence de mise à jour. Synchronisé depuis Notion avec validation communautaire.",
      s030: "Modèles de requête et exemples de résultats pour chaque métrique",
      s031: "Notation de confiance et validation avec approbations des évaluateurs",
      s032: "Suggestions et découverte de métriques basées sur AI",
      s033: "Décalage des données, dépendances et plages de dates valides documentées",
      s034: "Utilisateurs actifs hebdomadaires",
      s035: "Quotidiennement",
      s036: "~2 heures",
      s037: "Exclut les e-mails internes de l'entreprise",
      s038: "Validé ✓",
      s039: "Comment ça se compare",
      s040: "Tableau de bord UI",
      s041: "Oui, rigide",
      s042: "No",
      s043: "Oui, entièrement personnalisable",
      s044: "Limité",
      s045: "Oui, éphémère",
      s046: "Oui, des graphiques persistants",
      s047: "SDKs intégré",
      s048: "Téléchargement manuel",
      s049: "Sources multiples + personnalisé",
      s050: "Dictionnaire de données",
      s051: "De base",
      s052: "Métriques complètes avec contexte",
      s053: "Personnalisation",
      s054: "Configuration uniquement",
      s055: "Invite uniquement",
      s056: "Code source complet",
      s057: "Tarifs",
      s058: "Par siège, par événement",
      s059: "Abonnement",
      s060: "Gratuit et open source",
      s061: "Commencez en quelques minutes",
      s062: "Créez le modèle, connectez vos données, commencez à créer des tableaux de bord.",
      s063: "Lire la documentation",
      s064: "Afficher tous les modèles",
    },
    calendar: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Calendar ?",
        answer1:
          "Le modèle Agent-Native Calendar est gratuit et open source. C'est un assistant de planification IA qui se connecte à Google Calendar. Utilisez un agent IA pour gérer vos événements et trouver des créneaux, ou partagez des liens de réservation pour que d'autres puissent planifier avec vous.",
        question2: "Quels calendriers puis-je connecter ?",
        answer2:
          "Connectez plusieurs comptes Google pour afficher leurs événements ensemble. Les événements nouveaux et modifiés sont écrits dans le calendrier principal du compte sélectionné. Vous pouvez aussi afficher des flux ICS ou webcal en lecture seule ; ce ne sont pas des intégrations bidirectionnelles avec Outlook ou Apple Calendar. Les calendriers Google partagés sont en lecture seule.",
        question3: "Que peut faire l'agent IA avec mon calendrier ?",
        answer3:
          "Votre agent IA peut consulter votre emploi du temps, trouver des créneaux disponibles et créer ou reprogrammer des événements. Lorsque vous lui demandez de trouver un créneau, il vérifie vos règles de disponibilité et vos événements existants, ainsi que les informations libre/occupé des participants nommés lorsqu'elles sont accessibles. Vous choisissez le créneau suggéré avant qu'il ne réserve la réunion.",
        question4: "Faut-il un compte pour réserver une réunion avec moi ?",
        answer4:
          "Non. Toute personne disposant de votre lien de réservation public peut choisir un créneau disponible et répondre à vos questions de réservation sans se connecter. Après la réservation, elle reçoit un lien privé pour reprogrammer ou annuler la réunion.",
        question5:
          "Un lien de réservation peut-il vérifier la disponibilité de plusieurs hôtes ?",
        answer5:
          "Oui. Ajoutez des co-hôtes obligatoires, et Calendar vérifie leurs informations libre/occupé avant de proposer un créneau. Pour respecter également les horaires de travail configurés de chaque co-hôte, vous et ce co-hôte devez ajouter mutuellement vos calendriers en superposition. Sans ce partage mutuel, Calendar ne vérifie que leurs informations libre/occupé.",
      },
      s001: "Capture d'écran du modèle Calendar",
      heroEyebrow: "Calendar",
      heroTitle:
        "Trouvez du temps, réservez des rendez-vous et adaptez votre journée avec un agent",
      heroDescription:
        "Agenda rassemble vos agendas Google et vos règles de disponibilité afin que l'agent puisse rechercher des ouvertures partagées, préparer des réservations et vous aider à mettre à jour les événements.",
      heroCta: "Commencez à planifier",
      useCasesHeading: "Laissez l'agent gérer les détails de la planification",
      useCasesBody:
        "Vérifiez la disponibilité réelle dans les calendriers, puis examinez une proposition claire avant de créer ou de déplacer une réunion.",
      useCase1Title:
        "Transformez un lien de réservation en une réunion préparée",
      useCase1Body:
        "Proposez uniquement des horaires qui respectent les horaires de travail, les préavis et les délais. Collectez les détails dont vous avez besoin, puis ajoutez le lien vidéo lorsque les invités réservent.",
      useCase2Title: "Trouvez un créneau que tout le monde peut créer",
      useCase2Body:
        "Demandez à l'agent de comparer les heures de disponibilité et de disponibilité des participants et les superpositions de calendrier. Il renvoie l'ouverture partagée et les calendriers qu'il a vérifiés.",
      useCase3Title: "Reprogrammer sans perdre le fil",
      useCase3Body:
        "Demandez une heure ultérieure et laissez l'agent vérifier les invités, conserver les détails de la réunion et préparer l'invitation mise à jour pour votre examen.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce dont vous avez besoin pour planifier, réserver et reprogrammer",
      feature1Title: "Planification en langage naturel",
      feature1Body:
        "Demandez à l'agent de vérifier la disponibilité, de proposer une heure et de créer ou déplacer un événement avec ses invités et les détails de la réunion.",
      feature2Title: "Disponibilité sur tous les comptes",
      feature2Body:
        "Affichez ensemble les calendriers Google connectés et incluez des flux en lecture seule comme contexte de planification.",
      feature3Title: "Pages de réservation avec admission",
      feature3Body:
        "Créez des liens pour différents types de réunions, définissez la durée et les questions de réservation, et laissez les invités choisir un créneau disponible.",
      feature4Title: "Des règles qui façonnent chaque machine à sous",
      feature4Body:
        "Définissez les heures de travail, les délais, les préavis, le fuseau horaire et l'horizon de réservation de manière à ce que les heures suggérées et publiques correspondent à votre emploi du temps.",
      feature5Title: "De véritables contrôles multi-hôtes",
      feature5Body:
        "Ajoutez les co-hôtes requis et vérifiez leur disponibilité avant de proposer une heure. Le calendrier respecte également les superpositions d’heures de travail partagées lorsqu’il est configuré.",
      feature6Title: "Suivi des réunions gérées par l'agent",
      feature6Body:
        "Conservez les détails de Google Meet ou Zoom en pièce jointe pendant que l'agent prépare les modifications de l'événement et les invitations mises à jour.",
      finalCtaHeading: "Ajoutez votre prochaine réunion au calendrier",
      finalCtaBody:
        "Trouvez un créneau avec votre agent IA, ou envoyez un lien de réservation.",
      finalCtaButton: "Commencez à planifier",
      s002: "Calendar vues",
      s003: "Actions des agents",
      s004: "Types de liens de réservation",
      s005: "Tous les modèles",
      s006Primary: "L'alternative open source",
      s006Secondary: "Google Calendar et Calendly",
      s007: "Synchronisation Google Calendar multi-comptes, disponibilité configurable et liens de réservation personnalisables de style Calendly — avec un agent AI qui planifie en votre nom.",
      s008: "Essayer",
      s009: "La connexion utilise uniquement l'identité de base Google, mais la connexion à la synchronisation Calendar demande un accès au calendrier. Certains administrateurs Workspace peuvent exiger une approbation pour la démo hébergée. Exécutez localement pour utiliser votre propre client Google OAuth.",
      s010: "Ce que tu peux faire",
      s011: "Tout ce dont vous avez besoin pour remplacer votre calendrier et votre pile de planification.",
      s012: "Plusieurs vues Calendar",
      s013: "Vues mensuelles, hebdomadaires et quotidiennes avec gestion des événements par glisser-déposer.",
      s014: "Planification du langage naturel",
      s015: "Dites à l’agent de trouver un créneau, de créer un événement ou de reprogrammer – il s’occupe du reste.",
      s016: "Liens de réservation personnalisables",
      s017: "Créez plusieurs pages de réservation de style Calendly avec différentes durées et disponibilités. Les visiteurs choisissent un créneau qui fonctionne.",
      s018: "Auto-amélioration",
      s019: "L'agent modifie lui-même l'application. Besoin d'une nouvelle vue ou d'un nouveau flux de réservation? Demandez simplement.",
      s020: "Connectez plusieurs comptes Google via OAuth 2.0. Extrayez les événements de tous vos calendriers et créez des événements qui se synchronisent avec Google.",
      s021: "OAuth 2.0 multi-comptes avec actualisation automatique des jetons",
      s022: "Synchronisation basée sur l'extraction: aucun webhook n'est nécessaire",
      s023: "Créer, mettre à jour et supprimer des événements sur Google",
      s024: "Créez des liens de réservation personnalisables où n'importe qui peut réserver du temps avec vous. Paramètres de disponibilité configurables par type de réservation.",
      s025: "Sélecteur de date + sélection de créneau horaire",
      s026: "Respecte vos disponibilités et les événements existants",
      s027: "Capture d'informations sur les visiteurs + confirmation",
      s028: "Planification alimentée par les agents",
      s029: "L'agent exécute des scripts pour synchroniser les calendriers, créer des événements, vérifier la disponibilité et gérer les réservations. Tout cela grâce au langage naturel.",
      s030: '"Synchronisez mon Google Calendar pour ce mois"',
      s031: '"Trouver un créneau de 30 minutes mardi prochain pour une réunion d\'équipe"',
      s032: '"Créez un stand-up récurrent à 9h tous les jours de la semaine"',
      s033: '"Montre-moi mes disponibilités pour la semaine prochaine"',
      s034: "Comment ça se compare",
      s035: "Interface du calendrier",
      s036: "Complet, rigide",
      s037: "Minime",
      s038: "Complet, entièrement personnalisable",
      s039: "Planification AI",
      s040: "Langage naturel, contrôle total",
      s041: "Page de réservation",
      s042: "Créneaux de rendez-vous",
      s043: "Oui, image de marque limitée",
      s044: "Entièrement personnalisable, propre domaine",
      s045: "Personnalisation",
      s046: "Paramètres uniquement",
      s047: "Marquage uniquement",
      s048: "Code source complet",
      s049: "Tarifs",
      s050: "Gratuit / Espace de travail",
      s051: "$10+ / mois par utilisateur",
      s052: "Gratuit et open source",
      s053: "Commencez en quelques minutes",
      s054: "Partez du modèle, connectez Google Calendar et commencez à planifier avec AI.",
      s055: "Lire la documentation",
      s056: "Afficher tous les modèles",
      s057: "Note sur la démo hébergée",
      s058: "Synchronisation bidirectionnelle",
    },
    assets: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Assets ?",
        answer1:
          "Agent-Native Assets est une bibliothèque d'assets de marque gratuite et open source avec génération d'images et de vidéos par IA. Organisez vos médias existants, fournissez vos références de marque, et travaillez avec un agent IA pour générer, modifier et réutiliser des assets sur plusieurs projets.",
        question2: "Comment Assets utilise-t-il mes consignes de marque ?",
        answer2:
          "Ajoutez votre logo, des images de référence, des couleurs et des notes de style à un kit de marque. Des modèles réutilisables fournissent des instructions pour des types de contenu spécifiques. Votre agent IA s'appuie sur ce contexte pour guider la génération, et vous pouvez revoir et affiner les résultats avant de les enregistrer.",
        question3:
          "Puis-je importer et organiser des images et vidéos existantes ?",
        answer3:
          "Oui. Importez des médias existants ou un asset depuis une URL, puis organisez-le dans des bibliothèques et des dossiers aux côtés des contenus générés. Vous pouvez parcourir et rechercher dans la bibliothèque, réutiliser des assets comme références, ou les exporter pour un autre projet.",
        question4:
          "Mon agent IA peut-il utiliser Assets depuis une autre app ?",
        answer4:
          "Oui. Connectez un agent compatible via l'intégration MCP d'Assets pour rechercher, générer et sélectionner des médias depuis le chat. Les apps Agent-Native peuvent aussi demander des assets ou intégrer un sélecteur. L'expérience disponible dépend de l'app hôte et de sa connexion à Assets.",
        question5:
          "Assets peut-il utiliser mon vrai logo dans les images générées ?",
        answer5:
          "Oui. Définissez un logo canonique dans votre kit de marque et activez le compositing de logo pour la génération. Assets place le logo original sur l'image après la génération, de sorte que le modèle d'image ne le redessine pas. Vérifiez son emplacement et l'image environnante avant utilisation.",
      },
      s001: "Capture d'écran de l'app Assets",
      imageCredits: "Crédits des images",
      heroEyebrow: "Assets",
      heroTitle: "Générez des images de marque dans une conversation",
      heroDescription:
        "Décrivez ce dont vous avez besoin, donnez à votre agent un kit ou une référence de marque et comparez les variantes générées tout au long de la conversation.",
      heroCta: "Générez une image",
      useCasesHeading: "Que pouvez-vous faire avec Assets ?",
      useCasesBody:
        "Créez des images de campagne, adaptez des visuels pour de nouveaux projets, ou donnez à votre équipe et à vos agents IA une bibliothèque de marque partagée.",
      useCase1Title: "Créer des visuels de campagne",
      useCase1Body:
        "Demandez à votre agent IA des images de blog, des visuels pour les réseaux sociaux ou des visuels de lancement à partir de vos références de marque. Comparez les options et affinez celle que vous choisissez.",
      useCase2Title: "Adapter des images pour de nouveaux projets",
      useCase2Body:
        "Donnez à votre agent IA une image existante et décrivez les changements dont vous avez besoin, comme un arrière-plan différent ou un espace pour un titre.",
      useCase3Title: "Partager les assets de marque dans tout votre travail",
      useCase3Body:
        "Regroupez logos, images produit et références de marque afin que vos collègues et les agents IA connectés puissent trouver des médias pour des présentations, des sites web et d'autres projets.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce qu'il faut pour générer, affiner et réutiliser",
      feature1Title: "Bibliothèques d'assets de marque",
      feature1Body:
        "Organisez les médias importés et générés dans des bibliothèques et des dossiers. Ajoutez logos, images de référence et notes de style que votre agent IA pourra utiliser.",
      feature2Title: "Génération d'images et de vidéos par IA",
      feature2Body:
        "Décrivez le média dont vous avez besoin et choisissez vos références de marque. Générez plusieurs options d'image ou de courtes vidéos, puis passez en revue les résultats avant d'enregistrer.",
      feature3Title: "Retouche d'image",
      feature3Body:
        "Demandez à votre agent IA de modifier ou de restyliser une image. Utilisez l'asset existant comme référence et affinez-le grâce à vos retours.",
      feature4Title: "Modèles réutilisables",
      feature4Body:
        "Enregistrez des instructions de génération pour vos tâches récurrentes, comme les visuels de blog ou les visuels réseaux sociaux. Associez un modèle à un kit de marque pour réutiliser ses références.",
      feature5Title: "Placement du logo original",
      feature5Body:
        "Définissez le logo de votre kit de marque et ajoutez-le aux images générées. Le compositing de logo place le fichier original au lieu d'en générer une nouvelle version.",
      feature6Title: "Accès agent",
      feature6Body:
        "Connectez votre agent IA pour rechercher dans la bibliothèque, générer des médias et choisir des assets depuis le chat. Les apps compatibles peuvent aussi intégrer un sélecteur d'assets.",
      finalCtaHeading: "Créez votre prochain asset de marque",
      finalCtaBody:
        "Choisissez vos références et dites à votre agent IA ce dont vous avez besoin.",
      finalCtaButton: "Générez une image",
    },
    chat: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Chat ?",
        answer1:
          "Agent-Native Chat est une app de chat IA gratuite et open source pour les développeurs. Elle inclut des fils de discussion enregistrés, une interface de chat avec un agent, l'authentification, des actions partagées et la synchronisation en direct. Vous ajoutez les données et le comportement propres à votre application.",
        question2: "Chat est-il un assistant IA fini ?",
        answer2:
          "Chat fournit une interface de conversation fonctionnelle et le framework qui la fait tourner. Elle inclut une action d'exemple, mais les workflows métier et les intégrations avec des fournisseurs sont à vous d'implémenter et de configurer.",
        question3:
          "Puis-je ajouter des écrans au-delà de l'interface de chat ?",
        answer3:
          "Oui. Ajoutez des routes et des composants pour des listes, des files d'attente, des éditeurs ou toute autre vue dont votre workflow a besoin. Connectez-les aux mêmes actions et données d'application que l'agent utilise.",
        question4: "Chat inclut-il des connexions à mes outils métier ?",
        answer4:
          "Le modèle minimal n'inclut pas d'intégrations fournisseurs propres à un domaine. Ajoutez les connexions et règles d'accès dont votre app a besoin. Si une app Agent-Native existante correspond déjà à votre workflow, son modèle est peut-être un meilleur point de départ.",
        question5: "Puis-je personnaliser et déployer ma propre version ?",
        answer5:
          "Oui. Créez une copie avec la CLI, ajoutez vos actions, données et interface, puis déployez votre application. Configurez l'authentification et l'accès aux fournisseurs pour votre environnement, et testez les workflows que vous ajoutez avant de les partager avec vos utilisateurs.",
      },
      s001: "Capture d'écran de l'app Chat",
      heroEyebrow: "Chat",
      heroTitle: "Créez votre propre app de chat IA",
      heroDescription:
        "Un démarreur de chat gratuit et open source avec des fils de discussion durables, une authentification, des actions partagées et un agent que vous pouvez étendre avec vos propres outils et écrans.",
      heroCta: "Créez votre chat",
      heroSecondaryCta: "Ouvrir Chat",
      useCasesHeading: "Transformez les conversations en assistants de travail",
      useCasesBody:
        "Ajoutez les actions, les données et les écrans qui permettent à votre agent de répondre aux questions et de faire avancer le travail.",
      useCase1Title: "Répondez aux questions avec le contexte de votre équipe",
      useCase1Body:
        "Connectez les sources dont votre application a besoin via des actions, puis laissez l'agent rassembler les notes, les fichiers et les détails du projet en une seule réponse.",
      useCase2Title: "Donnez à votre agent les outils pour agir",
      useCase2Body:
        "Prototypez un workflow dans le chat, appelez les actions que vous définissez et affinez la façon dont l'agent gère chaque étape.",
      useCase3Title: "Rendre les résultats utilisables",
      useCase3Body:
        "L'agent ouvert fonctionne dans une file d'attente, une table ou un éditeur afin que les utilisateurs puissent inspecter et continuer à partir des mêmes données partagées.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading: "Une base pour votre agent et son interface",
      feature1Title: "Des conversations durables",
      feature1Body:
        "Créez, rouvrez, renommez, épinglez et archivez des fils de discussion à partir de la barre latérale d'historique incluse.",
      feature2Title: "Chat d'agent pleine page",
      feature2Body:
        "Commencez par la surface de discussion et le runtime, prêts à recevoir vos propres instructions, outils et flux de travail.",
      feature3Title: "Connectez vos propres services",
      feature3Body:
        "Ajoutez des actions de fournisseur et des flux de connexion pour des outils tels que Granola, Linear, Drive ou Notion ; le démarreur laisse ces intégrations à votre application.",
      feature4Title: "Actions partagées",
      feature4Body:
        "Conservez les outils d’agent et les opérations d’interface sur la même surface d’action.",
      feature5Title: "État de l'espace de travail en direct",
      feature5Body:
        "Gardez la navigation actuelle et le travail sélectionné synchronisés pour l'utilisateur et l'agent.",
      feature6Title: "Écrans personnalisés",
      feature6Body:
        "Ajoutez des vues ciblées lorsqu'une conversation nécessite une file d'attente, un éditeur ou une autre interface de domaine.",
      finalCtaHeading: "Construisez votre premier workflow d'agent",
      finalCtaBody:
        "Créez votre copie et ajoutez la première action dont vos utilisateurs ont besoin.",
      finalCtaButton: "Créez votre chat",
    },
    clips: {
      s001: "Capture d'écran du modèle Clips",
      heroEyebrow: "Clips",
      heroTitle:
        "Des enregistrements d'écran que votre agent IA peut voir et entendre",
      heroDescription:
        "Clips est un enregistreur d'écran gratuit et open source pour partager des bugs, des retours et des tutoriels avec des agents IA.",
      heroCta: "Enregistrer un clip",
      useCasesHeading: "Que pouvez-vous faire avec Clips ?",
      useCasesBody:
        "Commencez avec un clip que vous avez enregistré ou qu'on vous a partagé. Donnez le contexte à votre agent IA et dites-lui ce dont vous avez besoin.",
      useCase1Title: "Agir sur un retour enregistré",
      useCase1Body:
        "Donnez à votre agent IA un retour enregistré à transformer en plan ou aidez-le à mettre en œuvre les modifications demandées.",
      useCase2Title: "Enquêter sur un bug signalé",
      useCase2Body:
        "Partagez un enregistrement de bug avec votre agent IA pour qu'il enquête sur ce qui s'est mal passé et détermine les prochaines étapes.",
      useCase3Title: "Créer à partir d'un brief enregistré",
      useCase3Body:
        "Utilisez un brief enregistré pour guider votre agent IA dans la création d'une présentation, d'un design, d'un contenu ou d'une modification d'application.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce qu'il faut pour enregistrer, transcrire et partager",
      feature1Title: "Enregistrements lisibles par un agent",
      feature1Body:
        "Partagez la transcription et les images horodatées d'un clip avec votre agent IA via un seul lien lisible par un agent.",
      feature2Title: "Transcriptions automatiques",
      feature2Body:
        "Obtenez les transcriptions des enregistrements, réunions et dictées. Cliquez sur une ligne de transcription pour revenir à ce moment.",
      feature3Title: "Journaux de débogage du navigateur",
      feature3Body:
        "Capturez les erreurs de console et les requêtes échouées avec votre enregistrement grâce à l'extension Chrome de Clips.",
      feature4Title: "Agent IA intégré",
      feature4Body:
        "Interrogez l'agent IA intégré sur un clip ou sur toute votre bibliothèque, et laissez-le modifier les transcriptions dans le chat.",
      feature5Title: "Bibliothèque d'enregistrements consultable",
      feature5Body:
        "Trouvez des clips en recherchant dans leurs transcriptions. Organisez vos enregistrements avec des dossiers, des tags et des espaces d'équipe.",
      feature6Title: "Dictée à réponse par pression",
      feature6Body:
        "Maintenez Fn dans l'application de bureau pour dicter dans d'autres applications. Retrouvez les transcriptions et le texte nettoyé dans votre historique.",
      teammatesLine:
        "Vos coéquipiers peuvent regarder le même enregistrement dans le lecteur.",
      teammatesLinkLabel: "Lire le guide de partage avec les agents",
      finalCtaHeading: "Mettez votre prochain clip au travail",
      finalCtaBody:
        "Enregistrez une explication ou apportez un clip partagé à votre agent IA.",
      finalCtaButton: "Enregistrer un clip",
      s002: "Enregistrement d'écran",
      s003: "Journaux de débogage du navigateur",
      s004: "Dicter",
      s005: "Peut voir + entendre",
      s006: "Tous les modèles",
      s007Primary: "Des enregistrements d'écran que votre",
      s007Secondary: "AI peut voir et entendre.",
      s008: "Capturez les journaux de débogage du navigateur, obtenez des transcriptions et utilisez la dictée intégrée. 100 % gratuit, open source et personnalisable.",
      s063: "Obtenez une recommandation personnalisée",
      s064: "Collez cette invite dans Claude, ChatGPT ou Cursor pour découvrir comment Clips pourrait transformer votre flux de travail.",
      s009: "Essayez-le",
      s010: "Ce que tu peux faire",
      s011: "Enregistrez, transcrivez et déboguez: une application, une bibliothèque, sans la pile d'abonnement.",
      s012: "Enregistrement d'écran en un clic",
      s013: "Transcriptions automatiques",
      s014: "Chaque enregistrement d'écran, réunion et dictée reçoit une transcription complète. Les agents peuvent l'utiliser comme couche audio, et les téléspectateurs peuvent cliquer sur n'importe quelle ligne pour accéder à ce moment.",
      s015: "Dictée Push-to-Talk",
      s016: "Bibliothèque Video consultable",
      s017: "Enregistrements d'écran, transcriptions de réunions et dictées, tous indexés ensemble. Recherchez dans toute votre bibliothèque par ce qui a été dit, pas seulement par titre.",
      s018: "Recherche en texte intégral dans chaque transcription",
      s019: "Dossiers, balises et espaces de travail d'équipe",
      s020: "Commentaires et réactions horodatés",
      s021: "Page de joueur de marque",
      s022: "Auto-hébergez le joueur. Personnalisez la marque, l'appel à l'action et les analyses: c'est votre code.",
      s023: "Domaine et thème personnalisés",
      s024: "Afficher le nombre, le taux de surveillance et les abandons",
      s025: "Intégrable sur n'importe quel site",
      s026: "Flux de travail vidéo alimentés par des agents",
      s027: "Demandez à l'agent n'importe quoi sur votre bibliothèque ou collez un lien Clips partagé dans un autre agent: il peut lire les transcriptions, inspecter les images horodatées, lire les erreurs de console capturées et les requêtes ayant échoué derrière un bug, et rédiger des suivis écrits à partir de vos enregistrements.",
      s028: "\"Récupérez les éléments d'action du stand-up d'aujourd'hui\"",
      s029: '"Trouvez la dictée où j\'ai décrit le plan de lancement"',
      s030: '"Rédigez un e-mail de suivi de cette réunion"',
      s031: '"Lisez les erreurs de la console dans ce clip de bug et proposez un correctif"',
      s032: "Comment ça se compare",
      s033: "Enregistrement d'écran",
      s034: "Oui",
      s035: "No",
      s036: "Capture de débogage du navigateur (console + réseau)",
      s037: "Notes de réunion synchronisées Calendar",
      s038: "Dictée Push-to-talk",
      s039: "AI résumés et mesures à prendre",
      s040: "Limité",
      s041: "Agent complet: chapitres, actions, Q&A",
      s042: "L'agent modifie les transcriptions et le code",
      s043: "Liens multimédias d'agent pouvant être collés",
      s044: "Transcription seulement",
      s045: "Pack journal + capture d'écran",
      s046: "Remarques uniquement",
      s047: "Texte uniquement",
      s048: "Transcription + frames horodatées",
      s049: "Propriété des données",
      s050: "Stockage du vendeur",
      s051: "Le cloud du fournisseur",
      s052: "Vos données vous appartiennent, tout comme le code de l’application elle-même.",
      s053: "Tarifs",
      s054: "$15-30 / mois par utilisateur",
      s055: "Niveaux gratuits + payants",
      s056: "$18-25 / mois par utilisateur",
      s057: "$12-15 / mois par utilisateur",
      s058: "Gratuit et open source",
      s059: "Commencez maintenant",
      s060: "Choisissez ce que vous souhaitez capturer, puis commencez à enregistrer dans Clips.",
      s062: "Afficher tous les modèles",
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Clips ?",
        answer1:
          "Agent-Native Clips est un enregistreur d'écran gratuit et open source pour partager des bugs, des retours et des tutoriels avec des agents IA. Il fournit à votre agent IA une transcription et des images horodatées d'un enregistrement, tandis que les personnes peuvent regarder le même clip.",
        question2:
          "Puis-je partager des enregistrements avec Claude, ChatGPT ou Cursor ?",
        answer2:
          "Clips fournit un lien lisible par un agent, avec une transcription et des images horodatées. Votre agent doit pouvoir ouvrir le contenu lié et lire les images pour utiliser les deux. Certains modes de chat peuvent lire la transcription mais nécessitent que vous téléchargiez une image séparément.",
        question3:
          "Ai-je besoin de l'extension Chrome pour enregistrer mon écran ?",
        answer3:
          "Non. Vous pouvez enregistrer depuis l'application web Clips. Utilisez l'extension Chrome lorsque vous voulez aussi les messages de console et les diagnostics réseau de l'onglet que vous montrez.",
        question4:
          "Les agents IA peuvent-ils regarder mes enregistrements d'écran ?",
        answer4:
          "Avec Clips, les agents IA compatibles peuvent comprendre votre enregistrement grâce à une transcription et des images horodatées. Ils utilisent le texte et les images plutôt que de lire la vidéo, ce qui vous permet de poser des questions sur ce qui s'est passé ou de confier une tâche à votre agent IA à partir de l'enregistrement.",
        question5: "Qui peut accéder à un enregistrement partagé ?",
        answer5:
          "Les enregistrements utilisent des liens publics par défaut, sauf si votre organisation modifie ce paramètre. Toute personne disposant du lien peut y accéder. Des options d'accès privé et organisationnel sont disponibles, et les clips privés peuvent être partagés avec des agents via des liens temporaires sans rendre l'enregistrement public.",
      },
      quickStart: {
        recordingMode: "Mode d’enregistrement",
        modeScreenCamera: "Écran + caméra",
        modeScreenOnly: "Écran uniquement",
        modeCameraOnly: "Caméra uniquement",
        captureSource: "Source de capture",
        surfaceWindow: "Fenêtre",
        surfaceBrowser: "Onglet du navigateur",
        surfaceScreen: "Écran",
        audioSource: "Source audio",
        defaultMicrophone: "Microphone par défaut",
        startRecording: "Démarrer l’enregistrement",
        uploadVideo: "Mettre en ligne une vidéo",
        importLoom: "Importer depuis Loom",
      },
    },
    content: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Content ?",
        answer1:
          "Agent-Native Content est un espace de travail gratuit et open source pour les documents, les tâches et les bases de données. Il combine un éditeur de documents IA avec des tableaux structurés et des pages partagées que les utilisateurs et les agents IA connectés peuvent consulter et modifier ensemble.",
        question2: "Puis-je utiliser mon propre agent IA avec Content ?",
        answer2:
          "Oui. Content propose une connexion MCP pour les outils pris en charge tels que Claude Code, Codex et Cursor. Après connexion et autorisation d'accès, votre agent peut travailler avec les documents et bases de données auxquels il a accès. Vous pouvez aussi utiliser l'agent intégré de Content.",
        question3:
          "Puis-je demander à l'IA de relire mon texte sans le réécrire ?",
        answer3:
          "Oui. Demandez à votre agent IA de laisser des commentaires sur un document ou un passage. Vous pouvez lire les retours et apporter vous-même les modifications, ou demander à l'agent de modifier le texte. Demander des commentaires ne nécessite pas de lui confier la rédaction.",
        question4:
          "Content peut-il suivre les tâches et recueillir les demandes de l'équipe ?",
        answer4:
          "Oui. Créez une base de données avec des champs tels que responsable, statut, date de livraison et prochaine étape. Ajoutez des descriptions expliquant ce que chaque champ doit contenir. Ces descriptions guident votre agent IA lors de la création ou de la mise à jour des entrées, y compris pour demander les informations manquantes.",
        question5:
          "Puis-je contrôler qui modifie mon travail et restaurer une version antérieure ?",
        answer5:
          "Oui. Les nouveaux documents sont privés par défaut. Partagez-les avec un accès lecteur, éditeur ou administrateur, et utilisez l'historique des versions de la page pour restaurer un instantané antérieur. La restauration d'un instantané remplace le contenu actuel de la page.",
      },
      s001: "Capture d'écran du modèle Content",
      heroEyebrow: "Content",
      heroTitle: "Créez et organisez votre travail avec votre agent IA",
      heroDescription:
        "Content est un espace de travail gratuit et open source pour les documents, les listes de tâches et les bases de données, que vous et vos agents IA pouvez consulter et modifier ensemble.",
      heroCta: "Organisez votre travail",
      useCasesHeading: "Que pouvez-vous faire avec Content ?",
      useCasesBody:
        "Travaillez sur un brouillon, suivez ce qu'il reste à faire, ou recueillez les détails d'une nouvelle demande.",
      useCase1Title: "Rédiger et relire du contenu",
      useCase1Body:
        "Demandez à votre agent IA de rédiger une page, de revoir un passage ou de laisser des commentaires sur votre texte. Choisissez comment vous voulez qu'il vous aide.",
      useCase2Title: "Suivre le travail avec vos agents",
      useCase2Body:
        "Conservez les tâches, le statut et les prochaines étapes dans un tableau partagé. Demandez à vos agents IA connectés de le mettre à jour au fil de votre projet.",
      useCase3Title: "Recueillir les demandes de projet",
      useCase3Body:
        "Configurez un tableau pour les demandes de design ou d'autres tâches d'équipe. Donnez des instructions à chaque champ pour que votre agent IA puisse demander les détails manquants.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce dont vous avez besoin pour rédiger, organiser et collaborer",
      feature1Title: "Rédaction et relecture par IA",
      feature1Body:
        "Obtenez un premier brouillon, demandez des modifications sur un texte sélectionné, ou demandez des commentaires. Votre agent IA travaille directement dans le document.",
      feature2Title: "Documents et pages imbriquées",
      feature2Body:
        "Rédigez des pages avec titres, tableaux, images et blocs de code. Regroupez les documents associés sous un projet, et recherchez par titre et par contenu pour les retrouver.",
      feature3Title: "Bases de données et vues",
      feature3Body:
        "Organisez le travail en tableaux, tableaux Kanban ou calendriers. Ajoutez des champs pour les responsables, les dates et le statut, avec un document complet derrière chaque ligne.",
      feature4Title: "Instructions de page et de champ",
      feature4Body:
        "Décrivez ce qui doit figurer sur une page ou dans un champ de base de données. Donnez à vos agents IA des indications sur les informations et le format attendus.",
      feature5Title: "Agents IA connectés",
      feature5Body:
        "Connectez des agents provenant d'outils tels que Claude Code, Codex ou Cursor pour lire et mettre à jour vos documents et bases de données aux côtés de l'agent intégré.",
      feature6Title: "Collaboration en équipe",
      feature6Body:
        "Modifiez des pages ensemble, commentez des passages et répondez dans des fils de discussion. Partagez avec des personnes précises ou avec votre organisation, et choisissez leur niveau d'accès.",
      finalCtaHeading: "Faites entrer votre prochain projet dans Content",
      finalCtaBody:
        "Commencez avec un document, une liste de tâches ou un tableau que votre équipe utilise déjà.",
      finalCtaButton: "Organisez votre travail",
      s002: "Tous les modèles",
      s003: "Obsidian open source pour MDX",
      s004: "Modifiez les fichiers Markdown/MDX locaux comme Obsidian, générez de riches blocs personnalisés interactifs et écrivez avec un agent AI qui connaît vos documents.",
      s005: "Essayer",
      s006: "Écrire",
      s007: "Éditeur riche pour Markdown/MDX local avec formatage, titres, blocs de code et médias.",
      s008: "Affiner avec AI",
      s009: "Réécrivez, développez, résumez ou changez le ton de n'importe quelle sélection.",
      s010: "Construire des blocs MDX",
      s011: "Générez des composants interactifs et conservez-les modifiables dans vos documents.",
      s012: "Tout ce dont vous avez besoin",
      s013: "Un espace de travail de contenu complet - comme Obsidian pour MDX, avec une collaboration de style Notion lorsque vous en avez besoin.",
      s014: "Projets et documents",
      s015: "Organisez-vous en projets avec des documents imbriqués. Navigation et recherche dans l'arborescence de la barre latérale.",
      s016: "Conscient de la marque AI",
      s017: "L'agent apprend votre voix, votre guide de style et votre ton. Chaque brouillon vous ressemble.",
      s018: "Synchronisation bidirectionnelle Notion. Importez des pages depuis Notion, modifiez-les localement et repoussez les modifications.",
      s019: "Fichiers locaux Markdown/MDX",
      s020: "Modifiez les documents du dépôt directement comme Obsidian, prévisualisez les modifications et synchronisez-les lorsque vous utilisez le mode hébergé.",
      s021: "Blocs MDX personnalisés",
      s022: "Générez des composants locaux interactifs, insérez-les dans MDX et modifiez leurs accessoires à partir du document UI.",
      s023: "Automatisation des scripts",
      s024: "Pipelines de génération de contenu par lots, de références croisées et de publication.",
      s025: "Auto-amélioration",
      s026: "L'agent modifie lui-même l'application. Besoin d'un nouveau flux de travail? Demandez simplement.",
      s027: "Écrivez ici, publiez partout",
      s028: "Connectez-vous à n'importe quel CMS sans tête via des scripts. L'agent gère l'intégralité du flux de travail.",
      s029: "L'agent exécute les scripts de publication de manière autonome",
      s030: "Markdown, HTML ou tout autre format que vous préférez",
      s031: "Synchronisation locale Markdown/MDX en option pour les flux de travail axés sur les fichiers",
      s032: "Brouillon de contenu dans l'éditeur",
      s033: '"Publiez ceci sur WordPress"',
      s034: "L'agent exécute le script de publication",
      s035: "Content en direct sur votre site",
      s036: "Comment ça se compare",
      s037: "Éditeur UI",
      s038: "Complet, rigide",
      s039: "Chat uniquement",
      s040: "Complet, personnalisable",
      s041: "Notoriété de la marque",
      s042: "Par conversation",
      s043: "Persistant, formé",
      s044: "Fichiers MDX locaux",
      s045: "Markdown dans certains outils",
      s046: "Copier-coller manuel",
      s047: "Édition directe de fichiers avec des blocs personnalisés",
      s048: "Publication CMS",
      s049: "Étape séparée",
      s050: "Flux de travail intégré",
      s051: "Personnalisation",
      s052: "Plugins uniquement",
      s053: "Invite uniquement",
      s054: "Code source complet",
      s055: "Tarifs",
      s056: "Par siège",
      s057: "Abonnement",
      s058: "Gratuit et open source",
      s059: "Commencez en quelques minutes",
      s060: "Apportez vos documents MDX, générez des blocs interactifs et commencez à écrire avec AI.",
      s061: "Lire la documentation",
      s062: "Afficher tous les modèles",
    },
    design: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Design ?",
        answer1:
          "Agent-Native Design est un outil de design et de prototypage IA gratuit et open source. Créez des prototypes HTML interactifs avec un agent IA, appliquez votre marque et affinez vos designs avec des contrôles visuels ou par chat. Partagez le résultat pour recueillir des retours ou exportez-le pour le développement.",
        question2: "Puis-je modifier un design une fois que l'IA l'a généré ?",
        answer2:
          "Oui. Ajustez le texte, les espacements et le style avec des contrôles visuels, ou demandez à l'agent IA de modifier le design. Vous pouvez comparer plusieurs directions et continuer à affiner celle que vous choisissez.",
        question3: "Puis-je utiliser mon propre système de design ?",
        answer3:
          "Oui. Associez un système de design pour guider les couleurs, la typographie, le style et les consignes de marque. Vous pouvez le réutiliser sur plusieurs designs et vous en servir comme contexte pour les révisions de l'agent IA.",
        question4: "Puis-je travailler avec des designs venant de Figma ?",
        answer4:
          "Oui. Design prend en charge les imports depuis Figma et propose un export SVG dédié, prêt pour Figma. Vérifiez les polices, les mises en page et les éléments modifiables après le transfert d'un design, car la compatibilité dépend de la source et du format d'export.",
        question5: "Que puis-je exporter, et est-ce une application terminée ?",
        answer5:
          "Exportez le HTML ou un ZIP des fichiers de design, ou préparez une passation pour un agent de développement. Le prototype offre un point de départ pour le développement : la logique applicative, les intégrations, les tests et le déploiement restent à mettre en œuvre et à vérifier. Les exports HTML peuvent utiliser des ressources externes au moment de l'exécution.",
      },
      s001: "Capture d'écran du modèle Design",
      heroEyebrow: "Design",
      heroTitle: "Concevez des prototypes interactifs avec votre agent IA",
      heroDescription:
        "Design est un outil de design et de prototypage IA gratuit et open source pour créer des pages et des interfaces produit à l'image de votre marque, avec des designs que vous pouvez modifier vous-même.",
      heroCta: "Concevez gratuitement",
      useCasesHeading: "Que pouvez-vous faire avec Design ?",
      useCasesBody:
        "Explorez une nouvelle page, un flux produit ou une interface avant de la construire. Donnez à votre agent IA le brief et les détails qui comptent.",
      useCase1Title: "Explorer des idées de landing page",
      useCase1Body:
        "Transformez un brief de campagne ou de produit en prototype de landing page. Passez en revue le message, la mise en page et les appels à l'action avec votre équipe.",
      useCase2Title: "Travailler des parcours produit",
      useCase2Body:
        "Prototypez un parcours d'onboarding, d'inscription ou de paiement. Parcourez les étapes et affinez l'expérience avant de vous engager dans l'implémentation.",
      useCase3Title: "Concevoir des dashboards et outils internes",
      useCase3Body:
        "Transformez des besoins de workflow en dashboard ou en interface d'administration. Explorez comment les utilisateurs trouveront l'information et accompliront leurs tâches quotidiennes.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce qu'il faut pour concevoir, prototyper et partager",
      feature1Title: "Prototypes interactifs",
      feature1Body:
        "Décrivez la page ou le parcours dont vous avez besoin. Votre agent IA crée un prototype HTML avec des interactions que vous pouvez essayer dans l'aperçu.",
      feature2Title: "Édition par IA et visuelle",
      feature2Body:
        "Ajustez le texte, les espacements et le style avec des contrôles visuels, ou demandez à votre agent IA de modifier la mise en page et les interactions.",
      feature3Title: "Variantes de design côte à côte",
      feature3Body:
        "Demandez à votre agent IA plusieurs directions de design. Comparez-les sur le canevas, choisissez une approche et continuez à l'affiner.",
      feature4Title: "Styles de marque réutilisables",
      feature4Body:
        "Associez un système de design avec vos couleurs, votre typographie et votre style. Utilisez-le pour guider les nouveaux designs et les révisions dans tout votre projet.",
      feature5Title: "Commentaires de revue de design",
      feature5Body:
        "Épinglez un retour à un élément précis pour garder le contexte clair. Envoyez un commentaire à votre agent IA pour traiter la modification.",
      feature6Title: "Export HTML et transfert de code",
      feature6Body:
        "Exportez le HTML ou un ZIP de vos fichiers de design. Donnez à un développeur ou à un agent de développement le prototype et le contexte pour poursuivre l'implémentation.",
      finalCtaHeading: "Commencez votre prochain design",
      finalCtaBody:
        "Apportez un brief. Explorez les possibilités. Affinez les détails.",
      finalCtaButton: "Concevez gratuitement",
      s002: "Décrire",
      s003: "Générer",
      s004: "Affiner",
      s005: "Tous les modèles",
      s006: "Espace de conception open source",
      s007: "Créez des designs et des prototypes interactifs. Affinez avec des outils familiers ou effectuez des modifications conversationnelles. Exportez où vous voulez.",
      s008: "Créez quelque chose",
      s009: "Comment ça marche",
      s010: "Tout ce dont vous avez besoin",
      s011: "Un studio prototype avec un agent qui écrit et affine le source.",
      s012: "Prototypes HTML complets",
      s013: "Générez des Alpine/Tailwind HTML autonomes qui s'affichent dans l'iframe d'aperçu et peuvent être exportés directement.",
      s014: "Génération de variantes",
      s015: "Partez de plusieurs directions, comparez-les dans l’application et continuez à affiner la conception la plus solide.",
      s016: "Ajuster les contrôles",
      s017: "Ajustez visuellement les variables de conception communes pendant que l'agent gère des modifications structurelles et de copie plus importantes.",
      s018: "Modifications conversationnelles",
      s019: '"Rendre le titre plus audacieux", "essayez une palette plus chaude", "ajoutez un bouton CTA". L\'agent met à jour le HTML sous-jacent.',
      s020: "Systèmes Design",
      s021: "Enregistrez les préférences du système de conception réutilisable afin que les nouvelles générations restent plus proches du langage de votre produit.",
      s022: "Exporter n'importe où",
      s023: "Exportez HTML, ZIP ou PDF à partir du prototype généré lorsque vous êtes prêt à le partager ou à le transférer.",
      s024: "Aperçu de la source d'abord",
      s025: "L'aperçu est rendu à partir du même HTML que l'agent modifie et utilise l'exportation, il y a donc moins de traduction entre le concept et le transfert.",
      s026: "Aperçu Iframe du prototype généré",
      s027: "Artefacts HTML, ZIP et PDF exportables",
      s028: "Raffinement conversationnel",
      s029: "L'agent modifie la source du prototype. Les instructions en anglais simple deviennent des modifications de la copie, de la mise en page, des couleurs, de l'espacement et des interactions.",
      s030: '"Rendez cela plus premium"',
      s031: '"Essayez une palette de couleurs plus foncées"',
      s032: '"Rendre la mise en page du héros plus éditoriale"',
      s033: '"Générez trois variantes de ceci"',
      s034: "Comment ça se compare",
      s035: "Outils de maquette statique",
      s036: "Générateurs ponctuels",
      s037: "Éditeur visuel",
      s038: "Le visuel d’abord",
      s039: "Inviter d'abord",
      s040: "Agent + aperçu + code",
      s041: "Génération AI",
      s042: "Limité / plugins",
      s043: "Invite ponctuelle",
      s044: "Itératif, conversationnel",
      s045: "Sortie modifiable",
      s046: "Fichier natif de l'outil",
      s047: "Souvent statique",
      s048: "Compléter HTML/CSS/JS",
      s049: "Personnalisation",
      s050: "Plugins uniquement",
      s051: "Invite uniquement",
      s052: "Code source complet",
      s053: "Tarifs",
      s054: "À partir de 15 $/mois par utilisateur",
      s055: "Crédits par image",
      s056: "Gratuit et open source",
      s057: "Commencez en quelques minutes",
      s058: "Partez du modèle et commencez à générer des prototypes interactifs avec un agent qui édite la source.",
      s059: "Lire la documentation",
      s060: "Afficher tous les modèles",
      s061: "100 % gratuit, open source et personnalisable.",
    },
    dispatch: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Dispatch ?",
        answer1:
          "Agent-Native Dispatch est une application gratuite et open source d'orchestration d'agents IA pour un espace de travail Agent-Native. Elle coordonne les demandes entre les applications connectées, reçoit des messages depuis les canaux pris en charge, planifie des tâches récurrentes et gère les intégrations partagées.",
        question2: "Avec quelles applications Dispatch peut-il fonctionner ?",
        answer2:
          "Dispatch délègue aux applications connectées et disponibles dans votre espace de travail, comme Analytics ou Mail. Chaque application gère ses propres tâches et données. Configurez les connexions et les autorisations concernées avant de demander à Dispatch de les utiliser.",
        question3: "Puis-je utiliser Dispatch depuis Slack ou Telegram ?",
        answer3:
          "Oui. Configurez le canal de messagerie et associez votre identité à votre compte d'espace de travail si nécessaire. Dispatch peut recevoir des demandes et renvoyer des résultats via ce canal. Connecter un canal ne donne pas automatiquement à chaque expéditeur l'accès à toutes les applications.",
        question4:
          "Les agents peuvent-ils exécuter des tâches selon un planning ?",
        answer4:
          "Oui. Configurez une tâche récurrente et, si nécessaire, une destination de livraison pour ses résultats. Dispatch affiche la dernière exécution de la tâche, sa prochaine exécution et son état d'erreur afin que vous puissiez vérifier si elle s'est bien déroulée.",
        question5:
          "Les approbations Dispatch couvrent-elles tout ce que fait un agent ?",
        answer5:
          "Non. Dans un espace de travail d'équipe, Dispatch peut exiger une vérification de ses propres modifications aux ressources et paramètres partagés. Les actions effectuées dans les applications connectées, comme l'envoi d'un e-mail, suivent les contrôles propres à ces applications. La file d'approbation de Dispatch n'est pas un point de contrôle universel pour chaque action d'agent.",
      },
      s001: "Capture d'écran du modèle Dispatch",
      heroEyebrow: "Dispatch",
      heroTitle: "Coordonnez vos agents IA depuis un seul endroit",
      heroDescription:
        "Dispatch est une application gratuite et open source d'orchestration d'agents IA pour déléguer du travail aux applications Agent-Native connectées, planifier des tâches récurrentes et gérer les connexions partagées.",
      heroCta: "Déléguez une tâche",
      useCasesHeading: "Que pouvez-vous faire avec Dispatch ?",
      useCasesBody:
        "Demandez de l'aide à une application connectée, mettez en place une mise à jour régulière ou examinez une exécution d'agent qui nécessite votre attention.",
      useCase1Title: "Déléguer du travail depuis une seule conversation",
      useCase1Body:
        "Demandez un résumé de métriques ou un brouillon de réponse. Dispatch transmet la demande à l'agent Analytics ou Mail connecté et renvoie le résultat.",
      useCase2Title: "Mettre en place des mises à jour d'équipe récurrentes",
      useCase2Body:
        "Planifiez un résumé quotidien de métriques ou une synthèse hebdomadaire depuis vos applications connectées. Choisissez un canal ou une boîte de réception configurés où le résultat doit arriver.",
      useCase3Title: "Examiner l'activité des agents",
      useCase3Body:
        "Vérifiez la dernière exécution d'une tâche et ses éventuelles erreurs. Utilisez les détails de fil de discussion et de surveillance disponibles pour comprendre ce qui s'est passé lorsqu'un workflow nécessite votre attention.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce qu'il faut pour déléguer, planifier et surveiller",
      feature1Title: "Délégation entre applications",
      feature1Body:
        "Envoyez des demandes à l'application connectée qui prend en charge le travail. Chaque application utilise son propre agent, ses propres actions et ses propres données pour répondre.",
      feature2Title: "Connexions de messagerie",
      feature2Body:
        "Connectez des canaux comme Slack ou Telegram pour envoyer des demandes et recevoir des réponses. Associez les identités afin que Dispatch sache quel utilisateur de l'espace de travail fait la demande.",
      feature3Title: "Tâches planifiées",
      feature3Body:
        "Donnez un planning à un travail récurrent. Vérifiez si une tâche est activée, sa dernière exécution, sa prochaine exécution et toute erreur enregistrée.",
      feature4Title: "Destinations de livraison enregistrées",
      feature4Body:
        "Enregistrez un canal Slack, une conversation Telegram ou une adresse e-mail comme destination de livraison. Réutilisez-la pour les résultats planifiés et vérifiez l'état de la livraison.",
      feature5Title: "Intégrations partagées",
      feature5Body:
        "Configurez une connexion à un fournisseur une seule fois et accordez l'accès aux applications qui en ont besoin. Gérez les connexions partagées et l'accès aux applications depuis Dispatch.",
      feature6Title: "Approbations des modifications de l'espace de travail",
      feature6Body:
        "Exigez qu'un autre administrateur vérifie les modifications apportées par Dispatch aux ressources et paramètres partagés. Examinez les demandes en attente et approuvez-les ou rejetez-les dans un espace de travail d'équipe.",
      finalCtaHeading: "Commencez avec une seule tâche connectée",
      finalCtaBody:
        "Choisissez les applications dont vous avez besoin et demandez à Dispatch de coordonner le travail.",
      finalCtaButton: "Déléguez une tâche",
      s002: "+ Telegram inclus",
      s003: "Entre agents",
      s004: "Mémoire",
      s005: "Tâches récurrentes",
      s006: "Tous les modèles",
      s007: "Le port d'attache de votre agent",
      s008: "Parlez à votre agent depuis Slack, Telegram ou n'importe quel messager et il sera redirigé vers vos autres applications. Tâches, mémoire, approbations et délégation A2A, le tout au même endroit.",
      s009: "Essayer",
      s010: "Ce que tu peux faire",
      s011: "Dispatch est la porte d'entrée orientée messager pour l'ensemble de votre pile d'agents natifs.",
      s012: "Messagerie bidirectionnelle avec contexte de fil de discussion, réponses Block Kit et approbations en ligne. Parlez de n'importe où.",
      s013: "Dispatch achemine le travail vers vos autres applications natives d'agent via le protocole A2A. Mail, diapositives, conception – tous accessibles à partir d'un seul chat.",
      s014: "Emplois récurrents",
      s015: "Planifiez l'exécution de l'agent sur un cron: standups quotidiens, résumés hebdomadaires, vérifications horaires. Les résultats arrivent dans votre messagerie.",
      s016: "Approbations",
      s017: "Gérez les actions sensibles derrière une approbation en un seul clic dans Slack. Configurez par action: envoyer un e-mail, publier une mise à jour, exécuter l'automatisation.",
      s018: "Mémoire d'agent persistante",
      s019: "Dispatch mémorise le contexte dans les conversations, les fils de discussion et les canaux. Dites-lui vos préférences une fois – il les transmet.",
      s020: "Apprentissages capturés automatiquement de chaque conversation",
      s021: "Étendues de mémoire par utilisateur, par organisation et globale",
      s022: "Inspecter et modifier ce dont l'agent se souvient",
      s023: "Routage inter-applications",
      s024: "Dispatch est la plaque tournante. Connectez vos autres applications natives d'agent et chaque demande est acheminée vers l'agent capable d'effectuer le travail.",
      s025: '"Envoyer un deck à l\'équipe de conception" → Agent Slides',
      s026: '"Répondre au dernier email de vente" → Agent Mail',
      s027: '"Résumer les événements de ce trimestre" → Agent Analytics',
      s028: "Parlez à votre agent de n'importe où",
      s029: "DM votre agent sur Slack à 7 AM, faites un suivi depuis Telegram dans le train, obtenez une réponse Block Kit avec un bouton « Ouvrir le fil de discussion » pour accéder à la conversation complète.",
      s030: "\"Qu'est-ce qu'il y a sur mon calendrier demain?\"",
      s031: '"Créez un deck pour les Monday all-hands"',
      s032: "« Organisez mon stand-up matinal à 9 AM chaque jour de la semaine »",
      s033: '"Dites-moi quand le déploiement est terminé"',
      s034: "Comment ça se compare",
      s035: "Fermé AI Assistants",
      s036: "Routage inter-applications",
      s037: "Par bot",
      s038: "Produit unique",
      s039: "Défini par le fournisseur",
      s040: "Persistant, limité, inspectable",
      s041: "Code personnalisé",
      s042: "Limité",
      s043: "Personnalisation",
      s044: "SDK plomberie",
      s045: "Fermé",
      s046: "Code source complet",
      s047: "Tarifs",
      s048: "Frais par application",
      s049: "À partir de 20 $/mois par utilisateur",
      s050: "Gratuit et open source",
      s051: "Commencez en quelques minutes",
      s052: "Créez le modèle, connectez Slack ou Telegram et placez votre agent dans chaque conversation.",
      s053: "Lire la documentation",
      s054: "Afficher tous les modèles",
    },
    forms: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Forms ?",
        answer1:
          "Agent-Native Forms est un créateur de formulaires IA gratuit et open source. Créez des formulaires et des sondages avec un agent IA, modifiez les champs visuellement, publiez un lien public, puis consultez ou analysez les réponses dans la même application.",
        question2: "Puis-je modifier un formulaire après que l'IA l'a créé ?",
        answer2:
          "Oui. Modifiez les questions, les libellés, les options, les champs obligatoires et l'ordre des champs dans l'éditeur visuel, ou demandez à votre agent IA de faire les changements. Les deux méthodes mettent à jour le même formulaire. Vous pouvez aussi ajouter des questions conditionnelles basées sur des réponses précédentes.",
        question3:
          "Les personnes ont-elles besoin d'un compte pour remplir mon formulaire ?",
        answer3:
          "Non. Toute personne disposant du lien public d'un formulaire publié peut envoyer une réponse sans compte. Les formulaires en brouillon ne sont pas publics, et les formulaires fermés n'acceptent plus de nouvelles réponses.",
        question4: "Puis-je recueillir des retours anonymes ?",
        answer4:
          "Oui. Activez le mode anonyme pour omettre l'identité de la personne qui répond et les métadonnées de provenance. Évitez aussi les questions demandant nom, e-mail ou autres informations identifiantes si vous voulez que les réponses restent anonymes.",
        question5: "Puis-je envoyer les réponses vers Google Sheets ou Slack ?",
        answer5:
          "Oui, après avoir configuré une destination pour le formulaire. Slack et Discord utilisent des URL de webhook. Google Sheets nécessite un point de terminaison Google Apps Script déployé qui reçoit les soumissions ; un simple lien de feuille de calcul ne suffit pas. Vous pouvez aussi utiliser un webhook ou exporter les réponses en CSV. Les exports agent de toutes les réponses en CSV ou JSON nécessitent un stockage de fichiers connecté.",
      },
      s001: "Capture d'écran du modèle Forms",
      heroEyebrow: "Forms",
      heroTitle: "Créez des formulaires avec votre agent IA",
      heroDescription:
        "Forms est un créateur de formulaires IA gratuit et open source pour créer des sondages, des formulaires d'inscription et des formulaires de demande, avec des questions que vous pouvez modifier vous-même et des réponses que votre agent IA peut vous aider à analyser.",
      heroCta: "Créer un formulaire",
      useCasesHeading: "Que pouvez-vous faire avec Forms ?",
      useCasesBody:
        "Recueillez les retours de vos clients, inscrivez des personnes à un événement, ou rassemblez les informations dont votre équipe a besoin pour traiter une demande.",
      useCase1Title: "Recueillir les retours clients",
      useCase1Body:
        "Interrogez vos clients sur leur expérience avec des notes, des questions à choix multiples et des réponses libres. Demandez à votre agent IA de résumer les retours reçus.",
      useCase2Title: "Recueillir des inscriptions",
      useCase2Body:
        "Créez un formulaire pour un webinaire, un événement ou une liste d'attente produit. Recueillez coordonnées et préférences, puis consultez ou exportez les soumissions.",
      useCase3Title: "Recueillir des demandes de projet",
      useCase3Body:
        "Proposez un formulaire pour des demandes de design, des briefs de projet ou du support interne. Demandez délais, exigences et autres détails dont votre équipe a besoin.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading: "Tout ce qu'il faut pour créer, partager et analyser",
      feature1Title: "Génération de formulaires par IA",
      feature1Body:
        "Décrivez ce que vous voulez recueillir et votre agent IA construit le formulaire. Demandez-lui d'ajouter des questions ou de revoir les champs existants.",
      feature2Title: "Édition visuelle des champs",
      feature2Body:
        "Modifiez vous-même les libellés, les options, les champs obligatoires et l'ordre des questions. Choisissez des types de champ comme texte, e-mail, choix multiple, dates, notes et échelles.",
      feature3Title: "Questions conditionnelles",
      feature3Body:
        "Affichez une question complémentaire lorsqu'une réponse précédente correspond à une règle. Demandez plus de détails quand quelqu'un sélectionne « Autre », par exemple.",
      feature4Title: "Liens de formulaire publics",
      feature4Body:
        "Publiez un formulaire et partagez son lien. Définissez un message de fin ou une redirection, et fermez le formulaire quand vous arrêtez d'accepter des réponses.",
      feature5Title: "Analyses et exports des réponses",
      feature5Body:
        "Consultez les soumissions dans un tableau ou demandez à votre agent IA des résumés et des tendances. Téléchargez le tableau des réponses au format CSV.",
      feature6Title: "Intégrations de soumission",
      feature6Body:
        "Configurez l'envoi vers Slack, Discord, Google Sheets ou un webhook. Chaque nouvelle réponse part vers la destination configurée pour ce formulaire.",
      finalCtaHeading: "Créez votre prochain formulaire",
      finalCtaBody: "Dites à votre agent IA ce que vous voulez recueillir.",
      finalCtaButton: "Créer un formulaire",
      s002: "Décrire",
      s003: "Générer",
      s004: "Itinéraire",
      s005: "Tous les modèles",
      s006Primary: "L'alternative open source AI à",
      s006Secondary: "Typeform et Google Forms",
      s007: "Générez un formulaire complet à partir d'une invite, affinez les champs de manière conversationnelle et acheminez les soumissions vers Slack, Discord, Google Sheets ou des webhooks. Possédez vos données et votre flux de travail – pas de frais par réponse.",
      s008: "Essayer",
      s009: "Comment ça marche",
      s010: "Tout ce dont vous avez besoin",
      s011: "Un générateur de formulaire complet avec AI intégré.",
      s012: "Tous les types de champs",
      s013: "Texte, e-mail, numéro, texte long, sélection, sélection multiple, case à cocher, radio, date, note et échelle.",
      s014: "Édition du champ visuel",
      s015: "Mettez à jour les étiquettes, les espaces réservés, les options, l'état requis et l'ordre des champs dans l'éditeur ou en demandant à l'agent.",
      s016: "Style personnalisé",
      s017: "Faites correspondre votre marque: couleurs, polices, mise en page. Ou demandez simplement à l'agent de « faire en sorte que cela ressemble à notre site marketing ».",
      s018: "Intégrations de soumission",
      s019: "Envoyez des soumissions structurées à Slack, Discord, Google Sheets ou à un webhook lorsque chaque réponse arrive.",
      s020: "Pages de partage publiques",
      s021: "Chaque formulaire obtient une URL publique avec SEO complet. Intégrez-le sur n'importe quel site ou hébergez-le sur votre propre domaine.",
      s022: "Tableau de bord des soumissions",
      s023: "Tableau triable, filtres, exportation CSV et vues détaillées par soumission. Toutes les données se trouvent dans votre base de données SQL.",
      s024: "Édition visuelle + conversationnelle",
      s025: "Faites glisser les champs, modifiez les étiquettes, définissez la validation. Ou décrivez simplement le changement et l'agent met à jour le même schéma de formulaire.",
      s026: "Réorganisation des champs par glisser-déposer",
      s027: "Aperçu en direct aux côtés de l'éditeur",
      s028: "Annuler/rétablir avec historique complet",
      s029: "Création de formulaires conversationnels",
      s030: "Évitez la routine champ par champ. Décrivez le formulaire une fois, puis affinez-le dans un langage simple.",
      s031: '"Créer un formulaire de demande d\'emploi"',
      s032: '"Ajouter une liste déroulante de niveau d\'expérience requis"',
      s033: '"Rendre le champ email obligatoire"',
      s034: '"Publiez chaque soumission à Slack"',
      s035: "Comment ça se compare",
      s036: "AI Générateurs de formulaires",
      s037: "Éditeur visuel",
      s038: "Oui, lié à un modèle",
      s039: "Limité / aucun",
      s040: "Visuel + agent + code",
      s041: "Génération AI",
      s042: "Aucun / basique",
      s043: "One-shot, rigide",
      s044: "Itératif, conversationnel",
      s045: "Intégrations de soumission",
      s046: "Manuel",
      s047: "Limité",
      s048: "Propriété des données",
      s049: "Serveurs du fournisseur",
      s050: "Hébergé par le fournisseur",
      s051: "Votre base de données SQL",
      s052: "Tarifs",
      s053: "Frais par réponse",
      s054: "Abonnement",
      s055: "Gratuit et open source",
      s056: "Commencez en quelques minutes",
      s057: "Partez du modèle et commencez à collecter les soumissions que vous possédez entièrement.",
      s058: "Lire la documentation",
      s059: "Afficher tous les modèles",
    },
    mail: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Mail ?",
        answer1:
          "Le modèle Agent-Native Mail est gratuit et open source. C'est un client de messagerie pour Gmail, avec un assistant e-mail par IA. Lisez et recherchez des messages, résumez des conversations, rédigez des réponses et organisez vos e-mails depuis la boîte de réception ou avec votre agent IA.",
        question2: "Mail fonctionne-t-il avec mon compte Gmail existant ?",
        answer2:
          "Oui. Connectez votre compte Gmail existant pour lire et envoyer des e-mails via Mail. Vous pouvez connecter plusieurs comptes Gmail et effectuer des recherches sur l'ensemble d'entre eux. Mail ne fournit pas de nouvelle adresse e-mail, et prend actuellement en charge Gmail plutôt qu'Outlook ou d'autres fournisseurs de messagerie.",
        question3: "L'agent IA enverra-t-il des e-mails sans mon approbation ?",
        answer3:
          "Lorsque vous demandez à l'agent IA d'envoyer un e-mail dans le chat, il a besoin de votre approbation. Les envois déclenchés par une automatisation nécessitent également une approbation, sauf si vous activez explicitement l'envoi automatique dans les paramètres de Mail. Vous pouvez relire et modifier les brouillons avant leur envoi.",
        question4:
          "L'IA peut-elle organiser automatiquement ma boîte de réception ?",
        answer4:
          "Oui. Créez des règles en langage naturel pour libeller, archiver, marquer d'une étoile ou marquer comme lus les messages entrants. Mail prend également en charge les filtres natifs de Gmail pour des conditions telles que l'expéditeur ou l'objet. Les filtres Gmail s'exécutent dans Gmail et continuent de fonctionner même lorsque Mail est fermé.",
        question5:
          "Un collègue peut-il préparer un e-mail que je dois relire ?",
        answer5:
          "Oui. Un collègue peut demander un brouillon qui apparaît dans votre file de relecture. Ouvrez-le, modifiez le message et envoyez-le lorsqu'il est prêt. La personne à l'origine de la demande ne peut pas l'envoyer à votre place ; c'est le propriétaire du brouillon ou un administrateur de l'organisation qui contrôle l'envoi.",
      },
      s001: "Capture d'écran du modèle Mail",
      heroEyebrow: "Mail",
      heroTitle: "Reprenez le contrôle de votre boîte de réception avec Jev",
      heroDescription:
        "Dites à Jev ce qui compte en langage naturel. Il garde visibles les commentaires GitHub rédigés par des personnes, met en avant les messages de votre responsable et écarte les notifications des bots, puis apprend de vos corrections.",
      heroCta: "Gérez votre boîte de réception",
      mobileArchiveToast:
        "1 167 notifications de bots archivées · 4 commentaires de PR conservés",
      useCasesHeading:
        "Une boîte de réception plus intelligente, propulsée par Jev",
      useCasesBody:
        "Créez une règle en langage naturel. Jev priorise les personnes et conversations importantes, applique les bons libellés et archive les messages répétitifs dès leur arrivée.",
      useCase1Title: "Gardez les échanges humains. Archivez les bots.",
      useCase1Body:
        "Dites à Jev ce qui compte : gardez visibles dans Product les commentaires humains des pull requests GitHub, archivez les notifications de bots et déplacez les e-mails de votre responsable vers Important. Ajustez chaque règle avec un prompt et améliorez le filtre anti-spam au fil de vos retours.",
      useCase2Title: "Chaque e-mail, avec le bon libellé",
      useCase2Body:
        "Jev classe les conversations selon leur sens, pas seulement leurs mots-clés, pour que les notes clients, reçus et recherches arrivent au bon endroit.",
      useCase3Title: "Automatisez le travail de routine",
      useCase3Body:
        "Définissez des règles pour étiqueter ou archiver les nouveaux messages en arrière-plan, puis consultez l'historique d'exécution quand vous le souhaitez.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce dont vous avez besoin pour lire, écrire et organiser vos e-mails",
      feature1Title: "Tri prioritaire",
      feature1Body:
        "Classez les fils de discussion entrants par urgence et contexte, afin que les délais et les personnes en attente de réponse arrivent en tête.",
      feature2Title: "Étiquettes d'IA contextuelles",
      feature2Body:
        "Classez les messages en fonction du sujet de la conversation, puis regroupez les messages similaires au fur et à mesure de leur arrivée.",
      feature3Title: "Boîte de réception gérée par les agents",
      feature3Body:
        "Demandez à l'agent de rechercher, résumer, étiqueter, archiver, suivre ou préparer une réponse à partir de la boîte de réception que vous consultez.",
      feature4Title: "Automatisations en arrière-plan",
      feature4Body:
        "Appliquez des règles en langage clair aux messages entrants et inspectez les actions entreprises par Mail.",
      feature5Title: "Vérifier avant d'envoyer",
      feature5Body:
        "Demandez à l'agent de rédiger ou de réviser une réponse, puis de la réviser et de la modifier avant qu'elle ne quitte votre boîte de réception.",
      feature6Title: "Un filtre anti-spam qui apprend",
      feature6Body:
        "Signalez comme légitime un message filtré ou indiquez qu’un e-mail est indésirable. Jev apprend de chaque correction et l’applique aux messages similaires.",
      finalCtaHeading: "Commencez avec votre prochain e-mail",
      finalCtaBody:
        "Ouvrez une conversation et demandez à votre agent IA un résumé ou un brouillon de réponse.",
      finalCtaButton: "Gérez votre boîte de réception",
      s002: "Le clavier d'abord",
      s003: "Triage de la boîte de réception",
      s004: "Vues",
      s005: "Personnalisable",
      s006: "Tous les modèles",
      s007Primary: "L'alternative open source à",
      s007Secondary: "Superhuman et Gmail",
      s008: "Essayer",
      s009: "La démo hébergée utilise l'application Google partagée de Agent-Native pour l'accès à Gmail, donc Google peut vous demander de confirmer avant de continuer. Exécutez localement pour utiliser votre propre client Google OAuth.",
      s010: "Ce que tu peux faire",
      s011: "Tout ce dont vous avez besoin pour remplacer votre client de messagerie par une boîte de réception alimentée par AI que vous possédez entièrement.",
      s012: "Raccourcis clavier",
      s013: "Tri IA",
      s014: "L'agent lit votre boîte de réception, fait apparaître ce qui compte, rédige les réponses et gère automatiquement les e-mails de routine. Configurez des automatisations pour l’étiquetage automatique et l’archivage automatique.",
      s015: "Recherche intelligente",
      s016: 'Recherche en langage naturel dans l\'ensemble de votre boîte de réception. "E-mails de la semaine dernière concernant le budget" fonctionne tout simplement.',
      s017: "Auto-amélioration",
      s018: "L'agent modifie lui-même l'application. Besoin d'un dossier personnalisé, d'un filtre ou d'une automatisation? Demandez simplement.",
      s019: "Gestion de la boîte de réception optimisée par AI",
      s020: "Laissez l’agent faire le gros du travail: trier, étiqueter, archiver et rédiger les réponses à partir d’instructions en langage naturel.",
      s021: "Étiquetage automatique, tri prioritaire et règles d'archivage automatique",
      s022: "Réponses rédigées par AI pour les messages de routine",
      s023: "Résumé du fil de discussion et actions à entreprendre",
      s024: "Composer d'abord au clavier",
      s025: "Écrivez et envoyez des e-mails à la vitesse de la pensée. Navigation complète au clavier, raccourcis de style Notion et rédaction assistée par AI.",
      s026: "Plusieurs onglets de brouillon pour rédiger plusieurs e-mails à la fois",
      s027: "AI transforme les brouillons courts en e-mails complets",
      s028: "Envoyer plus tard, répéter et relancer des rappels",
      s029: "Flux de travail de messagerie alimentés par des agents",
      s030: "L'agent lit, rédige et organise votre e-mail en langage naturel. Chaque flux de travail est un script que vous pouvez inspecter et étendre.",
      s031: '"Résumer mes emails non lus de cette semaine"',
      s032: '"Rédiger une réponse au fil de discussion sur les investisseurs"',
      s033: '"Archiver toutes les newsletters de plus de 7 jours"',
      s034: '"Trouver tous les emails en attente d\'une réponse de ma part"',
      s035: "Comment ça se compare",
      s036: "Raccourcis clavier",
      s037: "De base",
      s038: "Excellent",
      s039: "Entièrement personnalisable",
      s040: "AI aide",
      s041: "Composition intelligente",
      s042: "AI répond",
      s043: "Agent complet: triage, rédaction, automatisation",
      s044: "Personnalisation",
      s045: "Paramètres uniquement",
      s046: "Thèmes uniquement",
      s047: "Code source complet",
      s048: "Propriété des données",
      s049: "Les serveurs de Google",
      s050: "Hébergé par le fournisseur",
      s051: "Vous possédez le code",
      s052: "Tarifs",
      s053: "Gratuit / Espace de travail",
      s054: "$30/mois par utilisateur",
      s055: "Gratuit et open source",
      s056: "Commencez en quelques minutes",
      s057: "Créez le modèle, connectez votre fournisseur de messagerie et commencez à gérer votre boîte de réception avec AI.",
      s058: "Lire la documentation",
      s059: "Afficher tous les modèles",
      s060: "Note sur la démo hébergée",
    },
    plan: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Plans ?",
        answer1:
          "Agent-Native Plans est un outil de planification visuelle gratuit et open source pour les agents de code IA. Examinez les plans d'implémentation avec des diagrammes, des wireframes, du code annoté et des commentaires, ou générez des récapitulatifs visuels des modifications déjà effectuées.",
        question2: "Comment utiliser Plans avec mon agent de code ?",
        answer2:
          "Installez les compétences de planification et le connecteur avec `npx @agent-native/core@latest skills add visual-plan`, puis terminez l'étape d'authentification pour votre client. Le guide d'installation couvre des clients tels que Claude Code et Codex. Utilisez `/visual-plan` pour demander à votre agent un plan d'implémentation visuel.",
        question3:
          "Mon agent peut-il réviser un plan à partir de mes commentaires ?",
        answer3:
          "Oui. Laissez des commentaires sur le texte ou épinglez-les à un élément visuel, puis demandez à votre agent de lire et de traiter les retours. Il peut mettre à jour le plan et répondre aux fils de révision. Cela vient en appui de votre processus de revue ; cela n'empêche pas automatiquement l'agent de modifier le code.",
        question4: "Puis-je utiliser Plans pour examiner du code déjà écrit ?",
        answer4:
          "Oui. Utilisez `/visual-recap` avec une pull request, un commit, une branche ou un diff pour obtenir une explication visuelle de la modification. Utilisez ce récapitulatif pour guider votre revue du code et des tests réels.",
        question5:
          "Où les plans sont-ils enregistrés, et puis-je les partager ?",
        answer5:
          "L'installation par défaut connecte votre agent à l'application Plans hébergée. Les nouveaux plans hébergés sont privés tant que vous ne les partagez pas. Vos coéquipiers peuvent examiner les plans partagés dans le navigateur ; commenter nécessite un compte. Des workflows locaux sont également disponibles via le guide d'installation.",
      },
      s001: "Capture d'écran de l'application Plans",
      heroEyebrow: "Plans",
      heroTitle: "Voyez ce que votre agent de code IA prévoit de construire",
      heroDescription:
        "Plans est un outil de planification visuelle gratuit et open source pour examiner l'approche de votre agent de code, donner des retours et comprendre les modifications de code grâce à des diagrammes, des wireframes et du code annoté.",
      heroCta: "Planifiez visuellement",
      useCasesHeading: "Que pouvez-vous faire avec Plans ?",
      useCasesBody:
        "Examinez une approche d'implémentation, travaillez sur une interface ou comprenez une modification déjà effectuée avec votre agent de code IA.",
      useCase1Title: "Examiner l'architecture avant l'implémentation",
      useCase1Body:
        "Demandez à votre agent de code de diagrammer une fonctionnalité ou un refactoring proposé. Vérifiez le flux de données, les dépendances et les scénarios d'échec avant qu'il ne commence à modifier le code.",
      useCase2Title: "Travailler sur les modifications d'interface",
      useCase2Body:
        "Examinez les écrans et parcours utilisateurs proposés avec votre agent de code. Signalez les états ou interactions manquants et demandez-lui de réviser le plan.",
      useCase3Title: "Comprendre les modifications de code effectuées",
      useCase3Body:
        "Demandez à votre agent de code un récapitulatif visuel d'une pull request, d'un commit ou d'une branche. Examinez les changements de comportement et les fichiers concernés.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce qu'il faut pour visualiser, examiner et échanger",
      feature1Title: "Diagrammes d'architecture",
      feature1Body:
        "Montrez les flux de requêtes, les relations entre systèmes et les modèles de données dans un plan. Demandez à votre agent de code IA de mettre à jour les diagrammes à mesure que l'approche évolue.",
      feature2Title: "Wireframes et prototypes",
      feature2Body:
        "Examinez les maquettes d'écran et les options de prototype interactif aux côtés du plan d'implémentation. Donnez vos retours sur l'interface proposée avant de demander à votre agent de la construire.",
      feature3Title: "Parcours de code annoté",
      feature3Body:
        "Lisez les fichiers source avec des notes ligne par ligne et des explications des modifications. Utilisez les arborescences de fichiers pour voir où s'insère le travail proposé dans la base de code.",
      feature4Title: "Commentaires et annotations",
      feature4Body:
        "Commentez le texte ou épinglez un retour à un endroit précis d'un élément visuel. Adressez vos questions à votre agent ou à un coéquipier.",
      feature5Title: "Récapitulatifs de code visuels",
      feature5Body:
        "Utilisez `/visual-recap` pour transformer une pull request, un commit, une branche ou un diff existant en un parcours avec des diagrammes et des explications des modifications.",
      feature6Title: "Partage et exports",
      feature6Body:
        "Partagez un plan pour que vos coéquipiers puissent l'examiner dans le navigateur. Exportez-le en HTML, Markdown, JSON ou MDX lorsque vous avez besoin d'une copie séparée.",
      finalCtaHeading: "Examinez votre prochaine tâche de code visuellement",
      finalCtaBody:
        "Demandez un plan à votre agent, puis travaillez les détails ensemble.",
      finalCtaButton: "Planifiez visuellement",
    },
    slides: {
      faq: {
        question1: "Qu'est-ce qu'Agent-Native Slides ?",
        answer1:
          "Agent-Native Slides est un générateur de présentations IA gratuit et open source. Créez des decks à l'image de votre marque à partir de vos idées et de vos documents source avec un agent IA, puis modifiez les diapositives vous-même, présentez-les ou exportez-les vers PowerPoint.",
        question2:
          "Puis-je modifier les diapositives une fois que l'IA les a générées ?",
        answer2:
          "Oui. Modifiez le texte, la mise en page et le style directement dans l'éditeur visuel, ou demandez à l'agent IA de revoir une diapositive sélectionnée. Vous pouvez continuer à affiner la présentation après le premier brouillon.",
        question3:
          "Puis-je créer une présentation à partir d'un deck ou d'un document existant ?",
        answer3:
          "Oui. Joignez un deck ou un document comme document de référence pour une nouvelle présentation. Pour travailler directement sur le deck existant, importez-le explicitement. Vérifiez les diapositives importées pour détecter des changements de mise en page ou des images manquantes.",
        question4:
          "Puis-je utiliser mes propres couleurs de marque, polices et logo ?",
        answer4:
          "Oui. Appliquez un design system avec les couleurs, la typographie et les logos de votre marque, puis réutilisez-le sur plusieurs decks. Vous pouvez aussi fournir une présentation de référence pour guider les choix de design de l'agent IA.",
        question5:
          "Puis-je utiliser ma présentation dans PowerPoint ou Google Slides ?",
        answer5:
          "Exportez un fichier PPTX pour l'ouvrir dans PowerPoint. Pour utiliser la présentation dans Google Slides, importez-y ce fichier. Vérifiez les polices et les mises en page après l'export, car elles peuvent s'afficher différemment selon les éditeurs.",
      },
      s001: "Capture d'écran du modèle Slides",
      heroEyebrow: "Slides",
      heroTitle: "Créez des présentations avec votre agent IA",
      heroDescription:
        "Slides est un générateur de présentations IA gratuit et open source pour créer des decks à l'image de votre marque à partir de vos idées et de vos documents source, avec des diapositives que vous pouvez modifier vous-même.",
      heroCta: "Créer un deck",
      useCasesHeading: "Que pouvez-vous faire avec Slides ?",
      useCasesBody:
        "Préparez un pitch, présentez un plan ou partagez une mise à jour. Donnez à votre agent IA le contenu et le public que vous avez en tête.",
      useCase1Title: "Créer des decks commerciaux et de pitch",
      useCase1Body:
        "Transformez votre brief produit en un deck pour des prospects ou des investisseurs. Adaptez le discours au public devant lequel vous présentez.",
      useCase2Title: "Présenter des plans et des stratégies",
      useCase2Body:
        "Donnez à votre agent IA un brief stratégique ou un plan de lancement à transformer en diapositives qui expliquent la direction et les prochaines étapes proposées.",
      useCase3Title: "Partager des mises à jour d'activité",
      useCase3Body:
        "Transformez des notes de projet ou des rapports de performance en une présentation qui montre l'avancement, explique les résultats et met en avant ce qui nécessite de l'attention.",
      keyFeaturesEyebrow: "Fonctionnalités clés",
      keyFeaturesHeading:
        "Tout ce qu'il faut pour créer, modifier et présenter",
      feature1Title: "Génération de présentations par IA",
      feature1Body:
        "Partez d'un prompt, d'un document ou d'un deck de référence. Donnez à votre agent IA le sujet et le public autour desquels construire la présentation.",
      feature2Title: "Édition par IA et visuelle",
      feature2Body:
        "Sélectionnez du texte pour que votre agent IA le révise, ou modifiez vous-même le texte, la mise en page et le style directement sur la diapositive.",
      feature3Title: "Styles de marque réutilisables",
      feature3Body:
        "Enregistrez vos couleurs, polices et logos dans un design system. Appliquez-le à plusieurs decks pour garder vos présentations cohérentes avec votre marque.",
      feature4Title: "Images et logos",
      feature4Body:
        "Demandez à votre agent IA de générer des images, de trouver des photos ou de rechercher des logos d'entreprise à utiliser dans vos diapositives.",
      feature5Title: "Collaboration en équipe",
      feature5Body:
        "Travaillez sur des decks avec vos coéquipiers, laissez des commentaires sur des diapositives précises et restaurez une version antérieure quand vous en avez besoin.",
      feature6Title: "Présentation et export",
      feature6Body:
        "Présentez en plein écran avec des notes de présentateur, partagez un lien de consultation ou exportez votre deck en fichier PowerPoint.",
      finalCtaHeading: "Commencez votre prochaine présentation",
      finalCtaBody: "Apportez une idée, un brief ou un deck existant.",
      finalCtaButton: "Créer un deck",
      s002: "Décrire",
      s003: "Générer",
      s004: "Affiner",
      s005: "Tous les modèles",
      s006Primary: "Des présentations",
      s006Secondary: "À votre image et modifiables",
      s007: "Générez des présentations à l'image de votre marque avec votre agent IA, modifiez ensuite les diapositives vous-même et exportez-les où vous voulez.",
      s008: "Essayer",
      s009: "Comment ça marche",
      s010: "Tout ce dont vous avez besoin",
      s011: "Un studio de présentation complet avec AI intégré.",
      s012: "Dispositions de diapositives prêtes à l'emploi",
      s013: "Utilisez nos modèles de diapositives de départ. Créez et réutilisez vos propres modèles pour plus tard.",
      s014: "Visuel + Édition de Code",
      s015: "Cliquez pour modifier les styles, double-cliquez pour le texte. Passez au HTML brut pour un contrôle total.",
      s016: "Génération d'images sans effort",
      s017: "Appuyez-vous sur des références de style et des chartes de marque. Choisissez parmi les options générées par Gemini AI.",
      s018: "Recherche de logos et d'images",
      s019: "Recherchez les logos d’entreprise via Logo.dev ou Brandfetch. Google Images pour banque de photos.",
      s020: "Réorganisation par glisser-déposer",
      s021: "Réorganisez les diapositives dans la barre latérale. Dupliquer ou supprimer avec des actions de survol.",
      s022: "Mode Présentation",
      s023: "Plein écran avec navigation au clavier, commandes à masquage automatique et notes du présentateur.",
      s024: "Partage et collaboration",
      s025: "Générez des liens de partage pour un accès aux présentations en lecture seule. Historique complet d'annulation/rétablissement avec entrées étiquetées.",
      s026: "Partager des liens avec un accès en lecture seule",
      s027: "Cmd+Z annuler/rétablir avec historique complet",
      s028: "Accédez à n’importe quel point de l’histoire",
      s029: "Raffinement conversationnel",
      s030: "L'agent modifie les diapositives directement et le UI s'actualise via la synchronisation des interrogations.",
      s031: '"Agrandir le titre"',
      s032: '"Ajouter un graphique sur la diapositive 3"',
      s033: '"Changez la palette de couleurs en bleu"',
      s034: '"Ajouter des notes de présentation pour la diapositive 5"',
      s035: "Comment ça se compare",
      s036: "AI Générateurs de diapositives",
      s037: "Éditeur visuel",
      s038: "Oui, lié à un modèle",
      s039: "Limité / aucun",
      s040: "Visuel + code + agent",
      s041: "Génération AI",
      s042: "De base / aucun",
      s043: "One-shot, rigide",
      s044: "Itératif, conversationnel",
      s045: "Génération d'images",
      s046: "De base",
      s047: "Personnalisation",
      s048: "Thèmes uniquement",
      s049: "Invite uniquement",
      s050: "Code source complet",
      s051: "Tarifs",
      s052: "Gratuit / par siège",
      s053: "Abonnement",
      s054: "Gratuit et open source",
      s055: "Créez une présentation maintenant",
      s056: "Choisissez vos préférences de design et rédigez un prompt pour commencer. Toujours gratuit.",
      s057: "Lire la documentation",
      s058: "Afficher tous les modèles",
      howItWorksDescribe:
        "Décrivez votre sujet, votre public et le ton souhaité. Joignez une présentation de référence. Commencez dans l’interface ou via votre propre flux de travail IA.",
      signInIntegration:
        "Connectez-vous pour accéder à Slides via une intégration webhook, MCP ou A2A.",
      signIn: "Se connecter",
      tryNow: {
        step: "Étape {{current}} sur {{total}}",
        q1: "Quel type de présentation vous faut-il ?",
        q1Pitch: "Pitch deck pour investisseurs",
        q1Sales: "Présentation commerciale pour des clients",
        q1Talk: "Support pour une conférence ou un cours en direct",
        q1Other: "Autre chose",
        q1OtherPlaceholder: "Décrivez le type de présentation",
        q2Pitch: "Quelle est l'entreprise et quelle levée de fonds ?",
        q2Sales: "Que vendez-vous, et à qui ?",
        q2Talk: "De quoi parle la conférence, et qui est dans la salle ?",
        q2Other: "Que doit couvrir la présentation ?",
        q2Detail:
          "Saisissez des notes ou donnez-moi simplement l'URL d'un site",
        q2Placeholder: "Notes, ou https://example.com",
        q3: "Donnez-moi un style à suivre",
        q3Detail:
          "Collez un site web dont s'inspirer, ou choisissez plutôt une ambiance",
        q3Placeholder: "https://example.com",
        q3VibeToggle: "Pas de site web ? Choisissez une ambiance",
        q3VibeMinimal: "Minimaliste et éditorial",
        q3VibeBold: "Audacieux et très contrasté",
        q3VibeWarm: "Chaleureux et humain",
        q3VibeTechnical: "Technique et riche en données",
        answerAction: "Ajouter au prompt",
        composerLabel: "Votre prompt",
        composerPlaceholder:
          "Décrivez la présentation que vous voulez, ou répondez aux questions ci-dessus.",
        promptTip: "Astuce pour le prompt",
        promptPlaceholder:
          "Soyez précis. Dites à qui cela s'adresse, collez vos notes, ou référencez le design d'un site web...",
        submit: "Générer ma présentation",
        readyHint: "Votre prompt est prêt — envoyez-le à l'agent.",
        promptDeck: "Crée {{deck}}.",
        promptSubject: "Voici ce qu'elle doit couvrir : {{subject}}",
        promptStyleSite: "Reprends l'apparence et l'ambiance de {{style}}.",
        promptStyleVibe: "Style : {{style}}.",
        promptClose:
          "Rédige la présentation complète avec les notes du présentateur, puis présente-moi le plan.",
        deckPitch: "un pitch deck pour investisseurs",
        deckSales: "une présentation commerciale pour des clients",
        deckTalk:
          "une présentation d'accompagnement pour une conférence en direct",
        designReference: "Référence de design",
        websiteUrl: "URL du site web",
        websiteUrlPlaceholder: "https://example.com",
        crawlWebsite: "Inspecter le site web",
        crawlError:
          "Nous n’avons pas pu inspecter ce site. Il bloque peut-être les accès automatisés. Essayez une autre URL ou importez une référence de design.",
        or: "ou",
        uploadDesignReference: "Importer une référence de design",
        importDesignSystem: "Importer un système de design",
        loginDesignSystems: "Connectez-vous pour gérer les systèmes de design.",
        promptCreatePrefix: "Créez une présentation de",
        deckTypeLabel: "Type de présentation",
        deckCapitalRaise: "levée de fonds",
        deckOfferingMemorandum: "mémorandum d’offre",
        deckB2bSales: "vente B2B",
        deckTeamMeeting: "ordre du jour de réunion d’équipe",
        deckLiveTalk: "support de conférence en direct",
        promptDeckFor: "pour",
        promptTextShouldBe: "Le texte doit être",
        textAmountLabel: "Quantité de texte",
        textMinimal: "minimal",
        textBrief: "bref",
        textThorough: "détaillé",
        findingTitle: "titre",
        findingDescription: "description",
        findingColors: "couleurs",
        findingFonts: "polices",
        findingPrimaryColor: "couleur principale",
        findingAccentColor: "couleur d’accent",
        findingHeadingFont: "police des titres",
        findingBodyFont: "police du corps de texte",
        styleGuidePrefix: "Guide de style pour",
      },
    },
  },
  skillsPage: {
    metaTitle:
      "Skills agent - Visual Plan, Visual Recap et Visual Edit pour agents de code",
    metaDescription:
      "Installez des skills adossees a des apps Agent-Native pour aider votre agent de code a produire des plans visuels, des recaps de PR et de l edition visuelle locale.",
    metaOgDescription:
      "Donnez a votre agent de code des commandes slash propulsees par des apps Agent-Native que vous pouvez heberger, inspecter et personnaliser.",
    metaKeywords:
      "skills agent, visual plan, visual recap, visual edit, agent de code, Claude Code, Codex, revue PR, planification, agent-native",
    heroTitle: "Donnez de nouveaux superpouvoirs a votre agent de code",
    heroBody:
      "Installez des skills adossees a des apps Agent-Native entierement personnalisables : planification visuelle avant implementation, recaps visuels de PR apres les changements et edition visuelle des flows UI locaux.",
    sectionTitle: "Skills adossees a des apps pour agents de code",
    sectionBody:
      "Utilisez des liens d apps hebergees et partageables, des fichiers locaux ou une app auto-hebergee/personnalisee ; votre agent recoit les instructions et la surface MCP correspondante quand elle est necessaire.",
    ctaBody:
      "Fonctionne avec Claude Code, Codex, Cursor, Pi, OpenCode, GitHub Copilot / VS Code et les agents de code similaires.",
    readVisualPlansDocs: "Lire la documentation Visual Plans",
    browseTemplates: "Parcourir les modeles",
    visualPlan: {
      name: "Plan visuel",
      tagline: "Relire avant le code",
      description:
        "Transforme une tache de code en plan partageable avec diagrammes, notes de fichiers et croquis UI facultatifs.",
      feature1:
        "Voyez la forme de l implementation avant que les changements arrivent",
      feature2: "Commentez, revise, approuvez ou passez le relais",
      videoAriaLabel: "Video de demonstration de la skill Visual Plan",
    },
    visualRecap: {
      name: "Récapitulatif visuel",
      tagline: "Relire apres les changements",
      description:
        "Transforme une PR ou un git diff en recap partageable de ce qui a change et pourquoi.",
      feature1: "Resume les changements de schema, d API et de fichiers",
      feature2: "Peut publier un commentaire PR epingle",
      videoAriaLabel: "Video de demonstration de la skill Visual Recap",
    },
    visualEdit: {
      name: "Edition visuelle",
      tagline: "Modifier les flows UI locaux",
      description:
        "Ouvre une app localhost en cours d execution dans Design comme ecrans adosses a des URL pour revue et edition visuelles.",
      feature1: "Dispose des flows multi-ecrans depuis des URL ordonnees",
      feature2: "Inspecte, duplique et affine les etats de routes en direct",
      videoAriaLabel: "Video de demonstration de la skill Visual Edit",
    },
  },
  downloadPage: {
    metaTitle: "Télécharger Agent-Native pour ordinateur",
    metaDescription:
      "Installez des applications open source et personnalisez-les avec des mods. Vérifiez la disponibilité de l’application pour Mac, Windows et Linux.",
    getApp: "Obtenir {{app}}",
    alreadyInstalled: "Vous avez déjà Agent-Native ?",
    makeMod: "Créer votre propre mod",
    pickModApp: "Ouvrez Mods et choisissez « Créer un mod » pour {{app}}.",
    pickMod:
      "Ouvrez Mods, choisissez « Créer un mod » et sélectionnez une application compatible.",
    describeMod:
      "Décrivez le changement à votre agent et essayez-le avant de le conserver.",
    openMods: "Ouvrir Mods",
    setupApp: "{{app}} à votre façon",
    setupIntro:
      "**Ajoutez des fonctionnalités** et adaptez {{app}} à votre façon de travailler.",
    recommended: "Recommandé",
    getVia: "Obtenir via Agent-Native",
    customizeApp:
      "Personnalisez {{app}} et **ajoutez des fonctionnalités** en décrivant ce que vous voulez.",
    appOnly: "Application uniquement",
    standardWeb: "Ouvrir la version standard de {{app}}",
    standardWebNote:
      "Utilisez {{app}} dans votre navigateur sans les outils de personnalisation d’Agent-Native.",
    appOnlyNote:
      "Téléchargez {{app}} sans les outils de personnalisation d’Agent-Native.",
    viaTitle: "Obtenir {{app}} via Agent-Native",
    viaSetup:
      "Installez d’abord Agent-Native. Ajoutez ensuite {{app}} et indiquez à l’IA ce que vous souhaitez modifier.",
    finishSetup: "Terminez la configuration de {{app}}",
    standard: "Vous préférez la version standard ?",
    downloadFrom: "Télécharger depuis {{host}}",
    openListing: "Voir la fiche de {{app}}",
    backHere: "Puis revenez ici.",
    chooseInstaller: "Choisissez un programme d’installation",
    openInstaller: "Installer Agent-Native",
    continueApp: "Continuer avec {{app}}",
    returnHere:
      "Sur la fiche de {{app}}, choisissez « Obtenir » pour installer l’application.",
    openApp: "Ouvrir {{app}} dans Agent-Native",
    otherDownloads: "Autres téléchargements",
    chooseMac:
      "Pour identifier la puce de votre Mac, ouvrez le menu Pomme et choisissez « À propos de ce Mac ».",
    downloading: "Téléchargement d’Agent-Native",
    mobileTitle: "Continuez sur votre ordinateur",
    shareDesktop: "Partager le lien de téléchargement",
    mailApp: "Envoyer le lien avec votre application de messagerie",
    emailTitle: "Télécharger Agent-Native pour ordinateur",
    emailHint:
      "Saisissez votre adresse e-mail pour recevoir un lien de téléchargement pour votre ordinateur.",
    emailSend: "Recevoir le lien par e-mail",
    emailSent:
      "Le lien de téléchargement vous attend dans votre boîte de réception.",
    emailError: "Impossible d’envoyer le lien. Réessayez plus tard.",
    emailBusy: "Envoi en cours…",
    emailLimit: "Trop de demandes. Veuillez réessayer plus tard.",
    emailAddress: "Adresse e-mail",
    afterInstall: "Après l’installation",
    findApp: "Trouver {{app}} dans Apps et mods",
    notAvailable: "Indisponible",
    cached: "Version enregistrée {{version}}.",
    getNotified: "Me prévenir",
    title: "Télécharger Agent-Native",
    body: "Disponible sur Mac avec puce Apple. Inscrivez-vous ci-dessous pour recevoir un e-mail dès la sortie de la version Windows ou Linux.",
    bodyWithIntel:
      "Disponible sur Mac avec puce Apple ou Intel. Inscrivez-vous ci-dessous pour recevoir un e-mail dès la sortie de la version Windows ou Linux.",
    bodyWithLinux:
      "Disponible sur {{mac}} et Linux. Inscrivez-vous ci-dessous pour recevoir un e-mail dès la sortie de la version Windows.",
    bodyAvailable: "Disponible pour {{platforms}}.",
    windowsEdgeWarning:
      "Si Edge vous avertit que ce téléchargement est peu fréquent, faites un clic droit sur le fichier dans Téléchargements et choisissez Conserver. Ouvrez ensuite le menu à côté de Supprimer et choisissez Conserver quand même.",
    installWindows:
      "Ouvrez le fichier .exe téléchargé et suivez les instructions du programme d’installation.",
    installLinux:
      "Rendez le fichier .AppImage téléchargé exécutable avec chmod +x, puis lancez-le.",
    joined:
      "Vous êtes sur la liste d’attente. Nous vous préviendrons par e-mail dès la sortie.",
    openDesktop: "Ouvrir Agent-Native",
    downloadInstaller: "Télécharger l'installateur",
    downloadStarted: "Téléchargement démarré",
    installMac:
      "Ouvrez le fichier .dmg téléchargé, glissez Agent-Native dans Applications, puis ouvrez l’application depuis ce dossier.",
    downloadAgain: "Ça n’a pas fonctionné ? Réessayez le téléchargement",
    loadError: "Impossible de charger le dernier installateur desktop.",
    mountError:
      "La page de téléchargement de l’application de bureau n’a pas pu trouver son chemin dans l’espace de travail. Demandez à l’administrateur de vérifier la configuration du chemin de l’application.",
    checkingRelease: "Recherche de la dernière version desktop...",
    retry: "Réessayer",
    unavailable: "Installateur indisponible pour cette plateforme",
    allPlatforms: "Toutes les plateformes",
    stable: "Stable",
    nightly: "Nightly",
    runFromSource: "Créez le vôtre",
    runFromSourceBody:
      "Créez une application Agent-Native depuis la ligne de commande et lancez-la localement sur macOS, Windows ou Linux.",
    comingSoon: "Bientôt disponible",
    platforms: {
      mac: {
        primary: "Télécharger pour Apple Silicon",
        primaryIntel: "Télécharger pour Intel",
        gridPrimary: "Apple Silicon",
        gridAlternative: "Intel",
      },
      windows: {
        primary: "Télécharger pour Windows (x64)",
        primaryArm64: "Télécharger pour Windows (arm64)",
      },
      linux: {
        primary: "Télécharger pour Linux (x64)",
        primaryArm64: "Télécharger pour Linux (arm64)",
        gridPrimary: "x64",
        gridAlternative: "arm64",
      },
    },
  },
  brandPage: {
    eyebrow: "Ressources de marque",
    title: "Logos Agent-Native",
    body: "Téléchargez les logos et symboles officiels pour vos articles, présentations et projets communautaires. Les fichiers SVG restent nets à toutes les tailles et prennent en charge les fonds transparents.",
    horizontal: {
      title: "Logo horizontal",
      body: "La composition recommandée pour les en-têtes d’articles, les sites web, les présentations et les formats larges.",
    },
    symbol: {
      title: "Symbole",
      body: "Utilisez le symbole seul pour les avatars, les icônes d’application et les espaces compacts.",
    },
    lightBackground: "Pour fonds clairs",
    darkBackground: "Pour fonds sombres",
    downloadSvg: "Télécharger le SVG",
    usage: {
      title: "Utilisation de la marque",
      clear: {
        title: "Préservez sa lisibilité",
        body: "Conservez les proportions du logo et laissez suffisamment d’espace libre autour de lui.",
      },
      contrast: {
        title: "Choisissez le bon contraste",
        body: "Utilisez la version sombre sur fond clair et la version claire sur fond sombre.",
      },
      original: {
        title: "Utilisez l’original",
        body: "Ne recolorez, recadrez, pivotez, étirez ou réorganisez pas le logo ou le symbole.",
      },
    },
  },
  legal: {
    lastUpdated: "Dernière mise à jour : {{date}}",
    resources: {
      eyebrow: "Ressources juridiques",
      title: "Ressources juridiques pour Agent-Native",
      intro:
        "Politiques juridiques autonomes d’Agent-Native pour les applications et services hébergés.",
      agentNative: {
        title: "Politiques Agent-Native",
        body: "Ces pages adaptent le cadre de politiques commun au projet open source et aux exemples hébergés d’Agent-Native.",
        terms: "Conditions d’utilisation d’Agent-Native",
        privacy: "Politique de confidentialité d’Agent-Native",
      },
      builder: {
        title: "Politiques supplémentaires du service hébergé",
        body: "Ces copies locales couvrent l’utilisation acceptable, les fonctions d’IA, les règles de la plateforme, la suspension et le retrait, les droits d’auteur et les demandes des autorités. La version anglaise fait foi.",
      },
      links: {
        terms: "Accord de services SaaS",
        privacy: "Politique de confidentialité",
        acceptableUse: "Politique d’utilisation acceptable",
        aiTerms: "Conditions relatives à l’IA",
        platformRules: "Règles de la plateforme",
        takedown: "Politique de suspension, retrait et traitement des données",
        lawEnforcement: "Politique relative aux demandes des autorités",
      },
      notIncluded: {
        title: "Conditions commerciales non incluses",
        body: "Agent-Native ne propose aucun forfait payant ni contrat d’entreprise. Les documents commerciaux comme les SLA d’entreprise, les conditions d’assistance, les DPA, les avenants de sécurité, les services professionnels et les frais ne sont pas inclus.",
      },
    },
    privacy: {
      eyebrow: "Politique de confidentialité",
      title: "Agent-Native applications hébergées",
      intro:
        "Cette politique explique comment Builder.io collecte, utilise, partage et conserve les données lorsqu'il exploite des applications hébergées par Agent-Native, des modèles hébergés, des démos et des extensions de navigateur officielles.",
      scopeCards: {
        hosted: {
          title: "Applications hébergées",
          body: "Couvert lorsque Builder.io exploite le service Agent-Native ou le modèle hébergé pour vous.",
        },
        openSource: {
          title: "Source ouverte",
          body: "Non couvert pour votre utilisation du code source sous licence MIT lui-même.",
        },
        selfHosted: {
          title: "Auto-hébergé",
          body: "Non couvert pour les forks, les personnalisations ou les déploiements opérés par quelqu'un d'autre.",
        },
      },
      sections: {
        scope: "Portée",
        information: "Informations que nous collectons",
        cookies: "Cookies et analytique",
        clipsExtension: "Extension Chrome Agent-Native Clips",
        use: "Comment nous utilisons les informations",
        sharing: "Partage et tiers",
        chromeLimitedUse: "Chrome Web Store utilisation limitée",
        retention: "Conservation et suppression",
        security: "Sécurité",
        changes: "Modifications et contact",
      },
      paragraphs: {
        scope1:
          "Agent-Native est open source et le code source est disponible sous la licence MIT. Cette politique s'applique uniquement aux applications et services hébergés exploités par Builder.io pour les utilisateurs Agent-Native. Cela ne s'applique pas à l'utilisation du code par quelqu'un d'autre, y compris les forks, les modèles personnalisés, les déploiements privés ou les versions auto-hébergées. Si vous exploitez votre propre déploiement, vous êtes responsable de vos propres pratiques en matière de données et de votre politique de confidentialité.",
        scope2Prefix:
          "Cette politique est destinée à compléter la politique plus large de Builder.io",
        scope2Suffix:
          "pour le comportement de l’application hébergée Agent-Native.",
        cookies:
          "Le site de documentation et les applications hébergées Agent-Native peuvent utiliser des cookies nécessaires à l’authentification et à la sécurité, au stockage de préférences comme la langue ou le thème, ainsi que des technologies analytiques configurées. Le site de documentation peut charger Google Analytics ou Google Tag Manager lorsque le déploiement les configure, et le service hébergé peut utiliser des analyses propriétaires pour mesurer la fiabilité et l’utilisation des fonctionnalités. Nous n’utilisons pas le contenu des applications hébergées pour la publicité de tiers. Vous pouvez contrôler les cookies dans les paramètres du navigateur, mais la désactivation des cookies nécessaires peut empêcher la connexion ou d’autres fonctions.",
        clips1:
          "Le Agent-Native Clips Chrome extension vous aide à démarrer des enregistrements basés sur le navigateur et, lorsqu'il est activé, à joindre les diagnostics du navigateur à un clip. Il peut collecter la source de capture sélectionnée, le support de caméra et de microphone que vous choisissez d'inclure, le titre et l'URL de l'onglet actif, ainsi que l'état d'authentification nécessaire pour connecter l'extension au Clips hébergé.",
        clips2:
          "Les journaux des développeurs sont facultatifs. Lorsqu'elle est activée, l'extension peut collecter les messages de console expurgés, les exceptions JavaScript et récupérer les métadonnées/XHR telles que la méthode, l'URL, l'état, la synchronisation et les détails d'échec à partir de l'onglet sélectionné pendant qu'un enregistrement est actif. L'extension n'est pas conçue pour collecter des corps de requête, des corps de réponse, des cookies ou des en-têtes d'autorisation.",
        clipsAnchor:
          "Pour les divulgations Chrome Web Store, utilisez cette section comme point d'ancrage de la politique de confidentialité de l'extension:",
        sharing1:
          "Nous ne vendons pas les données des applications hébergées par Agent-Native et ne les utilisons pas à des fins publicitaires par des tiers. Nous partageons des données avec des fournisseurs de services qui aident à exploiter le service hébergé, tels que l'infrastructure cloud, le stockage, l'authentification, la messagerie électronique, l'observabilité, AI et les fournisseurs de transcription, lorsque ces services sont nécessaires pour la fonctionnalité que vous utilisez.",
        sharing2:
          "Lorsque vous connectez une intégration, l'application hébergée peut envoyer ou recevoir des données de ce fournisseur selon votre configuration et les propres conditions du fournisseur. Nous pouvons également divulguer des informations lorsque cela est nécessaire pour des raisons de sécurité, de prévention des abus, de conformité légale ou pour protéger les utilisateurs et le service.",
        chromeLimitedUse:
          "Pour le Agent-Native Clips Chrome extension, notre utilisation des informations reçues de Chrome extension APIs adhère à la politique de données utilisateur Chrome Web Store, y compris les exigences d'utilisation limitée. L'activité du navigateur collectée par l'extension est utilisée pour fournir le flux de travail d'enregistrement et de diagnostic destiné à l'utilisateur, et non à des fins de publicité, de revente, de solvabilité ou de profilage sans rapport.",
        retention1:
          "Nous conservons les données des applications hébergées aussi longtemps que nécessaire pour fournir le service, conserver l'historique de l'espace de travail, respecter les obligations, résoudre les litiges ou améliorer la fiabilité et la sécurité. Les utilisateurs peuvent supprimer des clips, des documents, des ressources et d'autres contenus d'applications hébergées via les contrôles d'application appropriés, le cas échéant.",
        retention2:
          "Le contenu supprimé peut rester dans les sauvegardes, les journaux ou les enregistrements d'audit pendant une période limitée avant d'être supprimé conformément aux calendriers de conservation opérationnels.",
        security:
          "Nous utilisons des mesures de protection administratives, techniques et organisationnelles raisonnables conçues pour protéger les données des applications hébergées, y compris les contrôles d'accès, le cryptage du transport, la surveillance et les pratiques de sécurité opérationnelle. Aucun service en ligne ne peut garantir une sécurité parfaite. Les utilisateurs doivent donc éviter d'inclure des secrets ou des informations sensibles dans les enregistrements ou les invites, à moins qu'ils n'aient l'intention de partager ces informations avec l'application hébergée.",
        changes1:
          "Nous pouvons mettre à jour cette politique à mesure que les applications hébergées Agent-Native changent. La date mise à jour en haut de la page indique la dernière révision de la politique.",
        changes2Prefix:
          "Pour toute demande ou question relative à la confidentialité, contactez Builder.io via les canaux d'assistance et de confidentialité répertoriés dans le",
      },
      dataCategories: {
        account: {
          title: "Informations sur le compte et l'espace de travail",
          body: "Nom, adresse e-mail, appartenance à l'organisation, identifiants d'authentification et paramètres d'application utilisés pour vous connecter et séparer les espaces de travail hébergés.",
        },
        hostedContent: {
          title: "Contenu de l'application hébergée",
          body: "Content que vous créez ou téléchargez dans des modèles Agent-Native hébergés, tels que des enregistrements, des transcriptions, des documents, des commentaires, des tâches, des invites, des réponses d'agent, des fichiers et une configuration.",
        },
        integrations: {
          title: "Données d'intégration connectées",
          body: "Données des services que vous choisissez de vous connecter, tels que le calendrier, Slack, la messagerie électronique, le stockage ou les outils de développement, limitées aux étendues et aux flux de travail affichés dans l'application hébergée.",
        },
        usage: {
          title: "Données d'utilisation et techniques",
          body: "Appareil, navigateur, adresse IP, journaux de diagnostic, utilisation des pages et des fonctionnalités, erreurs et événements de sécurité utilisés pour faire fonctionner, sécuriser et améliorer les services hébergés.",
        },
      },
      uses: {
        provide:
          "Fournissez, synchronisez et exploitez les applications Agent-Native hébergées et leurs flux de travail d'agent.",
        transform:
          "Enregistrez, transcrivez, résumez, recherchez, partagez ou transformez du contenu lorsque vous demandez à l'application hébergée de le faire.",
        auth: "Authentifiez les utilisateurs, gérez les organisations, appliquez des contrôles d'accès et prévenez les abus.",
        support:
          "Déboguer les incidents, fournir une assistance, mesurer la fiabilité et améliorer l'expérience du produit hébergé.",
        comply:
          "Respectez les obligations légales, de sécurité et de plateforme.",
      },
      links: {
        builderPrivacy: "Politique de confidentialité",
        builderPrivacyFull: "Builder.io Politique de confidentialité",
      },
    },
    about: {
      eyebrow: "À propos d’Agent-Native",
      title: "Des applications open source pour les agents et les personnes",
      intro:
        "Agent-Native est un framework open source qui permet de créer des applications où les agents IA et les interfaces partagent les mêmes actions, données et état applicatif.",
      sections: {
        project: {
          title: "Un modèle opérationnel partagé",
          body: "Agent-Native considère l’agent et l’interface comme des partenaires égaux. Une seule action peut alimenter un contrôle UI, un outil d’agent, une route HTTP, une capacité MCP ou A2A, une commande CLI et un flux auditable. L’état SQL partagé garde les vues humaine et agent alignées.",
        },
        openSource: {
          title: "Open source par défaut",
          body: "Le code source est disponible sous licence MIT dans le dépôt BuilderIO/agent-native. Les développeurs peuvent l’inspecter, l’exécuter localement, choisir leur base de données et leurs fournisseurs de modèles, puis l’adapter à leur produit. Les services hébergés sont séparés des forks et déploiements autonomes.",
        },
        hosted: {
          title: "Hébergé ou auto-hébergé",
          body: "Builder.io exploite les applications hébergées et la documentation Agent-Native sur agent-native.com. Le framework est aussi conçu pour les équipes qui souhaitent déployer et maintenir leurs propres applications. Les contrats d’actions, limites d’accès, instructions d’agent et protocoles publics sont vérifiables dans le code et la documentation.",
        },
        community: {
          title: "Développé au grand jour",
          body: "Le projet avance publiquement grâce aux issues GitHub, pull requests, à la documentation et à la communauté Agent-Native. Consultez la documentation pour comprendre l’architecture, le code pour vérifier une implémentation, ou la communauté pour discuter d’un cas d’usage et contribuer.",
        },
      },
    },
    contact: {
      eyebrow: "Contact",
      title: "Contacter Builder.io au sujet d’Agent-Native",
      intro:
        "Utilisez les canaux de support, de code source et de communauté pour poser une question, signaler un problème, proposer une amélioration ou communiquer un sujet de sécurité.",
      emailLabel: "Écrire à support@builder.io",
      sections: {
        support: {
          title: "Support produit et service hébergé",
          body: "Pour une question sur une application hébergée, un accès de compte, un problème de documentation ou un comportement difficile à résoudre, écrivez à support@builder.io. Ajoutez l’URL publique, une description reproductible et tout identifiant de requête ou d’exécution utile. N’envoyez jamais de mot de passe, clé API, jeton ou donnée privée.",
        },
        source: {
          title: "Projet open source et communauté",
          body: "Utilisez le dépôt GitHub pour les bugs du code, propositions, pull requests et discussions d’implémentation. Discord convient aux questions qui profitent d’un échange avec d’autres développeurs. Recherchez d’abord les issues et la documentation afin de fournir le contexte nécessaire aux mainteneurs.",
        },
        security: {
          title: "Signalements de sécurité",
          body: "Ne publiez pas une vulnérabilité non corrigée dans une issue ou un chat public. Contactez Builder.io via le canal de sécurité disponible et transmettez uniquement les éléments nécessaires à la reproduction et à l’évaluation. Gardez les identifiants, données privées et contenus d’exploitation hors du support ordinaire.",
        },
        legal: {
          title: "Juridique et confidentialité",
          body: "Pour les questions de confidentialité, consultez la politique Agent-Native et les ressources juridiques Builder.io avant de contacter le support. Builder.io, Inc. est situé au 95 3rd Street, 2nd Floor, San Francisco, CA 94103, États-Unis. Les conditions du service hébergé et les responsabilités de l’auto-hébergement sont décrites dans les Conditions d’utilisation.",
        },
      },
    },
    terms: {
      eyebrow: "Conditions d'utilisation",
      title: "Agent-Native applications hébergées",
      intro:
        "Ces conditions s'appliquent lorsque Builder.io exploite pour vous des applications hébergées, des modèles hébergés, des démos et des services hébergés officiels Agent-Native.",
      scopeCards: {
        hosted: {
          title: "Applications hébergées",
          body: "Couvert lorsque vous utilisez une application ou un modèle Agent-Native exploité par Builder.io.",
        },
        openSource: {
          title: "Source ouverte",
          body: "Le code source sous licence MIT reste disponible sous sa licence open source.",
        },
        selfHosted: {
          title: "Auto-hébergé",
          body: "Les déploiements distincts opérés par vous ou quelqu'un d'autre ne sont pas des services hébergés Builder.io.",
        },
      },
      sections: {
        scope: "Portée et termes associés",
        hostedService: "Service hébergé",
        accounts: "Comptes et espaces de travail",
        content: "Votre contenu et vos autorisations",
        agents: "Agents, sorties AI et intégrations",
        acceptableUse: "Utilisation acceptable",
        openSource: "Open source et auto-hébergement",
        suspension: "Suspension et résiliation",
        disclaimers: "Avis de non-responsabilité et responsabilité",
        changes: "Modifications et contact",
      },
      paragraphs: {
        scope1:
          "Agent-Native est open source et son code source est disponible sous la licence MIT. Ces conditions s'appliquent uniquement aux applications et services hébergés exploités par Builder.io pour les utilisateurs Agent-Native. Ils ne régissent pas les forks, les modèles personnalisés, les déploiements privés ou les versions auto-hébergées exploitées en dehors de Builder.io.",
        scope2Prefix:
          "Ces termes complètent la définition plus large de Builder.io",
        scope2Middle: "et le Agent-Native",
        scope2Suffix:
          "Si vous utilisez une application Agent-Native hébergée au nom d'une entreprise ou d'une organisation, vous déclarez que vous avez le pouvoir d'accepter ces conditions pour cette organisation.",
        scope3:
          "Agent-Native ne propose ni offres payantes ni abonnements d’hébergement payants. Les conditions commerciales de Builder.io, telles que les bons de commande, les frais, l’assistance entreprise, les niveaux de service et les avenants relatifs au traitement des données, ne font pas partie de cette offre sauf accord écrit distinct.",
        hostedService:
          "Builder.io peut fournir des applications, des modèles, des démos, des espaces de travail partagés, des extensions de navigateur et des flux de travail d'agent associés Agent-Native hébergés. Le service hébergé peut être mis à jour, limité, suspendu ou interrompu à mesure que le produit évolue.",
        accounts1:
          "Vous êtes responsable de l’exactitude des informations de compte, de l’activité sous votre compte et de la sécurité des informations d’identification. Les applications Agent-Native hébergées peuvent inclure des fonctionnalités d'organisation, des invitations, des ressources partagées, des intégrations connectées et des contrôles d'accès spécifiques aux applications. Invitez uniquement les utilisateurs et connectez les services que vous êtes autorisé à utiliser.",
        accounts2:
          "Si vous pensez qu'un compte, un espace de travail, une intégration ou une ressource partagée a été compromis ou utilisé à mauvais escient, contactez rapidement l'assistance Builder.io.",
        content1:
          "Vous conservez la propriété du contenu que vous créez, téléchargez, enregistrez, importez ou vous connectez aux applications Agent-Native hébergées. Vous accordez à Builder.io l'autorisation limitée nécessaire pour héberger, traiter, transmettre, afficher, transformer, analyser et stocker ce contenu afin que l'application hébergée et ses flux de travail d'agent puissent fonctionner.",
        content2:
          "Vous êtes responsable de disposer des droits et autorisations nécessaires pour le contenu, les enregistrements, les invites, les fichiers, les informations d'identification et les données d'intégration connectées que vous fournissez au service.",
        agents1:
          "Les applications Agent-Native hébergées peuvent exécuter des agents, des outils, des automatisations et des intégrations de fournisseurs AI à votre demande. Le résultat généré par AI peut être incomplet, inexact ou inadapté à une utilisation particulière. Passez en revue les résultats, actions, exportations et messages importants avant de vous y fier.",
        agents2:
          "Lorsque vous connectez des services tiers, votre utilisation de ces services reste soumise à leurs propres conditions, limites, autorisations et pratiques de confidentialité.",
        openSource:
          "Ces conditions ne modifient pas la licence open source pour le code Agent-Native. Si vous téléchargez, forkez, modifiez ou auto-hébergez Agent-Native, la licence MIT et les conditions que vous avez définies pour votre propre déploiement régissent cette utilisation. Vous êtes responsable de la sécurité, de la confidentialité, de la conformité, des opérations et du support utilisateur pour les déploiements que vous opérez.",
        suspensionPrefix:
          "Builder.io peut suspendre ou restreindre l'accès aux services Agent-Native hébergés lorsque cela est nécessaire pour protéger les utilisateurs, se conformer à la loi, prévenir les abus, gérer les risques de sécurité ou exploiter le service. Vous pouvez cesser d'utiliser le service hébergé à tout moment. Certaines données peuvent rester dans des sauvegardes, des journaux ou des enregistrements d'audit pendant une période limitée, comme décrit dans le",
        disclaimers1:
          "Les services hébergés Agent-Native sont fournis tels quels et selon leur disponibilité, sous réserve de la loi applicable et de tout accord écrit distinct que vous avez avec Builder.io. Builder.io ne garantit pas que les applications hébergées, les intégrations, les automatisations ou les sorties AI seront ininterrompues, sans erreur ou répondront à toutes les exigences.",
        disclaimers2Prefix:
          "Dans la mesure maximale permise par la loi, la responsabilité de Builder.io pour les services hébergés Agent-Native est limitée comme décrit dans le cadre plus large de Builder.io.",
        disclaimers2Suffix:
          "ou un autre accord écrit qui s'applique à votre utilisation.",
        changes1:
          "Nous pouvons mettre à jour ces conditions à mesure que les applications hébergées Agent-Native changent. La date mise à jour en haut de la page indique la dernière révision des conditions.",
        changes2Prefix:
          "Pour toute question concernant ces conditions, contactez Builder.io via les canaux d'assistance répertoriés dans les Builder.io.",
      },
      hostedServicePoints: {
        create:
          "Créez et exploitez des espaces de travail et des applications modèles Agent-Native hébergés.",
        workflows:
          "Exécutez les workflows d'agent, les actions, les automatisations et les intégrations que vous choisissez d'utiliser.",
        store:
          "Stockez le contenu de l'application hébergée, les paramètres, les données de l'organisation et l'état du compte connecté nécessaires pour fournir le service.",
        improve:
          "Mesurez, sécurisez, déboguez et améliorez les services Agent-Native hébergés.",
      },
      acceptableUse: {
        laws: "N'utilisez pas les applications Agent-Native hébergées pour enfreindre les lois, enfreindre les droits ou nuire aux personnes ou aux systèmes.",
        bypass:
          "N'essayez pas de contourner les contrôles d'accès, les limites de débit, les limites de sécurité ou l'isolement des locataires.",
        malware:
          "Ne téléchargez pas de logiciels malveillants, de matériel de vol d'informations d'identification ou de contenu conçu pour perturber le service.",
        spam: "N'utilisez pas le service pour envoyer du spam, gratter sans autorisation ou abuser des fournisseurs connectés.",
        sensitive:
          "Ne placez pas de secrets ou de données sensibles réglementées dans des applications hébergées, sauf si vous y êtes autorisé et que l'application est appropriée à cette utilisation.",
      },
      links: {
        builderTerms: "Conditions d'utilisation",
        privacyPolicy: "Politique de confidentialité",
      },
    },
  },
  nav: {
    mods: "Mods",
    cli: "CLI",
    legacyApps: "Anciennes apps",
    headlessApps: "Applications sans interface",
    modStart: "Démarrage rapide",
    modManage: "Gérer les apps et les mods",
    modPublish: "Créer et publier un mod",
    modReference: "Référence de la CLI",
    overview: "Vue d'ensemble",
    coreArchitecture: "Architecture centrale",
    dataAuthGovernance: "Données, auth et gouvernance",
    usingYourAgent: "Utiliser votre Agent",
    agentResources: "Ressources de l'agent",
    integrations: "Intégrations",
    advancedRuntime: "Avancé : étendre le runtime",
    templatesSection: "Apps",
    gettingStarted: "Bien démarrer",
    createWithAgent: "Créer avec un agent",
    gettingStartedActions: "Add an Action",
    gettingStartedPages: "Add a Page",
    whatIsAgentNative: "Qu'est-ce qu'Agent-Native ?",
    agentSurfaces: "Surfaces Agent",
    agentNativeConfig: "Agent-Native Config",
    keyConcepts: "Concepts clés",
    agentNativeToolkit: "Toolkit",
    toolkitOverview: "Vue d’ensemble",
    toolkitFoundations: "Fondations",
    toolkitUiPrimitives: "Primitives UI",
    customDesignSystem: "Systèmes de design personnalisés",
    toolkitEditorsCanvases: "Éditeurs et canevas",
    toolkitContextKnowledge: "Contexte et connaissances",
    toolkitSharing: "Partage",
    toolkitCollaboration: "Collaboration",
    toolkitSettings: "Paramètres",
    toolkitOrgTeam: "Organisation et équipe",
    toolkitSetupConnections: "Configuration et connexions",
    toolkitCommandNavigation: "Commande et navigation",
    toolkitResources: "Ressources",
    toolkitAgentUx: "UX de l'agent",
    toolkitDashboard: "Tableau de bord",
    toolkitChatHistory: "Historique des discussions",
    toolkitAgentPage: "Page de l’agent",
    toolkitNotifications: "Notifications",
    toolkitHistory: "Historique",
    toolkitCommentsReview: "Commentaires et revue",
    toolkitObservability: "Observabilité",
    featureKits: "Kits de fonctionnalités",
    appChrome: "Cadre de l'app",
    capabilityPackages: "Packages de capacité",
    capabilityPackagesOverview: "Vue d’ensemble",
    packageLifecycle: "Cycle de vie des packages",
    versioningAndStability: "Versions et stabilité",
    templatesOverview: "Modèles",
    pureAgentApps: "Apps orientées automatisation",
    faq: "FAQ",
    server: "Serveur",
    serverOverview: "Vue d’ensemble",
    serverMiddleware: "Middleware",
    serverPlugins: "Plugins",
    serverRoutes: "Routes",
    client: "Client",
    clientOverview: "Vue d’ensemble",
    clientDataSync: "Données et synchronisation",
    clientAgentChat: "Chat de l’Agent",
    clientAdvanced: "Avancé",
    clientSyncInternals: "Synchronisation interne",
    clientEntryPoints: "Points d'entrée",
    routing: "Routage",
    actions: "Opérations",
    actionsPackageSection: "Paquet Actions",
    actionsPackageOverview: "Vue d’ensemble",
    actionsPackageQuickstart: "Démarrage rapide",
    actionsPackageWhy: "Pourquoi Actions ?",
    actionsPackageIntegrations: "Intégrations",
    actionsPackageNext: "Next.js",
    actionsPackageVite: "Vite",
    actionsPackageSolid: "SolidJS",
    actionsPackageVue: "Vue et Nuxt",
    actionsPackageSvelte: "Svelte et SvelteKit",
    actionsPackageServers: "Autres frameworks et serveurs",
    actionsPackageSurfaces: "CLI, MCP et SDK d’IA",
    actionsPackageAuthMigration: "Auth et migration",
    actionsPackageBeyond: "Au-delà des Actions",
    actionsOverview: "Vue d’ensemble",
    actionsDefining: "Définir des actions",
    actionsAccessControl: "Accès et autorisation",
    actionsRunContext: "Contexte d’exécution",
    actionsOtherSurfaces: "Autres surfaces",
    actionsAdvanced: "Avancé et hérité",
    actionsAgentTools: "Accès de l'Agent en Production",
    publicAgentWeb: "Agent Web public",
    database: "Base de données",
    databaseProviders: "Fournisseurs de bases de données",
    databaseNeon: "Neon Postgres",
    databaseSupabase: "Supabase Postgres",
    databasePrismaPostgres: "Prisma Postgres",
    databaseAwsRds: "Amazon RDS for PostgreSQL",
    databaseCloudSql: "Cloud SQL for PostgreSQL",
    databaseAzurePostgres: "Azure Database for PostgreSQL",
    databasePostgres: "Plain Postgres",
    internationalization: "Internationalisation",
    localFileMode: "Mode fichiers locaux",
    fileUploads: "Téléversements",
    stagedUploads: "Téléversements par étapes",
    deployment: "Déploiement",
    deploymentOverview: "Vue d’ensemble",
    deploymentProviders: "Fournisseurs d’hébergement",
    deploymentProduction: "Production et avancé",
    deployAnApp: "Déployer une application",
    workspaceDeployment: "Déploiement du Workspace",
    deploymentNodeDocker: "Node.js",
    deploymentDocker: "Docker",
    deploymentVercel: "Vercel",
    deploymentNetlify: "Netlify",
    deploymentCloudflare: "Cloudflare",
    deploymentRender: "Render",
    deploymentKoyeb: "Koyeb",
    deploymentDenoDeploy: "Deno Deploy",
    deploymentAzureStaticWebApps: "Azure Static Web Apps",
    deploymentAwsLambda: "AWS Lambda",
    deploymentAwsAmplify: "AWS Amplify",
    deploymentOtherPlatforms: "Autres Plateformes",
    ssrCaching: "Mise en Cache SSR",
    deploymentEnvironmentVariables: "Déploiement : Variables d'Environnement",
    updatingUiInProduction: "Mettre à Jour l'UI en Production",
    environmentVariables: "Variables d'environnement",
    telemetry: "Télémétrie",
    progress: "Progression",
    authentication: "Authentification",
    multiTenancy: "Multilocation",
    organizationsTeamsPermissions: "Organisations, équipes et autorisations",
    administeredDeployments: "Déploiements administrés",
    securityDataScoping: "Sécurité et portée des données",
    sharingPrivacy: "Partage et confidentialité",
    trackingAnalytics: "Suivi et analytics",
    auditLog: "Journal d'audit",
    doctorCodeChecks: "Doctor (vérifications du code)",
    observability: "Observabilité",
    recorder: "Enregistreur",
    observationalMemory: "Mémoire observationnelle",
    ciEvalGate: "Gate d'évals CI",
    usingYourAgentOverview: "Vue d'ensemble",
    contextAwareness: "Contexte écran",
    agentMentions: "Mentions d'Agent",
    voiceInput: "Entrée vocale",
    dropInAgent: "Agent intégrable",
    componentApi: "API de composants",
    nativeChatUi: "UI de chat native",
    agentkit: "AgentKit",
    generativeUi: "Interface générative",
    realTimeCollaboration: "Collaboration temps réel",
    agentResourcesOverview: "Vue d'ensemble des ressources de l'agent",
    skills: "Compétences",
    customAgentsTeams: "Agents et équipes personnalisés",
    workspaceGovernance: "Gouvernance du workspace",
    recurringJobs: "Tâches récurrentes",
    automations: "Automatisations",
    compareFrameworks: "Comparer les frameworks",
    dataPrograms: "Programmes de données",
    multiAppWorkspaces: "Workspaces multi-apps",
    onboardingApiKeys: "Onboarding et clés API",
    messaging: "Messagerie (Slack, Email...)",
    messagingRecipes: "Recettes de messagerie",
    messagingInternals: "Détails internes",
    dispatch: "Dispatch",
    portal: "Portail",
    a2aProtocol: "Protocole A2A",
    mcpClients: "Clients MCP (ajouter des outils)",
    httpApi: "API HTTP (appeler des opérations)",
    mcpServer: "Serveur MCP (exposer votre app)",
    externalAgents: "Agents externes (connecter un hôte)",
    externalAgentsCatalog: "Catalogue d'agents externes",
    mcpApps: "MCP Apps (UI intégrées)",
    webMcp: "WebMCP (outils du navigateur)",
    crossAppSso: "SSO entre apps",
    notifications: "Alertes",
    automationConnectors: "Connecteurs de workflow",
    workspaceConnections: "Connexions du workspace",
    creatingTemplates: "Créer des modèles",
    syncingTemplateChanges: "Synchroniser les modifications des modèles",
    writingAgentInstructions: "Écrire des instructions d'Agent",
    embeddingSdk: "SDK d'intégration",
    agentNativeCodeUi: "UI de code Agent-Native",
    harnessAgents: "Agents avec harness",
    adapters: "Adaptateurs",
    cliAdapters: "Adaptateurs CLI",
    processors: "Processeurs in-loop",
    durableResume: "Reprise durable",
    durableBackgroundRuns: "Exécutions en arrière-plan durables",
    blueprintInstaller: "Installateur Blueprint",
    chat: "Chat",
    chatOverview: "Vue d'ensemble",
    chatFeatures: "Fonctionnalités",
    chatAgent: "Parler à l'agent",
    chatIntegrations: "Utilisation multi-apps",
    chatDevelopers: "Guide développeur",
    calendar: "Calendrier",
    calendarOverview: "Vue d'ensemble",
    calendarAgent: "Parler à l'agent",
    calendarFeatures: "Fonctionnalités",
    calendarIntegrations: "Utilisation multi-apps",
    calendarDevelopers: "Guide développeur",
    content: "Contenu",
    contentOverview: "Vue d'ensemble",
    contentEditing: "Rédaction et organisation",
    contentDatabases: "Collections et formulaires",
    contentSync: "Fichiers locaux et synchro",
    contentDevelopers: "Guide développeur",
    plans: "Plans",
    visualPlans: "Plans visuels",
    planReviewWorkflow: "Revue et commentaires",
    planAutomations: "Événements et automatisations",
    planLocalAndDesktop: "Fichiers locaux et bureau",
    planDevelopers: "Guide développeur",
    appSkills: "Skills de l’app",
    turnIntoApp: "Transformer en app",
    prVisualRecap: "Récapitulatif visuel de PR",
    planPluginMarketplace: "Plugin Plan et marketplace",
    slides: "Diapositives",
    slidesOverview: "Vue d'ensemble",
    slidesFeatures: "Fonctionnalités",
    slidesAgent: "Parler à l'agent",
    slidesIntegrations: "Utilisation multi-apps",
    slidesDevelopers: "Guide développeur",
    analytics: "Analyses",
    analyticsOverview: "Vue d'ensemble",
    analyticsDashboards: "Tableaux de bord et analyses",
    analyticsConnectors: "Connexion aux sources de données",
    analyticsMonitoringAndSessions: "Suivi et relecture des sessions",
    analyticsDevelopers: "Guide développeur",
    mail: "Mail",
    mailOverview: "Vue d'ensemble",
    mailAgent: "Parler à l'agent",
    mailInbox: "Boîte de réception et automatisations",
    mailDraftsAndQueue: "Brouillons et planification",
    mailDevelopers: "Guide développeur",
    clips: "Clips",
    clipsOverview: "Vue d'ensemble",
    clipsFeatures: "Fonctionnalités",
    clipsAgent: "Parler à l'agent",
    clipsIntegrations: "Utilisation multi-apps",
    clipsDevelopers: "Guide développeur",
    clipsEmbed: "Intégrer Clips",
    assets: "Ressources",
    assetsOverview: "Vue d'ensemble",
    assetsGeneration: "Génération et raffinement",
    assetsPresets: "Préréglages",
    assetsIntegrations: "Utilisation multi-apps",
    assetsDevelopers: "Guide développeur",
    design: "Design",
    designOverview: "Vue d'ensemble",
    designFeatures: "Fonctionnalités",
    designAgent: "Parler à l'agent",
    designIntegrations: "Utilisation multi-apps",
    designDevelopers: "Guide développeur",
    dispatchOverview: "Vue d'ensemble",
    dispatchFeatures: "Fonctionnalités",
    dispatchAgent: "Parler à l'agent",
    dispatchIntegrations: "Utilisation multi-apps",
    dispatchDevelopers: "Guide développeur",
    dispatchReference: "Référence des actions et données",
    forms: "Formulaires",
    formsOverview: "Vue d'ensemble",
    formsFeatures: "Fonctionnalités",
    formsAgent: "Parler à l'agent",
    formsIntegrations: "Utilisation multi-apps",
    docsComponents: "Docs Components",
    formsDevelopers: "Guide développeur",
    onThisPage: "Sur cette page",
    apps: "Applications",
    sections: "Sections",
    sourcesAndGrading: "Sources et notation",
    license: "Licence",
    credits: "Crédits",
    relatedGuides: "Guides associés",
    appReview: "Test de {{app}}",
    relatedLinks: "Liens connexes",
  },
  desktopHome: {
    title: "Des applis qui s’{{word}} à chacun.",
    word: "adaptent",
    intro:
      "Installez des applis gratuites et open source, puis modifiez-les avec votre propre agent IA ou avec des mods de la communauté.",
    explore: "Explorer les applis",
    heroVideo:
      "Agent-Native Desktop avec Apps et mods ouvert à côté d’un chat avec l’agent",
    frictionTitle: "Personnalisez votre appli. Gardez-la à jour.",
    frictionBody:
      "Les agents IA savent modifier le code, mais l’installation, les builds et les mises à jour restent à votre charge.",
    onYourOwn: "Seul",
    withAgentNative: "Avec Agent-Native",
    routeStart: "Appli open source",
    routeEnd: "Votre appli sur mesure",
    clone: "Cloner",
    setUp: "Configurer",
    edit: "Modifier",
    build: "Compiler",
    debug: "Déboguer",
    rebuild: "Recompiler",
    update: "Mettre à jour",
    pick: "Choisir",
    prompt: "Demander",
    use: "Utiliser",
    appsTitle: "Installez des apps gratuites et personnalisables à l’infini.",
    appsBody:
      "Esquissez une maquette, retouchez des photos, codez ou naviguez sur le Web.",
    benchmarksBody:
      "Vous hésitez ? Évaluez et comparez ici les applis open source.",
    benchmarksLink: "Voir les benchmarks",
    subscriptionTitle: "Utilisez votre abonnement actuel",
    subscriptionBody:
      "Utilisez votre abonnement ChatGPT avec Codex ou Claude avec Claude Code. Agent-Native fonctionne aussi avec Antigravity, Muse Code, Grok Build, OpenCode et bien d’autres.",
    changeTitle: "Demandez une modification à votre agent",
    changeBody:
      "Décrivez ce que vous voulez avec vos mots. Votre agent effectue la modification directement dans l’appli.",
    changeVideo: "Un agent modifie {{app}} à partir d’une demande dans le chat",
    modsTitle: "Installez des mods de la communauté",
    modsBody:
      "Un mod est une modification créée et partagée par quelqu’un. Installez-en un en un clic, ou partagez le vôtre.",
    browseMods: "Voir tous les mods",
    modVideo: "Un mod de la communauté s’installe dans {{app}}",
    agentTitle: "Un seul agent pour toutes vos applis",
    agentBody:
      "Votre agent lit dans une appli et agit dans une autre. Sans copier-coller.",
    agentVideo: "Un agent lit dans une appli et agit dans une autre",
    pauseFilm: "Mettre l'animation en pause",
    playFilm: "Lire l'animation",
    endTitle: "Faites de chaque appli la vôtre",
    endBody:
      "Parce que personne n’utilise une appli exactement de la même façon.",
    source: "Agent-Native Desktop est {{link}}.",
    sourceLink: "gratuit et open source",
  },
  speed: {
    timedApart:
      "{{app}} et {{original}} ont été chronométrés dans des tests distincts : leurs notes de vitesse ne sont donc pas directement comparables.",
    stepsOnly:
      "Ces temps ne couvrent que les étapes indiquées. De petits écarts peuvent venir de l’activité en arrière-plan.",
    linkedTests:
      "{{shared}} a participé à deux tests et nous l’avons utilisé pour placer {{extra}} sur la même échelle que le test avec {{other}}. Cela suppose que l’écart entre {{extra}} et {{shared}} serait le même sur ces tâches.",
    separateTests:
      "{{shared}} figure dans deux comparaisons. Sa note vient du test avec {{other}}. La note pour {{extra}} vient d'un test distinct contre {{shared}}.",
    timedVersion:
      "Les temps de {{app}} concernent {{timed}}. Nous n’avons pas chronométré {{checked}}, la version couverte par la majeure partie de cette page.",
    timedMacDocs:
      "Nous avons chronométré {{app}} {{timed}} sur Mac. La plupart des autres vérifications de cette page proviennent de sa documentation pour la version {{checked}}.",
    lightroomClassicTimed:
      "Nous avons chronométré Lightroom Classic, l’application de bureau comprise dans le même abonnement Adobe. Nous n’avons pas chronométré la nouvelle application Lightroom, car elle ouvre la bibliothèque du compte connecté. La note de vitesse de Lightroom Classic compte dans le score global de Lightroom.",
    lightroomClassicGrade:
      "darktable a obtenu un C, Lightroom Classic, RawTherapee et LightCraft un D. darktable a été le plus rapide pour éclaircir les photos, et Lightroom Classic pour les exporter. Lightroom Classic a été le plus long à afficher un nouveau dossier, RawTherapee le plus long à éclaircir les photos, et LightCraft de loin le plus long à les exporter.",
    designAppsTimed:
      "Nous avons chronométré FigCraft, OpenPencil et notre Agent-Native Design avec des dessins simples que nous avons créés. Les résultats peuvent différer avec vos fichiers. FigCraft et Design étaient servis par le Mac de test, leurs temps n’incluent donc pas le chargement de l’application.",
    taskAppsTimed:
      "Nous avons chronométré Super Productivity et Vikunja dans Chrome sur le même Mac avec 3 000 tâches. Todoist limite chaque projet à 300 tâches ouvertes.",
    whiteboardAppsTimed:
      "Nous avons testé uniquement tldraw et Excalidraw dans nos propres pages de test locales, avec 3 240 places par plan de salle. AFFiNE ne faisait pas partie du test.",
    drawioTimed:
      "draw.io a obtenu un B, tout près d’un A. Il a marqué 89,9 points et le A commence à 90. En écartant un tour à la fois, nous avons obtenu des scores de 89,79 à 90,15. Il est donc juste à la limite entre B et A. Nous avons évalué draw.io face à Excalidraw sur huit plans de salle de 3 240 places chacun. Les deux éditeurs fonctionnaient en local, hors ligne. Lucidchart ne faisait pas partie du test. La note A d’Excalidraw vient d’un autre test avec tldraw.",
    noteAudioCheck:
      "Le A d’Audacity est incertain. Ces notes viennent de Mac distincts du même modèle. Une vérification des trois applications sur un seul Mac, le 31 décembre, a donné un B à Audacity (89,0 contre 92,8 ici). Pendant ses cinq tours, une reconnaissance de texte sans rapport tournait en occupant en moyenne environ un cœur de processeur, avec un effet inconnu. Les notes publiées ne changent pas.",
    noteHalfSizeRecordings:
      "Pour Final Cut Pro, Kdenlive, FilmCraft et Shotcut, les enregistrements en demi-taille ont pu manquer de petits changements à la fin de l’ouverture et des sauts ; leurs notes de vitesse peuvent donc changer.",
    mailAppsTimed:
      "Nos notes de vitesse pour MailCraft et Thunderbird ne comparent que ces deux applications, sur Linux, avec 100 000 messages fictifs. Nous avons chronométré l'application de bureau de MailCraft sur Linux. Outlook ne faisait pas partie de ce test.",
  },
  grades: {
    noScores: "Ces applications n’ont pas de score dans ce comparatif.",
    seeResults: "Voir les résultats d’édition",
    notGradedWeighted:
      "Non noté : {{columns}}. Ce score est une moyenne pondérée des autres notes.",
    app: "Application",
    tableLabel: "Notes pour chaque application",
    about: "À propos de ces notes",
    notGraded: "Non noté",
    howWeGrade: "Comment nous notons",
    price: "Prix",
    customization: "Personnalisation",
    levelFullSource: "Code source complet",
    levelExtensions: "Extensions",
    levelSettings: "Paramètres",
    oneNoteImportUnavailable:
      "Dans Agent-Native, NoteCraft n’a pas pu importer de fichiers OneNote.",
    noImport: "Ouverture seule · sans importation",
    overallBreakdown: "Comment est calculée la note globale de {{app}}",
    scoreBreakdown: "Comment est calculé pour l’instant le score de {{app}}",
    gradeWeight: "{{n}} % de la note",
    scoreWeight: "{{n}} % du score",
    importChecks: "{{passed}} contrôles sur {{total}} à l’importation",
    amplitudeImport:
      "PostHog a importé les 10 événements et les 5 utilisateurs et réussi 248 contrôles de propriétés, mais les 10 événements indiquaient la version du système d’exploitation de l’importateur au lieu de celle du visiteur.",
    openingCount: "{{passed}} fichiers sur {{total}} · Ouverture uniquement",
    otherFilesCount:
      "{{passed}} fichiers différents sur {{total}} · Ouverture uniquement",
    fileCount: "{{passed}} fichiers sur {{total}}",
    dueDateCount:
      "{{passed}} tâches sur {{total}} ont gardé la bonne date d’échéance",
    folderCopyCount:
      "{{passed}} copies de dossiers sur {{total}} étaient identiques à celles du Finder",
    folderZipCount:
      "{{passed}} copies de dossiers et opérations ZIP sur {{total}} identiques au Finder",
    saveProjectCount:
      "{{passed}} projets sur {{total}}, fidélité d’enregistrement uniquement",
    openFormatCount:
      "{{passed}} sur {{total}} · ouverture de fichiers {{format}} uniquement",
    otherFormatCount:
      "{{passed}} autres fichiers {{format}} sur {{total}}, ouverture uniquement",
    themeColorCount:
      "{{passed}} thèmes sur {{total}}, couleurs enregistrées uniquement",
    chatJsonCount:
      "{{passed}} discussions sur {{total}}, import JSON uniquement",
    blankLineCount:
      "{{passed}} projets sur {{total}}, enregistrement exact des lignes vides uniquement",
    skillFileCount:
      "{{passed}} fichiers de compétences sur {{total}}, ouverture uniquement",
    markdownTextCount:
      "{{passed}} fichiers Markdown sur {{total}}, texte uniquement",
    markdownIndexCount:
      "{{passed}} fichiers Markdown sur {{total}}, indexation uniquement",
    separateFileTest:
      "Ce test séparé ne compte pas dans la note globale ni dans les classements.",
    quickTake: "En bref",
    bookmarkCount: "{{passed}} favoris sur {{total}}",
    importAfterEffectsHyperFrames:
      "HyperFrames ne peut pas ouvrir les projets After Effects (.aep).",
    importPremiereProFilmCraft:
      "L’édition web de FilmCraft ne prend pas en charge les projets Premiere Pro (.prproj).",
    importPremiereProKdenlive:
      "Sur Mac, Kdenlive ne prend pas en charge l’ouverture directe des fichiers de projet Premiere Pro (.prproj).",
    importPremiereProShotcut:
      "Cette application ne peut pas ouvrir les projets Premiere Pro.",
    importCapcutFilmCraft:
      "L’édition web de FilmCraft ne peut pas ouvrir les projets CapCut.",
    importCapcutKdenlive:
      "Kdenlive ne peut pas ouvrir les projets CapCut sous forme de pistes de montage modifiables.",
    importCapcutShotcut:
      "Cette application ne peut pas ouvrir les projets CapCut.",
    importFinalCutProKdenlive:
      "Cette application ne peut pas ouvrir les projets Final Cut Pro.",
    importTldrawExcalidraw:
      "Cette application ne peut pas ouvrir les fichiers tldraw.",
    importPowerpointOpenSlide:
      "Cette application ne peut pas ouvrir les fichiers PowerPoint.",
    importOmnigraffleExcalidraw:
      "Cette application ne peut pas ouvrir les fichiers OmniGraffle.",
    importOmnigraffleGraphvizOnline:
      "Cette application ne peut pas ouvrir les fichiers OmniGraffle car l’éditeur attend du texte DOT. Les deux fichiers .graffle que nous avons essayés ont renvoyé une erreur de syntaxe.",
    importAbletonLiveopenDAW:
      "Cette application ne peut pas ouvrir les Sets Ableton Live.",
    importSubstance3dDesignerMaterialMaker:
      "Cette application ne peut pas ouvrir les projets Substance 3D Designer.",
    importAppleNotesMemos:
      "Memos ne peut pas importer les fichiers Markdown d’Apple Notes.",
    importGmailAgentNativeMail:
      "Agent-Native Mail ne propose aucun moyen d’ouvrir des fichiers de messagerie (.eml ou .mbox).",
    importTodoistSuperProductivity:
      "Dans Agent-Native, Super Productivity ne peut pas importer les fichiers CSV Todoist ni ouvrir l’outil d’importation Todoist. L’application Mac de l’éditeur a importé nos tâches et conservé leurs dates.",
    importAmplitudeUmami:
      "Umami ne propose aucun moyen d’importer les événements Amplitude.",
    notYetGraded: "Pas encore noté",
    noLongerAvailable: "Plus disponible",
    doesNotApply: "Sans objet",
    native: "Format natif",
    nativeNote:
      "C’est le format propre à {{app}} : il n’y a donc rien à noter.",
    weightedOther:
      "{{app}} : la note globale est une moyenne pondérée des autres notes.",
    borderline: "limite",
    borderlineNote:
      "{{column}} ({{app}}): Cette note est limite. Le score va de {{low}} à {{high}} avec une série exclue.",
    roundOmitted: "avec une série exclue",
    rangeTo: "à",
  },
  reviewMods: {
    further: "Personnaliser davantage {{name}}",
    across: "Personnaliser ces applications",
    agent:
      "Avec Agent-Native, vous pouvez personnaliser {{name}} en demandant des modifications à votre agent ou en installant des mods de la communauté.",
    prompt:
      "Dans Mods, choisissez **Make a mod** et indiquez à votre agent ce que vous souhaitez modifier et à quel endroit.",
    more: "Autres mods",
    filter: "Filtrer les mods par application",
    modsTitle: "Mods",
    seeAllMods: "Voir tous les mods",
    whatAreMods: "Que sont les mods ?",
    modIntroTarget:
      "Décrivez ce que vous voulez **ajouter ou modifier** dans {{name}} et Agent-Native créera un mod pour vous. Vous pouvez aussi **installer un mod de la communauté** ci-dessous.",
    modIntroExisting:
      "**Ajoutez des fonctionnalités** grâce aux mods de la communauté dans Agent-Native.",
    modIntroPaused: "Les mods fonctionnent dans Agent-Native.",
    modIntroUnavailable:
      "Décrivez dans Agent-Native la fonctionnalité à **ajouter à {{name}}**. Les mods ci-dessous ne sont pas encore disponibles à l’installation.",
  },
  guideSections: {
    switchHeading: "Que puis-je emporter de {{from}} vers {{apps}} ?",
    chartScale:
      "Chaque graphique a sa propre échelle : comparez les chiffres, pas la hauteur des barres. « En général » désigne la valeur médiane des semaines ou des mois où il y en a eu.",
    downloadMeasurements: "Télécharger les {{count}} mesures (CSV)",
    publisherImage: "Image fournie par l’éditeur",
    appWithMod: "{{app}} avec le mod {{mod}}",
    moreHighlightsOne: "{{count}} autre point marquant des avis utilisateurs",
    moreHighlightsOther:
      "{{count}} autres points marquants des avis utilisateurs",
    whatPeopleLike: "Ce que les utilisateurs apprécient",
    whatPeopleDislike: "Ce que les utilisateurs apprécient moins",
    faqs: "FAQ",
    sourcePrefix: "Source : ",
    sourcesPrefix: "Sources : ",
    sourceLink: "source",
    performanceTitle: "Performances",
    shorterBarsFaster: "Plus la barre est courte, plus c’est rapide",
    medianShorterBarsFaster:
      "Temps médian · Plus la barre est courte, plus c’est rapide",
    howWeTimed: "Comment nous avons chronométré",
    showAllTimings: "Afficher tous les temps",
    hideTimings: "Masquer les temps",
    speedByTask: "Vitesse par tâche",
    roundOne: "{{count}} tour",
    roundOther: "{{count}} tours",
    activeDevelopment: "Développement actif",
    howWeGradeDevelopment: "Comment nous évaluons le développement",
    dataAndMethod: "Données et méthodologie",
    moreTasks: "Autres tâches",
    performanceComparison: "Comparaison des performances",
    methodology: "Méthodologie",
    testSetup: "Configuration du test, code et résultats",
    testDetails: "Détails du test",
    updatedMonth: "Dernière mise à jour : {{month}}",
    excelSample:
      "Noté sur 20 classeurs publiés par d’autres personnes. Deux des 20 sont des fichiers d’exemple qu’une bibliothèque logicielle conserve pour ses propres tests.",
    univerExcel:
      "L’édition gratuite ne peut pas ouvrir ni enregistrer de fichiers Excel. Son éditeur vend cette fonction dans la version payante, et nous n’avons trouvé aucun moyen de le faire dans les menus de l’application.",
    univerSheets:
      "L’édition gratuite ne peut pas ouvrir ni enregistrer de fichiers Excel, y compris ceux que vous téléchargez depuis Google Sheets. Son éditeur vend cette fonction dans la version payante, et nous n’avons trouvé aucun moyen de le faire dans les menus de l’application.",
    sheetsSample:
      "La note porte sur l’ouverture de classeurs Excel avec le bon contenu. Elle ne couvre pas les graphiques, les images, les couleurs ni l’enregistrement des modifications dans Google Sheets.",
    developmentRule:
      "Applications open source : nous regardons le code fusionné au cours des 26 dernières semaines, ou depuis le lancement si l’application est plus récente. 60 % de la note reflètent la quantité de vrai travail intégré : pull requests fusionnées et changements directs, chacun compté une fois. 40 % reflètent le nombre de semaines qui en ont eu. Les bots, les fichiers générés, les traductions et les retouches minimes ne comptent pas. Applications propriétaires : nous comptons les vraies améliorations annoncées par l’éditeur de décembre 2025 à novembre 2026. 60 % de la note reflètent leur nombre, avec le maximum à partir de 12. 40 % reflètent le nombre de mois qui en ont eu au moins une, avec le maximum à partir de six. Un mois avec seulement des corrections documentées compte pour moitié.",
    developmentLimits:
      "Pour les applications open source, un changement de 100 lignes de code ou plus compte pour un, et de 10 à 99 lignes pour un demi. Une semaine compte au maximum pour 20. Pour les applications propriétaires, une seule mise à jour annuelle sans rien d’autre ne peut pas dépasser C. Une application arrêtée ou qui n’a rien publié reçoit F. Une application dont le décompte n’est pas terminé garde sa note précédente.",
  },
  gradePreview: {
    takeaway: {
      weekAll: "Le code change chaque semaine.",
      weekNew: "Le code a changé chaque semaine depuis ses débuts.",
      weekAlmost: "Le code change presque chaque semaine.",
      weekMost: "Le code change la plupart des semaines.",
      weekHalf: "Le code change environ une semaine sur deux.",
      weekRare: "Le code ne change que de temps en temps.",
      weekFew:
        "Le code n’a changé que pendant {{busy}} semaines sur {{total}}.",
      weekNone: "Aucun changement compté pendant ces {{total}} semaines.",
      monthAll:
        "Des améliorations sont arrivées chaque mois, en général environ {{usual}} par mois.",
      monthAllLeast:
        "Des améliorations sont arrivées chaque mois, en général {{usual}} ou plus par mois.",
      monthEvery: "Des améliorations sont arrivées chaque mois.",
      monthSome:
        "Des améliorations sont arrivées pendant {{busy}} mois sur {{total}}, en général environ {{usual}} à chaque fois.",
      monthSomeLeast:
        "Des améliorations sont arrivées pendant au moins {{busy}} mois sur {{total}}, en général {{usual}} ou plus à chaque fois.",
      monthFew:
        "Des améliorations sont arrivées pendant seulement {{busy}} mois sur {{total}}.",
      monthLeast:
        "Des améliorations sont arrivées pendant au moins {{busy}} mois sur {{total}}.",
      monthGaps:
        "Nous avons trouvé {{found}} améliorations pendant {{busy}} mois sur {{total}}. Nous n’avons pas pu consulter {{unread}} mois, il y a donc peut-être d’autres améliorations.",
      monthFixes: "Seuls des correctifs sont sortis, sans améliorations.",
      monthNone:
        "Aucune amélioration n’a été annoncée pendant ces {{total}} mois.",
      monthUnread:
        "Nous n’avons trouvé aucune amélioration dans les mois que nous avons pu consulter.",
    },
    week: "Changements comptés par semaine",
    month: "Améliorations annoncées par mois",
    weekScale: "Barre la plus haute : {{count}} par semaine",
    monthScale: "Barre la plus haute : {{count}} par mois",
    changes: "Changements comptés",
    improvements: "Améliorations",
    notRead: "Nous n’avons pas pu consulter ce mois",
    notReadKey: "Mois que nous n’avons pas pu consulter",
    unread: "{{date}} : nous n’avons pas pu consulter ce mois",
    activity: {
      fromChangeLog:
        "draw.io publie chaque version en un seul changement de code : nous comptons donc les améliorations de son journal des modifications.",
      shipsVsCode:
        "Cette application distribue l’éditeur open source VS Code de Microsoft : nous comptons donc le travail fait sur celui-ci.",
      fromNotes:
        "ONLYOFFICE publie son code par lots : nous comptons donc les améliorations de ses notes de version.",
      pullRequests:
        "Pull requests fusionnées pendant les mêmes semaines : {{merged}}. Ouvertes : {{opened}}.",
      newApp:
        "Cette application a moins de 26 semaines : nous comptons chaque semaine complète depuis son lancement.",
      fixMonths: "Mois avec des corrections seulement : {{months}}.",
      open: "Changements comptés : {{changes}}. Semaines avec au moins un : {{busy}} sur {{weeks}}.",
      closed:
        "Améliorations annoncées de décembre 2025 à novembre 2026 : {{count}}. Mois avec au moins une : {{months}}.",
      closedAtLeast:
        "Améliorations annoncées de décembre 2025 à novembre 2026 : au moins {{count}}. Mois avec au moins une : au moins {{months}}.",
      fixOnly:
        "Seuls des correctifs sont sortis de décembre 2025 à novembre 2026.",
      ended: "Elle a fermé le {{date}}.",
      nothing: "Rien n’est sorti de décembre 2025 à novembre 2026.",
      kept: "Nous n’avons pas fini de compter son travail récent, elle garde donc sa note précédente.",
      uncounted:
        "Nous n’avons pas encore compté le travail récent sur {{app}}.",
    },
    weekOf: "Semaine du {{date}}. Changements comptés : {{count}}",
    inMonth: "{{date}}. Améliorations : {{count}}",
    similarScores:
      "Des nombres très différents peuvent donner des scores proches. Au-delà d’une certaine quantité, d’autres changements ou améliorations n’ajoutent rien, et la régularité du travail compte aussi.",
    weeklyChanges: "Changements comptés par semaine, du {{from}} au {{to}}.",
    can: "Ce que {{app}} sait faire",
    half: "Une prise en charge partielle ou un mod compte pour moitié.",
    share:
      "Une note exige 3 témoignages directs. En dessous de 10, l’échantillon est petit. Les avis mitigés comptent pour moitié.",
    noFeatures:
      "Nous n’avons vérifié qu’un nombre insuffisant de fonctionnalités de {{app}} pour les noter.",
    noFiles: "{{app}} n’a pas de note pour les fichiers.",
    untested:
      "Nous comparons les autres à {{app}}. Nous n’avons pas testé les copies qu’il enregistre, il n’a donc pas de note propre.",
    tested: "Nous l’avons testé avec des fichiers {{format}}.",
    noTimes: "{{app}} n’a pas de note de vitesse.",
    separateTimes: "La note de vitesse de {{app}} provient d’un test distinct.",
    separateWith:
      "{{app}} a été chronométrée lors d’un test distinct avec {{others}}.",
    times: "Durée de chaque tâche",
    faster: "Plus c’est bas, plus c’est rapide.",
    fewReports: "Une note exige 3 témoignages.",
    reports: "Ce que l’on dit de {{app}}",
    gone: "{{app}} n’est plus disponible, il n’a donc pas de score global.",
    goFeatures: "Voir le tableau des fonctionnalités",
    goCompatibility: "Voir les tests de fichiers",
    goPerformance: "Voir les tests de vitesse",
    goDevelopment: "Voir l’activité de développement",
    goFeedback: "Voir les avis des utilisateurs",
    fileTestPhotoshop:
      "{{passed}} modèles publiés sur {{total}} s’affichaient correctement dans l’application, puis à nouveau dans Photoshop après l’enregistrement.",
    fileTestVsCode:
      "{{passed}} extensions recherchées sur {{total}} étaient disponibles.",
    importChecksSentence:
      "{{passed}} vérifications d’importation réussies sur {{total}}.",
    openingOnlySentence:
      "{{passed}} fichiers ouverts sur {{total}}, ouverture seule.",
    fileSampleNote:
      "Une note exige 10 fichiers avec des résultats nets. Les petits échantillons sont moins fiables.",
    reportPositive: "positif",
    reportMixed: "mitigé",
    reportNegative: "négatif",
    feedbackShare: "{{total}} témoignages ({{pct}} % positifs)",
    feedbackOneReport: "1 témoignage",
    feedbackNoReports: "Aucun témoignage public pour le moment",
    borderlineRange:
      "Cette note est limite. Le score va de {{low}} à {{high}} en excluant un cycle.",
    partlyTested: "{{done}} % testés.",
    theGood: "Les points forts",
    theBad: "Les points faibles",
  },
  col: {
    overall: "Global",
    features: "Fonctionnalités",
    compatibility: "Compatibilité",
    performance: "Performance",
    userFeedback: "Avis des utilisateurs",
    development: "Développement",
    rawSupport: "Prise en charge RAW",
  },
  status: {
    notTested: "Non testé",
    notGraded: "Non noté",
    notCompared: "Non comparé",
    cantTestYet: "Test impossible pour l’instant",
    tooFewReports: "Trop peu d’avis",
    notEnoughReviews: "Pas encore assez d’avis",
    new: "Nouveau",
    noDatedReleases: "Aucune version datée",
    couldntCheck: "Vérification impossible",
    doesNotApply: "Sans objet",
    noLongerAvailable: "Plus disponible",
  },
  section: {
    interface: "Les applications",
    matrix: "Fonctionnalités",
    fileCompatibility: "Compatibilité",
    performance: "Performance",
    workflows: "Qu’en est-il à l’usage ?",
    prices: "Prix",
    reports: "Avis des utilisateurs",
    development: "Développement",
    customization: "Personnalisation",
    editorMods: "Mods",
    mods: "Mods",
    recommendation: "Faut-il changer d’outil ?",
    questions: "FAQ",
    scoring: "Comment nous notons",
  },
  prices: {
    heading: "Combien ça coûte ?",
    free: "Gratuit",
    freeTier: "Offre gratuite",
    freeNonCommercial: "Gratuit pour un usage non commercial",
    freeAppHosted: "App gratuite, 10 Go hébergés gratuitement",
    freeAppAi: "Appli gratuite, IA parfois payante",
    freeServerExtra: "Logiciel gratuit, serveur en supplément",
    includedWithMac: "Inclus avec le Mac",
    unavailable: "Indisponible",
    perMonth: "{{price}} par mois",
    perYear: "{{price}} par an",
    once: "{{price}} une seule fois",
  },
  features: {
    gradedCount:
      "La note porte sur {{core}} fonctions principales. Les {{extra}} autres sont présentées à titre indicatif.",
    showAllFeatures: "Afficher les {{count}} fonctionnalités",
    showAllTasks: "Afficher les {{count}} tâches",
    heading: "Comparatif des fonctionnalités",
    feature: "Fonctionnalité",
    supported: "Pris en charge",
    partial: "Partiel",
    unavailable: "Indisponible",
    unverified: "Non vérifié",
    withMod: "Avec un mod",
    showSummary: "Afficher le résumé",
    seeFullReport: "Voir toutes les fonctionnalités",
    permalink: "Lien vers cette fonctionnalité",
    scroll:
      "Faites défiler le tableau horizontalement pour voir toutes les applications.",
    method: "Comment nous vérifions la prise en charge des fonctionnalités",
    diagramTests: "Résultats de la bibliothèque de diagrammes",
    handsOn: "Essai pratique",
    source: "Source",
    mod: "Mod",
    additionalHeading: "Fonctionnalités supplémentaires",
    showFirstFeatures: "Afficher les {{limit}} premières fonctionnalités",
    showFirstTasks: "Afficher les {{limit}} premières tâches",
  },
  psdFidelity: {
    seeAll: "Voir tout : {{summary}}",
    resultFiles: "{{count}} fichiers et résultats",
    viewSourceFile: "Voir le fichier source",
    sample: "Choisir un fichier exemple",
    psdHeading: "Compatibilité PSD",
    exampleScope:
      "Comparez la couleur des nuages de poussière dans cet exemple distinct, une photo avec calques de la nébuleuse Oméga.",
    omegaName: "Nébuleuse Oméga",
    omegaSourceLabel: "Télécharger le projet Hubble",
    omegaResultText:
      "Masquer le réglage sur l’exposition rouge a fait passer les nuages de poussière chauds au bleu dans les deux éditeurs.",
    omegaOriginal: "Original",
    omegaPhotoCraftMac: "PhotoCraft pour Mac",
    templateMethod:
      "Les modèles sont des fichiers Photoshop gratuits provenant de deux sites de design. Les applications étaient l’édition web de PhotoCraft 0.24.6 et Compositor 1.9.5. Nous avons comparé l’apparence de chaque modèle dans l’application et dans Photoshop. Nous avons ensuite fait une retouche dans l’application, enregistré un PSD et comparé le résultat dans Photoshop avec la même retouche faite directement dedans. Un script a vérifié que chaque retouche était bien présente. Deux évaluateurs IA ont comparé les images sans savoir quelle application les avait générées. En cas de désaccord, un troisième a tranché. Nous avions prévu 20 modèles, mais seuls 19 ont passé nos vérifications. Un téléchargement dépassait notre limite habituelle de 100 Mo. Après le retrait d’autres modèles, nous avons relevé la limite à 250 Mo pour l’inclure. Principaux problèmes dans les modèles ayant échoué dans PhotoCraft : texture, brillance ou ombrage manquant ou plus plat à l’ouverture du fichier (3). Dans les trois cas, la copie enregistrée avait le bon rendu dans Photoshop. Principaux problèmes dans les modèles ayant échoué dans Compositor : texture, lumière ou ombrage manquant ou plus plat (7) et couleurs nettement différentes (2).",
    gradeLabel:
      "PhotoCraft a réussi 17 des 22 fichiers éligibles à la comparaison. Compositor en a réussi neuf. Cinq de ces neuf fichiers sont revenus moins modifiables : un réglage de couleur a été supprimé, ou des objets dynamiques, des formes ou des calques de remplissage ont été convertis en simples pixels. Ces {{total}} petits fichiers exemples ne comptent pas pour la note.",
    soloGrade:
      "Ces {{total}} petits fichiers d’exemple ne comptent pas dans la note. Les modifications de teinte et de saturation peuvent toujours sembler différentes dans Photoshop.",
    soloHandoff:
      "Les 26 fichiers PSD de PhotoCraft se sont tous rouverts dans Photoshop avec leurs calques. La seule modification était un calque vide, donc ces résultats ne couvrent pas les modifications de masques, de texte ou de filtres.",
    handoff: "Comparaison des deux applications Mac",
    existing:
      "Les 26 fichiers enregistrés dans PhotoCraft se sont tous rouverts dans Photoshop. La seule modification était un calque vide. Les motifs et les réglages Teinte/Saturation pouvaient tout de même décaler les couleurs.",
    breakdown: "Différences de couleur sur {{total}} fichiers PSD",
    uncounted:
      "Ces résultats ne couvrent pas les images 32 bits ni les plans de travail.",
    identical: "Identique",
    accepted: "Petites différences",
    outside: "Différences plus marquées",
    psdGrade: "PhotoCraft · Différence max",
    compositorPsdGrade: "Compositor · Différence max",
    pass: "Réussi",
    fail: "Échec",
    unscored: "Non comparé",
    rejected: "Rejeté",
    exact: "Exact",
    sizeDiffers: "Taille différente",
    bitDepth: "{{depth}} bits",
    gradeMethod: "Comment nous avons vérifié ces fichiers",
    compareCode: "Code de comparaison de pixels",
    comparison:
      "Un PSD peut sembler correct tout en étant plus difficile à modifier. Pour réussir, l’image devait s’afficher correctement dans les deux éditeurs et conserver un calque ajouté à son retour dans Photoshop.",
    compositor:
      "Compositor n’a pas pu ouvrir les trois fichiers 32 bits. Il a affiché un avertissement pour la plupart des modifications, a ignoré les calques Luminosité/Contraste, Exposition, Négatif et Seuil, et n’a montré aucun effet visible pour les Courbes.",
    posterScope:
      "Dans des exemples distincts, Compositor 2.1.1 a modifié les couleurs de la nébuleuse et rogné le nom de la ville, tandis que la version 1.9.5 a converti un titre d’affiche en pixels à l’export. Nous avons utilisé l’application Mac de PhotoCraft pour les comparaisons de nom de ville, de masque, de détourage et de pinceau.",
    sampleScope:
      "Chacun des 26 fichiers exemples open source isole une seule fonctionnalité, donc ces résultats n’indiquent pas comment les gros projets s’ouvrent. Notre seule modification dans PhotoCraft 0.24.6 ou Compositor 2.1.1 pour Mac a été un calque vide, nous n’avons donc pas testé les modifications de masques, de texte ou de filtres.",
    exclusions:
      "Trois fichiers 32 bits nécessitaient une comparaison de couleurs différente, et un plan de travail s’est exporté à des dimensions différentes. Nous avons exclu ces quatre fichiers.",
    photoshopMisses:
      "Lors du test initial de PhotoCraft, environ un pixel sur dix dépassait la limite sur les motifs et Teinte/Saturation. Les trois autres écarts concernaient les masques, l’écrêtage et les modes de fusion. Lorsque nous avons retesté le fichier Teinte/Saturation dans Agent-Native Desktop 0.2.2541, la part de pixels s’écartant de plus de huit niveaux par rapport à l’image enregistrée par Photoshop est passée de 10,25 % à 2,33 %. Les couleurs à gauche différaient encore.",
    omegaResult:
      "Avec le réglage d’exposition rouge masqué, les exports de la nébuleuse Oméga depuis Photoshop et PhotoCraft sur Mac différaient d’au plus six niveaux par canal de couleur.",
    thresholdKey:
      "Le chiffre sous Réussi ou Échec indique la plus grande différence de couleur, soit dans l’application, soit de retour dans Photoshop après enregistrement. Ces échantillons sont distincts des visuels ci-dessus.",
    psdMethod:
      "Nous avons comparé les valeurs rouge, vert et bleu de chaque pixel sur une échelle de 0 à 255. Les pourcentages ci-dessous indiquent quelle part de l’export de PhotoCraft différait de plus de huit niveaux sur au moins un canal.",
    compositorCopies:
      "Compositor 2.1.1 a ouvert 23 de ces mêmes 26 fichiers, en ignorant les calques Luminosité/Contraste, Exposition, Négatif et Seuil et sans effet visible pour les Courbes. Nous n’avons pas enregistré les copies qui s’affichaient déjà mal.",
    psdFile: "PSD source",
    threshold: "PhotoCraft · Zone hors tolérance",
    whatWeChecked: "Ce que nous avons vérifié",
    switchHeading: "Que puis-je importer de Photoshop vers {{apps}} ?",
    switchOr: "{{a}} ou {{b}}",
    switchBring: "Ce que vous importez",
    switchLead:
      "**Vérifiez d’abord les ombres, la texture et la brillance.** Ni PhotoCraft ni Compositor ne reproduit tous les effets de Photoshop.",
    switchRowTemplates: "Modèles Photoshop",
    switchLookedRight: "{{passed}} sur {{total}} s’affichaient correctement",
    switchRowLayer: "Déplacer ou masquer un calque dedans",
    switchKeptEditable: "Conservé, toujours modifiable",
    switchKeptLessEditable: "Conservé, mais moins modifiable",
    switchRow32Bit: "PSD 32 bits",
    switchOpenedSmall: "A ouvert notre petit fichier de test",
    switchDidntOpen: "Ne s’est pas ouvert",
    switchNoteWebSamples:
      "**La plupart des couleurs correspondent ou s’en approchent.** Quelques-uns de nos petits fichiers d’exemple semblaient nettement différents, alors vérifiez toute couleur que vous ne pouvez pas vous permettre de rater. ",
    switchNoteResultsLink: "Résultats",
    switchNoteBackInPs:
      "**Un fichier peut sembler différent dans PhotoCraft et pourtant s’afficher correctement de retour dans Photoshop.** Vérifiez vos propres retouches là-bas avant de renvoyer un fichier. ",
    switchNoteBackInPsLink: "Fichiers de retour dans Photoshop",
    photoshopVerdict:
      "**Choisissez PhotoCraft pour retrouver des calques et des raccourcis familiers.** Vous pouvez renvoyer un PSD avec calques pour révision, mais vérifiez-le d’abord dans Photoshop.\n\nChoisissez Compositor pour des retouches rapides sur Mac si vous préférez un espace de travail plus simple et livrez généralement une image finale. Optez pour GIMP pour les filtres et les scripts.\n\nGardez Photoshop lorsqu’un client a besoin que chaque élément d’un PSD reste modifiable ou que votre équipe dépend de modules externes, d’actions ou de maquettes réutilisables avec objets dynamiques.",
    furtherReading: "Pour aller plus loin",
    viewSources: "Afficher les sources",
    hideSources: "Masquer les sources",
    voiceLabel: "Une maquette de carte de visite dans les deux éditeurs",
    voiceBody:
      "Dans le test de Polygonus, Photoshop CC 2015 pouvait toujours modifier le texte et les objets dynamiques après l’enregistrement du fichier par PhotoCraft. Modifier le texte dans PhotoCraft 0.23.1 réinitialisait toutefois sa mise en forme.",
    source0: "Tests de compatibilité PSD de PhotoCraft",
    source1: "Limites de modules externes et de formats de PhotoCraft",
    source2: "Test de réouverture dans Photoshop avec PhotoCraft 0.15.1",
    source3: "Guide Adobe sur les objets dynamiques",
    source4: "Traitement par lots dans Photoshop",
    source5: "Formules et tarifs Adobe",
  },
} satisfies PluralLocaleMessages;

export default frFR;
