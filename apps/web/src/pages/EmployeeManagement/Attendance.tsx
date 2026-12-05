import { lazy, Suspense, useMemo, useState } from "react";
import { useApiQuery } from "../../api/hooks";
import {
  CardContent,
  CardHeader,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui";
import { Panel } from "./shared";

const TimesheetHistoryChart = lazy(() => import("./TimesheetHistoryChart"));

type PortalAttendanceRecord = {
  id: string;
  date: string;
  status: string;
  checkIn: string | null;
  checkOut: string | null;
  workedHours: number | null;
  hoursInProgress?: number | null;
  meetsMinimum: boolean | null;
  minimumHours: number;
};

const MIN_WORK_HOURS = 8;

type DateRange = { start: string; end: string };
type DateRangeOption = { value: string; range: DateRange };
type MonthOption = { value: string; label: string };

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

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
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
  const currentHistoryMonth = toDateKey(new Date()).slice(0, 7);
  const [historyMonth, setHistoryMonth] = useState(currentHistoryMonth);
  const [rangePreset, setRangePreset] = useState(() => {
    const options = getMonthWeekRanges(currentHistoryMonth);
    return options[options.length - 1].value;
  });
  const [attendanceMonth, setAttendanceMonth] = useState(currentHistoryMonth);

  const attendanceQuery = useApiQuery<PortalAttendanceRecord[]>(
    ["employee-portal", "attendance", attendanceMonth],
    `/employee-portal/attendance?month=${attendanceMonth}`,
  );
  const historyAttendanceQuery = useApiQuery<PortalAttendanceRecord[]>(
    ["employee-portal", "attendance", historyMonth],
    `/employee-portal/attendance?month=${historyMonth}`,
  );

  const todayKey = toDateKey(new Date());

  const monthOptions = useMemo(() => getMonthOptions(), []);
  const selectedHistoryMonthLabel =
    monthOptions.find((option) => option.value === historyMonth)?.label ??
    historyMonth;
  const selectedAttendanceMonthLabel =
    monthOptions.find((option) => option.value === attendanceMonth)?.label ??
    attendanceMonth;
  const dateRangeOptions = useMemo(
    () => getMonthWeekRanges(historyMonth),
    [historyMonth],
  );
  const selectedDateRange =
    dateRangeOptions.find((option) => option.value === rangePreset)?.range ??
    dateRangeOptions[dateRangeOptions.length - 1].range;

  const attendanceByDate = useMemo(() => {
    const map = new Map<string, PortalAttendanceRecord>();
    for (const record of attendanceQuery.data ?? []) {
      map.set(record.date, record);
    }
    return map;
  }, [attendanceQuery.data]);

  const todayAttendance = useMemo(
    () => attendanceByDate.get(todayKey) ?? null,
    [attendanceByDate, todayKey],
  );

  const monthAttendance = useMemo(
    () =>
      [...(attendanceQuery.data ?? [])].sort((a, b) =>
        b.date.localeCompare(a.date),
      ),
    [attendanceQuery.data],
  );

  const historyAttendanceByDate = useMemo(() => {
    const map = new Map<string, PortalAttendanceRecord>();
    for (const record of historyAttendanceQuery.data ?? []) {
      map.set(record.date, record);
    }
    return map;
  }, [historyAttendanceQuery.data]);

  const rangeLoggedHours = useMemo(() => {
    let total = 0;
    const end = fromDateKey(selectedDateRange.end);
    const cursor = fromDateKey(selectedDateRange.start);
    while (cursor <= end) {
      const date = toDateKey(cursor);
      const day = historyAttendanceByDate.get(date);
      total += day?.workedHours ?? day?.hoursInProgress ?? 0;
      cursor.setDate(cursor.getDate() + 1);
    }
    return total;
  }, [historyAttendanceByDate, selectedDateRange]);

  const chartData = useMemo(() => {
    const data: { date: string; loggedHours: number }[] = [];
    const end = fromDateKey(selectedDateRange.end);
    const cursor = fromDateKey(selectedDateRange.start);
    while (cursor <= end) {
      const date = toDateKey(cursor);
      data.push({
        date,
        loggedHours: (() => {
          const day = historyAttendanceByDate.get(date);
          return day?.workedHours ?? day?.hoursInProgress ?? 0;
        })(),
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return data;
  }, [historyAttendanceByDate, selectedDateRange]);

  const chartMaxHours = Math.max(
    10,
    Math.ceil(
      chartData.reduce(
        (max, day) => Math.max(max, day.loggedHours, MIN_WORK_HOURS),
        0,
      ) / 2,
    ) * 2,
  );

  if (attendanceQuery.isLoading && historyAttendanceQuery.isLoading) {
    return (
      <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
        Loading attendance…
      </div>
    );
  }

  if (attendanceQuery.error || historyAttendanceQuery.error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive"
      >
        We couldn&apos;t load your attendance data. Please try again.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Attendance & timesheets"
        subtitle="Check-in on login, check-out from the header when you finish work"
      />

      <Panel className="rounded-2xl">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Today
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              First login is check-in. Use Check out in the header (not Logout)
              when you finish. Minimum {MIN_WORK_HOURS}h per working day.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 sm:gap-6">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Check-in
              </p>
              <p className="text-sm font-semibold">
                {formatDateTime(todayAttendance?.checkIn)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Check-out
              </p>
              <p className="text-sm font-semibold">
                {formatDateTime(todayAttendance?.checkOut)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Hours
              </p>
              <p
                className={`text-sm font-semibold ${
                  todayAttendance?.meetsMinimum === false
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {todayAttendance?.workedHours != null
                  ? `${todayAttendance.workedHours}h`
                  : todayAttendance?.hoursInProgress != null
                    ? `${todayAttendance.hoursInProgress}h (in progress)`
                    : todayAttendance?.checkIn
                      ? "In progress"
                      : "—"}
                {todayAttendance?.workedHours != null &&
                todayAttendance.meetsMinimum === false
                  ? ` · below ${MIN_WORK_HOURS}h`
                  : null}
              </p>
            </div>
          </div>
        </CardContent>
      </Panel>

      <Panel className="rounded-2xl">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Attendance history</h2>
            <p className="text-sm text-muted-foreground">
              Portal sessions for the selected month
            </p>
          </div>
          <Select
            value={attendanceMonth}
            onValueChange={(value) => value && setAttendanceMonth(value)}
          >
            <SelectTrigger className="w-full sm:w-48" aria-label="Month">
              <SelectValue>{selectedAttendanceMonthLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {monthOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {attendanceQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : monthAttendance.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No portal attendance recorded for this month.
            </p>
          ) : (
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="pb-2 pr-4 font-medium">Date</th>
                  <th className="pb-2 pr-4 font-medium">Check-in</th>
                  <th className="pb-2 pr-4 font-medium">Check-out</th>
                  <th className="pb-2 font-medium">Hours</th>
                </tr>
              </thead>
              <tbody>
                {monthAttendance.map((row) => (
                  <tr key={row.id} className="border-b border-border/60">
                    <td className="py-2.5 pr-4">
                      {formatDate(row.date, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="py-2.5 pr-4 text-muted-foreground">
                      {formatDateTime(row.checkIn)}
                    </td>
                    <td className="py-2.5 pr-4 text-muted-foreground">
                      {formatDateTime(row.checkOut)}
                    </td>
                    <td
                      className={`py-2.5 font-medium ${
                        row.meetsMinimum === false
                          ? "text-amber-600 dark:text-amber-400"
                          : row.workedHours != null
                            ? "text-emerald-600 dark:text-emerald-400"
                            : ""
                      }`}
                    >
                      {row.workedHours != null
                        ? `${row.workedHours}h`
                        : row.hoursInProgress != null
                          ? `${row.hoursInProgress}h (in progress)`
                          : row.checkIn
                            ? "In progress"
                            : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Panel>

      <Panel className="rounded-2xl">
        <CardContent className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Logged in hours (selected range)
          </p>
          <p className="mt-2 text-3xl font-semibold text-indigo-600 dark:text-indigo-400">
            {rangeLoggedHours.toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}{" "}
            hrs
          </p>
          <p className="text-sm text-muted-foreground">
            {formatRangeLabel(selectedDateRange)}
          </p>
        </CardContent>
      </Panel>

      <Panel className="rounded-2xl">
        <CardContent className="p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-semibold">Logged in hours per day</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                From portal check-in to check-out
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={historyMonth}
                onValueChange={(value) => {
                  if (value) {
                    setHistoryMonth(value);
                    const ranges = getMonthWeekRanges(value);
                    setRangePreset(ranges[ranges.length - 1].value);
                  }
                }}
              >
                <SelectTrigger className="w-full sm:w-44" aria-label="Month">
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
              <Select value={rangePreset} onValueChange={setRangePreset}>
                <SelectTrigger className="w-full sm:w-44" aria-label="Week range">
                  <SelectValue>{formatRangeLabel(selectedDateRange)}</SelectValue>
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
              />
            </div>
          </Suspense>
        </CardContent>
      </Panel>
    </div>
  );
}