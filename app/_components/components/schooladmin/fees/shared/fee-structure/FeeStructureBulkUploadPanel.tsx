import type { RefObject } from "react";
import { Download, Upload } from "lucide-react";
import { btnClass } from "../../../../common/ui";

export function FeeStructureBulkUploadPanel({
  bulkInputRef,
  bulkFile,
  setBulkFile,
  bulkUploading,
  bulkResult,
  onDownloadTemplate,
  onUpload,
}: {
  bulkInputRef: RefObject<HTMLInputElement | null>;
  bulkFile: File | null;
  setBulkFile: (f: File | null) => void;
  bulkUploading: boolean;
  bulkResult: {
    updatedClasses: number;
    updated: Array<{ label: string; components: number }>;
    failed: Array<{ row: number; message: string }>;
  } | null;
  onDownloadTemplate: () => void;
  onUpload: () => void;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-line bg-elev-1 p-5">
      <h2 className="text-[15px] font-semibold text-fg">Bulk upload from Excel</h2>
      <p className="text-sm text-fg-muted">
        One row per fee head. Use columns{" "}
        <span className="font-medium text-fg">ClassName</span>,{" "}
        <span className="font-medium text-fg">Section</span> (blank if your class has no section),{" "}
        <span className="font-medium text-fg">ComponentName</span>,{" "}
        <span className="font-medium text-fg">Amount</span>. Class names must match your school
        classes exactly.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <button type="button" onClick={onDownloadTemplate} className={btnClass("secondary", "sm")}>
          <Download size={14} />
          Download template
        </button>
        <input
          ref={bulkInputRef}
          type="file"
          accept=".xlsx,.xls"
          onChange={(e) => setBulkFile(e.target.files?.[0] ?? null)}
          className="w-full max-w-md text-sm text-fg-muted file:mr-3 file:rounded-lg file:border-0 file:bg-elev-2 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-fg hover:file:bg-elev-3"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onUpload} disabled={bulkUploading || !bulkFile} className={btnClass("primary")}>
          <Upload size={15} />
          {bulkUploading ? "Uploading…" : "Upload & apply"}
        </button>
        {bulkFile ? (
          <span className="self-center text-xs text-fg-subtle">Selected: {bulkFile.name}</span>
        ) : null}
      </div>
      {bulkResult ? (
        <div className="rounded-xl border border-line bg-surface p-4 text-sm">
          <p className="font-medium text-fg">
            Updated {bulkResult.updatedClasses} class{bulkResult.updatedClasses === 1 ? "" : "es"}.
          </p>
          {bulkResult.updated.length > 0 ? (
            <ul className="mt-2 list-inside list-disc text-fg-muted">
              {bulkResult.updated.map((u) => (
                <li key={u.label}>
                  {u.label} — {u.components} head{u.components === 1 ? "" : "s"}
                </li>
              ))}
            </ul>
          ) : null}
          {bulkResult.failed.length > 0 ? (
            <div className="mt-3 border-t border-line pt-2">
              <p className="font-medium text-amber-700 dark:text-amber-300">Issues ({bulkResult.failed.length})</p>
              <ul className="mt-1 max-h-40 list-inside list-disc overflow-y-auto text-fg-muted">
                {bulkResult.failed.map((f, i) => (
                  <li key={i}>
                    {f.row > 0 ? `Row ${f.row}: ` : ""}
                    {f.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
