declare module "d3-org-chart" {
  export class OrgChart {
    container(value: HTMLElement | string): this;
    data(value: unknown[]): this;
    render(): this;
    fit(): this;
    duration(value: number): this;
    layout(value: string): this;
    compact(value: boolean): this;
    nodeWidth(value: number | ((node: unknown) => number)): this;
    nodeHeight(value: number | ((node: unknown) => number)): this;
    childrenMargin(value: number | ((node: unknown) => number)): this;
    compactMarginBetween(value: number | ((node: unknown) => number)): this;
    compactMarginPair(value: number | ((node: unknown) => number)): this;
    neighbourMargin(value: number | ((node: unknown) => number)): this;
    siblingsMargin(value: number | ((node: unknown) => number)): this;
    initialExpandLevel(value: number): this;
    rootMargin(value: number): this;
    nodeContent(
      value: (node: { data: Record<string, unknown>; width: number; height: number }) => string,
    ): this;
  }
}