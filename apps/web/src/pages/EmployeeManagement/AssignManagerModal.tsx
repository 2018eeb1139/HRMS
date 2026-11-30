import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiSend } from "../../api/client";
import { useApiQuery } from "../../api/hooks";
import {
  Button,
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
};

export function AssignManagerModal({
  open,
  employeeId,
  employeeName,
  currentManagerId,
  onClose,
}: {
  open: boolean;
  employeeId: string;
  employeeName: string;
  currentManagerId: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [managerId, setManagerId] = useState(
    currentManagerId ?? NO_MANAGER,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setManagerId(currentManagerId ?? NO_MANAGER);
      setError(null);
    }
  }, [open, currentManagerId]);

  const directoryQuery = useApiQuery<DirectoryResponse>(
    ["users", "directory", "manager-pick"],
    "/users/directory",
    { enabled: open },
  );

  const assignMutation = useMutation({
    mutationFn: () =>
      apiSend(`/users/employees/${employeeId}/manager`, "PUT", {
        managerId: managerId === NO_MANAGER ? null : managerId,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["employees", "management"] });
      void queryClient.invalidateQueries({
        queryKey: ["employees", "profile", employeeId],
      });
      setError(null);
      onClose();
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  const candidates = (directoryQuery.data?.employees ?? []).filter(
    (e) => e.id !== employeeId,
  );
  const selected =
    managerId === NO_MANAGER
      ? null
      : candidates.find((e) => e.id === managerId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Assign manager — ${employeeName}`}
    >
      <div className="flex flex-col gap-4">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Select
          value={managerId}
          onValueChange={(value) => setManagerId(value ?? NO_MANAGER)}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select manager">
              {managerId === NO_MANAGER
                ? "No manager"
                : (selected?.name ?? "Select manager")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_MANAGER}>No manager</SelectItem>
            {candidates.map((person) => (
              <SelectItem key={person.id} value={person.id}>
                {person.name}
                {person.department ? ` — ${person.department}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {directoryQuery.isSuccess && candidates.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No other employees in the directory to assign as manager.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={assignMutation.isPending}
            onClick={() => assignMutation.mutate()}
          >
            {assignMutation.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}