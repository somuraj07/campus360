"use client";

import type { ReactNode } from "react";
import { Cake, IndianRupee, Mail, MapPin, Pencil, Phone } from "lucide-react";
import { Badge, btnClass } from "../../../common/ui";
import { formatStoredAddressForDisplay } from "@/lib/students/studentAddressFormat";
import { formatDobDisplay } from "@/lib/dobCalendar";
import { getResidencyLabel, type ProfileSidebarProps } from "./shared";
import { useProfileSidebarState } from "./shared";
import { EditStudentModal } from "./shared";
import { EditParentModal } from "./shared";
import ResidencyConversionModal from "./ResidencyConversionModal";

export type { SidebarSavedPatch } from "./shared";

export const StudentProfileHeader = (props: ProfileSidebarProps & { isInactive?: boolean }) => {
  const {
    student,
    fatherName = "",
    fatherPhone = "",
    motherName = "",
    motherPhone = "",
    residencyType = "Day Scholar",
    onOpenFees,
    onFeesHover,
    feesRecordingDisabled = false,
    isInactive = false,
  } = props;
  const normalizedAddress = formatStoredAddressForDisplay(student.address || "");

  const {
    studentModalOpen,
    setStudentModalOpen,
    parentModalOpen,
    setParentModalOpen,
    saving,
    sName,
    setSName,
    sEmail,
    setSEmail,
    sPhone,
    setSPhone,
    sAddress,
    setSAddress,
    sRoll,
    setSRoll,
    sDob,
    setSDob,
    sClassId,
    setSClassId,
    sGender,
    setSGender,
    sResidency,
    setSResidency,
    pFatherName,
    setPFatherName,
    pFatherPhone,
    setPFatherPhone,
    pMotherName,
    setPMotherName,
    pMotherPhone,
    setPMotherPhone,
    canEdit,
    openStudentModal,
    classOptions,
    saveStudent,
    saveParent,
    conversionOpen,
    setConversionOpen,
    conversionPreview,
    setConversionPreview,
    conversionTransportKey,
    conversionSaving,
    residencyPeriods,
    residencyYearLabel,
    chooseConversionTransport,
    confirmConversion,
  } = useProfileSidebarState(props);

  const ageLabel = student.age && student.age !== "-" ? `${student.age} yrs` : null;
  const dobLabel = student.dob ? formatDobDisplay(student.dob) : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-elev-1">
      {/* Identity */}
      <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          {student.photoUrl ? (
            <img
              src={student.photoUrl}
              alt={student.name}
              className="h-20 w-20 shrink-0 rounded-2xl object-cover ring-1 ring-line"
            />
          ) : (
            <span
              aria-hidden
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-2xl font-semibold text-primary"
            >
              {initialsOf(student.name)}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="break-words text-xl font-semibold leading-tight tracking-tight text-fg sm:text-2xl">
              {student.name}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-fg-subtle">
              <span className="font-mono text-[13px]" title="Admission number">
                {student.id}
              </span>
              <span aria-hidden className="text-fg-faint">·</span>
              <span>{student.className}</span>
              {student.rollNo ? (
                <>
                  <span aria-hidden className="text-fg-faint">·</span>
                  <span>Roll {student.rollNo}</span>
                </>
              ) : null}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {isInactive ? (
                <Badge tone="red" dot>
                  Inactive
                </Badge>
              ) : (
                <Badge tone="green" dot>
                  Active
                </Badge>
              )}
              <Badge tone="navy">{getResidencyLabel(residencyType)}</Badge>
              {dobLabel || ageLabel ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-fg-muted">
                  <Cake size={12} aria-hidden />
                  {[dobLabel, ageLabel].filter(Boolean).join(" · ")}
                </span>
              ) : null}
            </div>
            {residencyPeriods.length > 0 ? (
              <p className="mt-2 text-xs leading-snug text-fg-subtle">
                {residencyYearLabel ? `${residencyYearLabel}: ` : ""}
                {residencyPeriods
                  .map(
                    (period) =>
                      `${period.months} mo ${period.title}${period.transportLabel ? ` (${period.transportLabel})` : ""}`
                  )
                  .join(" · ")}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openStudentModal}
            disabled={!canEdit}
            className={btnClass("secondary")}
            title="Edit student details"
          >
            <Pencil size={15} />
            Edit student
          </button>
          <button
            type="button"
            onClick={feesRecordingDisabled ? undefined : onOpenFees}
            onMouseEnter={feesRecordingDisabled ? undefined : onFeesHover}
            onFocus={feesRecordingDisabled ? undefined : onFeesHover}
            disabled={feesRecordingDisabled}
            className={btnClass("primary")}
            title={feesRecordingDisabled ? "Inactive students — fees cannot be recorded" : "Open fees sheet"}
          >
            <IndianRupee size={15} />
            Collect fees
          </button>
        </div>
      </div>

      {/* Contact + guardians */}
      <div className="grid grid-cols-1 divide-y divide-line border-t border-line bg-surface/40 md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="min-w-0 px-5 py-4 sm:px-6">
          <p className={SECTION_LABEL}>Contact</p>
          <ul className="space-y-1.5 text-sm text-fg">
            <li className="flex min-w-0 items-start gap-2">
              <Mail size={14} className="mt-0.5 shrink-0 text-fg-faint" aria-hidden />
              <span className="min-w-0 break-all">{student.email || "—"}</span>
            </li>
            <li className="flex items-start gap-2">
              <Phone size={14} className="mt-0.5 shrink-0 text-fg-faint" aria-hidden />
              <span className="tabular-nums">{student.phone || "—"}</span>
            </li>
            <li className="flex min-w-0 items-start gap-2">
              <MapPin size={14} className="mt-0.5 shrink-0 text-fg-faint" aria-hidden />
              <span className="line-clamp-3 break-words leading-snug text-fg-muted">{normalizedAddress || "—"}</span>
            </li>
          </ul>
        </div>
        <GuardianBlock label="Father / Guardian" name={fatherName} phone={fatherPhone} />
        <GuardianBlock
          label="Mother"
          name={motherName}
          phone={motherPhone}
          action={
            <button
              type="button"
              onClick={() => setParentModalOpen(true)}
              disabled={!canEdit}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
              title="Edit parent / guardian details"
            >
              <Pencil size={12} />
              Edit parents
            </button>
          }
        />
      </div>

      {studentModalOpen ? (
        <EditStudentModal
          sName={sName}
          onSNameChange={setSName}
          sEmail={sEmail}
          onSEmailChange={setSEmail}
          sPhone={sPhone}
          onSPhoneChange={setSPhone}
          sAddress={sAddress}
          onSAddressChange={setSAddress}
          sRoll={sRoll}
          onSRollChange={setSRoll}
          sClassId={sClassId}
          onSClassIdChange={setSClassId}
          classOptions={classOptions}
          sDob={sDob}
          onSDobChange={setSDob}
          sGender={sGender}
          onSGenderChange={setSGender}
          sResidency={sResidency}
          onSResidencyChange={setSResidency}
          saving={saving}
          onClose={() => setStudentModalOpen(false)}
          onSave={() => void saveStudent()}
        />
      ) : null}

      {parentModalOpen ? (
        <EditParentModal
          pFatherName={pFatherName}
          onPFatherNameChange={setPFatherName}
          pFatherPhone={pFatherPhone}
          onPFatherPhoneChange={setPFatherPhone}
          pMotherName={pMotherName}
          onPMotherNameChange={setPMotherName}
          pMotherPhone={pMotherPhone}
          onPMotherPhoneChange={setPMotherPhone}
          saving={saving}
          onClose={() => setParentModalOpen(false)}
          onSave={() => void saveParent()}
        />
      ) : null}
      {conversionOpen && conversionPreview ? (
        <ResidencyConversionModal
          preview={conversionPreview}
          transportKey={conversionTransportKey}
          saving={conversionSaving}
          onTransportKey={(key) => void chooseConversionTransport(key)}
          onClose={() => {
            if (conversionSaving) return;
            setConversionOpen(false);
            setConversionPreview(null);
          }}
          onConfirm={() => void confirmConversion()}
        />
      ) : null}
    </section>
  );
};

const SECTION_LABEL = "mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-fg-subtle";

function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?"
  );
}

function GuardianBlock({
  label,
  name,
  phone,
  action,
}: {
  label: string;
  name: string;
  phone: string;
  action?: ReactNode;
}) {
  return (
    <div className="min-w-0 px-5 py-4 sm:px-6">
      <div className="flex items-start justify-between gap-2">
        <p className={SECTION_LABEL}>{label}</p>
        {action}
      </div>
      {name?.trim() ? (
        <p className="break-words text-sm font-semibold text-fg">{name}</p>
      ) : (
        <p className="text-sm text-fg-faint">Not provided</p>
      )}
      <p className="mt-1 flex items-center gap-2 text-sm text-fg-muted tabular-nums">
        <Phone size={14} className="shrink-0 text-fg-faint" aria-hidden />
        {phone?.trim() || "—"}
      </p>
    </div>
  );
}
