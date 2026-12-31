"use client";

import { useCallback, useEffect, useState } from "react";
import { BookmarkPlus, Pencil, Plus, Trash2 } from "lucide-react";
import { invalidateAssignCatalogCache } from "@/lib/fees/assignFeeCatalogCache";
import {
  createExtraFeeHeadTemplate,
  deleteExtraFeeHeadTemplate,
  fetchExtraFeeHeadTemplates,
  updateExtraFeeHeadTemplate,
} from "@/lib/api/extraFeeHeadTemplates";
import { Badge, EmptyState, LoadingBlock, Panel, btnClass, fieldClass, fieldLabelClass } from "../../common/ui";

const inputClass = fieldClass;

const labelClass = fieldLabelClass;

type Template = { id: string; name: string; amount: number; splitIntoTwoInstallments: boolean };

function sanitizeMoneyInput(raw: string): string {
  if (!raw) return "";
  const cleaned = raw.replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  if (dot === -1) return cleaned;
  const intPart = cleaned.slice(0, dot).replace(/\D/g, "");
  const frac = cleaned.slice(dot + 1).replace(/\D/g, "").slice(0, 2);
  return frac.length > 0 ? `${intPart}.${frac}` : `${intPart}.`;
}

export default function ExtraFeeHeadTemplatesPanel({ onSuccess }: { onSuccess?: () => void }) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newSplitIntoTwoInstallments, setNewSplitIntoTwoInstallments] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editSplitIntoTwoInstallments, setEditSplitIntoTwoInstallments] = useState(false);
  const [rowSavingId, setRowSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await fetchExtraFeeHeadTemplates();
      if (!ok) throw new Error(typeof data.message === "string" ? data.message : "Failed to load heads");
      const list = Array.isArray(data.templates) ? data.templates : [];
      setTemplates(
        list
          .map((x: { id?: string; name?: string; amount?: number; splitIntoTwoInstallments?: boolean }) => ({
            id: String(x.id ?? ""),
            name: String(x.name ?? "").trim(),
            amount: Number(x.amount),
            splitIntoTwoInstallments: Boolean(x.splitIntoTwoInstallments),
          }))
          .filter((x: Template) => x.id && x.name && Number.isFinite(x.amount) && x.amount > 0)
      );
    } catch (e) {
      console.error(e);
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addHead = async () => {
    const name = newName.trim();
    const amt = Number(newAmount);
    if (!name || !Number.isFinite(amt) || amt <= 0) {
      alert("Enter a head title and a valid amount (₹).");
      return;
    }
    setAdding(true);
    try {
      const { ok, data } = await createExtraFeeHeadTemplate({
        name,
        amount: amt,
        splitIntoTwoInstallments: newSplitIntoTwoInstallments,
      });
      if (!ok) {
        alert(data.message || "Could not save head");
        return;
      }
      setNewName("");
      setNewAmount("");
      setNewSplitIntoTwoInstallments(false);
      invalidateAssignCatalogCache();
      await load();
      onSuccess?.();
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (t: Template) => {
    setEditingId(t.id);
    setEditName(t.name);
    setEditAmount(String(t.amount));
    setEditSplitIntoTwoInstallments(t.splitIntoTwoInstallments);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditAmount("");
    setEditSplitIntoTwoInstallments(false);
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const name = editName.trim();
    const amt = Number(editAmount);
    if (!name || !Number.isFinite(amt) || amt <= 0) {
      alert("Enter a valid title and amount.");
      return;
    }
    setRowSavingId(editingId);
    try {
      const { ok, data } = await updateExtraFeeHeadTemplate(editingId, {
        name,
        amount: amt,
        splitIntoTwoInstallments: editSplitIntoTwoInstallments,
      });
      if (!ok) {
        alert(data.message || "Could not update head");
        return;
      }
      invalidateAssignCatalogCache();
      cancelEdit();
      await load();
      onSuccess?.();
    } finally {
      setRowSavingId(null);
    }
  };

  const remove = async (id: string) => {
    if (
      !confirm(
        "Remove this saved fee head? It will disappear from the admission catalog until you create it again."
      )
    ) {
      return;
    }
    setDeletingId(id);
    try {
      const { ok, data } = await deleteExtraFeeHeadTemplate(id);
      if (!ok) {
        alert(data.message || "Could not delete");
        return;
      }
      if (editingId === id) cancelEdit();
      invalidateAssignCatalogCache();
      await load();
      onSuccess?.();
    } finally {
      setDeletingId(null);
    }
  };

  const splitCheckbox = (checked: boolean, onChange: (v: boolean) => void, idPrefix: string) => (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-xs text-fg-muted md:col-span-full">
      <input
        id={`${idPrefix}-split-2`}
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong accent-primary"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="font-medium text-fg">Two installments (50% + 50%)</span>
        <span className="mt-0.5 block text-[11px] text-fg-subtle">
          When assigned to a student, show as 1st and 2nd installment on the fee breakdown (same idea as hostel).
        </span>
      </span>
    </label>
  );

  return (
    <Panel
      title="Saved fee heads"
      description="Reusable title + amount pairs. Nobody is charged until you assign a head from Student Details → Fees → Assign from catalog (or Admission → Assign Fees)."
      icon={BookmarkPlus}
      bodyClassName="p-0"
    >
      {loading ? (
        <LoadingBlock label="Loading saved heads…" />
      ) : templates.length === 0 ? (
        <EmptyState icon={BookmarkPlus} title="No saved heads yet" description="Add your first one below." />
      ) : (
        <ul className="max-h-80 divide-y divide-line-subtle overflow-y-auto">
          {templates.map((t) => (
            <li key={t.id} className="px-5 py-3 text-sm">
              {editingId === t.id ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:items-end">
                  <label className="block">
                    <span className={labelClass}>Head title</span>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className={inputClass}
                      placeholder="e.g. Books / Sports"
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Amount (₹)</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={editAmount}
                      onChange={(e) => setEditAmount(sanitizeMoneyInput(e.target.value))}
                      className={`${inputClass} tabular-nums`}
                      placeholder="0.00"
                    />
                  </label>
                  {splitCheckbox(editSplitIntoTwoInstallments, setEditSplitIntoTwoInstallments, `edit-${t.id}`)}
                  <div className="flex flex-wrap gap-2 md:col-span-2">
                    <button
                      type="button"
                      onClick={() => void saveEdit()}
                      disabled={rowSavingId === t.id}
                      className={btnClass("primary", "sm")}
                    >
                      {rowSavingId === t.id ? "Saving…" : "Save"}
                    </button>
                    <button type="button" onClick={cancelEdit} className={btnClass("ghost", "sm")}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium text-fg">{t.name}</span>
                    <span className="font-semibold text-fg tabular-nums">₹{t.amount.toLocaleString("en-IN")}</span>
                    {t.splitIntoTwoInstallments ? <Badge tone="sky">2 installments</Badge> : null}
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      type="button"
                      onClick={() => startEdit(t)}
                      className={ROW_BTN}
                      title="Edit"
                      aria-label={`Edit ${t.name}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(t.id)}
                      disabled={deletingId === t.id}
                      className={`${ROW_BTN} hover:!bg-red-500/10 hover:!text-red-600`}
                      title="Delete"
                      aria-label={`Delete ${t.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <form
        className="grid grid-cols-1 gap-3 border-t border-line bg-surface/50 px-5 py-4 md:grid-cols-[minmax(0,1fr)_180px_auto] md:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void addHead();
        }}
      >
        <label className="block">
          <span className={labelClass}>New head title</span>
          <input
            id="new-fee-head-title"
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className={inputClass}
            placeholder="e.g. Transport / Lab / Uniform"
          />
        </label>
        <label className="block">
          <span className={labelClass}>Amount (₹)</span>
          <input
            id="new-fee-head-amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={newAmount}
            onChange={(e) => setNewAmount(sanitizeMoneyInput(e.target.value))}
            className={`${inputClass} tabular-nums`}
            placeholder="0.00"
          />
        </label>
        <button type="submit" disabled={adding} className={`${btnClass("primary")} h-11`}>
          <Plus size={16} />
          {adding ? "Saving…" : "Add head"}
        </button>
        {splitCheckbox(newSplitIntoTwoInstallments, setNewSplitIntoTwoInstallments, "new")}
      </form>
    </Panel>
  );
}

const ROW_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-2 hover:text-fg disabled:opacity-40";
