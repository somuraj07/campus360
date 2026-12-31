"use client";

import { useState, lazy, Suspense } from "react";
import { SaPage, SaPageHeader, LoadingBlock } from "../../common/ui";
import { ClipboardList, Download } from "lucide-react";

const TeacherReportCard = lazy(() => import("../../teacher/marks/ReportCard"));
const SchoolAdminDownloadReports = lazy(() => import("./DownloadReports"));
const DownloadClassPdf = lazy(() => import("./DownloadClassPdf"));

export default function SchoolAdminMarksTab() {
  const [subTab, setSubTab] = useState<"report-card" | "download">("download");

  return (
    <SaPage>
      <SaPageHeader
        eyebrow="Academics"
        title="Marks & reports"
        description="Download consolidated marks, or view and print student report cards."
      />

      <nav
        role="tablist"
        aria-label="Marks sections"
        className="sticky top-0 z-20 -mx-1 flex gap-1 overflow-x-auto border-b border-line bg-canvas/95 px-1 backdrop-blur supports-[backdrop-filter]:bg-canvas/80"
      >
        {(
          [
            ["download", "Download marks", Download],
            ["report-card", "Report cards", ClipboardList],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={subTab === value}
            onClick={() => setSubTab(value)}
            className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
              subTab === value ? "border-primary text-fg" : "border-transparent text-fg-subtle hover:border-line-strong hover:text-fg"
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </nav>

      <Suspense fallback={<LoadingBlock />}>
        {subTab === "report-card" ? (
          <div className="space-y-6">
            <DownloadClassPdf />
            <TeacherReportCard scope="school" />
          </div>
        ) : (
          <SchoolAdminDownloadReports />
        )}
      </Suspense>
    </SaPage>
  );
}
