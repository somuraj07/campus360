'use client';

import { BookOpen } from 'lucide-react';
import { Segmented, SelectInput } from '../../common/ui';
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

export type HomeworkStatusFilter = 'All' | 'Pending' | 'Late' | 'Submitted';

interface HomeworkFiltersProps {
  subject: string;
  status: HomeworkStatusFilter;
  onSubjectChange: (subject: string) => void;
  onStatusChange: (status: HomeworkStatusFilter) => void;
  availableSubjects: string[];
  counts: Record<HomeworkStatusFilter, number>;
}

export default function HomeworkFilters({
  subject,
  status,
  onSubjectChange,
  onStatusChange,
  availableSubjects,
  counts,
}: HomeworkFiltersProps) {
  const { t } = useParentT();
  const label = (s: HomeworkStatusFilter, text: string) => (
    <span className="inline-flex items-center gap-1.5">
      {text}
      <span className="tabular-nums text-fg-faint">{counts[s]}</span>
    </span>
  );
  return (
    <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <Segmented
        value={status}
        onChange={onStatusChange}
        options={[
          { value: 'All', label: label('All', t('common.all')) },
          { value: 'Pending', label: label('Pending', t('hw.kpi.due')) },
          { value: 'Late', label: label('Late', t('hw.kpi.overdue')) },
          { value: 'Submitted', label: label('Submitted', t('hw.kpi.submitted')) },
        ]}
      />
      <SelectInput
        icon={BookOpen}
        value={subject}
        onChange={(e) => onSubjectChange(e.target.value)}
        aria-label={t('hw.f.subject')}
        className="h-10 sm:w-56"
      >
        <option value="All Subjects">{t('hw.f.allSubjects')}</option>
        {availableSubjects.map((subj) => (
          <option key={subj} value={subj}>
            {subj}
          </option>
        ))}
      </SelectInput>
    </div>
  );
}
