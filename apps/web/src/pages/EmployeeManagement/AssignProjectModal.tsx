import { useState } from "react";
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

type ProjectRow = { id: string; name: string };

export function AssignProjectModal({
  open,
  employeeId,
  employeeName,
  assignedProjectIds,
  onClose,
}: {
  open: boolean;
  employeeId: string;
  employeeName: string;
  assignedProjectIds: string[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [projectId, setProjectId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const projectsQuery = useApiQuery<ProjectRow[]>(
    ["projects", "list"],
    "/projects",
    { enabled: open },
  );

  const assignMutation = useMutation({
    mutationFn: () =>
      apiSend(`/projects/${projectId}/assignments`, "POST", { employeeId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["employees", "management"] });
      void queryClient.invalidateQueries({
        queryKey: ["employees", "profile", employeeId],
      });
      setProjectId("");
      setError(null);
      onClose();
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  const available = (projectsQuery.data ?? []).filter(
    (p) => !assignedProjectIds.includes(p.id),
  );
  const selectedProject = available.find((p) => p.id === projectId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Assign project — ${employeeName}`}
    >
      <div className="flex flex-col gap-4">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Select
          value={projectId}
          onValueChange={(value) => setProjectId(value ?? "")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select project">
              {selectedProject?.name}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {available.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {projectsQuery.isSuccess && available.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No unassigned projects available (all projects are already linked or
            none exist).
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!projectId || assignMutation.isPending}
            onClick={() => assignMutation.mutate()}
          >
            {assignMutation.isPending ? "Assigning…" : "Assign"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}