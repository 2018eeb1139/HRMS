import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { apiSend } from "../../api/client";
import { useApiQuery } from "../../api/hooks";
import {
  Button,
  CardContent,
  CardHeader,
  Modal,
  PageHeader,
  Table,
  Tbody,
  Td,
  Textarea,
  Th,
  Thead,
  Tr,
} from "../../components/ui";
import { badge, Panel } from "./shared";

type LeaveRequest = {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string | null;
  days: number;
  reason: string | null;
  status: string;
  requestedAt: string;
  employee?: { id: string; name: string; email: string };
};

type ManagerCapabilities = {
  canApproveLeave: boolean;
  pendingLeaveCount: number;
};

const CAPABILITIES_KEY = ["employee-portal", "manager-capabilities"] as const;
const REQUESTS_KEY = ["employee-portal", "team-leave-requests"] as const;

const LEAVE_REQUESTS_PATH =
  "/employee-portal/manager/leave/requests?status=PENDING";

function leaveActionPath(id: string, action: "approve" | "reject") {
  return `/employee-portal/manager/leave/requests/${id}/${action}`;
}

export function TeamLeaveApprovals() {
  const { me } = useAuth();
  const isHrQueue =
    me?.role === "HR" || me?.role === "ADMIN" || me?.role === "MANAGER";
  const queryClient = useQueryClient();
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const capabilitiesQuery = useApiQuery<ManagerCapabilities>(
    [...CAPABILITIES_KEY],
    "/employee-portal/manager/capabilities",
  );

  const requestsQuery = useApiQuery<LeaveRequest[]>(
    REQUESTS_KEY,
    LEAVE_REQUESTS_PATH,
    { enabled: capabilitiesQuery.data?.canApproveLeave === true },
  );

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      apiSend(leaveActionPath(id, "approve"), "POST"),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: REQUESTS_KEY });
      void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiSend(leaveActionPath(id, "reject"), "POST", { reason }),
    onSuccess: () => {
      setRejectId(null);
      setRejectReason("");
      void queryClient.invalidateQueries({ queryKey: REQUESTS_KEY });
      void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
    },
  });

  const pendingCount =
    capabilitiesQuery.data?.pendingLeaveCount ?? requestsQuery.data?.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={isHrQueue ? "Leave approvals" : "Team leave approvals"}
        subtitle={
          isHrQueue
            ? "Pending leave across the organization — managers also approve their teams"
            : "Pending leave from your immediate direct reports"
        }
      />
      <Panel>
        {capabilitiesQuery.isSuccess &&
          !capabilitiesQuery.data?.canApproveLeave && (
            <p className="p-6 text-sm text-muted-foreground">
              You do not have permission to approve leave. Requests are routed to
              the employee&apos;s manager and HR.
            </p>
          )}
        <CardHeader>
          <h2 className="font-semibold">Pending requests</h2>
          <p className="text-sm text-muted-foreground">
            {pendingCount} request{pendingCount === 1 ? "" : "s"} awaiting action
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Employee</Th>
                <Th>Type</Th>
                <Th>Dates</Th>
                <Th>Days</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {(requestsQuery.data ?? []).map((row) => (
                <Tr key={row.id}>
                  <Td>{row.employee?.name ?? "—"}</Td>
                  <Td>{row.leaveType.replace("_", " ")}</Td>
                  <Td>
                    {row.startDate}
                    {row.endDate && row.endDate !== row.startDate
                      ? ` – ${row.endDate}`
                      : ""}
                  </Td>
                  <Td>{row.days}</Td>
                  <Td>{badge(row.status)}</Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        onClick={() => approveMutation.mutate(row.id)}
                        disabled={approveMutation.isPending}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setRejectId(row.id)}
                      >
                        Reject
                      </Button>
                    </div>
                  </Td>
                </Tr>
              ))}
              {requestsQuery.isSuccess && (requestsQuery.data?.length ?? 0) === 0 && (
                <Tr>
                  <Td colSpan={6} className="text-center text-muted-foreground">
                    No pending leave requests.
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Panel>

      <Modal
        open={rejectId !== null}
        onClose={() => setRejectId(null)}
        title="Reject leave request"
      >
        <div className="flex flex-col gap-4">
          <Textarea
            placeholder="Reason for rejection (optional)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            rows={4}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={rejectMutation.isPending || !rejectId}
              onClick={() =>
                rejectId &&
                rejectMutation.mutate({ id: rejectId, reason: rejectReason })
              }
            >
              Reject request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}