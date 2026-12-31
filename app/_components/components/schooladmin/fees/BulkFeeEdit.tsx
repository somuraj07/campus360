"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { fetchClassList } from "@/lib/api/classList";
import { formatRupee } from "@/lib/formatRupee";
import { Eye, Users } from "lucide-react";
import { BulkFeeHistory, BulkFeePlanTable, type HistoryRow, type Plan } from "./shared/bulk-fee-edit";
import {
  Alert,
  EmptyState,
  FormStep,
  LoadingBlock,
  SearchBox,
  btnClass,
  fieldClass,
  fieldLabelClass,
} from "../../common/ui";

type PickStudent = { id: string; admissionNumber: string; name: string; className: string; residency: string };
type ClassOption = { id: string; name: string; section: string | null };

const inputClass = fieldClass;
async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { message?: string } }> {
  const res = await fetch(url, { credentials: "include", cache: "no-store", ...init });
  const data = (await res.json().catch(() => ({}))) as T & { message?: string };
  return { ok: res.ok, data };
}

export default function BulkFeeEdit() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [classId, setClassId] = useState("");
  const [residency, setResidency] = useState("");
  const [students, setStudents] = useState<PickStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [maxPick, setMaxPick] = useState(500);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");

  const [headName, setHeadName] = useState("");
  const [amount, setAmount] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState<"preview" | "apply" | "undo" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);

  useEffect(() => {
    fetchClassList()
      .then(({ data }) => setClasses(Array.isArray(data.classes) ? (data.classes as ClassOption[]) : []))
      .catch(() => toast.error("Failed to load classes"));
  }, []);

  const loadHistory = useCallback(async () => {
    const { ok, data } = await api<{ edits: HistoryRow[] }>("/api/fees/bulk-set-head");
    if (ok) setHistory(data.edits ?? []);
  }, []);
  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    let active = true;
    setLoadingStudents(true);
    const params = new URLSearchParams();
    if (classId) params.set("classId", classId);
    if (residency) params.set("residency", residency);
    api<{ students: PickStudent[]; max: number }>(`/api/fees/bulk-set-head/students?${params}`)
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          toast.error(data.message || "Failed to load students");
          setStudents([]);
          return;
        }
        setStudents(data.students ?? []);
        setMaxPick(data.max ?? 500);
        setSelected(new Set());
        setPlan(null);
      })
      .finally(() => active && setLoadingStudents(false));
    return () => {
      active = false;
    };
  }, [classId, residency]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? students.filter((s) => `${s.name} ${s.admissionNumber}`.toLowerCase().includes(q)) : students;
  }, [students, search]);

  const toggle = (id: string) => {
    setPlan(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const selectAllVisible = () => {
    setPlan(null);
    setSelected(new Set(visible.slice(0, maxPick).map((s) => s.id)));
  };

  const amountNum = Number(amount);
  const canPreview =
    selected.size > 0 && selected.size <= maxPick && headName.trim().length > 0 && Number.isFinite(amountNum) && amountNum > 0;

  const body = (mode: "preview" | "apply") => ({
    mode,
    headName: headName.trim(),
    amount: amountNum,
    studentIds: [...selected],
    ...(mode === "apply" && plan ? { confirmCount: plan.willChange } : {}),
  });

  const preview = async () => {
    if (!canPreview || busy) return;
    setBusy("preview");
    setError(null);
    try {
      const { ok, data } = await api<{ plan: Plan }>("/api/fees/bulk-set-head", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body("preview")),
      });
      if (!ok) {
        setPlan(null);
        setError(data.message || "Preview failed");
        return;
      }
      setPlan(data.plan);
    } catch {
      setError("Preview failed. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const apply = async () => {
    if (!plan || plan.willChange === 0 || busy) return;
    const ok = window.confirm(
      `Set "${plan.headName}" to ₹${formatRupee(plan.amount)} for ${plan.willChange} student${plan.willChange === 1 ? "" : "s"}?\n\nTotal change in fees: ${plan.totalDelta >= 0 ? "+" : "-"}₹${formatRupee(Math.abs(plan.totalDelta))}. You can undo this afterwards.`
    );
    if (!ok) return;
    setBusy("apply");
    setError(null);
    try {
      const res = await api<{ changed: number; skipped: number }>("/api/fees/bulk-set-head", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body("apply")),
      });
      if (!res.ok) {
        setError(res.data.message || "Could not apply");
        return;
      }
      toast.success(`Updated ${res.data.changed} student${res.data.changed === 1 ? "" : "s"}.`);
      setPlan(null);
      setSelected(new Set());
      void loadHistory();
    } catch {
      setError("Could not apply. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const undo = async (row: HistoryRow) => {
    if (busy) return;
    if (!window.confirm(`Undo "${row.headName}" for ${row.studentCount} students? Their fees go back to what they were.`)) return;
    setBusy("undo");
    try {
      const res = await api<{ undone: number }>(`/api/fees/bulk-set-head/${encodeURIComponent(row.id)}/undo`, { method: "POST" });
      if (!res.ok) {
        toast.error(res.data.message || "Undo failed");
        return;
      }
      toast.success(`Undone for ${res.data.undone} students.`);
      void loadHistory();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <Alert tone="info">
        Sets one fee head (e.g. Hostel Fee or Transport) to the same amount for many students. Only this year&apos;s records
        change, you review every before/after first, and the whole edit can be undone. Students who already get a fee with
        that name from the school, class or section are skipped.
      </Alert>

      <FormStep step={1} title="What to set" description="The fee head and its full-year amount">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className={fieldLabelClass}>Fee head name</span>
            <input
              className={inputClass}
              value={headName}
              onChange={(e) => {
                setHeadName(e.target.value);
                setPlan(null);
              }}
              placeholder="e.g. Hostel Fee"
              maxLength={100}
            />
          </label>
          <label className="block">
            <span className={fieldLabelClass}>Amount for the year (₹)</span>
            <input
              className={`${inputClass} tabular-nums`}
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setPlan(null);
              }}
              placeholder="e.g. 71500"
            />
          </label>
          <label className="block">
            <span className={fieldLabelClass}>Class</span>
            <select className={inputClass} value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.section ? ` - ${c.section}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={fieldLabelClass}>Residency</span>
            <select className={inputClass} value={residency} onChange={(e) => setResidency(e.target.value)}>
              <option value="">Hostel and day scholars</option>
              <option value="HOSTELLER">Hostellers only</option>
              <option value="DAY_SCHOLAR">Day scholars only</option>
            </select>
          </label>
        </div>
      </FormStep>

      <FormStep step={2} title="Who" description={`Tick up to ${maxPick} students`}>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <SearchBox value={search} onChange={setSearch} placeholder="Search name or admission no." className="sm:w-72" />
          <button type="button" onClick={selectAllVisible} className={btnClass("secondary", "sm")}>
            Select shown
          </button>
          <button
            type="button"
            onClick={() => {
              setSelected(new Set());
              setPlan(null);
            }}
            className={btnClass("ghost", "sm")}
          >
            Clear
          </button>
          <span className={`text-xs sm:ml-auto ${selected.size > maxPick ? "font-medium text-red-700 dark:text-red-400" : "text-fg-subtle"}`}>
            <span className="font-semibold text-fg tabular-nums">{selected.size}</span> selected
            {selected.size > maxPick ? ` — over the ${maxPick} limit` : ""} · {students.length.toLocaleString("en-IN")} students
          </span>
        </div>
        <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-line">
          {loadingStudents ? (
            <LoadingBlock label="Loading students…" />
          ) : visible.length === 0 ? (
            <EmptyState icon={Users} title="No students found" description="Change the class, residency or search." />
          ) : (
            <ul className="divide-y divide-line-subtle text-sm">
              {visible.map((st) => {
                const on = selected.has(st.id);
                return (
                  <li key={st.id}>
                    <label
                      className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors ${on ? "bg-primary/[0.05]" : "hover:bg-elev-2"}`}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => toggle(st.id)}
                        className="h-4 w-4 shrink-0 rounded border-line-strong accent-primary"
                      />
                      <span className="min-w-0 flex-1 truncate font-medium text-fg">{st.name || "—"}</span>
                      <span className="font-mono text-xs text-fg-subtle">{st.admissionNumber}</span>
                      <span className="hidden w-24 truncate text-xs text-fg-muted sm:inline">{st.className}</span>
                      <span className="hidden w-24 truncate text-right text-xs text-fg-subtle md:inline">{st.residency}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </FormStep>

      <FormStep step={3} title="Review & apply" description="Check every student's before and after">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void preview()}
            disabled={!canPreview || busy !== null}
            className={btnClass(plan ? "secondary" : "primary")}
          >
            <Eye size={16} />
            {busy === "preview" ? "Checking…" : plan ? "Preview again" : "Preview changes"}
          </button>
          {!canPreview && !plan ? (
            <span className="text-xs text-fg-subtle">Fill in step 1 and pick students to preview.</span>
          ) : null}
        </div>
        {error ? (
          <div className="mt-3">
            <Alert tone="error">{error}</Alert>
          </div>
        ) : null}

        {plan ? (
          <div className="mt-4 space-y-4">
            <dl className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-line bg-surface px-4 py-3">
                <dt className="text-xs text-fg-subtle">Will change</dt>
                <dd className="mt-1 text-xl font-semibold text-fg tabular-nums">{plan.willChange}</dd>
              </div>
              <div className="rounded-xl border border-line bg-surface px-4 py-3">
                <dt className="text-xs text-fg-subtle">Skipped</dt>
                <dd className="mt-1 text-xl font-semibold text-fg-muted tabular-nums">{plan.skipped}</dd>
              </div>
              <div className="rounded-xl border border-line bg-surface px-4 py-3">
                <dt className="text-xs text-fg-subtle">Total change</dt>
                <dd className="mt-1 text-xl font-semibold text-fg tabular-nums">
                  {plan.totalDelta >= 0 ? "+" : "−"}₹{formatRupee(Math.abs(plan.totalDelta))}
                </dd>
              </div>
            </dl>
            <BulkFeePlanTable items={plan.items} />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void apply()}
                disabled={plan.willChange === 0 || busy !== null}
                className={btnClass("primary")}
              >
                {busy === "apply" ? "Applying…" : `Apply to ${plan.willChange} student${plan.willChange === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        ) : null}
      </FormStep>

      <BulkFeeHistory history={history} busy={busy !== null} onUndo={(h) => void undo(h)} />
    </div>
  );
}
