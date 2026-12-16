/**
 * i18n-raw-literal-disable-file: this module is a locale data catalog, not a
 * UI surface. Its strings are already per-locale translations consumed through
 * `composeEmojiName`/`searchComposeEmojiInLocale`, so the raw visible-literal
 * scan (which expects UI copy to call `t(...)`) does not apply.
 *
 * Localized names and search terms for the composer emoji picker.
 *
 * en-US falls back to the canonical English catalog in `emoji-catalog.ts`;
 * this overlay carries the other configured locales so the picker's
 * accessible names and search vocabulary are translated. Labels and tags
 * for all locales except ar-SA are generated from the open emojibase
 * dataset (MIT), whose annotations are the Unicode CLDR annotations;
 * ar-SA is authored in this repo because emojibase ships no Arabic set.
 * Do not hand-edit generated rows without regenerating.
 */

export interface LocalizedComposeEmoji {
  /** Human-readable name, used as the accessible name of each option. */
  name: string;
  /** Extra search words, space separated. */
  keywords: string;
}

export const COMPOSE_EMOJI_LOCALES: Readonly<
  Record<string, Readonly<Record<string, LocalizedComposeEmoji>>>
> = {
  "ar-SA": {
    smile: { name: "وجه مبتسم بعيون مبتسمة", keywords: "سعيد فرح بسمة" },
    smiley: { name: "وجه مبتسم بعيون كبيرة", keywords: "سعيد فرح" },
    grin: { name: "وجه مشرق", keywords: "سعيد أسنان" },
    laughing: { name: "وجه يضحك", keywords: "ضحك مرح" },
    joy: { name: "وجه بدموع فرح", keywords: "ضحك بكاء" },
    wink: { name: "وجه يغمز", keywords: "مزاح غمزة" },
    blush: { name: "وجه خجول مبتسم", keywords: "سعيد خجل" },
    "heart-eyes": { name: "وجه مبتسم بعيون قلب", keywords: "حب إعجاب" },
    thinking: { name: "وجه يفكر", keywords: "تفكير تأمل" },
    neutral: { name: "وجه محايد", keywords: "عادي لا مبالاة" },
    frown: { name: "وجه عابس قليلا", keywords: "حزين" },
    cry: { name: "وجه يبكي", keywords: "حزن دموع" },
    sob: { name: "وجه يبكي بصوت عال", keywords: "حزن دموع" },
    angry: { name: "وجه غاضب", keywords: "غضب" },
    party: { name: "وجه محتفل", keywords: "احتفال عيد ميلاد" },
    cool: { name: "وجه مبتسم بنظارات شمسية", keywords: "رائع مشمس" },
    wave: { name: "يد تلوح", keywords: "مرحبا وداعا" },
    thumbsup: { name: "إبهام لأعلى", keywords: "نعم موافق" },
    thumbsdown: { name: "إبهام لأسفل", keywords: "لا رفض" },
    clap: { name: "يدان تصفقان", keywords: "تصفيق" },
    pray: { name: "يدان مطويتان", keywords: "رجاء شكرا" },
    muscle: { name: "عضلة", keywords: "قوة" },
    "point-right": { name: "يد تشير إلى اليمين", keywords: "سهم انظر" },
    "raised-hand": { name: "يد مرفوعة", keywords: "توقف كف" },
    eyes: { name: "عيون", keywords: "نظر مشاهدة" },
    shrug: { name: "شخص يهز كتفيه", keywords: "لا أعرف" },
    heart: { name: "قلب أحمر", keywords: "حب" },
    "yellow-heart": { name: "قلب أصفر", keywords: "حب صديق" },
    fire: { name: "نار", keywords: "حار مشتعل" },
    star: { name: "نجمة", keywords: "مفضلة" },
    sparkles: { name: "بريق", keywords: "جديد سحر" },
    check: { name: "علامة صح", keywords: "تم نعم" },
    cross: { name: "علامة خطأ", keywords: "لا خطأ" },
    warning: { name: "تحذير", keywords: "تنبيه حذر" },
    question: { name: "علامة استفهام", keywords: "مساعدة سؤال" },
    exclamation: { name: "علامة تعجب", keywords: "مهم" },
    rocket: { name: "صاروخ", keywords: "إطلاق فضاء سريع" },
    tada: { name: "بالون احتفال", keywords: "تهنئة احتفال" },
    trophy: { name: "كأس", keywords: "فوز جائزة" },
    soccer: { name: "كرة قدم", keywords: "رياضة" },
    guitar: { name: "جيتار", keywords: "موسيقى" },
    art: { name: "لوحة فنان", keywords: "رسم تصميم" },
    clapper: { name: "كلاكيت", keywords: "فيلم سينما" },
    gift: { name: "هدية مغلفة", keywords: "هدية عيد ميلاد" },
    bulb: { name: "مصباح فكرة", keywords: "فكرة" },
    link: { name: "رابط", keywords: "سلسلة عنوان" },
    calendar: { name: "تقويم", keywords: "تاريخ موعد" },
    mail: { name: "مغلف", keywords: "بريد رسالة" },
    paperclip: { name: "مشبك ورق", keywords: "مرفق" },
    pencil: { name: "قلم رصاص", keywords: "تحرير كتابة" },
    memo: { name: "مذكرة", keywords: "ملاحظة كتابة" },
    phone: { name: "سماعة هاتف", keywords: "اتصال" },
    laptop: { name: "حاسوب محمول", keywords: "عمل كمبيوتر" },
    coffee: { name: "مشروب ساخن", keywords: "قهوة شاي" },
    beer: { name: "كؤوس جعة", keywords: "نخب شراب" },
    pizza: { name: "بيتزا", keywords: "طعام" },
    cake: { name: "كعكة", keywords: "حلوى عيد ميلاد" },
    apple: { name: "تفاحة حمراء", keywords: "فاكهة" },
    sun: { name: "شمس", keywords: "مشمس طقس" },
    moon: { name: "هلال", keywords: "ليل" },
    cloud: { name: "سحابة", keywords: "طقس" },
    rainbow: { name: "قوس قزح", keywords: "طقس" },
    cat: { name: "وجه قط", keywords: "حيوان أليف" },
    dog: { name: "وجه كلب", keywords: "حيوان أليف" },
    panda: { name: "باندا", keywords: "حيوان" },
    bug: { name: "حشرة", keywords: "خلل" },
    tree: { name: "شجرة", keywords: "نبات طبيعة" },
    flower: { name: "زهرة كرز", keywords: "نبات ربيع" },
  },
  "de-DE": {
    smile: {
      name: "grinsendes Gesicht mit lachenden Augen",
      keywords:
        "augen fröhlich geschlossen gesicht glücklich grinsen lachen lol lustig lächeln mund offen smiley witzig",
    },
    smiley: {
      name: "grinsendes Gesicht mit großen Augen",
      keywords:
        "augen fröhlich gesicht glücklich grinsen große lachen lol lustig lächeln mund offen smiley",
    },
    grin: {
      name: "strahlendes Gesicht mit lachenden Augen",
      keywords:
        "augen fröhlich gesicht grinsen happy lachen lustig lächeln smiley strahlen zähne",
    },
    laughing: {
      name: "Grinsegesicht mit zugekniffenen Augen",
      keywords:
        "augen geschlossen gesicht grinsegesicht grinsen haha hehe hihi lachen lol lustig mund offen smiley witzig zugekniffen zusammengekniffen",
    },
    joy: {
      name: "Gesicht mit Freudentränen",
      keywords:
        "freude freudentränen fröhlich gesicht haha happy hehe hihi lachen lol lustig muahaha rofl smiley tränen witzig",
    },
    wink: {
      name: "zwinkerndes Gesicht",
      keywords:
        "auge flirten gesicht sexy smiley zudrücken zugedrückt zukneifen zuzwinkern zwinkern",
    },
    blush: {
      name: "lächelndes Gesicht mit lachenden Augen",
      keywords:
        "augen erröten freude freundlich gesicht glücklich lachen lächeln rot wangen",
    },
    "heart-eyes": {
      name: "lächelndes Gesicht mit herzförmigen Augen",
      keywords:
        "augen gesicht glücklich herzen herzförmig liebe lächeln smiley verliebt",
    },
    thinking: {
      name: "nachdenkendes Gesicht",
      keywords:
        "fragen gesicht grübeln hm komisch nachdenken nachdenklich smiley wundern",
    },
    neutral: {
      name: "neutrales Gesicht",
      keywords:
        "ausdruckslos gesicht kommentarlos neutral smiley todernst unbeeindruckt",
    },
    frown: {
      name: "betrübtes Gesicht",
      keywords: "betrübt gesicht schade smiley traurig",
    },
    cry: {
      name: "weinendes Gesicht",
      keywords: "gesicht smiley traurig träne weinen",
    },
    sob: {
      name: "heulendes Gesicht",
      keywords:
        "flennen gesicht heulen schluchzen smiley traurig tränen tränenfluss weinen",
    },
    angry: {
      name: "verärgertes Gesicht",
      keywords: "böse gesicht smiley verärgert wut wütend zornig ärgern",
    },
    party: {
      name: "Partygesicht",
      keywords:
        "aufgeregt feier fest fröhlich geburtstag gesicht glückwunsch hurra hut party smiley überraschung",
    },
    cool: {
      name: "lächelndes Gesicht mit Sonnenbrille",
      keywords: "cool gesicht lächeln smiley sonnenbrille",
    },
    wave: {
      name: "winkende Hand",
      keywords:
        "auf wiedersehen bis später ciao guten tag hallo hand hey hi tschüs tschüss winken",
    },
    thumbsup: {
      name: "Daumen hoch",
      keywords:
        "daumen daumen hoch einverstanden finger gut hand in ordnung jawohl klar klasse like nach oben ok super top",
    },
    thumbsdown: {
      name: "Daumen runter",
      keywords: "daumen daumen runter hand nach unten schlecht",
    },
    clap: {
      name: "klatschende Hände",
      keywords:
        "applaudieren applaus beifall gratulation großartig gut hand hände klatschen klatschend toll",
    },
    pray: {
      name: "zusammengelegte Handflächen",
      keywords:
        "beten betend bitten danke danken gebet gefaltet grüßen handflächen zusammengelegt",
    },
    muscle: {
      name: "angespannter Bizeps",
      keywords:
        "arm bizeps bodybuilder bro fitnessstudio gewichtheben muckies muskeln stark training",
    },
    "point-right": {
      name: "nach rechts weisender Zeigefinger",
      keywords: "finger handrückseite rechts weisen zeigefinger zeigen",
    },
    "raised-hand": {
      name: "erhobene Hand",
      keywords:
        "5 erhoben halt hand handfläche high five schlag ein stopp warte",
    },
    eyes: {
      name: "Augen",
      keywords: "auge augen gesicht gucken schauen sehen",
    },
    shrug: {
      name: "schulterzuckende Person",
      keywords:
        "egal gleichgültig keine ahnung person schultern zucken schulterzuckend weiß nicht zweifel",
    },
    heart: { name: "rotes Herz", keywords: "herz rotes herz" },
    "yellow-heart": {
      name: "gelbes Herz",
      keywords: "gefühl gelb herz herzlich liebe",
    },
    fire: { name: "Feuer", keywords: "brennen feuer flamme heiß" },
    star: {
      name: "weißer mittelgroßer Stern",
      keywords:
        "astronomie gelber stern himmel stern weißer mittelgroßer stern",
    },
    sparkles: {
      name: "funkelnde Sterne",
      keywords: "* funkel funkeln funkelnde sterne sterne",
    },
    check: {
      name: "weißes Häkchen",
      keywords: "abgehakt erledigt weißes häkchen",
    },
    cross: {
      name: "Kreuzzeichen",
      keywords:
        "abbrechen durchgestrichen kreuzzeichen mal multiplikation multiplizieren rotes kreuz x",
    },
    warning: {
      name: "Warnung",
      keywords: "achtung dreieck vorsicht warnschild warnung",
    },
    question: {
      name: "rotes Fragezeichen",
      keywords:
        "frage fragezeichen rot rotes fragezeichen satzzeichen warum wieso",
    },
    exclamation: {
      name: "rotes Ausrufezeichen",
      keywords: "! ausrufezeichen rot satzzeichen",
    },
    rocket: { name: "Rakete", keywords: "all rakete weltraum" },
    tada: {
      name: "Konfettibombe",
      keywords:
        "böller feier juhu knaller konfetti konfettibombe party super yay",
    },
    trophy: {
      name: "Pokal",
      keywords: "bundesliga champion gewinnen pokal preis sieger sport trophäe",
    },
    soccer: { name: "Fußball", keywords: "ball bundesliga fußball messi" },
    guitar: {
      name: "Gitarre",
      keywords: "gitarre instrument musik musikinstrument",
    },
    art: {
      name: "Mischpalette",
      keywords: "farben kunst künstler mischpalette palette",
    },
    clapper: {
      name: "Filmklappe",
      keywords: "film filmklappe klappe unterhaltung",
    },
    gift: {
      name: "Geschenk",
      keywords:
        "feier geburtstag geschenk schachtel schleife verpackt weihnachten überraschung",
    },
    bulb: { name: "Glühbirne", keywords: "glühbirne hell idee lampe licht" },
    link: {
      name: "Linksymbol",
      keywords:
        "kettenglieder linksymbol verknüpfen verknüpfung verknüpfungssymbol zwei ringe",
    },
    calendar: { name: "Kalender", keywords: "datum kalender kalenderblatt" },
    mail: { name: "Briefumschlag", keywords: "brief briefumschlag e-mail" },
    paperclip: { name: "Büroklammer", keywords: "büroklammer" },
    pencil: { name: "Bleistift", keywords: "bleistift stift" },
    memo: {
      name: "Papier und Bleistift",
      keywords:
        "bleistift kurzmitteilung nachricht notiz papier papier und bleistift schreibblock schreiben",
    },
    phone: {
      name: "Telefonhörer",
      keywords: "anrufen hörer kommunikation telefon telefonhörer",
    },
    laptop: {
      name: "Laptop",
      keywords:
        "bildschirm computer computermonitor laptop monitor notebook pc",
    },
    coffee: {
      name: "Heißgetränk",
      keywords:
        "cafe dampfend getränk heiß heißgetränk kaffee tasse tee trinken",
    },
    beer: {
      name: "Bierkrüge",
      keywords: "anstoßen bier bierkrüge oktoberfest prosit prost weizen",
    },
    pizza: { name: "Pizza", keywords: "pizza pizzastück pizzeria" },
    cake: {
      name: "Torte",
      keywords: "kuchen kuchenstück stück torte torte tortenstück",
    },
    apple: {
      name: "roter Apfel",
      keywords: "apfel frucht obst rot roter apfel",
    },
    sun: {
      name: "Sonne",
      keywords: "sonne sonnenstrahlen sonnig strahlen wetter",
    },
    moon: { name: "Mondsichel", keywords: "mond mondsichel nacht" },
    cloud: { name: "Wolke", keywords: "wetter wolke wolkig" },
    rainbow: { name: "Regenbogen", keywords: "regenbogen wetter" },
    cat: {
      name: "Katzengesicht",
      keywords: "gesicht katze katzengesicht miau miez miezekatze tier",
    },
    dog: {
      name: "Hundegesicht",
      keywords: "gesicht hund hundegesicht tier treu wau wuff",
    },
    panda: {
      name: "Panda",
      keywords: "gesicht panda pandabär pandagesicht tier",
    },
    bug: { name: "Raupe", keywords: "gefräßig insekt raupe tier" },
    tree: {
      name: "Laubbaum",
      keywords: "baum blätter grün laub laubbaum pflanze wald",
    },
    flower: {
      name: "Kirschblüte",
      keywords: "blume blüte kirschblüte kirsche pflanze",
    },
  },
  "es-ES": {
    smile: {
      name: "cara sonriendo con ojos sonrientes",
      keywords: "abierta cara ojo sonrisa",
    },
    smiley: {
      name: "cara sonriendo con ojos grandes",
      keywords: "cara divertido risa sonriendo",
    },
    grin: {
      name: "cara radiante con ojos sonrientes",
      keywords: "cara ojo risa sonrisa",
    },
    laughing: {
      name: "cara sonriendo con los ojos cerrados",
      keywords: "abierta boca cara risa",
    },
    joy: {
      name: "cara llorando de risa",
      keywords: "cara felicidad lágrima risa",
    },
    wink: { name: "cara guiñando el ojo", keywords: "cara guiño" },
    blush: {
      name: "cara feliz con ojos sonrientes",
      keywords: "cara ojo rubor sonrisa",
    },
    "heart-eyes": {
      name: "cara sonriendo con ojos de corazón",
      keywords: "amor cara corazón sonrisa",
    },
    thinking: { name: "cara pensativa", keywords: "cara duda pensando" },
    neutral: { name: "cara neutral", keywords: "cara inexpresivo neutral" },
    frown: {
      name: "cara con el ceño ligeramente fruncido",
      keywords: "cara ceño fruncido",
    },
    cry: { name: "cara llorando", keywords: "cara llorar lágrima triste" },
    sob: {
      name: "cara llorando fuerte",
      keywords: "cara llorar lágrima triste",
    },
    angry: { name: "cara enfadada", keywords: "cara enfadado histérico" },
    party: {
      name: "cara de fiesta",
      keywords: "capirote celebración fiesta gorro matasuegras",
    },
    cool: {
      name: "cara sonriendo con gafas de sol",
      keywords: "cara gafas guay sol",
    },
    wave: { name: "mano saludando", keywords: "agitar mano saludar saludo" },
    thumbsup: {
      name: "pulgar hacia arriba",
      keywords: "arriba mano pulgar señal",
    },
    thumbsdown: {
      name: "pulgar hacia abajo",
      keywords: "abajo mano pulgar señal",
    },
    clap: {
      name: "manos aplaudiendo",
      keywords: "aplaudir manos palmas señal",
    },
    pray: {
      name: "manos en oración",
      keywords: "gracias mano oración orar por favor rezar",
    },
    muscle: {
      name: "bíceps flexionado",
      keywords: "bíceps cómic flexionado fuerte músculo",
    },
    "point-right": {
      name: "dorso de mano con índice a la derecha",
      keywords: "dedo derecha mano índice",
    },
    "raised-hand": {
      name: "mano levantada",
      keywords: "choca esos cinco levantada mano",
    },
    eyes: { name: "ojos", keywords: "cara" },
    shrug: {
      name: "persona encogida de hombros",
      keywords: "duda encogerse hombros indiferencia",
    },
    heart: { name: "corazón rojo", keywords: "corazón emoción rojo" },
    "yellow-heart": {
      name: "corazón amarillo",
      keywords: "amarillo corazón emoción",
    },
    fire: { name: "fuego", keywords: "llama" },
    star: { name: "estrella", keywords: "estelar" },
    sparkles: { name: "chispas", keywords: "* bengala estrellas" },
    check: {
      name: "botón de marca de verificación",
      keywords: "botón marca selección verificación ✓",
    },
    cross: {
      name: "marca de cruz",
      keywords: "cancelar cruz marca de tachado tachar x ×",
    },
    warning: { name: "advertencia", keywords: "cuidado señal" },
    question: {
      name: "interrogación roja",
      keywords: "? interrogación pregunta puntuación signo de interrogación",
    },
    exclamation: {
      name: "exclamación roja",
      keywords: "! exclamación puntuación signo de exclamación",
    },
    rocket: { name: "cohete", keywords: "espacio vehículo" },
    tada: { name: "cañón de confeti", keywords: "celebración confeti fiesta" },
    trophy: { name: "trofeo", keywords: "premio" },
    soccer: { name: "balón de fútbol", keywords: "balón fútbol" },
    guitar: {
      name: "guitarra",
      keywords: "instrumento instrumento musical música",
    },
    art: { name: "paleta de pintor", keywords: "arte artista paleta pintura" },
    clapper: {
      name: "claqueta",
      keywords: "cine claqueta de cine entretenimiento película",
    },
    gift: {
      name: "regalo",
      keywords: "celebración envoltorio presente regalo envuelto",
    },
    bulb: { name: "bombilla", keywords: "cómic electricidad idea luz" },
    link: { name: "eslabón", keywords: "eslabón" },
    calendar: { name: "calendario", keywords: "fecha" },
    mail: { name: "sobre", keywords: "carta correo" },
    paperclip: { name: "clip", keywords: "clip" },
    pencil: { name: "lápiz", keywords: "escolar escribir lapicero" },
    memo: { name: "cuaderno de notas", keywords: "comunicación" },
    phone: { name: "auricular de teléfono", keywords: "comunicación teléfono" },
    laptop: { name: "ordenador portátil", keywords: "ordenador pc personal" },
    coffee: { name: "bebida caliente", keywords: "bebida café caliente té" },
    beer: {
      name: "jarras de cerveza brindando",
      keywords: "bar cerveza jarra jarras restaurante",
    },
    pizza: { name: "pizza", keywords: "porción restaurante" },
    cake: {
      name: "trozo de tarta",
      keywords: "pedazo de tarta restaurante tarta",
    },
    apple: { name: "manzana roja", keywords: "fruta manzana poma roja" },
    sun: { name: "sol", keywords: "espacio rayos soleado" },
    moon: { name: "luna", keywords: "creciente espacio" },
    cloud: { name: "nube", keywords: "tiempo" },
    rainbow: { name: "arcoíris", keywords: "colores lluvia" },
    cat: { name: "cara de gato", keywords: "cara gato mascota" },
    dog: { name: "cara de perro", keywords: "cara mascota perro" },
    panda: { name: "panda", keywords: "cara oso panda" },
    bug: { name: "bicho", keywords: "gusano insecto" },
    tree: {
      name: "árbol de hoja caduca",
      keywords: "caducifolio hoja caduca árbol",
    },
    flower: { name: "flor de cerezo", keywords: "cerezo flor" },
  },
  "fr-FR": {
    smile: {
      name: "visage très souriant aux yeux rieurs",
      keywords:
        "content grand sourire heureux joyeux lol mdr rire sourire sourire mignon visage avec la bouche ouverte et les yeux souriants émoticône",
    },
    smiley: {
      name: "visage souriant avec de grands yeux",
      keywords:
        "content dents formidable grand sourire heureux sourire super visage très souriant avec la bouche ouverte émoticône",
    },
    grin: {
      name: "visage souriant aux yeux rieurs",
      keywords:
        "content dents grand sourire heureux sourire sourire de toutes ses dents super visage visage souriant avec yeux souriants yeux souriants émoticône",
    },
    laughing: {
      name: "visage souriant avec yeux plissés",
      keywords:
        "ahah bouche content lol mdr rire sourire visage visage souriant avec bouche ouverte et yeux fermés émoticône",
    },
    joy: {
      name: "visage riant aux larmes",
      keywords:
        "content heureux joie larmes lol mdr pleurer de joie pleurer de rire rire aux larmes sourire émoticône",
    },
    wink: {
      name: "visage faisant un clin d’œil",
      keywords: "blague clin d’œil flirter plaisanter sexy visage émoticône",
    },
    blush: {
      name: "visage souriant avec yeux rieurs",
      keywords:
        "content heureux rougir satisfait sourire visage visage qui rougit visage souriant avec yeux souriants yeux émoticône œil",
    },
    "heart-eyes": {
      name: "visage souriant avec yeux en forme de cœur",
      keywords:
        "amour amoureux cœur romantique sourire visage yeux émoticône œil",
    },
    thinking: {
      name: "visage en pleine réflexion",
      keywords: "hum méditer penser réflexion réfléchir visage émoticône",
    },
    neutral: {
      name: "visage neutre",
      keywords:
        "gêné neutre ni chaud ni froid pas drôle peu importe rester de marbre sans commentaires sans rire visage sans expression émoticône",
    },
    frown: {
      name: "visage légèrement mécontent",
      keywords: "mécontent triste visage émoticône",
    },
    cry: {
      name: "visage qui pleure",
      keywords: "horrible larme larmes malheureux pleurer triste émoticône",
    },
    sob: {
      name: "visage qui pleure à chaudes larmes",
      keywords:
        "larme larmes malheureux pleurer pleurs sangloter triste visage émoticône",
    },
    angry: {
      name: "visage en colère",
      keywords:
        "colère exaspéré frustré fâché mécontent rageur sourcils froncés émoticône",
    },
    party: {
      name: "visage festif",
      keywords:
        "anniversaire chapeau pointu célébration fête heureux hourra joyeux anniversaire sifflet visage de fête youpi émoticône",
    },
    cool: {
      name: "visage avec lunettes de soleil",
      keywords: "cool lunettes de soleil posé tranquille",
    },
    wave: {
      name: "signe de la main",
      keywords:
        "au revoir bonjour bye coucou hello il y a quelqu’un ? main main qui salue salut signe à bientôt à plus tard",
    },
    thumbsup: {
      name: "pouce vers le haut",
      keywords:
        "bien compris d’accord génial haut main moi aussi ok oui pouce levé super top",
    },
    thumbsdown: {
      name: "pouce vers le bas",
      keywords: "bas main mauvais non nul pouce pouce baissé",
    },
    clap: {
      name: "applaudissements",
      keywords:
        "bien joué bon travail bravo formidable félicitations geste mains mains qui applaudissent super",
    },
    pray: {
      name: "mains en prière",
      keywords:
        "demander félicitations mains mains l’une contre l’autre merci prier prière salut se taper dans la main s’il te plaît s’il vous plaît tope là",
    },
    muscle: {
      name: "biceps contracté",
      keywords:
        "bande dessinée bd biceps bodybuilding contracté corps culturisme entraînement exercice force haltérophilie muscle muscles soulever",
    },
    "point-right": {
      name: "main avec index pointant à droite",
      keywords: "doigt droite index index pointé vers la droite main",
    },
    "raised-hand": {
      name: "main levée",
      keywords: "feuille main paume de la main stop tope là",
    },
    eyes: {
      name: "yeux",
      keywords: "chercher corps coup d’œil regarder visage voir œil",
    },
    shrug: {
      name: "personne qui hausse les épaules",
      keywords:
        "aucune idée c’est comme ça doute femme qui hausse les épaules haussement d’épaules ignorance indifférence je ne sais pas personne peut-être que faire qui sait",
    },
    heart: { name: "cœur rouge", keywords: "amour cœur sentiment" },
    "yellow-heart": { name: "cœur jaune", keywords: "amour cœur sentiment" },
    fire: {
      name: "feu",
      keywords: "allumer brûler chaud flamme fournaise incendie",
    },
    star: { name: "étoile", keywords: "astronomie nuit" },
    sparkles: {
      name: "étincelles",
      keywords: "* magie nuit nuit étoilée scintiller étoile étoiles",
    },
    check: {
      name: "bouton coché",
      keywords:
        "carré coche coche blanche marque ok oui sélection terminé voilà ✓",
    },
    cross: {
      name: "croix",
      keywords: "annuler croix rouge multiplication multiplier x ×",
    },
    warning: {
      name: "symbole d’avertissement",
      keywords: "attention avertissement",
    },
    question: {
      name: "point d’interrogation rouge",
      keywords: "? interrogation point d’interrogation ponctuation question",
    },
    exclamation: {
      name: "point d’exclamation rouge",
      keywords: "! exclamation point d’exclamation ponctuation",
    },
    rocket: {
      name: "fusée",
      keywords: "décollage espace moyen de transport voyage",
    },
    tada: { name: "cotillons", keywords: "anniversaire fête super" },
    trophy: {
      name: "trophée",
      keywords: "champion championne coupe gagner prix victoire",
    },
    soccer: {
      name: "ballon de football",
      keywords: "balle ballon football sport",
    },
    guitar: {
      name: "guitare",
      keywords: "guitare électrique instrument musique",
    },
    art: {
      name: "palette de peinture",
      keywords:
        "art artiste couleurs musée de peinture peindre peintre peinture",
    },
    clapper: { name: "clap", keywords: "action film ça tourne" },
    gift: {
      name: "cadeau",
      keywords: "anniversaire cadeau emballé fête noël nœud surprise",
    },
    bulb: {
      name: "ampoule",
      keywords: "allumer bande dessinée bd dessin idée lampe lumière",
    },
    link: { name: "chaînons", keywords: "chaîne maillons mousqueton" },
    calendar: { name: "calendrier", keywords: "date" },
    mail: {
      name: "enveloppe",
      keywords: "courrier électronique e-mail lettre message",
    },
    paperclip: { name: "trombone", keywords: "fournitures" },
    pencil: { name: "crayon", keywords: "crayon à papier gomme mine" },
    memo: { name: "mémo", keywords: "bloc-notes crayon écrire" },
    phone: {
      name: "combiné téléphonique",
      keywords: "communication téléphone",
    },
    laptop: {
      name: "ordinateur portable",
      keywords: "bureau ordinateur travail",
    },
    coffee: {
      name: "boisson chaude",
      keywords: "boisson café caféine matin thé",
    },
    beer: {
      name: "chopes de bière",
      keywords: "alcool bière boisson santé tchin trinquer",
    },
    pizza: {
      name: "pizza",
      keywords: "fromage nourriture part pepperoni tranche",
    },
    cake: {
      name: "gâteau sablé",
      keywords: "dessert goûter gâteau nourriture pâtisserie sucré",
    },
    apple: { name: "pomme rouge", keywords: "fruit nourriture pomme" },
    sun: {
      name: "soleil",
      keywords: "beau temps brillant espace grand soleil météo rayons",
    },
    moon: {
      name: "croissant de lune",
      keywords: "croissant espace lune nuit ramadan",
    },
    cloud: { name: "nuage", keywords: "gris météo" },
    rainbow: {
      name: "arc-en-ciel",
      keywords:
        "bisexuelle gay pride homosexuelle lesbienne lgbtqia météo nature pluie transgenre",
    },
    cat: { name: "tête de chat", keywords: "animal chat chaton miaou minou" },
    dog: {
      name: "tête de chien",
      keywords: "animal animal domestique chien chiot visage",
    },
    panda: { name: "panda", keywords: "animal tête tête de panda visage" },
    bug: { name: "chenille", keywords: "animal insecte jardin" },
    tree: {
      name: "arbre à feuilles caduques",
      keywords: "arbre feuilles caduques feuillu forêt nature plante",
    },
    flower: {
      name: "fleur de cerisier",
      keywords: "bourgeon fleur plante printemps",
    },
  },
  "hi-IN": {
    smile: {
      name: "मुस्कुराती आँखों वाला दाँत दिखाता चेहरा",
      keywords: "आँख खुले मुंह वाली मुस्कान खुश चेहरा मुँह मुस्कान मुस्कुराहट हंसी",
    },
    smiley: {
      name: "बड़ी आँखों वाला दाँत दिखाता चेहरा",
      keywords: "खुले मुंह वाली मुस्कान खुश चेहरा मुस्काना स्माइली हंसी",
    },
    grin: {
      name: "मुस्काती आँखों के साथ खींसें निपोरना",
      keywords: "आँख खीस खुश चेहरा दांत मुस्काना मुस्कुराहट",
    },
    laughing: {
      name: "बंद आँखों वाला दाँत दिखाता चेहरा",
      keywords:
        "आँखे बंद करके हँसना खुला मुंह खुले मुंह वाली मुस्कान खुश खुशी चेहरा दाँत बंद आंखें बंद आंखों वाली मुस्कान मज़ाक लोटपोट हँसी हाहा हाहाहा हीही हेहे",
    },
    joy: {
      name: "खुशी के आँसुओं वाला चेहरा",
      keywords:
        "अजीब आँसू आंसू कितना फ़नी है खुश खुशी खुशी के आंसुओं वाला चेहरा खुशी के आंसू चेहरा मज़ा आ गया मज़ेदार मजाकिया हँसी हाहा हाहाहा हीही हेहे",
    },
    wink: { name: "आँख मारता चेहरा", keywords: "आंख मारता चेहरा आंख मारना चेहरा" },
    blush: {
      name: "मुस्काती आँखों वाला मुस्काता चेहरा",
      keywords: "मुस्काता चेहरा मुस्काता चेहरा और आंखें मुस्काती आंखें मुस्कान शर्माना",
    },
    "heart-eyes": {
      name: "दिल के आकार वाली आँखों वाला मुस्काता चेहरा",
      keywords:
        "आंखें आंखें चार होना दिल दिल और आँखें दिल वाली आँखों का मुस्काता चेहरा प्यार प्रेममय मुस्काता चेहरा",
    },
    thinking: { name: "सोचता हुआ चेहरा", keywords: "चेहरा विचारमग्न चेहरा" },
    neutral: {
      name: "भावहीन चेहरा",
      keywords: "उदासीन कोई टिप्पणी नहीं चेहरा भावहीन",
    },
    frown: { name: "कम क्रोधित चेहरा", keywords: "उदास चेहरा" },
    cry: { name: "रोता चेहरा", keywords: "आंसू उदास चेहरा दुखी रोता हुआ चेहरा रोना" },
    sob: {
      name: "ज़ोर–ज़ोर से रोता चेहरा",
      keywords: "आंसू उदास चेहरा ज़ोर–ज़ोर से रोना रोता हुआ रोना",
    },
    angry: { name: "गुस्सैल चेहरा", keywords: "गुस्सा चेहरा पागल पागलपन" },
    party: {
      name: "उत्सवी चेहरा",
      keywords:
        "उत्सव खुशखबरी खुशी चेहरा जन्मदिन जन्मदिन की बधाई जन्मदिन की शुभकामनाएँ जन्मदिन मुबारक जलसा जश्न टोपी पार्टी बर्थ डे बर्थडे सेलिब्रेट सेलिब्रेशन हुर्रे हैप्पी बर्थडे",
    },
    cool: {
      name: "धूप के चश्मे के साथ मुस्काता चेहरा",
      keywords:
        "चश्मा चश्मे के साथ मुस्काना चेहरा धूप के चश्मे वाला मुस्काता चेहरा मुस्काना शानदार",
    },
    wave: {
      name: "हाथ हिलाना",
      keywords:
        "अभी के लिए बाय अलविदा क्या आप हैं? बाद में बात करते हैं बाय बाय-बाय मैं जा रहा हूँ मैं जा रही हूँ हाथ हिलाना हैलो",
    },
    thumbsup: {
      name: "थंब्स अप",
      keywords:
        "अंगूठा अच्छा है ऊपर चिह्न ज़रूर ठीक है ठेंगा बहुत खूब बेहतरीन शानदार सही बात है सही है हाथ",
    },
    thumbsdown: {
      name: "थंब्स डाउन",
      keywords: "-१ अंगूठा चिह्न नहीं ना नापसंद नीचे हाथ",
    },
    clap: {
      name: "हाथ की ताली का चिह्न",
      keywords: "चिह्न ताली बधाई हाथ हाथ की ताली",
    },
    pray: {
      name: "अभिवादन",
      keywords: "नमस्कार नमस्ते पूजा प्रार्थना प्रार्थना करना हाथ हाथ जोड़ना हावभाव",
    },
    muscle: {
      name: "बाइसेप्स",
      keywords: "कॉमिक डोले द्विशिर बलशाली भारोत्तोलन मांसपेशी लचीला",
    },
    "point-right": {
      name: "दाईं ओर इशारा करती तर्जनी",
      keywords:
        "अंगुलि उंगली तर्जनी अंगुलि दाएँ ओर इशारा करती ऊँगली दाएं अंगुलि दाएं इशारा करती ऊंगली पीछे का हाथ हाथ",
    },
    "raised-hand": { name: "उठा हुआ हाथ", keywords: "ठहरो हाथ" },
    eyes: { name: "आँखें", keywords: "आंखें चेहरा" },
    shrug: {
      name: "कंधा उचकाता व्यक्ति",
      keywords:
        "अज्ञान उचकाना उदासीनता कंधे उचकाना पता नहीं मुझे क्या पता मुझे नहीं पता शायद संदेह हो सकता है",
    },
    heart: { name: "लाल दिल", keywords: "दिल" },
    "yellow-heart": { name: "पीला दिल", keywords: "दिल पीला भावना" },
    fire: { name: "आग", keywords: "अग्नि लपट" },
    star: { name: "मध्यम सफ़ेद तारा", keywords: "तारा" },
    sparkles: { name: "चमकदार तारे", keywords: "चमक चमचम जादू तारे" },
    check: {
      name: "सफेद चेक मार्क, सही का चिह्न",
      keywords: "चेक चेक मार्क पूरा पूर्ण बड़ा चेक मार्क सफेद चेक मार्क सही का चिह्न",
    },
    cross: { name: "क्रॉस चिह्न", keywords: "x गुणन गुणा" },
    warning: { name: "चेतावनी", keywords: "चेतावनी का चिह्न सावधान" },
    question: {
      name: "प्रश्न चिह्न",
      keywords: "? चिह्न चिह्न विचार प्रश्न लाल प्रश्न चिह्न",
    },
    exclamation: {
      name: "लाल विस्मयादिबोधक चिह्न",
      keywords: "चिह्न चिह्न विचार विराम चिह्न विस्मयादिबोधक",
    },
    rocket: { name: "रॉकेट, वाहन", keywords: "अंतरिक्ष यात्रा रॉकेट वाहन" },
    tada: { name: "पार्टी पॉपर", keywords: "उत्सव जन्मदिन पार्टी पॉपर समारोह" },
    trophy: { name: "ट्रॉफ़ी, पुरस्कार", keywords: "खेल जीत ट्रॉफ़ी पुरस्कार" },
    soccer: { name: "फ़ुटबॉल", keywords: "खेल गेंद फुटबॉल मेस्सी सॉकर सॉकर बॉल" },
    guitar: { name: "गिटार", keywords: "वाद्ययंत्र संगीत संगीत वाद्य" },
    art: {
      name: "रंग पट्टिका, कलाकार पैलेट",
      keywords: "कला कलाकार पेंट पैलेट रंग रंग पट्टिका",
    },
    clapper: { name: "क्लैपर बोर्ड", keywords: "क्लैपर क्लैपरबोर्ड फिल्म मनोरंजन मूवी" },
    gift: {
      name: "उपहार, पैक किया हुआ उपहार",
      keywords: "उपहार गिफ़्ट जन्मदिन पैक किया हुआ उपहार लपेटा हुआ समारोह",
    },
    bulb: {
      name: "लाइट बल्ब, विचार",
      keywords: "कॉमिक प्रकाश बल्ब बिजली लाइट बल्ब विचार",
    },
    link: { name: "कड़ी", keywords: "लिंक शृंखला" },
    calendar: { name: "कैलेंडर", keywords: "तारीख तारीख़ तिथि दिनांक" },
    mail: { name: "लिफ़ाफ़ा", keywords: "ईमेल मेल" },
    paperclip: { name: "पेपरक्लिप", keywords: "क्लिप" },
    pencil: { name: "पेंसिल", keywords: "पेंसिल" },
    memo: { name: "मेमो", keywords: "पेंसिल मीडिया संचार स्मृतिपत्र" },
    phone: { name: "टेलीफ़ोन रिसीवर", keywords: "टेलीफ़ोन फ़ोन फ़ोन रिसीवर संचार" },
    laptop: { name: "लैपटॉप", keywords: "कंप्यूटर निजी पर्सनल कंप्यूटर पीसी" },
    coffee: {
      name: "कॉफ़ी, भाप वाला गर्म पेय",
      keywords: "कॉफ़ी गर्म पेय भाप वाला गर्म पेय",
    },
    beer: {
      name: "बियर के दो मग",
      keywords: "दो मग बार बियर बियर के मग मग रेस्टोरेंट शराब",
    },
    pizza: { name: "पिज़्ज़ा स्लाइस", keywords: "खाना पिज़्ज़ा भूख भोजन रेस्टोरेंट स्लाइस" },
    cake: { name: "शॉर्टकेक", keywords: "केक केक स्लाइस मिठाई रेस्टोरेंट" },
    apple: {
      name: "लाल सेब, सेवफल, लाल, फल",
      keywords: "खाना फल भोजन लाल लाल सेब सेवफल",
    },
    sun: { name: "सूर्य", keywords: "किरणें मौसम" },
    moon: { name: "चापाकार चंद्र", keywords: "चाँद चांद बालचंद्र रमजान" },
    cloud: { name: "बादल", keywords: "मौसम" },
    rainbow: { name: "इंद्रधनुष", keywords: "इंद्रधनुष बारिश मौसम रेनबो" },
    cat: { name: "बिल्ली का चेहरा", keywords: "चेहरा पशु बिल्ली" },
    dog: { name: "कुत्ते का चेहरा", keywords: "कुत्ता चेहरा पशु" },
    panda: { name: "पांडा का चेहरा", keywords: "चेहरा पशु पांडा" },
    bug: { name: "इल्ली", keywords: "उद्यान कनखजूरा कीड़ा पशु" },
    tree: { name: "छायादार पेड़", keywords: "छाया जंगल पर्णपाती वृक्ष" },
    flower: { name: "चैरी ब्लॉसम", keywords: "चैरी फूल फूल देखना वसंत" },
  },
  "ja-JP": {
    smile: { name: "笑顔", keywords: "わーい スマイル ハッピー 顔" },
    smiley: {
      name: "わーい",
      keywords: "スマイル ハッピー 口を開けた笑顔 笑顔 顔",
    },
    grin: {
      name: "にやっと笑う",
      keywords: "スマイル ナイス ハッピー 笑う 笑顔 顔",
    },
    laughing: {
      name: "きゃー",
      keywords: "あはは うけるね スマイル 嬉しい 満足 笑 笑顔 顔",
    },
    joy: {
      name: "嬉し泣き",
      keywords: "あはは スマイル 大笑い 泣き笑い 涙 爆笑 笑う 笑顔 顔",
    },
    wink: { name: "ウインク", keywords: "ウィンク ウィンクする顔 顔" },
    blush: {
      name: "にこにこ",
      keywords: "スマイル 微笑み 満足 目を細める 頬を赤らめる 顔",
    },
    "heart-eyes": {
      name: "目がハートの笑顔",
      keywords: "スマイル ハート ラブ 大好き 笑顔 顔",
    },
    thinking: { name: "考える顔", keywords: "うーん 考える 考え中 顎に手 顔" },
    neutral: { name: "ポーカーフェイス", keywords: "無表情 笑えない 顔" },
    frown: { name: "少し困った顔", keywords: "しかめ面 困った 少し困った 顔" },
    cry: { name: "泣き顔", keywords: "ひどい 寂しい 悲しい 泣く 涙 顔" },
    sob: { name: "大泣き", keywords: "号泣 号泣する顔 悲しい 泣く 涙 顔" },
    angry: { name: "ぷんぷん", keywords: "不満 怒った 怒った顔 怒り 顔" },
    party: {
      name: "パーティーの顔",
      keywords:
        "おめでとう お祝い ハッピーバースデー パーティー 帽子 笑顔 笛 誕生日",
    },
    cool: {
      name: "サングラスで笑顔",
      keywords: "クール サングラス スマイル 眼鏡 笑顔 顔",
    },
    wave: {
      name: "手を振る",
      keywords: "あいさつ さようなら またね ハロー バイバイ 手",
    },
    thumbsup: {
      name: "サムズアップ",
      keywords: "ok いいね オッケー オーケー グッド 上 了解 手 親指",
    },
    thumbsdown: {
      name: "サムズダウン",
      keywords: "ng だめ ブーイング ボツ 下 手",
    },
    clap: { name: "拍手", keywords: "おめでとう パチパチ 手 手を叩く" },
    pray: {
      name: "祈り",
      keywords:
        "ありがとう お願い ごめんなさい ジェスチャー ハイタッチ 合掌 手",
    },
    muscle: { name: "力こぶ", keywords: "ボディビル ムキムキ 筋トレ 筋肉 腕" },
    "point-right": { name: "右指差し", keywords: "右 手 指 指差し" },
    "raised-hand": { name: "挙手", keywords: "5 ストップ パー 手" },
    eyes: { name: "目", keywords: "からだ 両目 動く目玉" },
    shrug: {
      name: "お手上げする人",
      keywords:
        "お手上げ さあね わかりません ジェスチャー 人 多分ね 知らない 肩をすくめる",
    },
    heart: { name: "赤いハート", keywords: "ハート 愛 赤" },
    "yellow-heart": {
      name: "黄色のハート",
      keywords: "ハート 愛 黄色 黄色いハート",
    },
    fire: { name: "火", keywords: "ファイアー ファイヤー 炎 熱い 燃える" },
    star: { name: "スター", keywords: "天文学 星" },
    sparkles: { name: "きらきら", keywords: "ぴかぴか キラキラ スター 星" },
    check: {
      name: "白抜きのチェック",
      keywords: "チェック チェックマーク 済 記号",
    },
    cross: { name: "バツ", keywords: "キャンセル ペケ 乗算 掛け算 記号" },
    warning: { name: "警告", keywords: "標識 注意" },
    question: {
      name: "赤い疑問符",
      keywords: "? はてなマーク クエスチョンマーク 疑問符 約物 記号",
    },
    exclamation: {
      name: "赤い感嘆符",
      keywords: "! びっくりマーク エクスクラメーションマーク 感嘆符 約物 記号",
    },
    rocket: { name: "ロケット", keywords: "乗り物 宇宙 宇宙旅行 発射" },
    tada: {
      name: "クラッカー",
      keywords: "お祝い パーティー パーティークラッカー 誕生日",
    },
    trophy: {
      name: "トロフィー",
      keywords: "チャンピオン 優勝 優勝カップ 表彰 賞杯",
    },
    soccer: { name: "サッカー", keywords: "サッカーボール スポーツ ボール" },
    guitar: { name: "ギター", keywords: "エレキギター 楽器 音楽" },
    art: {
      name: "絵の具パレット",
      keywords: "パレット 画家 絵 絵画 美術館 芸術",
    },
    clapper: { name: "カチンコ", keywords: "映画" },
    gift: { name: "プレゼント", keywords: "お祝い ギフト リボン 箱" },
    bulb: { name: "電球", keywords: "ひらめき ぴこーん マンガ 明かり" },
    link: { name: "リンクシンボル", keywords: "リンク 環" },
    calendar: { name: "カレンダー", keywords: "スケジュール 予定 日付" },
    mail: { name: "封筒", keywords: "eメール メール 手紙 郵便 電子メール" },
    paperclip: {
      name: "クリップ",
      keywords: "ゼムクリップ ペーパークリップ 文具 文房具 紙クリップ",
    },
    pencil: { name: "鉛筆", keywords: "文具 文房具" },
    memo: { name: "鉛筆とメモ", keywords: "メモ 文具 文房具 紙と鉛筆 鉛筆" },
    phone: { name: "受話器", keywords: "子機 電話" },
    laptop: {
      name: "ノートパソコン",
      keywords: "pc コンピューター パソコン ラップトップ",
    },
    coffee: {
      name: "温かい飲み物",
      keywords: "カフェ カフェイン コーヒー ホットドリンク 紅茶 飲み物",
    },
    beer: {
      name: "ビールで乾杯",
      keywords: "アルコール ジョッキ バー ビール 乾杯 宴会",
    },
    pizza: { name: "ピザ", keywords: "チーズ ピッツァ ペパロニ" },
    cake: {
      name: "ショートケーキ",
      keywords: "お菓子 ケーキ スイーツ デザート",
    },
    apple: { name: "赤リンゴ", keywords: "りんご アップル 果物" },
    sun: { name: "太陽", keywords: "天気 日光 晴れ" },
    moon: { name: "三日月", keywords: "宇宙 月" },
    cloud: { name: "雲", keywords: "天気 曇り" },
    rainbow: {
      name: "虹",
      keywords:
        "glbt glbtq lgbt lgbtq ゲイ トランスジェンダー バイセクシュアル レインボー レズビアン 天気",
    },
    cat: { name: "ネコの顔", keywords: "ネコ ペット 動物 子猫 猫 顔" },
    dog: { name: "イヌの顔", keywords: "イヌ ペット 動物 子犬 犬 顔" },
    panda: { name: "パンダの顔", keywords: "パンダ 動物 顔" },
    bug: { name: "毛虫", keywords: "イモムシ 芋虫 虫" },
    tree: { name: "落葉樹", keywords: "木 森" },
    flower: { name: "桜", keywords: "サクラ 植物 花 開花" },
  },
  "ko-KR": {
    smile: {
      name: "미소 짓는 눈으로 활짝 웃는 얼굴",
      keywords:
        "ㅎㅎ 눈 눈웃음 지으며 활짝 웃는 얼굴 미소 스마일 얼굴 웃음 입 입 벌리고 웃는 눈웃음 얼굴 행복 활짝 웃는",
    },
    smiley: {
      name: "눈을 크게 뜨고 웃는 얼굴",
      keywords:
        "미소 스마일 얼굴 예이 웃고 있는 입 입 벌리고 웃는 얼굴 좋아 치아 행복",
    },
    grin: {
      name: "미소 짓는 눈으로 웃는 얼굴",
      keywords:
        "나이스 눈 눈웃음 눈웃음 짓는 웃는 얼굴 미소 스마일 얼굴 치아 행복",
    },
    laughing: {
      name: "눈웃음짓는 얼굴",
      keywords:
        "ㅋㅋㅋ ㅎㅎㅎ 눈 감고 미소 눈 감고 웃는 얼굴 눈웃음 지으며 입 벌리고 웃는 얼굴 눈웃음 짓는 얼굴 만족 벌린 얼굴 웃음 입 벌리고 미소 하하하",
    },
    joy: {
      name: "기쁨의 눈물을 흘리는 얼굴",
      keywords:
        "ㅎㅎ 너무 웃겨서 눈물 너무 웃기는 눈물 스마일 얼굴 울면서 웃음 웃음 하하 행복 헤헤",
    },
    wink: { name: "윙크하는 얼굴", keywords: "놀림 섹시 얼굴 윙크 유혹" },
    blush: {
      name: "미소 짓는 눈으로 살짝 웃는 얼굴",
      keywords:
        "기쁨 눈 눈웃음 눈웃음 지으며 웃는 얼굴 만족 미소 발그레 스마일 얼굴 웃는 얼굴",
    },
    "heart-eyes": {
      name: "하트 눈 얼굴",
      keywords: "느낌 로맨틱 뽀뽀 사랑 사랑해 스마일 얼굴 하트 하트 뿅뿅 얼굴",
    },
    thinking: {
      name: "생각하는 얼굴",
      keywords: "고려해서 곰곰히 생각 중 생각에 잠긴 얼굴 얼굴 음 턱",
    },
    neutral: {
      name: "덤덤한 얼굴",
      keywords:
        "감동 없는 나쁜 무표정한 부러운 얼굴 오 웃음기없는 정색하는 얼굴 죽음 질투",
    },
    frown: {
      name: "살짝 찡그린 얼굴",
      keywords: "슬픔 얼굴 찡그린 얼굴 찡그림",
    },
    cry: {
      name: "우는 얼굴",
      keywords: "감정 그리움 끔찍한 눈물 불행 얼굴 울음",
    },
    sob: {
      name: "엉엉 우는 얼굴",
      keywords: "눈물 대성통곡 불행 슬픔 얼굴 엉엉 울음 훌쩍",
    },
    angry: {
      name: "화난 얼굴",
      keywords: "느낌 분노 불행 비난 얼굴 열받은 좌절 화 황당",
    },
    party: {
      name: "파티하는 얼굴",
      keywords: "고깔모자 나팔 모자 생일 신나는 얼굴 축하 파티",
    },
    cool: {
      name: "선글라스 낀 얼굴",
      keywords:
        "개성있는 눈부신 멋짐 미소 밝은 선글라스 선글라스 끼고 웃는 얼굴 스웩 스타일 안경류 얼굴",
    },
    wave: {
      name: "흔드는 손",
      keywords:
        "거기 있어? 나중에 봐 똑똑 바이 안녕 이따가 봐 잘가 펼친 손 헤이",
    },
    thumbsup: {
      name: "올린 엄지",
      keywords:
        "+1 굿 나이스 당근 따봉 손 엄지 엄지 척 예스 오케이 좋아 좋아요 최고",
    },
    thumbsdown: {
      name: "내린 엄지",
      keywords: "-1 싫어요 야유 엄지 좋지 않아 최악",
    },
    clap: {
      name: "손뼉",
      keywords:
        "기도한 기쁨 대단한 대단해 박수 박수 치기 박수치는 손 손 손뼉 치기 예이 잘했어 축하",
    },
    pray: {
      name: "기도",
      keywords:
        "감사 고마워 기도하는 사람 꼭 두 손 모아 기도하는 사람 빌께 손 요청 제발 축복 파이브 하이파이브 합장",
    },
    muscle: {
      name: "알통",
      keywords:
        "강함 구부린 팔 근육 몸 벤치프레스 보디빌더 야수 역도 이두박근 코믹 팔 헬스장 힘 힘이 센",
    },
    "point-right": {
      name: "오른쪽을 가리키는 손등",
      keywords:
        "검지손가락 색인 손 손가락 손가락 오른쪽으로 손가락으로 오른쪽 가리키기 손등 오른쪽 오른쪽을 가리키는 검지손가락 인덱스",
    },
    "raised-hand": {
      name: "손바닥",
      keywords: "5 다섯 보 보자기 손들어 하이파이브",
    },
    eyes: {
      name: "왕눈이 눈알",
      keywords: "구경 구글리 눈 맙소사 몸 보기 신체 얼굴 오마이갓 훔쳐봄",
    },
    shrug: {
      name: "어깨를 으쓱하는 사람",
      keywords:
        "글쎄 무관심 무슨 상관이야 무시 무식 무지 상관없어 아마도 어깨 으쓱 으쓱 잘 모르겠음",
    },
    heart: { name: "빨간색 하트", keywords: "감정 마음 사랑 하트" },
    "yellow-heart": {
      name: "노란색 하트",
      keywords: "감정 노란 하트 노란색 사랑 사랑해 심장 하트",
    },
    fire: { name: "불", keywords: "도구 뜨거운 불꽃 화끈한 화재" },
    star: { name: "별", keywords: "천문학 화이트 미디엄 별 흰색 미디엄 별" },
    sparkles: { name: "블링블링", keywords: "마술 매직 반짝거림 반짝반짝 별" },
    check: {
      name: "체크 표시 버튼",
      keywords: "완료됨 체크 체크 표시 틱 확인함",
    },
    cross: { name: "엑스 표시", keywords: "x 곱셈 곱하기 엑스 엑스표" },
    warning: { name: "주의", keywords: "경고" },
    question: {
      name: "빨간색 물음표",
      keywords: "? 문장 부호 물음 물음표 의문 질문",
    },
    exclamation: { name: "빨간색 느낌표", keywords: "느낌표 문장 부포 부호" },
    rocket: { name: "로켓", keywords: "로케트 발사 여행 우주" },
    tada: { name: "파티", keywords: "생일 신나는 우후 짠 축하" },
    trophy: { name: "트로피", keywords: "상 스포츠 승리 우승 챔스 챔피온" },
    soccer: { name: "축구공", keywords: "공 메시 사커 스포츠 축구 호날두" },
    guitar: {
      name: "기타",
      keywords: "스트라토 스트라토캐스터 악기 연주 음악 통기타",
    },
    art: {
      name: "팔레트",
      keywords:
        "그림 그림 그리기 다채로운 미술 박물관 엔터테인먼트 예술 예술가 팔레트 예술적인 화가",
    },
    clapper: { name: "슬레이트", keywords: "액션 영화 영화 촬영 클래퍼보드" },
    gift: { name: "선물", keywords: "놀람 박스 축하 크리스마스 포장" },
    bulb: { name: "전구", keywords: "기발한 생각 빛 아이디어 아하 전기" },
    link: { name: "링크", keywords: "링크 표시 이음" },
    calendar: { name: "달력", keywords: "날짜 일정 캘린더" },
    mail: { name: "봉투", keywords: "이메일 편지" },
    paperclip: { name: "클립", keywords: "종이 클립" },
    pencil: { name: "연필", keywords: "필기도구" },
    memo: { name: "메모", keywords: "노트 메모장 메모지 미디어 소통 연필" },
    phone: { name: "수화기", keywords: "인터넷 전화 전화 전화기 커뮤니케이션" },
    laptop: { name: "노트북", keywords: "pc 개인 랩탑 사무실 컴퓨터 피씨" },
    coffee: {
      name: "뜨거운 음료",
      keywords: "김 뜨거움 아침 음료 차 카페 카페인 커피",
    },
    beer: {
      name: "맥주",
      keywords: "맥주잔 바 술 원샷 음료 짠 짠 하는 맥주잔",
    },
    pizza: {
      name: "피자",
      keywords: "배고픔 식품 음식 조각 치즈 페페로니 피자 한 조각",
    },
    cake: {
      name: "조각 케익",
      keywords: "달콤 디저트 쇼트케이크 조각케이크 케이크 페스츄리",
    },
    apple: {
      name: "빨간 사과",
      keywords: "건강 과일 다이어트 빨간 사과 식품 음식",
    },
    sun: { name: "태양", keywords: "날씨 더움 맑음 해 화창한" },
    moon: { name: "초승달", keywords: "달 라마단 우주" },
    cloud: { name: "구름", keywords: "날씨 흐림" },
    rainbow: {
      name: "무지개",
      keywords:
        "게이 날씨 레인보우 레즈비언 양성애자 자연 젠더퀴어 트랜스 트랜스젠더 프라이드",
    },
    cat: {
      name: "고양이 얼굴",
      keywords: "고양이 동물 새끼 고양이 애완동물 얼굴 키티",
    },
    dog: {
      name: "강아지 얼굴",
      keywords: "강아지 개 개띠 동물 사랑스러운 애완동물",
    },
    panda: { name: "판다 얼굴", keywords: "대나무 동물 얼굴 판다 판다곰" },
    bug: { name: "송충이", keywords: "곤충 동물 벌레 정원" },
    tree: { name: "나무", keywords: "낙엽 낙엽수 숲" },
    flower: { name: "벚꽃", keywords: "꽃 꽃송이 꽃이 피는 벚꽃놀이 봄 식물" },
  },
  "pt-BR": {
    smile: {
      name: "rosto risonho com olhos sorridentes",
      keywords:
        "aberta boca engraçado feliz haha lol risada riso risonho sorridente sorriso",
    },
    smiley: {
      name: "rosto risonho com olhos bem abertos",
      keywords:
        "aberto boca feliz olhos arregalados risada risonho rosto rosto sorrindo com boca aberta sorridente sorrindo sorriso",
    },
    grin: {
      name: "rosto contente com olhos sorridentes",
      keywords:
        "feliz olho olhos sorrindo rindo rosto rosto rindo com olhos sorridentes sorridente sorrindo sorriso sorriso aberto",
    },
    laughing: {
      name: "rosto risonho com olhos semicerrados",
      keywords:
        "gargalhada gargalhando hahaha kkk olhos fechados rir rosto sorriso com olhos fechados sorriso estilo xd",
    },
    joy: {
      name: "rosto chorando de rir",
      keywords:
        "alegria chorando de rir engraçada engraçado gargalhada hahaha kkk lágrimas lágrimas de alegria rosto rosto com lágrimas de alegria",
    },
    wink: {
      name: "rosto com olho piscando",
      keywords: "flerte piscada rosto rosto piscando",
    },
    blush: {
      name: "rosto sorridente com olhos sorridentes",
      keywords:
        "alegre encabulada envergonhada feliz fofo ruborizar satisfeita sim sorriso vergonha",
    },
    "heart-eyes": {
      name: "rosto sorridente com olhos de coração",
      keywords:
        "amor apaixonado coração olhar apaixonado olhos olhos de coração paixão romance rosto",
    },
    thinking: {
      name: "rosto pensativo",
      keywords:
        "curiosa curioso dúvida hmm ideia ideias mão no queixo pensando pensativa pensativo rosto",
    },
    neutral: {
      name: "rosto neutro",
      keywords:
        "neutro putz rosto rosto sem emoção sem comentários sem emoção sem reação",
    },
    frown: {
      name: "rosto meio triste",
      keywords: "rosto triste tristeza tristinho",
    },
    cry: {
      name: "rosto chorando",
      keywords: "chorando choro lágrimas rosto triste",
    },
    sob: {
      name: "rosto chorando aos berros",
      keywords: "chorando chorando alto chorar infeliz lágrimas rosto triste",
    },
    angry: { name: "rosto zangado", keywords: "irado rosto zangado" },
    party: {
      name: "rosto festivo",
      keywords:
        "animação aniversário apito chapéu comemorar comemoração feliz aniversário festa língua de sogra parabéns rosto viva",
    },
    cool: {
      name: "rosto sorridente com óculos escuros",
      keywords:
        "muito sol na boa rosto sol sorrindo sorrindo de óculos escuros sorriso de óculos to legal óculos escuros",
    },
    wave: {
      name: "mão acenando",
      keywords: "acenando aceno até mais está aí? flw mão oi olá taí? tchau",
    },
    thumbsup: {
      name: "polegar para cima",
      keywords:
        "beleza cima concordo dedão joia mão ok polegar sim sinal valeu",
    },
    thumbsdown: {
      name: "polegar para baixo",
      keywords:
        "dedão dedão para baixo desaprovado desaprovação mão não não gostei para baixo ruim sinal",
    },
    clap: {
      name: "mãos aplaudindo",
      keywords: "aplauso bom trabalho mãos palmas parabéns sinal",
    },
    pray: { name: "mãos juntas", keywords: "gesto mão reza rezando rezar" },
    muscle: {
      name: "bíceps",
      keywords: "academia contraído engraçado forte musculação músculo",
    },
    "point-right": {
      name: "dorso da mão com indicador apontando para a direita",
      keywords: "apontar costas dedo direita dorso indicador mão",
    },
    "raised-hand": {
      name: "mão levantada",
      keywords: "5 cinco erguida high five levantada mão papel pare toca aqui",
    },
    eyes: { name: "olhos", keywords: "olhando olho rosto tô de olho" },
    shrug: {
      name: "pessoa dando de ombros",
      keywords:
        "dar de ombros dúvida ignorância indiferença não sei ombros pessoa quem sabe sei lá tanto faz",
    },
    heart: { name: "coração vermelho", keywords: "amor coração s2" },
    "yellow-heart": {
      name: "coração amarelo",
      keywords: "amarelo amor coração emoção love s2",
    },
    fire: { name: "fogo", keywords: "chama" },
    star: {
      name: "estrela branca média",
      keywords: "amarela astronomia estrela",
    },
    sparkles: {
      name: "brilhos",
      keywords: "* brilhantes estrelas faíscas mágica",
    },
    check: {
      name: "marca de seleção branca",
      keywords:
        "botão check completo feito marca marca de verificação marca de verificação grande verificado verificação ✓",
    },
    cross: {
      name: "xis",
      keywords: "cancelar multiplicar multiplicação vermelho x ×",
    },
    warning: { name: "aviso", keywords: "atenção cuidado sinal" },
    question: {
      name: "ponto de interrogação vermelho",
      keywords:
        "? interrogação pergunta ponto ponto de interrogação pontuação sinal",
    },
    exclamation: {
      name: "ponto de exclamação vermelho",
      keywords: "! exclamação ponto de exclamação pontuação",
    },
    rocket: { name: "foguete", keywords: "espaço veículo" },
    tada: {
      name: "cone de festa",
      keywords:
        "alegria aniversário celebrar comemoração cone eba festa oba parabéns",
    },
    trophy: { name: "troféu", keywords: "campeã campeão prêmio" },
    soccer: { name: "bola de futebol", keywords: "bola futebol jogar" },
    guitar: {
      name: "guitarra",
      keywords: "instrumento instrumento musical música",
    },
    art: {
      name: "paleta de tintas",
      keywords: "arte artista artística museu paleta pintor pintura tinta",
    },
    clapper: { name: "claquete", keywords: "cena entretenimento filme tomada" },
    gift: { name: "presente", keywords: "comemoração embrulhado mimo" },
    bulb: {
      name: "lâmpada",
      keywords: "elétrica ideia luz quadrinhos tenho uma ideia",
    },
    link: { name: "link", keywords: "anéis corrente dois símbolo vínculo" },
    calendar: { name: "calendário", keywords: "data datas" },
    mail: { name: "envelope", keywords: "carta correspondência e-mail email" },
    paperclip: { name: "clipe de papel", keywords: "clipe" },
    pencil: { name: "lápis", keywords: "lápis" },
    memo: {
      name: "memorando",
      keywords: "anotações caderno comunicação lápis notas",
    },
    phone: { name: "telefone", keywords: "aparelho de telefone comunicação" },
    laptop: {
      name: "laptop",
      keywords: "computador notebook pc pessoal trabalho",
    },
    coffee: { name: "café", keywords: "cafezinho cafeína chá inverno quente" },
    beer: {
      name: "canecas de cerveja",
      keywords: "bar caneca cerveja chope chopp restaurante",
    },
    pizza: { name: "pizza", keywords: "fatia restaurante" },
    cake: {
      name: "pão de ló de morango",
      keywords:
        "bolo bolo recheado doce fatia fatia de bolo pão de ló restaurante sobremesa",
    },
    apple: { name: "maçã vermelha", keywords: "fruta maçã vermelha" },
    sun: { name: "sol", keywords: "clima dia claro raios solar tempo" },
    moon: { name: "lua crescente", keywords: "crescente lua" },
    cloud: { name: "nuvem", keywords: "clima" },
    rainbow: {
      name: "arco-íris",
      keywords:
        "chuva clima gay lgbt lgbtqia+ lésbica natureza orgulho queer transgênero",
    },
    cat: {
      name: "rosto de gato",
      keywords: "animal felino gatinho gato rosto",
    },
    dog: { name: "rosto de cachorro", keywords: "animal cachorro rosto" },
    panda: { name: "rosto de panda", keywords: "animal panda rosto" },
    bug: { name: "inseto", keywords: "animal centopeia lagarta" },
    tree: {
      name: "árvore caidiça",
      keywords: "caidiça desfolha natureza árvore árvore cheia",
    },
    flower: {
      name: "flor de cerejeira",
      keywords: "cereja cerejeira flor planta primavera",
    },
  },
  "zh-CN": {
    smile: {
      name: "大笑",
      keywords: "哈哈 开口而笑的脸 开心 笑 脸 露齿而笑 高兴",
    },
    smiley: { name: "哈哈", keywords: "太棒了 开口笑 开口笑脸 笑脸 脸 高兴" },
    grin: { name: "嘻嘻", keywords: "笑脸 笑颜 脸 露齿而笑" },
    laughing: {
      name: "斜眼笑",
      keywords: "lol 咧嘴笑 哈哈 开心 眯眼 眯眼大笑 笑 脸 高兴",
    },
    joy: { name: "笑哭了", keywords: "lol 喜极而泣 大笑 眼泪 笑 笑哭 脸" },
    wink: { name: "眨眼", keywords: "媚眼 撩拨 眨眼的脸 笑 脸" },
    blush: {
      name: "羞涩微笑",
      keywords: "害羞 微笑 满意 笑脸相迎 羞涩 脸 脸红",
    },
    "heart-eyes": { name: "花痴", keywords: "我爱你 爱 红心 脸" },
    thinking: { name: "想一想", keywords: "思考 想 想事情 脸" },
    neutral: { name: "冷漠", keywords: "无感 脸 表情空洞 面无表情" },
    frown: {
      name: "微微不满",
      keywords: "不开心 不高兴 不高兴的脸 委屈 小委屈 心情不好 脸",
    },
    cry: { name: "哭", keywords: "伤心 哀伤 哭脸 泪 脸" },
    sob: { name: "放声大哭", keywords: "哭 大哭 放声大哭的脸 泪 痛哭 脸" },
    angry: { name: "生气", keywords: "不爽 不高兴 怒 愤怒 脸" },
    party: {
      name: "聚会笑脸",
      keywords: "号角 喝彩 帽子 庆祝 派对 狂欢的脸 生日 聚会 脸 节日快乐",
    },
    cool: { name: "墨镜笑脸", keywords: "墨镜 太阳镜 眼镜 耶 脸 酷" },
    wave: { name: "挥手", keywords: "你好 再见 嗨 在吗 手 等一下 等等 该走了" },
    thumbsup: {
      name: "拇指向上",
      keywords: "同意 好 手 拇指 真棒 赞 赞成 顶一下",
    },
    thumbsdown: { name: "拇指向下", keywords: "不赞成 反对 否决 手 责备" },
    clap: { name: "鼓掌", keywords: "干得好 恭喜 拍手 赞成" },
    pray: {
      name: "双手合十",
      keywords: "合掌 感恩 拜托 祈求 祈祷 祈福 祝福 谢谢",
    },
    muscle: { name: "肌肉", keywords: "二头肌 健身房 强壮" },
    "point-right": {
      name: "反手食指向右指",
      keywords: "反手 向右指 手 指右 食指",
    },
    "raised-hand": {
      name: "举起手",
      keywords: "举手 举起的手 五指 停 击掌 手",
    },
    eyes: { name: "双眼", keywords: "看 眼睛 窥视 身体" },
    shrug: {
      name: "耸肩",
      keywords: "不关心 不知道 人 天晓得 怀疑 我哪知 我猜的 无所谓 无视",
    },
    heart: { name: "红心", keywords: "心 爱" },
    "yellow-heart": { name: "黄心", keywords: "我爱你 黄" },
    fire: { name: "火焰", keywords: "火 烧 燃烧" },
    star: { name: "星星", keywords: "五角星 白色星星" },
    sparkles: { name: "闪亮", keywords: "星星 火花 闪光 闪耀" },
    check: { name: "勾号按钮", keywords: "勾 勾号 完成 打勾 按钮 绿色打勾" },
    cross: { name: "叉号", keywords: "x 乘 交叉 取消 相乘 符号" },
    warning: { name: "警告", keywords: "小心" },
    question: { name: "红色问号", keywords: "为什么 标点 标点符号 疑问 问号" },
    exclamation: {
      name: "红色感叹号",
      keywords: "叹号 吃惊 惊讶 感叹 感叹号 标点符号 ！",
    },
    rocket: { name: "火箭", keywords: "发射 太空 旅行" },
    tada: {
      name: "拉炮彩带",
      keywords: "兴奋 呱呱叫 庆祝 彩带 拉炮 派对 派对礼宾花 生日",
    },
    trophy: { name: "奖杯", keywords: "冠军 奖励 奖品 奖赏 胜利 获胜" },
    soccer: {
      name: "足球",
      keywords: "大罗 梅西 球 球赛 罗纳尔多 胖罗 英式足球 运动",
    },
    guitar: { name: "吉他", keywords: "乐器 弹奏 演奏 电吉他 音乐" },
    art: {
      name: "调色盘",
      keywords: "创意 博物馆 多种色彩 娱乐 画家 画画 绘画 艺术 调色板",
    },
    clapper: { name: "场记板", keywords: "场记 打板 拍电影" },
    gift: {
      name: "礼物",
      keywords: "包礼物 包装 圣诞 庆祝 惊喜 生日礼物 盒子 礼品",
    },
    bulb: { name: "灯泡", keywords: "主意 想法 点子 电 电灯泡 白炽灯" },
    link: { name: "链接", keywords: "网址 链条 锁链" },
    calendar: { name: "日历", keywords: "日期" },
    mail: { name: "信封", keywords: "信件 信息 来信 电子邮件 电邮 邮件" },
    paperclip: { name: "回形针", keywords: "万字夹 回纹针 曲别针 纸夹" },
    pencil: { name: "铅笔", keywords: "橡皮 橡皮擦 画画 画笔 笔 绘画" },
    memo: { name: "备忘录", keywords: "便条 便条簿 便笺 铅笔" },
    phone: { name: "电话听筒", keywords: "听筒 固定电话 固话 座机 电话 通信" },
    laptop: { name: "笔记本电脑", keywords: "pc 个人电脑 手提电脑 电脑" },
    coffee: { name: "热饮", keywords: "咖啡 早晨 星巴克 热气腾腾 茶 饮料" },
    beer: { name: "干杯", keywords: "啤酒 喝酒 碰杯 酒 酒吧" },
    pizza: {
      name: "披萨",
      keywords: "一片比萨 比萨 比萨饼 起司 辣味香肠 食物 饿",
    },
    cake: {
      name: "水果蛋糕",
      keywords: "一片蛋糕 奶油 奶油酥饼 甜点 糕点 蛋糕",
    },
    apple: { name: "红苹果", keywords: "健康 水果 熟 红 苹果 食物" },
    sun: { name: "太阳", keywords: "光线 晴 晴天 阳光明媚 阳光普照" },
    moon: { name: "弯月", keywords: "娥眉月 新月形 月亮 残月 蛾眉月" },
    cloud: { name: "云", keywords: "云彩 云朵 天气 阴" },
    rainbow: { name: "彩虹", keywords: "lgbt 双性恋 同志 跨性别" },
    cat: { name: "猫脸", keywords: "宠物 猫 猫咪 脸" },
    dog: { name: "狗脸", keywords: "宠物 小狗 汪星人 狗 脸" },
    panda: { name: "熊猫", keywords: "头 熊猫脸 猫熊 猫熊脸 胖达 脸" },
    bug: { name: "毛毛虫", keywords: "昆虫 毛虫" },
    tree: { name: "落叶树", keywords: "树 落叶 落叶植物" },
    flower: { name: "樱花", keywords: "花" },
  },
  "zh-TW": {
    smile: { name: "呵呵", keywords: "哈哈 笑臉 臉" },
    smiley: { name: "大笑", keywords: "呵呵 咧嘴大笑 哈哈 笑臉 臉" },
    grin: { name: "嘻嘻", keywords: "笑臉 笑顏逐開 臉 露齒而笑" },
    laughing: { name: "狂笑", keywords: "呵呵 哈哈 好笑 笑口大開 笑臉 臉" },
    joy: {
      name: "感動",
      keywords: "呵呵 哈哈 哭笑不得 喜極而泣 大笑 好笑 極度滑稽 滑稽 臉",
    },
    wink: { name: "眨眼", keywords: "傷心 臉 表情 調情" },
    blush: { name: "微笑", keywords: "眼睛也在笑 笑臉 臉" },
    "heart-eyes": { name: "花痴", keywords: "心花怒放 戀愛中 臉" },
    thinking: { name: "思考", keywords: "沈思 臉 表情" },
    neutral: { name: "無語", keywords: "無反應 臉 表情 面無表情" },
    frown: { name: "不開心", keywords: "壞心情 微慍 皺眉 臉" },
    cry: { name: "淚", keywords: "哭臉 想念 流淚 糟透了 臉" },
    sob: { name: "哭", keywords: "哭臉 大哭 淚 淚流滿面 臉" },
    angry: { name: "不爽", keywords: "火大 生氣 臉 責怪" },
    party: {
      name: "慶祝的表情",
      keywords: "喝采 帽子 慶祝 歡呼 派對 生日 紙喇叭 臉 興奮",
    },
    cool: {
      name: "墨鏡",
      keywords: "太陽眼鏡 戴著墨鏡的笑臉 眼鏡 臉 自吹自擂 酷",
    },
    wave: { name: "揮手", keywords: "再見 手 手勢 拜拜 是你嗎 該走了 閃人" },
    thumbsup: {
      name: "讚",
      keywords: "ok 好棒 好耶 我喜歡 我愛 拇指 棒 正點 當然",
    },
    thumbsdown: { name: "遜", keywords: "不可以 好爛 拇指向下" },
    clap: { name: "鼓掌", keywords: "做得好 恭賀 拍手 贊同" },
    pray: { name: "感恩", keywords: "感激 謝謝 阿彌陀佛 雙手合一" },
    muscle: { name: "肌肉", keywords: "二頭肌 強壯" },
    "point-right": { name: "右", keywords: "手 指 指向右方" },
    "raised-hand": { name: "舉手", keywords: "手 招手 擊掌" },
    eyes: { name: "雙眼", keywords: "兩隻大眼睛 看 窺視 身體部位" },
    shrug: {
      name: "聳肩",
      keywords: "不知道 不關心 懷疑 我猜 攤手 聳 肩 說不定 隨便",
    },
    heart: { name: "愛心", keywords: "心型" },
    "yellow-heart": { name: "黃心", keywords: "心型 愛 我愛你" },
    fire: { name: "火", keywords: "火焰 火苗" },
    star: { name: "星星", keywords: "白色中型星" },
    sparkles: { name: "閃爍", keywords: "閃亮 閃耀 魔術" },
    check: { name: "白色勾勾", keywords: "勾號 完成 打勾 搞定" },
    cross: { name: "叉", keywords: "乘" },
    warning: { name: "警告", keywords: "警告" },
    question: { name: "紅色問號", keywords: "問號 標點" },
    exclamation: { name: "紅色驚嘆號", keywords: "標點 驚嘆號" },
    rocket: { name: "火箭", keywords: "火箭" },
    tada: { name: "拉炮", keywords: "太棒了 慶祝" },
    trophy: { name: "獎盃", keywords: "冠軍 勝利 獎座 獲勝 競賽 贏了" },
    soccer: { name: "足球", keywords: "球 運動" },
    guitar: { name: "吉他", keywords: "樂器 電吉他" },
    art: { name: "調色板", keywords: "畫畫 調色盤" },
    clapper: { name: "場記板", keywords: "開麥拉" },
    gift: { name: "禮物", keywords: "慶祝 生日禮物 禮盒" },
    bulb: { name: "燈泡", keywords: "燈泡" },
    link: { name: "連結", keywords: "連接 鏈結" },
    calendar: { name: "行事曆", keywords: "日期" },
    mail: { name: "郵件", keywords: "信 信封" },
    paperclip: { name: "迴紋針", keywords: "迴紋針" },
    pencil: { name: "鉛筆", keywords: "鉛筆" },
    memo: { name: "備忘錄", keywords: "備註 媒體 鉛筆" },
    phone: { name: "聽筒", keywords: "電話" },
    laptop: { name: "筆電", keywords: "個人電腦 筆記型電腦" },
    coffee: { name: "熱飲", keywords: "咖啡 星巴克 茶 飲料" },
    beer: { name: "乾杯吧", keywords: "乾杯 碰杯 酒" },
    pizza: { name: "披薩", keywords: "義大利辣肉腸 起士披薩" },
    cake: { name: "蛋糕", keywords: "甜點" },
    apple: { name: "紅蘋果", keywords: "水果 蘋果" },
    sun: { name: "太陽", keywords: "明亮 晴天 晴朗 陽光" },
    moon: { name: "彎月", keywords: "新月 月亮 月牙 残月" },
    cloud: { name: "雲", keywords: "天氣 有雲 陰天" },
    rainbow: { name: "彩虹", keywords: "同性 跨性別 雙性" },
    cat: { name: "貓頭", keywords: "動物 貓" },
    dog: { name: "狗頭", keywords: "寵物 小狗 狗 狗臉" },
    panda: { name: "熊貓", keywords: "貓熊" },
    bug: { name: "毛毛蟲", keywords: "毛蟲" },
    tree: { name: "落葉樹", keywords: "樹" },
    flower: { name: "櫻花", keywords: "花" },
  },
};

/** Localized entry for an emoji id, or undefined when the locale has none. */
export function localizedComposeEmoji(
  locale: string,
  id: string,
): LocalizedComposeEmoji | undefined {
  return COMPOSE_EMOJI_LOCALES[locale]?.[id];
}
