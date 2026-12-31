import { Users, Download, Table2 } from "lucide-react";
import { Panel, SearchBox, Segmented, btnClass } from "../../../common/ui";
import { SplitBar } from "../../../common/charts/SplitBar";
import { ButterflyChart } from "../../../common/charts/ButterflyChart";
import SelectInput from "../../../common/SelectInput";
import TimellyLoader from "../../../common/TimellyLoader";
import type { EnrollmentGroupRow, EnrollmentSectionRow, GenderViewMode } from "./types";

export function GenderEnrollmentSection({
  tablesLoading,
  enrollmentSearch,
  onEnrollmentSearchChange,
  genderViewMode,
  onGenderViewModeChange,
  enrollmentGroupFilter,
  onEnrollmentGroupFilterChange,
  enrollmentGroupOptions,
  onExportClassWise,
  onExportSectionWise,
  enrollmentRowsFiltered,
  enrollmentFilteredTotals,
}: {
  tablesLoading: boolean;
  enrollmentSearch: string;
  onEnrollmentSearchChange: (v: string) => void;
  genderViewMode: GenderViewMode;
  onGenderViewModeChange: (v: GenderViewMode) => void;
  enrollmentGroupFilter: string;
  onEnrollmentGroupFilterChange: (v: string) => void;
  enrollmentGroupOptions: string[];
  onExportClassWise: () => void;
  onExportSectionWise: () => void;
  enrollmentRowsFiltered: (EnrollmentGroupRow | EnrollmentSectionRow)[];
  enrollmentFilteredTotals: { male: number; female: number; total: number } | null;
}) {
  if (tablesLoading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-line bg-elev-1">
        <TimellyLoader
          title="Loading student strength"
          steps={["Classes", "Gender counts", "Totals"]}
          compact
          bare
        />
      </div>
    );
  }

  const rowLabel = (row: EnrollmentGroupRow | EnrollmentSectionRow) =>
    genderViewMode === "SECTION_WISE"
      ? `${(row as EnrollmentSectionRow).className ?? row.groupLabel}${(row as EnrollmentSectionRow).section ? ` ${(row as EnrollmentSectionRow).section}` : ""}`
      : row.groupLabel;
  const totals = enrollmentFilteredTotals ?? { male: 0, female: 0, total: 0 };
  const notRecorded = Math.max(0, totals.total - totals.male - totals.female);

  return (
    <div className="space-y-5">
      <Panel
        title="Boys and girls"
        description="Based on the gender saved on each student · follows the filters below"
        icon={Users}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
          <div>
            <p className="text-[13px] text-fg-subtle">Students</p>
            <p className="mt-1 text-[34px] font-semibold leading-none tracking-tight text-fg tabular-nums">
              {totals.total.toLocaleString("en-IN")}
            </p>
            <div className="mt-4">
              <SplitBar
                segments={[
                  { key: "m", label: "Boys", value: totals.male, colour: "var(--series-1)" },
                  { key: "f", label: "Girls", value: totals.female, colour: "var(--series-2)" },
                  ...(notRecorded > 0 ? [{ key: "o", label: "Not recorded", value: notRecorded, colour: "var(--line-strong)" }] : []),
                ]}
              />
            </div>
          </div>
          <div className="max-h-[420px] overflow-y-auto pr-1">
            <ButterflyChart
              leftLabel="Boys"
              rightLabel="Girls"
              rows={enrollmentRowsFiltered.map((row) => ({ key: rowLabel(row), label: rowLabel(row), left: row.male, right: row.female }))}
            />
          </div>
        </div>
      </Panel>

      <Panel
        title={genderViewMode === "CLASS_WISE" ? "By class" : "By class and section"}
        description={`${enrollmentRowsFiltered.length} row${enrollmentRowsFiltered.length === 1 ? "" : "s"}`}
        icon={Table2}
        bodyClassName="p-0"
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onExportClassWise} className={btnClass("secondary", "sm")}>
              <Download size={14} />
              Class-wise Excel
            </button>
            <button type="button" onClick={onExportSectionWise} className={btnClass("secondary", "sm")}>
              <Download size={14} />
              Section-wise Excel
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 border-b border-line px-5 py-3 sm:flex-row sm:flex-wrap sm:items-center">
          <SearchBox
            value={enrollmentSearch}
            onChange={onEnrollmentSearchChange}
            placeholder={genderViewMode === "CLASS_WISE" ? "Search class" : "Search class or section"}
            className="sm:w-56"
          />
          <Segmented<GenderViewMode>
            value={genderViewMode}
            onChange={(v) => {
              onGenderViewModeChange(v);
              onEnrollmentGroupFilterChange("");
            }}
            options={[
              { value: "CLASS_WISE", label: "By class" },
              { value: "SECTION_WISE", label: "By section" },
            ]}
          />
          <div className="sm:ml-auto sm:w-52">
            <SelectInput
              value={enrollmentGroupFilter}
              onChange={onEnrollmentGroupFilterChange}
              options={[
                { label: genderViewMode === "CLASS_WISE" ? "All classes" : "All classes & sections", value: "" },
                ...enrollmentGroupOptions.map((value) => ({ label: value, value })),
              ]}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="px-5 py-2.5">Class</th>
                {genderViewMode === "SECTION_WISE" ? <th className="px-3 py-2.5">Section</th> : null}
                <th className="px-3 py-2.5 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm bg-series-1" aria-hidden />
                    Boys
                  </span>
                </th>
                <th className="px-3 py-2.5 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm bg-series-2" aria-hidden />
                    Girls
                  </span>
                </th>
                <th className="px-5 py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {enrollmentRowsFiltered.length === 0 ? (
                <tr>
                  <td colSpan={genderViewMode === "CLASS_WISE" ? 4 : 5} className="py-10 text-center text-fg-subtle">
                    No matching class or section.
                  </td>
                </tr>
              ) : (
                enrollmentRowsFiltered.map((row) => {
                  const sectionRow = genderViewMode === "SECTION_WISE" ? (row as EnrollmentSectionRow) : null;
                  return (
                    <tr key={sectionRow ? `${sectionRow.className}-${sectionRow.section}` : row.groupLabel} className="transition-colors hover:bg-elev-2">
                      <td className="px-5 py-2.5 font-medium text-fg">{sectionRow?.className ?? row.groupLabel}</td>
                      {sectionRow ? <td className="px-3 py-2.5 text-fg-muted">{sectionRow.section ?? "—"}</td> : null}
                      <td className="px-3 py-2.5 text-right text-fg tabular-nums">{row.male.toLocaleString("en-IN")}</td>
                      <td className="px-3 py-2.5 text-right text-fg tabular-nums">{row.female.toLocaleString("en-IN")}</td>
                      <td className="px-5 py-2.5 text-right font-semibold text-fg tabular-nums">{row.total.toLocaleString("en-IN")}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {enrollmentFilteredTotals && enrollmentRowsFiltered.length > 0 ? (
              <tfoot className="border-t border-line-strong bg-well font-semibold">
                <tr>
                  <td className="px-5 py-2.5 text-fg" colSpan={genderViewMode === "CLASS_WISE" ? 1 : 2}>
                    Total
                  </td>
                  <td className="px-3 py-2.5 text-right text-fg tabular-nums">{enrollmentFilteredTotals.male.toLocaleString("en-IN")}</td>
                  <td className="px-3 py-2.5 text-right text-fg tabular-nums">{enrollmentFilteredTotals.female.toLocaleString("en-IN")}</td>
                  <td className="px-5 py-2.5 text-right text-fg tabular-nums">{enrollmentFilteredTotals.total.toLocaleString("en-IN")}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </Panel>
    </div>
  );
}
