import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { StarRating } from "./StarRating";
import { badge, Panel } from "./shared";

type TeamReviewRow = {
  employeeId: string;
  name: string;
  department: string | null;
  designation: string | null;
  performanceStatus: string;
  submittedAt: string | null;
};

type ManagerFeedback = {
  feedback: string;
  rating: number | null;
  savedAt: string | null;
  completedAt: string | null;
};

type ReviewDetail = {
  employeeId: string;
  name: string;
  goals: Array<{ id: string; title: string; update: string }>;
  selfAssessment: {
    achievement: string;
    challenge: string;
    improvement: string;
  };
  managerFeedback: ManagerFeedback;
  performanceStatus: string;
};

const LIST_KEY = ["employee-portal", "team-performance-reviews"] as const;

export function TeamPerformanceReviews() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [rating, setRating] = useState(0);

  const listQuery = useApiQuery<TeamReviewRow[]>(
    LIST_KEY,
    "/employee-portal/manager/performance/reviews",
  );

  const detailQuery = useApiQuery<ReviewDetail>(
    ["employee-portal", "team-performance-review", selectedId ?? ""],
    `/employee-portal/manager/performance/reviews/${selectedId}`,
    { enabled: Boolean(selectedId) },
  );

  const isCompleted = detailQuery.data?.performanceStatus === "COMPLETED";

  useEffect(() => {
    if (!detailQuery.data) return;
    const mgr = detailQuery.data.managerFeedback;
    setFeedback(mgr.feedback ?? "");
    setRating(mgr.rating ?? 0);
  }, [detailQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (complete: boolean) =>
      apiSend(
        `/employee-portal/manager/performance/reviews/${selectedId}/feedback`,
        "PUT",
        { feedback, rating, complete },
      ),
    onSuccess: (_data, complete) => {
      void queryClient.invalidateQueries({ queryKey: LIST_KEY });
      void queryClient.invalidateQueries({
        queryKey: ["employee-portal", "team-performance-review", selectedId ?? ""],
      });
      if (complete) setSelectedId(null);
    },
  });

  function openReview(employeeId: string) {
    setSelectedId(employeeId);
    setFeedback("");
    setRating(0);
  }

  const canSave = feedback.trim().length > 0 && rating >= 1 && rating <= 5;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Team performance reviews"
        subtitle="Self-assessments and goals from your immediate direct reports only"
      />
      <Panel>
        <CardHeader>
          <h2 className="font-semibold">Appraisal queue</h2>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Employee</Th>
                <Th>Department</Th>
                <Th>Status</Th>
                <Th>Submitted</Th>
                <Th className="text-right">Review</Th>
              </Tr>
            </Thead>
            <Tbody>
              {(listQuery.data ?? []).map((row) => (
                <Tr key={row.employeeId}>
                  <Td>{row.name}</Td>
                  <Td>{row.department ?? "—"}</Td>
                  <Td>{badge(row.performanceStatus)}</Td>
                  <Td>
                    {row.submittedAt
                      ? new Date(row.submittedAt).toLocaleDateString()
                      : "—"}
                  </Td>
                  <Td className="text-right">
                    <Button size="sm" onClick={() => openReview(row.employeeId)}>
                      {row.performanceStatus === "COMPLETED" ? "View" : "Open"}
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Panel>

      <Modal
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        title={detailQuery.data?.name ?? "Performance review"}
      >
        {detailQuery.data && (
          <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto">
            <section>
              <h3 className="text-sm font-semibold">Goals</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {detailQuery.data.goals.map((goal) => (
                  <li key={goal.id} className="rounded-md border p-3">
                    <p className="font-medium">{goal.title}</p>
                    <p className="text-muted-foreground">{goal.update}</p>
                  </li>
                ))}
              </ul>
            </section>
            <section className="grid gap-2 text-sm">
              <p>
                <span className="font-medium">Achievement: </span>
                {detailQuery.data.selfAssessment.achievement}
              </p>
              <p>
                <span className="font-medium">Challenge: </span>
                {detailQuery.data.selfAssessment.challenge}
              </p>
              <p>
                <span className="font-medium">Improvement: </span>
                {detailQuery.data.selfAssessment.improvement}
              </p>
            </section>
            <section className="space-y-3">
              {isCompleted && (
                <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200">
                  Review completed — no further changes allowed.
                </p>
              )}
              <div>
                <p className="mb-1 text-sm font-medium">Overall rating</p>
                <StarRating
                  value={rating}
                  onChange={isCompleted ? undefined : setRating}
                  readOnly={isCompleted}
                />
              </div>
              <div>
                <p className="mb-1 text-sm font-medium">Manager feedback</p>
                <Textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  rows={4}
                  readOnly={isCompleted}
                  disabled={isCompleted}
                />
              </div>
            </section>
            {!isCompleted && (
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={!canSave || saveMutation.isPending}
                  onClick={() => saveMutation.mutate(false)}
                >
                  Save draft
                </Button>
                <Button
                  disabled={!canSave || saveMutation.isPending}
                  onClick={() => saveMutation.mutate(true)}
                >
                  Complete review
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}