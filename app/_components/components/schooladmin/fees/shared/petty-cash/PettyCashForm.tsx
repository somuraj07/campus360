import { Segmented, btnClass, fieldClass, fieldLabelClass } from "../../../../common/ui";
import { HEAD_OF_ACCOUNT_OPTIONS, type FormState } from "./pettyCashTypes";

export function PettyCashForm({
  form,
  onFormChange,
  saving,
  editingId,
  onSubmit,
  onResetForm,
}: {
  form: FormState;
  onFormChange: (updater: (prev: FormState) => FormState) => void;
  saving: boolean;
  editingId: string | null;
  onSubmit: () => void;
  onResetForm: () => void;
}) {
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <label className="block">
        <span className={fieldLabelClass}>Head of account</span>
        <select
          value={form.headOfAccount}
          onChange={(e) => onFormChange((prev) => ({ ...prev, headOfAccount: e.target.value }))}
          className={fieldClass}
        >
          <option value="">Select head</option>
          {HEAD_OF_ACCOUNT_OPTIONS.map((head) => (
            <option key={head} value={head}>
              {head}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={fieldLabelClass}>Amount (₹)</span>
          <input
            type="number"
            inputMode="decimal"
            value={form.amount}
            onChange={(e) => onFormChange((prev) => ({ ...prev, amount: e.target.value }))}
            className={`${fieldClass} tabular-nums`}
            placeholder="0"
          />
        </label>
        <label className="block">
          <span className={fieldLabelClass}>Date</span>
          <input
            type="date"
            value={form.expenseDate}
            onChange={(e) => onFormChange((prev) => ({ ...prev, expenseDate: e.target.value }))}
            className={fieldClass}
          />
        </label>
      </div>
      <div>
        <span className={fieldLabelClass}>Voucher type</span>
        <Segmented<"CASH" | "ONLINE">
          value={form.paymentType}
          onChange={(v) => onFormChange((prev) => ({ ...prev, paymentType: v }))}
          options={[
            { value: "CASH", label: "Cash" },
            { value: "ONLINE", label: "Online" },
          ]}
          className="w-full [&>button]:flex-1"
        />
      </div>
      <label className="block">
        <span className="mb-1.5 flex items-baseline justify-between">
          <span className="text-[13px] font-medium text-fg">
            Description <span className="font-normal text-fg-subtle">(optional)</span>
          </span>
          <span className="text-[11px] text-fg-faint tabular-nums">{form.description.length}/1000</span>
        </span>
        <textarea
          value={form.description}
          onChange={(e) => onFormChange((prev) => ({ ...prev, description: e.target.value }))}
          className={`${fieldClass} h-auto min-h-[110px] py-2.5`}
          placeholder="Notes, vendor or purpose"
          maxLength={1000}
          rows={4}
        />
      </label>

      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={saving} className={`${btnClass("primary")} flex-1`}>
          {saving ? "Saving…" : editingId ? "Update expense" : "Add expense"}
        </button>
        {editingId ? (
          <button type="button" onClick={onResetForm} className={btnClass("secondary")}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
