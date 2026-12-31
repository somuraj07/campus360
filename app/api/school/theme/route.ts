import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import { requireSchoolId, requireSession, schoolIdViaStudentId } from "@/lib/auth/tenant";
import { withTenantScopedClient } from "@/lib/db/tenantClient";
import { DEFAULT_THEME_CONFIG, type SchoolThemeConfig } from "@/lib/school/schoolTheme";
import {
  SCHOOL_THEME_SELECT,
  buildThemeUpdateData,
  storedThemeConfig,
  themeResponse,
  themeUpdateBodySchema,
} from "@/lib/school/schoolThemeUpdate";
import { toClientErrorMessage } from "@/lib/errors/errorInfo";
import { logger } from "@/lib/logger";

type Brand = { name: string | null; logoUrl: string | null };
const NO_BRAND: Brand = { name: null, logoUrl: null };

/** Staff go through requireSchoolId; parents/students (role STUDENT) resolve via their student record. */
async function resolveSchoolId(
  session: Session
): Promise<{ ok: true; schoolId: string | null } | { ok: false; status: number; message: string }> {
  const user = session.user as { role?: string; schoolId?: string | null; studentId?: string | null };
  // Super Admins work across schools and always see the platform theme.
  if (user.role === "SUPERADMIN") return { ok: true, schoolId: null };
  if (user.role === "STUDENT") {
    const fromToken = typeof user.schoolId === "string" && user.schoolId.trim() ? user.schoolId : null;
    const schoolId = fromToken ?? (user.studentId ? await schoolIdViaStudentId(user.studentId) : null);
    return { ok: true, schoolId };
  }
  const ctx = await requireSchoolId(session);
  return ctx.ok ? { ok: true, schoolId: ctx.schoolId } : ctx;
}

const defaults = (): { theme: SchoolThemeConfig; brand: Brand } => ({ theme: DEFAULT_THEME_CONFIG, brand: NO_BRAND });

/**
 * GET /api/school/theme — appearance of the signed-in user's school, for every portal
 * (School Admin, Teacher, Chairman, Parent): `{ theme, brand: { name, logoUrl } }`.
 */
export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return NextResponse.json({ message: auth.message }, { status: auth.status });

  try {
    const resolved = await resolveSchoolId(auth.session);
    if (!resolved.ok) return NextResponse.json({ message: resolved.message }, { status: resolved.status });
    if (!resolved.schoolId) return NextResponse.json(defaults());
    const schoolId = resolved.schoolId;

    // RLS-scoped read (app_tenant connection) — a user can only ever see their own school's appearance.
    const school = await withTenantScopedClient(schoolId, (tx) =>
      tx.school.findUnique({ where: { id: schoolId }, select: SCHOOL_THEME_SELECT })
    );
    if (!school) return NextResponse.json(defaults());
    return NextResponse.json(themeResponse(school));
  } catch (e) {
    // Appearance is cosmetic: never break a page over it — fall back to the platform theme.
    logger.error("school_theme_get_failed", e instanceof Error ? e.message : e);
    return NextResponse.json(defaults());
  }
}

/**
 * PUT /api/school/theme — a School Admin changes their own school's appearance from Settings.
 * Same body as the Super Admin route; refused (403) when a Super Admin has locked the school's look,
 * and a School Admin can never change that lock.
 */
export async function PUT(req: Request) {
  const auth = await requireSession();
  if (!auth.ok) return NextResponse.json({ message: auth.message }, { status: auth.status });
  if (auth.session.user.role !== "SCHOOLADMIN") {
    return NextResponse.json({ message: "Only school admins can change the school's appearance" }, { status: 403 });
  }

  try {
    const ctx = await requireSchoolId(auth.session);
    if (!ctx.ok) return NextResponse.json({ message: ctx.message }, { status: ctx.status });
    const schoolId = ctx.schoolId;

    const parsed = themeUpdateBodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid appearance settings" }, { status: 400 });
    }

    // Read + write in one RLS-scoped transaction (app_tenant can only touch its own School row).
    const result = await withTenantScopedClient(schoolId, async (tx) => {
      const current = await tx.school.findUnique({ where: { id: schoolId }, select: SCHOOL_THEME_SELECT });
      if (!current) return { status: 404 as const };
      if (!storedThemeConfig(current).schoolCanEdit) return { status: 423 as const };
      const updated = await tx.school.update({
        where: { id: schoolId },
        data: buildThemeUpdateData(parsed.data, { schoolCanEdit: true }),
        select: SCHOOL_THEME_SELECT,
      });
      return { status: 200 as const, updated };
    });

    if (result.status === 404) return NextResponse.json({ message: "School not found" }, { status: 404 });
    if (result.status === 423) {
      return NextResponse.json(
        { message: "Your platform administrator manages this school's appearance. Contact them to change it." },
        { status: 403 }
      );
    }
    return NextResponse.json(themeResponse(result.updated));
  } catch (e) {
    logger.error("school_theme_put_failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ message: toClientErrorMessage(e) }, { status: 500 });
  }
}
