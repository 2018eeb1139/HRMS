import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { OffboardingSettlementStatus } from "@picode-hr/shared";
import { apiSend } from "../api/client";
import { useApiQuery } from "../api/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Spinner,
  Textarea,
} from "../components/ui";

type ResignationOffboarding = {
  lastWorkingDate: string;
  assetsIssued: boolean;
  resignationReason: string | null;
  submittedByEmployeeAt: string | null;
  settlementStatus: OffboardingSettlementStatus;
  knowledgeTransferCompleted: boolean;
  managerApprovalReceived: boolean;
  assetsReturned: boolean;
};

type ResignationStatus = {
  canSubmit: boolean;
  offboarding: ResignationOffboarding | null;
};

const STATUS_KEY = ["employee-portal", "resignation"];

function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString();
}

function settlementLabel(status: OffboardingSettlementStatus): string {
  switch (status) {
    case "NOT_STARTED":
      return "Offboarding in progress";
    case "IN_PROGRESS":
      return "Final settlement in progress";
    case "COMPLETED":
      return "Offboarding completed";
    default:
      return status;
  }
}

export function Resignation() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useApiQuery<ResignationStatus>(
    STATUS_KEY,
    "/employee-portal/resignation",
  );
  const [lastWorkingDate, setLastWorkingDate] = useState("");
  const [assetsIssued, setAssetsIssued] = useState(false);
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () =>
      apiSend("/employee-portal/resignation", "POST", {
        lastWorkingDate,
        assetsIssued,
        reason: reason.trim() || undefined,
      }),
    onSuccess: async () => {
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: STATUS_KEY });
    },
    onError: (err: Error) => {
      setFormError(err.message || "Could not submit resignation");
    },
  });

  const checkpoints = useMemo(() => {
    const ob = data?.offboarding;
    if (!ob) return [];
    return [
      {
        label: "Knowledge transfer",
        done: ob.knowledgeTransferCompleted,
      },
      {
        label: "Manager approval",
        done: ob.managerApprovalReceived,
      },
      ...(ob.assetsIssued
        ? [{ label: "Assets returned", done: ob.assetsReturned }]
        : []),
    ];
  }, [data?.offboarding]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  if (error) {
    return (
      <PageHeader
        title="Resignation"
        subtitle="We could not load your resignation status."
      />
    );
  }

  const submitted = Boolean(data?.offboarding);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Submit resignation"
        subtitle="Your reporting manager and HR are notified immediately. They will guide knowledge transfer, manager approval, and final settlement."
      />

      {submitted && data?.offboarding ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Resignation submitted</h2>
              <p className="text-sm text-muted-foreground">
                Submitted on {fmtDate(data.offboarding.submittedByEmployeeAt)}
              </p>
            </div>
            <Badge variant="info">
              {settlementLabel(data.offboarding.settlementStatus)}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Last working day</dt>
                <dd className="font-medium">
                  {fmtDate(data.offboarding.lastWorkingDate)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Company assets</dt>
                <dd className="font-medium">
                  {data.offboarding.assetsIssued
                    ? "Issued — return pending HR confirmation"
                    : "None recorded"}
                </dd>
              </div>
              {data.offboarding.resignationReason ? (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Your reason</dt>
                  <dd className="mt-1 whitespace-pre-wrap">
                    {data.offboarding.resignationReason}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div>
              <p className="mb-2 text-sm font-medium">Offboarding progress</p>
              <ul className="space-y-2">
                {checkpoints.map((step) => (
                  <li
                    key={step.label}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <span>{step.label}</span>
                    <Badge variant={step.done ? "success" : "warning"}>
                      {step.done ? "Done" : "Pending"}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Resignation details</h2>
            <p className="text-sm text-muted-foreground">
              HR will be notified to start the standard offboarding checklist.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}
            <Field label="Last working day" required>
              <Input
                type="date"
                value={lastWorkingDate}
                onChange={(e) => setLastWorkingDate(e.target.value)}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={assetsIssued}
                onChange={(e) => setAssetsIssued(e.target.checked)}
                className="size-4 rounded border-input"
              />
              I have company assets (laptop, ID card, etc.) to return
            </label>
            <Field label="Reason (optional)">
              <Textarea
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Share context for HR — optional"
              />
            </Field>
            <Button
              disabled={!lastWorkingDate || submit.isPending}
              onClick={() => {
                setFormError(null);
                submit.mutate();
              }}
            >
              {submit.isPending ? "Submitting…" : "Submit resignation"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}