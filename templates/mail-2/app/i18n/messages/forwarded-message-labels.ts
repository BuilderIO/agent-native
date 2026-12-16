export type ForwardedMessageLabels = {
  marker: string;
  from: string;
  date: string;
  subject: string;
  to: string;
  cc: string;
  at: string;
  attribution: string;
};

const EN_US_LABELS: ForwardedMessageLabels = {
  marker: "---------- Forwarded message ----------",
  from: "From",
  date: "Date",
  subject: "Subject",
  to: "To",
  cc: "Cc",
  at: "at",
  attribution: "On {date}, {sender} wrote:",
};

const forwardedMessageLabels: Record<string, ForwardedMessageLabels> = {
  "en-US": EN_US_LABELS,
  "ar-SA": {
    marker: "---------- رسالة مُعاد توجيهها ----------",
    from: "من",
    date: "التاريخ",
    subject: "الموضوع",
    to: "إلى",
    cc: "نسخة",
    at: "",
    attribution: "في {date}، كتب {sender}:",
  },
  "de-DE": {
    marker: "---------- Weitergeleitete Nachricht ----------",
    from: "Von",
    date: "Datum",
    subject: "Betreff",
    to: "An",
    cc: "Cc",
    at: "um",
    attribution: "Am {date} schrieb {sender}:",
  },
  "es-ES": {
    marker: "---------- Mensaje reenviado ----------",
    from: "De",
    date: "Fecha",
    subject: "Asunto",
    to: "Para",
    cc: "Cc",
    at: "a las",
    attribution: "El {date}, {sender} escribió:",
  },
  "fr-FR": {
    marker: "---------- Message transféré ----------",
    from: "De",
    date: "Date",
    subject: "Objet",
    to: "À",
    cc: "Cc",
    at: "à",
    attribution: "Le {date}, {sender} a écrit:",
  },
  "hi-IN": {
    marker: "---------- अग्रेषित संदेश ----------",
    from: "प्रेषक",
    date: "दिनांक",
    subject: "विषय",
    to: "प्रति",
    cc: "प्रतिलिपि",
    at: "",
    attribution: "{date} को {sender} ने लिखा:",
  },
  "ja-JP": {
    marker: "---------- 転送されたメッセージ ----------",
    from: "差出人",
    date: "日付",
    subject: "件名",
    to: "宛先",
    cc: "Cc",
    at: "",
    attribution: "{date} {sender}:",
  },
  "ko-KR": {
    marker: "---------- 전달된 메시지 ----------",
    from: "보낸사람",
    date: "날짜",
    subject: "제목",
    to: "받는사람",
    cc: "참조",
    at: "",
    attribution: "{date}에 {sender} 님이 작성:",
  },
  "pt-BR": {
    marker: "---------- Mensagem encaminhada ----------",
    from: "De",
    date: "Data",
    subject: "Assunto",
    to: "Para",
    cc: "Cc",
    at: "às",
    attribution: "Em {date}, {sender} escreveu:",
  },
  "zh-CN": {
    marker: "---------- 转发邮件 ----------",
    from: "发件人",
    date: "日期",
    subject: "主题",
    to: "收件人",
    cc: "抄送",
    at: "",
    attribution: "{sender} 于 {date} 写道：",
  },
  "zh-TW": {
    marker: "---------- 轉寄郵件 ----------",
    from: "寄件者",
    date: "日期",
    subject: "主旨",
    to: "收件者",
    cc: "副本",
    at: "",
    attribution: "{sender} 於 {date} 寫道：",
  },
};

export function forwardedMessageLabelsFor(
  locale: string,
): ForwardedMessageLabels {
  return forwardedMessageLabels[locale] ?? EN_US_LABELS;
}

export function isForwardedMessageMarker(line: string): boolean {
  const value = line.trim();
  return Object.values(forwardedMessageLabels).some(
    (labels) => labels.marker === value,
  );
}

export function isLocalizedReplyAttribution(line: string): boolean {
  const value = line.trim();
  if (!/\p{Nd}/u.test(value) || !/<[^<>\s]+@[^<>\s]+>/.test(value))
    return false;
  return Object.values(forwardedMessageLabels).some(({ attribution }) => {
    const [head = "", ...rest] = attribution.split(/\{date\}|\{sender\}/);
    const tail = rest.pop() ?? "";
    if (!value.startsWith(head) || !value.endsWith(tail)) return false;
    let cursor = head.length;
    for (const part of rest) {
      const index = value.indexOf(part, cursor + 1);
      if (index < 0) return false;
      cursor = index + part.length;
    }
    const end = value.length - tail.length;
    return end > cursor && Boolean(value.slice(cursor, end).trim());
  });
}
