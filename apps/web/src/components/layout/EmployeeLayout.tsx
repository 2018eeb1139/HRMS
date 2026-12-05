import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  CircleHelp,
  DoorOpen,
  DoorClosed,
  FileText,
  Gauge,
  Menu,
  PanelLeft,
  PanelLeftClose,
  Settings,
  Target,
  UserRound,
  UserCheck,
  Network,
  UserPlus,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useApiQuery } from "../../api/hooks";
import { Badge } from "../ui/Badge";
import { ThemeToggle } from "./ThemeToggle";
import { useSidebarCollapsed } from "./useSidebarCollapsed";
import { LastLoginBadge } from "./LastLoginBadge";
import { PortalCheckoutButton } from "./PortalCheckoutButton";

const ROLE_BADGE_VARIANT: Record<
  string,
  "default" | "info" | "success" | "warning" | "purple" | "danger"
> = {
  ADMIN: "danger",
  HR: "info",
  MANAGER: "success",
  EMPLOYEE: "default",
};

type EmployeeProfileResponse = {
  profile: {
    name: string;
    initials: string;
    department?: string | null;
    designation?: string | null;
  };
};

type ManagerCapabilities = {
  isPeopleManager: boolean;
  canApproveLeave: boolean;
  canReviewPerformance: boolean;
  canReviewResignations?: boolean;
  canViewTeamTimesheets?: boolean;
  pendingLeaveCount: number;
  pendingPerformanceCount: number;
  pendingResignationCount?: number;
};

export function EmployeeLayout() {
  const { me, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { collapsed, toggleCollapsed } = useSidebarCollapsed(
    "picode_sidebar_collapsed_employee",
  );
  const { data: employeeData, error: employeeError } =
    useApiQuery<EmployeeProfileResponse>(
      ["employee-portal", "dashboard"],
      "/employee-portal/dashboard",
    );
  const { data: managerCaps } = useApiQuery<ManagerCapabilities>(
    ["employee-portal", "manager-capabilities"],
    "/employee-portal/manager/capabilities",
  );
  const { data: onboardingChecklist } = useApiQuery<{
    progress: { complete: boolean };
  }>(["employee-portal", "onboarding"], "/employee-portal/onboarding");
  const onboardingComplete = Boolean(onboardingChecklist?.progress.complete);
  const showTeamNav = Boolean(
    managerCaps?.isPeopleManager ||
    managerCaps?.canReviewResignations ||
    managerCaps?.canViewTeamTimesheets,
  );

  const sections = useMemo(() => {
    const teamSection =
      showTeamNav && managerCaps
        ? [
            {
              label: "My Team",
              items: [
                ...(managerCaps.isPeopleManager
                  ? [
                      {
                        label: "Team org chart",
                        path: "/employee/team/org-chart",
                        icon: Network,
                      },
                    ]
                  : []),
                ...(managerCaps.canViewTeamTimesheets
                  ? [
                      {
                        label: "Team timesheets",
                        path: "/employee/team/timesheets",
                        icon: Clock3,
                      },
                    ]
                  : []),
                ...(managerCaps.canApproveLeave
                  ? [
                      {
                        label: "Team leave approvals",
                        path: "/employee/team/leave",
                        icon: UserCheck,
                      },
                    ]
                  : []),
                ...(managerCaps.canReviewResignations
                  ? [
                      {
                        label: "Team resignations",
                        path: "/employee/team/resignations",
                        icon: DoorClosed,
                      },
                    ]
                  : []),
                ...(managerCaps.isPeopleManager
                  ? [
                      {
                        label: "Team performance",
                        path: "/employee/team/performance",
                        icon: Target,
                      },
                    ]
                  : []),
              ],
            },
          ]
        : [];

    return [
      {
        label: "My Workspace",
        items: [
          { label: "Dashboard", path: "/employee/dashboard", icon: Gauge },
          { label: "My Profile", path: "/employee/profile", icon: UserRound },
          {
            label: "Onboarding checklist",
            path: "/employee/onboarding",
            icon: CheckCircle2,
            onboardingComplete,
          },
        ],
      },
      ...teamSection,
      {
        label: "My Work",
        items: [
          {
            label: "Attendance & Timesheets",
            path: "/employee/attendance",
            icon: CalendarDays,
          },
          {
            label: "Leave Management",
            path: "/employee/leave",
            icon: WalletCards,
          },
          {
            label: "Performance & Goals",
            path: "/employee/performance",
            icon: Target,
          },
        ],
      },
      {
        label: "My Resources",
        items: [
          { label: "Payslips", path: "/employee/payslips", icon: FileText },
          {
            label: "Employee Directory",
            path: "/employee/directory",
            icon: UsersRound,
          },
          {
            label: "Company Holidays",
            path: "/employee/holidays",
            icon: CalendarDays,
          },
          {
            label: "Refer a candidate",
            path: "/employee/referrals",
            icon: UserPlus,
          },
          {
            label: "Submit resignation",
            path: "/employee/resignation",
            icon: DoorOpen,
          },
        ],
      },
      {
        label: "Support",
        items: [
          {
            label: "Announcements",
            path: "/employee/announcements",
            icon: Bell,
          },
        ],
      },
    ];
  }, [managerCaps, showTeamNav, onboardingComplete]);
  const fallbackName =
    me?.email?.split("@")[0]?.replace(/[._-]/g, " ") || "Employee";
  const displayName =
    employeeData?.profile.name?.trim() ||
    fallbackName
      .split(" ")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  const role =
    me?.role
      ?.toLowerCase()
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ") || "Employee";
  const subtitle = [
    employeeData?.profile.designation || role,
    employeeData?.profile.department,
  ]
    .filter(Boolean)
    .join(" · ");
  const sidebarExpanded = mobileOpen || !collapsed;
  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-20 bg-black/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex flex-col border-r border-sidebar-border bg-sidebar transition-[width,transform] duration-200 ease-out lg:static lg:translate-x-0 ${
          sidebarExpanded ? "w-64" : "w-16"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div
          className={`flex h-16 border-b border-sidebar-border ${
            sidebarExpanded
              ? "items-center justify-between px-5"
              : "flex-col items-center justify-center gap-1 px-2"
          }`}
        >
          {sidebarExpanded && (
            <span className="text-lg font-bold tracking-tight text-indigo-600 dark:text-indigo-400">
              Picode HR
            </span>
          )}
          <button
            type="button"
            className="hidden rounded-md p-2 text-muted-foreground hover:bg-accent lg:inline-flex"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeft className="size-5" />
            ) : (
              <PanelLeftClose className="size-5" />
            )}
          </button>
          <button
            type="button"
            className="rounded-md p-2 lg:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X className="size-5" />
          </button>
        </div>
        <div
          className={`border-b border-sidebar-border ${
            sidebarExpanded ? "px-4 py-4" : "flex justify-center px-2 py-3"
          }`}
        >
          <div
            className={`flex items-center gap-3 ${sidebarExpanded ? "" : "justify-center"}`}
            title={sidebarExpanded ? undefined : displayName}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              {employeeData?.profile.initials ||
                displayName
                  .split(" ")
                  .map((x) => x[0])
                  .join("")
                  .slice(0, 2)}
            </span>
            {sidebarExpanded && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {subtitle}
                </p>
                {employeeError && (
                  <p role="alert" className="text-xs text-destructive">
                    Employee details could not be loaded.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-2 py-4 lg:px-3">
          {sections.map((section) => (
            <div key={section.label} className="mb-5">
              {sidebarExpanded && (
                <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  {section.label}
                </p>
              )}
              <div className="flex flex-col gap-1">
                {section.items.map((item) => {
                  const { label, path, icon: Icon } = item;
                  const complete =
                    "onboardingComplete" in item && item.onboardingComplete;
                  return (
                    <NavLink
                      key={path}
                      to={path}
                      title={sidebarExpanded ? undefined : label}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        [
                          "flex items-center gap-3 rounded-md py-2 text-sm font-medium transition-colors",
                          sidebarExpanded ? "px-3" : "justify-center px-2",
                          complete
                            ? isActive
                              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : "text-emerald-700 hover:bg-emerald-50/80 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                            : isActive
                              ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                        ].join(" ")
                      }
                    >
                      {complete ? (
                        <span className="grid size-4 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
                          <Check className="size-2.5" strokeWidth={3} />
                        </span>
                      ) : (
                        <Icon className="size-4 shrink-0" />
                      )}
                      {sidebarExpanded && (
                        <span className="truncate">{label}</span>
                      )}
                      {sidebarExpanded && complete ? (
                        <Check
                          className="ml-auto size-4 text-emerald-600 dark:text-emerald-400"
                          aria-hidden
                        />
                      ) : null}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-sidebar-border p-2">
          <NavLink
            to="/employee/settings"
            title={sidebarExpanded ? undefined : "Settings"}
            className={`flex items-center gap-3 rounded-md py-2 text-sm text-muted-foreground hover:bg-accent ${
              sidebarExpanded ? "px-3" : "justify-center px-2"
            }`}
          >
            <Settings className="size-4 shrink-0" />
            {sidebarExpanded && "Settings"}
          </NavLink>
          <button
            type="button"
            onClick={() => navigate("/help")}
            title={sidebarExpanded ? undefined : "Help & Support"}
            className={`flex w-full items-center gap-3 rounded-md py-2 text-left text-sm text-muted-foreground hover:bg-accent ${
              sidebarExpanded ? "px-3" : "justify-center px-2"
            }`}
          >
            <CircleHelp className="size-4 shrink-0" />
            {sidebarExpanded && "Help & Support"}
          </button>
        </div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-5" />
            </button>
            <div className="hidden items-center gap-3 text-sm text-muted-foreground sm:flex">
              <span>Employee Portal</span>
              <span>/</span>
              <span className="text-foreground">Workspace</span>
              <LastLoginBadge />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <PortalCheckoutButton />
            <ThemeToggle />
            <button
              onClick={() => navigate("/employee/announcements")}
              aria-label="Notifications"
              className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              <Bell className="size-5" />
              <span className="absolute right-1 top-1 size-2 rounded-full bg-red-500" />
            </button>
            <div className="flex items-center gap-2">
              <span className="hidden text-sm text-muted-foreground sm:block">
                {me?.email}
              </span>
              <Badge variant={ROLE_BADGE_VARIANT[me?.role ?? ""] ?? "default"}>
                {me?.role ?? "EMPLOYEE"}
              </Badge>
            </div>
            <button
              onClick={logout}
              className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              Logout
            </button>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
