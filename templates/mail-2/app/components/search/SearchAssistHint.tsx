import { useOptionalLocale } from "@agent-native/core/client/i18n";

import { searchCopyFor } from "../../lib/search-copy";

import "./search-examples-panel.css";

export function SearchAssistHint() {
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const copy = searchCopyFor(locale);
  return (
    <div className="mail-search-assist" data-search-assist>
      <p>
        {copy.assistPrefix}
        <span className="mail-search-assist__emphasis">in:sent</span>
        {copy.assistSeparator}
        <span className="mail-search-assist__emphasis">is:unread</span>
        {copy.assistConjunction}
        <span className="mail-search-assist__emphasis">has:attachment</span>.
      </p>
    </div>
  );
}
