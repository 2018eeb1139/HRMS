import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { apiSend } from "../../api/client";
import { useApiQuery } from "../../api/hooks";
import {
  Button,
  CardContent,
  CardHeader,
  PageHeader,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "../../components/ui";
import { Panel } from "./shared";

type ResignationRow = {
  offboardingId: string;
  trackingKey: string;
  employeeName: string;
  employeeEmail: string;
  department: string | null;
  designation: string | null;
  lastWorkingDate: string;
  resignationReason: string | null;
  submittedAt: string | null;
  assetsIssued: boolean;
};

type ManagerCapabilities = {
  canReviewResignations: boolean;
  pendingResignationCount: number;
};

const CAPABILITIES_KEY = ["employee-portal", "manager-capabilities"] as const;
const RESIGNATIONS_KEY = ["employee-portal", "team-resignations"] as const;

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString();
}

export function TeamResignations() {
  const { me } = useAuth();
  const isHrQueue =
    me?.role === "HR" || me?.role === "ADMIN" || me?.role === "MANAGER";
  const queryClient = useQueryClient();

  const capabilitiesQuery = useApiQuery<ManagerCapabilities>(
    [...CAPABILITIES_KEY],
    "/employee-portal/manager/capabilities",
  );

  const listQuery = useApiQuery<ResignationRow[]>(
    RESIGNATIONS_KEY,
    "/employee-portal/manager/resignations",
    { enabled: capabilitiesQuery.data?.canReviewResignations === true },
  );

  const acknowledgeMutation = useMutation({
    mutationFn: (offboardingId: string) =>
      apiSend(
        `/employee-portal/manager/resignations/${offboardingId}/acknowledge`,
        "POST",
        {},
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: RESIGNATIONS_KEY });
      void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
    },
  });

  const pendingCount =
    capabilitiesQuery.data?.pendingResignationCount ??
    listQuery.data?.length ??
    0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={isHrQueue ? "Resignation requests" : "Team resignations"}
        subtitle={
          isHrQueue
            ? "Employee-submitted resignations across the organization awaiting manager acknowledgment"
            : "Resignations from your direct reports — acknowledge to confirm you received the request"
        }
      />
      <Panel>
        {capabilitiesQuery.isSuccess &&
          !capabilitiesQuery.data?.canReviewResignations && (
            <p className="p-6 text-sm text-muted-foreground">
              You do not have resignations to review. Requests go to the
              employee&apos;s reporting manager and HR.
            </p>
          )}
        <CardHeader>
          <h2 className="font-semibold">Pending acknowledgments</h2>
          <p className="text-sm text-muted-foreground">
            {pendingCount} request{pendingCount === 1 ? "" : "s"} awaiting action
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Employee</Th>
                <Th>Last working day</Th>
                <Th>Submitted</Th>
                <Th>Reason</Th>
                <Th>Assets</Th>
                <Th className="text-right">Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {(listQuery.data ?? []).map((row) => (
                <Tr key={row.offboardingId}>
                  <Td>
                    <div className="font-medium">{row.employeeName}</div>
                    <div className="text-xs text-muted-foreground">
                      {row.employeeEmail}
                      {row.department ? ` · ${row.department}` : null}
                    </div>
                  </Td>
                  <Td>{fmtDate(row.lastWorkingDate)}</Td>
                  <Td>{fmtDate(row.submittedAt)}</Td>
                  <Td className="max-w-[200px] truncate text-sm">
                    {row.resignationReason ?? "—"}
                  </Td>
                  <Td>{row.assetsIssued ? "Issued" : "None"}</Td>
                  <Td className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={acknowledgeMutation.isPending}
                      onClick={() =>
                        acknowledgeMutation.mutate(row.offboardingId)
                      }
                    >
                      Acknowledge
                    </Button>
                  </Td>
                </Tr>
              ))}
              {listQuery.isSuccess && (listQuery.data?.length ?? 0) === 0 ? (
                <Tr>
                  <Td colSpan={6} className="text-center text-muted-foreground">
                    No pending resignations.
                  </Td>
                </Tr>
              ) : null}
            </Tbody>
          </Table>
        </CardContent>
      </Panel>
    </div>
  );
}