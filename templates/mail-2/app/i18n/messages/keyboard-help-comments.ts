const conversationComments = {
  "en-US": {
    comment: "Comment",
    commentEmojiReaction: "Comment Emoji Reaction",
    deleteComment: "Delete Comment",
  },
  "ar-SA": {
    comment: "تعليق",
    commentEmojiReaction: "تفاعل برمز تعبيري على التعليق",
    deleteComment: "حذف التعليق",
  },
  "de-DE": {
    comment: "Kommentieren",
    commentEmojiReaction: "Emoji-Reaktion auf Kommentar",
    deleteComment: "Kommentar löschen",
  },
  "es-ES": {
    comment: "Comentar",
    commentEmojiReaction: "Reacción con emoji al comentario",
    deleteComment: "Eliminar comentario",
  },
  "fr-FR": {
    comment: "Commenter",
    commentEmojiReaction: "Réaction emoji au commentaire",
    deleteComment: "Supprimer le commentaire",
  },
  "hi-IN": {
    comment: "टिप्पणी करें",
    commentEmojiReaction: "टिप्पणी पर इमोजी प्रतिक्रिया",
    deleteComment: "टिप्पणी मिटाएँ",
  },
  "ja-JP": {
    comment: "コメント",
    commentEmojiReaction: "コメントに絵文字でリアクション",
    deleteComment: "コメントを削除",
  },
  "ko-KR": {
    comment: "댓글",
    commentEmojiReaction: "댓글 이모지 반응",
    deleteComment: "댓글 삭제",
  },
  "pt-BR": {
    comment: "Comentar",
    commentEmojiReaction: "Reação com emoji ao comentário",
    deleteComment: "Excluir comentário",
  },
  "zh-CN": {
    comment: "评论",
    commentEmojiReaction: "评论表情回应",
    deleteComment: "删除评论",
  },
  "zh-TW": {
    comment: "留言",
    commentEmojiReaction: "留言表情回應",
    deleteComment: "刪除留言",
  },
};

export function withKeyboardHelpComments<
  T extends { mail: { keyboardHelp: object } },
>(messages: T, locale: keyof typeof conversationComments) {
  return {
    ...messages,
    mail: {
      ...messages.mail,
      keyboardHelp: {
        ...messages.mail.keyboardHelp,
        conversationComments: conversationComments[locale],
      },
    },
  };
}
