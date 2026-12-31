import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";
import { authOptions } from "@/lib/auth/authOptions";
import { tenantDb as prisma, runInTenantScope } from "@/lib/db/tenantContext";
import { FEE_ALLOCATION_PAYMENT_STATUSES } from "@/lib/fees/feePaymentStatuses";
import { structureMultiplierAfterDiscount } from "@/lib/fees/studentTuitionFromStructure";
import type { Prisma } from "@prisma/client";
import { rollupOrphanExtraFeeAllocations } from "@/lib/fees/rollupOrphanExtraFeeAllocations";
import {
  conversionDueCredit,
  includeExtraFeeOnStudentBill,
  residencyConversionStudentIds,
} from "@/lib/fees/residencyConversion";
import { isStudentRte, isTuitionNamedExtraFee } from "@/lib/students/studentRte";
import { logger } from "@/lib/logger";
import { toClientErrorMessage } from "@/lib/errors/errorInfo";
import { getSchoolUpi } from "@/lib/payments/upi/client";

const feeSelectionHeadSchema = z.union([
  z.object({ headType: z.literal("BASE_COMPONENT"), componentIndex: z.number() }),
  z.object({ headType: z.literal("EXTRA_FEE"), extraFeeId: z.string() }),
]);

const createOrderBodySchema = z.object({
  amount: z.union([z.number(), z.string()]),
  return_path: z.string().optional(),
  event_registration_id: z.string().optional().nullable(),
  fee_selection: z.array(feeSelectionHeadSchema).optional(),
});

/** Our order reference (Payment.transactionId): alphanumeric, max 20 chars */
function generateOrderId(): string {
  const t = Date.now().toString(36).replace(/[^a-z0-9]/g, "").slice(-8);
  const r = Math.random().toString(36).replace(/[^a-z0-9]/g, "").slice(2, 6);
  return `TML${t}${r}`.slice(0, 20);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "STUDENT" || !session.user.studentId) {
    return NextResponse.json(
      { error: "Only students can create payment orders" },
      { status: 403 }
    );
  }

  // Guarded above: `studentId` is required for students.
  const studentAllocId = session.user.studentId as string;

  // Every order reserves a unique amount in the school's UPI account; 20 orders per
  // student per 10 minutes is well above legitimate use.
  const orderLimit = await rateLimit(
    rateLimitKey("payment-create-order", studentAllocId),
    20,
    10 * 60
  );
  if (!orderLimit.allowed) {
    return NextResponse.json(
      { error: `Too many payment attempts. Please try again in ${Math.ceil(orderLimit.resetInSeconds / 60)} minute(s).` },
      { status: 429 }
    );
  }

  try {
    const rawBody = await req.json().catch(() => null);
    const parsedBody = createOrderBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const body = parsedBody.data;
    const rawAmount = body.amount;
    const returnPath = body.return_path || "/payments";
    const eventRegistrationId = body.event_registration_id || null;
    const feeSelection = body.fee_selection;

    const amountNumber =
      typeof rawAmount === "string" ? parseFloat(rawAmount) : rawAmount;

    if (!amountNumber || isNaN(amountNumber) || amountNumber < 1) {
      return NextResponse.json(
        { error: "Invalid amount (minimum INR 1)" },
        { status: 400 }
      );
    }

    // Workshop payments: the registration must be this student's, unpaid, and the amount must be the
    // workshop's price. Settling marks the registration PAID, so none of this can come from the request.
    if (eventRegistrationId) {
      const registration = await prisma.eventRegistration.findFirst({
        where: { id: eventRegistrationId, studentId: studentAllocId },
        select: { paymentStatus: true, event: { select: { amount: true } } },
      });
      if (!registration) {
        return NextResponse.json({ error: "Workshop registration not found" }, { status: 404 });
      }
      if (registration.paymentStatus === "PAID") {
        return NextResponse.json({ error: "This workshop is already paid for" }, { status: 400 });
      }
      if (Math.abs(registration.event.amount - amountNumber) > 0.01) {
        return NextResponse.json(
          { error: `The workshop fee is ₹${registration.event.amount.toFixed(2)}. Please refresh the page and try again.` },
          { status: 400 }
        );
      }
    }

    // For fee payments (no workshop): enforce amount does not exceed remaining fee
    if (!eventRegistrationId) {
      const fee = await prisma.studentFee.findUnique({
        where: { studentId: session.user.studentId },
        select: { remainingFee: true },
      });
      const maxAllowed = fee ? fee.remainingFee : 0;
      if (amountNumber > maxAllowed + 0.01) {
        return NextResponse.json(
          { error: `Amount cannot exceed remaining fee (₹${maxAllowed.toFixed(2)})` },
          { status: 400 }
        );
      }
    }

    const student = await prisma.student.findUnique({
      where: { id: session.user.studentId },
      select: {
        id: true,
        schoolId: true,
        classId: true,
        residencyType: true,
        class: { select: { id: true, section: true } },
        phoneNo: true,
        fatherName: true,
        user: { select: { name: true, email: true } },
      },
    });
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // If this is a FEES payment, we will pre-create allocations for the pending payment.
    // Allocations only affect due-by-head after payment is verified and marked SUCCESS.
    let allocationsToCreate:
      | Array<{
          headType: "BASE_COMPONENT" | "EXTRA_FEE";
          componentIndex?: number | null;
          componentName?: string | null;
          extraFeeId?: string | null;
          allocatedAmount: number;
        }>
      | null = null;

    if (!eventRegistrationId) {
      const fee = await prisma.studentFee.findUnique({
        where: { studentId: session.user.studentId },
        select: {
          amountPaid: true,
          finalFee: true,
          totalFee: true,
          remainingFee: true,
          discountPercent: true,
        },
      });

      if (!fee) {
        return NextResponse.json(
          { error: "Fee record not found for this student" },
          { status: 404 }
        );
      }

      type SelectedHead =
        | { headType: "BASE_COMPONENT"; componentIndex: number }
        | { headType: "EXTRA_FEE"; extraFeeId: string };

      const normalizedSelectedHeads: SelectedHead[] = Array.isArray(feeSelection)
        ? feeSelection
            .map((raw: unknown): SelectedHead | null => {
              if (!raw || typeof raw !== "object") return null;
              const h = raw as Record<string, unknown>;
              if (h.headType === "BASE_COMPONENT" && typeof h.componentIndex === "number") {
                return { headType: "BASE_COMPONENT", componentIndex: h.componentIndex };
              }
              if (h.headType === "EXTRA_FEE" && typeof h.extraFeeId === "string") {
                return { headType: "EXTRA_FEE", extraFeeId: h.extraFeeId };
              }
              return null;
            })
            .filter((x): x is SelectedHead => x !== null)
        : [];

      if (normalizedSelectedHeads.length === 0) {
        return NextResponse.json({ error: "Please select at least one fee type before paying." }, { status: 400 });
      }

      const structMult = structureMultiplierAfterDiscount(fee.discountPercent);

      const classId = student.classId ?? null;
      const classSection = student.class?.section ?? null;

      const classFeeStructure = classId
        ? await prisma.classFeeStructure.findUnique({
            where: { classId },
            select: { components: true },
          })
        : null;

      const baseComponents =
        ((classFeeStructure?.components as Array<{ name: string; amount: number }> | null) ?? []).map(
          (c) => ({
            name: String(c.name),
            amount: Number(c.amount) || 0,
          })
        );

      const extraFeesRaw = await prisma.extraFee.findMany({
        where: {
          schoolId: student.schoolId,
          OR: [
            { targetType: "SCHOOL" },
            ...(classId ? [{ targetType: "CLASS", targetClassId: classId }] : []),
            ...(classId && classSection
              ? [
                  {
                    targetType: "SECTION",
                    targetClassId: classId,
                    targetSection: classSection,
                  },
                ]
              : []),
            { targetType: "STUDENT", targetStudentId: student.id },
          ],
        },
        select: {
          id: true,
          name: true,
          amount: true,
          targetType: true,
          targetStudentId: true,
          residencyScope: true,
          residencyConversion: true,
        },
      });
      const residency = student.residencyType ?? "Day Scholar";
      const rte = isStudentRte(residency);
      const convertedStudentIds = residencyConversionStudentIds(extraFeesRaw);
      const extraFees = extraFeesRaw
        .filter((ef) => includeExtraFeeOnStudentBill(ef, residency, student.id, convertedStudentIds))
        .filter((ef) => !(rte && isTuitionNamedExtraFee(ef.name)));

      const getHeadKey = (h: SelectedHead) => {
        if (h.headType === "BASE_COMPONENT") return `BASE:${h.componentIndex}`;
        return `EXTRA:${h.extraFeeId}`;
      };

      type Head = {
        key: string;
        headType: "BASE_COMPONENT" | "EXTRA_FEE";
        snapshotDue: number;
        componentIndex?: number;
        componentName?: string;
        extraFeeId?: string;
        residencyConversion?: boolean;
      };

      const allHeads: Head[] = [
        ...baseComponents.map((c, idx): Head => ({
          key: `BASE:${idx}`,
          headType: "BASE_COMPONENT",
          snapshotDue: rte ? 0 : c.amount * structMult,
          componentIndex: idx,
          componentName: c.name,
        })),
        ...extraFees.map((ef): Head => ({
          key: `EXTRA:${ef.id}`,
          headType: "EXTRA_FEE",
          snapshotDue: Number(ef.amount) || 0,
          extraFeeId: ef.id,
          residencyConversion: Boolean(ef.residencyConversion),
        })),
      ];

      const [paymentAllocations, refundAllocations] = await Promise.all([
        prisma.paymentFeeAllocation.findMany({
          where: {
            studentId: student.id,
            allocationType: "PAYMENT",
            payment: { status: { in: [...FEE_ALLOCATION_PAYMENT_STATUSES] } },
          },
          select: { headType: true, componentIndex: true, extraFeeId: true, allocatedAmount: true },
        }),
        prisma.paymentFeeAllocation.findMany({
          where: {
            studentId: student.id,
            allocationType: "REFUND",
            payment: { status: { in: [...FEE_ALLOCATION_PAYMENT_STATUSES] } },
          },
          select: { headType: true, componentIndex: true, extraFeeId: true, allocatedAmount: true },
        }),
      ]);

      const netPaidByHead = new Map<string, number>();
      for (const a of paymentAllocations) {
        const key =
          a.headType === "BASE_COMPONENT" ? `BASE:${a.componentIndex}` : `EXTRA:${a.extraFeeId}`;
        netPaidByHead.set(key, (netPaidByHead.get(key) ?? 0) + a.allocatedAmount);
      }
      for (const a of refundAllocations) {
        const key =
          a.headType === "BASE_COMPONENT" ? `BASE:${a.componentIndex}` : `EXTRA:${a.extraFeeId}`;
        netPaidByHead.set(key, (netPaidByHead.get(key) ?? 0) - a.allocatedAmount);
      }

      rollupOrphanExtraFeeAllocations(
        netPaidByHead,
        allHeads.map((h) => ({
          key: h.key,
          label: h.componentName ?? "",
          extraFeeId: h.extraFeeId,
          snapshotDue: h.snapshotDue,
        })),
        new Map(extraFeesRaw.map((ef) => [ef.id, { id: ef.id, name: ef.name }]))
      );
      const creditByKey = conversionDueCredit(
        allHeads,
        netPaidByHead,
        new Map(extraFeesRaw.map((ef) => [ef.id, ef.name]))
      );

      const allocationsNetTotal = Array.from(netPaidByHead.values()).reduce((s, v) => s + v, 0);
      const legacyPaidTotal = Math.max(fee.amountPaid - allocationsNetTotal, 0);
      const totalSnapshotDue = Math.max(fee.finalFee, 0);

      const headsWithDueBefore = allHeads.map((h) => {
        const paidAlloc = netPaidByHead.get(h.key) ?? 0;
        const paidLegacy = totalSnapshotDue > 0 ? legacyPaidTotal * (h.snapshotDue / totalSnapshotDue) : 0;
        const dueBefore = Math.max(h.snapshotDue - (paidAlloc + paidLegacy + (creditByKey.get(h.key) ?? 0)), 0);
        return { ...h, dueBefore, paidAlloc, paidLegacy };
      });

      const selectedHeadKeys = new Set<string>(
        normalizedSelectedHeads.length > 0 ? normalizedSelectedHeads.map(getHeadKey) : headsWithDueBefore.map((h) => h.key)
      );

      const selectedHeads = headsWithDueBefore.filter((h) => selectedHeadKeys.has(h.key));
      const unselectedHeads = headsWithDueBefore.filter((h) => !selectedHeadKeys.has(h.key));

      const selectedDueSum = selectedHeads.reduce((s, h) => s + h.dueBefore, 0);
      const unselectedDueSum = unselectedHeads.reduce((s, h) => s + h.dueBefore, 0);
      const totalDueSum = headsWithDueBefore.reduce((s, h) => s + h.dueBefore, 0);

      if (totalDueSum <= 0.00001) {
        return NextResponse.json({ error: "Nothing due for this student" }, { status: 400 });
      }

      const allocateProportional = (
        amountToAlloc: number,
        heads: Array<{ key: string; dueBefore: number }>
      ): Map<string, number> => {
        const sum = heads.reduce((s, h) => s + h.dueBefore, 0);
        const out = new Map<string, number>();
        if (amountToAlloc <= 0 || sum <= 0) return out;
        const eligible = heads.filter((h) => h.dueBefore > 0);
        if (eligible.length === 0) return out;
        let remaining = amountToAlloc;
        for (let i = 0; i < eligible.length; i++) {
          const h = eligible[i];
        const value =
          i === eligible.length - 1
            ? Math.min(remaining, h.dueBefore)
            : (amountToAlloc * h.dueBefore) / sum;
        out.set(h.key, (out.get(h.key) ?? 0) + value);
        remaining -= value;
        }
        return out;
      };

      const allocateSelected = Math.min(amountNumber, selectedDueSum);
      const spill = amountNumber - allocateSelected;

      const allocationsByKey = new Map<string, number>();

      for (const [k, v] of allocateProportional(allocateSelected, selectedHeads)) {
        allocationsByKey.set(k, v);
      }

      if (spill > 0.00001) {
        if (unselectedDueSum <= 0) {
          return NextResponse.json(
            { error: "No other fee heads to allocate spill amount" },
            { status: 400 }
          );
        }
        for (const [k, v] of allocateProportional(spill, unselectedHeads)) {
          allocationsByKey.set(k, (allocationsByKey.get(k) ?? 0) + v);
        }
      }

      allocationsToCreate = Array.from(allocationsByKey.entries())
        .filter(([, v]) => v > 0.00001)
        .map(([key, allocatedAmount]) => {
          if (key.startsWith("BASE:")) {
            const componentIndex = Number(key.slice("BASE:".length));
            const componentName = baseComponents[componentIndex]?.name ?? `Component ${componentIndex + 1}`;
            return {
              headType: "BASE_COMPONENT" as const,
              componentIndex,
              componentName,
              extraFeeId: null,
              allocatedAmount,
            };
          }
          const extraFeeId = key.slice("EXTRA:".length);
          const extraFeeName =
            extraFees.find((ef) => ef.id === extraFeeId)?.name?.trim() || "Extra Fee";
          return {
            headType: "EXTRA_FEE" as const,
            componentIndex: null,
            componentName: extraFeeName,
            extraFeeId,
            allocatedAmount,
          };
        });
    }

    // The school's own UPI account: the money goes straight to the school's bank.
    const schoolUpi = await getSchoolUpi(student.schoolId);
    if (!schoolUpi.ok) {
      return NextResponse.json(
        { error: "Online payment isn't available", details: `${schoolUpi.reason} Please pay at the school office or ask the school to turn on online payments.` },
        { status: 503 }
      );
    }

    const orderId = generateOrderId();
    const payerName = (student.user?.name || student.fatherName || "Student").trim().slice(0, 120);
    let upiPayment;
    try {
      upiPayment = await schoolUpi.upi.createPayment({
        amount: Number(amountNumber.toFixed(2)),
        orderId,
        customer: payerName,
        note: eventRegistrationId ? "Workshop payment" : "Fee payment",
        metadata: { studentId: studentAllocId, schoolId: student.schoolId, purpose: eventRegistrationId ? "EVENT" : "FEES" },
      });
    } catch (upiError: unknown) {
      const code = (upiError as { code?: string })?.code;
      logger.error("UPI create payment error:", upiError);
      return NextResponse.json(
        {
          error: "Could not start the payment",
          details:
            code === "NO_FREE_AMOUNT" || code === "TOO_MANY_OPEN"
              ? "Too many payments are open right now. Please try again in a few minutes."
              : code === "BAD_AMOUNT"
                ? "The amount can have at most 2 decimal places."
                : "Please try again in a moment.",
        },
        { status: code === "BAD_AMOUNT" ? 400 : 503 }
      );
    }

    // Store Payment in DB (status PENDING): it becomes SUCCESS once the bank alert confirms the
    // credit (lib/payments/settleOnlinePayment.ts).
    await runInTenantScope(student.schoolId, () => prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          studentId: session.user.studentId,
          amount: amountNumber,
          gateway: "UPI_ONLINE",
          upiPaymentId: upiPayment.id,
          upiPayAmount: upiPayment.payAmount,
          status: "PENDING",
          transactionId: orderId,
          ...(eventRegistrationId && { eventRegistrationId }),
        } as Prisma.PaymentUncheckedCreateInput,
      });
      if (!eventRegistrationId && allocationsToCreate && allocationsToCreate.length > 0) {
        await tx.paymentFeeAllocation.createMany({
          data: allocationsToCreate.map((a) => ({
            paymentId: payment.id,
            studentId: studentAllocId,
            allocationType: "PAYMENT",
            allocatedAmount: a.allocatedAmount,
            headType: a.headType,
            componentIndex: a.componentIndex ?? null,
            componentName: a.componentName ?? null,
            extraFeeId: a.extraFeeId ?? null,
          })),
        });
      }
      return payment;
    }));

    return NextResponse.json({
      gateway: "UPI_ONLINE",
      order_id: orderId,
      amount: amountNumber,
      payment: upiPayment,
    });
  } catch (err: unknown) {
    logger.error("Order creation error:", err);
    return NextResponse.json(
      {
        error: "Failed to create order",
        details: toClientErrorMessage(err, "Unknown error"),
      },
      { status: 500 }
    );
  }
}
