type ProgressRow = {
  key: string;
  feeType: string;
  amount: number;
  paid: number;
  due: number;
};

export function FeePaymentProgressSection({
  paidPercentage,
  headsLoading,
  paymentProgressRows,
  feeBreakdown,
}: {
  paidPercentage: number;
  headsLoading: boolean;
  paymentProgressRows: ProgressRow[];
  feeBreakdown: Map<string, { amount: number; paidAmount: number }>;
}) {
  const rupee = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-fg">Head-wise summary</h3>
        <p className="text-xs text-fg-subtle tabular-nums">{Math.round(paidPercentage)}% collected overall</p>
      </div>
      {headsLoading ? (
        <div className="py-8 text-center text-sm text-fg-subtle">Loading fee breakdown…</div>
      ) : paymentProgressRows.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="px-4 py-2.5">Fee type</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5 text-right">Paid</th>
                <th className="px-4 py-2.5 text-right">Due</th>
                <th className="w-40 px-4 py-2.5">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {paymentProgressRows.map((row) => {
                const pct = row.amount > 0 ? Math.min(100, Math.round((row.paid / row.amount) * 100)) : 0;
                return (
                  <tr key={row.key} className="transition-colors hover:bg-elev-2">
                    <td className="px-4 py-3 font-medium text-fg">{row.feeType}</td>
                    <td className="px-4 py-3 text-right text-fg-muted tabular-nums">{rupee(row.amount)}</td>
                    <td className="px-4 py-3 text-right font-medium text-fg tabular-nums">{rupee(row.paid)}</td>
                    <td
                      className={`px-4 py-3 text-right tabular-nums ${row.due > 0 ? "text-red-700 dark:text-red-400" : "text-fg-subtle"}`}
                    >
                      {rupee(row.due)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-elev-3">
                          <span
                            className={`block h-full rounded-full ${pct >= 100 ? "bg-emerald-500" : pct > 0 ? "bg-amber-500" : "bg-transparent"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                        <span className="w-9 text-right text-xs font-medium text-fg-muted tabular-nums">{pct}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : feeBreakdown.size > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="px-4 py-2.5">Fee type</th>
                <th className="px-4 py-2.5 text-right">Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {Array.from(feeBreakdown.entries()).map(([feeType, data]) => (
                <tr key={feeType}>
                  <td className="px-4 py-3 font-medium text-fg">{feeType}</td>
                  <td className="px-4 py-3 text-right font-medium text-fg tabular-nums">{rupee(data.paidAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line py-8 text-center text-sm text-fg-subtle">
          No fee breakdown data yet.
        </div>
      )}
    </div>
  );
}
