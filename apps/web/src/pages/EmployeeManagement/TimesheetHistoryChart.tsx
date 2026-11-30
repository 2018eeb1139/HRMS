import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type DailyHours = {
  date: string;
  draftHours: number;
  submittedHours: number;
};

function fromDateKey(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(value: string, options: Intl.DateTimeFormatOptions): string {
  return fromDateKey(value).toLocaleDateString(undefined, options);
}

function DateAxisTick({
  x = 0,
  y = 0,
  payload,
}: {
  x?: number;
  y?: number;
  payload?: { value: string };
}) {
  if (!payload?.value) return null;
  const date = fromDateKey(payload.value);
  return (
    <g transform={`translate(${x},${y})`} className="fill-muted-foreground">
      <text textAnchor="middle" dy={14} className="text-[11px]">
        {date.toLocaleDateString(undefined, { weekday: "short" })}
      </text>
      <text textAnchor="middle" dy={29} className="text-[10px]">
        {date.toLocaleDateString(undefined, { day: "numeric", month: "short" })}
      </text>
    </g>
  );
}

export default function TimesheetHistoryChart({
  data,
  maxHours,
  projectName,
}: {
  data: DailyHours[];
  maxHours: number;
  projectName?: string;
}) {
  const ticks = Array.from(
    { length: maxHours / 2 + 1 },
    (_, index) => index * 2,
  );
  return (
    <div className="h-[340px] w-full" aria-label="Daily hours by status">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 28, right: 12, bottom: 4, left: 0 }}
          accessibilityLayer
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--border)"
            strokeDasharray="0"
          />
          <XAxis
            dataKey="date"
            tick={<DateAxisTick />}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            interval={Math.max(0, Math.ceil(data.length / 14) - 1)}
            height={44}
          />
          <YAxis
            domain={[0, maxHours]}
            ticks={ticks}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            width={36}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.3 }}
            contentStyle={{
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
              borderRadius: "0.75rem",
              color: "var(--foreground)",
            }}
            labelFormatter={(value) => {
              const dateLabel = formatDate(String(value), {
                weekday: "long",
                month: "short",
                day: "numeric",
                year: "numeric",
              });
              return projectName ? `${dateLabel} · ${projectName}` : dateLabel;
            }}
            formatter={(value, name) => {
              const label =
                name === "Draft" || name === "draftHours" ? "Draft" : "Submitted";
              return [`${Number(value).toLocaleString()} hrs`, label];
            }}
          />
          <Bar
            dataKey="draftHours"
            name="Draft"
            stackId="hours"
            fill="#fbbf24"
            radius={[6, 6, 0, 0]}
            maxBarSize={48}
          >
            <LabelList
              dataKey="draftHours"
              position="top"
              formatter={(value) => (Number(value) ? `${value}h` : "")}
              fill="var(--foreground)"
              fontSize={12}
              fontWeight={600}
            />
          </Bar>
          <Bar
            dataKey="submittedHours"
            name="Submitted"
            stackId="hours"
            fill="#34d399"
            radius={[6, 6, 0, 0]}
            maxBarSize={48}
          >
            <LabelList
              dataKey="submittedHours"
              position="top"
              formatter={(value) => (Number(value) ? `${value}h` : "")}
              fill="var(--foreground)"
              fontSize={12}
              fontWeight={600}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
