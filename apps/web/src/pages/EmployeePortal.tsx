import { useId, useState } from "react";
import {
  ArrowRight,
  Briefcase,
  CalendarDays,
  Clock3,
  Eye,
  EyeOff,
  Megaphone,
  Target,
  WalletCards,
} from "lucide-react";
import { Link } from "react-router-dom";
import { changePasswordSchema } from "@picode-hr/shared";
import { apiSend } from "../api/client";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Field,
  Input,
  Modal,
  PageHeader,
  type BadgeVariant,
} from "../components/ui";
import { useApiQuery } from "../api/hooks";

const Panel = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => <Card className={className}>{children}</Card>;

const PROJECT_BADGE_VARIANTS: BadgeVariant[] = [
  "info",
  "purple",
  "success",
  "warning",
  "default",
  "danger",
];

const Stat = ({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  detail: string;
  icon: React.ElementType;
}) => (
  <Panel>
    <CardContent className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <div className="mt-2">
          {typeof value === "string" ? (
            <p className="text-2xl font-semibold">{value}</p>
          ) : (
            value
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </div>
      <span className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
        <Icon className="size-5" />
      </span>
    </CardContent>
  </Panel>
);

type LeaveBalance = {
  type: "CASUAL_LEAVE" | "SICK_LEAVE";
  entitlement: number;
  approved: number;
  pending: number;
  remaining: number;
};

type LeaveBalanceResponse = {
  year: number;
  leaveTypes: Record<string, LeaveBalance>;
};

type AssignedProject = {
  id: string;
  name: string;
  status: string;
};

type UpcomingHoliday = {
  id: string;
  name: string;
  date: string;
  type: string;
  day: string;
};

type EmployeeDashboardResponse = {
  profile: {
    name: string;
    initials: string;
    department?: string | null;
    designation?: string | null;
    manager?: string | null;
    joinedDate?: string | null;
    status: "ACTIVE" | "ON_LEAVE" | "PROBATION" | "PIP";
    location?: string | null;
  };
  attendance: {
    today: { status: string; checkIn?: string | null } | null;
  };
  leave: { annualDays: number; usedDays: number; sickDays: number } | null;
  timesheets: {
    pendingCount: number;
    draftCount?: number;
    recent: Array<{ id: string; weekStart: string; status: string }>;
  };
  performance: { status: string; reviewDueAt?: string | null };
  pendingActions: Array<{ type: string; label: string; href: string }>;
  holidays: Array<{ name: string; date: string }>;
  announcements: Array<{
    id: string;
    title: string;
    category?: string | null;
    body: string;
    publishedAt: string;
  }>;
  onboarding?: {
    complete: boolean;
    completedCount: number;
    totalCount: number;
    percent: number;
  };
};

const formatLeaveLabel = (type: string) =>
  type === "CASUAL_LEAVE" ? "Casual" : type === "SICK_LEAVE" ? "Sick" : type;

export function EmployeeDashboard() {
  const { data, error, isLoading } = useApiQuery<EmployeeDashboardResponse>(
    ["employee-portal", "dashboard"],
    "/employee-portal/dashboard",
  );
  const leaveQuery = useApiQuery<LeaveBalanceResponse>(
    ["employee-portal", "leave-balance"],
    "/employee-portal/leave/balance",
  );
  const projectsQuery = useApiQuery<AssignedProject[]>(
    ["employee-portal", "projects"],
    "/employee-portal/projects",
  );
  const holidaysQuery = useApiQuery<UpcomingHoliday[]>(
    ["employee-portal", "upcoming-holidays"],
    "/employee-portal/holidays/upcoming",
  );
  const dashboard = data;
  const leaveTypes = Object.values(leaveQuery.data?.leaveTypes ?? {});
  const leaveAvailable = leaveTypes.reduce(
    (total, leave) => total + leave.remaining,
    0,
  );
  const leaveDetail = leaveTypes.length
    ? leaveTypes
        .map(
          (leave) =>
            `${formatLeaveLabel(leave.type)} ${leave.remaining} of ${leave.entitlement}`,
        )
        .join(" · ")
    : leaveQuery.isLoading
      ? "Loading leave balance…"
      : "No leave balance available";
  const assignedProjects = projectsQuery.data ?? [];
  const projectNames = assignedProjects.map((project) => project.name);
  const currentDate = new Date();
  if (isLoading)
    return (
      <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
        Loading your workspace…
      </div>
    );
  if (error)
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive"
      >
        We couldn&apos;t load your employee dashboard. Please try again.
      </div>
    );
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-muted-foreground">
            {currentDate.toLocaleDateString(undefined, {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Welcome, {dashboard?.profile.name || "Employee"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s your work overview for today.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="default">
            {dashboard?.profile.designation ?? "Employee"} ·{" "}
            {dashboard?.profile.department ?? "Team"}
          </Badge>
          <Badge
            variant={
              dashboard?.profile.status === "ACTIVE" ? "success" : "warning"
            }
          >
            {dashboard?.profile.status
              .replace(/_/g, " ")
              .toLowerCase()
              .replace(/\b\w/g, (letter) => letter.toUpperCase()) ?? "Active"}
          </Badge>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {[
          dashboard?.profile.manager && `Manager: ${dashboard.profile.manager}`,
          dashboard?.profile.location,
          dashboard?.profile.joinedDate &&
            `Joined ${new Date(dashboard.profile.joinedDate).toLocaleDateString()}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {dashboard?.onboarding && !dashboard.onboarding.complete ? (
        <Panel>
          <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1 space-y-2">
              <p className="font-semibold">Onboarding checklist</p>
              <p className="text-sm text-muted-foreground">
                {dashboard.onboarding.completedCount} of{" "}
                {dashboard.onboarding.totalCount} tasks complete
              </p>
              <div className="h-2 max-w-md overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: `${dashboard.onboarding.percent}%` }}
                />
              </div>
            </div>
            <Link
              to="/employee/onboarding"
              className="inline-flex h-9 items-center justify-center rounded-md bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Continue onboarding
            </Link>
          </CardContent>
        </Panel>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Project"
          value={
            projectsQuery.isLoading ? (
              "Loading…"
            ) : assignedProjects.length === 0 ? (
              "Unassigned"
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {assignedProjects.map((project, index) => (
                  <Badge
                    key={project.id}
                    variant={
                      PROJECT_BADGE_VARIANTS[
                        index % PROJECT_BADGE_VARIANTS.length
                      ]
                    }
                    className="max-w-full truncate"
                    title={project.name}
                  >
                    {project.name}
                  </Badge>
                ))}
              </div>
            )
          }
          detail={
            projectNames.length > 1
              ? `${projectNames.length} assigned projects`
              : projectNames.length === 1
                ? "Assigned project"
                : "No project assigned"
          }
          icon={Briefcase}
        />
        <Stat
          label="Leave balance"
          value={leaveQuery.isLoading ? "Loading…" : `${leaveAvailable} days`}
          detail={leaveDetail}
          icon={WalletCards}
        />
        <Stat
          label="Timesheets"
          value={`${dashboard?.timesheets.pendingCount ?? 0}`}
          detail={
            dashboard
              ? `${dashboard.timesheets.draftCount ?? 0} draft · ${dashboard.timesheets.pendingCount} day${
                  dashboard.timesheets.pendingCount === 1 ? "" : "s"
                } to log`
              : "No timesheet data"
          }
          icon={Clock3}
        />
        <Stat
          label="Performance"
          value={
            dashboard?.performance.status?.replace("_", " ") ?? "Not started"
          }
          detail={
            dashboard?.performance.reviewDueAt
              ? `Review due ${new Date(dashboard.performance.reviewDueAt).toLocaleDateString()}`
              : "No review due"
          }
          icon={Target}
        />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.45fr_1fr]">
        <Panel>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold">Quick actions</h2>
                <p className="text-sm text-muted-foreground">
                  Keep your work profile up to date
                </p>
              </div>
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {currentDate.toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              [
                "Apply for leave",
                "Plan time away",
                "/employee/leave",
                WalletCards,
              ],
              [
                "Submit timesheet",
                "Log your project hours",
                "/employee/attendance",
                Clock3,
              ],
              [
                "Request correction",
                "Fix an attendance entry",
                "/employee/attendance",
                CalendarDays,
              ],
            ].map(([title, description, path, Icon]) => (
              <Link
                key={title as string}
                to={path as string}
                className="group flex items-center gap-3 rounded-lg border p-3 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30"
              >
                <span className="rounded-md bg-muted p-2 group-hover:bg-background">
                  <Icon className="size-4 text-indigo-600" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    {title as string}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {description as string}
                  </span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Panel>
        <Panel className="flex min-h-0 flex-col">
          <CardHeader className="shrink-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Pending actions</h2>
              {(dashboard?.pendingActions.length ?? 0) > 0 && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {dashboard?.pendingActions.length}
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="flex min-h-44 max-h-72 flex-col gap-3 overflow-y-auto overscroll-contain pr-1">
            {dashboard?.pendingActions.map((action) => (
              <Link
                key={`${action.type}-${action.label}`}
                to={action.href}
                className="flex shrink-0 items-center gap-3 rounded-md py-0.5"
              >
                <span
                  className="flex size-5 shrink-0 items-center justify-center"
                  aria-hidden
                >
                  <span className="size-2 rounded-full bg-amber-500" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    {action.label}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {action.type.replace(/_/g, " ")}
                  </span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
            {!dashboard?.pendingActions.length && (
              <p className="text-sm text-muted-foreground">
                You have no pending actions.
              </p>
            )}
          </CardContent>
        </Panel>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <CardHeader>
            <h2 className="font-semibold">Upcoming holidays</h2>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {(holidaysQuery.data ?? []).map((holiday) => (
              <div key={holiday.id} className="flex items-center gap-3">
                <span className="w-14 rounded-md bg-muted px-2 py-1 text-center text-xs font-medium">
                  {new Date(`${holiday.date}T00:00:00`).toLocaleDateString(
                    undefined,
                    {
                      month: "short",
                      day: "numeric",
                    },
                  )}
                </span>
                <span className="flex-1 text-sm">{holiday.name}</span>
                <span className="text-xs text-muted-foreground">
                  {holiday.type}
                </span>
              </div>
            ))}
            {holidaysQuery.isLoading && (
              <p className="text-sm text-muted-foreground">
                Loading upcoming holidays…
              </p>
            )}
            {holidaysQuery.error && (
              <p className="text-sm text-destructive">
                Unable to load upcoming holidays.
              </p>
            )}
            {!holidaysQuery.isLoading &&
              !holidaysQuery.error &&
              !holidaysQuery.data?.length && (
                <p className="text-sm text-muted-foreground">
                  No upcoming holidays in the next month.
                </p>
              )}
          </CardContent>
        </Panel>
        <Panel>
          <CardHeader>
            <h2 className="font-semibold">Company announcements</h2>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {(data?.announcements ?? []).map((announcement) => (
              <Link
                key={announcement.title + announcement.publishedAt}
                to="/employee/announcements"
                className="flex items-center gap-3"
              >
                <span className="rounded-md bg-indigo-50 p-2 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                  <Megaphone className="size-4" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-medium">
                    {announcement.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {announcement.category ?? "Company"} ·{" "}
                    {new Date(announcement.publishedAt).toLocaleDateString()}
                  </span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
            {error && (
              <p className="text-sm text-destructive">
                Unable to load dashboard data. Please try again.
              </p>
            )}
            {!isLoading && !data?.announcements.length && !error && (
              <p className="text-sm text-muted-foreground">
                No announcements yet.
              </p>
            )}
          </CardContent>
        </Panel>
      </div>
    </div>
  );
}

export function EmployeeAnnouncements() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const { data, error, isLoading } = useApiQuery<EmployeeDashboardResponse>(
    ["employee-portal", "dashboard"],
    "/employee-portal/dashboard",
  );
  const announcement = data?.announcements.find((item) => item.id === selected);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Announcements"
        subtitle="Stay up to date with company news"
      />
      <div className="flex flex-col gap-3">
        {data?.announcements.map((item) => (
          <Panel key={item.id}>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <span className="rounded-lg bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                <Megaphone className="size-5" />
              </span>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info">{item.category ?? "Company"}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {new Date(item.publishedAt).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="mt-2 font-semibold">{item.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.body}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setSelected(item.id);
                  setOpen(true);
                }}
              >
                Read more
              </Button>
            </CardContent>
          </Panel>
        ))}
        {isLoading && (
          <p className="text-sm text-muted-foreground">
            Loading announcements…
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            We couldn&apos;t load announcements. Please try again.
          </p>
        )}
        {!isLoading && !error && !data?.announcements.length && (
          <p className="text-sm text-muted-foreground">
            No announcements available.
          </p>
        )}
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={announcement?.title ?? ""}
      >
        <p className="text-sm text-muted-foreground">{announcement?.body}</p>
      </Modal>
    </div>
  );
}

export function EmployeeSettings() {
  const currentId = useId();
  const newId = useId();
  const confirmId = useId();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleChangePassword(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(issue?.message ?? "Check your password fields.");
      return;
    }

    setSubmitting(true);
    try {
      await apiSend("/auth/change-password", "POST", parsed.data);
      setSuccess(
        "Your password was updated. Use the new password next time you sign in.",
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update password.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        subtitle="Manage your employee portal preferences"
      />
      <div className="grid max-w-3xl grid-cols-1 gap-6">
        <Panel>
          <CardHeader>
            <h2 className="font-semibold">Notification preferences</h2>
            <p className="text-sm text-muted-foreground">
              Choose which updates you receive in the portal.
            </p>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Notification preferences aren&apos;t available yet.
            </p>
          </CardContent>
        </Panel>
        <Panel>
          <CardHeader>
            <h2 className="font-semibold">Change password</h2>
            <p className="text-sm text-muted-foreground">
              Update the password you use to sign in with your work email.
            </p>
          </CardHeader>
          <CardContent>
            <form
              className="flex max-w-md flex-col gap-4"
              onSubmit={(e) => void handleChangePassword(e)}
            >
              <PasswordField
                id={currentId}
                label="Current password"
                value={currentPassword}
                onChange={setCurrentPassword}
                show={showCurrent}
                onToggleShow={() => setShowCurrent((v) => !v)}
                autoComplete="current-password"
              />
              <PasswordField
                id={newId}
                label="New password"
                value={newPassword}
                onChange={setNewPassword}
                show={showNew}
                onToggleShow={() => setShowNew((v) => !v)}
                autoComplete="new-password"
                hint="At least 6 characters"
              />
              <PasswordField
                id={confirmId}
                label="Confirm new password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                show={showConfirm}
                onToggleShow={() => setShowConfirm((v) => !v)}
                autoComplete="new-password"
              />
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              {success && (
                <p
                  role="status"
                  className="text-sm text-emerald-600 dark:text-emerald-400"
                >
                  {success}
                </p>
              )}
              <div>
                <Button
                  type="submit"
                  loading={submitting}
                  disabled={submitting}
                >
                  Update password
                </Button>
              </div>
            </form>
          </CardContent>
        </Panel>
      </div>
    </div>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  show,
  onToggleShow,
  autoComplete,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggleShow: () => void;
  autoComplete?: string;
  hint?: string;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          className="pr-10"
        />
        <button
          type="button"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
          onClick={onToggleShow}
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </Field>
  );
}
