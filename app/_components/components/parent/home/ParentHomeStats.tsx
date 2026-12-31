"use client";

import type { ReactNode } from "react";
import { formatAmount } from "../../../utils/format";
import { Stamp, Stat, StatSheet } from "../kit/diary";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

type Props = {
  attendancePct: number;
  presentDays: number;
  totalAttendanceDays: number;
  homeworkSubmitted: number;
  homeworkTotal: number;
  averageMarksPct: number;
  gradeLabel: string;
  feePendingAmount: number;
  className?: string;
};

function Status({ tone, children }: { tone: "good" | "warn" | "bad"; children: ReactNode }) {
  const colour = tone === "good" ? "text-success" : tone === "warn" ? "text-accent-fg" : "text-danger";
  return <span className={`font-medium ${colour}`}>{children}</span>;
}

/** The four things a parent checks first. Each cell is also the way into its page. */
export default function ParentHomeStats({
  attendancePct,
  presentDays,
  totalAttendanceDays,
  homeworkSubmitted,
  homeworkTotal,
  averageMarksPct,
  gradeLabel,
  feePendingAmount,
  className = "",
}: Props) {
  const { t } = useParentT();
  const homeworkPending = Math.max(homeworkTotal - homeworkSubmitted, 0);
  const hasAttendance = totalAttendanceDays > 0;

  return (
    <StatSheet cols={2} className={className}>
      <Stat
        href="/parent?tab=attendance"
        label={t("home.kpi.attendance")}
        value={hasAttendance ? `${attendancePct.toFixed(1)}%` : "—"}
        tone={!hasAttendance ? "navy" : attendancePct >= 90 ? "green" : attendancePct >= 75 ? "gold" : "red"}
        hint={
          hasAttendance ? (
            <>
              {t("home.kpi.daysPresent", { present: presentDays, total: totalAttendanceDays })}
              <br />
              <Status tone={attendancePct >= 90 ? "good" : attendancePct >= 75 ? "warn" : "bad"}>
                {attendancePct >= 90 ? t("status.onTrack") : attendancePct >= 75 ? t("status.needsFocus") : t("status.low")}
              </Status>
            </>
          ) : (
            t("home.kpi.noAttendance")
          )
        }
      />
      <Stat
        href="/parent?tab=homework"
        label={t("home.kpi.homework")}
        value={
          <>
            {homeworkSubmitted}
            <span className="text-fg-faint">/{homeworkTotal}</span>
          </>
        }
        tone={homeworkTotal === 0 ? "navy" : homeworkPending > 0 ? "gold" : "green"}
        hint={
          homeworkTotal > 0 ? (
            <>
              {t("home.kpi.submitted")}
              <br />
              <Status tone={homeworkPending > 0 ? "warn" : "good"}>
                {homeworkPending > 0 ? t("home.kpi.pendingCount", { n: homeworkPending }) : t("home.kpi.allDone")}
              </Status>
            </>
          ) : (
            t("home.kpi.noHomework")
          )
        }
      />
      <Stat
        href="/parent?tab=marks"
        label={t("home.kpi.marks")}
        value={averageMarksPct > 0 ? gradeLabel : "—"}
        hint={averageMarksPct > 0 ? t("home.kpi.avgAcross", { pct: averageMarksPct.toFixed(1) }) : t("home.kpi.noMarks")}
      />
      <Stat
        href="/parent?tab=fees"
        label={t("home.kpi.fees")}
        value={feePendingAmount > 0 ? formatAmount(feePendingAmount, feePendingAmount >= 100000) : "₹0"}
        tone={feePendingAmount > 0 ? "red" : "green"}
        hint={feePendingAmount > 0 ? t("home.kpi.outstanding") : undefined}
        stamp={feePendingAmount > 0 ? undefined : <Stamp tone="green">{t("status.cleared")}</Stamp>}
      />
    </StatSheet>
  );
}
