import type { BuiltinLocaleCode } from "@agent-native/core/client/i18n";

const en = {
  addRow: "Analytics panel",
  addRowDescription: "Put a panel's columns on these rows",
  linkIntro:
    "Paste a panel's link from Analytics: use Copy link on the panel. Its columns become read-only details on the rows you already have, matched on a key you pick next.",
  linkLabel: "Panel link",
  continue: "Continue",
  linkInvalid:
    "That isn't a panel link from this workspace's Analytics. Use Copy link on the dashboard panel.",
  unavailable: "This workspace has no Analytics app to read panels from.",
  limits:
    "Content keeps up to 5,000 of the panel's rows. When an editor opens the collection, rows older than an hour are refreshed.",
  detailsFrom: "Details from the {{name}} panel in Analytics",
  dashboard: "From the {{dashboard}} dashboard",
  dashboardLabel: "Dashboard",
  editing:
    "These details are read-only. Change the panel in Analytics, then refresh.",
  keptRows: "Keeps the first {{kept}} of the panel's {{total}} rows.",
  problem: "Couldn't update from Analytics.",
  refreshed: "Updated from Analytics.",
  remove: "Remove this panel",
  removeDescription:
    "Removes the link to this panel. Your rows and columns stay.",
  removeButton: "Remove",
} as const;

type AnalyticsSourceMessages = Record<keyof typeof en, string>;

const translations: Record<
  Exclude<BuiltinLocaleCode, "en-US">,
  AnalyticsSourceMessages
> = {
  "es-ES": {
    addRow: "Panel de Analytics",
    addRowDescription: "Añade las columnas de un panel a estas filas",
    linkIntro:
      "Pega el enlace de un panel de Analytics: usa Copiar enlace en el panel. Sus columnas se convierten en detalles de solo lectura de las filas que ya tienes, emparejadas por una clave que eliges después.",
    linkLabel: "Enlace del panel",
    continue: "Continuar",
    linkInvalid:
      "Ese no es un enlace de panel del Analytics de este espacio de trabajo. Usa Copiar enlace en el panel.",
    unavailable:
      "Este espacio de trabajo no tiene una app de Analytics de la que leer paneles.",
    limits:
      "Content guarda hasta 5.000 filas del panel. Cuando un editor abre la colección, se actualizan las filas de hace más de una hora.",
    detailsFrom: "Detalles del panel {{name}} en Analytics",
    dashboard: "Del panel {{dashboard}}",
    dashboardLabel: "Panel",
    editing:
      "Estos detalles son de solo lectura. Cambia el panel en Analytics y luego actualiza.",
    keptRows: "Guarda las primeras {{kept}} de las {{total}} filas del panel.",
    problem: "No se pudo actualizar desde Analytics.",
    refreshed: "Actualizado desde Analytics.",
    remove: "Quitar este panel",
    removeDescription:
      "Quita el enlace a este panel. Tus filas y columnas se conservan.",
    removeButton: "Quitar",
  },
  "fr-FR": {
    addRow: "Panneau Analytics",
    addRowDescription: "Ajouter les colonnes d'un panneau à ces lignes",
    linkIntro:
      "Collez le lien d'un panneau Analytics : utilisez Copier le lien sur le panneau. Ses colonnes deviennent des détails en lecture seule sur vos lignes existantes, associées par une clé que vous choisissez ensuite.",
    linkLabel: "Lien du panneau",
    continue: "Continuer",
    linkInvalid:
      "Ce n'est pas un lien de panneau de l'Analytics de cet espace de travail. Utilisez Copier le lien sur le panneau.",
    unavailable:
      "Cet espace de travail n'a pas d'app Analytics où lire des panneaux.",
    limits:
      "Content conserve jusqu'à 5 000 lignes du panneau. Quand un éditeur ouvre la collection, les lignes de plus d'une heure sont actualisées.",
    detailsFrom: "Détails du panneau {{name}} dans Analytics",
    dashboard: "Du tableau de bord {{dashboard}}",
    dashboardLabel: "Tableau de bord",
    editing:
      "Ces détails sont en lecture seule. Modifiez le panneau dans Analytics, puis actualisez.",
    keptRows:
      "Conserve les {{kept}} premières des {{total}} lignes du panneau.",
    problem: "Impossible de mettre à jour depuis Analytics.",
    refreshed: "Mis à jour depuis Analytics.",
    remove: "Retirer ce panneau",
    removeDescription:
      "Retire le lien vers ce panneau. Vos lignes et colonnes restent.",
    removeButton: "Retirer",
  },
  "de-DE": {
    addRow: "Analytics-Panel",
    addRowDescription: "Spalten eines Panels zu diesen Zeilen hinzufügen",
    linkIntro:
      "Füge den Link eines Panels aus Analytics ein: Nutze „Link kopieren“ am Panel. Seine Spalten werden zu schreibgeschützten Details deiner vorhandenen Zeilen, abgeglichen über einen Schlüssel, den du als Nächstes wählst.",
    linkLabel: "Panel-Link",
    continue: "Weiter",
    linkInvalid:
      "Das ist kein Panel-Link aus dem Analytics dieses Workspaces. Nutze „Link kopieren“ am Panel.",
    unavailable:
      "Dieser Workspace hat keine Analytics-App, aus der Panels gelesen werden können.",
    limits:
      "Content behält bis zu 5.000 Zeilen des Panels. Wenn jemand mit Bearbeitungsrechten die Sammlung öffnet, werden Zeilen aktualisiert, die älter als eine Stunde sind.",
    detailsFrom: "Details aus dem Panel {{name}} in Analytics",
    dashboard: "Aus dem Dashboard {{dashboard}}",
    dashboardLabel: "Dashboard",
    editing:
      "Diese Details sind schreibgeschützt. Ändere das Panel in Analytics und aktualisiere dann.",
    keptRows: "Behält die ersten {{kept}} der {{total}} Zeilen des Panels.",
    problem: "Aktualisierung aus Analytics fehlgeschlagen.",
    refreshed: "Aus Analytics aktualisiert.",
    remove: "Dieses Panel entfernen",
    removeDescription:
      "Entfernt die Verknüpfung mit diesem Panel. Deine Zeilen und Spalten bleiben.",
    removeButton: "Entfernen",
  },
  "pt-BR": {
    addRow: "Painel do Analytics",
    addRowDescription: "Coloque as colunas de um painel nestas linhas",
    linkIntro:
      "Cole o link de um painel do Analytics: use Copiar link no painel. As colunas dele viram detalhes somente leitura nas linhas que você já tem, combinadas por uma chave que você escolhe em seguida.",
    linkLabel: "Link do painel",
    continue: "Continuar",
    linkInvalid:
      "Esse não é um link de painel do Analytics deste espaço de trabalho. Use Copiar link no painel.",
    unavailable:
      "Este espaço de trabalho não tem um app Analytics para ler painéis.",
    limits:
      "O Content guarda até 5.000 linhas do painel. Quando alguém com permissão de edição abre a coleção, as linhas com mais de uma hora são atualizadas.",
    detailsFrom: "Detalhes do painel {{name}} no Analytics",
    dashboard: "Do dashboard {{dashboard}}",
    dashboardLabel: "Dashboard",
    editing:
      "Estes detalhes são somente leitura. Altere o painel no Analytics e depois atualize.",
    keptRows: "Guarda as primeiras {{kept}} das {{total}} linhas do painel.",
    problem: "Não foi possível atualizar a partir do Analytics.",
    refreshed: "Atualizado a partir do Analytics.",
    remove: "Remover este painel",
    removeDescription:
      "Remove o vínculo com este painel. Suas linhas e colunas continuam.",
    removeButton: "Remover",
  },
  "zh-CN": {
    addRow: "Analytics 面板",
    addRowDescription: "把面板的列加到这些行上",
    linkIntro:
      "粘贴 Analytics 中面板的链接：在面板上使用“复制链接”。它的列会成为你现有行上的只读详细信息，按你接下来选择的键匹配。",
    linkLabel: "面板链接",
    continue: "继续",
    linkInvalid:
      "这不是此工作区 Analytics 的面板链接。请在仪表板面板上使用“复制链接”。",
    unavailable: "此工作区没有可读取面板的 Analytics 应用。",
    limits:
      "Content 最多保留面板的 5,000 行。编辑者打开集合时，超过一小时的行会被刷新。",
    detailsFrom: "详细信息来自 Analytics 中的 {{name}} 面板",
    dashboard: "来自 {{dashboard}} 仪表板",
    dashboardLabel: "仪表板",
    editing: "这些详细信息是只读的。请在 Analytics 中更改面板，然后刷新。",
    keptRows: "保留面板 {{total}} 行中的前 {{kept}} 行。",
    problem: "无法从 Analytics 更新。",
    refreshed: "已从 Analytics 更新。",
    remove: "移除此面板",
    removeDescription: "移除与此面板的链接。你的行和列会保留。",
    removeButton: "移除",
  },
  "zh-TW": {
    addRow: "Analytics 面板",
    addRowDescription: "把面板的欄加到這些列上",
    linkIntro:
      "貼上 Analytics 中面板的連結：在面板上使用「複製連結」。它的欄會成為你現有列上的唯讀詳細資料，依你接下來選擇的鍵比對。",
    linkLabel: "面板連結",
    continue: "繼續",
    linkInvalid:
      "這不是此工作區 Analytics 的面板連結。請在儀表板面板上使用「複製連結」。",
    unavailable: "此工作區沒有可讀取面板的 Analytics 應用程式。",
    limits:
      "Content 最多保留面板的 5,000 列。編輯者開啟集合時，超過一小時的列會重新整理。",
    detailsFrom: "詳細資料來自 Analytics 中的 {{name}} 面板",
    dashboard: "來自 {{dashboard}} 儀表板",
    dashboardLabel: "儀表板",
    editing: "這些詳細資料是唯讀的。請在 Analytics 中變更面板，然後重新整理。",
    keptRows: "保留面板 {{total}} 列中的前 {{kept}} 列。",
    problem: "無法從 Analytics 更新。",
    refreshed: "已從 Analytics 更新。",
    remove: "移除此面板",
    removeDescription: "移除與此面板的連結。你的列和欄會保留。",
    removeButton: "移除",
  },
  "ja-JP": {
    addRow: "Analytics パネル",
    addRowDescription: "パネルの列をこれらの行に追加",
    linkIntro:
      "Analytics のパネルのリンクを貼り付けてください（パネルの「リンクをコピー」を使います）。その列は、次に選ぶキーで照合され、既存の行の読み取り専用の詳細になります。",
    linkLabel: "パネルのリンク",
    continue: "続行",
    linkInvalid:
      "このワークスペースの Analytics のパネルリンクではありません。ダッシュボードのパネルで「リンクをコピー」を使ってください。",
    unavailable:
      "このワークスペースには、パネルを読み取れる Analytics アプリがありません。",
    limits:
      "Content はパネルの行を最大 5,000 行保持します。編集者がコレクションを開くと、1 時間以上前の行が更新されます。",
    detailsFrom: "Analytics の {{name}} パネルからの詳細",
    dashboard: "{{dashboard}} ダッシュボードから",
    dashboardLabel: "ダッシュボード",
    editing:
      "これらの詳細は読み取り専用です。Analytics でパネルを変更してから更新してください。",
    keptRows: "パネルの {{total}} 行のうち最初の {{kept}} 行を保持しています。",
    problem: "Analytics から更新できませんでした。",
    refreshed: "Analytics から更新しました。",
    remove: "このパネルを削除",
    removeDescription:
      "このパネルとのリンクを削除します。行と列はそのまま残ります。",
    removeButton: "削除",
  },
  "ko-KR": {
    addRow: "Analytics 패널",
    addRowDescription: "패널의 열을 이 행에 추가",
    linkIntro:
      "Analytics에서 패널 링크를 붙여 넣으세요. 패널의 링크 복사를 사용하면 됩니다. 패널의 열은 다음에 고르는 키로 맞춰져 기존 행의 읽기 전용 세부 정보가 됩니다.",
    linkLabel: "패널 링크",
    continue: "계속",
    linkInvalid:
      "이 워크스페이스의 Analytics 패널 링크가 아닙니다. 대시보드 패널에서 링크 복사를 사용하세요.",
    unavailable: "이 워크스페이스에는 패널을 읽을 Analytics 앱이 없습니다.",
    limits:
      "Content는 패널의 행을 최대 5,000개까지 보관합니다. 편집자가 컬렉션을 열면 1시간이 지난 행을 새로 고칩니다.",
    detailsFrom: "Analytics의 {{name}} 패널에서 가져온 세부 정보",
    dashboard: "{{dashboard}} 대시보드에서",
    dashboardLabel: "대시보드",
    editing:
      "이 세부 정보는 읽기 전용입니다. Analytics에서 패널을 변경한 뒤 새로 고치세요.",
    keptRows: "패널의 {{total}}개 행 중 처음 {{kept}}개를 보관합니다.",
    problem: "Analytics에서 업데이트하지 못했습니다.",
    refreshed: "Analytics에서 업데이트했습니다.",
    remove: "이 패널 제거",
    removeDescription:
      "이 패널과의 연결을 제거합니다. 행과 열은 그대로 남습니다.",
    removeButton: "제거",
  },
  "hi-IN": {
    addRow: "Analytics पैनल",
    addRowDescription: "किसी पैनल के कॉलम इन पंक्तियों में जोड़ें",
    linkIntro:
      "Analytics से किसी पैनल का लिंक चिपकाएँ: पैनल पर लिंक कॉपी करें का उपयोग करें। उसके कॉलम आपकी मौजूदा पंक्तियों पर केवल-पढ़ने वाले विवरण बन जाते हैं, जो अगली बार चुनी गई कुंजी से मिलाए जाते हैं।",
    linkLabel: "पैनल लिंक",
    continue: "जारी रखें",
    linkInvalid:
      "यह इस वर्कस्पेस के Analytics का पैनल लिंक नहीं है। डैशबोर्ड पैनल पर लिंक कॉपी करें का उपयोग करें।",
    unavailable: "इस वर्कस्पेस में पैनल पढ़ने के लिए कोई Analytics ऐप नहीं है।",
    limits:
      "Content पैनल की अधिकतम 5,000 पंक्तियाँ रखता है। जब कोई संपादक संग्रह खोलता है, तो एक घंटे से पुरानी पंक्तियाँ रीफ़्रेश होती हैं।",
    detailsFrom: "Analytics में {{name}} पैनल से विवरण",
    dashboard: "{{dashboard}} डैशबोर्ड से",
    dashboardLabel: "डैशबोर्ड",
    editing: "ये विवरण केवल पढ़ने के लिए हैं। Analytics में पैनल बदलें, फिर रीफ़्रेश करें।",
    keptRows: "पैनल की {{total}} पंक्तियों में से पहली {{kept}} रखता है।",
    problem: "Analytics से अपडेट नहीं हो सका।",
    refreshed: "Analytics से अपडेट हुआ।",
    remove: "यह पैनल हटाएँ",
    removeDescription: "इस पैनल से लिंक हटाता है। आपकी पंक्तियाँ और कॉलम बने रहते हैं।",
    removeButton: "हटाएँ",
  },
  "ar-SA": {
    addRow: "لوحة Analytics",
    addRowDescription: "أضف أعمدة لوحة إلى هذه الصفوف",
    linkIntro:
      "الصق رابط لوحة من Analytics: استخدم نسخ الرابط في اللوحة. تصبح أعمدتها تفاصيل للقراءة فقط على صفوفك الحالية، تتم مطابقتها بمفتاح تختاره بعد ذلك.",
    linkLabel: "رابط اللوحة",
    continue: "متابعة",
    linkInvalid:
      "هذا ليس رابط لوحة من Analytics في مساحة العمل هذه. استخدم نسخ الرابط في لوحة لوحة المعلومات.",
    unavailable:
      "لا تحتوي مساحة العمل هذه على تطبيق Analytics لقراءة اللوحات منه.",
    limits:
      "يحتفظ Content بما يصل إلى 5,000 صف من اللوحة. عندما يفتح محرر المجموعة، يتم تحديث الصفوف التي مر عليها أكثر من ساعة.",
    detailsFrom: "تفاصيل من لوحة {{name}} في Analytics",
    dashboard: "من لوحة معلومات {{dashboard}}",
    dashboardLabel: "لوحة المعلومات",
    editing: "هذه التفاصيل للقراءة فقط. غيّر اللوحة في Analytics، ثم حدّثها.",
    keptRows: "يحتفظ بأول {{kept}} من صفوف اللوحة البالغة {{total}}.",
    problem: "تعذّر التحديث من Analytics.",
    refreshed: "تم التحديث من Analytics.",
    remove: "إزالة هذه اللوحة",
    removeDescription: "يزيل الارتباط بهذه اللوحة. تبقى صفوفك وأعمدتك.",
    removeButton: "إزالة",
  },
};

export const analyticsSourceMessagesByLocale: Record<
  BuiltinLocaleCode,
  AnalyticsSourceMessages
> = {
  "en-US": en,
  ...translations,
};
