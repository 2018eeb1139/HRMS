import { useEffect, useMemo, useRef } from "react";
import { OrgChart } from "d3-org-chart";
import { Button } from "../../components/ui";

export type TeamTreeNode = {
  id: string;
  name: string;
  initials: string;
  email: string;
  department: string | null;
  designation: string | null;
  status: string;
  children: TeamTreeNode[];
};

export type OrgChartFlatNode = {
  id: string;
  parentId: string;
  name: string;
  initials: string;
  title: string;
  department: string;
  status: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function flattenTeamTree(
  node: TeamTreeNode,
  parentId: string | null = null,
): OrgChartFlatNode[] {
  const row: OrgChartFlatNode = {
    id: node.id,
    parentId: parentId ?? "",
    name: node.name,
    initials: node.initials,
    title: node.designation ?? "—",
    department: node.department ?? "—",
    status: node.status.replace(/_/g, " ").toLowerCase(),
  };
  return [
    row,
    ...node.children.flatMap((child) => flattenTeamTree(child, node.id)),
  ];
}

function chartColors() {
  const dark = document.documentElement.classList.contains("dark");
  return dark
    ? {
        card: "#18181b",
        border: "#3f3f46",
        text: "#fafafa",
        muted: "#a1a1aa",
        accent: "#6366f1",
        accentText: "#ffffff",
      }
    : {
        card: "#ffffff",
        border: "#e4e4e7",
        text: "#18181b",
        muted: "#71717a",
        accent: "#4f46e5",
        accentText: "#ffffff",
      };
}

function nodeHtml(
  data: OrgChartFlatNode,
  width: number,
  height: number,
  isRoot: boolean,
) {
  const c = chartColors();
  return `
    <div style="
      width:${width - 2}px;
      height:${height - 2}px;
      margin: 0 auto;
      padding: 10px 12px;
      box-sizing: border-box;
      border-radius: 10px;
      border: 1px solid ${isRoot ? c.accent : c.border};
      background: ${c.card};
      box-shadow: 0 1px 3px rgba(0,0,0,${document.documentElement.classList.contains("dark") ? "0.35" : "0.08"});
      font-family: system-ui, -apple-system, sans-serif;
      text-align: center;
      overflow: hidden;
    ">
      <div style="
        width: 40px;
        height: 40px;
        margin: 0 auto 8px;
        border-radius: 9999px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        font-weight: 600;
        background: ${isRoot ? c.accent : "#71717a22"};
        color: ${isRoot ? c.accentText : c.text};
      ">${escapeHtml(data.initials)}</div>
      <div style="font-size: 13px; font-weight: 600; color: ${c.text}; line-height: 1.3;">${escapeHtml(data.name)}</div>
      <div style="font-size: 11px; color: ${c.muted}; margin-top: 4px; line-height: 1.35;">${escapeHtml(data.title)}</div>
      <div style="font-size: 10px; color: ${c.muted}; margin-top: 2px;">${escapeHtml(data.department)} · ${escapeHtml(data.status)}</div>
    </div>
  `;
}

type OrgChartCanvasProps = {
  root: TeamTreeNode;
  rootId: string;
};

export function OrgChartCanvas({ root, rootId }: OrgChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<OrgChart | null>(null);

  const flatData = useMemo(() => flattenTeamTree(root), [root]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || flatData.length === 0) return;

    el.innerHTML = "";

    const chart = new OrgChart()
      .container(el)
      .data(flatData)
      .rootMargin(48)
      .nodeWidth(() => 240)
      .nodeHeight(() => 118)
      .childrenMargin(() => 72)
      .compactMarginBetween(() => 32)
      .compactMarginPair(() => 40)
      .neighbourMargin(() => 24)
      .siblingsMargin(() => 24)
      .initialExpandLevel(20)
      .layout("top")
      .compact(false)
      .duration(400)
      .nodeContent((node: { data: OrgChartFlatNode; width: number; height: number }) => {
        const row = node.data;
        const isRoot = row.id === rootId;
        return nodeHtml(row, node.width, node.height, isRoot);
      })
      .render();

    chartRef.current = chart;
    requestAnimationFrame(() => chart.fit());

    const onResize = () => chart.fit();
    window.addEventListener("resize", onResize);

    const observer = new MutationObserver(() => {
      chart.render();
      chart.fit();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      window.removeEventListener("resize", onResize);
      observer.disconnect();
      el.innerHTML = "";
      chartRef.current = null;
    };
  }, [flatData, rootId]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-6">
        <p className="text-xs text-muted-foreground">
          Drag to pan · scroll to zoom · click nodes to expand or collapse
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => chartRef.current?.fit()}
        >
          Fit to screen
        </Button>
      </div>
      <div
        ref={containerRef}
        className="org-chart-d3 min-h-[560px] w-full overflow-hidden rounded-b-lg bg-muted/20"
        aria-label="Organization chart"
      />
    </div>
  );
}