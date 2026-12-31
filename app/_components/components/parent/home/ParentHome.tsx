"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Alert } from "../../common/ui";
import { DiaryPage, DiaryHeader, StudentIdCard } from "../kit/diary";
import ParentHomeStats from "./ParentHomeStats";
import { BirthdayCard } from "../../common/BirthdayCard";
import ParentHomeCircularsSection from "./ParentHomeCircularsSection";
import ParentHomeUpdatesSection, { ParentHomeEventsPanel } from "./ParentHomeUpdatesSection";
import { ParentHomeData } from "./types";
import ParentTimellyLoader from "../ParentTimellyLoader";
import { useParentT, type MsgKey } from "@/app/_components/i18n/parent/ParentI18n";
import {
  loadParentDashboard,
  peekParentBootstrap,
  peekParentDashboard,
  warmParentPortalBootstrap,
  type ParentBootstrapPayload,
  type ParentDashboardPayload,
} from "@/lib/parent/loadParentPortal";
import { useSchoolBrand } from "@/app/_components/context/SchoolBrandContext";
import { currentAcademicYearLabel } from "@/lib/school/resolveSchoolBrand";

function greetingKey(): MsgKey {
  const hour = new Date().getHours();
  if (hour < 12) return "home.greeting.morning";
  if (hour < 17) return "home.greeting.afternoon";
  return "home.greeting.evening";
}

function mapAverageToGrade(avg: number) {
  if (avg >= 90) return "A+";
  if (avg >= 80) return "A";
  if (avg >= 70) return "B+";
  if (avg >= 60) return "B";
  return "C";
}

function toHomeData(payload: ParentDashboardPayload): ParentHomeData {
  return {
    studentName: payload.studentName ?? "Student",
    attendancePct: Number(payload.attendancePct ?? 0),
    presentDays: Number(payload.presentDays ?? 0),
    totalAttendanceDays: Number(payload.totalAttendanceDays ?? 0),
    homeworkSubmitted: Number(payload.homeworkSubmitted ?? 0),
    homeworkTotal: Number(payload.homeworkTotal ?? 0),
    averageMarksPct: Number(payload.averageMarksPct ?? 0),
    gradeLabel:
      payload.gradeLabel ?? mapAverageToGrade(Number(payload.averageMarksPct ?? 0)),
    feePendingAmount: Number(payload.feePendingAmount ?? 0),
    circulars: Array.isArray(payload.circulars) ? (payload.circulars as ParentHomeData["circulars"]) : [],
    events: Array.isArray(payload.events) ? payload.events : [],
    feeds: Array.isArray(payload.feeds) ? (payload.feeds as ParentHomeData["feeds"]) : [],
  };
}

function initialState(): ParentHomeData {
  return {
    studentName: "Student",
    attendancePct: 0,
    presentDays: 0,
    totalAttendanceDays: 0,
    homeworkSubmitted: 0,
    homeworkTotal: 0,
    averageMarksPct: 0,
    gradeLabel: "C",
    feePendingAmount: 0,
    circulars: [],
    events: [],
    feeds: [],
  };
}

export default function ParentHomeTab() {
  const { data: session } = useSession();
  const { t, locale } = useParentT();
  const studentId = session?.user?.studentId ?? null;
  const [data, setData] = useState<ParentHomeData>(() => {
    const peeked = peekParentDashboard(null);
    return peeked ? toHomeData(peeked) : initialState();
  });
  const [loading, setLoading] = useState(() => !peekParentDashboard(null));
  const [error, setError] = useState<string | null>(null);
  const brand = useSchoolBrand();
  // The ID card's details (class, roll, admission no.) ride along with the portal bootstrap.
  const [boot, setBoot] = useState<ParentBootstrapPayload | null>(() => peekParentBootstrap(null));

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    const peeked = peekParentBootstrap(studentId);
    if (peeked) setBoot(peeked);
    warmParentPortalBootstrap(studentId)
      .then((b) => {
        if (active && b) setBoot(b);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [studentId]);

  useEffect(() => {
    if (!studentId) {
      setLoading(false);
      return;
    }

    let active = true;

    (async () => {
      try {
        const peeked = peekParentDashboard(studentId);
        if (peeked) {
          setData(toHomeData(peeked));
          setLoading(false);
        }

        await loadParentDashboard(studentId, {
          onFastLoaded: (payload) => {
            if (!active) return;
            setData(toHomeData(payload));
            setLoading(false);
          },
          onFullLoaded: (payload) => {
            if (!active) return;
            setData(toHomeData(payload));
          },
        });
        setError(null);
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Failed to load parent home dashboard");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [studentId]);

  if (loading) {
    return <ParentTimellyLoader preset="dashboard" className="w-full" />;
  }

  if (error) {
    return (
      <Alert tone="error">{t("common.loadFailed")}</Alert>
    );
  }

  const idStudent = boot?.profile?.student;

  return (
    <DiaryPage>
      <DiaryHeader
        eyebrow={new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}
        title={t(greetingKey())}
        description={t("home.howDoing", { name: data.studentName })}
      />

      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-8">
        <StudentIdCard
          className="mx-auto lg:mx-0"
          name={idStudent?.name || data.studentName}
          photoUrl={idStudent?.photoUrl ?? boot?.analytics?.student?.photoUrl}
          classLabel={idStudent?.class?.displayName}
          rollNo={idStudent?.rollNo}
          admissionNo={idStudent?.admissionNumber}
          academicYear={currentAcademicYearLabel()}
          schoolName={brand.name || idStudent?.schoolName || boot?.analytics?.student?.schoolName}
          logoUrl={brand.logoUrl}
        />
        <ParentHomeStats
          className="h-full"
          attendancePct={data.attendancePct}
          presentDays={data.presentDays}
          totalAttendanceDays={data.totalAttendanceDays}
          homeworkSubmitted={data.homeworkSubmitted}
          homeworkTotal={data.homeworkTotal}
          averageMarksPct={data.averageMarksPct}
          gradeLabel={data.gradeLabel}
          feePendingAmount={data.feePendingAmount}
        />
      </div>

      <BirthdayCard />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="lg:col-span-2">
          <ParentHomeCircularsSection circulars={data.circulars} />
        </div>
        <ParentHomeEventsPanel events={data.events} />
      </div>

      <ParentHomeUpdatesSection feeds={data.feeds} />
    </DiaryPage>
  );
}
