import { IssueListScreen } from "../features/issues/IssueListScreen";
import { MrListScreen } from "../features/merge-requests/MrListScreen";
import { MrReviewScreen } from "../features/merge-requests/MrReviewScreen";
import { PipelineListScreen } from "../features/pipelines/PipelineListScreen";

/** Semua layar setelah login. Rute dengan parameter membawa datanya sendiri. */
export type Route =
  | { name: "merge-requests" }
  | { name: "mr-review"; projectId: number; iid: number }
  | { name: "pipelines" }
  | { name: "issues" };

export type Navigate = (route: Route) => void;

/** Menu di sidebar. `mr-review` tidak ada karena dibuka dari daftar MR. */
export const NAV_ITEMS = [
  { name: "merge-requests", label: "Merge requests" },
  { name: "pipelines", label: "Pipelines" },
  { name: "issues", label: "Issues" },
] as const;

/** Nama menu sidebar yang aktif untuk sebuah rute. */
export function navNameOf(route: Route): Route["name"] {
  return route.name === "mr-review" ? "merge-requests" : route.name;
}

export function RouteView({ route, navigate }: { route: Route; navigate: Navigate }) {
  switch (route.name) {
    case "merge-requests":
      return <MrListScreen navigate={navigate} />;
    case "mr-review":
      return <MrReviewScreen projectId={route.projectId} iid={route.iid} navigate={navigate} />;
    case "pipelines":
      return <PipelineListScreen />;
    case "issues":
      return <IssueListScreen />;
  }
}
