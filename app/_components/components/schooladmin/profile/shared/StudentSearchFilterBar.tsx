import SelectInput from "../../../common/SelectInput";
import { StudentSearchAutocomplete } from "../components/StudentSearchAutocomplete";
import type { StudentOption } from "./types";

type SelectOption = { label: string; value: string };

export function StudentSearchFilterBar({
  students,
  searchQuery,
  onSearchChange,
  onSelectStudent,
  selectedId,
  onSelectedIdChange,
  filterClass,
  onFilterClassChange,
  filterSection,
  onFilterSectionChange,
  filterStatus,
  onFilterStatusChange,
  statusOptions,
  classOptions,
  sectionOptions,
  studentSelectOptions,
}: {
  students: StudentOption[];
  searchQuery: string;
  onSearchChange: (v: string) => void;
  onSelectStudent: (student: StudentOption) => void;
  selectedId: string | null;
  onSelectedIdChange: (id: string | null) => void;
  filterClass: string;
  onFilterClassChange: (v: string) => void;
  filterSection: string;
  onFilterSectionChange: (v: string) => void;
  filterStatus: "all" | "active" | "inactive";
  onFilterStatusChange: (v: "all" | "active" | "inactive") => void;
  statusOptions: SelectOption[];
  classOptions: SelectOption[];
  sectionOptions: SelectOption[];
  studentSelectOptions: SelectOption[];
}) {
  return (
    <section className="relative isolate z-20 min-w-0 overflow-visible rounded-2xl border border-line bg-elev-1 p-4 sm:p-5">
      <div className="grid grid-cols-1 gap-3 overflow-visible sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="relative z-20 min-w-0 sm:col-span-2 lg:col-span-4">
          <StudentSearchAutocomplete
            students={students}
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onSelectStudent={onSelectStudent}
            selectedId={selectedId}
            classFilter={filterClass}
            sectionFilter={filterSection}
            statusFilter={filterStatus}
          />
        </div>
        <div className="lg:col-span-2">
          <SelectInput
            label="Status"
            value={filterStatus}
            onChange={(v) => onFilterStatusChange(v as "all" | "active" | "inactive")}
            options={statusOptions}
          />
        </div>
        <div className="lg:col-span-2">
          <SelectInput label="Class" value={filterClass} onChange={onFilterClassChange} options={classOptions} />
        </div>
        <div className="lg:col-span-2">
          <SelectInput label="Section" value={filterSection} onChange={onFilterSectionChange} options={sectionOptions} />
        </div>
        <div className="lg:col-span-2">
          <SelectInput
            label={`Students (${students.length.toLocaleString("en-IN")})`}
            value={selectedId ?? ""}
            onChange={(value) => onSelectedIdChange(value || null)}
            options={[{ label: "Select student", value: "" }, ...studentSelectOptions]}
          />
        </div>
      </div>
    </section>
  );
}
