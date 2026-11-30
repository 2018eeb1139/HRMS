import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { useApiMutation, useApiQuery } from "../../api/hooks";
import { Button, CardContent } from "../../components/ui";
import { Panel } from "./shared";
import { StarRating } from "./StarRating";

type AssignedProject = {
  id: string;
  name: string;
  status: string;
};

type Goal = {
  id: string;
  title: string;
  update: string;
  expanded: boolean;
};

type JourneyStep = 1 | 2 | 3;

type PerformanceReview = {
  cycleLabel: string;
  reviewDueAt: string | null;
  performanceStatus: string;
  submitted: boolean;
  journeyStep: JourneyStep;
  goals: Array<{ id: string; title: string; update: string }>;
  selfAssessment: {
    achievement: string;
    challenge: string;
    improvement: string;
  };
  lastSavedAt: string | null;
  submittedAt: string | null;
  reviewer: { name: string; role: string } | null;
  managerFeedback: {
    feedback: string;
    rating: number | null;
    completedAt: string | null;
  } | null;
};

const PERFORMANCE_REVIEW_KEY = ["employee-portal", "performance-review"] as const;

const MAX_CHARS = 500;
const MAX_GOALS = 5;
const MIN_GOALS = 3;

function formatSavedLabel(savedAt: string | null): string {
  if (!savedAt) return "not saved yet";
  const saved = new Date(savedAt).getTime();
  const minutes = Math.floor((Date.now() - saved) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  return new Date(savedAt).toLocaleString();
}

function formatReviewStepLabel(reviewDueAt: string | null): string {
  if (!reviewDueAt) return "Manager review";
  const due = new Date(reviewDueAt);
  return `Manager review · ${due.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })}`;
}

function reviewerInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function ReviewStep({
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
  stepIndex: 1 | 2 | 3 | 4,
  journeyStep: JourneyStep,
  submitted: boolean,
  performanceStatus: string,
): "done" | "current" | "upcoming" {
  if (stepIndex === 4) {
    if (performanceStatus === "COMPLETED") return "done";
    if (submitted || performanceStatus === "SUBMITTED") return "current";
    return "upcoming";
  }
  if (submitted && stepIndex === 3) return "done";
  if (stepIndex < journeyStep) return "done";
  if (stepIndex === journeyStep) return "current";
  return "upcoming";
}

function managerReviewStepLabel(
  performanceStatus: string,
  reviewDueAt: string | null,
): string {
  if (performanceStatus === "COMPLETED") return "Manager review · Completed";
  if (performanceStatus === "SUBMITTED") return "Manager review · In progress";
  return formatReviewStepLabel(reviewDueAt);
}

export function Performance() {
  const reviewQuery = useApiQuery<PerformanceReview>(
    PERFORMANCE_REVIEW_KEY,
    "/employee-portal/performance/review",
  );
  const projectsQuery = useApiQuery<AssignedProject[]>(
    ["employee-portal", "projects"],
    "/employee-portal/projects",
  );
  const saveDraftMutation = useApiMutation<PerformanceReview>(
    "/employee-portal/performance/draft",
    "PUT",
    [PERFORMANCE_REVIEW_KEY, ["employee-portal", "dashboard"]],
  );
  const submitMutation = useApiMutation<PerformanceReview>(
    "/employee-portal/performance/submit",
    "POST",
    [PERFORMANCE_REVIEW_KEY, ["employee-portal", "dashboard"]],
  );

  const [hydrated, setHydrated] = useState(false);
  const [journeyStep, setJourneyStep] = useState<JourneyStep>(1);
  const [submitted, setSubmitted] = useState(false);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [achievement, setAchievement] = useState("");
  const [challenge, setChallenge] = useState("");
  const [improvement, setImprovement] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const cycleLabel = reviewQuery.data?.cycleLabel ?? "Q1 2025";
  const reviewer = reviewQuery.data?.reviewer;
  const performanceStatus = reviewQuery.data?.performanceStatus ?? "IN_PROGRESS";
  const isReviewCompleted = performanceStatus === "COMPLETED";

  useEffect(() => {
    if (!reviewQuery.data || hydrated) return;
    const data = reviewQuery.data;
    setJourneyStep(data.journeyStep);
    setGoals(
      data.goals.map((goal) => ({
        ...goal,
        expanded: goal.update.trim().length > 0,
      })),
    );
    setAchievement(data.selfAssessment.achievement);
    setChallenge(data.selfAssessment.challenge);
    setImprovement(data.selfAssessment.improvement);
    setLastSavedAt(data.lastSavedAt);
    setSubmitted(data.submitted);
    setHydrated(true);
  }, [reviewQuery.data, hydrated]);

  const locked = submitted || reviewQuery.data?.performanceStatus === "COMPLETED";

  const completeGoals = goals.filter(
    (goal) => goal.title.trim().length > 0 && goal.update.trim().length > 0,
  );
  const goalsValid = completeGoals.length >= MIN_GOALS;
  const reflectionValid =
    achievement.trim().length > 0 &&
    challenge.trim().length > 0 &&
    improvement.trim().length > 0;
  const canSubmit = goalsValid && reflectionValid;

  function buildDraftPayload(step: JourneyStep) {
    return {
      journeyStep: step,
      goals: goals.map(({ id, title, update }) => ({ id, title, update })),
      selfAssessment: {
        achievement,
        challenge,
        improvement,
      },
    };
  }

  async function saveDraft(step: JourneyStep = journeyStep) {
    setSaveNotice(null);
    try {
      const saved = await saveDraftMutation.mutateAsync(
        buildDraftPayload(step),
      );
      setLastSavedAt(saved.lastSavedAt);
      setJourneyStep(saved.journeyStep);
      setSaveNotice("Draft saved.");
    } catch (error) {
      setSaveNotice(
        error instanceof Error ? error.message : "Could not save draft.",
      );
    }
  }

  function updateGoal(id: string, patch: Partial<Goal>) {
    setGoals((current) =>
      current.map((goal) => (goal.id === id ? { ...goal, ...patch } : goal)),
    );
  }

  function addGoal() {
    setGoals((current) => {
      if (current.length >= MAX_GOALS) return current;
      return [
        ...current,
        {
          id: `goal-${Date.now()}`,
          title: "",
          update: "",
          expanded: true,
        },
      ];
    });
  }

  function deleteGoal(id: string) {
    setGoals((current) => current.filter((goal) => goal.id !== id));
  }

  async function handleNext() {
    const nextStep: JourneyStep | null =
      journeyStep === 1 && goalsValid
        ? 2
        : journeyStep === 2 && reflectionValid
          ? 3
          : null;
    if (!nextStep) return;
    await saveDraft(nextStep);
    setJourneyStep(nextStep);
  }

  async function handleBack() {
    if (journeyStep === 1) return;
    const prev = (journeyStep - 1) as JourneyStep;
    await saveDraft(prev);
    setJourneyStep(prev);
  }

  async function handleSubmit() {
    if (!canSubmit || locked) return;
    setSaveNotice(null);
    try {
      const result = await submitMutation.mutateAsync({});
      setSubmitted(result.submitted);
      setLastSavedAt(result.lastSavedAt);
      setSaveNotice("Submitted to your manager for review.");
    } catch (error) {
      setSaveNotice(
        error instanceof Error ? error.message : "Could not submit review.",
      );
    }
  }

  if (reviewQuery.isLoading || projectsQuery.isLoading || !hydrated) {
    return (
      <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
        Loading your performance review…
      </div>
    );
  }

  if (reviewQuery.error || projectsQuery.error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive"
      >
        We couldn&apos;t load your performance review.{" "}
        {(reviewQuery.error ?? projectsQuery.error)?.message}
      </div>
    );
  }

  const projects = projectsQuery.data ?? [];

  if (projects.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Performance & goals
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Stay aligned on growth, outcomes, and feedback
          </p>
        </div>
        <Panel>
          <CardContent className="py-10 text-center">
            <h2 className="font-semibold">No project assignments yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Ask your manager to assign you to a project before submitting
              performance review.
            </p>
          </CardContent>
        </Panel>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Performance & goals
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Stay aligned on growth, outcomes, and feedback
          </p>
        </div>
        <div className="flex flex-col items-end gap-1 sm:items-end">
          <div className="flex items-center gap-3">
            <p className="text-xs text-muted-foreground">
              Draft saved · {formatSavedLabel(lastSavedAt)}
            </p>
            <Button
              variant="outline"
              onClick={() => void saveDraft()}
              disabled={saveDraftMutation.isPending || locked}
            >
              {saveDraftMutation.isPending ? "Saving…" : "Save draft"}
            </Button>
          </div>
          {saveNotice && (
            <p
              className={`text-xs ${
                saveNotice.includes("Could not")
                  ? "text-destructive"
                  : "text-muted-foreground"
              }`}
            >
              {saveNotice}
            </p>
          )}
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
          <div className="shrink-0 pr-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Review cycle
            </p>
            <p className="text-base font-semibold">{cycleLabel}</p>
          </div>
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-[auto_1fr_auto_1fr_auto_1fr_auto] sm:items-center">
            <ReviewStep
              index={1}
              label="Set goals"
              state={stepState(1, journeyStep, submitted, performanceStatus)}
            />
            <span className="hidden h-px bg-border sm:block" />
            <ReviewStep
              index={2}
              label="Self-assessment"
              state={stepState(2, journeyStep, submitted, performanceStatus)}
            />
            <span className="hidden h-px bg-border sm:block" />
            <ReviewStep
              index={3}
              label="Submit to manager"
              state={stepState(3, journeyStep, submitted, performanceStatus)}
            />
            <span className="hidden h-px bg-border sm:block" />
            <ReviewStep
              index={4}
              label={managerReviewStepLabel(
                performanceStatus,
                reviewQuery.data?.reviewDueAt ?? null,
              )}
              state={stepState(4, journeyStep, submitted, performanceStatus)}
            />
          </div>
        </div>
      </section>

      <div className="flex min-w-0 flex-col gap-4">
        {journeyStep === 1 && (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">
                My goals
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {goals.length} of {MAX_GOALS} goals
                </span>
              </h2>
              <Button
                variant="outline"
                size="sm"
                onClick={addGoal}
                disabled={goals.length >= MAX_GOALS}
              >
                <Plus />
                Add goal
              </Button>
            </div>

            {goals.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Add your goals for this review cycle to get started.
              </p>
            )}

            {goals.map((goal) => (
              <article
                key={goal.id}
                className={`rounded-xl border bg-card px-4 py-3.5 ${
                  goal.expanded ? "border-indigo-500/50" : "border-border"
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    value={goal.title}
                    aria-label="Goal name"
                    placeholder="Goal name"
                    onChange={(event) =>
                      updateGoal(goal.id, { title: event.target.value })
                    }
                    className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-foreground outline-none placeholder:font-medium placeholder:text-muted-foreground"
                  />
                  <button
                    type="button"
                    aria-label={`Delete ${goal.title || "goal"}`}
                    onClick={() => deleteGoal(goal.id)}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                {goal.expanded ? (
                  <div className="mt-4 flex flex-col gap-3">
                    <label className="flex flex-col gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        What did you achieve?
                      </span>
                      <textarea
                        value={goal.update}
                        onChange={(event) =>
                          updateGoal(goal.id, { update: event.target.value })
                        }
                        rows={3}
                        className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                      />
                    </label>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">
                    No update written yet ·{" "}
                    <button
                      type="button"
                      className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                      onClick={() => updateGoal(goal.id, { expanded: true })}
                    >
                      Add update
                    </button>
                  </p>
                )}
              </article>
            ))}

            {!goalsValid && (
              <p className="text-sm text-muted-foreground">
                Add at least {MIN_GOALS} goals. Each goal needs a title and a
                &quot;What did you achieve?&quot; description.{" "}
                {completeGoals.length > 0
                  ? `${completeGoals.length} of ${MIN_GOALS} complete.`
                  : null}
              </p>
            )}
          </>
        )}

        {journeyStep === 2 && (
          <section className="rounded-xl border border-border bg-card px-4 py-4">
            <h2 className="text-base font-semibold">Self-assessment</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Share your achievements, challenges, and areas of improvement for
              this review cycle.
            </p>
            <div className="mt-4 flex flex-col gap-4">
              <ReflectionField
                label="Biggest achievement this cycle"
                value={achievement}
                placeholder=""
                onChange={setAchievement}
              />
              <ReflectionField
                label="Challenge you worked through"
                value={challenge}
                placeholder="What got in the way, and how did you handle it?"
                onChange={setChallenge}
              />
              <ReflectionField
                label="Area of improvement"
                value={improvement}
                placeholder="What would you like to get better at next cycle?"
                onChange={setImprovement}
              />
            </div>
            {!reflectionValid && (
              <p className="mt-4 text-sm text-muted-foreground">
                Fill in all three reflections to continue.
              </p>
            )}
          </section>
        )}

        {journeyStep === 3 && (
          <section className="rounded-xl border border-border bg-card px-4 py-4">
            <h2 className="text-base font-semibold">Submit to manager</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Review your goals and self-assessment, then submit to your manager.
            </p>

            <div className="mt-4 space-y-4">
              <div className="rounded-lg border border-border bg-muted/30 px-4 py-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Goals
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {goals
                    .filter((goal) => goal.title.trim())
                    .map((goal) => (
                      <li key={goal.id}>
                        <span className="font-medium">{goal.title}</span>
                        {goal.update.trim() ? (
                          <span className="text-muted-foreground">
                            {" "}
                            — {goal.update.trim()}
                          </span>
                        ) : null}
                      </li>
                    ))}
                </ul>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 px-4 py-3 space-y-3 text-sm">
                <SummaryBlock label="Biggest achievement" value={achievement} />
                <SummaryBlock label="Challenge" value={challenge} />
                <SummaryBlock label="Area of improvement" value={improvement} />
              </div>

              {reviewer ? (
                <div className="flex items-center gap-3 border-t border-border pt-4">
                  <span className="grid size-9 place-items-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                    {reviewerInitials(reviewer.name)}
                  </span>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Reviewer</p>
                    <p className="text-sm font-medium">
                      {reviewer.name} · {reviewer.role}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground border-t border-border pt-4">
                  No manager is assigned on your profile yet.
                </p>
              )}

              {reviewQuery.data?.managerFeedback ? (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm">
                  <p className="font-medium text-emerald-700 dark:text-emerald-300">
                    Manager feedback
                  </p>
                  {reviewQuery.data.managerFeedback.rating != null && (
                    <div className="mt-2">
                      <StarRating
                        value={reviewQuery.data.managerFeedback.rating}
                        readOnly
                        size="sm"
                      />
                    </div>
                  )}
                  <p className="mt-2">{reviewQuery.data.managerFeedback.feedback}</p>
                  {isReviewCompleted &&
                    reviewQuery.data.managerFeedback.completedAt && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Completed{" "}
                        {new Date(
                          reviewQuery.data.managerFeedback.completedAt,
                        ).toLocaleDateString()}
                      </p>
                    )}
                </div>
              ) : submitted ? (
                <p className="text-sm text-emerald-600 dark:text-emerald-400">
                  Submitted — waiting for your manager&apos;s feedback.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {!canSubmit
                    ? "Complete earlier steps before submitting."
                    : "Use Save draft anytime. Submit when you are ready."}
                </p>
              )}
            </div>
          </section>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <Button
            variant="outline"
            onClick={() => void handleBack()}
            disabled={journeyStep === 1 || saveDraftMutation.isPending}
          >
            Back
          </Button>
          {journeyStep < 3 ? (
            <Button
              onClick={() => void handleNext()}
              disabled={
                saveDraftMutation.isPending ||
                (journeyStep === 1 && !goalsValid) ||
                (journeyStep === 2 && !reflectionValid)
              }
            >
              Next
            </Button>
          ) : (
            <Button
              onClick={() => void handleSubmit()}
              disabled={
                !canSubmit || locked || submitMutation.isPending || isReviewCompleted
              }
            >
              {isReviewCompleted
                ? "Review completed"
                : submitted
                  ? "Submitted to manager"
                  : submitMutation.isPending
                    ? "Submitting…"
                    : "Submit to manager"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function ReflectionField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="flex items-center justify-between gap-3 text-sm font-medium">
        {label}
        <span className="text-xs font-normal text-muted-foreground">
          {value.length} / {MAX_CHARS}
        </span>
      </span>
      <textarea
        value={value}
        maxLength={MAX_CHARS}
        placeholder={placeholder}
        rows={3}
        onChange={(event) => onChange(event.target.value.slice(0, MAX_CHARS))}
        className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
      />
    </label>
  );
}

function SummaryBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 whitespace-pre-wrap">{value.trim() || "—"}</p>
    </div>
  );
}