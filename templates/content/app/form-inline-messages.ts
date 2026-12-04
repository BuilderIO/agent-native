import type { BuiltinLocaleCode } from "@agent-native/core/client/i18n";

const en = {
  alreadyOnPage: "This form is already on this page.",
  anonymous: "anonymous",
  answersViewName: "{{form}} answers",
  editForm: "Edit form",
  goToForm: "Go to the form",
  linkInvalid: "That isn't a form's link.",
  linkLabel: "Form link",
  linkPlaceholder: "Paste the form's link",
  linkReplaced: "This form's link was replaced, so this page can't show it.",
  linkReplacedDetail:
    "Copy the new link from Share form and paste it into this block's settings.",
  onFormPage: "A form can't be shown inside a form's page.",
  removedForm: "Removed form",
  seeAnswers: "See answers",
  seeAnswersFailed: "Couldn't open this form's answers.",
  unavailableHere: "This form isn't available here.",
};

type FormInlineMessages = Record<keyof typeof en, string>;

const translations: Record<
  Exclude<BuiltinLocaleCode, "en-US">,
  FormInlineMessages
> = {
  "es-ES": {
    alreadyOnPage: "Este formulario ya está en esta página.",
    anonymous: "anónimo",
    answersViewName: "Respuestas de {{form}}",
    editForm: "Editar formulario",
    goToForm: "Ir al formulario",
    linkInvalid: "Eso no es el enlace de un formulario.",
    linkLabel: "Enlace del formulario",
    linkPlaceholder: "Pega el enlace del formulario",
    linkReplaced:
      "Se reemplazó el enlace de este formulario, así que esta página no puede mostrarlo.",
    linkReplacedDetail:
      "Copia el enlace nuevo en Compartir formulario y pégalo en los ajustes de este bloque.",
    onFormPage:
      "Un formulario no puede mostrarse dentro de la página de un formulario.",
    removedForm: "Formulario eliminado",
    seeAnswers: "Ver respuestas",
    seeAnswersFailed: "No se pudieron abrir las respuestas de este formulario.",
    unavailableHere: "Este formulario no está disponible aquí.",
  },
  "fr-FR": {
    alreadyOnPage: "Ce formulaire est déjà sur cette page.",
    anonymous: "anonyme",
    answersViewName: "Réponses à {{form}}",
    editForm: "Modifier le formulaire",
    goToForm: "Aller au formulaire",
    linkInvalid: "Ce n'est pas le lien d'un formulaire.",
    linkLabel: "Lien du formulaire",
    linkPlaceholder: "Collez le lien du formulaire",
    linkReplaced:
      "Le lien de ce formulaire a été remplacé, cette page ne peut donc pas l'afficher.",
    linkReplacedDetail:
      "Copiez le nouveau lien depuis Partager le formulaire et collez-le dans les réglages de ce bloc.",
    onFormPage:
      "Un formulaire ne peut pas s'afficher dans la page d'un formulaire.",
    removedForm: "Formulaire supprimé",
    seeAnswers: "Voir les réponses",
    seeAnswersFailed: "Impossible d'ouvrir les réponses de ce formulaire.",
    unavailableHere: "Ce formulaire n'est pas disponible ici.",
  },
  "de-DE": {
    alreadyOnPage: "Dieses Formular ist bereits auf dieser Seite.",
    anonymous: "anonym",
    answersViewName: "Antworten auf {{form}}",
    editForm: "Formular bearbeiten",
    goToForm: "Zum Formular",
    linkInvalid: "Das ist kein Formularlink.",
    linkLabel: "Formularlink",
    linkPlaceholder: "Link des Formulars einfügen",
    linkReplaced:
      "Der Link dieses Formulars wurde ersetzt, deshalb kann diese Seite es nicht zeigen.",
    linkReplacedDetail:
      "Kopiere den neuen Link unter „Formular teilen“ und füge ihn in die Einstellungen dieses Blocks ein.",
    onFormPage:
      "Ein Formular kann nicht auf der Seite eines Formulars angezeigt werden.",
    removedForm: "Entferntes Formular",
    seeAnswers: "Antworten ansehen",
    seeAnswersFailed:
      "Die Antworten dieses Formulars konnten nicht geöffnet werden.",
    unavailableHere: "Dieses Formular ist hier nicht verfügbar.",
  },
  "pt-BR": {
    alreadyOnPage: "Este formulário já está nesta página.",
    anonymous: "anônimo",
    answersViewName: "Respostas de {{form}}",
    editForm: "Editar formulário",
    goToForm: "Ir para o formulário",
    linkInvalid: "Isso não é o link de um formulário.",
    linkLabel: "Link do formulário",
    linkPlaceholder: "Cole o link do formulário",
    linkReplaced:
      "O link deste formulário foi substituído, então esta página não pode mostrá-lo.",
    linkReplacedDetail:
      "Copie o novo link em Compartilhar formulário e cole-o nas configurações deste bloco.",
    onFormPage:
      "Um formulário não pode ser mostrado dentro da página de um formulário.",
    removedForm: "Formulário removido",
    seeAnswers: "Ver respostas",
    seeAnswersFailed: "Não foi possível abrir as respostas deste formulário.",
    unavailableHere: "Este formulário não está disponível aqui.",
  },
  "zh-CN": {
    alreadyOnPage: "此表单已在本页面中。",
    anonymous: "匿名",
    answersViewName: "{{form}} 的回答",
    editForm: "编辑表单",
    goToForm: "前往表单",
    linkInvalid: "这不是表单链接。",
    linkLabel: "表单链接",
    linkPlaceholder: "粘贴表单链接",
    linkReplaced: "此表单的链接已被替换，因此此页面无法显示它。",
    linkReplacedDetail: "从“分享表单”复制新链接，并粘贴到此块的设置中。",
    onFormPage: "表单不能显示在表单页面内。",
    removedForm: "已删除的表单",
    seeAnswers: "查看回答",
    seeAnswersFailed: "无法打开此表单的回答。",
    unavailableHere: "此表单在这里不可用。",
  },
  "zh-TW": {
    alreadyOnPage: "此表單已在本頁面中。",
    anonymous: "匿名",
    answersViewName: "{{form}} 的回答",
    editForm: "編輯表單",
    goToForm: "前往表單",
    linkInvalid: "這不是表單連結。",
    linkLabel: "表單連結",
    linkPlaceholder: "貼上表單連結",
    linkReplaced: "此表單的連結已被取代，因此此頁面無法顯示它。",
    linkReplacedDetail: "從「分享表單」複製新連結，並貼到此區塊的設定中。",
    onFormPage: "表單不能顯示在表單頁面內。",
    removedForm: "已移除的表單",
    seeAnswers: "查看回答",
    seeAnswersFailed: "無法開啟此表單的回答。",
    unavailableHere: "此表單在這裡無法使用。",
  },
  "ja-JP": {
    alreadyOnPage: "このフォームはすでにこのページにあります。",
    anonymous: "匿名",
    answersViewName: "{{form}} の回答",
    editForm: "フォームを編集",
    goToForm: "フォームへ移動",
    linkInvalid: "フォームのリンクではありません。",
    linkLabel: "フォームのリンク",
    linkPlaceholder: "フォームのリンクを貼り付け",
    linkReplaced:
      "このフォームのリンクが置き換えられたため、このページには表示できません。",
    linkReplacedDetail:
      "「フォームを共有」から新しいリンクをコピーし、このブロックの設定に貼り付けてください。",
    onFormPage: "フォームのページの中にフォームは表示できません。",
    removedForm: "削除されたフォーム",
    seeAnswers: "回答を見る",
    seeAnswersFailed: "このフォームの回答を開けませんでした。",
    unavailableHere: "このフォームはここでは利用できません。",
  },
  "ko-KR": {
    alreadyOnPage: "이 양식은 이미 이 페이지에 있습니다.",
    anonymous: "익명",
    answersViewName: "{{form}} 응답",
    editForm: "양식 편집",
    goToForm: "양식으로 이동",
    linkInvalid: "양식 링크가 아닙니다.",
    linkLabel: "양식 링크",
    linkPlaceholder: "양식 링크 붙여넣기",
    linkReplaced:
      "이 양식의 링크가 바뀌어 이 페이지에서 양식을 표시할 수 없습니다.",
    linkReplacedDetail:
      "양식 공유에서 새 링크를 복사해 이 블록의 설정에 붙여넣으세요.",
    onFormPage: "양식은 양식 페이지 안에 표시할 수 없습니다.",
    removedForm: "삭제된 양식",
    seeAnswers: "응답 보기",
    seeAnswersFailed: "이 양식의 응답을 열 수 없습니다.",
    unavailableHere: "이 양식은 여기에서 사용할 수 없습니다.",
  },
  "hi-IN": {
    alreadyOnPage: "यह फ़ॉर्म इस पेज पर पहले से है।",
    anonymous: "गुमनाम",
    answersViewName: "{{form}} के जवाब",
    editForm: "फ़ॉर्म संपादित करें",
    goToForm: "फ़ॉर्म पर जाएं",
    linkInvalid: "यह किसी फ़ॉर्म का लिंक नहीं है।",
    linkLabel: "फ़ॉर्म लिंक",
    linkPlaceholder: "फ़ॉर्म का लिंक चिपकाएँ",
    linkReplaced:
      "इस फ़ॉर्म का लिंक बदल दिया गया है, इसलिए यह पेज इसे नहीं दिखा सकता।",
    linkReplacedDetail:
      "फ़ॉर्म साझा करें से नया लिंक कॉपी करें और इसे इस ब्लॉक की सेटिंग में चिपकाएँ।",
    onFormPage: "किसी फ़ॉर्म के पेज के अंदर फ़ॉर्म नहीं दिखाया जा सकता।",
    removedForm: "हटाया गया फ़ॉर्म",
    seeAnswers: "जवाब देखें",
    seeAnswersFailed: "इस फ़ॉर्म के जवाब नहीं खुल सके।",
    unavailableHere: "यह फ़ॉर्म यहाँ उपलब्ध नहीं है।",
  },
  "ar-SA": {
    alreadyOnPage: "هذا النموذج موجود بالفعل في هذه الصفحة.",
    anonymous: "مجهول",
    answersViewName: "إجابات {{form}}",
    editForm: "تعديل النموذج",
    goToForm: "الانتقال إلى النموذج",
    linkInvalid: "هذا ليس رابط نموذج.",
    linkLabel: "رابط النموذج",
    linkPlaceholder: "الصق رابط النموذج",
    linkReplaced: "استُبدل رابط هذا النموذج، لذا لا يمكن لهذه الصفحة عرضه.",
    linkReplacedDetail:
      "انسخ الرابط الجديد من «مشاركة النموذج» والصقه في إعدادات هذه الكتلة.",
    onFormPage: "لا يمكن عرض نموذج داخل صفحة نموذج.",
    removedForm: "نموذج محذوف",
    seeAnswers: "عرض الإجابات",
    seeAnswersFailed: "تعذّر فتح إجابات هذا النموذج.",
    unavailableHere: "هذا النموذج غير متاح هنا.",
  },
};

export const formInlineMessagesByLocale: Record<
  BuiltinLocaleCode,
  FormInlineMessages
> = {
  "en-US": en,
  ...translations,
};
