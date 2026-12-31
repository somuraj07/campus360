import { Plus, Trash2 } from "lucide-react";
import SelectInput from "../../../../common/SelectInput";
import { btnClass, fieldClass } from "../../../../common/ui";
import type { Class } from "../../types";

export function FeeStructureEditor({
  editingId,
  classes,
  structureClassId,
  setStructureClassId,
  components,
  setComponents,
  saving,
  deleting,
  onSave,
  onCancel,
  onDelete,
}: {
  editingId: string;
  classes: Class[];
  structureClassId: string;
  setStructureClassId: (v: string) => void;
  components: Array<{ name: string; amount: number }>;
  setComponents: (next: Array<{ name: string; amount: number }>) => void;
  saving: boolean;
  deleting: boolean;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const total = components.reduce((a, c) => a + (Number(c.amount) || 0), 0);
  const isNew = editingId === "new";
  const classLabel = (c: Class) => `${c.name}${c.section ? `-${c.section}` : ""}`;
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-elev-1">
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-fg">{isNew ? "New class structure" : "Edit class structure"}</h2>
          <p className="mt-0.5 text-xs text-fg-subtle">Fee heads and amounts for this class</p>
        </div>
        <div className="w-full sm:w-64">
          <SelectInput
            value={structureClassId}
            onChange={setStructureClassId}
            disabled={!isNew}
            options={[
              ...(isNew ? [{ label: "Select class", value: "" }] : []),
              ...classes.map((c) => ({ label: `Class ${classLabel(c)}`, value: c.id })),
            ]}
          />
        </div>
      </div>

      <div className="px-5 py-4">
        <div className="hidden grid-cols-[minmax(0,1fr)_160px_36px] gap-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle sm:grid">
          <span>Fee head</span>
          <span className="text-right">Amount (₹)</span>
          <span />
        </div>
        <ul className="space-y-2">
          {components.map((c, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_120px_36px] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_160px_36px]">
              <input
                type="text"
                value={c.name}
                onChange={(e) => {
                  const n = [...components];
                  n[i] = { ...n[i], name: e.target.value };
                  setComponents(n);
                }}
                placeholder="e.g. Tuition fee"
                aria-label={`Fee head ${i + 1} name`}
                className={`${fieldClass} h-10`}
              />
              <input
                type="number"
                value={c.amount}
                onChange={(e) => {
                  const n = [...components];
                  n[i] = { ...n[i], amount: Number(e.target.value) };
                  setComponents(n);
                }}
                aria-label={`Fee head ${i + 1} amount`}
                className={`${fieldClass} h-10 text-right tabular-nums`}
              />
              <button
                type="button"
                onClick={() => setComponents(components.filter((_, idx) => idx !== i))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-red-500/10 hover:text-red-600"
                title="Remove head"
                aria-label={`Remove fee head ${i + 1}`}
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setComponents([...components, { name: "", amount: 0 }])}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-primary hover:bg-primary/10"
        >
          <Plus size={15} />
          Add fee head
        </button>

        <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-sm text-fg-subtle">Class total</span>
          <span className="text-2xl font-semibold tracking-tight text-fg tabular-nums">₹{total.toLocaleString("en-IN")}</span>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-line bg-surface/50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        {!isNew ? (
          <button type="button" onClick={onDelete} disabled={saving || deleting} className={btnClass("dangerSoft")}>
            {deleting ? "Deleting…" : "Delete structure"}
          </button>
        ) : (
          <span />
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button type="button" onClick={onCancel} className={btnClass("ghost")}>
            Cancel
          </button>
          <button type="button" onClick={onSave} disabled={saving} className={btnClass("primary")}>
            {saving ? "Saving…" : "Save structure"}
          </button>
        </div>
      </div>
    </section>
  );
}
