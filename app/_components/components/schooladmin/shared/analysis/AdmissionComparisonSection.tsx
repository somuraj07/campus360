import { Download, Table2, UserPlus } from "lucide-react";
import { Panel, btnClass } from "../../../common/ui";
import { SplitBar } from "../../../common/charts/SplitBar";
import { ButterflyChart } from "../../../common/charts/ButterflyChart";
import TimellyLoader from "../../../common/TimellyLoader";

type AdmissionComparisonRow = {
  classLabel: string;
  existingDayScholarMale: number;
  existingDayScholarFemale: number;
  existingHostelMale: number;
  existingHostelFemale: number;
  newDayScholarMale: number;
  newDayScholarFemale: number;
  newHostelMale: number;
  newHostelFemale: number;
};

export function AdmissionComparisonSection({
  tablesLoading,
  onExport,
  admissionComparisonRows,
  admissionComparisonTotals,
}: {
  tablesLoading: boolean;
  onExport: () => void;
  admissionComparisonRows: AdmissionComparisonRow[];
  admissionComparisonTotals: Omit<AdmissionComparisonRow, "classLabel"> | null | undefined;
}) {
  if (tablesLoading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-line bg-elev-1">
        <TimellyLoader
          title="Loading admissions"
          steps={["Applications", "Hostel data", "Comparison"]}
          compact
          bare
        />
      </div>
    );
  }

  type Row = (typeof admissionComparisonRows)[number];
  const sum = (r: Partial<Row>, keys: (keyof Row)[]) => keys.reduce((s, k) => s + (Number(r[k]) || 0), 0);
  const EXISTING: (keyof Row)[] = ["existingDayScholarMale", "existingDayScholarFemale", "existingHostelMale", "existingHostelFemale"];
  const NEW: (keyof Row)[] = ["newDayScholarMale", "newDayScholarFemale", "newHostelMale", "newHostelFemale"];
  const t = (admissionComparisonTotals ?? {}) as Partial<Row>;
  const totalNew = sum(t, NEW);
  const totalExisting = sum(t, EXISTING);
  const newDay = sum(t, ["newDayScholarMale", "newDayScholarFemale"]);
  const newHostel = sum(t, ["newHostelMale", "newHostelFemale"]);
  const cells: (keyof Row)[] = [...EXISTING, ...NEW];

  return (
    <div className="space-y-5">
      <Panel title="Who joined this year" description="New admissions compared with returning students" icon={UserPlus}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
          <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="flex items-center gap-1.5 text-[13px] text-fg-subtle">
                  <span className="h-2.5 w-2.5 rounded-sm bg-series-2" aria-hidden />
                  New
                </dt>
                <dd className="mt-1 text-3xl font-semibold tracking-tight text-fg tabular-nums">{totalNew.toLocaleString("en-IN")}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-[13px] text-fg-subtle">
                  <span className="h-2.5 w-2.5 rounded-sm bg-series-1" aria-hidden />
                  Returning
                </dt>
                <dd className="mt-1 text-3xl font-semibold tracking-tight text-fg tabular-nums">{totalExisting.toLocaleString("en-IN")}</dd>
              </div>
            </dl>
            <div>
              <p className="mb-2 text-xs font-medium text-fg-muted">New admissions by stay</p>
              <SplitBar
                segments={[
                  { key: "day", label: "Day scholar", value: newDay, colour: "var(--primary)" },
                  { key: "hostel", label: "Hostel", value: newHostel, colour: "var(--accent)" },
                ]}
              />
            </div>
          </div>
          <div className="max-h-[420px] overflow-y-auto pr-1">
            <ButterflyChart
              leftLabel="Returning"
              rightLabel="New"
              rows={admissionComparisonRows.map((r) => ({ key: r.classLabel, label: r.classLabel, left: sum(r, EXISTING), right: sum(r, NEW) }))}
            />
          </div>
        </div>
      </Panel>

      <Panel
        title="Admission comparison by class"
        description="Returning vs new, day scholar vs hostel, boys vs girls"
        icon={Table2}
        bodyClassName="p-0"
        actions={
          <button type="button" onClick={onExport} className={btnClass("secondary", "sm")}>
            <Download size={14} />
            Excel
          </button>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th rowSpan={3} className="px-5 py-2 align-bottom">Class</th>
                <th colSpan={4} className="border-l border-line px-2 py-2 text-center">Returning</th>
                <th colSpan={4} className="border-l border-line px-2 py-2 text-center">New</th>
              </tr>
              <tr className="text-[10px]">
                <th colSpan={2} className="border-l border-line px-2 py-1 text-center font-medium">Day scholar</th>
                <th colSpan={2} className="px-2 py-1 text-center font-medium">Hostel</th>
                <th colSpan={2} className="border-l border-line px-2 py-1 text-center font-medium">Day scholar</th>
                <th colSpan={2} className="px-2 py-1 text-center font-medium">Hostel</th>
              </tr>
              <tr className="text-[10px]">
                {cells.map((k, i) => (
                  <th key={String(k)} className={`${i % 4 === 0 ? "border-l border-line " : ""}${"px-2 py-2 text-right"} font-medium`}>
                    {i % 2 === 0 ? "Boys" : "Girls"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {admissionComparisonRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-fg-subtle">
                    No admissions recorded for this year.
                  </td>
                </tr>
              ) : (
                admissionComparisonRows.map((row) => (
                  <tr key={row.classLabel} className="transition-colors hover:bg-elev-2">
                    <td className="px-5 py-2.5 font-medium text-fg">{row.classLabel}</td>
                    {cells.map((k, i) => (
                      <td key={String(k)} className={`${i % 4 === 0 ? "border-l border-line-subtle " : ""}px-2 py-2.5 text-right tabular-nums ${Number(row[k]) ? "text-fg" : "text-fg-faint"}`}>
                        {Number(row[k]) || 0}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
            {admissionComparisonTotals ? (
              <tfoot className="border-t border-line-strong bg-well font-semibold">
                <tr>
                  <td className="px-5 py-2.5 text-fg">Total</td>
                  {cells.map((k, i) => (
                    <td key={String(k)} className={`${i % 4 === 0 ? "border-l border-line-subtle " : ""}px-2 py-2.5 text-right text-fg tabular-nums`}>
                      {Number(t[k]) || 0}
                    </td>
                  ))}
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </Panel>
    </div>
  );
}
