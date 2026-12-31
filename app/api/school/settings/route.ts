import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import { tenantDb as prisma, runInTenantScope } from "@/lib/db/tenantContext";
import { withTenantScopedClient } from "@/lib/db/tenantClient";
import { logger } from "@/lib/logger";
import { toClientErrorMessage } from "@/lib/errors/errorInfo";
import { encryptSecret, UPI_ID_RE } from "@/lib/payments/upi/credentials";

const updateSettingsBodySchema = z.object({
  admissionPrefix: z.string().optional(),
  rollNoPrefix: z.string().optional(),
  emailDomain: z.union([z.string(), z.null()]).optional(),
  /** The school's own UPI collection account (fees and workshops). "" or null clears a field. */
  upiId: z.union([z.string().max(330), z.null()]).optional(),
  upiPayeeName: z.union([z.string().max(120), z.null()]).optional(),
  upiGmailUser: z.union([z.string().max(254), z.null()]).optional(),
  /** Write-only: stored encrypted, never returned. Omit to keep the saved one. */
  upiGmailAppPassword: z.union([z.string().max(64), z.null()]).optional(),
  /** Months the school bills in its year for hostel / day-scholar conversions (1-12, default 12). */
  residencyYearMonths: z.number().int().min(1).max(12).optional(),
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * What the client may see: never the stored Gmail app password (only whether one is saved), and
 * never the retired gateway's API key.
 */
function publicSettings<T extends Record<string, unknown>>(settings: T) {
  const { upiGmailAppPasswordEnc, hyperpgApiKey: _legacyKey, ...rest } = settings as T & {
    upiGmailAppPasswordEnc?: string | null;
    hyperpgApiKey?: string | null;
  };
  void _legacyKey;
  return { ...rest, upiGmailAppPasswordSet: Boolean(upiGmailAppPasswordEnc) };
}

async function getSchoolId(session: { user: { id: string; schoolId?: string | null } }) {
  let schoolId = session.user.schoolId;
  if (!schoolId) {
    const adminSchool = await prisma.school.findFirst({
      where: { admins: { some: { id: session.user.id } } },
      select: { id: true },
    });
    schoolId = adminSchool?.id ?? null;
  }
  return schoolId;
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    const schoolId = await getSchoolId(session);
    if (!schoolId) return NextResponse.json({ message: "School not found" }, { status: 400 });

    // Real DB-level tenant isolation (docs/SECURITY_REVIEW.md): reads/writes
    // go through the app_tenant connection, restricted by RLS, not just the
    // `where: { schoolId }` filter above.
    const settings = await withTenantScopedClient(schoolId, async (tx) => {
      const existing = await tx.schoolSettings.findUnique({ where: { schoolId } });
      if (existing) return existing;
      return tx.schoolSettings.create({
        data: { schoolId, admissionPrefix: "ADM", rollNoPrefix: "", admissionCounter: 0 },
      });
    });
    return NextResponse.json({ settings: publicSettings(settings) }, { status: 200 });
  } catch (e: unknown) {
    logger.error("School settings GET:", e);
    return NextResponse.json(
      { message: toClientErrorMessage(e, "Internal server error") },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    const schoolId = await getSchoolId(session);
    if (!schoolId) return NextResponse.json({ message: "School not found" }, { status: 400 });
    return await runInTenantScope(schoolId, async (schoolId) => {

    const rawBody = await req.json().catch(() => null);
    const parsedBody = updateSettingsBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json({ message: "Invalid request body" }, { status: 400 });
    }
    const {
      admissionPrefix,
      rollNoPrefix,
      emailDomain,
      upiId,
      upiPayeeName,
      upiGmailUser,
      upiGmailAppPassword,
      residencyYearMonths,
    } = parsedBody.data;

    const isLeadership = (["SCHOOLADMIN", "CHAIRMAN", "SUPERADMIN"] as string[]).includes(String(session.user.role));

    // Changes how every hostel / day-scholar conversion is billed, so only school leadership may set it.
    if (
      residencyYearMonths !== undefined &&
      !isLeadership
    ) {
      return NextResponse.json({ message: "Only the school admin or chairman can change this" }, { status: 403 });
    }

    // The UPI account decides whose bank every online fee payment lands in.
    const touchesUpi = [upiId, upiPayeeName, upiGmailUser, upiGmailAppPassword].some((v) => v !== undefined);
    if (touchesUpi && !isLeadership) {
      return NextResponse.json({ message: "Only the school admin or chairman can change payment settings" }, { status: 403 });
    }

    const data: {
      admissionPrefix?: string;
      rollNoPrefix?: string;
      emailDomain?: string | null;
      upiId?: string | null;
      upiPayeeName?: string | null;
      upiGmailUser?: string | null;
      upiGmailAppPasswordEnc?: string | null;
      residencyYearMonths?: number;
    } = {};

    if (upiId !== undefined) {
      const v = (upiId ?? "").trim();
      if (v && !UPI_ID_RE.test(v)) {
        return NextResponse.json({ message: "Enter a valid UPI ID, for example schoolname@okhdfcbank" }, { status: 400 });
      }
      data.upiId = v || null;
    }
    if (upiPayeeName !== undefined) data.upiPayeeName = (upiPayeeName ?? "").trim() || null;
    if (upiGmailUser !== undefined) {
      const v = (upiGmailUser ?? "").trim().toLowerCase();
      if (v && !EMAIL_RE.test(v)) {
        return NextResponse.json({ message: "Enter the Gmail address that receives the bank's payment alerts" }, { status: 400 });
      }
      data.upiGmailUser = v || null;
    }
    if (upiGmailAppPassword !== undefined) {
      // Google shows app passwords as four groups of four letters; the spaces are not part of it.
      const v = (upiGmailAppPassword ?? "").replace(/\s+/g, "");
      if (v && v.length !== 16) {
        return NextResponse.json({ message: "A Google app password is 16 letters. Copy it again from your Google account." }, { status: 400 });
      }
      data.upiGmailAppPasswordEnc = v ? encryptSecret(v) : null;
    }
    if (typeof admissionPrefix === "string") data.admissionPrefix = admissionPrefix;
    if (typeof rollNoPrefix === "string") data.rollNoPrefix = rollNoPrefix;
    if (emailDomain !== undefined) data.emailDomain = emailDomain === "" ? null : String(emailDomain);

    if (residencyYearMonths !== undefined) data.residencyYearMonths = residencyYearMonths;

    const createData = {
      schoolId,
      admissionPrefix: "ADM",
      rollNoPrefix: "",
      admissionCounter: 0,
      ...data,
    };
    const settings = await prisma.schoolSettings.upsert({
      where: { schoolId },
      create: createData,
      update: data,
    });

    return NextResponse.json({ settings: publicSettings(settings) }, { status: 200 });
    });
  } catch (e: unknown) {
    logger.error("School settings PUT:", e);
    return NextResponse.json(
      { message: toClientErrorMessage(e, "Internal server error") },
      { status: 500 }
    );
  }
}
