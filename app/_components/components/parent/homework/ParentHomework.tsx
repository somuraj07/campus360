'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { BookOpenCheck } from 'lucide-react';
import {
  fetchParentHomeworkList,
  patchParentHomeworkAfterSubmit,
  peekParentPortalAny,
} from '@/lib/parent/loadParentPortal';
import { submitHomework } from '@/lib/api/homeworkSubmit';
import HomeworkStats from './HomeworkStats';
import HomeworkFilters, { type HomeworkStatusFilter } from './HomeworkFilters';
import HomeworkCard, { homeworkStatus, type ParentHomework as Homework } from './HomeworkCard';
import ParentTimellyLoader from '../ParentTimellyLoader';
import { uploadImage } from '../../../utils/upload';
import { Alert, EmptyState, btnClass } from '../../common/ui';
import { Sheet, DiaryPage, DiaryHeader } from '../kit/diary';
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

export default function ParentHomeworkTab() {
  const { data: session } = useSession();
  const { t } = useParentT();
  const studentId = (session?.user as { studentId?: string | null })?.studentId ?? null;
  const initialPeek = peekParentPortalAny<{ homeworks: Homework[] }>('homework', 'all');
  const [homeworks, setHomeworks] = useState<Homework[]>(() => initialPeek?.homeworks ?? []);
  const [loading, setLoading] = useState(!initialPeek?.homeworks?.length);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState('All Subjects');
  const [status, setStatus] = useState<HomeworkStatusFilter>('All');
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [studentName, setStudentName] = useState('');

  const fetchHomeworks = useCallback(
    async (opts?: { revalidate?: boolean }) => {
      if (!studentId) {
        setLoading(false);
        return;
      }
      const hasCache =
        !opts?.revalidate && !!peekParentPortalAny<{ homeworks: Homework[] }>('homework', 'all')?.homeworks?.length;
      if (!hasCache) setLoading(true);
      setError(null);
      try {
        // Fetch everything and filter by subject client-side, so the subject list never collapses
        // to the one subject that's selected.
        const data = await fetchParentHomeworkList(studentId, undefined, { revalidate: opts?.revalidate });
        setHomeworks((data.homeworks || []) as Homework[]);
      } catch (err) {
        console.error('Error fetching homeworks:', err);
        setError(err instanceof Error ? err.message : 'Failed to load homework');
      } finally {
        setLoading(false);
      }
    },
    [studentId]
  );

  useEffect(() => {
    if (!session) return;
    if (session.user.name) setStudentName(session.user.name);
    fetchHomeworks();
  }, [session, studentId, fetchHomeworks]);

  const availableSubjects = useMemo(() => Array.from(new Set(homeworks.map((h) => h.subject))).sort(), [homeworks]);

  const bySubject = useMemo(
    () => homeworks.filter((h) => subject === 'All Subjects' || h.subject === subject),
    [homeworks, subject]
  );

  const counts = useMemo(() => {
    const c: Record<HomeworkStatusFilter, number> = { All: bySubject.length, Pending: 0, Late: 0, Submitted: 0 };
    const now = new Date();
    for (const h of bySubject) c[homeworkStatus(h, now)] += 1;
    return c;
  }, [bySubject]);

  const filteredHomeworks = useMemo(() => {
    const now = new Date();
    const list = status === 'All' ? bySubject : bySubject.filter((h) => homeworkStatus(h, now) === status);
    // Open work first (overdue, then soonest due), submitted last (newest first).
    const rank = { Late: 0, Pending: 1, Submitted: 2 } as const;
    const t = (d: string | null) => (d ? new Date(d).getTime() || 0 : Number.MAX_SAFE_INTEGER);
    return [...list].sort((a, b) => {
      const ra = rank[homeworkStatus(a, now)];
      const rb = rank[homeworkStatus(b, now)];
      if (ra !== rb) return ra - rb;
      return ra === 2 ? t(b.dueDate) - t(a.dueDate) : t(a.dueDate) - t(b.dueDate);
    });
  }, [bySubject, status]);

  const overall = useMemo(() => {
    const now = new Date();
    let pending = 0;
    let overdue = 0;
    let submitted = 0;
    for (const h of homeworks) {
      const st = homeworkStatus(h, now);
      if (st === 'Pending') pending += 1;
      else if (st === 'Late') overdue += 1;
      else submitted += 1;
    }
    return { total: homeworks.length, pending, overdue, submitted };
  }, [homeworks]);

  const handleUpload = (homeworkId: string) => {
    if (!homeworks.some((h) => h.id === homeworkId)) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.webp';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setUploadingId(homeworkId);
      try {
        const fileUrl = await uploadImage(file, 'homework');
        const { ok, data: submitData } = await submitHomework(homeworkId, fileUrl);
        if (!ok) throw new Error(submitData.message || 'Submission failed');
        if (studentId && submitData.submission) {
          patchParentHomeworkAfterSubmit(studentId, homeworkId, submitData.submission);
          setHomeworks((prev) =>
            prev.map((h) => (h.id === homeworkId ? { ...h, hasSubmitted: true, submission: submitData.submission } : h))
          );
        } else {
          await fetchHomeworks({ revalidate: true });
        }
      } catch (err) {
        console.error('Error submitting homework:', err);
        alert(t('hw.submitFailed'));
      } finally {
        setUploadingId(null);
      }
    };
    input.click();
  };

  const header = (
    <DiaryHeader
      eyebrow={t('common.yourChild')}
      title={t('nav.homework')}
      description={t('hw.desc', { name: studentName || t('common.yourChild') })}
    />
  );

  if (loading) {
    return (
      <DiaryPage>
        {header}
        <ParentTimellyLoader preset="homework" className="w-full" />
      </DiaryPage>
    );
  }

  if (error) {
    return (
      <DiaryPage>
        {header}
        <Alert tone="error">
          <p>{t('common.loadFailed')}</p>
          <button type="button" onClick={() => fetchHomeworks()} className={`${btnClass('secondary', 'sm')} mt-3`}>
            {t('common.tryAgain')}
          </button>
        </Alert>
      </DiaryPage>
    );
  }

  return (
    <DiaryPage>
      {header}
      <HomeworkStats {...overall} />
      <Sheet bodyClassName="">
        <HomeworkFilters
          subject={subject}
          status={status}
          onSubjectChange={setSubject}
          onStatusChange={setStatus}
          availableSubjects={availableSubjects}
          counts={counts}
        />
        {filteredHomeworks.length === 0 ? (
          <EmptyState
            icon={BookOpenCheck}
            title={homeworks.length === 0 ? t('hw.emptyTitle') : t('hw.noMatch')}
            description={homeworks.length === 0 ? t('hw.emptyDesc') : t('hw.noMatchDesc')}
          />
        ) : (
          <ul className="divide-y divide-line-subtle">
            {filteredHomeworks.map((homework) => (
              <HomeworkCard
                key={homework.id}
                homework={homework}
                onUpload={handleUpload}
                isUploading={uploadingId === homework.id}
              />
            ))}
          </ul>
        )}
      </Sheet>
    </DiaryPage>
  );
}
