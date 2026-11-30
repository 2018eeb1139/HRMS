import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ExternalLink, Upload } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { EmployeeOnboardingDocumentKind } from "@picode-hr/shared";
import { apiUpload, apiSend } from "../api/client";
import { useApiQuery } from "../api/hooks";
import {
  Button,
  CardContent,
  PageHeader,
  Spinner,
} from "../components/ui";
import { Panel } from "./EmployeeManagement/shared";

const COMPANY_OVERVIEW_URL =
  import.meta.env.VITE_COMPANY_OVERVIEW_URL ??
  "/PiCode%20Employee%20Onboarding%20Deck.pptx";

type OnboardingChecklist = {
  progress: {
    complete: boolean;
    completedCount: number;
    totalCount: number;
    percent: number;
    tasks: Array<{ key: string; label: string; done: boolean }>;
  };
  documents: Array<{
    id: string;
    kind: EmployeeOnboardingDocumentKind;
    fileName: string;
    uploadedAt: string;
  }>;
  policiesAcknowledgedAt: string | null;
  companyOverviewAcknowledgedAt: string | null;
};

type JourneyStep = 1 | 2 | 3 | 4;

const CHECKLIST_KEY = ["employee-portal", "onboarding"];

const STEP_LABELS = [
  "Upload documents",
  "Profile details",
  "Company overview",
  "Acknowledge policies",
] as const;

const DOCUMENT_LABELS: Record<EmployeeOnboardingDocumentKind, string> = {
  ID_PROOF: "Government ID proof",
  ADDRESS_PROOF: "Address proof",
  EDUCATION_CERTIFICATE: "Education certificate (optional)",
};

const REQUIRED_UPLOADS: EmployeeOnboardingDocumentKind[] = [
  "ID_PROOF",
  "ADDRESS_PROOF",
];

function OnboardingStep({
  index,
  label,
  state,
}: {
  index: number;
  label: string;
  state: "done" | "current" | "upcoming";
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {state === "done" ? (
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
          <Check className="size-3" strokeWidth={3} />
        </span>
      ) : (
        <span
          className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${
            state === "current"
              ? "bg-indigo-500 text-white"
              : "border border-border text-muted-foreground"
          }`}
        >
          {index}
        </span>
      )}
      <span
        className={`truncate text-sm ${
          state === "upcoming" ? "text-muted-foreground" : "text-foreground"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

function stepState(
  stepIndex: JourneyStep,
  journeyStep: JourneyStep,
  taskDone: boolean,
): "done" | "current" | "upcoming" {
  if (taskDone) return "done";
  if (stepIndex === journeyStep) return "current";
  return "upcoming";
}

function taskKeyForStep(step: JourneyStep): string {
  switch (step) {
    case 1:
      return "documents";
    case 2:
      return "profile";
    case 3:
      return "company";
    case 4:
      return "policies";
  }
}

function taskDoneForStep(
  tasks: OnboardingChecklist["progress"]["tasks"],
  step: JourneyStep,
): boolean {
  return tasks.find((task) => task.key === taskKeyForStep(step))?.done ?? false;
}

function firstIncompleteStep(
  tasks: OnboardingChecklist["progress"]["tasks"],
): JourneyStep {
  for (const step of [1, 2, 3, 4] as const) {
    if (!taskDoneForStep(tasks, step)) return step;
  }
  return 4;
}

export function EmployeeOnboarding() {
  const queryClient = useQueryClient();
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [journeyStep, setJourneyStep] = useState<JourneyStep>(1);
  const [hydrated, setHydrated] = useState(false);
  const [hasOpenedOverview, setHasOpenedOverview] = useState(false);

  const { data, isLoading, error } = useApiQuery<OnboardingChecklist>(
    CHECKLIST_KEY,
    "/employee-portal/onboarding",
  );

  useEffect(() => {
    if (!data || hydrated) return;
    if (data.progress.complete) {
      setJourneyStep(4);
    } else {
      setJourneyStep(firstIncompleteStep(data.progress.tasks));
    }
    if (data.companyOverviewAcknowledgedAt) {
      setHasOpenedOverview(true);
    }
    setHydrated(true);
  }, [data, hydrated]);

  const acknowledgePolicies = useMutation({
    mutationFn: () =>
      apiSend("/employee-portal/onboarding/policies/acknowledge", "POST", {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CHECKLIST_KEY });
      void queryClient.invalidateQueries({
        queryKey: ["employee-portal", "dashboard"],
      });
    },
  });

  const acknowledgeCompany = useMutation({
    mutationFn: () =>
      apiSend(
        "/employee-portal/onboarding/company-overview/acknowledge",
        "POST",
        {},
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CHECKLIST_KEY });
      void queryClient.invalidateQueries({
        queryKey: ["employee-portal", "dashboard"],
      });
    },
  });

  const upload = async (kind: EmployeeOnboardingDocumentKind, file: File) => {
    setUploadError(null);
    try {
      await apiUpload(`/employee-portal/onboarding/documents/${kind}`, file);
      await queryClient.invalidateQueries({ queryKey: CHECKLIST_KEY });
      await queryClient.invalidateQueries({
        queryKey: ["employee-portal", "dashboard"],
      });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Document upload failed",
      );
    }
  };

  if (isLoading || !hydrated) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  if (error || !data) {
    return (
      <PageHeader
        title="Onboarding checklist"
        subtitle="We could not load your onboarding tasks."
      />
    );
  }

  const tasks = data.progress.tasks;
  const documentsDone = taskDoneForStep(tasks, 1);
  const profileDone = taskDoneForStep(tasks, 2);
  const companyDone = taskDoneForStep(tasks, 3);
  const policiesDone = taskDoneForStep(tasks, 4);
  const uploadedKinds = new Set(data.documents.map((doc) => doc.kind));

  function handleBack() {
    if (journeyStep === 1) return;
    setJourneyStep((journeyStep - 1) as JourneyStep);
  }

  function handleNext() {
    if (journeyStep === 1 && documentsDone) setJourneyStep(2);
    else if (journeyStep === 2 && profileDone) setJourneyStep(3);
    else if (journeyStep === 3 && companyDone) setJourneyStep(4);
  }

  const canGoNext =
    (journeyStep === 1 && documentsDone) ||
    (journeyStep === 2 && profileDone) ||
    (journeyStep === 3 && companyDone);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Onboarding checklist
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Complete these steps so HR can finalize your joining.
        </p>
      </div>

      <section className="rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
          <div className="shrink-0 pr-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Progress
            </p>
            <p className="text-base font-semibold tabular-nums">
              {data.progress.percent}% complete
            </p>
          </div>
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEP_LABELS.map((label, index) => {
              const step = (index + 1) as JourneyStep;
              return (
                <OnboardingStep
                  key={label}
                  index={step}
                  label={label}
                  state={stepState(
                    step,
                    journeyStep,
                    taskDoneForStep(tasks, step),
                  )}
                />
              );
            })}
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all"
            style={{ width: `${data.progress.percent}%` }}
          />
        </div>
      </section>

      <div className="flex min-w-0 flex-col gap-4">
        {journeyStep === 1 && (
          <Panel>
            <CardContent className="space-y-4 pt-6">
              <div>
                <h2 className="text-base font-semibold">Upload documents</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  ID and address proof are required. PDF or image files up to 10
                  MB.
                </p>
              </div>
              {uploadError ? (
                <p role="alert" className="text-sm text-destructive">
                  {uploadError}
                </p>
              ) : null}
              {REQUIRED_UPLOADS.map((kind) => {
                const uploaded = data.documents.find(
                  (doc) => doc.kind === kind,
                );
                return (
                  <div
                    key={kind}
                    className="flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-medium">{DOCUMENT_LABELS[kind]}</p>
                      <p className="text-xs text-muted-foreground">
                        {uploaded
                          ? `Uploaded ${uploaded.fileName}`
                          : "Not uploaded yet"}
                      </p>
                    </div>
                    <div>
                      <input
                        ref={(el) => {
                          fileInputs.current[kind] = el;
                        }}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void upload(kind, file);
                          event.target.value = "";
                        }}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant={uploaded ? "outline" : "default"}
                        onClick={() => fileInputs.current[kind]?.click()}
                      >
                        <Upload className="size-4" data-icon="inline-start" />
                        {uploaded ? "Replace" : "Upload"}
                      </Button>
                    </div>
                  </div>
                );
              })}
              <div className="rounded-md border border-dashed border-border p-3">
                <p className="text-sm font-medium">
                  {DOCUMENT_LABELS.EDUCATION_CERTIFICATE}
                </p>
                <p className="text-xs text-muted-foreground">
                  {uploadedKinds.has("EDUCATION_CERTIFICATE")
                    ? data.documents.find(
                        (d) => d.kind === "EDUCATION_CERTIFICATE",
                      )?.fileName
                    : "Optional — you can skip this for now"}
                </p>
                <input
                  ref={(el) => {
                    fileInputs.current.EDUCATION_CERTIFICATE = el;
                  }}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  className="mt-2 block text-sm"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void upload("EDUCATION_CERTIFICATE", file);
                    event.target.value = "";
                  }}
                />
              </div>
              {!documentsDone && (
                <p className="text-sm text-muted-foreground">
                  Upload both required documents to continue.
                </p>
              )}
            </CardContent>
          </Panel>
        )}

        {journeyStep === 2 && (
          <Panel>
            <CardContent className="space-y-4 pt-6">
              <div>
                <h2 className="text-base font-semibold">Profile details</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add your personal phone and emergency contact so HR can reach
                  you when needed.
                </p>
              </div>
              <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                <li>Personal phone number</li>
                <li>Emergency contact name</li>
                <li>Emergency contact phone</li>
              </ul>
              {profileDone ? (
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  Profile details look complete.
                </p>
              ) : (
                <Link
                  to="/employee/profile"
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent"
                >
                  Edit profile
                </Link>
              )}
              {!profileDone && (
                <p className="text-sm text-muted-foreground">
                  Save your profile, then return here and use Next.
                </p>
              )}
            </CardContent>
          </Panel>
        )}

        {journeyStep === 3 && (
          <Panel>
            <CardContent className="space-y-4 pt-6">
              <div>
                <h2 className="text-base font-semibold">Company overview</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Review our company presentation to learn about our mission,
                  values, teams, and ways of working.
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
                <p className="text-sm text-foreground">
                  Open the presentation (PowerPoint), then confirm you have
                  reviewed it.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setHasOpenedOverview(true);
                    window.open(
                      COMPANY_OVERVIEW_URL,
                      "_blank",
                      "noopener,noreferrer",
                    );
                  }}
                >
                  <ExternalLink className="size-4" data-icon="inline-start" />
                  Open company overview
                </Button>
              </div>
              {data.companyOverviewAcknowledgedAt ? (
                <p className="font-medium text-foreground">
                  Completed on{" "}
                  {new Date(data.companyOverviewAcknowledgedAt).toLocaleString()}
                </p>
              ) : (
                <Button
                  disabled={
                    acknowledgeCompany.isPending || !hasOpenedOverview
                  }
                  onClick={() => acknowledgeCompany.mutate()}
                >
                  {acknowledgeCompany.isPending
                    ? "Saving…"
                    : "I have reviewed the company overview"}
                </Button>
              )}
              {!hasOpenedOverview && !companyDone ? (
                <p className="text-sm text-muted-foreground">
                  Open the presentation before marking this step complete.
                </p>
              ) : null}
            </CardContent>
          </Panel>
        )}

        {journeyStep === 4 && (
          <Panel>
            <CardContent className="space-y-4 pt-6">
              <div>
                <h2 className="text-base font-semibold">Company policies</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Read and acknowledge the employee code of conduct, data
                  privacy, and workplace safety policies.
                </p>
              </div>
              <p className="text-sm text-muted-foreground">
                By acknowledging, you confirm you have read our policies on
                respectful workplace conduct, confidential information handling,
                acceptable use of company systems, and statutory safety
                obligations.
              </p>
              {data.policiesAcknowledgedAt ? (
                <p className="font-medium text-foreground">
                  Acknowledged on{" "}
                  {new Date(data.policiesAcknowledgedAt).toLocaleString()}
                </p>
              ) : (
                <Button
                  disabled={acknowledgePolicies.isPending}
                  onClick={() => acknowledgePolicies.mutate()}
                >
                  {acknowledgePolicies.isPending
                    ? "Saving…"
                    : "I acknowledge these policies"}
                </Button>
              )}
              {data.progress.complete ? (
                <p className="border-t border-border pt-4 text-center text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  Onboarding checklist complete — welcome to the team!
                </p>
              ) : null}
            </CardContent>
          </Panel>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={journeyStep === 1}
          >
            Back
          </Button>
          {journeyStep < 4 ? (
            <Button onClick={handleNext} disabled={!canGoNext}>
              Next
            </Button>
          ) : data.progress.complete ? (
            <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              All done
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">
              Acknowledge policies to finish
            </span>
          )}
        </div>
      </div>
    </div>
  );
}