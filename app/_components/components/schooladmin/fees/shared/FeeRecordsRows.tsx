import type { useRouter } from "next/navigation";
import type { FeeRecord } from "../types";
import { schoolAdminStudentDetailsFeesUrl, warmSchoolAdminStudentDetails } from "../studentDetailsNav";
import { isInactiveStudentStatus } from "@/lib/students/resolveStudentDisplayClass";
import { formatRupee, roundRupee } from "@/lib/formatRupee";
import { ClipboardList } from "lucide-react";
import { Badge, EmptyState } from "../../../common/ui";

const classLabel = (f: FeeRecord) =>
  f.student.class ? `${f.student.class.name}${f.student.class.section ? `-${f.student.class.section}` : ""}` : "—";

const discountOf = (f: FeeRecord) => Math.max((f.totalFee || 0) - (f.finalFee || 0), 0);

function StatusBadge({ f }: { f: FeeRecord }) {
  return f.remainingFee <= 0 ? (
    <Badge tone="green" dot>
      Paid
    </Badge>
  ) : (
    <Badge tone="gold" dot>
      Pending
    </Badge>
  );
}

export function FeeRecordsRows({
  paginatedFees,
  router,
}: {
  paginatedFees: FeeRecord[];
  router: ReturnType<typeof useRouter>;
}) {
  const warm = (id: string) => {
    warmSchoolAdminStudentDetails(id);
    router.prefetch(schoolAdminStudentDetailsFeesUrl(id));
  };
  const open = (id: string) => router.push(schoolAdminStudentDetailsFeesUrl(id));

  if (paginatedFees.length === 0) {
    return <EmptyState icon={ClipboardList} title="No fee records" description="Try a different class, status or search." />;
  }

  const nameButton = (f: FeeRecord) => (
    <button
      type="button"
      className="text-left font-semibold text-fg underline-offset-2 hover:text-primary hover:underline"
      title="Open student fee details"
      onMouseEnter={() => warm(f.student.id)}
      onFocus={() => warm(f.student.id)}
      onClick={() => open(f.student.id)}
    >
      {f.student.user?.name || "—"}
    </button>
  );

  return (
    <>
      {/* Mobile */}
      <ul className="divide-y divide-line-subtle sm:hidden">
        {paginatedFees.map((f) => (
          <li key={f.id} className="px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {nameButton(f)}
                <p className="mt-0.5 text-xs text-fg-subtle">
                  {classLabel(f)}
                  {isInactiveStudentStatus(f.student.status) ? " · Inactive" : ""}
                </p>
              </div>
              <StatusBadge f={f} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div>
                <dt className="text-fg-subtle">Total</dt>
                <dd className="mt-0.5 font-semibold text-fg tabular-nums">₹{formatRupee(f.finalFee)}</dd>
              </div>
              <div>
                <dt className="text-fg-subtle">Paid</dt>
                <dd className="mt-0.5 font-semibold text-fg tabular-nums">₹{formatRupee(f.amountPaid)}</dd>
              </div>
              <div>
                <dt className="text-fg-subtle">Pending</dt>
                <dd
                  className={`mt-0.5 font-semibold tabular-nums ${f.remainingFee > 0 ? "text-red-700 dark:text-red-400" : "text-fg"}`}
                >
                  ₹{formatRupee(f.remainingFee)}
                </dd>
              </div>
            </dl>
            {f.feeTypes ? (
              <p className="mt-2 text-xs text-fg-subtle">
                {f.feeTypes}
                {typeof f.feeTypeDueAmount === "number" ? ` (₹${formatRupee(f.feeTypeDueAmount)})` : ""}
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      {/* Desktop */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            <tr>
              <th className="px-5 py-2.5">Student</th>
              <th className="px-3 py-2.5">Class</th>
              <th className="px-3 py-2.5">Fee type</th>
              <th className="px-3 py-2.5 text-right">Total</th>
              <th className="px-3 py-2.5 text-right">Discount</th>
              <th className="px-3 py-2.5 text-right">Paid</th>
              <th className="px-3 py-2.5 text-right">Pending</th>
              <th className="px-5 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {paginatedFees.map((f) => {
              const discount = discountOf(f);
              return (
                <tr key={f.id} className="transition-colors hover:bg-elev-2">
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {nameButton(f)}
                      {isInactiveStudentStatus(f.student.status) ? <Badge tone="red">Inactive</Badge> : null}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-fg-muted">{classLabel(f)}</td>
                  <td className="max-w-[16rem] px-3 py-3 text-fg-muted">
                    {f.feeTypes
                      ? `${f.feeTypes}${typeof f.feeTypeDueAmount === "number" ? ` (₹${formatRupee(f.feeTypeDueAmount)})` : ""}`
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-medium text-fg tabular-nums">
                    ₹{formatRupee(f.finalFee)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right text-fg-muted tabular-nums">
                    {discount > 0 ? (
                      <>
                        ₹{formatRupee(discount)}
                        <span className="ml-1 text-xs text-fg-subtle">({roundRupee(f.discountPercent)}%)</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right text-fg tabular-nums">₹{formatRupee(f.amountPaid)}</td>
                  <td
                    className={`whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums ${
                      f.remainingFee > 0 ? "text-red-700 dark:text-red-400" : "text-fg-subtle"
                    }`}
                  >
                    ₹{formatRupee(f.remainingFee)}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge f={f} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
