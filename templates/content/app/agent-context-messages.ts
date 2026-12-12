import type { BuiltinLocaleCode } from "@agent-native/core/client/i18n";

const en = {
  agentGets: "Agent gets",
  more: "+ {{number}} more",
  openTitle: "What the agent gets with your next message",
  untitled: "Untitled",
  pageAll: "this page, all of it",
  pagePart: "this page, more when needed",
  pageAllDetail:
    "Its title, Description and properties, all of its text, and anything you select.",
  pagePartDetail:
    "Its title, Description and properties, the first {{shown}} of its {{total}} words, and anything you select. It reads the rest when it needs to.",
  pagesAbove_one: "the page it’s in",
  pagesAbove_other: "pages it’s in",
  pagesAboveDetail_one:
    "Its title and Description. Before it drafts or rewrites here, it also reads that page if its text could say how to write here.",
  pagesAboveDetail_other:
    "Their titles and Descriptions. Before it drafts or rewrites here, it also reads the ones whose text could say how to write here.",
  workspace: "Your workspace",
  workspaceMeta: "instructions from your workspace",
  workspaceDetail:
    "Set by your workspace’s admins in Settings › Agent. They go with every message, so they can’t be left out.",
  instructions: "Your instructions",
  instructionsMeta: "from your Settings",
  instructionsDetail:
    "Your instructions in Settings › Agent. They go with all your chats, and nobody else’s.",
  memory: "Your memory",
  memoryMeta: "what it has saved about you",
  memoryDetail:
    "What the agent saved from your earlier chats, such as your name or how you like to write.",
  yourPages: "Your pages",
  yourPagesMeta: "titles only",
  yourPagesDetail:
    "The titles of the pages you can open, as in your sidebar, so it can find a page you name. Not their text. In a big workspace, only the first ones go.",
  yourPagesDetailPagesAboveLeftOut:
    "The titles of the pages you can open, as in your sidebar, so it can find a page you name. Not their text. In a big workspace, only the first ones go. The pages it’s in are left out of it too.",
  pagesAboveLocked: "Pages it’s in",
  pagesAboveLockedMeta: "not read: one isn’t shared with you",
  pagesAboveLockedDetail:
    "Someone shared this page with you, but not the page it’s in. So the agent can’t read that page or any page above it, including writing rules on them. To get them in, ask for that page to be shared with you, or paste the rules you need into your message.",
  leaveOut: "Leave out",
  leaveOutLabel: "Leave {{name}} out of this chat",
  restore: "Restore",
  restoreLabel: "Put {{name}} back in this chat",
  leftOut: "left out of this chat",
  leftOutCount: "· {{number}} left out",
  pagesNotRead: "· its pages not read",
  leaveOutFailed: "Couldn’t change what goes with this chat",
} as const;

type AgentContextMessages = Record<string, string>;

const translations: Record<
  Exclude<BuiltinLocaleCode, "en-US">,
  AgentContextMessages
> = {
  "es-ES": {
    agentGets: "El agente recibe",
    more: "+ {{number}} más",
    openTitle: "Lo que recibe el agente con tu próximo mensaje",
    untitled: "Sin título",
    pageAll: "esta página, entera",
    pagePart: "esta página, más si lo necesita",
    pageAllDetail:
      "Su título, Descripción y propiedades, todo su texto y lo que selecciones.",
    pagePartDetail:
      "Su título, Descripción y propiedades, las primeras {{shown}} de sus {{total}} palabras y lo que selecciones. Lee el resto cuando lo necesita.",
    pagesAbove_one: "la página en la que está",
    pagesAbove_many: "las páginas en las que está",
    pagesAbove_other: "las páginas en las que está",
    pagesAboveDetail_one:
      "Su título y Descripción. Antes de redactar o reescribir aquí, también lee esa página si su texto puede indicar cómo escribir aquí.",
    pagesAboveDetail_many:
      "Sus títulos y Descripciones. Antes de redactar o reescribir aquí, también lee las que pueden indicar cómo escribir aquí.",
    pagesAboveDetail_other:
      "Sus títulos y Descripciones. Antes de redactar o reescribir aquí, también lee las que pueden indicar cómo escribir aquí.",
    workspace: "Tu espacio de trabajo",
    workspaceMeta: "instrucciones de tu espacio de trabajo",
    workspaceDetail:
      "Las fijan los administradores de tu espacio de trabajo en Configuración › Agente. Van con cada mensaje, así que no se pueden dejar fuera.",
    instructions: "Tus instrucciones",
    instructionsMeta: "de tu Configuración",
    instructionsDetail:
      "Tus instrucciones en Configuración › Agente. Van con todos tus chats, y con los de nadie más.",
    memory: "Tu memoria",
    memoryMeta: "lo que ha guardado sobre ti",
    memoryDetail:
      "Lo que el agente guardó de tus chats anteriores, como tu nombre o cómo te gusta escribir.",
    yourPages: "Tus páginas",
    yourPagesMeta: "solo los títulos",
    yourPagesDetail:
      "Los títulos de las páginas que puedes abrir, como en tu barra lateral, para que encuentre una página que nombres. No su texto. En un espacio de trabajo grande, solo van las primeras.",
    yourPagesDetailPagesAboveLeftOut:
      "Los títulos de las páginas que puedes abrir, como en tu barra lateral, para que encuentre una página que nombres. No su texto. En un espacio de trabajo grande, solo van las primeras. Las páginas en las que está también quedan fuera de esa lista.",
    pagesAboveLocked: "Páginas en las que está",
    pagesAboveLockedMeta: "sin leer: una no está compartida contigo",
    pagesAboveLockedDetail:
      "Alguien compartió esta página contigo, pero no la página en la que está. Así que el agente no puede leer esa página ni ninguna por encima de ella, incluidas sus reglas de escritura. Para incluirlas, pide que te compartan esa página o pega en tu mensaje las reglas que necesites.",
    leaveOut: "Dejar fuera",
    leaveOutLabel: "Dejar {{name}} fuera de este chat",
    restore: "Restaurar",
    restoreLabel: "Volver a incluir {{name}} en este chat",
    leftOut: "fuera de este chat",
    leftOutCount: "· {{number}} fuera",
    pagesNotRead: "· sus páginas sin leer",
    leaveOutFailed: "No se pudo cambiar lo que va con este chat",
  },
  "fr-FR": {
    agentGets: "L’agent reçoit",
    more: "+ {{number}} autres",
    openTitle: "Ce que l’agent reçoit avec votre prochain message",
    untitled: "Sans titre",
    pageAll: "cette page, en entier",
    pagePart: "cette page, plus si besoin",
    pageAllDetail:
      "Son titre, sa Description et ses propriétés, tout son texte et ce que vous sélectionnez.",
    pagePartDetail:
      "Son titre, sa Description et ses propriétés, les {{shown}} premiers de ses {{total}} mots et ce que vous sélectionnez. Il lit le reste quand il en a besoin.",
    pagesAbove_one: "la page qui la contient",
    pagesAbove_many: "les pages qui la contiennent",
    pagesAbove_other: "les pages qui la contiennent",
    pagesAboveDetail_one:
      "Son titre et sa Description. Avant de rédiger ou de réécrire ici, il lit aussi cette page si son texte peut dire comment écrire ici.",
    pagesAboveDetail_many:
      "Leurs titres et Descriptions. Avant de rédiger ou de réécrire ici, il lit aussi celles dont le texte peut dire comment écrire ici.",
    pagesAboveDetail_other:
      "Leurs titres et Descriptions. Avant de rédiger ou de réécrire ici, il lit aussi celles dont le texte peut dire comment écrire ici.",
    workspace: "Votre espace de travail",
    workspaceMeta: "instructions de votre espace de travail",
    workspaceDetail:
      "Définies par les administrateurs de votre espace de travail dans Paramètres › Agent. Elles accompagnent chaque message, et ne peuvent donc pas être retirées.",
    instructions: "Vos instructions",
    instructionsMeta: "de vos Paramètres",
    instructionsDetail:
      "Vos instructions dans Paramètres › Agent. Elles accompagnent toutes vos conversations, et celles de personne d’autre.",
    memory: "Votre mémoire",
    memoryMeta: "ce qu’il a retenu de vous",
    memoryDetail:
      "Ce que l’agent a retenu de vos conversations précédentes, comme votre nom ou votre façon d’écrire.",
    yourPages: "Vos pages",
    yourPagesMeta: "titres seulement",
    yourPagesDetail:
      "Les titres des pages que vous pouvez ouvrir, comme dans votre barre latérale, pour qu’il trouve une page que vous nommez. Pas leur texte. Dans un grand espace de travail, seuls les premiers sont envoyés.",
    yourPagesDetailPagesAboveLeftOut:
      "Les titres des pages que vous pouvez ouvrir, comme dans votre barre latérale, pour qu’il trouve une page que vous nommez. Pas leur texte. Dans un grand espace de travail, seuls les premiers sont envoyés. Les pages qui la contiennent n’y figurent pas non plus.",
    pagesAboveLocked: "Pages où elle se trouve",
    pagesAboveLockedMeta: "non lues : l’une n’est pas partagée avec vous",
    pagesAboveLockedDetail:
      "Quelqu’un a partagé cette page avec vous, mais pas la page où elle se trouve. L’agent ne peut donc lire ni cette page ni aucune page au-dessus, y compris leurs règles d’écriture. Pour les inclure, demandez qu’on vous partage cette page, ou collez les règles utiles dans votre message.",
    leaveOut: "Retirer",
    leaveOutLabel: "Retirer {{name}} de cette conversation",
    restore: "Rétablir",
    restoreLabel: "Remettre {{name}} dans cette conversation",
    leftOut: "retiré de cette conversation",
    leftOutCount: "· retirés : {{number}}",
    pagesNotRead: "· ses pages non lues",
    leaveOutFailed:
      "Impossible de modifier ce qui accompagne cette conversation",
  },
  "de-DE": {
    agentGets: "Agent erhält",
    more: "+ {{number}} weitere",
    openTitle: "Was der Agent mit deiner nächsten Nachricht erhält",
    untitled: "Ohne Titel",
    pageAll: "diese Seite, vollständig",
    pagePart: "diese Seite, mehr bei Bedarf",
    pageAllDetail:
      "Ihr Titel, ihre Beschreibung und Eigenschaften, ihr ganzer Text und alles, was du auswählst.",
    pagePartDetail:
      "Ihr Titel, ihre Beschreibung und Eigenschaften, die ersten {{shown}} ihrer {{total}} Wörter und alles, was du auswählst. Den Rest liest er, wenn er ihn braucht.",
    pagesAbove_one: "die Seite, in der sie liegt",
    pagesAbove_other: "Seiten, in denen sie liegt",
    pagesAboveDetail_one:
      "Ihr Titel und ihre Beschreibung. Bevor er hier entwirft oder umschreibt, liest er diese Seite auch, wenn ihr Text sagen könnte, wie man hier schreibt.",
    pagesAboveDetail_other:
      "Ihre Titel und Beschreibungen. Bevor er hier entwirft oder umschreibt, liest er auch die, deren Text sagen könnte, wie man hier schreibt.",
    workspace: "Dein Workspace",
    workspaceMeta: "Anweisungen aus deinem Workspace",
    workspaceDetail:
      "Von den Admins deines Workspace unter Einstellungen › Agent festgelegt. Sie gehen mit jeder Nachricht mit und lassen sich deshalb nicht weglassen.",
    instructions: "Deine Anweisungen",
    instructionsMeta: "aus deinen Einstellungen",
    instructionsDetail:
      "Deine Anweisungen unter Einstellungen › Agent. Sie gehen mit all deinen Chats mit, und mit niemand anderes.",
    memory: "Dein Gedächtnis",
    memoryMeta: "was er über dich gespeichert hat",
    memoryDetail:
      "Was der Agent aus deinen früheren Chats gespeichert hat, etwa deinen Namen oder wie du gern schreibst.",
    yourPages: "Deine Seiten",
    yourPagesMeta: "nur Titel",
    yourPagesDetail:
      "Die Titel der Seiten, die du öffnen kannst, wie in deiner Seitenleiste, damit er eine Seite findet, die du nennst. Nicht ihr Text. In einem großen Workspace gehen nur die ersten mit.",
    yourPagesDetailPagesAboveLeftOut:
      "Die Titel der Seiten, die du öffnen kannst, wie in deiner Seitenleiste, damit er eine Seite findet, die du nennst. Nicht ihr Text. In einem großen Workspace gehen nur die ersten mit. Die Seiten, in denen sie liegt, fehlen darin ebenfalls.",
    pagesAboveLocked: "Seiten, in denen sie liegt",
    pagesAboveLockedMeta: "nicht gelesen: eine ist nicht für dich freigegeben",
    pagesAboveLockedDetail:
      "Jemand hat diese Seite für dich freigegeben, aber nicht die Seite, in der sie liegt. Deshalb kann der Agent diese Seite und alle Seiten darüber nicht lesen, auch nicht die Schreibregeln darauf. Damit sie mitgehen, bitte darum, dass diese Seite für dich freigegeben wird, oder füge die nötigen Regeln in deine Nachricht ein.",
    leaveOut: "Weglassen",
    leaveOutLabel: "{{name}} in diesem Chat weglassen",
    restore: "Wiederherstellen",
    restoreLabel: "{{name}} in diesem Chat wieder mitsenden",
    leftOut: "in diesem Chat weggelassen",
    leftOutCount: "· {{number}} weggelassen",
    pagesNotRead: "· ihre Seiten nicht gelesen",
    leaveOutFailed: "Konnte nicht ändern, was mit diesem Chat mitgeht",
  },
  "pt-BR": {
    agentGets: "O agente recebe",
    more: "+ {{number}} mais",
    openTitle: "O que o agente recebe com sua próxima mensagem",
    untitled: "Sem título",
    pageAll: "esta página, inteira",
    pagePart: "esta página, mais quando precisar",
    pageAllDetail:
      "O título, a Descrição e as propriedades, todo o texto e o que você selecionar.",
    pagePartDetail:
      "O título, a Descrição e as propriedades, as primeiras {{shown}} de suas {{total}} palavras e o que você selecionar. Ele lê o resto quando precisa.",
    pagesAbove_one: "a página em que ela está",
    pagesAbove_many: "as páginas em que ela está",
    pagesAbove_other: "as páginas em que ela está",
    pagesAboveDetail_one:
      "O título e a Descrição. Antes de redigir ou reescrever aqui, ele também lê essa página se o texto dela puder dizer como escrever aqui.",
    pagesAboveDetail_many:
      "Os títulos e as Descrições. Antes de redigir ou reescrever aqui, ele também lê as que puderem dizer como escrever aqui.",
    pagesAboveDetail_other:
      "Os títulos e as Descrições. Antes de redigir ou reescrever aqui, ele também lê as que puderem dizer como escrever aqui.",
    workspace: "Seu espaço de trabalho",
    workspaceMeta: "instruções do seu espaço de trabalho",
    workspaceDetail:
      "Definidas pelos administradores do seu espaço de trabalho em Configurações › Agente. Vão com cada mensagem, então não podem ficar de fora.",
    instructions: "Suas instruções",
    instructionsMeta: "das suas Configurações",
    instructionsDetail:
      "Suas instruções em Configurações › Agente. Vão com todos os seus chats, e com os de mais ninguém.",
    memory: "Sua memória",
    memoryMeta: "o que ele guardou sobre você",
    memoryDetail:
      "O que o agente guardou dos seus chats anteriores, como seu nome ou como você gosta de escrever.",
    yourPages: "Suas páginas",
    yourPagesMeta: "só os títulos",
    yourPagesDetail:
      "Os títulos das páginas que você pode abrir, como na sua barra lateral, para ele achar uma página que você citar. Não o texto delas. Num espaço de trabalho grande, só as primeiras vão.",
    yourPagesDetailPagesAboveLeftOut:
      "Os títulos das páginas que você pode abrir, como na sua barra lateral, para ele achar uma página que você citar. Não o texto delas. Num espaço de trabalho grande, só as primeiras vão. As páginas em que ela está também ficam fora dessa lista.",
    pagesAboveLocked: "Páginas em que ela está",
    pagesAboveLockedMeta: "não lidas: uma não foi compartilhada com você",
    pagesAboveLockedDetail:
      "Alguém compartilhou esta página com você, mas não a página em que ela está. Por isso o agente não consegue ler essa página nem nenhuma acima dela, incluindo as regras de escrita nelas. Para incluí-las, peça que compartilhem essa página com você ou cole na sua mensagem as regras de que precisa.",
    leaveOut: "Deixar de fora",
    leaveOutLabel: "Deixar {{name}} de fora deste chat",
    restore: "Restaurar",
    restoreLabel: "Incluir {{name}} de novo neste chat",
    leftOut: "fora deste chat",
    leftOutCount: "· {{number}} de fora",
    pagesNotRead: "· suas páginas não lidas",
    leaveOutFailed: "Não foi possível mudar o que vai com este chat",
  },
  "zh-CN": {
    agentGets: "智能体会收到",
    more: "另外 {{number}} 项",
    openTitle: "智能体会随你的下一条消息收到的内容",
    untitled: "无标题",
    pageAll: "此页面的全部内容",
    pagePart: "此页面，需要时读取更多",
    pageAllDetail: "它的标题、描述和属性、全部正文，以及你选中的内容。",
    pagePartDetail:
      "它的标题、描述和属性、全部 {{total}} 个词中的前 {{shown}} 个，以及你选中的内容。需要时它会读取其余部分。",
    pagesAbove_other: "它所在的页面",
    pagesAboveDetail_other:
      "这些页面的标题和描述。在这里起草或改写之前，它还会阅读其中可能说明这里该怎么写的页面。",
    workspace: "你的工作区",
    workspaceMeta: "来自你的工作区的指令",
    workspaceDetail:
      "由你的工作区管理员在“设置 › 智能体”中设定。它们会随每条消息一起发送，因此不能排除。",
    instructions: "你的指令",
    instructionsMeta: "来自你的设置",
    instructionsDetail:
      "你在“设置 › 智能体”中的指令。它们会随你的所有聊天一起发送，不会用于其他人。",
    memory: "你的记忆",
    memoryMeta: "它保存的关于你的信息",
    memoryDetail:
      "智能体从你之前的聊天中保存的信息，例如你的名字或你喜欢的写作方式。",
    yourPages: "你的页面",
    yourPagesMeta: "仅标题",
    yourPagesDetail:
      "你能打开的页面的标题，和侧边栏里一样，方便它找到你提到的页面。不含正文。工作区很大时，只发送前面的一部分。",
    yourPagesDetailPagesAboveLeftOut:
      "你能打开的页面的标题，和侧边栏里一样，方便它找到你提到的页面。不含正文。工作区很大时，只发送前面的一部分。它所在的页面也不在其中。",
    pagesAboveLocked: "它所在的页面",
    pagesAboveLockedMeta: "未读取：其中一个页面未与你共享",
    pagesAboveLockedDetail:
      "有人与你共享了此页面，但没有共享它所在的页面。因此智能体无法读取那个页面及其上方的任何页面，包括其中的写作规则。如需包含它们，请请求对方与你共享那个页面，或把你需要的规则粘贴到消息中。",
    leaveOut: "排除",
    leaveOutLabel: "在此聊天中排除{{name}}",
    restore: "恢复",
    restoreLabel: "在此聊天中恢复{{name}}",
    leftOut: "已从此聊天中排除",
    leftOutCount: "· 已排除 {{number}} 项",
    pagesNotRead: "· 未读取其所在页面",
    leaveOutFailed: "无法更改随此聊天发送的内容",
  },
  "zh-TW": {
    agentGets: "代理程式會收到",
    more: "另外 {{number}} 項",
    openTitle: "代理程式會隨你的下一則訊息收到的內容",
    untitled: "未命名",
    pageAll: "此頁面的全部內容",
    pagePart: "此頁面，需要時讀取更多",
    pageAllDetail: "它的標題、描述和屬性、全部內文，以及你選取的內容。",
    pagePartDetail:
      "它的標題、描述和屬性、全部 {{total}} 個字詞中的前 {{shown}} 個，以及你選取的內容。需要時它會讀取其餘部分。",
    pagesAbove_other: "它所在的頁面",
    pagesAboveDetail_other:
      "這些頁面的標題和描述。在這裡起草或改寫之前，它也會閱讀其中可能說明這裡該怎麼寫的頁面。",
    workspace: "你的工作區",
    workspaceMeta: "來自你的工作區的指示",
    workspaceDetail:
      "由你的工作區管理員在「設定 › 代理程式」中設定。它們會隨每則訊息一起送出，因此無法排除。",
    instructions: "你的指示",
    instructionsMeta: "來自你的設定",
    instructionsDetail:
      "你在「設定 › 代理程式」中的指示。它們會隨你的所有聊天一起送出，不會用於其他人。",
    memory: "你的記憶",
    memoryMeta: "它儲存的關於你的資訊",
    memoryDetail:
      "代理程式從你先前的聊天中儲存的資訊，例如你的名字或你喜歡的寫作方式。",
    yourPages: "你的頁面",
    yourPagesMeta: "僅標題",
    yourPagesDetail:
      "你能開啟的頁面的標題，和側邊欄裡一樣，方便它找到你提到的頁面。不含內文。工作區很大時，只傳送前面的一部分。",
    yourPagesDetailPagesAboveLeftOut:
      "你能開啟的頁面的標題，和側邊欄裡一樣，方便它找到你提到的頁面。不含內文。工作區很大時，只傳送前面的一部分。它所在的頁面也不在其中。",
    pagesAboveLocked: "它所在的頁面",
    pagesAboveLockedMeta: "未讀取：其中一個頁面未與你共用",
    pagesAboveLockedDetail:
      "有人與你共用了此頁面，但沒有共用它所在的頁面。因此代理程式無法讀取那個頁面及其上方的任何頁面，包括其中的寫作規則。如需納入它們，請請對方與你共用那個頁面，或把你需要的規則貼到訊息中。",
    leaveOut: "排除",
    leaveOutLabel: "在此聊天中排除{{name}}",
    restore: "還原",
    restoreLabel: "在此聊天中還原{{name}}",
    leftOut: "已從此聊天中排除",
    leftOutCount: "· 已排除 {{number}} 項",
    pagesNotRead: "· 未讀取其所在頁面",
    leaveOutFailed: "無法變更隨此聊天送出的內容",
  },
  "ja-JP": {
    agentGets: "エージェントが受け取るもの",
    more: "ほか {{number}} 件",
    openTitle: "次のメッセージと一緒にエージェントが受け取るもの",
    untitled: "無題",
    pageAll: "このページ、全文",
    pagePart: "このページ、必要に応じて続きも",
    pageAllDetail:
      "タイトル、説明、プロパティ、本文すべて、そして選択した内容。",
    pagePartDetail:
      "タイトル、説明、プロパティ、全 {{total}} 語のうち最初の {{shown}} 語、そして選択した内容。残りは必要なときに読みます。",
    pagesAbove_other: "このページを含むページ",
    pagesAboveDetail_other:
      "それらのタイトルと説明。ここで下書きや書き直しをする前に、ここでの書き方が書かれていそうなページも読みます。",
    workspace: "あなたのワークスペース",
    workspaceMeta: "ワークスペースの指示",
    workspaceDetail:
      "ワークスペースの管理者が［設定 › エージェント］で設定したものです。すべてのメッセージと一緒に送られるため、除外できません。",
    instructions: "あなたの指示",
    instructionsMeta: "設定から",
    instructionsDetail:
      "［設定 › エージェント］にあるあなたの指示です。あなたのすべてのチャットに送られ、ほかの人のチャットには送られません。",
    memory: "あなたのメモリー",
    memoryMeta: "あなたについて保存した内容",
    memoryDetail:
      "エージェントが以前のチャットから保存した内容です。たとえば、あなたの名前や好みの書き方など。",
    yourPages: "あなたのページ",
    yourPagesMeta: "タイトルのみ",
    yourPagesDetail:
      "あなたが開けるページのタイトルです（サイドバーと同じ）。名前を挙げたページを見つけるためのもので、本文は含みません。大きなワークスペースでは、最初のほうのページだけが送られます。",
    yourPagesDetailPagesAboveLeftOut:
      "あなたが開けるページのタイトルです（サイドバーと同じ）。名前を挙げたページを見つけるためのもので、本文は含みません。大きなワークスペースでは、最初のほうのページだけが送られます。このページを含むページも、ここから除かれます。",
    pagesAboveLocked: "このページがあるページ",
    pagesAboveLockedMeta: "未読：共有されていないページがあります",
    pagesAboveLockedDetail:
      "このページはあなたに共有されていますが、このページがあるページは共有されていません。そのため、エージェントはそのページとその上のページを読めず、そこにある書き方のルールも読めません。含めるには、そのページを共有してもらうか、必要なルールをメッセージに貼り付けてください。",
    leaveOut: "除外",
    leaveOutLabel: "このチャットで{{name}}を除外",
    restore: "元に戻す",
    restoreLabel: "このチャットで{{name}}を元に戻す",
    leftOut: "このチャットでは除外",
    leftOutCount: "· {{number}}件を除外",
    pagesNotRead: "· 上のページは未読",
    leaveOutFailed: "このチャットで送る内容を変更できませんでした",
  },
  "ko-KR": {
    agentGets: "에이전트가 받는 것",
    more: "외 {{number}}개",
    openTitle: "다음 메시지와 함께 에이전트가 받는 것",
    untitled: "제목 없음",
    pageAll: "이 페이지, 전체",
    pagePart: "이 페이지, 필요할 때 더",
    pageAllDetail: "제목, 설명, 속성, 본문 전체, 그리고 선택한 내용.",
    pagePartDetail:
      "제목, 설명, 속성, 전체 {{total}}단어 중 처음 {{shown}}단어, 그리고 선택한 내용. 나머지는 필요할 때 읽습니다.",
    pagesAbove_other: "이 페이지가 속한 페이지",
    pagesAboveDetail_other:
      "그 페이지들의 제목과 설명. 여기서 초안을 쓰거나 다시 쓰기 전에, 여기서 어떻게 써야 하는지 알려 줄 수 있는 페이지도 읽습니다.",
    workspace: "내 워크스페이스",
    workspaceMeta: "워크스페이스의 지침",
    workspaceDetail:
      "워크스페이스 관리자가 설정 › 에이전트에서 정한 지침입니다. 모든 메시지와 함께 전송되므로 제외할 수 없습니다.",
    instructions: "내 지침",
    instructionsMeta: "내 설정에서",
    instructionsDetail:
      "설정 › 에이전트에 있는 내 지침입니다. 내 모든 채팅에 함께 전송되고, 다른 사람의 채팅에는 전송되지 않습니다.",
    memory: "내 메모리",
    memoryMeta: "나에 대해 저장한 내용",
    memoryDetail:
      "에이전트가 이전 채팅에서 저장한 내용입니다. 예를 들어 이름이나 선호하는 글쓰기 방식 등입니다.",
    yourPages: "내 페이지",
    yourPagesMeta: "제목만",
    yourPagesDetail:
      "열 수 있는 페이지의 제목으로, 사이드바와 같습니다. 이름을 말한 페이지를 찾는 데 씁니다. 본문은 포함하지 않습니다. 워크스페이스가 크면 앞쪽 페이지만 보냅니다.",
    yourPagesDetailPagesAboveLeftOut:
      "열 수 있는 페이지의 제목으로, 사이드바와 같습니다. 이름을 말한 페이지를 찾는 데 씁니다. 본문은 포함하지 않습니다. 워크스페이스가 크면 앞쪽 페이지만 보냅니다. 이 페이지가 속한 페이지도 여기서 빠집니다.",
    pagesAboveLocked: "이 페이지가 속한 페이지",
    pagesAboveLockedMeta: "읽지 않음: 공유되지 않은 페이지가 있음",
    pagesAboveLockedDetail:
      "누군가 이 페이지를 공유했지만 이 페이지가 속한 페이지는 공유하지 않았습니다. 그래서 에이전트는 그 페이지와 그 위의 어떤 페이지도 읽을 수 없으며, 거기에 있는 글쓰기 규칙도 읽을 수 없습니다. 포함하려면 그 페이지를 공유해 달라고 요청하거나 필요한 규칙을 메시지에 붙여 넣으세요.",
    leaveOut: "제외",
    leaveOutLabel: "이 채팅에서 {{name}} 제외",
    restore: "복원",
    restoreLabel: "이 채팅에 {{name}} 다시 포함",
    leftOut: "이 채팅에서 제외됨",
    leftOutCount: "· {{number}}개 제외됨",
    pagesNotRead: "· 상위 페이지 읽지 않음",
    leaveOutFailed: "이 채팅에 함께 보낼 내용을 바꾸지 못했습니다",
  },
  "hi-IN": {
    agentGets: "एजेंट को मिलता है",
    more: "+ {{number}} और",
    openTitle: "आपके अगले संदेश के साथ एजेंट को क्या मिलता है",
    untitled: "बिना शीर्षक",
    pageAll: "यह पेज, पूरा",
    pagePart: "यह पेज, ज़रूरत पर और",
    pageAllDetail:
      "इसका शीर्षक, विवरण और प्रॉपर्टी, इसका पूरा टेक्स्ट, और जो भी आप चुनें।",
    pagePartDetail:
      "इसका शीर्षक, विवरण और प्रॉपर्टी, इसके {{total}} शब्दों में से पहले {{shown}}, और जो भी आप चुनें। बाकी यह ज़रूरत पड़ने पर पढ़ता है।",
    pagesAbove_one: "वह पेज जिसमें यह है",
    pagesAbove_other: "वे पेज जिनमें यह है",
    pagesAboveDetail_one:
      "उसका शीर्षक और विवरण। यहाँ ड्राफ़्ट करने या दोबारा लिखने से पहले, अगर उस पेज का टेक्स्ट बता सकता है कि यहाँ कैसे लिखना है, तो यह उसे भी पढ़ता है।",
    pagesAboveDetail_other:
      "उनके शीर्षक और विवरण। यहाँ ड्राफ़्ट करने या दोबारा लिखने से पहले, यह उन पेजों को भी पढ़ता है जिनका टेक्स्ट बता सकता है कि यहाँ कैसे लिखना है।",
    workspace: "आपका वर्कस्पेस",
    workspaceMeta: "आपके वर्कस्पेस के निर्देश",
    workspaceDetail:
      "आपके वर्कस्पेस के एडमिन ने सेटिंग › एजेंट में तय किए हैं। ये हर संदेश के साथ जाते हैं, इसलिए इन्हें छोड़ा नहीं जा सकता।",
    instructions: "आपके निर्देश",
    instructionsMeta: "आपकी सेटिंग से",
    instructionsDetail:
      "सेटिंग › एजेंट में आपके निर्देश। ये आपकी सभी चैट के साथ जाते हैं, किसी और की चैट के साथ नहीं।",
    memory: "आपकी मेमोरी",
    memoryMeta: "इसने आपके बारे में क्या सहेजा है",
    memoryDetail:
      "एजेंट ने आपकी पिछली चैट से जो सहेजा है, जैसे आपका नाम या आपको कैसे लिखना पसंद है।",
    yourPages: "आपके पेज",
    yourPagesMeta: "सिर्फ़ शीर्षक",
    yourPagesDetail:
      "उन पेजों के शीर्षक जिन्हें आप खोल सकते हैं, जैसे आपके साइडबार में, ताकि आप जिस पेज का नाम लें उसे यह ढूँढ सके। उनका टेक्स्ट नहीं। बड़े वर्कस्पेस में, सिर्फ़ पहले वाले जाते हैं।",
    yourPagesDetailPagesAboveLeftOut:
      "उन पेजों के शीर्षक जिन्हें आप खोल सकते हैं, जैसे आपके साइडबार में, ताकि आप जिस पेज का नाम लें उसे यह ढूँढ सके। उनका टेक्स्ट नहीं। बड़े वर्कस्पेस में, सिर्फ़ पहले वाले जाते हैं। जिन पेजों में यह है, वे भी इसमें शामिल नहीं हैं।",
    pagesAboveLocked: "जिन पेजों में यह है",
    pagesAboveLockedMeta: "नहीं पढ़े गए: एक आपके साथ शेयर नहीं है",
    pagesAboveLockedDetail:
      "किसी ने यह पेज आपके साथ शेयर किया है, लेकिन वह पेज नहीं जिसमें यह है। इसलिए एजेंट न वह पेज पढ़ सकता है, न उसके ऊपर का कोई पेज, उन पर लिखे नियम भी नहीं। इन्हें शामिल करने के लिए वह पेज अपने साथ शेयर करने को कहें, या ज़रूरी नियम अपने संदेश में पेस्ट करें।",
    leaveOut: "छोड़ें",
    leaveOutLabel: "इस चैट में {{name}} को छोड़ें",
    restore: "वापस लाएँ",
    restoreLabel: "इस चैट में {{name}} को वापस लाएँ",
    leftOut: "इस चैट में छोड़ा गया",
    leftOutCount: "· {{number}} छोड़े गए",
    pagesNotRead: "· इसके पेज नहीं पढ़े गए",
    leaveOutFailed: "इस चैट के साथ जाने वाली चीज़ें बदली नहीं जा सकीं",
  },
  "ar-SA": {
    agentGets: "يتلقى الوكيل",
    more: "+ {{number}} أخرى",
    openTitle: "ما يتلقاه الوكيل مع رسالتك التالية",
    untitled: "بلا عنوان",
    pageAll: "هذه الصفحة كاملة",
    pagePart: "هذه الصفحة، والمزيد عند الحاجة",
    pageAllDetail: "عنوانها ووصفها وخصائصها، ونصها كله، وأي شيء تحدده.",
    pagePartDetail:
      "عنوانها ووصفها وخصائصها، وأول {{shown}} من كلماتها البالغة {{total}}، وأي شيء تحدده. ويقرأ الباقي عندما يحتاج إليه.",
    pagesAbove_zero: "الصفحات التي تضمها",
    pagesAbove_one: "الصفحة التي تضمها",
    pagesAbove_two: "الصفحتان اللتان تضمانها",
    pagesAbove_few: "الصفحات التي تضمها",
    pagesAbove_many: "الصفحات التي تضمها",
    pagesAbove_other: "الصفحات التي تضمها",
    pagesAboveDetail_zero:
      "عناوينها وأوصافها. وقبل أن يكتب مسودة أو يعيد الكتابة هنا، يقرأ أيضًا الصفحات التي قد يوضح نصها كيفية الكتابة هنا.",
    pagesAboveDetail_one:
      "عنوانها ووصفها. وقبل أن يكتب مسودة أو يعيد الكتابة هنا، يقرأ تلك الصفحة أيضًا إذا كان نصها قد يوضح كيفية الكتابة هنا.",
    pagesAboveDetail_two:
      "عنواناهما ووصفاهما. وقبل أن يكتب مسودة أو يعيد الكتابة هنا، يقرأ أيضًا ما قد يوضح نصه كيفية الكتابة هنا.",
    pagesAboveDetail_few:
      "عناوينها وأوصافها. وقبل أن يكتب مسودة أو يعيد الكتابة هنا، يقرأ أيضًا الصفحات التي قد يوضح نصها كيفية الكتابة هنا.",
    pagesAboveDetail_many:
      "عناوينها وأوصافها. وقبل أن يكتب مسودة أو يعيد الكتابة هنا، يقرأ أيضًا الصفحات التي قد يوضح نصها كيفية الكتابة هنا.",
    pagesAboveDetail_other:
      "عناوينها وأوصافها. وقبل أن يكتب مسودة أو يعيد الكتابة هنا، يقرأ أيضًا الصفحات التي قد يوضح نصها كيفية الكتابة هنا.",
    workspace: "مساحة عملك",
    workspaceMeta: "تعليمات من مساحة عملك",
    workspaceDetail:
      "يضبطها مشرفو مساحة عملك في الإعدادات › الوكيل. وتُرسل مع كل رسالة، لذا لا يمكن استبعادها.",
    instructions: "تعليماتك",
    instructionsMeta: "من إعداداتك",
    instructionsDetail:
      "تعليماتك في الإعدادات › الوكيل. تُرسل مع كل محادثاتك، ولا تُرسل مع محادثات أي شخص آخر.",
    memory: "ذاكرتك",
    memoryMeta: "ما حفظه عنك",
    memoryDetail:
      "ما حفظه الوكيل من محادثاتك السابقة، مثل اسمك أو الطريقة التي تحب أن تكتب بها.",
    yourPages: "صفحاتك",
    yourPagesMeta: "العناوين فقط",
    yourPagesDetail:
      "عناوين الصفحات التي يمكنك فتحها، كما في الشريط الجانبي، ليجد الصفحة التي تذكرها. لا نصوصها. في مساحة عمل كبيرة، تُرسل الأولى منها فقط.",
    yourPagesDetailPagesAboveLeftOut:
      "عناوين الصفحات التي يمكنك فتحها، كما في الشريط الجانبي، ليجد الصفحة التي تذكرها. لا نصوصها. في مساحة عمل كبيرة، تُرسل الأولى منها فقط. والصفحات التي تضمها مستبعدة منها أيضًا.",
    pagesAboveLocked: "الصفحات التي تقع فيها",
    pagesAboveLockedMeta: "لم تُقرأ: إحداها غير مشتركة معك",
    pagesAboveLockedDetail:
      "شارك أحدهم هذه الصفحة معك، لكنه لم يشارك الصفحة التي تقع فيها. لذلك لا يستطيع الوكيل قراءة تلك الصفحة ولا أي صفحة فوقها، بما في ذلك قواعد الكتابة فيها. لتضمينها، اطلب مشاركة تلك الصفحة معك، أو الصق القواعد التي تحتاجها في رسالتك.",
    leaveOut: "استبعاد",
    leaveOutLabel: "استبعاد {{name}} من هذه المحادثة",
    restore: "استعادة",
    restoreLabel: "إعادة {{name}} إلى هذه المحادثة",
    leftOut: "مستبعد من هذه المحادثة",
    leftOutCount: "· المستبعد: {{number}}",
    pagesNotRead: "· صفحاتها لم تُقرأ",
    leaveOutFailed: "تعذّر تغيير ما يُرسل مع هذه المحادثة",
  },
};

export const agentContextMessagesByLocale: Record<
  BuiltinLocaleCode,
  AgentContextMessages
> = {
  "en-US": en,
  ...translations,
};
