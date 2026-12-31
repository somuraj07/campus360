import { formatRupee } from "@/lib/formatRupee";
import { Badge } from "../../../../common/ui";
import type { PlanItem } from "./bulkFeeEditTypes";

/** Before/after table for a bulk fee edit preview. */
export function BulkFeePlanTable({ items }: { items: PlanItem[] }) {
  const plan = { items };
  return (
      <div className="max-h-80 overflow-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="sticky top-0 border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            <tr>
              <th className="px-4 py-2.5">Student</th>
              <th className="px-3 py-2.5">Class</th>
              <th className="px-3 py-2.5 text-right">Now</th>
              <th className="px-3 py-2.5 text-right">After</th>
              <th className="px-3 py-2.5 text-right">Change</th>
              <th className="px-4 py-2.5">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {plan.items.map((i) => {
              const skip = i.action === "SKIP";
              return (
                <tr key={i.studentId} className={skip ? "text-fg-subtle" : "text-fg"}>
                  <td className="px-4 py-2.5">
                    <span className="font-medium">{i.name || "—"}</span>{" "}
                    <span className="font-mono text-xs text-fg-subtle">{i.admissionNumber}</span>
                  </td>
                  <td className="px-3 py-2.5">{i.className || "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">₹{formatRupee(i.currentAmount)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{skip ? "—" : `₹${formatRupee(i.newAmount)}`}</td>
                  <td className="px-3 py-2.5 text-right font-medium tabular-nums">
                    {skip ? "—" : `${i.delta >= 0 ? "+" : "−"}₹${formatRupee(Math.abs(i.delta))}`}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    {skip ? (
                      i.reason
                    ) : i.action === "CREATE" ? (
                      <Badge tone="sky">New fee</Badge>
                    ) : (
                      <Badge tone="navy">Amount changes</Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
  );
}
