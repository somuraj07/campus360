"use client";

import type { ReactNode } from "react";
import { IdCard, Users } from "lucide-react";
import { Sheet } from "../../kit/diary";
import type { StudentProfile } from "./parentProfileTypes";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

export function DetailList({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line-subtle">
      {rows.map(({ label, value }) => (
        <div key={label} className="grid grid-cols-[minmax(7rem,40%)_1fr] gap-3 px-4 py-3 text-sm sm:px-6">
          <dt className="text-fg-subtle">{label}</dt>
          <dd className="min-w-0 break-words font-medium text-fg">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function StudentDetailsSection({
  student: s,
  userMobile,
}: {
  student: StudentProfile["student"];
  userMobile: string | null | undefined;
}) {
  const { t } = useParentT();
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
      <Sheet title={t("profile.details.title")} icon={IdCard} bodyClassName="">
        <DetailList
          rows={[
            { label: t("profile.f.fullName"), value: s.name },
            { label: t("profile.f.admNo"), value: s.admissionNumber },
            { label: t("profile.f.class"), value: s.class?.displayName },
            { label: t("profile.f.rollNo"), value: s.rollNo },
            { label: t("profile.f.gender"), value: s.gender },
            { label: t("profile.f.dob"), value: s.dob },
            { label: t("profile.f.age"), value: s.age !== null ? t("profile.f.ageYears", { n: s.age }) : "" },
            { label: t("profile.f.prevSchool"), value: s.previousSchool },
            { label: t("profile.f.status"), value: s.status || t("profile.f.active") },
          ]}
        />
      </Sheet>
      <Sheet title={t("profile.contact.title")} icon={Users} bodyClassName="">
        <DetailList
          rows={[
            { label: t("profile.f.father"), value: s.fatherName },
            ...(s.motherName ? [{ label: t("profile.f.mother"), value: s.motherName }] : []),
            { label: t("profile.f.phone"), value: s.phone || userMobile || "" },
            { label: t("profile.f.email"), value: s.email },
            { label: t("profile.f.address"), value: s.address },
          ]}
        />
      </Sheet>
    </div>
  );
}
