import {
  DEFAULT_LOCALE,
  isLocaleCode,
  type BuiltinLocaleCode,
  type LocaleCode,
} from "./shared.js";

export interface AgentResourcePackMessages {
  exportPack: string;
  importPack: string;
  exportPackSuccess: string;
  exportPackFailed: string;
  importPackSuccess: string;
  importPackFailed: string;
  importPackInvalid: string;
  defaultModel: string;
  modelOptionsUnavailable: string;
  useAutomatically: string;
  useAutomaticallyHint: string;
  slashMenuHint: string;
}

export const AGENT_RESOURCE_PACK_MESSAGES: Record<
  BuiltinLocaleCode,
  AgentResourcePackMessages
> = {
  "en-US": {
    exportPack: "Export pack",
    importPack: "Import pack",
    exportPackSuccess: "Downloaded resource pack",
    exportPackFailed: "Could not export pack",
    importPackSuccess: "Imported {{imported}} files, skipped {{skipped}}",
    importPackFailed: "Could not import pack",
    importPackInvalid: "That file is not a valid resource pack",
    defaultModel: "Default model",
    modelOptionsUnavailable: "Model options unavailable",
    useAutomatically: "Use automatically",
    useAutomaticallyHint:
      "When on, the agent uses this skill whenever it fits. When off, it runs only when someone types /{{name}}.",
    slashMenuHint: "Show /{{name}} in the / menu",
  },
  "es-ES": {
    exportPack: "Exportar paquete",
    importPack: "Importar paquete",
    exportPackSuccess: "Paquete de recursos descargado",
    exportPackFailed: "No se pudo exportar el paquete",
    importPackSuccess:
      "Se importaron {{imported}} archivos y se omitieron {{skipped}}",
    importPackFailed: "No se pudo importar el paquete",
    importPackInvalid: "Ese archivo no es un paquete de recursos válido",
    defaultModel: "Modelo predeterminado",
    modelOptionsUnavailable: "Opciones de modelo no disponibles",
    useAutomatically: "Usar automáticamente",
    useAutomaticallyHint:
      "Si está activado, el agente usa esta habilidad cuando encaja. Si está desactivado, solo se ejecuta cuando alguien escribe /{{name}}.",
    slashMenuHint: "Mostrar /{{name}} en el menú /",
  },
  "fr-FR": {
    exportPack: "Exporter le pack",
    importPack: "Importer le pack",
    exportPackSuccess: "Pack de ressources téléchargé",
    exportPackFailed: "Impossible d'exporter le pack",
    importPackSuccess: "{{imported}} fichiers importés, {{skipped}} ignorés",
    importPackFailed: "Impossible d'importer le pack",
    importPackInvalid: "Ce fichier n'est pas un pack de ressources valide",
    defaultModel: "Modèle par défaut",
    modelOptionsUnavailable: "Options de modèle indisponibles",
    useAutomatically: "Utiliser automatiquement",
    useAutomaticallyHint:
      "Activé : l'agent utilise cette compétence quand elle convient. Désactivé : elle ne s'exécute que si quelqu'un tape /{{name}}.",
    slashMenuHint: "Afficher /{{name}} dans le menu /",
  },
  "de-DE": {
    exportPack: "Paket exportieren",
    importPack: "Paket importieren",
    exportPackSuccess: "Ressourcenpaket heruntergeladen",
    exportPackFailed: "Paket konnte nicht exportiert werden",
    importPackSuccess:
      "{{imported}} Dateien importiert, {{skipped}} übersprungen",
    importPackFailed: "Paket konnte nicht importiert werden",
    importPackInvalid: "Diese Datei ist kein gültiges Ressourcenpaket",
    defaultModel: "Standardmodell",
    modelOptionsUnavailable: "Modelloptionen nicht verfügbar",
    useAutomatically: "Automatisch verwenden",
    useAutomaticallyHint:
      "Ein: Der Agent nutzt diesen Skill, wenn er passt. Aus: Er läuft nur, wenn jemand /{{name}} eingibt.",
    slashMenuHint: "/{{name}} im /-Menü anzeigen",
  },
  "pt-BR": {
    exportPack: "Exportar pacote",
    importPack: "Importar pacote",
    exportPackSuccess: "Pacote de recursos baixado",
    exportPackFailed: "Não foi possível exportar o pacote",
    importPackSuccess:
      "{{imported}} arquivos importados, {{skipped}} ignorados",
    importPackFailed: "Não foi possível importar o pacote",
    importPackInvalid: "Esse arquivo não é um pacote de recursos válido",
    defaultModel: "Modelo padrão",
    modelOptionsUnavailable: "Opções de modelo indisponíveis",
    useAutomatically: "Usar automaticamente",
    useAutomaticallyHint:
      "Ativado: o agente usa esta habilidade quando ela se aplica. Desativado: ela só roda quando alguém digita /{{name}}.",
    slashMenuHint: "Mostrar /{{name}} no menu /",
  },
  "zh-CN": {
    exportPack: "导出资源包",
    importPack: "导入资源包",
    exportPackSuccess: "已下载资源包",
    exportPackFailed: "无法导出资源包",
    importPackSuccess: "已导入 {{imported}} 个文件，已跳过 {{skipped}} 个",
    importPackFailed: "无法导入资源包",
    importPackInvalid: "该文件不是有效的资源包",
    defaultModel: "默认模型",
    modelOptionsUnavailable: "模型选项不可用",
    useAutomatically: "自动使用",
    useAutomaticallyHint:
      "开启时，代理会在合适时使用此技能。关闭时，只有输入 /{{name}} 才会运行。",
    slashMenuHint: "在 / 菜单中显示 /{{name}}",
  },
  "zh-TW": {
    exportPack: "匯出資源包",
    importPack: "匯入資源包",
    exportPackSuccess: "已下載資源包",
    exportPackFailed: "無法匯出資源包",
    importPackSuccess: "已匯入 {{imported}} 個檔案，已略過 {{skipped}} 個",
    importPackFailed: "無法匯入資源包",
    importPackInvalid: "該檔案不是有效的資源包",
    defaultModel: "預設模型",
    modelOptionsUnavailable: "模型選項無法使用",
    useAutomatically: "自動使用",
    useAutomaticallyHint:
      "開啟時，代理會在適合時使用此技能。關閉時，只有輸入 /{{name}} 才會執行。",
    slashMenuHint: "在 / 選單中顯示 /{{name}}",
  },
  "ja-JP": {
    exportPack: "パックを書き出す",
    importPack: "パックを読み込む",
    exportPackSuccess: "リソースパックをダウンロードしました",
    exportPackFailed: "パックを書き出せませんでした",
    importPackSuccess:
      "{{imported}} 件のファイルをインポートし、{{skipped}} 件をスキップしました",
    importPackFailed: "パックを読み込めませんでした",
    importPackInvalid: "このファイルは有効なリソースパックではありません",
    defaultModel: "既定のモデル",
    modelOptionsUnavailable: "モデルの選択肢を利用できません",
    useAutomatically: "自動で使う",
    useAutomaticallyHint:
      "オンにすると、エージェントは合う場面でこのスキルを使います。オフにすると、/{{name}} と入力したときだけ実行されます。",
    slashMenuHint: "/ メニューに /{{name}} を表示",
  },
  "ko-KR": {
    exportPack: "팩 내보내기",
    importPack: "팩 가져오기",
    exportPackSuccess: "리소스 팩을 다운로드했습니다",
    exportPackFailed: "팩을 내보내지 못했습니다",
    importPackSuccess:
      "파일 {{imported}}개를 가져왔고 {{skipped}}개를 건너뛰었습니다",
    importPackFailed: "팩을 가져오지 못했습니다",
    importPackInvalid: "이 파일은 유효한 리소스 팩이 아닙니다",
    defaultModel: "기본 모델",
    modelOptionsUnavailable: "모델 옵션을 사용할 수 없습니다",
    useAutomatically: "자동으로 사용",
    useAutomaticallyHint:
      "켜면 에이전트가 알맞을 때 이 스킬을 사용합니다. 끄면 /{{name}}을(를) 입력할 때만 실행됩니다.",
    slashMenuHint: "/ 메뉴에 /{{name}} 표시",
  },
  "hi-IN": {
    exportPack: "पैक निर्यात करें",
    importPack: "पैक आयात करें",
    exportPackSuccess: "संसाधन पैक डाउनलोड हो गया",
    exportPackFailed: "पैक निर्यात नहीं हो सका",
    importPackSuccess: "{{imported}} फ़ाइलें आयात हुईं, {{skipped}} छोड़ी गईं",
    importPackFailed: "पैक आयात नहीं हो सका",
    importPackInvalid: "यह फ़ाइल एक मान्य संसाधन पैक नहीं है",
    defaultModel: "डिफ़ॉल्ट मॉडल",
    modelOptionsUnavailable: "मॉडल विकल्प उपलब्ध नहीं हैं",
    useAutomatically: "अपने आप इस्तेमाल करें",
    useAutomaticallyHint:
      "चालू होने पर, एजेंट सही मौके पर यह स्किल इस्तेमाल करता है। बंद होने पर, यह केवल /{{name}} लिखने पर चलती है।",
    slashMenuHint: "/ मेनू में /{{name}} दिखाएं",
  },
  "ar-SA": {
    exportPack: "تصدير الحزمة",
    importPack: "استيراد الحزمة",
    exportPackSuccess: "تم تنزيل حزمة الموارد",
    exportPackFailed: "تعذر تصدير الحزمة",
    importPackSuccess: "تم استيراد {{imported}} من الملفات وتخطي {{skipped}}",
    importPackFailed: "تعذر استيراد الحزمة",
    importPackInvalid: "هذا الملف ليس حزمة موارد صالحة",
    defaultModel: "النموذج الافتراضي",
    modelOptionsUnavailable: "خيارات النماذج غير متاحة",
    useAutomatically: "الاستخدام تلقائيًا",
    useAutomaticallyHint:
      "عند التشغيل، يستخدم الوكيل هذه المهارة عندما تناسب. عند الإيقاف، لا تعمل إلا عندما يكتب أحدهم /{{name}}.",
    slashMenuHint: "إظهار /{{name}} في قائمة /",
  },
};

export function agentResourcePackMessagesForLocale(
  locale: LocaleCode,
): AgentResourcePackMessages {
  return AGENT_RESOURCE_PACK_MESSAGES[
    isLocaleCode(locale) ? locale : DEFAULT_LOCALE
  ];
}
