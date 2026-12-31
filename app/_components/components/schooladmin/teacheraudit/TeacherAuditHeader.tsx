"use client";

import { Search, Plus } from "lucide-react";
import { SaPageHeader, Segmented, TextInput, btnClass } from "../../common/ui";

function getCurrentAcademicYearStart(): number {
  const now = new Date();
  return now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
}

function makeAcademicYears(startYear = getCurrentAcademicYearStart()) {
  return Array.from({ length: 4 }, (_, index) => {
    const year = startYear - index;
    const value = `${year}-${year + 1}`;
    return { value, label: value };
  });
}

const DEFAULT_ACADEMIC_YEARS = makeAcademicYears();

function getNextAcademicYear(currentYears: { value: string }[]): string {
  let maxStart = getCurrentAcademicYearStart();
  for (const y of currentYears) {
    const m = y.value.match(/^(\d{4})-(\d{4})$/);
    if (m) maxStart = Math.max(maxStart, parseInt(m[1], 10));
  }
  return `${maxStart + 1}-${maxStart + 2}`;
}

interface TeacherAuditHeaderProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  academicYear: string;
  onAcademicYearChange: (value: string) => void;
  academicYears: { value: string; label: string }[];
  onAddAcademicYear?: (newYear: string) => void;
  recordCount: number;
  onSearchSubmit?: () => void;
  placeholder?: string;
}

export default function TeacherAuditHeader({
  searchValue,
  onSearchChange,
  academicYear,
  onAcademicYearChange,
  academicYears,
  onAddAcademicYear,
  recordCount,
  onSearchSubmit,
  placeholder = "Search teacher...",
}: TeacherAuditHeaderProps) {
  const years = academicYears.length > 0 ? academicYears : DEFAULT_ACADEMIC_YEARS;

  const handleNewYear = () => {
    const nextYear = getNextAcademicYear(years);
    if (!years.some((y) => y.value === nextYear)) {
      onAddAcademicYear?.(nextYear);
    }
    onAcademicYearChange(nextYear);
  };
  return (
    <SaPageHeader
      eyebrow="Staff"
      title="Teacher audit"
      description={`Recognise achievements and record concerns · ${recordCount} record${recordCount === 1 ? "" : "s"} in ${academicYear}`}
      actions={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center md:w-auto">
          <TextInput
            icon={Search}
            type="search"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSearchSubmit?.()}
            placeholder={placeholder}
            aria-label="Search teacher"
            className="h-10 sm:w-56"
          />
          <div className="flex items-center gap-1.5">
            <Segmented
              value={academicYear}
              onChange={onAcademicYearChange}
              options={years.map((y) => ({ value: y.value, label: y.label }))}
              className="max-w-full overflow-x-auto"
            />
            <button type="button" onClick={handleNewYear} className={btnClass("ghost", "sm")} title="Start the next academic year">
              <Plus size={14} />
              <span className="sr-only sm:not-sr-only">New year</span>
            </button>
          </div>
        </div>
      }
    />
  );
}
