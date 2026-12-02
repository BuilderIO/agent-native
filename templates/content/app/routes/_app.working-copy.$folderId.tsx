import { useParams, useSearchParams } from "react-router";

import { WorkingCopyPage } from "@/components/working-copy/WorkingCopyPage";
import { messagesByLocale } from "@/i18n-data";

export function meta() {
  return [{ title: messagesByLocale["en-US"].root.metaTitle }];
}

export default function WorkingCopyRoute() {
  const { folderId } = useParams<{ folderId: string }>();
  const [searchParams] = useSearchParams();
  return folderId ? (
    <WorkingCopyPage
      key={folderId}
      folderId={folderId}
      path={searchParams.get("path")}
    />
  ) : null;
}
