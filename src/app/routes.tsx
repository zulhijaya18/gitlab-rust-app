import { IssueListScreen } from "../features/issues/IssueListScreen";
import { MrListScreen } from "../features/merge-requests/MrListScreen";
import { MrReviewScreen } from "../features/merge-requests/MrReviewScreen";
import { PipelineListScreen } from "../features/pipelines/PipelineListScreen";
import type { IconName } from "../components/icons/Icon";
import type { MessageKey } from "../i18n";

/** Semua layar setelah login. Rute dengan parameter membawa datanya sendiri. */
export type Route =
  | { name: "merge-requests" }
  | { name: "mr-review"; projectId: number; iid: number; from?: "issues" }
  | { name: "pipelines" }
  | { name: "issues" };

export type Navigate = (route: Route) => void;

/**
 * Menu di sidebar. `mr-review` tidak ada karena dibuka dari daftar MR.
 * Pipelines disembunyikan sementara; layar dan rutenya tetap ada.
 * Tampilkan lagi dengan menambah:
 *   { name: "pipelines", label: "nav.pipelines", icon: "workflow" },
 */
export const NAV_ITEMS = [
  { name: "merge-requests", label: "nav.mergeRequests", icon: "git-pull-request" },
  { name: "issues", label: "nav.issues", icon: "circle-exclamation-point" },
] as const satisfies readonly { name: Route["name"]; label: MessageKey; icon: IconName }[];

/** Nama menu sidebar yang aktif untuk sebuah rute. */
export function navNameOf(route: Route): Route["name"] {
  if (route.name === "mr-review") return route.from === "issues" ? "issues" : "merge-requests";
  return route.name;
}

export function RouteView({ route, navigate }: { route: Route; navigate: Navigate }) {
  switch (route.name) {
    case "merge-requests":
      return <MrListScreen navigate={navigate} />;
    case "mr-review":
      return <MrReviewScreen projectId={route.projectId} iid={route.iid} from={route.from} navigate={navigate} />;
    case "pipelines":
      return <PipelineListScreen />;
    case "issues":
      return <IssueListScreen navigate={navigate} />;
  }
}
