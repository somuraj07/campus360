'use client';

import { AlertTriangle, CheckCircle2, Clock, ListChecks } from 'lucide-react';
import { Stat, StatSheet } from '../kit/diary';
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

interface HomeworkStatsProps {
  total: number;
  pending: number;
  overdue: number;
  submitted: number;
}

export default function HomeworkStats({ total, pending, overdue, submitted }: HomeworkStatsProps) {
  const { t } = useParentT();
  const completion = total > 0 ? Math.round((submitted / total) * 100) : 0;
  return (
    <StatSheet phoneCols={2}>
      <Stat label={t('hw.kpi.assigned')} value={total} icon={ListChecks} tone="navy" hint={t('common.thisYear')} />
      <Stat label={t('hw.kpi.due')} value={pending} icon={Clock} tone="gold" hint={t('hw.kpi.dueHint')} />
      <Stat
        label={t('hw.kpi.overdue')}
        value={overdue}
        icon={AlertTriangle}
        tone={overdue > 0 ? 'red' : 'green'}
        hint={overdue > 0 ? t('hw.kpi.overdueHint') : t('hw.kpi.noneOverdue')}
      />
      <Stat label={t('hw.kpi.submitted')} value={`${completion}%`} icon={CheckCircle2} tone="green" hint={t('hw.kpi.submittedHint', { n: submitted, total })} />
    </StatSheet>
  );
}
