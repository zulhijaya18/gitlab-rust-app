import { IssueDetailScreen } from "../features/issues/IssueDetailScreen";
import { IssueListScreen } from "../features/issues/IssueListScreen";
import { MrListScreen } from "../features/merge-requests/MrListScreen";
import { MrReviewScreen } from "../features/merge-requests/MrReviewScreen";
import { PipelineListScreen } from "../features/pipelines/PipelineListScreen";
import type { IconName } from "../components/icons/Icon";
import { translate, type MessageKey } from "../i18n";

/**
 * Semua layar setelah login. Rute dengan parameter membawa datanya sendiri.
 * `back` adalah layar asal, tujuan tombol kembali.
 */
export type Route =
  | { name: "merge-requests" }
  | { name: "mr-review"; projectId: number; iid: number; back?: Route }
  | { name: "issue-detail"; projectPath: string; iid: number; back: Route }
  | { name: "pipelines" }
  | { name: "issues" };

export type Navigate = (route: Route) => void;

/**
 * Menu di sidebar. `mr-review` dan `issue-detail` tidak ada karena dibuka dari layar lain.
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
  if (route.name === "mr-review") return route.back ? navNameOf(route.back) : "merge-requests";
  if (route.name === "issue-detail") return navNameOf(route.back);
  return route.name;
}

/** Teks tombol kembali menuju `route`. */
export function backLabel(route: Route): string {
  switch (route.name) {
    case "mr-review":
      return `!${route.iid}`;
    case "issue-detail":
      return `#${route.iid}`;
    case "merge-requests":
      return translate("nav.mergeRequests");
    default:
      return translate(`nav.${route.name}`);
  }
}

export function RouteView({ route, navigate }: { route: Route; navigate: Navigate }) {
  switch (route.name) {
    case "merge-requests":
      return <MrListScreen navigate={navigate} />;
    case "mr-review":
      return (
        <MrReviewScreen
          key={`${route.projectId}!${route.iid}`}
          projectId={route.projectId}
          iid={route.iid}
          back={route.back}
          navigate={navigate}
        />
      );
    case "issue-detail":
      return <IssueDetailScreen key={`${route.projectPath}#${route.iid}`} route={route} navigate={navigate} />;
    case "pipelines":
      return <PipelineListScreen />;
    case "issues":
      return <IssueListScreen navigate={navigate} />;
  }
}
