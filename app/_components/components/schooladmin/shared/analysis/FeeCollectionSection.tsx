import { BarChart3, IndianRupee, Download, Table2 } from "lucide-react";
import { Panel, SearchBox, btnClass } from "../../../common/ui";
import { SplitBar } from "../../../common/charts/SplitBar";
import { RankedBars } from "../../../common/charts/RankedBars";
import SelectInput from "../../../common/SelectInput";
import TimellyLoader from "../../../common/TimellyLoader";
import type { FeeCollectionRow } from "./types";

export function FeeCollectionSection({
  tablesLoading,
  feeSearch,
  onFeeSearchChange,
  feeClassSectionFilter,
  onFeeClassSectionFilterChange,
  feeClassSectionOptions,
  onExport,
  feeRowsFiltered,
  formatInr,
  feeFilteredTotals,
  feeFilteredAvgDiscountPercent,
  feeFilteredCollectionPercent,
  feeFilteredDuePercent,
}: {
  tablesLoading: boolean;
  feeSearch: string;
  onFeeSearchChange: (v: string) => void;
  feeClassSectionFilter: string;
  onFeeClassSectionFilterChange: (v: string) => void;
  feeClassSectionOptions: string[];
  onExport: () => void;
  feeRowsFiltered: FeeCollectionRow[];
  formatInr: (n: number) => string;
  feeFilteredTotals: { totalFees: number; finalFees: number; paidFee: number; pendingFee: number } | null;
  feeFilteredAvgDiscountPercent: number;
  feeFilteredCollectionPercent: number;
  feeFilteredDuePercent: number;
}) {
  if (tablesLoading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-line bg-elev-1">
        <TimellyLoader
          title="Loading fee collection"
          steps={["Fees", "Payments", "Pending"]}
          compact
          bare
        />
      </div>
    );
  }

  const totals = feeFilteredTotals ?? { totalFees: 0, finalFees: 0, paidFee: 0, pendingFee: 0 };
  const byCollection = [...feeRowsFiltered].sort((a, b) => a.collectionPercent - b.collectionPercent);
  const pct = (n: number) => `${Math.round(n * 10) / 10}%`;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <Panel title="Collection progress" description="Paid against final fees (after discounts)" icon={IndianRupee}>
          <p className="text-[13px] text-fg-subtle">Collected</p>
          <p className="mt-1 text-[40px] font-semibold leading-none tracking-tight text-fg tabular-nums">{pct(feeFilteredCollectionPercent)}</p>
          <div className="mt-5">
            <SplitBar
              format={formatInr}
              segments={[
                { key: "paid", label: "Paid", value: totals.paidFee, colour: "var(--primary)" },
                { key: "pending", label: "Pending", value: totals.pendingFee, colour: "var(--line-strong)" },
              ]}
            />
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
            <div>
              <dt className="text-xs text-fg-subtle">Final fees</dt>
              <dd className="mt-0.5 text-sm font-semibold text-fg tabular-nums">{formatInr(totals.finalFees)}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Before discount</dt>
              <dd className="mt-0.5 text-sm font-semibold text-fg tabular-nums">{formatInr(totals.totalFees)}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Average discount</dt>
              <dd className="mt-0.5 text-sm font-semibold text-fg tabular-nums">{pct(feeFilteredAvgDiscountPercent)}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Still due</dt>
              <dd className="mt-0.5 text-sm font-semibold text-fg tabular-nums">{pct(feeFilteredDuePercent)}</dd>
            </div>
          </dl>
        </Panel>

        <Panel
          title="Collection by class"
          description="Lowest first · dashed line = overall collection"
          icon={BarChart3}
          bodyClassName="p-5 max-h-[460px] overflow-y-auto"
        >
          <RankedBars
            rows={byCollection.map((r) => ({
              key: r.classId + r.label,
              label: r.label,
              value: r.collectionPercent,
              display: pct(r.collectionPercent),
              sub: r.pendingFee > 0 ? `${formatInr(r.pendingFee)} due` : "Fully paid",
            }))}
            max={100}
            reference={{ value: feeFilteredCollectionPercent, label: `Overall ${pct(feeFilteredCollectionPercent)}` }}
            isMuted={(row) => row.value >= feeFilteredCollectionPercent}
            emptyText="No fee records for these filters"
          />
        </Panel>
      </div>

      <Panel
        title="Fee collection by class and section"
        description={`${feeRowsFiltered.length} row${feeRowsFiltered.length === 1 ? "" : "s"} · from each student's fee record`}
        icon={Table2}
        bodyClassName="p-0"
        actions={
          <button type="button" onClick={onExport} className={btnClass("secondary", "sm")}>
            <Download size={14} />
            Excel
          </button>
        }
      >
        <div className="flex flex-col gap-3 border-b border-line px-5 py-3 sm:flex-row sm:items-center">
          <SearchBox value={feeSearch} onChange={onFeeSearchChange} placeholder="Search class or section" className="sm:w-60" />
          <div className="sm:ml-auto sm:w-56">
            <SelectInput
              value={feeClassSectionFilter}
              onChange={onFeeClassSectionFilterChange}
              options={[{ label: "All classes & sections", value: "" }, ...feeClassSectionOptions.map((label) => ({ label, value: label }))]}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="px-5 py-2.5">Class / section</th>
                <th className="px-3 py-2.5 text-right">Total fees</th>
                <th className="px-3 py-2.5 text-right">Avg discount</th>
                <th className="px-3 py-2.5 text-right">Final fees</th>
                <th className="px-3 py-2.5 text-right">Paid</th>
                <th className="px-3 py-2.5 text-right">Pending</th>
                <th className="w-44 px-5 py-2.5">Collected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {feeRowsFiltered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-fg-subtle">
                    No matching class or section.
                  </td>
                </tr>
              ) : (
                feeRowsFiltered.map((row) => (
                  <tr key={row.classId + row.label} className="transition-colors hover:bg-elev-2">
                    <td className="px-5 py-2.5 font-medium text-fg">{row.label}</td>
                    <td className="px-3 py-2.5 text-right text-fg-muted tabular-nums">{formatInr(row.totalFees)}</td>
                    <td className="px-3 py-2.5 text-right text-fg-muted tabular-nums">{pct(row.avgDiscountPercent)}</td>
                    <td className="px-3 py-2.5 text-right text-fg tabular-nums">{formatInr(row.finalFees)}</td>
                    <td className="px-3 py-2.5 text-right text-fg tabular-nums">{formatInr(row.paidFee)}</td>
                    <td className={`px-3 py-2.5 text-right tabular-nums ${row.pendingFee > 0 ? "text-fg" : "text-fg-faint"}`}>{formatInr(row.pendingFee)}</td>
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-elev-3">
                          <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, row.collectionPercent)}%` }} />
                        </span>
                        <span className="w-12 text-right text-xs font-medium text-fg tabular-nums">{pct(row.collectionPercent)}</span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {feeFilteredTotals && feeRowsFiltered.length > 0 ? (
              <tfoot className="border-t border-line-strong bg-well font-semibold">
                <tr>
                  <td className="px-5 py-2.5 text-fg">Total</td>
                  <td className="px-3 py-2.5 text-right text-fg tabular-nums">{formatInr(feeFilteredTotals.totalFees)}</td>
                  <td className="px-3 py-2.5 text-right text-fg tabular-nums">{pct(feeFilteredAvgDiscountPercent)}</td>
                  <td className="px-3 py-2.5 text-right text-fg tabular-nums">{formatInr(feeFilteredTotals.finalFees)}</td>
                  <td className="px-3 py-2.5 text-right text-fg tabular-nums">{formatInr(feeFilteredTotals.paidFee)}</td>
                  <td className="px-3 py-2.5 text-right text-fg tabular-nums">{formatInr(feeFilteredTotals.pendingFee)}</td>
                  <td className="px-5 py-2.5 text-right text-fg tabular-nums">{pct(feeFilteredCollectionPercent)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </Panel>
    </div>
  );
}
