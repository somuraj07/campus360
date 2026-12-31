import SelectInput from "../../../../common/SelectInput";
import { SearchBox } from "../../../../common/ui";
import type { Class } from "../../types";

export function FeeTransactionsFilters({
  studentSearch,
  setStudentSearch,
  selectedCollectorUserId,
  setSelectedCollectorUserId,
  collectorOptions,
  selectedYear,
  setSelectedYear,
  yearOptions,
  selectedClassId,
  setSelectedClassId,
  classes,
  selectedSection,
  setSelectedSection,
  sectionLoading,
  sectionOptions,
}: {
  studentSearch: string;
  setStudentSearch: (v: string) => void;
  selectedCollectorUserId: string;
  setSelectedCollectorUserId: (v: string) => void;
  collectorOptions: Array<{ label: string; value: string }>;
  selectedYear: string;
  setSelectedYear: (v: string) => void;
  yearOptions: Array<{ label: string; value: string }>;
  selectedClassId: string;
  setSelectedClassId: (v: string) => void;
  classes: Class[];
  selectedSection: string;
  setSelectedSection: (v: string) => void;
  sectionLoading: boolean;
  sectionOptions: Array<{ label: string; value: string }>;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 border-b border-line px-5 py-4 sm:grid-cols-2 lg:grid-cols-12">
      <div className="sm:col-span-2 lg:col-span-4">
        <SearchBox
          value={studentSearch}
          onChange={setStudentSearch}
          placeholder="Search student name or ID"
          className="[&_input]:h-11"
        />
      </div>
      <div className="lg:col-span-2">
        <SelectInput value={selectedCollectorUserId} onChange={setSelectedCollectorUserId} options={collectorOptions} />
      </div>
      <div className="lg:col-span-2">
        <SelectInput value={selectedYear} onChange={setSelectedYear} options={yearOptions} />
      </div>
      <div className="lg:col-span-2">
        <SelectInput
          value={selectedClassId}
          onChange={setSelectedClassId}
          options={[{ label: "All classes", value: "" }, ...classes.map((c) => ({ label: c.name, value: c.id }))]}
        />
      </div>
      <div className="lg:col-span-2">
        <SelectInput
          value={selectedSection}
          onChange={setSelectedSection}
          disabled={!selectedClassId || sectionLoading}
          options={selectedClassId ? sectionOptions : [{ label: "All sections", value: "" }]}
        />
      </div>
    </div>
  );
}
