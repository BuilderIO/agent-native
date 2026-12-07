import { WorkingCopyPage } from "@/components/working-copy/WorkingCopyPage";
import { messagesByLocale } from "@/i18n-data";

export function meta() {
  return [{ title: messagesByLocale["en-US"].root.metaTitle }];
}

export default function WorkingCopyRoute() {
  return <WorkingCopyPage />;
}
