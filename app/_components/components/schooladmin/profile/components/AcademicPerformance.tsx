import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, CartesianGrid, Tooltip } from "recharts";
import { TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { Panel, EmptyState } from "../../../common/ui";

type Props = {
  data?: Array<{ subject: string; score: number }>;
  rightAction?: ReactNode;
};

const TOOLTIP_STYLE = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 10,
  color: "var(--fg)",
  fontSize: 12,
};

export const AcademicPerformance = ({ data = [], rightAction }: Props) => {
  return (
    <Panel
      title="Academic performance"
      description={data.length ? `Average score per subject · ${data.length} subjects` : "Average score per subject"}
      icon={TrendingUp}
      actions={rightAction}
    >
      {data.length > 0 ? (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 4 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis
                dataKey="subject"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--fg-subtle)", fontSize: 11 }}
                dy={8}
                interval={0}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--fg-subtle)", fontSize: 11 }}
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
              />
              <Tooltip
                cursor={{ fill: "var(--elev-2)" }}
                contentStyle={TOOLTIP_STYLE}
                formatter={(v) => [`${v}%`, "Score"]}
              />
              <Bar dataKey="score" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState icon={TrendingUp} title="No marks yet" description="Scores appear here once exam marks are entered." />
      )}
    </Panel>
  );
};
