"use client";

import { Award } from "lucide-react";
import { Alert } from "../../common/ui";
import SuccessPopup from "./SuccessPopup";
import type { HubEvent } from "./shared";
import { useCreateHubState } from "./shared";
import { WorkshopAndCertificatePanel } from "./shared";
import { NamePositionStylePanel } from "./shared";
import { StudentSelectionPanel } from "./shared";

interface CreateHubProps {
  events: HubEvent[];
}

export default function CreateHub({ events }: CreateHubProps) {
  const {
    selectedEventId,
    setSelectedEventId,
    certificateFile,
    certificateUrl,
    namePosition,
    nameTextStyle,
    setNameTextStyle,
    students,
    selectedStudentIds,
    loadingStudents,
    uploadingCert,
    assigning,
    assignProgress,
    showPopup,
    setShowPopup,
    popupStage,
    error,
    previewImgSize,
    selectedEvent,
    handleCertUpload,
    toggleStudent,
    selectAll,
    deselectAll,
    createTemplateAndAssign,
    selectedCount,
    canAssign,
    handlePreviewClick,
    handlePreviewImgLoad,
  } = useCreateHubState({ events });

  return (
    <section className="rounded-2xl border border-line bg-elev-1 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Award size={16} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-fg">Issue certificates</h2>
          <ol className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-subtle">
            <li><span className="font-semibold text-fg">1</span> Pick an event</li>
            <li><span className="font-semibold text-fg">2</span> Upload the certificate design</li>
            <li><span className="font-semibold text-fg">3</span> Click where the name goes</li>
            <li><span className="font-semibold text-fg">4</span> Choose students and assign</li>
          </ol>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-3 gap-6 xl:gap-8">
        <WorkshopAndCertificatePanel
          events={events}
          selectedEventId={selectedEventId}
          onSelectEvent={setSelectedEventId}
          uploadingCert={uploadingCert}
          certificateUrl={certificateUrl}
          certificateFile={certificateFile}
          onCertUpload={(e) => void handleCertUpload(e)}
        />

        {/* Right: Name Position & Enrolled Students */}
        <div className="xl:col-span-2 space-y-6">
          <NamePositionStylePanel
            certificateUrl={certificateUrl}
            previewImgSize={previewImgSize}
            namePosition={namePosition}
            onPreviewClick={handlePreviewClick}
            onPreviewImgLoad={handlePreviewImgLoad}
            nameTextStyle={nameTextStyle}
            onNameTextStyleChange={setNameTextStyle}
          />

          <StudentSelectionPanel
            selectedEvent={selectedEvent}
            loadingStudents={loadingStudents}
            students={students}
            selectedStudentIds={selectedStudentIds}
            onToggleStudent={toggleStudent}
            onSelectAll={selectAll}
            onDeselectAll={deselectAll}
            assigning={assigning}
            assignProgress={assignProgress}
            canAssign={canAssign}
            onAssign={() => void createTemplateAndAssign()}
            selectedCount={selectedCount}
          />
        </div>
      </div>

      <SuccessPopup
        open={showPopup}
        title={
          popupStage === "done"
            ? "Certificates Assigned"
            : "Generating Certificates..."
        }
        description={
          popupStage === "done"
            ? `${selectedCount} certificate(s) issued successfully`
            : "Applying name overlay and uploading..."
        }
        onClose={() => setShowPopup(false)}
      />
    </section>
  );
}
