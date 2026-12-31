import type { Prisma } from "@prisma/client";

/**
 * Reads a student's fee totals and locks the row until the transaction ends, so two payments or
 * refunds landing together can't both start from the same `amountPaid` and lose one of the changes.
 */
export async function lockStudentFee(
  tx: Pick<Prisma.TransactionClient, "$queryRaw">,
  studentId: string
): Promise<{ amountPaid: number; finalFee: number } | null> {
  const rows = await tx.$queryRaw<Array<{ amountPaid: number; finalFee: number }>>`
    SELECT "amountPaid", "finalFee" FROM "StudentFee" WHERE "studentId" = ${studentId} FOR UPDATE
  `;
  return rows[0] ?? null;
}
