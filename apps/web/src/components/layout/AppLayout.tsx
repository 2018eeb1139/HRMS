import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { PanelLeft, PanelLeftClose } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useApiQuery } from "../../api/hooks";
import { Badge } from "../ui/Badge";
import { visibleNavItems } from "./navConfig";
import { ThemeToggle } from "./ThemeToggle";
import { useSidebarCollapsed } from "./useSidebarCollapsed";
import { LastLoginBadge } from "./LastLoginBadge";

interface Notification {
  id: string;
  read: boolean;
}

const ROLE_BADGE_VARIANT: Record<
  string,
  "default" | "info" | "success" | "warning" | "purple" | "danger"
> = {
  ADMIN: "danger",
  HR: "info",
  MANAGER: "success",
  EMPLOYEE: "default",
};

export function AppLayout() {
  const { me, logout } = useAuth();
  const navigate = useNavigate();
  const role = me?.role ?? "";

  const { data: notifications } = useApiQuery<Notification[]>(
    ["notifications", "unread"],
    "/notifications?unreadOnly=true",
  );
  const unreadCount = notifications?.length ?? 0;

  const navItems = visibleNavItems(role);
  const { collapsed, toggleCollapsed } = useSidebarCollapsed(
    "picode_sidebar_collapsed_staff",
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-out ${
          collapsed ? "w-16" : "w-56"
        }`}
      >
        <div
          className={`flex border-b border-sidebar-border py-4 ${
            collapsed
              ? "flex-col items-center gap-2 px-2"
              : "items-center justify-between px-4"
          }`}
        >
          {!collapsed && (
            <span className="text-lg font-bold tracking-tight text-indigo-600 dark:text-indigo-400">
              Picode HR
            </span>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeft className="size-5" />
            ) : (
              <PanelLeftClose className="size-5" />
            )}
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
          {navItems.map((item, index) => {
            const Icon = item.icon;
            const showSectionHeading =
              !collapsed &&
              (index === 0 || item.section !== navItems[index - 1].section);

            return (
              <div key={item.path}>
                {showSectionHeading && (
                  <h2 className="px-3 pb-2 pt-4 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground first:pt-1">
                    {item.section}
                  </h2>
                )}
                <NavLink
                  to={item.path}
                  end={item.path === "/"}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    [
                      "relative flex items-center gap-2.5 rounded-md py-2 text-sm font-medium transition-colors",
                      collapsed ? "justify-center px-2" : "px-3",
                      isActive
                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    ].join(" ")
                  }
                >
                  <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {item.path === "/notifications" && unreadCount > 0 && (
                    <span
                      className={
                        collapsed
                          ? "absolute right-1 top-1 size-2 rounded-full bg-red-500"
                          : "ml-auto rounded-full bg-red-500 px-1.5 py-0.5 text-xs leading-none text-white"
                      }
                    >
                      {collapsed ? (
                        <span className="sr-only">{unreadCount} unread</span>
                      ) : unreadCount > 99 ? (
                        "99+"
                      ) : (
                        unreadCount
                      )}
                    </span>
                  )}
                </NavLink>
              </div>
            );
          })}
        </nav>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-6">
          <div className="hidden items-center gap-3 sm:flex">
            <span className="text-sm text-muted-foreground">Staff console</span>
            <LastLoginBadge />
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />

            {/* Notifications bell */}
            <button
              onClick={() => navigate("/notifications")}
              className="relative p-2 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-2 w-2 bg-red-500 rounded-full" />
              )}
            </button>

            {/* User info */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground hidden sm:block">
                {me?.email}
              </span>
              <Badge variant={ROLE_BADGE_VARIANT[role] ?? "default"}>
                {role}
              </Badge>
            </div>

            {/* Logout */}
            <button
              onClick={logout}
              className="text-sm text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-md hover:bg-accent transition-colors"
            >
              Logout
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
