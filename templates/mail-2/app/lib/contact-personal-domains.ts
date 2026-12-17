const REGIONAL_WEBMAIL_TLDS: Readonly<Record<string, readonly string[]>> = {
  hotmail: ["com.br", "es", "it"],
  live: ["com.au"],
  outlook: ["com.br", "es", "it", "jp"],
  yahoo: [
    "co.in",
    "co.kr",
    "co.nz",
    "co.th",
    "co.za",
    "com.ar",
    "com.cn",
    "com.hk",
    "com.mx",
    "com.ph",
    "com.sg",
    "com.tr",
    "com.tw",
    "com.vn",
    "cz",
    "dk",
    "fi",
    "gr",
    "hu",
    "ie",
    "in",
    "nl",
    "no",
    "pl",
    "pt",
    "ro",
    "ru",
    "se",
  ],
};

const CONSUMER_MAIL_DOMAINS: readonly string[] = [
  "bigpond.com",
  "charter.net",
  "daum.net",
  "email.com",
  "excite.com",
  "hanmail.net",
  "hushmail.com",
  "juno.com",
  "lycos.com",
  "naver.com",
  "netzero.net",
  "optusnet.com.au",
  "rambler.ru",
  "runbox.com",
  "seznam.cz",
  "sfr.fr",
  "usa.com",
];

function buildAdditionalPersonalMailDomains(): ReadonlySet<string> {
  const domains = new Set<string>(CONSUMER_MAIL_DOMAINS);
  for (const [provider, tlds] of Object.entries(REGIONAL_WEBMAIL_TLDS)) {
    for (const tld of tlds) {
      domains.add(`${provider}.${tld}`);
    }
  }
  return domains;
}

export const additionalPersonalMailDomains: ReadonlySet<string> =
  buildAdditionalPersonalMailDomains();
