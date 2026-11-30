import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useApiQuery } from "../../api/hooks";
import {
  Button,
  CardContent,
  CardHeader,
  Input,
  PageHeader,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "../../components/ui";
import { AddEmployeeModal } from "./AddEmployeeModal";
import { AssignManagerModal } from "./AssignManagerModal";
import { AssignProjectModal } from "./AssignProjectModal";
import { ResetEmployeePasswordModal } from "./ResetEmployeePasswordModal";
import { badge, Panel, Stat } from "./shared";

type EmployeeRow = {
  id: string;
  name: string;
  initials: string;
  email: string;
  department: string | null;
  designation: string | null;
  status: string;
  joinedDate: string | null;
  manager: string | null;
  managerId: string | null;
  projects: Array<{ id: string; name: string }>;
};

type ManagementResponse = {
  employees: EmployeeRow[];
  departments: string[];
  stats: { total: number; active: number; onLeave: number };
  pagination: { total: number; skip: number; take: number };
};

const PAGE_SIZE_OPTIONS = [5, 10] as const;

const STATUS_OPTIONS = [
  { value: "all", label: "All status" },
  { value: "ACTIVE", label: "Active" },
  { value: "ON_LEAVE", label: "On leave" },
  { value: "PROBATION", label: "Probation" },
  { value: "PIP", label: "PIP" },
] as const;

export function Employees() {
  const { me } = useAuth();
  const canAssign = me?.role === "ADMIN" || me?.role === "HR";
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10);
  const [assignProjectTarget, setAssignProjectTarget] =
    useState<EmployeeRow | null>(null);
  const [assignManagerTarget, setAssignManagerTarget] =
    useState<EmployeeRow | null>(null);
  const [addEmployeeOpen, setAddEmployeeOpen] = useState(false);
  const [resetPasswordTarget, setResetPasswordTarget] =
    useState<EmployeeRow | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(query.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [search, department, status, pageSize]);

  const skip = (page - 1) * pageSize;

  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (department !== "all") params.set("department", department);
  if (status !== "all") params.set("status", status);
  params.set("skip", String(skip));
  params.set("take", String(pageSize));
  const queryString = params.toString();

  const { data, isLoading, error } = useApiQuery<ManagementResponse>(
    ["employees", "management", search, department, status, page, pageSize],
    `/users/employees/management?${queryString}`,
  );

  const employees = data?.employees ?? [];
  const filteredTotal = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(filteredTotal / pageSize));
  const departments = useMemo(
    () => data?.departments ?? [],
    [data?.departments],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Employees"
        subtitle="Manage your people, profiles, and employment records"
        actions={
          canAssign ? (
            <Button type="button" onClick={() => setAddEmployeeOpen(true)}>
              <Plus data-icon="inline-start" />
              Add employee
            </Button>
          ) : undefined
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat
          label="Total employees"
          value={String(data?.stats.total ?? "—")}
          detail="All employee records"
        />
        <Stat
          label="Active"
          value={String(data?.stats.active ?? "—")}
          detail="Status: active"
        />
        <Stat
          label="On leave"
          value={String(data?.stats.onLeave ?? "—")}
          detail="Status: on leave"
        />
      </div>
      <Panel>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-semibold">Employee directory</h2>
              <p className="text-sm text-muted-foreground">
                Search and filter all employee records
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input
                  aria-label="Search employees"
                  className="pl-9"
                  placeholder="Search employees"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <Select
                value={department}
                onValueChange={(value) => setDepartment(value ?? "all")}
              >
                <SelectTrigger className="w-full sm:w-44">
                  <SelectValue placeholder="Department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept} value={dept}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={status}
                onValueChange={(value) => setStatus(value ?? "all")}
              >
                <SelectTrigger className="w-full sm:w-36">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {error && (
            <p role="alert" className="p-4 text-sm text-destructive">
              {error.message}
            </p>
          )}
          {isLoading && (
            <p className="p-4 text-sm text-muted-foreground">Loading employees…</p>
          )}
          <Table>
            <Thead>
              <Tr>
                <Th>Employee</Th>
                <Th>Department</Th>
                <Th>Designation</Th>
                <Th>Manager</Th>
                <Th>Projects</Th>
                <Th>Joined</Th>
                <Th>Status</Th>
                {canAssign && <Th className="text-right">Actions</Th>}
              </Tr>
            </Thead>
            <Tbody>
              {employees.map((e) => (
                <Tr key={e.id}>
                  <Td>
                    <Link
                      to={`/employees/${e.id}`}
                      className="flex items-center gap-3 font-medium"
                    >
                      <span className="flex size-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {e.initials}
                      </span>
                      <span>
                        <span className="block">{e.name}</span>
                        <span className="block text-xs font-normal text-muted-foreground">
                          {e.email}
                        </span>
                      </span>
                    </Link>
                  </Td>
                  <Td>{e.department ?? "—"}</Td>
                  <Td>{e.designation ?? "—"}</Td>
                  <Td>{e.manager ?? "—"}</Td>
                  <Td className="max-w-[12rem] truncate text-sm">
                    {e.projects.length > 0
                      ? e.projects.map((p) => p.name).join(", ")
                      : "—"}
                  </Td>
                  <Td>
                    {e.joinedDate
                      ? new Date(e.joinedDate).toLocaleDateString()
                      : "—"}
                  </Td>
                  <Td>{badge(e.status)}</Td>
                  {canAssign && (
                    <Td className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAssignManagerTarget(e)}
                        >
                          Assign manager
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAssignProjectTarget(e)}
                        >
                          Assign project
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setResetPasswordTarget(e)}
                        >
                          Reset password
                        </Button>
                      </div>
                    </Td>
                  )}
                </Tr>
              ))}
              {!isLoading && employees.length === 0 && (
                <Tr>
                  <Td
                    colSpan={canAssign ? 8 : 7}
                    className="text-center text-muted-foreground"
                  >
                    No employees match your filters.
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
          <div className="flex flex-col gap-4 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground whitespace-nowrap">
                Rows per page
              </span>
              <Select
                value={String(pageSize)}
                onValueChange={(value) => {
                  const next = Number(value);
                  if (PAGE_SIZE_OPTIONS.includes(next as (typeof PAGE_SIZE_OPTIONS)[number])) {
                    setPageSize(next as (typeof PAGE_SIZE_OPTIONS)[number]);
                  }
                }}
              >
                <SelectTrigger className="w-20" aria-label="Rows per page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-sm text-muted-foreground">
                {filteredTotal === 0
                  ? "No results"
                  : `${skip + 1}–${Math.min(skip + pageSize, filteredTotal)} of ${filteredTotal}`}
              </span>
            </div>
            <Pagination className="mx-0 w-auto justify-end">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    disabled={page <= 1 || isLoading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  />
                </PaginationItem>
                <PaginationItem>
                  <span className="px-2 text-sm text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext
                    disabled={page >= totalPages || isLoading || filteredTotal === 0}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </CardContent>
      </Panel>

      {canAssign && (
        <AddEmployeeModal
          open={addEmployeeOpen}
          onClose={() => setAddEmployeeOpen(false)}
        />
      )}
      {resetPasswordTarget && (
        <ResetEmployeePasswordModal
          open
          employeeId={resetPasswordTarget.id}
          employeeName={resetPasswordTarget.name}
          employeeEmail={resetPasswordTarget.email}
          onClose={() => setResetPasswordTarget(null)}
        />
      )}
      {assignManagerTarget && (
        <AssignManagerModal
          open
          employeeId={assignManagerTarget.id}
          employeeName={assignManagerTarget.name}
          currentManagerId={assignManagerTarget.managerId}
          onClose={() => setAssignManagerTarget(null)}
        />
      )}
      {assignProjectTarget && (
        <AssignProjectModal
          open
          employeeId={assignProjectTarget.id}
          employeeName={assignProjectTarget.name}
          assignedProjectIds={assignProjectTarget.projects.map((p) => p.id)}
          onClose={() => setAssignProjectTarget(null)}
        />
      )}
    </div>
  );
}