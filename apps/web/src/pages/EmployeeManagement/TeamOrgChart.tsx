import { useApiQuery } from "../../api/hooks";
import { PageHeader } from "../../components/ui";
import { OrgChartCanvas, type TeamTreeNode } from "./OrgChartCanvas";
import { Panel } from "./shared";

export function TeamOrgChart() {
  const { data, error, isLoading } = useApiQuery<TeamTreeNode>(
    ["employee-portal", "team-tree"],
    "/employee-portal/manager/team-tree",
  );

  const descendantCount = data ? countDescendants(data) : 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Team org chart"
        subtitle="Top-down hierarchy — managers and their reporting lines"
      />
      <Panel>
        {isLoading && (
          <p className="p-6 text-sm text-muted-foreground">Loading team…</p>
        )}
        {error && (
          <p role="alert" className="p-6 text-sm text-destructive">
            {error.message}
          </p>
        )}
        {data && (
          <>
            <OrgChartCanvas root={data} rootId={data.id} />
            <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground sm:px-6">
              {descendantCount} people in your reporting tree (excluding you)
            </p>
          </>
        )}
      </Panel>
    </div>
  );
}

function countDescendants(node: TeamTreeNode): number {
  return node.children.reduce(
    (sum, child) => sum + 1 + countDescendants(child),
    0,
  );
}