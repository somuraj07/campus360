"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Download, FileBarChart } from "lucide-react";
import { Panel, SearchBox, btnClass, fieldClass, fieldLabelClass } from "../../common/ui";
import SelectInput from "../../common/SelectInput";
import InlinePagination from "../schooladmincomponents/InlinePagination";
import { isInactiveStudentStatus } from "@/lib/students/resolveStudentDisplayClass";
import { todayYmdLocal } from "@/lib/school/schoolDashboardCollection";
import {
  PAGE_SIZE,
  type ExportFormat,
  type FeeRecordsTableProps,
  type ReportPeriod,
  type StudentStatusFilter,
} from "./shared";
import { FeeRecordsRows } from "./shared";
import { UseFeeRecordsExportActions as useFeeRecordsExportActions } from "./shared";

export default function FeeRecordsTable({ fees, classes }: FeeRecordsTableProps) {
  const router = useRouter();
  const [searchName, setSearchName] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [studentStatusFilter, setStudentStatusFilter] = useState<StudentStatusFilter>("Active");
  const [selectedHead, setSelectedHead] = useState("");
  const [feeHeadOptions, setFeeHeadOptions] = useState<string[]>([]);
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>("DAY_WISE");
  const [reportDateFrom, setReportDateFrom] = useState(() => todayYmdLocal());
  const [reportDateTo, setReportDateTo] = useState(() => todayYmdLocal());
  const [reportMonth, setReportMonth] = useState(new Date().toISOString().slice(0, 7));
  const [reportYear, setReportYear] = useState(String(new Date().getFullYear()));
  const [academicYear, setAcademicYear] = useState(() => {
    const now = new Date();
    const start = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
    return `${start}-${start + 1}`;
  });
  const [exportFormat, setExportFormat] = useState<ExportFormat>("xlsx");
  const [page, setPage] = useState(1);

  const statusFilteredFees = fees.filter((f) => {
    const inactive = isInactiveStudentStatus(f.student.status);
    if (studentStatusFilter === "Active") return !inactive;
    if (studentStatusFilter === "Inactive") return inactive;
    return true;
  });

  const filteredFees = statusFilteredFees.filter((f) => {
    const name = (f.student.user?.name || "").toLowerCase();
    const q = searchName.toLowerCase();
    if (q && !name.includes(q)) return false;
    if (selectedClass && f.student.class?.id !== selectedClass) return false;
    return true;
  });

  useEffect(() => {
    setPage(1);
  }, [searchName, selectedClass, studentStatusFilter]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [structureRes, extraRes] = await Promise.all([
        fetch("/api/fees/structure", { credentials: "include" }),
        fetch("/api/fees/extra", { credentials: "include" }),
      ]);
      const structureData = (await structureRes.json().catch(() => ({}))) as {
        structures?: Array<{ components?: Array<{ name?: string }> }>;
      };
      const extraData = (await extraRes.json().catch(() => ({}))) as {
        extraFees?: Array<{ name?: string }>;
      };
      const names = new Set<string>();
      for (const structure of structureData.structures ?? []) {
        for (const component of structure.components ?? []) {
          const name = String(component?.name ?? "").trim();
          if (name) names.add(name);
        }
      }
      for (const extra of extraData.extraFees ?? []) {
        const name = String(extra?.name ?? "").trim();
        if (name) names.add(name);
      }
      if (!cancelled) {
        setFeeHeadOptions([...names].sort((a, b) => a.localeCompare(b)));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const totalPages = Math.max(1, Math.ceil(filteredFees.length / PAGE_SIZE));
  const paginatedFees = useMemo(
    () => filteredFees.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredFees, page]
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const classLabelById = new Map(
    classes.map((c) => [c.id, `${c.name}${c.section ? `-${c.section}` : ""}`])
  );

  const {
    feeDueExporting,
    exportFinalTemplate,
    exportAllClasses,
    exportFeeDueReport,
    exportSelectedClass,
  } = useFeeRecordsExportActions({
    periodState: { reportPeriod, reportDateFrom, reportDateTo, reportMonth, reportYear, academicYear },
    exportFormat,
    selectedClass,
    selectedHead,
    studentStatusFilter,
    statusFilteredFees,
    classLabelById,
  });

  const rangeLabel =
    filteredFees.length > PAGE_SIZE
      ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filteredFees.length)} of ${filteredFees.length.toLocaleString("en-IN")}`
      : `${filteredFees.length.toLocaleString("en-IN")} student${filteredFees.length === 1 ? "" : "s"}`;

  return (
    <div className="space-y-5">
      {/* Reports */}
      <Panel
        title="Collection report"
        description="Download collections for a period. Class and student-status filters from the table below also apply."
        icon={FileBarChart}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-3">
            <SelectInput
              label="Period"
              value={reportPeriod}
              onChange={(value) => setReportPeriod(value as ReportPeriod)}
              options={[
                { label: "Date range", value: "DAY_WISE" },
                { label: "Month", value: "MONTH_WISE" },
                { label: "Calendar year", value: "YEAR_WISE" },
                { label: "Academic year", value: "ACADEMIC_YEAR_WISE" },
              ]}
            />
          </div>
          {reportPeriod === "DAY_WISE" && (
            <>
              <label className="block lg:col-span-2">
                <span className={fieldLabelClass}>From</span>
                <input
                  type="date"
                  value={reportDateFrom}
                  max={reportDateTo || undefined}
                  onChange={(e) => {
                    const next = e.target.value;
                    setReportDateFrom(next);
                    if (reportDateTo && next > reportDateTo) setReportDateTo(next);
                  }}
                  className={fieldClass}
                />
              </label>
              <label className="block lg:col-span-2">
                <span className={fieldLabelClass}>To</span>
                <input
                  type="date"
                  value={reportDateTo}
                  min={reportDateFrom || undefined}
                  onChange={(e) => {
                    const next = e.target.value;
                    setReportDateTo(next);
                    if (reportDateFrom && next < reportDateFrom) setReportDateFrom(next);
                  }}
                  className={fieldClass}
                />
              </label>
            </>
          )}
          {reportPeriod === "MONTH_WISE" && (
            <label className="block lg:col-span-4">
              <span className={fieldLabelClass}>Month</span>
              <input type="month" value={reportMonth} onChange={(e) => setReportMonth(e.target.value)} className={fieldClass} />
            </label>
          )}
          {reportPeriod === "YEAR_WISE" && (
            <label className="block lg:col-span-4">
              <span className={fieldLabelClass}>Year</span>
              <input
                type="number"
                min={2000}
                max={2100}
                value={reportYear}
                onChange={(e) => setReportYear(e.target.value)}
                className={fieldClass}
                placeholder="e.g. 2026"
              />
            </label>
          )}
          {reportPeriod === "ACADEMIC_YEAR_WISE" && (
            <label className="block lg:col-span-4">
              <span className={fieldLabelClass}>Academic year</span>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className={fieldClass}
                placeholder="e.g. 2025-2026"
              />
            </label>
          )}
          <div className="lg:col-span-2">
            <SelectInput
              label="Fee head"
              value={selectedHead}
              onChange={setSelectedHead}
              options={[
                { label: "All fee heads", value: "" },
                ...feeHeadOptions.map((name) => ({ label: name, value: name })),
              ]}
            />
          </div>
          <div className="lg:col-span-1">
            <SelectInput
              label="Format"
              value={exportFormat}
              onChange={(value) => setExportFormat(value as ExportFormat)}
              options={[
                { label: "Excel", value: "xlsx" },
                { label: "CSV", value: "csv" },
                { label: "PDF", value: "pdf" },
              ]}
            />
          </div>
          <button
            type="button"
            onClick={() => void exportFinalTemplate()}
            disabled={feeDueExporting}
            className={`${btnClass("primary")} h-11 lg:col-span-2`}
          >
            <Download size={16} />
            {feeDueExporting ? "Preparing…" : "Download"}
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:items-center">
          <span className="text-xs font-medium text-fg-subtle sm:mr-1">More exports</span>
          <button
            type="button"
            onClick={() => void exportFeeDueReport()}
            disabled={feeDueExporting}
            className={btnClass("secondary", "sm")}
          >
            <Download size={14} />
            {feeDueExporting ? "Exporting…" : "Fee due report (Excel)"}
          </button>
          <button type="button" onClick={() => void exportAllClasses()} disabled={feeDueExporting} className={btnClass("secondary", "sm")}>
            <Download size={14} />
            All classes
          </button>
          <button
            type="button"
            onClick={() => void exportSelectedClass()}
            disabled={feeDueExporting || !selectedClass}
            title={selectedClass ? undefined : "Pick a class in the table filters first"}
            className={btnClass("secondary", "sm")}
          >
            <Download size={14} />
            Selected class
          </button>
        </div>
      </Panel>

      {/* Records */}
      <Panel title="Student fee records" description={rangeLabel} icon={ClipboardList} bodyClassName="p-0">
        <div className="grid grid-cols-1 gap-3 border-b border-line px-5 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <SearchBox value={searchName} onChange={setSearchName} placeholder="Search by student name" className="[&_input]:h-11" />
          </div>
          <SelectInput
            value={selectedClass}
            onChange={setSelectedClass}
            options={[
              { label: "All classes", value: "" },
              ...classes.map((c) => ({
                label: `${c.name}${c.section ? `-${c.section}` : ""}`,
                value: c.id,
              })),
            ]}
          />
          <SelectInput
            value={studentStatusFilter}
            onChange={(value) => setStudentStatusFilter(value as StudentStatusFilter)}
            options={[
              { label: "Active students", value: "Active" },
              { label: "Inactive students", value: "Inactive" },
              { label: "All students", value: "All" },
            ]}
          />
        </div>
        <FeeRecordsRows paginatedFees={paginatedFees} router={router} />
        {totalPages > 1 ? (
          <div className="border-t border-line px-5 py-3">
            <InlinePagination page={page} totalPages={totalPages} onChange={setPage} />
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
