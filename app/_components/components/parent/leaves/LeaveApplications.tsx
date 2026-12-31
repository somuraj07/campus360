"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Send,
  Sun,
  Thermometer,
  UserRound,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Alert, Badge, EmptyState, InitialsAvatar, Segmented, btnClass, fieldClass, fieldLabelClass, type Tone } from "../../common/ui";
import { CalendarLeaf, Stamp, Stat, StatSheet, Sheet, DiaryPage, DiaryHeader } from "../kit/diary";
import ParentTimellyLoader from "../ParentTimellyLoader";
import { applyStudentLeave, fetchLeaveApprovalAuthority, fetchMyStudentLeaves } from "@/lib/api/studentLeaves";
import { useParentT, type MsgKey } from "@/app/_components/i18n/parent/ParentI18n";

/** Values are what the API stores; labels are translated. */
const LEAVE_TYPES: { value: string; key: MsgKey; icon: LucideIcon; tint: string }[] = [
  { value: "SICK", key: "lv.type.SICK", icon: Thermometer, tint: "text-red-600 dark:text-red-400 bg-red-500/10" },
  { value: "CASUAL", key: "lv.type.CASUAL", icon: Sun, tint: "text-amber-600 dark:text-amber-300 bg-amber-500/10" },
  { value: "UNPAID", key: "lv.type.UNPAID", icon: AlertTriangle, tint: "text-orange-600 dark:text-orange-300 bg-orange-500/10" },
  { value: "PAID", key: "lv.type.PAID", icon: Briefcase, tint: "text-sky-600 dark:text-sky-300 bg-sky-500/10" },
];

type LeaveRecord = {
  id: string;
  leaveType: string;
  reason: string | null;
  fromDate: string;
  toDate: string;
  status: string;
  remarks: string | null;
  createdAt: string;
};

type ApprovalAuthority = { teacherName: string; photoUrl: string; className: string; section: string };

const STATUS: Record<string, { tone: Tone; key: MsgKey; icon: LucideIcon }> = {
  APPROVED: { tone: "green", key: "lv.st.APPROVED", icon: CheckCircle2 },
  CONDITIONALLY_APPROVED: { tone: "green", key: "lv.st.CONDITIONALLY_APPROVED", icon: CheckCircle2 },
  REJECTED: { tone: "red", key: "lv.st.REJECTED", icon: XCircle },
  PENDING: { tone: "gold", key: "lv.st.PENDING", icon: Clock },
};

function isoDay(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dayCount(from: string, to: string) {
  if (!from || !to) return 0;
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

export default function ParentLeavesTab() {
  const { t, locale } = useParentT();
  const [activeTab, setActiveTab] = useState<"NEW" | "HISTORY">("NEW");
  const [formData, setFormData] = useState({ leaveType: "SICK", startDate: "", endDate: "", reason: "" });
  const [myLeaves, setMyLeaves] = useState<LeaveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approvalAuthority, setApprovalAuthority] = useState<ApprovalAuthority | null>(null);
  const [approvalAuthorityLoaded, setApprovalAuthorityLoaded] = useState(false);

  const fmt = (d: string) => new Date(d).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

  const fetchMyLeaves = useCallback(async () => {
    try {
      const { ok, data } = await fetchMyStudentLeaves();
      setMyLeaves(ok && Array.isArray(data) ? data : []);
    } catch {
      setMyLeaves([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchApprovalAuthority = useCallback(async () => {
    try {
      const { ok, data } = await fetchLeaveApprovalAuthority();
      if (ok && data && (data.teacherId != null || data.teacherName != null)) {
        setApprovalAuthority({
          teacherName: data.teacherName ?? "",
          photoUrl: data.photoUrl ?? "",
          className: data.className ?? "-",
          section: data.section ?? "",
        });
      } else {
        setApprovalAuthority(null);
      }
    } catch {
      setApprovalAuthority(null);
    } finally {
      setApprovalAuthorityLoaded(true);
    }
  }, []);

  useEffect(() => {
    fetchMyLeaves();
    fetchApprovalAuthority();
  }, [fetchMyLeaves, fetchApprovalAuthority]);

  const days = dayCount(formData.startDate, formData.endDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.startDate || !formData.endDate || !formData.reason.trim()) {
      setError(t("lv.err.missing"));
      return;
    }
    if (formData.endDate < formData.startDate) {
      setError(t("lv.err.order"));
      return;
    }
    setError(null);
    setSubmitLoading(true);
    try {
      const { ok, data } = await applyStudentLeave({
        leaveType: formData.leaveType,
        fromDate: formData.startDate,
        toDate: formData.endDate,
        reason: formData.reason.trim(),
      });
      if (!ok) {
        console.error("Leave submit failed:", data?.message);
        setError(t("lv.err.failed"));
        return;
      }
      const leave = data?.leave;
      if (leave) {
        setMyLeaves((prev) => [
          {
            id: String(leave.id ?? ""),
            leaveType: String(leave.leaveType ?? formData.leaveType),
            reason: leave.reason ?? formData.reason.trim(),
            fromDate: typeof leave.fromDate === "string" ? leave.fromDate : formData.startDate,
            toDate: typeof leave.toDate === "string" ? leave.toDate : formData.endDate,
            status: String(leave.status ?? "PENDING"),
            remarks: leave.remarks ?? null,
            createdAt: typeof leave.createdAt === "string" ? leave.createdAt : new Date().toISOString(),
          },
          ...prev,
        ]);
      }
      setFormData({ leaveType: "SICK", startDate: "", endDate: "", reason: "" });
      setActiveTab("HISTORY");
      void fetchMyLeaves();
    } catch {
      setError(t("common.loadFailed"));
    } finally {
      setSubmitLoading(false);
    }
  };

  const approved = myLeaves.filter((l) => l.status === "APPROVED" || l.status === "CONDITIONALLY_APPROVED").length;
  const pending = myLeaves.filter((l) => l.status === "PENDING").length;
  const rejected = myLeaves.filter((l) => l.status === "REJECTED").length;

  return (
    <DiaryPage>
      <DiaryHeader eyebrow={t("common.yourChild")} title={t("nav.leave")} description={t("lv.desc")} />

      <StatSheet phoneCols={2}>
        <Stat label={t("lv.kpi.approved")} value={approved} icon={CheckCircle2} tone="green" />
        <Stat label={t("lv.kpi.pending")} value={pending} icon={Clock} tone="gold" />
        <Stat label={t("lv.kpi.rejected")} value={rejected} icon={XCircle} tone="red" />
        <Stat label={t("lv.kpi.total")} value={myLeaves.length} icon={CalendarClock} tone="navy" />
      </StatSheet>

      <Segmented
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: "NEW", label: t("lv.tab.new") },
          { value: "HISTORY", label: t("lv.tab.history") },
        ]}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
        <div className="lg:col-span-2">
          {activeTab === "NEW" ? (
            <Sheet title={t("lv.tab.new")} icon={Send}>
              <form className="space-y-6" onSubmit={handleSubmit} noValidate>
                {error && <Alert tone="error">{error}</Alert>}

                {/* Leave type — big icon tiles */}
                <fieldset>
                  <legend className={fieldLabelClass}>{t("lv.f.type")}</legend>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {LEAVE_TYPES.map((lt) => {
                      const active = formData.leaveType === lt.value;
                      const Icon = lt.icon;
                      return (
                        <button
                          key={lt.value}
                          type="button"
                          onClick={() => setFormData({ ...formData, leaveType: lt.value })}
                          aria-pressed={active}
                          className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-center transition ${
                            active ? "border-primary bg-primary/5 ring-2 ring-primary/30" : "border-line bg-surface hover:bg-elev-2"
                          }`}
                        >
                          <span className={`flex h-11 w-11 items-center justify-center rounded-full ${lt.tint}`}>
                            <Icon size={22} />
                          </span>
                          <span className="text-[13px] font-semibold leading-tight text-fg">{t(lt.key)}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Dates */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className={fieldLabelClass}>{t("lv.f.from")}</span>
                    <input
                      type="date"
                      className={fieldClass}
                      value={formData.startDate}
                      onChange={(e) =>
                        setFormData((f) => ({
                          ...f,
                          startDate: e.target.value,
                          endDate: !f.endDate || f.endDate < e.target.value ? e.target.value : f.endDate,
                        }))
                      }
                    />
                  </label>
                  <label className="block">
                    <span className={fieldLabelClass}>{t("lv.f.to")}</span>
                    <input
                      type="date"
                      className={fieldClass}
                      min={formData.startDate || undefined}
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    />
                  </label>
                </div>
                <div className="-mt-2 flex flex-wrap items-center gap-2">
                  {[
                    { label: t("common.today"), from: isoDay(0), to: isoDay(0) },
                    { label: t("lv.tomorrow"), from: isoDay(1), to: isoDay(1) },
                  ].map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => setFormData({ ...formData, startDate: q.from, endDate: q.to })}
                      className={btnClass("secondary", "sm")}
                    >
                      {q.label}
                    </button>
                  ))}
                  {days > 0 && (
                    <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-fg">
                      <CalendarCheck size={16} className="text-primary" />
                      {t(days === 1 ? "common.dayCount" : "common.daysCount", { n: days })}
                    </span>
                  )}
                </div>

                <label className="block">
                  <span className={fieldLabelClass}>{t("lv.f.reason")}</span>
                  <textarea
                    placeholder={t("lv.f.reasonPh")}
                    className={`${fieldClass} h-32 resize-none py-3`}
                    value={formData.reason}
                    onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  />
                </label>

                <button type="submit" disabled={submitLoading} className={`${btnClass("primary")} h-12 w-full text-[15px] sm:w-auto sm:px-8`}>
                  {submitLoading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                  {submitLoading ? t("lv.sending") : t("lv.send")}
                </button>
              </form>
            </Sheet>
          ) : (
            <Sheet title={t("lv.tab.history")} icon={CalendarClock} bodyClassName="">
              {loading ? (
                <div className="p-5">
                  <ParentTimellyLoader preset="leave" compact className="w-full" />
                </div>
              ) : myLeaves.length === 0 ? (
                <EmptyState icon={CalendarClock} title={t("lv.emptyTitle")} description={t("lv.emptyDesc")} />
              ) : (
                <ul className="divide-y divide-line-subtle">
                  {myLeaves.map((leave) => {
                    const st = STATUS[leave.status] ?? STATUS.PENDING;
                    const type = LEAVE_TYPES.find((x) => x.value === leave.leaveType);
                    const TypeIcon = type?.icon ?? CalendarClock;
                    const n = dayCount(leave.fromDate.slice(0, 10), leave.toDate.slice(0, 10));
                    return (
                      <li key={leave.id} className="flex gap-3 px-4 py-4 sm:gap-4 sm:px-6">
                        <CalendarLeaf date={new Date(leave.fromDate)} locale={locale} muted={leave.status !== "PENDING"} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="flex items-center gap-2 text-[15px] font-semibold text-fg">
                              <TypeIcon size={16} className="text-fg-subtle" aria-hidden />
                              {type ? t(type.key) : leave.leaveType}
                            </p>
                            {leave.status === "APPROVED" ? (
                              <Stamp tone="green">{t(st.key)}</Stamp>
                            ) : (
                              <Badge tone={st.tone} dot>
                                {t(st.key)}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-fg-subtle">
                            {fmt(leave.fromDate)}
                            {leave.toDate.slice(0, 10) !== leave.fromDate.slice(0, 10) && <> – {fmt(leave.toDate)}</>}
                            {n > 0 && <> · {t(n === 1 ? "common.dayCount" : "common.daysCount", { n })}</>}
                          </p>
                          {leave.reason && <p className="mt-2 whitespace-pre-line text-sm text-fg-muted">{leave.reason}</p>}
                          {leave.remarks && (
                            <div className="mt-2.5 rounded-lg bg-well px-3 py-2 text-sm">
                              <p className="text-[11px] font-medium text-fg-subtle">{t("lv.remarks")}</p>
                              <p className="text-fg">{leave.remarks}</p>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Sheet>
          )}
        </div>

        <div className="space-y-6 lg:space-y-8">
          <Sheet title={t("lv.approver")} icon={UserRound}>
            {!approvalAuthorityLoaded ? (
              <ParentTimellyLoader preset="leave" compact className="w-full" />
            ) : approvalAuthority ? (
              <div className="flex items-center gap-3.5">
                <InitialsAvatar name={approvalAuthority.teacherName || t("lv.classTeacher")} src={approvalAuthority.photoUrl} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-fg">{approvalAuthority.teacherName || t("lv.classTeacher")}</p>
                  <p className="text-xs text-fg-subtle">
                    {t("lv.classTeacher")} ·{" "}
                    {t("common.class", { c: `${approvalAuthority.className}${approvalAuthority.section ? `-${approvalAuthority.section}` : ""}` })}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-fg-subtle">{t("lv.noApprover")}</p>
            )}
          </Sheet>

          <Alert tone="warning">
            <span className="flex items-start gap-2">
              <Info size={16} className="mt-0.5 shrink-0" />
              <span>{t("lv.note")}</span>
            </span>
          </Alert>
        </div>
      </div>
    </DiaryPage>
  );
}
