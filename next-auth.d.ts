import NextAuth, { DefaultSession, DefaultUser } from "next-auth";
import { Role } from "@prisma/client";

declare module "next-auth" {
  interface User extends DefaultUser {
    id: string;
    role: Role;
    schoolId?: string | null;
    mobile?: string | null;
    studentId?: string | null;
    allowedFeatures?: string[];
  }

  interface Session {
    user: {
      id: string;
      role: Role;
      schoolId?: string | null;
      mobile?: string | null;
      studentId?: string | null;
      allowedFeatures?: string[];
      schoolIsActive?: boolean; // when false, school is paused (all tabs blocked)
      /** Epoch ms when the school's trial/plan ends; null = never lapses. See lib/billing/access.ts. */
      accessEndsAt?: number | null;
      /** LEGACY | TRIAL | ACTIVE */
      planStatus?: string | null;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    schoolId?: string | null;
    mobile?: string | null;
    studentId?: string | null;
    allowedFeatures?: string[];
    schoolIsActive?: boolean;
    /** Epoch ms when the school's trial/plan ends; null = never lapses; undefined = not loaded yet. */
    accessEndsAt?: number | null;
    planStatus?: string | null;
    image?: string | null;
    /** Superadmin: session cookie only (no persistent login across browser restarts). */
    sessionOnly?: boolean;
    /** internal cache timestamp for DB sync attempt, success or failure (ms since epoch) */
    _dbSyncAt?: number;
    /** internal cache timestamp for the last *successful* DB sync (ms since epoch) */
    _lastSuccessfulSyncAt?: number;
  }
}
