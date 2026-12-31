import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";
import { appBaseUrl, escapeHtml, platformOwnerEmail, sendMail } from "@/lib/mail/sendMail";

// Owner connection: public form, there is no tenant yet (same case as superadmin/schools/create).

const bodySchema = z.object({
  schoolName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,16}$/),
  city: z.string().trim().max(80).optional(),
  studentCount: z.number().int().min(1).max(100000).optional(),
  message: z.string().trim().max(600).optional(),
});

function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

/**
 * POST /api/trial/request — a school asks for a free trial. Saved for the Super Admin "Trials"
 * tab and emailed to the platform owner, who replies with a trial key.
 */
export async function POST(req: Request) {
  try {
    const limited = await rateLimit(rateLimitKey("trial-request", clientIp(req)), 5, 60 * 60);
    if (!limited.allowed) {
      return NextResponse.json({ message: "Too many requests. Please try again later." }, { status: 429 });
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ message: "Please fill in the school name, your name, a valid email and phone number." }, { status: 400 });
    }
    const data = parsed.data;

    // One open request per email: a second submit updates nothing and just confirms.
    const existing = await prisma.trialRequest.findFirst({
      where: { email: data.email, status: "PENDING" },
      select: { id: true },
    });
    if (existing) return NextResponse.json({ ok: true, alreadyRequested: true }, { status: 200 });

    const request = await prisma.trialRequest.create({
      data: {
        schoolName: data.schoolName,
        contactName: data.contactName,
        email: data.email,
        phone: data.phone,
        city: data.city || null,
        studentCount: data.studentCount ?? null,
        message: data.message || null,
      },
      select: { id: true },
    });

    const owner = platformOwnerEmail();
    if (owner) {
      const rows: [string, string][] = [
        ["School", data.schoolName],
        ["Contact", data.contactName],
        ["Email", data.email],
        ["Phone", data.phone],
        ["City", data.city || "-"],
        ["Students", data.studentCount ? String(data.studentCount) : "-"],
        ["Message", data.message || "-"],
      ];
      const link = `${appBaseUrl()}/superadmin?tab=trials`;
      await sendMail({
        to: owner,
        replyTo: data.email,
        subject: `Trial request: ${data.schoolName}`,
        text: `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nApprove and create a trial key: ${link}`,
        html: `<h2 style="margin:0 0 12px">New trial request</h2><table cellpadding="6" style="border-collapse:collapse;font-family:sans-serif;font-size:14px">${rows
          .map(([k, v]) => `<tr><td style="color:#666">${k}</td><td><b>${escapeHtml(v)}</b></td></tr>`)
          .join("")}</table><p style="font-family:sans-serif;font-size:14px"><a href="${link}">Approve and create a trial key</a></p>`,
      });
    }

    return NextResponse.json({ ok: true, id: request.id }, { status: 201 });
  } catch (e: unknown) {
    logger.error("Trial request:", e);
    return NextResponse.json({ message: "Could not send your request. Please try again." }, { status: 500 });
  }
}
