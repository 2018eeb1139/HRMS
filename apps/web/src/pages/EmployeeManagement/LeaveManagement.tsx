import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiSend } from "../../api/client";
import { useApiQuery } from "../../api/hooks";
import {
  Button,
  CardContent,
  CardHeader,
  Input,
  Modal,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  Tbody,
  Td,
  Textarea,
  Th,
  Thead,
  Tr,
} from "../../components/ui";
import { badge, Panel, Stat } from "./shared";

type LeaveBalance = {
  type: "CASUAL_LEAVE" | "SICK_LEAVE";
  entitlement: number;
  approved: number;
  pending: number;
  remaining: number;
};

type LeaveRequest = {
  id: string;
  leaveType: "CASUAL_LEAVE" | "SICK_LEAVE";
  durationType: "FULL_DAY" | "HALF_DAY";
  startDate: string;
  endDate: string | null;
  halfDaySession: "FIRST_HALF" | "SECOND_HALF" | null;
  days: number;
  reason: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  requestedAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
};

type LeaveBalanceResponse = {
  year: number;
  leaveTypes: Record<string, LeaveBalance>;
};

type LeaveForm = {
  leaveType: "CASUAL_LEAVE" | "SICK_LEAVE";
  durationType: "FULL_DAY" | "HALF_DAY";
  startDate: string;
  endDate: string;
  halfDaySession: "FIRST_HALF" | "SECOND_HALF";
  reason: string;
};

const BALANCE_KEY = ["employee-portal", "leave-balance"];
const REQUESTS_KEY = ["employee-portal", "leave-requests"];
const LEAVE_TYPE_OPTIONS = [
  { value: "CASUAL_LEAVE", label: "Casual leave" },
  { value: "SICK_LEAVE", label: "Sick leave" },
];

const toDisplayDays = (days: number) =>
  Number.isInteger(days)
    ? `${days} day${days === 1 ? "" : "s"}`
    : `${days} day`;

const formatDateRange = (startDate: string, endDate: string | null) => {
  if (!endDate || endDate === startDate) return startDate;
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const sameMonth =
    start.getUTCFullYear() === end.getUTCFullYear() &&
    start.getUTCMonth() === end.getUTCMonth();
  const startLabel = start.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const endLabel = end.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return sameMonth
    ? `${startLabel} – ${endLabel}`
    : `${startLabel} – ${endLabel}`;
};

const formatLeaveType = (value: string) =>
  value === "CASUAL_LEAVE" ? "Casual leave" : "Sick leave";

export function LeaveManagement() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    leaveType: "CASUAL_LEAVE",
    durationType: "FULL_DAY",
    startDate: "",
    endDate: "",
    halfDaySession: "FIRST_HALF",
    reason: "",
  });
  const queryClient = useQueryClient();

  const balanceQuery = useApiQuery<LeaveBalanceResponse>(
    BALANCE_KEY,
    "/employee-portal/leave/balance",
  );
  const requestsQuery = useApiQuery<LeaveRequest[]>(
    REQUESTS_KEY,
    "/employee-portal/leave",
  );

  const balance = balanceQuery.data?.leaveTypes ?? {};
  const leaveRows = requestsQuery.data ?? [];

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiSend<LeaveRequest>("/employee-portal/leave", "POST", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BALANCE_KEY });
      queryClient.invalidateQueries({ queryKey: REQUESTS_KEY });
      queryClient.invalidateQueries({
        queryKey: ["employee-portal", "dashboard"],
      });
      setOpen(false);
      setForm({
        leaveType: "CASUAL_LEAVE",
        durationType: "FULL_DAY",
        startDate: "",
        endDate: "",
        halfDaySession: "FIRST_HALF",
        reason: "",
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (requestId: string) =>
      apiSend<LeaveRequest>(
        `/employee-portal/leave/${requestId}/cancel`,
        "POST",
        {},
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BALANCE_KEY });
      queryClient.invalidateQueries({ queryKey: REQUESTS_KEY });
      queryClient.invalidateQueries({
        queryKey: ["employee-portal", "dashboard"],
      });
    },
  });

  const requestedDays = useMemo(() => {
    if (!form.startDate) return 0;
    if (form.durationType === "HALF_DAY") return 0.5;
    if (!form.endDate) return 0;
    const start = new Date(`${form.startDate}T00:00:00.000Z`);
    const end = new Date(`${form.endDate}T00:00:00.000Z`);
    const diffDays =
      Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    return Math.max(diffDays, 1);
  }, [form.durationType, form.endDate, form.startDate]);

  const selectedBalance = balance[form.leaveType] ?? {
    entitlement: 0,
    approved: 0,
    pending: 0,
    remaining: 0,
  };

  const handleSubmit = () => {
    if (!form.startDate) return;
    const payload = {
      leaveType: form.leaveType,
      durationType: form.durationType,
      startDate: form.startDate,
      endDate: form.durationType === "FULL_DAY" ? form.endDate : undefined,
      halfDaySession:
        form.durationType === "HALF_DAY" ? form.halfDaySession : undefined,
      reason: form.reason?.trim() || undefined,
    };
    createMutation.mutate(payload);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Leave management"
        subtitle="Requests go to your reporting manager and HR for approval"
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus data-icon="inline-start" />
            Apply for leave
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Casual leave"
          value={`${selectedBalance.remaining ?? 0} days`}
          detail={`Used ${selectedBalance.approved ?? 0} / Total ${balance.CASUAL_LEAVE?.entitlement ?? 24}`}
        />
        <Stat
          label="Sick leave"
          value={`${balance.SICK_LEAVE?.remaining ?? 0} days`}
          detail={`Used ${balance.SICK_LEAVE?.approved ?? 0} / Total ${balance.SICK_LEAVE?.entitlement ?? 6}`}
        />
        <Stat
          label="Pending requests"
          value={String(
            leaveRows.filter((entry) => entry.status === "PENDING").length,
          )}
          detail="Routed to manager & HR"
        />
        <Stat
          label="Leave year"
          value={String(balanceQuery.data?.year ?? new Date().getFullYear())}
          detail="Current entitlement cycle"
        />
      </div>
      <Panel>
        <CardHeader>
          <h2 className="font-semibold">Leave history</h2>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Leave type</Th>
                <Th>Duration</Th>
                <Th>Dates</Th>
                <Th>Reason</Th>
                <Th>Status</Th>
                <Th>Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {leaveRows.length === 0 ? (
                <Tr>
                  <Td
                    colSpan={6}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    No leave requests yet.
                  </Td>
                </Tr>
              ) : (
                leaveRows.map((row) => (
                  <Tr key={row.id}>
                    <Td>{formatLeaveType(row.leaveType)}</Td>
                    <Td>
                      {row.durationType === "HALF_DAY"
                        ? `Half day (${row.halfDaySession === "FIRST_HALF" ? "First half" : "Second half"})`
                        : `${toDisplayDays(row.days)}`}
                    </Td>
                    <Td>{formatDateRange(row.startDate, row.endDate)}</Td>
                    <Td>{row.reason ?? "—"}</Td>
                    <Td>
                      {row.status === "PENDING" ? (
                        <div className="flex flex-col gap-0.5">
                          {badge(row.status)}
                          <span className="text-xs text-muted-foreground">
                            Manager &amp; HR
                          </span>
                        </div>
                      ) : (
                        badge(row.status)
                      )}
                    </Td>
                    <Td>
                      {row.status === "PENDING" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={cancelMutation.isPending}
                          onClick={() => cancelMutation.mutate(row.id)}
                        >
                          Cancel
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </Td>
                  </Tr>
                ))
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Panel>
      <Modal open={open} onClose={() => setOpen(false)} title="Apply for leave">
        <div className="flex flex-col gap-4">
          <div className="rounded-md border bg-muted/30 p-3 text-sm">
            <div className="font-medium">Selected leave balance</div>
            <div className="mt-1 text-muted-foreground">
              {formatLeaveType(form.leaveType)}: {selectedBalance.remaining}{" "}
              remaining of {selectedBalance.entitlement} days
            </div>
            {form.startDate && (
              <div className="mt-1 text-muted-foreground">
                Requested duration: {requestedDays} day
                {requestedDays === 1 ? "" : "s"}
              </div>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              After you submit, your manager and HR can approve this request.
            </p>
          </div>

          <Select
            value={form.leaveType}
            onValueChange={(value) =>
              setForm((current) => ({ ...current, leaveType: value }))
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Leave type" />
            </SelectTrigger>
            <SelectContent>
              {LEAVE_TYPE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={form.durationType}
            onValueChange={(value) =>
              setForm((current) => ({
                ...current,
                durationType: value as "FULL_DAY" | "HALF_DAY",
              }))
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Duration" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="FULL_DAY">Full day</SelectItem>
              <SelectItem value="HALF_DAY">Half day</SelectItem>
            </SelectContent>
          </Select>

          {form.durationType === "HALF_DAY" ? (
            <>
              <Input
                type="date"
                aria-label="Leave date"
                value={form.startDate}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    startDate: event.target.value,
                    endDate: event.target.value,
                  }))
                }
              />
              <Select
                value={form.halfDaySession}
                onValueChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    halfDaySession: value as "FIRST_HALF" | "SECOND_HALF",
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Half-day session" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FIRST_HALF">First half</SelectItem>
                  <SelectItem value="SECOND_HALF">Second half</SelectItem>
                </SelectContent>
              </Select>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="date"
                aria-label="Start date"
                value={form.startDate}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    startDate: event.target.value,
                  }))
                }
              />
              <Input
                type="date"
                aria-label="End date"
                value={form.endDate}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    endDate: event.target.value,
                  }))
                }
              />
            </div>
          )}

          <Textarea
            placeholder="Reason for leave"
            value={form.reason}
            onChange={(event) =>
              setForm((current) => ({ ...current, reason: event.target.value }))
            }
          />

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Submitting..." : "Submit request"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
