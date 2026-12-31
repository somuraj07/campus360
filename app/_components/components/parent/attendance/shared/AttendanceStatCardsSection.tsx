"use client";

import { CalendarDays, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { Stat, StatSheet } from "../../kit/diary";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

type Summary = { present: number; absent: number; late: number; total: number; presentRate: number };

export function AttendanceStatCardsSection({ summary }: { summary: Summary }) {
  const { t } = useParentT();
  const hasData = summary.total > 0;
  const rate = summary.presentRate;
  return (
    <StatSheet phoneCols={2}>
      <Stat
        label={t("att.kpi.rate")}
        value={hasData ? `${rate.toFixed(1)}%` : "—"}
        icon={CheckCircle2}
        tone={!hasData ? "navy" : rate >= 75 ? "green" : "red"}
        hint={hasData ? t("att.kpi.rateHint", { present: summary.present, total: summary.total }) : t("att.kpi.noData")}
      />
      <Stat
        label={t("att.kpi.absent")}
        value={summary.absent}
        icon={XCircle}
        tone={summary.absent > 0 ? "red" : "green"}
        hint={summary.absent === 1 ? t("att.kpi.dayMissed") : t("att.kpi.daysMissed")}
      />
      <Stat label={t("att.kpi.late")} value={summary.late} icon={Clock3} tone="gold" hint={t("att.kpi.lateHint")} />
      <Stat label={t("att.kpi.recorded")} value={summary.total} icon={CalendarDays} tone="sky" hint={t("common.thisYear")} />
    </StatSheet>
  );
}
