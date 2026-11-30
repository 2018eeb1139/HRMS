import { Badge, Card, CardContent } from "../../components/ui";

export const badge = (status: string) => {
  const normalizedStatus = status.toUpperCase().replace(/_/g, " ");
  const label = normalizedStatus
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
  const variant = ["ACTIVE", "APPROVED", "SUBMITTED"].includes(
    normalizedStatus,
  )
    ? "success"
    : ["PENDING", "PROBATION", "ON LEAVE", "PIP", "DRAFT"].includes(
          normalizedStatus,
        )
      ? "warning"
      : normalizedStatus === "REJECTED"
        ? "danger"
        : "default";

  return <Badge variant={variant}>{label}</Badge>;
};
export const Panel = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => <Card className={className}>{children}</Card>;
export const Stat = ({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) => (
  <Panel>
    <CardContent className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-2xl font-semibold">{value}</span>
      <span className="text-xs text-muted-foreground">{detail}</span>
    </CardContent>
  </Panel>
);
