import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  X,
} from "lucide-react";
import { useApiMutation, useApiQuery } from "../../api/hooks";
import {
  Button,
  CardContent,
  CardHeader,
  Input,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui";
import { Panel } from "./shared";

const TimesheetHistoryChart = lazy(() => import("./TimesheetHistoryChart"));

type AssignedProject = {
  id: string;
  name: string;
  status: string;
};

type TimesheetEntry = {
  id: string;
  projectId: string | null;
  project: { id: string; name: string } | null;
  workDate: string | null;
  weekStart: string;
  hours: number | string;
  status: string;
  description: string | null;
};

type LeaveDay = {
  date: string;
  durationType: "FULL_DAY" | "HALF_DAY";
  halfDaySession: "FIRST_HALF" | "SECOND_HALF" | null;
};

type TimesheetsResponse = {
  entries: TimesheetEntry[];
  leaveDates: string[];
  leaveDays?: LeaveDay[];
};

/** Calendar day tile styles — explicit light/dark pairs so draft vs leave stay distinct. */
const calendarDayClass = {
  selected:
    "border-indigo-500 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-600 dark:text-white",
  submitted:
    "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/55 dark:text-emerald-300",
  draft:
    "border-amber-500 bg-amber-50 text-amber-950 dark:border-amber-600 dark:bg-amber-950/45 dark:text-amber-200",
  leaveFull:
    "border-rose-500 bg-rose-100 text-rose-950 dark:border-rose-700 dark:bg-rose-950/65 dark:text-rose-200",
  leaveHalf:
    "border-rose-500 text-foreground dark:border-rose-700 dark:text-rose-100",
  leaveHalfFirst:
    "bg-[linear-gradient(to_bottom_right,rgb(255_228_230)_50%,transparent_50%)] dark:bg-[linear-gradient(to_bottom_right,rgb(136_19_55/0.72)_50%,transparent_50%)]",
  leaveHalfSecond:
    "bg-[linear-gradient(to_bottom_right,transparent_50%,rgb(255_228_230)_50%)] dark:bg-[linear-gradient(to_bottom_right,transparent_50%,rgb(136_19_55/0.72)_50%)]",
  unavailable:
    "border-border/50 bg-muted/40 text-muted-foreground/50",
  default:
    "border-border bg-card text-foreground hover:border-indigo-400 hover:bg-accent",
} as const;

const calendarLegendClass = {
  selected: "bg-indigo-500",
  submitted: "bg-emerald-600 dark:bg-emerald-500",
  draft: "bg-amber-500",
  leave: "bg-rose-500 dark:bg-rose-600",
  unavailable: "bg-muted",
} as const;

type TimesheetInput = {
  projectId: string;
  status: "DRAFT" | "SUBMITTED";
  description?: string;
  entries: Array<{ date: string; hours: number }>;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOUR_PRESETS = [4, 6, 8];
const TIMESHEET_QUERY_KEY = ["employee-portal", "timesheets"];

type DateRange = { start: string; end: string };
type DateRangeOption = { value: string; range: DateRange };
type MonthOption = { value: string; label: string };
type DailyHours = {
  date: string;
  draftHours: number;
  submittedHours: number;
};

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromDateKey(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(value: string, options?: Intl.DateTimeFormatOptions): string {
  return fromDateKey(value).toLocaleDateString(undefined, options);
}

function getMonthCells(year: number, month: number): Array<number | null> {
  const firstDay = new Date(year, month, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return [
    ...Array<number | null>(mondayOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
}

function getMonthWeekRanges(monthKey: string, now = new Date()): DateRangeOption[] {
  const [year, month] = monthKey.split("-").map(Number);
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastIncludedDay =
    monthStart.getTime() === currentMonthStart.getTime()
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
      : monthEnd;
  const ranges: DateRangeOption[] = [];
  let start = monthStart;

  while (start <= lastIncludedDay) {
    const end = new Date(start);
    end.setDate(end.getDate() + ((7 - end.getDay()) % 7));
    if (end > lastIncludedDay) end.setTime(lastIncludedDay.getTime());

    const range = { start: toDateKey(start), end: toDateKey(end) };
    ranges.push({ value: range.start, range });
    start = new Date(end);
    start.setDate(start.getDate() + 1);
  }
  return ranges;
}

function getMonthOptions(now = new Date()): MonthOption[] {
  return [0, 1, 2].map((monthsAgo) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - monthsAgo,
      1,
    );
    return {
      value: toDateKey(date).slice(0, 7),
      label: date.toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      }),
    };
  });
}

function formatRangeLabel({ start, end }: DateRange): string {
  const startDate = fromDateKey(start);
  const endDate = fromDateKey(end);
  const sameMonth =
    startDate.getFullYear() === endDate.getFullYear() &&
    startDate.getMonth() === endDate.getMonth();
  const sameYear = startDate.getFullYear() === endDate.getFullYear();
  const startMonth = startDate.toLocaleDateString(undefined, {
    month: "short",
  });
  const endMonth = endDate.toLocaleDateString(undefined, {
    month: "short",
  });
  const startLabel = `${startDate.getDate()}${
    sameMonth
      ? ""
      : ` ${startMonth}${sameYear ? "" : ` ${startDate.getFullYear()}`}`
  }`;
  const endLabel = `${endDate.getDate()} ${endMonth}`;
  return start === end ? endLabel : `${startLabel} - ${endLabel}`;
}

export function Attendance() {
  const [activeTab, setActiveTab] = useState<"attendance" | "timesheets">(
    "attendance",
  );
  const [projectId, setProjectId] = useState("");
  const [historyProjectId, setHistoryProjectId] = useState("");
  const currentHistoryMonth = toDateKey(new Date()).slice(0, 7);
  const [historyMonth, setHistoryMonth] = useState(currentHistoryMonth);
  const [rangePreset, setRangePreset] = useState(() => {
    const options = getMonthWeekRanges(currentHistoryMonth);
    return options[options.length - 1].value;
  });
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedHours, setSelectedHours] = useState<Record<string, string>>(
    {},
  );
  const [hoursPerDay, setHoursPerDay] = useState(8);
  const [description, setDescription] = useState("");
  const [notice, setNotice] = useState("");
  const [historyNotice, setHistoryNotice] = useState("");

  const projectsQuery = useApiQuery<AssignedProject[]>(
    ["employee-portal", "projects"],
    "/employee-portal/projects",
  );
  const timesheetsQuery = useApiQuery<TimesheetsResponse>(
    TIMESHEET_QUERY_KEY,
    "/employee-portal/timesheets",
  );
  const submitMutation = useApiMutation<TimesheetEntry[]>(
    "/employee-portal/timesheets",
    "POST",
    [TIMESHEET_QUERY_KEY, ["employee-portal", "dashboard"]],
  );
  const submitDraftsMutation = useApiMutation<{ count: number }>(
    "/employee-portal/timesheets/submit-drafts",
    "POST",
    [TIMESHEET_QUERY_KEY, ["employee-portal", "dashboard"]],
  );

  const projects = projectsQuery.data ?? [];
  const entries = timesheetsQuery.data?.entries ?? [];
  const leaveByDate = useMemo(() => {
    const map = new Map<string, LeaveDay>();
    for (const day of timesheetsQuery.data?.leaveDays ?? []) {
      map.set(day.date, day);
    }
    for (const date of timesheetsQuery.data?.leaveDates ?? []) {
      if (!map.has(date)) {
        map.set(date, {
          date,
          durationType: "FULL_DAY",
          halfDaySession: null,
        });
      }
    }
    return map;
  }, [timesheetsQuery.data?.leaveDays, timesheetsQuery.data?.leaveDates]);
  const fullLeaveDates = useMemo(
    () =>
      new Set(
        [...leaveByDate.values()]
          .filter((day) => day.durationType === "FULL_DAY")
          .map((day) => day.date),
      ),
    [leaveByDate],
  );
  /** Full-day approved leave dates (alias for calendar / helpers). */
  const leaveDates = fullLeaveDates;
  const selectedProject = projects.find((project) => project.id === projectId);
  const historyProject = projects.find(
    (project) => project.id === historyProjectId,
  );

  useEffect(() => {
    if (!projectId && projects.length) setProjectId(projects[0].id);
  }, [projectId, projects]);
  useEffect(() => {
    if (!historyProjectId && projects.length) {
      setHistoryProjectId(projects[0].id);
    }
  }, [historyProjectId, projects]);

  const monthOptions = useMemo(() => getMonthOptions(), []);
  const selectedHistoryMonthLabel =
    monthOptions.find((option) => option.value === historyMonth)?.label ??
    historyMonth;
  const dateRangeOptions = useMemo(
    () => getMonthWeekRanges(historyMonth),
    [historyMonth],
  );
  const selectedDateRange =
    dateRangeOptions.find((option) => option.value === rangePreset)?.range ??
    dateRangeOptions[dateRangeOptions.length - 1].range;

  const monthCells = useMemo(
    () => getMonthCells(month.getFullYear(), month.getMonth()),
    [month],
  );
  const todayKey = toDateKey(new Date());
  const entryDatesForProject = useMemo(() => {
    const submitted = new Set<string>();
    const draft = new Set<string>();
    for (const entry of entries) {
      if (entry.projectId !== projectId || !entry.workDate) continue;
      const date = entry.workDate.slice(0, 10);
      if (entry.status === "DRAFT") draft.add(date);
      else submitted.add(date);
    }
    return { submitted, draft };
  }, [entries, projectId]);
  const datesWithEntries = useMemo(
    () =>
      new Set([
        ...entryDatesForProject.submitted,
        ...entryDatesForProject.draft,
      ]),
    [entryDatesForProject],
  );
  const selectedDateKeys = Object.keys(selectedHours).sort();
  const totalHours = selectedDateKeys.reduce((total, date) => {
    const hours = Number(selectedHours[date]);
    return total + (Number.isFinite(hours) ? hours : 0);
  }, 0);
  const historyEntries = useMemo(
    () =>
      entries.filter((entry) => {
        const date = entry.workDate?.slice(0, 10);
        return (
          entry.projectId === historyProjectId &&
          date !== undefined &&
          date >= selectedDateRange.start &&
          date <= selectedDateRange.end
        );
      }),
    [entries, historyProjectId, selectedDateRange],
  );
  const draftEntries = historyEntries.filter(
    (entry) => entry.status === "DRAFT",
  );
  const submittedEntries = historyEntries.filter(
    (entry) => entry.status !== "DRAFT",
  );
  const loggedHours = historyEntries.reduce(
    (total, entry) => total + Number(entry.hours),
    0,
  );
  const draftHours = draftEntries.reduce(
    (total, entry) => total + Number(entry.hours),
    0,
  );
  const submittedHours = submittedEntries.reduce(
    (total, entry) => total + Number(entry.hours),
    0,
  );
  const loggedDays = new Set(
    historyEntries.flatMap((entry) =>
      entry.workDate ? [entry.workDate.slice(0, 10)] : [],
    ),
  ).size;
  const draftDays = new Set(
    draftEntries.flatMap((entry) =>
      entry.workDate ? [entry.workDate.slice(0, 10)] : [],
    ),
  ).size;
  const submittedDays = new Set(
    submittedEntries.flatMap((entry) =>
      entry.workDate ? [entry.workDate.slice(0, 10)] : [],
    ),
  ).size;
  const chartData = useMemo(() => {
    const data: DailyHours[] = [];
    const end = fromDateKey(selectedDateRange.end);
    const cursor = fromDateKey(selectedDateRange.start);
    while (cursor <= end) {
      const date = toDateKey(cursor);
      const dayEntries = historyEntries.filter(
        (entry) => entry.workDate?.slice(0, 10) === date,
      );
      data.push({
        date,
        draftHours: dayEntries
          .filter((entry) => entry.status === "DRAFT")
          .reduce((total, entry) => total + Number(entry.hours), 0),
        submittedHours: dayEntries
          .filter((entry) => entry.status !== "DRAFT")
          .reduce((total, entry) => total + Number(entry.hours), 0),
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return data;
  }, [historyEntries, selectedDateRange]);
  const chartMaxHours = Math.max(
    10,
    Math.ceil(
      chartData.reduce(
        (max, day) => Math.max(max, day.draftHours + day.submittedHours),
        0,
      ) / 2,
    ) * 2,
  );
  function chooseProject(nextProjectId: string) {
    setProjectId(nextProjectId);
    setSelectedHours({});
    setNotice("");
    submitMutation.reset();
  }

  function toggleDate(date: string) {
    setSelectedHours((current) => {
      if (current[date] !== undefined) {
        const next = { ...current };
        delete next[date];
        return next;
      }
      return { ...current, [date]: String(hoursPerDay) };
    });
    setNotice("");
    submitMutation.reset();
  }

  function updateHoursForAllDates(nextHours: number) {
    setHoursPerDay(nextHours);
    setSelectedHours((current) =>
      Object.fromEntries(
        Object.keys(current).map((date) => [date, String(nextHours)]),
      ),
    );
    submitMutation.reset();
  }

  function selectUnloggedWeekdays() {
    const next = { ...selectedHours };
    monthCells.forEach((day) => {
      if (!day) return;
      const date = toDateKey(
        new Date(month.getFullYear(), month.getMonth(), day),
      );
      const weekday = fromDateKey(date).getDay();
      const isWeekday = weekday !== 0 && weekday !== 6;
      if (
        isWeekday &&
        date < todayKey &&
        !datesWithEntries.has(date) &&
        !fullLeaveDates.has(date)
      ) {
        next[date] = String(hoursPerDay);
      }
    });
    setSelectedHours(next);
    setNotice("");
    submitMutation.reset();
  }

  async function saveTimesheets(status: "DRAFT" | "SUBMITTED") {
    if (!projectId) {
      setNotice("Choose a project before saving timesheets.");
      return;
    }
    if (!selectedDateKeys.length) {
      setNotice("Select at least one previous workday.");
      return;
    }
    const invalidHours = selectedDateKeys.some((date) => {
      const hours = Number(selectedHours[date]);
      return !Number.isFinite(hours) || hours <= 0 || hours > 24;
    });
    if (invalidHours) {
      setNotice("Enter valid hours greater than 0 and no more than 24 for each day.");
      return;
    }

    setNotice("");
    const payload: TimesheetInput = {
      projectId,
      status,
      description: description.trim() || undefined,
      entries: selectedDateKeys.map((date) => ({
        date,
        hours: Number(selectedHours[date]),
      })),
    };
    try {
      await submitMutation.mutateAsync(payload);
      setSelectedHours({});
      setDescription("");
      setNotice(
        status === "DRAFT"
          ? "Timesheets saved as draft."
          : "Timesheets submitted successfully.",
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "We couldn't save your timesheets. Please try again.",
      );
    }
  }

  async function submitDrafts() {
    if (!historyProjectId || !draftEntries.length) return;
    setHistoryNotice("");
    submitDraftsMutation.reset();
    try {
      const result = await submitDraftsMutation.mutateAsync({
        projectId: historyProjectId,
        startDate: selectedDateRange.start,
        endDate: selectedDateRange.end,
      });
      setHistoryNotice(
        `${result.count} draft ${
          result.count === 1 ? "day was" : "days were"
        } submitted.`,
      );
    } catch (error) {
      setHistoryNotice(
        error instanceof Error
          ? error.message
          : "We couldn't submit your drafts. Please try again.",
      );
    }
  }

  function dateDisabled(date: string): boolean {
    const dayOfWeek = fromDateKey(date).getDay();
    return (
      dayOfWeek === 0 ||
      dayOfWeek === 6 ||
      date >= todayKey ||
      datesWithEntries.has(date) ||
      fullLeaveDates.has(date)
    );
  }

  if (projectsQuery.isLoading || timesheetsQuery.isLoading) {
    return (
      <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
        Loading your timesheets…
      </div>
    );
  }

  if (projectsQuery.error || timesheetsQuery.error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive"
      >
        We couldn&apos;t load your projects or timesheets. Please try again.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={
          activeTab === "timesheets" ? "Timesheet history" : "Attendance"
        }
        subtitle={
          activeTab === "timesheets"
            ? historyProject
              ? `Hours logged for ${historyProject.name}`
              : "Your previous project hour entries"
            : "Review attendance and submit project hours"
        }
        actions={
          activeTab === "timesheets" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={historyProjectId || undefined}
                onValueChange={(value) => {
                  if (value) {
                    setHistoryProjectId(value);
                    setHistoryNotice("");
                    submitDraftsMutation.reset();
                  }
                }}
              >
                <SelectTrigger
                  aria-label="Filter timesheets by project"
                  className="w-full sm:w-auto sm:min-w-[200px]"
                >
                  <SelectValue placeholder="Project">
                    {historyProject?.name ?? "Select project"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={historyMonth}
                onValueChange={(value) => {
                  if (value) {
                    setHistoryMonth(value);
                    const ranges = getMonthWeekRanges(value);
                    setRangePreset(ranges[ranges.length - 1].value);
                  }
                  setHistoryNotice("");
                  submitDraftsMutation.reset();
                }}
              >
                <SelectTrigger
                  aria-label="Filter timesheets by month"
                  className="w-full sm:w-auto sm:min-w-[180px]"
                >
                  <SelectValue>{selectedHistoryMonthLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {monthOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={rangePreset}
                onValueChange={(value) => {
                  if (value) setRangePreset(value);
                  setHistoryNotice("");
                  submitDraftsMutation.reset();
                }}
              >
                <SelectTrigger
                  aria-label="Filter timesheets by date range"
                  className="w-full sm:w-auto sm:min-w-[180px]"
                >
                  <SelectValue>
                    {formatRangeLabel(selectedDateRange)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {dateRangeOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {formatRangeLabel(option.range)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : undefined
        }
      />

      <div
        className="flex w-fit gap-1 rounded-lg bg-muted p-1"
        aria-label="Attendance and timesheet views"
      >
        {(["attendance", "timesheets"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            className={`rounded-md px-4 py-2 text-sm capitalize ${
              activeTab === tab
                ? "bg-card font-medium shadow-sm"
                : "text-muted-foreground"
            }`}
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
          >
            {tab === "attendance" ? "Attendance" : "Timesheets"}
          </button>
        ))}
      </div>

      {activeTab === "attendance" && (
        <>
          {projects.length === 0 ? (
            <Panel>
              <CardContent className="py-10 text-center">
                <h2 className="font-semibold">No project assignments yet</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Ask your manager to assign you to a project before submitting
                  timesheets.
                </p>
              </CardContent>
            </Panel>
          ) : (
            <>
              <Panel>
                <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                  <div className="shrink-0">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      Step 1
                    </p>
                    <h2 className="text-sm font-semibold">Choose project</h2>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:ml-8">
                    {projects.map((project) => (
                      <button
                        key={project.id}
                        type="button"
                        aria-pressed={projectId === project.id}
                        onClick={() => chooseProject(project.id)}
                        className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                          projectId === project.id
                            ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                            : "border-border bg-card hover:bg-accent"
                        }`}
                      >
                        {project.name}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Panel>

              <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
                <Panel className="flex min-h-[490px] flex-col">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                          Step 2
                        </p>
                        <h2 className="text-sm font-semibold">
                          Pick the days you worked
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label="Previous month"
                          onClick={() =>
                            setMonth(
                              new Date(
                                month.getFullYear(),
                                month.getMonth() - 1,
                                1,
                              ),
                            )
                          }
                        >
                          <ChevronLeft className="size-4" />
                        </Button>
                        <span className="min-w-28 text-center text-sm font-semibold">
                          {month.toLocaleDateString(undefined, {
                            month: "long",
                            year: "numeric",
                          })}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label="Next month"
                          disabled={
                            month.getFullYear() === new Date().getFullYear() &&
                            month.getMonth() >= new Date().getMonth()
                          }
                          onClick={() =>
                            setMonth(
                              new Date(
                                month.getFullYear(),
                                month.getMonth() + 1,
                                1,
                              ),
                            )
                          }
                        >
                          <ChevronRight className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col">
                    <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-muted-foreground sm:gap-2">
                      {WEEKDAYS.map((day) => (
                        <span key={day} className="py-2">
                          {day}
                        </span>
                      ))}
                      {monthCells.map((day, index) => {
                        if (!day) {
                          return <span key={`empty-${index}`} />;
                        }
                        const date = toDateKey(
                          new Date(month.getFullYear(), month.getMonth(), day),
                        );
                        const isSubmitted =
                          entryDatesForProject.submitted.has(date);
                        const isDraft = entryDatesForProject.draft.has(date);
                        const leave = leaveByDate.get(date);
                        const isFullLeave = leave?.durationType === "FULL_DAY";
                        const isHalfLeave = leave?.durationType === "HALF_DAY";
                        const isSelected = selectedHours[date] !== undefined;
                        const disabled = dateDisabled(date);
                        const showHalfLeaveStyle =
                          isHalfLeave &&
                          !isSelected &&
                          !isSubmitted &&
                          !isDraft;
                        const classes = isSelected
                          ? calendarDayClass.selected
                          : isSubmitted
                            ? calendarDayClass.submitted
                            : isDraft
                              ? calendarDayClass.draft
                              : isFullLeave
                                ? calendarDayClass.leaveFull
                                : showHalfLeaveStyle
                                  ? `${calendarDayClass.leaveHalf} ${
                                      leave?.halfDaySession === "SECOND_HALF"
                                        ? calendarDayClass.leaveHalfSecond
                                        : calendarDayClass.leaveHalfFirst
                                    }`
                                  : disabled
                                    ? calendarDayClass.unavailable
                                    : calendarDayClass.default;
                        return (
                          <button
                            key={date}
                            type="button"
                            disabled={disabled}
                            aria-pressed={isSelected}
                            aria-label={`${formatDate(date, {
                              weekday: "long",
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            })}${
                              isSubmitted
                                ? ", already logged"
                                : isDraft
                                  ? ", saved as draft"
                                  : ""
                            }${
                              isFullLeave
                                ? ", approved leave"
                                : isHalfLeave
                                  ? ", approved half-day leave"
                                  : ""
                            }`}
                            onClick={() => toggleDate(date)}
                            className={`min-h-12 rounded-lg border p-1 text-sm transition-colors disabled:cursor-not-allowed sm:min-h-11 ${
                              classes
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-auto flex flex-col gap-4 pt-8">
                      <div className="flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-muted-foreground">
                        <Legend
                          color={calendarLegendClass.selected}
                          label="Selected"
                        />
                        <Legend
                          color={calendarLegendClass.submitted}
                          label="Submitted"
                        />
                        <Legend
                          color={calendarLegendClass.draft}
                          label="Saved as draft"
                        />
                        <Legend
                          color={calendarLegendClass.leave}
                          label="Leave"
                        />
                        <Legend
                          color={calendarLegendClass.unavailable}
                          label="Unavailable"
                        />
                      </div>
                      <div className="flex justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={selectUnloggedWeekdays}
                        >
                          Select all unlogged weekdays
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Panel>

                <Panel className="flex flex-col">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                          Step 3
                        </p>
                        <h2 className="text-sm font-semibold">Enter hours</h2>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label="Decrease hours per day"
                          disabled={hoursPerDay <= 0.25}
                          onClick={() =>
                            updateHoursForAllDates(
                              Math.max(0.25, hoursPerDay - 0.25),
                            )
                          }
                        >
                          <Minus className="size-4" />
                        </Button>
                        <Input
                          aria-label="Hours per day for all selected dates"
                          type="number"
                          min="0.25"
                          max="24"
                          step="0.25"
                          className="h-10 w-16 text-center"
                          value={hoursPerDay}
                          onChange={(event) => {
                            const nextHours = Number(event.target.value);
                            if (
                              Number.isFinite(nextHours) &&
                              nextHours >= 0.25 &&
                              nextHours <= 24
                            ) {
                              updateHoursForAllDates(nextHours);
                            }
                          }}
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label="Increase hours per day"
                          disabled={hoursPerDay >= 24}
                          onClick={() =>
                            updateHoursForAllDates(
                              Math.min(24, hoursPerDay + 0.25),
                            )
                          }
                        >
                          <Plus className="size-4" />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Hours per day for all selected dates
                    </p>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-4">
                    <div className="flex gap-2">
                      {HOUR_PRESETS.map((hours) => (
                        <Button
                          key={hours}
                          size="sm"
                          variant={
                            hoursPerDay === hours ? "secondary" : "outline"
                          }
                          className={
                            hoursPerDay === hours
                              ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                              : ""
                          }
                          onClick={() => updateHoursForAllDates(hours)}
                        >
                          {hours}h
                        </Button>
                      ))}
                    </div>
                    <Input
                      aria-label="Work description"
                      placeholder="What did you work on? (optional)"
                      maxLength={500}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                    />
                    <div className="flex flex-col gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                        {selectedDateKeys.length}{" "}
                        {selectedDateKeys.length === 1 ? "day" : "days"} selected
                      </p>
                      {selectedDateKeys.length ? (
                        selectedDateKeys.map((date) => (
                          <div
                            key={date}
                            className="flex items-center gap-2 rounded-lg border border-border p-2.5"
                          >
                            <span className="min-w-0 flex-1 truncate text-sm">
                              {formatDate(date, {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                            <Input
                              aria-label={`Hours for ${formatDate(date)}`}
                              type="number"
                              min="0.01"
                              max="24"
                              step="0.25"
                              className="h-8 w-16 text-center"
                              value={selectedHours[date]}
                              onChange={(event) => {
                                setSelectedHours((current) => ({
                                  ...current,
                                  [date]: event.target.value,
                                }));
                                submitMutation.reset();
                              }}
                            />
                            <span className="text-xs text-muted-foreground">
                              hrs
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Remove ${formatDate(date)}`}
                              onClick={() => toggleDate(date)}
                            >
                              <X className="size-4" />
                            </Button>
                          </div>
                        ))
                      ) : (
                        <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
                          Select one or more previous weekdays on the calendar.
                        </p>
                      )}
                    </div>

                    {(notice || submitMutation.error) && (
                      <p
                        role={submitMutation.error ? "alert" : "status"}
                        className={`text-sm ${
                          submitMutation.error
                            ? "text-destructive"
                            : notice.includes("successfully") ||
                                notice.includes("saved as draft")
                              ? "text-emerald-600"
                              : "text-amber-600"
                        }`}
                      >
                        {submitMutation.error?.message || notice}
                      </p>
                    )}

                    <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <p className="text-xs text-muted-foreground">
                          Total · {selectedProject?.name ?? "No project"}
                        </p>
                        <p className="text-lg font-semibold">
                          {totalHours.toLocaleString(undefined, {
                            maximumFractionDigits: 2,
                          })}{" "}
                          hrs
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          disabled={submitMutation.isPending}
                          onClick={() => void saveTimesheets("DRAFT")}
                        >
                          Save draft
                        </Button>
                        <Button
                          disabled={
                            submitMutation.isPending ||
                            !selectedDateKeys.length
                          }
                          onClick={() => void saveTimesheets("SUBMITTED")}
                        >
                          {submitMutation.isPending
                            ? "Saving…"
                            : `Submit ${selectedDateKeys.length || ""} ${
                                selectedDateKeys.length === 1 ? "day" : "days"
                              }`}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Panel>
              </div>
            </>
          )}
        </>
      )}

      {activeTab === "timesheets" && (
        <>
          {projects.length > 0 ? (
            <Panel className="rounded-2xl">
              <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                <div className="shrink-0">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Logging timesheet for
                  </p>
                  <h2 className="text-lg font-semibold">
                    {historyProject?.name ?? "Select a project"}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2 sm:ml-auto">
                  {projects.map((project) => (
                    <button
                      key={project.id}
                      type="button"
                      aria-pressed={historyProjectId === project.id}
                      onClick={() => {
                        setHistoryProjectId(project.id);
                        setHistoryNotice("");
                        submitDraftsMutation.reset();
                      }}
                      className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                        historyProjectId === project.id
                          ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                          : "border-border bg-card hover:bg-accent"
                      }`}
                    >
                      {project.name}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Panel>
          ) : null}

          <div className="grid gap-4 md:grid-cols-3">
            <Panel className="rounded-2xl">
              <CardContent className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Total logged
                </p>
                <p className="mt-2 text-3xl font-semibold">
                  {loggedHours.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })}{" "}
                  hrs
                </p>
                <p className="text-sm text-muted-foreground">
                  {loggedDays} working {loggedDays === 1 ? "day" : "days"}
                </p>
              </CardContent>
            </Panel>
            <Panel className="rounded-2xl">
              <CardContent className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Submitted
                </p>
                <p className="mt-2 text-3xl font-semibold text-emerald-600 dark:text-emerald-400">
                  {submittedHours.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })}{" "}
                  hrs
                </p>
                <p className="text-sm text-muted-foreground">
                  {submittedDays} {submittedDays === 1 ? "day" : "days"}
                </p>
              </CardContent>
            </Panel>
            <Panel className="rounded-2xl">
              <CardContent className="flex items-start justify-between gap-3 p-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Draft
                  </p>
                  <p className="mt-2 text-3xl font-semibold text-amber-600 dark:text-amber-400">
                    {draftHours.toLocaleString(undefined, {
                      maximumFractionDigits: 2,
                    })}{" "}
                    hrs
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {draftDays} {draftDays === 1 ? "day" : "days"} not submitted
                  </p>
                </div>
                <Button
                  variant="outline"
                  disabled={
                    !draftEntries.length || submitDraftsMutation.isPending
                  }
                  onClick={() => void submitDrafts()}
                >
                  {submitDraftsMutation.isPending
                    ? "Submitting…"
                    : "Submit drafts"}
                </Button>
              </CardContent>
            </Panel>
          </div>

          {(historyNotice || submitDraftsMutation.error) && (
            <p
              role={submitDraftsMutation.error ? "alert" : "status"}
              className={`-mt-3 text-sm ${
                submitDraftsMutation.error
                  ? "text-destructive"
                  : "text-emerald-600"
              }`}
            >
              {submitDraftsMutation.error?.message || historyNotice}
            </p>
          )}

          <Panel className="rounded-2xl">
            <CardContent className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">Hours per day</h2>
                  {historyProject ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      Project:{" "}
                      <span className="font-medium text-foreground">
                        {historyProject.name}
                      </span>
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-2">
                    <span className="size-3 rounded-sm bg-amber-400" />
                    Draft
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="size-3 rounded-sm bg-emerald-400" />
                    Submitted
                  </span>
                </div>
              </div>
              <Suspense
                fallback={
                  <div className="mt-5 h-[340px] animate-pulse rounded-lg bg-muted/40" />
                }
              >
                <div className="mt-5">
                  <TimesheetHistoryChart
                    data={chartData}
                    maxHours={chartMaxHours}
                    projectName={historyProject?.name}
                  />
                </div>
              </Suspense>
              <p className="mt-3 text-xs text-muted-foreground">
                Expected 8 hrs per working day · weekends have no entries
              </p>
            </CardContent>
          </Panel>

        </>
      )}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2.5 rounded-sm ${color}`} />
      {label}
    </span>
  );
}
