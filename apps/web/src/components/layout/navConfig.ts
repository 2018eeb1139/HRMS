import {
  Activity,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  Clock3,
  ContactRound,
  FileText,
  LayoutDashboard,
  MessageSquareText,
  Network,
  Settings,
  ShieldCheck,
  UsersRound,
  UserPlus,
  FolderKanban,
  type LucideIcon,
} from "lucide-react";

export type Role = "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE";

export interface NavItem {
  label: string;
  path: string;
  roles: Role[];
  section: "Recruitment" | "Employee Management";
  icon: LucideIcon;
}

/** HR / admin console navigation (managers use the employee workspace). */
const STAFF_ROLES: Role[] = ["ADMIN", "HR"];

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    path: "/",
    roles: STAFF_ROLES,
    section: "Recruitment",
    icon: LayoutDashboard,
  },
  {
    label: "Roles",
    path: "/roles",
    roles: STAFF_ROLES,
    section: "Recruitment",
    icon: BriefcaseBusiness,
  },
  {
    label: "Candidates",
    path: "/candidates",
    roles: STAFF_ROLES,
    section: "Recruitment",
    icon: UsersRound,
  },
  {
    label: "Referrals",
    path: "/referrals",
    roles: STAFF_ROLES,
    section: "Recruitment",
    icon: UserPlus,
  },
  {
    label: "Interviews",
    path: "/interviews",
    roles: STAFF_ROLES,
    section: "Recruitment",
    icon: ContactRound,
  },
  {
    label: "Feedback",
    path: "/feedback",
    roles: STAFF_ROLES,
    section: "Recruitment",
    icon: MessageSquareText,
  },
  {
    label: "Offers",
    path: "/offers",
    roles: STAFF_ROLES,
    section: "Recruitment",
    icon: FileText,
  },
  {
    label: "Projects",
    path: "/projects",
    roles: STAFF_ROLES,
    section: "Recruitment",
    icon: FolderKanban,
  },
  {
    label: "Joining",
    path: "/joining",
    roles: STAFF_ROLES,
    section: "Recruitment",
    icon: Check,
  },
  {
    label: "Offboarding",
    path: "/offboarding",
    roles: ["ADMIN", "HR"],
    section: "Recruitment",
    icon: ShieldCheck,
  },
  {
    label: "Team resignations",
    path: "/team-resignations",
    roles: STAFF_ROLES,
    section: "Employee Management",
    icon: ShieldCheck,
  },
  {
    label: "Employees",
    path: "/employees",
    roles: ["ADMIN", "HR"],
    section: "Employee Management",
    icon: UsersRound,
  },
  {
    label: "Team timesheets",
    path: "/attendance",
    roles: STAFF_ROLES,
    section: "Employee Management",
    icon: Clock3,
  },
  {
    label: "Leave Management",
    path: "/leave",
    roles: STAFF_ROLES,
    section: "Employee Management",
    icon: CalendarDays,
  },
  {
    label: "Team org chart",
    path: "/team-org-chart",
    roles: STAFF_ROLES,
    section: "Employee Management",
    icon: Network,
  },
  {
    label: "Team leave approvals",
    path: "/team-leave",
    roles: ["ADMIN", "HR"],
    section: "Employee Management",
    icon: Check,
  },
  {
    label: "Team performance",
    path: "/team-performance",
    roles: ["ADMIN"],
    section: "Employee Management",
    icon: Activity,
  },
  {
    label: "Performance & Goals",
    path: "/performance",
    roles: ["HR"],
    section: "Employee Management",
    icon: Activity,
  },
  {
    label: "Employee Directory",
    path: "/employee-directory",
    roles: STAFF_ROLES,
    section: "Employee Management",
    icon: ContactRound,
  },
  {
    label: "Holidays",
    path: "/holidays",
    roles: STAFF_ROLES,
    section: "Employee Management",
    icon: CalendarDays,
  },
  {
    label: "Payslips",
    path: "/payslips",
    roles: ["ADMIN"],
    section: "Employee Management",
    icon: FileText,
  },
  {
    label: "Notifications",
    path: "/notifications",
    roles: STAFF_ROLES,
    section: "Employee Management",
    icon: Bell,
  },
  {
    label: "Admin",
    path: "/admin",
    roles: ["ADMIN"],
    section: "Employee Management",
    icon: Settings,
  },
];

export function visibleNavItems(role: string): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role as Role));
}
