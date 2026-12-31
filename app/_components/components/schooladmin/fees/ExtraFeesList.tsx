"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ListChecks, Pencil, Trash2 } from "lucide-react";
import { Badge, EmptyState, Panel, SearchBox, btnClass, fieldClass } from "../../common/ui";
import type { ExtraFee } from "./types";
import { schoolAdminStudentDetailsFeesUrl } from "./studentDetailsNav";
import InlinePagination from "../schooladmincomponents/InlinePagination";
import { deleteExtraFee, patchExtraFee } from "@/lib/api/hostelMessFees";

const PAGE_SIZE = 15;

interface ExtraFeesListProps {
  extraFees: ExtraFee[];
  classes: Array<{ id: string; name: string; section: string | null }>;
  students: Array<{ id: string; user: { name: string | null }; admissionNumber: string }>;
  onSuccess: () => void;
}

function residencyLabel(scope: string | null | undefined): string {
  const s = (scope ?? "ALL").toUpperCase();
  if (s === "HOSTELLER") return "Hostel only";
  if (s === "DAY_SCHOLAR") return "Day scholars only";
  return "All students";
}

function targetLabel(
  ef: ExtraFee,
  classes: Array<{ id: string; name: string; section: string | null }>,
  students: Array<{ id: string; user: { name: string | null }; admissionNumber: string }>
) {
  if (ef.targetType === "SCHOOL") return "Entire School";
  if (ef.targetType === "CLASS" && ef.targetClassId) {
    const c = classes.find((x) => x.id === ef.targetClassId);
    return c ? `Class ${c.name}${c.section ? `-${c.section}` : ""}` : "Class";
  }
  if (ef.targetType === "SECTION" && ef.targetClassId && ef.targetSection) {
    const c = classes.find((x) => x.id === ef.targetClassId);
    return c ? `Section ${c.name}-${ef.targetSection}` : "Section";
  }
  if (ef.targetType === "STUDENT" && ef.targetStudentId) {
    const s = students.find((x) => x.id === ef.targetStudentId);
    return s ? s.user?.name || s.admissionNumber : "Student";
  }
  return "-";
}

export default function ExtraFeesList({
  extraFees,
  classes,
  students,
  onSuccess,
}: ExtraFeesListProps) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editSplitIntoTwoInstallments, setEditSplitIntoTwoInstallments] = useState(false);

  const startEdit = (ef: ExtraFee) => {
    setEditingId(ef.id);
    setEditName(ef.name);
    setEditAmount(String(ef.amount));
    setEditSplitIntoTwoInstallments(Boolean(ef.splitIntoTwoInstallments));
  };

  const handleUpdate = async () => {
    if (!editingId || !editName.trim() || !editAmount || Number(editAmount) <= 0)
      return;
    try {
      const { ok, data } = await patchExtraFee(editingId, {
        name: editName.trim(),
        amount: Number(editAmount),
        ...(editSplitIntoTwoInstallments
          ? { combinedInstallmentTotal: Number(editAmount) }
          : {}),
        splitIntoTwoInstallments: editSplitIntoTwoInstallments,
      });
      if (!ok) {
        alert(data.message || "Failed to update");
        return;
      }
      setEditingId(null);
      onSuccess();
    } catch (e) {
      console.error(e);
      alert("Failed to update");
    }
  };

  const handleDelete = async (ef: ExtraFee) => {
    if (!confirm(`Do you really want to delete "${ef.name}"? Student amounts will be recalculated. This action cannot be undone.`))
      return;
    try {
      const { ok, data } = await deleteExtraFee(ef.id);
      if (!ok) {
        alert(data.message || "Failed to delete");
        return;
      }
      setEditingId(null);
      onSuccess();
    } catch (e) {
      console.error(e);
      alert("Failed to delete");
    }
  };

  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      q
        ? extraFees.filter(
            (ef) =>
              ef.name.toLowerCase().includes(q) || targetLabel(ef, classes, students).toLowerCase().includes(q)
          )
        : extraFees,
    [extraFees, q, classes, students]
  );

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageRows = useMemo(() => visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [visible, page]);

  useEffect(() => {
    setPage(1);
  }, [extraFees.length, q]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const isStudentTarget = (ef: ExtraFee) => ef.targetType === "STUDENT" && Boolean(ef.targetStudentId);
  const appliesTo = (ef: ExtraFee) =>
    isStudentTarget(ef) ? (
      <button
        type="button"
        className="text-left text-fg underline-offset-2 hover:text-primary hover:underline"
        title="Open student fee details"
        onMouseEnter={() => router.prefetch(schoolAdminStudentDetailsFeesUrl(ef.targetStudentId!))}
        onClick={() => router.push(schoolAdminStudentDetailsFeesUrl(ef.targetStudentId!))}
      >
        {targetLabel(ef, classes, students)}
      </button>
    ) : (
      <span>{targetLabel(ef, classes, students)}</span>
    );

  const nameCell = (ef: ExtraFee) =>
    editingId === ef.id ? (
      <div className="flex flex-col gap-2">
        <input
          type="text"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          aria-label="Fee name"
          className={`${fieldClass} h-9`}
        />
        <label className="flex cursor-pointer items-center gap-2 text-xs text-fg-muted">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 rounded border-line-strong accent-primary"
            checked={editSplitIntoTwoInstallments}
            onChange={(e) => setEditSplitIntoTwoInstallments(e.target.checked)}
          />
          Two installments (50/50)
        </label>
      </div>
    ) : (
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-fg">{ef.name}</span>
        {ef.splitIntoTwoInstallments ? <Badge tone="sky">2 installments</Badge> : null}
      </div>
    );

  const amountCell = (ef: ExtraFee) =>
    editingId === ef.id ? (
      <input
        type="number"
        value={editAmount}
        onChange={(e) => setEditAmount(e.target.value)}
        aria-label="Amount"
        className={`${fieldClass} h-9 w-28 text-right tabular-nums`}
      />
    ) : (
      <span className="font-semibold text-fg tabular-nums">₹{ef.amount.toLocaleString("en-IN")}</span>
    );

  const actions = (ef: ExtraFee) =>
    editingId === ef.id ? (
      <div className="flex justify-end gap-1.5">
        <button type="button" onClick={() => setEditingId(null)} className={btnClass("ghost", "sm")}>
          Cancel
        </button>
        <button type="button" onClick={handleUpdate} className={btnClass("primary", "sm")}>
          Save
        </button>
      </div>
    ) : (
      <div className="flex justify-end gap-0.5">
        <button type="button" onClick={() => startEdit(ef)} className={ROW_BTN} title="Edit" aria-label={`Edit ${ef.name}`}>
          <Pencil size={15} />
        </button>
        <button
          type="button"
          onClick={() => handleDelete(ef)}
          className={`${ROW_BTN} hover:!bg-red-500/10 hover:!text-red-600`}
          title="Delete"
          aria-label={`Delete ${ef.name}`}
        >
          <Trash2 size={15} />
        </button>
      </div>
    );

  return (
    <Panel
      title="Extra fees"
      description={
        q
          ? `${visible.length.toLocaleString("en-IN")} of ${extraFees.length.toLocaleString("en-IN")} match`
          : `${extraFees.length.toLocaleString("en-IN")} charged`
      }
      icon={ListChecks}
      bodyClassName="p-0"
      actions={
        extraFees.length > 0 ? (
          <SearchBox value={query} onChange={setQuery} placeholder="Search name, class or student" className="w-full sm:w-72" />
        ) : undefined
      }
    >
      {extraFees.length === 0 ? (
        <EmptyState icon={ListChecks} title="No extra fees yet" description="Extra fees you charge from Add Extra Fees will be listed here." />
      ) : visible.length === 0 ? (
        <EmptyState icon={ListChecks} title="No matches" description="Try a different search." />
      ) : (
        <>
          {/* Mobile */}
          <ul className="divide-y divide-line-subtle sm:hidden">
            {pageRows.map((ef) => (
              <li key={ef.id} className="space-y-2 px-5 py-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">{nameCell(ef)}</div>
                  <div className="shrink-0">{amountCell(ef)}</div>
                </div>
                <div className="text-xs text-fg-muted">
                  {appliesTo(ef)} · {residencyLabel(ef.residencyScope)}
                </div>
                {actions(ef)}
              </li>
            ))}
          </ul>

          {/* Desktop */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                <tr>
                  <th className="px-5 py-2.5">Name</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5">Applies to</th>
                  <th className="px-3 py-2.5">Residency</th>
                  <th className="px-5 py-2.5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {pageRows.map((ef) => (
                  <tr key={ef.id} className="align-middle transition-colors hover:bg-elev-2">
                    <td className="px-5 py-3">{nameCell(ef)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">{amountCell(ef)}</td>
                    <td className="px-3 py-3 text-fg-muted">{appliesTo(ef)}</td>
                    <td className="px-3 py-3 text-fg-muted">{residencyLabel(ef.residencyScope)}</td>
                    <td className="px-5 py-3">{actions(ef)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 ? (
            <div className="border-t border-line px-5 py-3">
              <InlinePagination page={page} totalPages={totalPages} onChange={setPage} />
            </div>
          ) : null}
        </>
      )}
    </Panel>
  );
}

const ROW_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-3 hover:text-fg";
