import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DEFAULT_EMPLOYEE_PASSWORD,
  proposeEmployeeEmailFromName,
} from "@picode-hr/shared";
import { apiSend } from "../../api/client";
import { useApiQuery } from "../../api/hooks";
import {
  Button,
  Field,
  Input,
  Modal,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui";

const NO_MANAGER = "__none__";

type DirectoryEmployee = {
  id: string;
  name: string;
  department: string | null;
  designation: string | null;
};

type DirectoryResponse = {
  employees: DirectoryEmployee[];
  departments: string[];
};

type CreateEmployeeResponse = {
  employee: { id: string; email: string; name: string };
  loginEmail: string;
  temporaryPassword: string;
};

export function AddEmployeeModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [role, setRole] = useState<"EMPLOYEE" | "MANAGER">("EMPLOYEE");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [joinedDate, setJoinedDate] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [managerId, setManagerId] = useState(NO_MANAGER);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<CreateEmployeeResponse | null>(null);

  const directoryQuery = useApiQuery<DirectoryResponse>(
    ["users", "directory", "add-employee"],
    "/users/directory",
    { enabled: open },
  );

  const suggestedEmail = useMemo(
    () => (name.trim() ? proposeEmployeeEmailFromName(name) : ""),
    [name],
  );

  const departments = useMemo(() => {
    const fromApi = directoryQuery.data?.departments ?? [];
    const fromPeople = new Set(
      (directoryQuery.data?.employees ?? [])
        .map((e) => e.department)
        .filter((d): d is string => Boolean(d?.trim())),
    );
    for (const d of fromApi) fromPeople.add(d);
    return [...fromPeople].sort((a, b) => a.localeCompare(b));
  }, [directoryQuery.data]);

  const directoryEmployees = directoryQuery.data?.employees ?? [];
  const selectedManager =
    managerId === NO_MANAGER
      ? null
      : directoryEmployees.find((e) => e.id === managerId);

  useEffect(() => {
    if (open) {
      setName("");
      setRole("EMPLOYEE");
      setDepartment("");
      setDesignation("");
      setJoinedDate(new Date().toISOString().slice(0, 10));
      setManagerId(NO_MANAGER);
      setError(null);
      setSuccess(null);
    }
  }, [open]);

  const createMutation = useMutation({
    mutationFn: () =>
      apiSend<CreateEmployeeResponse>("/users/employees", "POST", {
        name: name.trim(),
        role,
        department: department.trim() || undefined,
        designation: designation.trim() || undefined,
        joinedDate,
        managerId: managerId === NO_MANAGER ? null : managerId,
      }),
    onSuccess: (data) => {
      setSuccess(data);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["employees", "management"] });
      void queryClient.invalidateQueries({ queryKey: ["users", "directory"] });
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  const handleClose = () => {
    setSuccess(null);
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Add employee">
      {success ? (
        <div className="flex flex-col gap-4 text-sm">
          <p>
            <span className="font-medium">{success.employee.name}</span> was
            added successfully.
          </p>
          <dl className="rounded-md border border-border bg-muted/40 p-3 space-y-2">
            <div>
              <dt className="text-muted-foreground">Sign-in email</dt>
              <dd className="font-mono font-medium">{success.loginEmail}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Temporary password</dt>
              <dd className="font-mono font-medium">
                {success.temporaryPassword}
              </dd>
            </div>
          </dl>
          <p className="text-muted-foreground">
            Share these credentials securely. The employee can sign in from the
            login page and should change their password when self-service reset
            is available.
          </p>
          <div className="flex justify-end">
            <Button type="button" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) {
              setError("Enter the employee's full name.");
              return;
            }
            createMutation.mutate();
          }}
        >
          <Field label="Full name" htmlFor="add-emp-name">
            <Input
              id="add-emp-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jordan Lee"
              autoFocus
            />
          </Field>
          {suggestedEmail && (
            <p className="text-xs text-muted-foreground">
              Login email will be{" "}
              <span className="font-mono text-foreground">{suggestedEmail}</span>{" "}
              (or the next available variant if taken). Default password:{" "}
              <span className="font-mono">{DEFAULT_EMPLOYEE_PASSWORD}</span>.
            </p>
          )}
          <Field label="Role" htmlFor="add-emp-role">
            <Select
              value={role}
              onValueChange={(value) => {
                if (value === "EMPLOYEE" || value === "MANAGER") setRole(value);
              }}
            >
              <SelectTrigger id="add-emp-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EMPLOYEE">Employee</SelectItem>
                <SelectItem value="MANAGER">Manager</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department" htmlFor="add-emp-dept">
              <Input
                id="add-emp-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Engineering"
                list="add-emp-dept-suggestions"
              />
              <datalist id="add-emp-dept-suggestions">
                {departments.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </Field>
            <Field label="Designation" htmlFor="add-emp-title">
              <Input
                id="add-emp-title"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="Software Engineer"
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Joined date" htmlFor="add-emp-joined">
              <Input
                id="add-emp-joined"
                type="date"
                value={joinedDate}
                onChange={(e) => setJoinedDate(e.target.value)}
              />
            </Field>
            <Field label="Reports to" htmlFor="add-emp-manager">
              <Select
                value={managerId}
                onValueChange={(value) =>
                  setManagerId(value ?? NO_MANAGER)
                }
              >
                <SelectTrigger id="add-emp-manager" className="w-full">
                  <SelectValue placeholder="Select manager">
                    {managerId === NO_MANAGER
                      ? "No manager"
                      : selectedManager
                        ? `${selectedManager.name}${
                            selectedManager.department
                              ? ` · ${selectedManager.department}`
                              : ""
                          }`
                        : "Select manager"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_MANAGER}>No manager</SelectItem>
                  {(directoryQuery.data?.employees ?? []).map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name}
                      {e.department ? ` · ${e.department}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Create employee
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}