import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
// Owner connection on purpose: Super Admin routes are cross-tenant by design (docs/SECURITY_REVIEW.md §3.2).
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { toClientErrorMessage } from "@/lib/errors/errorInfo";
import { SCHOOL_THEME_SELECT, buildThemeUpdateData, themeResponse, themeUpdateBodySchema } from "@/lib/school/schoolThemeUpdate";

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "SUPERADMIN") return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  return null;
}

/** GET /api/superadmin/schools/[id]/theme */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireSuperAdmin();
    if (denied) return denied;
    const { id } = await params;
    const school = await prisma.school.findUnique({ where: { id }, select: SCHOOL_THEME_SELECT });
    if (!school) return NextResponse.json({ message: "School not found" }, { status: 404 });
    return NextResponse.json(themeResponse(school));
  } catch (e: unknown) {
    logger.error("Superadmin school theme GET:", e);
    return NextResponse.json({ message: toClientErrorMessage(e) }, { status: 500 });
  }
}

/**
 * PUT /api/superadmin/schools/[id]/theme
 * Body: { theme?: SchoolThemeConfig | null, logoUrl?: string | null } — omitted fields stay unchanged;
 * theme null (or an all-default config) resets the school to the platform look.
 * Super Admins may also set theme.schoolCanEdit (whether the school can edit its own look).
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireSuperAdmin();
    if (denied) return denied;
    const { id } = await params;

    const parsed = themeUpdateBodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid appearance settings" }, { status: 400 });
    }

    const existing = await prisma.school.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return NextResponse.json({ message: "School not found" }, { status: 404 });

    const updated = await prisma.school.update({ where: { id }, data: buildThemeUpdateData(parsed.data), select: SCHOOL_THEME_SELECT });
    return NextResponse.json(themeResponse(updated));
  } catch (e: unknown) {
    logger.error("Superadmin school theme PUT:", e);
    return NextResponse.json({ message: toClientErrorMessage(e) }, { status: 500 });
  }
}
