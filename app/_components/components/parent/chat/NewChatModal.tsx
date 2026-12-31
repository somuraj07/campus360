"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, GraduationCap, Loader2, MessageCircle, Smile, X, type LucideIcon } from "lucide-react";
import ParentTimellyLoader from "../ParentTimellyLoader";
import { fetchTeacherList } from "@/lib/api/timetable";
import { createAppointment } from "@/lib/api/communication";
import { Alert, btnClass, fieldClass, fieldLabelClass } from "../../common/ui";
import { useParentT, type MsgKey } from "@/app/_components/i18n/parent/ParentI18n";

type Teacher = { id: string; name: string | null; subject?: string | null };
type Props = { onClose: () => void; onSuccess?: () => void };

/**
 * `english` is what goes into the request note the teacher reads (teachers' UI is English);
 * the parent sees the translated label.
 */
const TOPICS: { english: string; key: MsgKey; icon: LucideIcon }[] = [
  { english: "Academic Performance", key: "chat.topic.academic", icon: GraduationCap },
  { english: "Attendance", key: "chat.topic.attendance", icon: CalendarCheck },
  { english: "Behavior", key: "chat.topic.behaviour", icon: Smile },
  { english: "Other", key: "chat.topic.other", icon: MessageCircle },
];

export default function NewChatModal({ onClose, onSuccess }: Props) {
  const { t } = useParentT();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);
  const [teacherError, setTeacherError] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [topic, setTopic] = useState(TOPICS[0].english);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<MsgKey | null>(null);

  const fetchTeachers = useCallback(async () => {
    setLoadingTeachers(true);
    setTeacherError(false);
    try {
      const { ok, data } = await fetchTeacherList();
      if (!ok) {
        setTeacherError(true);
        setTeachers([]);
        return;
      }
      const list = Array.isArray(data.teachers) ? (data.teachers as Teacher[]) : [];
      setTeachers(list);
      if (list.length > 0) setSelectedTeacherId((cur) => cur || list[0].id);
    } catch {
      setTeacherError(true);
      setTeachers([]);
    } finally {
      setLoadingTeachers(false);
    }
  }, []);

  useEffect(() => {
    fetchTeachers();
  }, [fetchTeachers]);

  const handleSubmit = async () => {
    if (!selectedTeacherId) {
      setSubmitError("chat.err.teacher");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const note = [topic, message.trim()].filter(Boolean).join("\n\n");
      const { ok, data } = await createAppointment({ teacherId: selectedTeacherId, note: note || undefined });
      if (!ok) {
        console.error("Chat request failed:", data?.message);
        setSubmitError("chat.err.failed");
        return;
      }
      onSuccess?.();
      onClose();
    } catch {
      setSubmitError("common.loadFailed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-overlay" onClick={() => !submitting && onClose()} aria-hidden />
      <div className="shadow-pop relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-[17px] font-semibold text-fg">{t("chat.new")}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("chrome.cancel")}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted hover:bg-elev-2 hover:text-fg"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5">
          <label className="block">
            <span className={fieldLabelClass}>{t("chat.f.teacher")}</span>
            {loadingTeachers ? (
              <ParentTimellyLoader preset="chat" compact bare className="py-4" />
            ) : teacherError ? (
              <Alert tone="error">{t("common.loadFailed")}</Alert>
            ) : (
              <select value={selectedTeacherId} onChange={(e) => setSelectedTeacherId(e.target.value)} className={fieldClass}>
                <option value="">{t("chat.f.chooseTeacher")}</option>
                {teachers.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.name ?? t("common.teacher")}
                    {tc.subject ? ` — ${tc.subject}` : ""}
                  </option>
                ))}
              </select>
            )}
          </label>

          <fieldset>
            <legend className={fieldLabelClass}>{t("chat.f.topic")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {TOPICS.map((tp) => {
                const Icon = tp.icon;
                const active = topic === tp.english;
                return (
                  <button
                    key={tp.english}
                    type="button"
                    onClick={() => setTopic(tp.english)}
                    aria-pressed={active}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-[13px] font-semibold transition ${
                      active ? "border-primary bg-primary/5 text-fg ring-2 ring-primary/30" : "border-line bg-surface text-fg-muted hover:bg-elev-2"
                    }`}
                  >
                    <Icon size={18} className={active ? "text-primary" : "text-fg-subtle"} />
                    {t(tp.key)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="block">
            <span className={fieldLabelClass}>{t("chat.f.message")}</span>
            <textarea
              placeholder={t("chat.typeMessage")}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={`${fieldClass} h-28 resize-none py-3`}
            />
          </label>

          {submitError && <Alert tone="error">{t(submitError)}</Alert>}
        </div>

        <div className="flex gap-3 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClose} className={`${btnClass("secondary")} h-11 flex-1`}>
            {t("chrome.cancel")}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || loadingTeachers || teachers.length === 0}
            className={`${btnClass("primary")} h-11 flex-1`}
          >
            {submitting && <Loader2 size={16} className="animate-spin" />}
            {submitting ? t("lv.sending") : t("lv.send")}
          </button>
        </div>
      </div>
    </div>
  );
}
