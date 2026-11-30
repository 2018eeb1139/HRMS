import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { usesEmployeeWorkspace } from "@picode-hr/shared";
import { useAuth } from "../../context/AuthContext";
import { useApiQuery } from "../../api/hooks";
import {
  Badge,
  Button,
  CardContent,
  PageHeader,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "../../components/ui";
import { Panel, Stat } from "./shared";

type ManagerCapabilities = {
  canViewTeamTimesheets?: boolean;
};

type WeeklyOverview = {
  weekStart: string;
  weekEnd: string;
  scope: "organization" | "reports";
  projects: Array<{ id: string | null; name: string }>;
  employees: Array<{
    id: string;
    name: string;
    department: string | null;
    designation: string | null;
    totalHours: number;
    hoursByProjectId: Record<string, number>;
  }>;
  summary: {
    employeeCount: number;
    loggedEmployeeCount: number;
    totalHours: number;
  };
};

const CAPABILITIES_KEY = ["employee-portal", "manager-capabilities"] as const;

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromDateKey(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function startOfWeekMonday(date: Date): string {
  const copy = new Date(date);
  const offset = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - offset);
  return toDateKey(copy);
}

function shiftWeek(weekStart: string, deltaWeeks: number): string {
  const date = fromDateKey(weekStart);
  date.setDate(date.getDate() + deltaWeeks * 7);
  return startOfWeekMonday(date);
}

function formatWeekRange(weekStart: string, weekEnd: string): string {
  const start = fromDateKey(weekStart);
  const end = fromDateKey(weekEnd);
  const startLabel = start.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const endLabel = end.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${startLabel} – ${endLabel}`;
}

function projectKey(projectId: string | null): string {
  return projectId ?? "__unassigned__";
}

function hoursCell(hours: number): string {
  if (hours <= 0) return "—";
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
}

export function TeamWeeklyTimesheets() {
  const { me } = useAuth();
  const isEmployeePortal = me?.role != null && usesEmployeeWorkspace(me.role);
  const [weekStart, setWeekStart] = useState(() =>
    startOfWeekMonday(new Date()),
  );

  const capabilitiesQuery = useApiQuery<ManagerCapabilities>(
    [...CAPABILITIES_KEY],
    "/employee-portal/manager/capabilities",
    { enabled: isEmployeePortal },
  );

  const canView =
    !isEmployeePortal || capabilitiesQuery.data?.canViewTeamTimesheets === true;

  const overviewPath = useMemo(() => {
    const base = isEmployeePortal
      ? "/employee-portal/manager/timesheets/weekly"
      : "/timesheet-management/weekly";
    return `${base}?weekStart=${encodeURIComponent(weekStart)}`;
  }, [isEmployeePortal, weekStart]);

  const overviewQuery = useApiQuery<WeeklyOverview>(
    ["timesheet-management", "weekly", weekStart, isEmployeePortal],
    overviewPath,
    { enabled: canView },
  );

  const scopeLabel =
    overviewQuery.data?.scope === "organization"
      ? "All employees"
      : "Your direct reports";

  if (isEmployeePortal && capabilitiesQuery.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading team access…</p>;
  }

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader title="Team timesheets" />
        <Panel>
          <CardContent className="py-6 text-sm text-muted-foreground">
            You can view weekly timesheets only for employees who report to you,
            or if you have HR or admin access.
          </CardContent>
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team timesheets"
        subtitle="Weekly hours by project — at a glance for your team."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous week"
            onClick={() => setWeekStart((current) => shiftWeek(current, -1))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next week"
            onClick={() => setWeekStart((current) => shiftWeek(current, 1))}
          >
            <ChevronRight className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setWeekStart(startOfWeekMonday(new Date()))}
          >
            This week
          </Button>
        </div>
        {overviewQuery.data ? (
          <p className="text-sm text-muted-foreground">
            {formatWeekRange(
              overviewQuery.data.weekStart,
              overviewQuery.data.weekEnd,
            )}{" "}
            · {scopeLabel}
          </p>
        ) : null}
      </div>

      {overviewQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading timesheets…</p>
      ) : overviewQuery.error ? (
        <Panel>
          <CardContent className="py-6 text-sm text-destructive">
            We couldn&apos;t load team timesheets. Try another week or refresh.
          </CardContent>
        </Panel>
      ) : overviewQuery.data ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat
              label="Team members"
              value={String(overviewQuery.data.summary.employeeCount)}
              detail={scopeLabel}
            />
            <Stat
              label="Logged this week"
              value={String(overviewQuery.data.summary.loggedEmployeeCount)}
              detail="Employees with at least one entry"
            />
            <Stat
              label="Total hours"
              value={hoursCell(overviewQuery.data.summary.totalHours)}
              detail="Across all projects"
            />
          </div>

          <Panel>
            <CardContent className="overflow-x-auto p-0">
              <Table>
                <Thead>
                  <Tr>
                    <Th className="min-w-[10rem]">Employee</Th>
                    {overviewQuery.data.projects.map((project) => (
                      <Th key={projectKey(project.id)} className="text-right">
                        {project.name}
                      </Th>
                    ))}
                    <Th className="text-right font-semibold">Total</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {overviewQuery.data.employees.length === 0 ? (
                    <Tr>
                      <Td
                        colSpan={overviewQuery.data.projects.length + 2}
                        className="py-8 text-center text-muted-foreground"
                      >
                        No employees in scope for this week.
                      </Td>
                    </Tr>
                  ) : (
                    overviewQuery.data.employees.map((employee) => (
                      <Tr key={employee.id}>
                        <Td>
                          <div className="font-medium">{employee.name}</div>
                          {employee.department || employee.designation ? (
                            <div className="text-xs text-muted-foreground">
                              {[employee.designation, employee.department]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          ) : null}
                        </Td>
                        {overviewQuery.data!.projects.map((project) => {
                          const key = projectKey(project.id);
                          const hours = employee.hoursByProjectId[key] ?? 0;
                          return (
                            <Td key={key} className="text-right tabular-nums">
                              {hours > 0 ? (
                                <Badge variant="info" className="font-mono">
                                  {hoursCell(hours)}h
                                </Badge>
                              ) : (
                                "—"
                              )}
                            </Td>
                          );
                        })}
                        <Td className="text-right text-base font-semibold tabular-nums">
                          {hoursCell(employee.totalHours)}
                        </Td>
                      </Tr>
                    ))
                  )}
                </Tbody>
              </Table>
            </CardContent>
          </Panel>
        </>
      ) : null}
    </div>
  );
}