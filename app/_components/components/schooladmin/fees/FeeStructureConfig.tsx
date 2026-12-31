"use client";

import { Layers, Plus, Pencil, Upload } from "lucide-react";
import { EmptyState, Panel, btnClass } from "../../common/ui";
import type { Class, FeeStructure } from "./types";
import { useFeeStructureConfigState, FeeStructureBulkUploadPanel, FeeStructureEditor } from "./shared/fee-structure";

interface FeeStructureConfigProps {
  classes: Class[];
  structures: FeeStructure[];
  onSuccess: () => void;
}

export default function FeeStructureConfig({
  classes,
  structures,
  onSuccess,
}: FeeStructureConfigProps) {
  const {
    editingId,
    structureClassId,
    setStructureClassId,
    components,
    setComponents,
    saving,
    deleting,
    bulkOpen,
    setBulkOpen,
    bulkFile,
    setBulkFile,
    bulkUploading,
    bulkResult,
    setBulkResult,
    bulkInputRef,
    downloadBulkTemplate,
    handleBulkUpload,
    startEdit,
    startNew,
    cancelEdit,
    handleSave,
    handleDelete,
  } = useFeeStructureConfigState({ classes, onSuccess });

  const totalOf = (comps: Array<{ amount: number }>) => comps.reduce((a, c) => a + (Number(c.amount) || 0), 0);
  const sorted = [...structures].sort((a, b) =>
    `${a.class.name}-${a.class.section ?? ""}`.localeCompare(`${b.class.name}-${b.class.section ?? ""}`, undefined, {
      numeric: true,
    })
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-elev-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-3xl text-sm text-fg-muted">
          A student&apos;s total is <span className="font-medium text-fg">only the sum of these heads</span> plus any
          extra fees — nothing is added automatically. Saving a class updates every student already in it.
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => {
              setBulkOpen((v) => !v);
              if (bulkOpen) setBulkResult(null);
            }}
            className={btnClass("secondary")}
          >
            <Upload size={16} />
            {bulkOpen ? "Close bulk upload" : "Bulk upload"}
          </button>
          <button type="button" onClick={startNew} className={btnClass("primary")}>
            <Plus size={16} />
            Add class
          </button>
        </div>
      </div>

      {bulkOpen ? (
        <FeeStructureBulkUploadPanel
          bulkInputRef={bulkInputRef}
          bulkFile={bulkFile}
          setBulkFile={setBulkFile}
          bulkUploading={bulkUploading}
          bulkResult={bulkResult}
          onDownloadTemplate={downloadBulkTemplate}
          onUpload={handleBulkUpload}
        />
      ) : null}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Panel
          title="Classes"
          description={`${structures.length} configured`}
          icon={Layers}
          bodyClassName="p-0"
        >
          {sorted.length === 0 ? (
            <EmptyState icon={Layers} title="No class structures" description="Add a class to set its fee heads." />
          ) : (
            <ul className="max-h-[70vh] divide-y divide-line-subtle overflow-y-auto">
              {sorted.map((st) => {
                const comps = st.components as Array<{ amount: number }>;
                const active = editingId === st.id;
                return (
                  <li key={st.id}>
                    <button
                      type="button"
                      onClick={() => startEdit(st)}
                      className={`flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors ${
                        active ? "bg-primary/[0.06]" : "hover:bg-elev-2"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className={`block text-sm font-semibold ${active ? "text-primary" : "text-fg"}`}>
                          Class {st.class.name}
                          {st.class.section ? `-${st.class.section}` : ""}
                        </span>
                        <span className="mt-0.5 block text-xs text-fg-subtle">
                          {comps.length} head{comps.length === 1 ? "" : "s"}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-fg tabular-nums">
                        ₹{totalOf(comps).toLocaleString("en-IN")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        {editingId ? (
          <FeeStructureEditor
            editingId={editingId}
            classes={classes}
            structureClassId={structureClassId}
            setStructureClassId={setStructureClassId}
            components={components}
            setComponents={setComponents}
            saving={saving}
            deleting={deleting}
            onSave={handleSave}
            onCancel={cancelEdit}
            onDelete={handleDelete}
          />
        ) : (
          <div className="rounded-2xl border border-dashed border-line">
            <EmptyState
              icon={Pencil}
              title="Pick a class to edit"
              description="Choose a class on the left, or add a new class structure."
            />
          </div>
        )}
      </div>
    </div>
  );
}
