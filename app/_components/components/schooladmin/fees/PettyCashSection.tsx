"use client";

import { ChevronDown, Coins, Download, Pencil, Plus } from "lucide-react";
import { Panel, Segmented, btnClass, fieldClass } from "../../common/ui";
import { usePettyCashState, PettyCashForm, PettyCashTable, type FilterType } from "./shared/petty-cash";

export default function PettyCashSection() {
  const {
    loading,
    saving,
    editingId,
    form,
    setForm,
    exportOpen,
    setExportOpen,
    page,
    setPage,
    filterType,
    setFilterType,
    filterDay,
    setFilterDay,
    filterWeek,
    setFilterWeek,
    filterMonth,
    setFilterMonth,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    totalAmount,
    filteredExpenses,
    filteredTotalAmount,
    totalPages,
    paginatedExpenses,
    resetForm,
    submit,
    onEdit,
    onDelete,
    handleExport,
  } = usePettyCashState();

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
      <Panel
        title={editingId ? "Edit expense" : "Add expense"}
        description="Date, head of account, voucher type and amount"
        icon={editingId ? Pencil : Plus}
        className="xl:sticky xl:top-16"
      >
        <PettyCashForm
          form={form}
          onFormChange={setForm}
          saving={saving}
          editingId={editingId}
          onSubmit={() => void submit()}
          onResetForm={resetForm}
        />
      </Panel>

      <Panel
        title="Expenses"
        description={`${filteredExpenses.length.toLocaleString("en-IN")} record${filteredExpenses.length === 1 ? "" : "s"}`}
        icon={Coins}
        bodyClassName="p-0"
        actions={
          <div className="relative">
            <button type="button" onClick={() => setExportOpen((prev) => !prev)} className={btnClass("secondary", "sm")}>
              <Download size={14} />
              Export
              <ChevronDown size={14} />
            </button>
            {exportOpen ? (
              <div className="absolute right-0 z-20 mt-2 min-w-[160px] overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-pop">
                {(
                  [
                    ["pdf", "PDF"],
                    ["excel", "Excel"],
                    ["csv", "CSV"],
                  ] as const
                ).map(([fmt, label]) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => void handleExport(fmt)}
                    className="block w-full px-3 py-2 text-left text-sm text-fg hover:bg-elev-2"
                  >
                    Export as {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        }
      >
        {/* Totals */}
        <dl className="grid grid-cols-2 divide-x divide-line border-b border-line">
          <div className="px-5 py-4">
            <dt className="text-xs text-fg-subtle">Total for selected period</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight text-fg tabular-nums">
              ₹{filteredTotalAmount.toLocaleString("en-IN")}
            </dd>
          </div>
          <div className="px-5 py-4">
            <dt className="text-xs text-fg-subtle">All time</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight text-fg-muted tabular-nums">
              ₹{totalAmount.toLocaleString("en-IN")}
            </dd>
          </div>
        </dl>

        {/* Period filter */}
        <div className="flex flex-col gap-3 border-b border-line px-5 py-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Segmented<FilterType>
            value={filterType}
            onChange={setFilterType}
            options={[
              { value: "ALL", label: "All" },
              { value: "DAY", label: "Day" },
              { value: "WEEK", label: "Week" },
              { value: "MONTH", label: "Month" },
              { value: "RANGE", label: "Range" },
            ]}
          />
          {filterType === "DAY" ? (
            <input
              type="date"
              value={filterDay}
              onChange={(e) => setFilterDay(e.target.value)}
              aria-label="Day"
              className={`${fieldClass} h-10 sm:w-auto`}
            />
          ) : null}
          {filterType === "WEEK" ? (
            <input
              type="week"
              value={filterWeek}
              onChange={(e) => setFilterWeek(e.target.value)}
              aria-label="Week"
              className={`${fieldClass} h-10 sm:w-auto`}
            />
          ) : null}
          {filterType === "MONTH" ? (
            <input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              aria-label="Month"
              className={`${fieldClass} h-10 sm:w-auto`}
            />
          ) : null}
          {filterType === "RANGE" ? (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="From date"
                className={`${fieldClass} h-10 sm:w-auto`}
              />
              <span className="text-xs text-fg-subtle">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="To date"
                className={`${fieldClass} h-10 sm:w-auto`}
              />
            </div>
          ) : null}
        </div>

        <PettyCashTable
          loading={loading}
          filteredExpenses={filteredExpenses}
          paginatedExpenses={paginatedExpenses}
          onEdit={onEdit}
          onDelete={(row) => void onDelete(row)}
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </Panel>
    </div>
  );
}
