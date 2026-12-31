'use client';

import { useState } from 'react';
import { ChevronDown, Loader2, Upload } from 'lucide-react';
import { Badge, btnClass } from '../../common/ui';
import { CalendarLeaf, Stamp } from '../kit/diary';
import { useParentT, type MsgKey } from '@/app/_components/i18n/parent/ParentI18n';

export interface ParentHomework {
  id: string;
  title: string;
  subject: string;
  description: string;
  teacher: { name: string };
  dueDate: string | null;
  assignedDate: string | null;
  hasSubmitted?: boolean;
  submission?: { id: string; fileUrl: string | null; submittedAt: string } | null;
}

export type HomeworkStatus = 'Submitted' | 'Late' | 'Pending';

export function homeworkStatus(h: ParentHomework, now = new Date()): HomeworkStatus {
  if (h.hasSubmitted) return 'Submitted';
  if (h.dueDate) {
    const due = new Date(h.dueDate);
    if (!Number.isNaN(due.getTime()) && now > due) return 'Late';
  }
  return 'Pending';
}

function formatDate(value: string | null, locale: string) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

function dueHint(value: string | null): { key: MsgKey; n?: number } | null {
  if (!value) return null;
  const due = new Date(value);
  if (Number.isNaN(due.getTime())) return null;
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(due) - startOf(new Date())) / 86400000);
  if (days === 0) return { key: 'hw.dueToday' };
  if (days === 1) return { key: 'hw.dueTomorrow' };
  if (days > 1 && days <= 7) return { key: 'hw.dueIn', n: days };
  return null;
}

const STATUS_BADGE = {
  Submitted: { tone: 'green', label: 'hw.kpi.submitted' },
  Late: { tone: 'red', label: 'hw.kpi.overdue' },
  Pending: { tone: 'gold', label: 'hw.kpi.due' },
} as const;

export default function HomeworkCard({
  homework,
  onUpload,
  isUploading = false,
}: {
  homework: ParentHomework;
  onUpload: (homeworkId: string) => void;
  isUploading?: boolean;
}) {
  const { t, locale } = useParentT();
  const [isOpen, setIsOpen] = useState(false);
  const status = homeworkStatus(homework);
  const badge = STATUS_BADGE[status];
  const soon = status === 'Pending' ? dueHint(homework.dueDate) : null;

  return (
    <li>
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-expanded={isOpen}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-elev-2 sm:gap-4 sm:px-6"
      >
        <CalendarLeaf
          date={homework.dueDate ? new Date(homework.dueDate) : null}
          locale={locale}
          muted={status === 'Submitted'}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-fg-subtle">
            <span className="font-semibold text-primary">{homework.subject}</span>
            <span className="text-fg-faint"> · </span>
            {homework.teacher?.name || t('common.teacher')}
          </p>
          <p className={`mt-0.5 text-[15px] font-semibold leading-snug ${status === 'Submitted' ? 'text-fg-muted' : 'text-fg'}`}>
            {homework.title}
          </p>
          {(soon || !homework.dueDate) && (
            <p className="mt-0.5 text-xs font-medium text-accent-fg">
              {soon ? t(soon.key, { n: soon.n ?? 0 }) : t('hw.noDue')}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge tone={badge.tone} dot>
            {t(badge.label)}
          </Badge>
          <ChevronDown size={16} className={`text-fg-faint transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
        </div>
      </button>

      {isOpen && (
        <div className="space-y-3 px-4 pb-4 sm:pl-[92px] sm:pr-6">
          <p className="whitespace-pre-line rounded-xl bg-well p-3 text-sm leading-relaxed text-fg-muted">
            {homework.description || t('hw.noDesc')}
          </p>

          {homework.submission && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-4 py-3 text-sm">
              <span className="inline-flex items-center gap-4 text-fg-muted">
                <Stamp tone="green">{t('hw.kpi.submitted')}</Stamp>
                {formatDate(homework.submission.submittedAt, locale) ?? '—'}
              </span>
              {homework.submission.fileUrl && (
                <a
                  href={homework.submission.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  {t('hw.viewFile')}
                </a>
              )}
            </div>
          )}

          {!homework.hasSubmitted && (
            <button
              type="button"
              onClick={() => onUpload(homework.id)}
              disabled={isUploading}
              className={`${btnClass('primary')} h-11 w-full sm:w-auto`}
            >
              {isUploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
              {isUploading ? t('hw.uploading') : t('hw.upload')}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
