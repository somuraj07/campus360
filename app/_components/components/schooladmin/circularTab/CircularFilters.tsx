"use client";

import { Users, GraduationCap } from "lucide-react";
import { SearchBox, Segmented, SelectInput } from "../../common/ui";
import { IMPORTANCE_LEVELS } from "@/lib/constants";
import { useClasses } from "@/app/_components/hooks/useClasses";

const RECIPIENT_OPTIONS = [
  { value: "all", label: "All Recipients" },
  { value: "teachers", label: "Teachers" },
  { value: "parents", label: "Parents" },
  { value: "students", label: "Students" },
  { value: "staff", label: "Staff" },
];

interface Props {
  search: string;
  onSearch: (v: string) => void;
  importance: string;
  onImportance: (v: string) => void;
  recipient: string;
  onRecipient: (v: string) => void;
  classId: string;
  onClassId: (v: string) => void;
}

export default function CircularFilters({
  search,
  onSearch,
  importance,
  onImportance,
  recipient,
  onRecipient,
  classId,
  onClassId,
}: Props) {
  const { classes } = useClasses();

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-elev-1 p-4 lg:flex-row lg:items-center">
      <SearchBox value={search} onChange={onSearch} placeholder="Search subject or reference" className="lg:w-72" />
      <Segmented
        value={importance}
        onChange={onImportance}
        options={["All Importance", ...IMPORTANCE_LEVELS].map((opt) => ({
          value: opt,
          label: opt === "All Importance" ? "All" : opt,
        }))}
        className="self-start"
      />
      <div className="grid grid-cols-2 gap-2 lg:ml-auto lg:w-[26rem]">
        <SelectInput value={recipient} onChange={(e) => onRecipient(e.target.value)} icon={Users} aria-label="Recipients" className="h-10">
          {RECIPIENT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </SelectInput>
        <SelectInput value={classId} onChange={(e) => onClassId(e.target.value)} icon={GraduationCap} aria-label="Class" className="h-10">
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.section ? ` - ${c.section}` : ""}
            </option>
          ))}
        </SelectInput>
      </div>
    </div>
  );
}
