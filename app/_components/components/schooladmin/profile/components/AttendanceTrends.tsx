import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { CalendarCheck } from "lucide-react";
import { Panel, EmptyState } from "../../../common/ui";

type Props = {
  data?: Array<{ month: string; present: number; total: number; pct: number }>;
};

const MONTH_LABELS: Record<string, string> = {
  "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr", "05": "May", "06": "Jun",
  "07": "Jul", "08": "Aug", "09": "Sep", "10": "Oct", "11": "Nov", "12": "Dec",
};

type Row = { monthLabel: string; present: number; total: number; pct: number };

export const AttendanceTrends = ({ data = [] }: Props) => {
  const chartData: Row[] = data.map((d) => {
    const [, month] = d.month.split("-");
    const pct = d.total > 0 ? Math.round((d.present / d.total) * 100) : 0;
    return { monthLabel: MONTH_LABELS[month] ?? month, present: d.present, total: d.total, pct };
  });

  return (
    <Panel title="Attendance" description="Monthly attendance rate" icon={CalendarCheck}>
      {chartData.length > 0 ? (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
              <defs>
                <linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis
                dataKey="monthLabel"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--fg-subtle)", fontSize: 11 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--fg-subtle)", fontSize: 11 }}
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: 10,
                  color: "var(--fg)",
                  fontSize: 12,
                }}
                formatter={(_v, _n, item) => {
                  const row = item?.payload as Row | undefined;
                  return [row ? `${row.pct}% (${row.present}/${row.total} days)` : "", "Present"];
                }}
              />
              <Area
                type="monotone"
                dataKey="pct"
                stroke="var(--primary)"
                strokeWidth={2.5}
                fill="url(#attendanceFill)"
                dot={{ r: 3, fill: "var(--primary)", strokeWidth: 0 }}
                activeDot={{ r: 5, strokeWidth: 0 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState icon={CalendarCheck} title="No attendance yet" description="Monthly attendance appears once it's marked." />
      )}
    </Panel>
  );
};
