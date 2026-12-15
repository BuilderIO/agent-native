import { Navigate } from "react-router";

import { useEditionsLab } from "@/hooks/use-editions-lab";
import { APP_TITLE } from "@/lib/app-config";
import { planDocumentTitle } from "@/lib/plan-document-title";
import { EditionPage } from "@/pages/EditionPage";

import { fetchPublicPlanMeta } from "../../server/lib/plan-meta.server";
import { buildPlanMetaDescription } from "../../shared/plan-meta-format";
import type { Route } from ".react-router/types/app/routes/+types/editions.$id";

export async function loader({ params }: Route.LoaderArgs) {
  const id = params.id;
  if (!id) return { planMeta: null };
  const planMeta = await fetchPublicPlanMeta(id);
  return { planMeta };
}

export function clientLoader() {
  return { planMeta: null };
}

export const meta: Route.MetaFunction = ({ loaderData }) => {
  const planMeta = loaderData?.planMeta;
  if (!planMeta) {
    return [
      { title: APP_TITLE },
      {
        name: "description",
        content:
          "Read one edition of the engineering newspaper: the stories behind what shipped, written from merged PR recaps.",
      },
    ];
  }
  const title = planDocumentTitle(planMeta.title, APP_TITLE);
  const description = buildPlanMetaDescription(planMeta.brief);
  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "article" },
  ];
};

export function HydrateFallback() {
  return <EditionRouteContent />;
}

function EditionRouteContent() {
  const editionsEnabled = useEditionsLab();
  if (!editionsEnabled) return <Navigate to="/plans" replace />;
  return <EditionPage />;
}

export default function EditionRoute() {
  return <EditionRouteContent />;
}
