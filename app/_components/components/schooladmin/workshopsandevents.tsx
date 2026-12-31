"use client";

import { useState } from "react";
import { SaPage, SaPageHeader, btnClass } from "../common/ui";
import CreateHub from "./workshops/CreateHub";
import CreateEventForm from "./workshops/CreateEventForm";
import EventDetailsModal from "./workshops/EventDetailsModal";
import DeleteEventModal from "./workshops/DeleteEventModal";
import { Plus, X } from "lucide-react";
import { useWorkshopsAndEventsState, WorkshopsStatTiles, WorkshopsEventsList } from "./shared/workshops-and-events";

export default function WorkshopsAndEventsTab() {
  const [view, setView] = useState<"events" | "certificates">("events");
  const {
    activeAction,
    setActiveAction,
    events,
    loadingEvents,
    eventsError,
    detailsOpen,
    setDetailsOpen,
    setSelectedEventId,
    detailsLoading,
    detailsError,
    eventDetails,
    setEventDetails,
    setDetailsError,
    editingEvent,
    setEditingEvent,
    deleteTarget,
    setDeleteTarget,
    deleteLoading,
    formRef,
    setCurrentPage,
    pageSize,
    handleEventUpsert,
    stats,
    totalPages,
    clampedPage,
    pagedEventsWithStatus,
    handleDeleteConfirm,
  } = useWorkshopsAndEventsState();

  const formOpen = activeAction === "workshop";

  return (
    <SaPage>
        <SaPageHeader
          eyebrow="Activities"
          title="Workshops & Events"
          description="Plan, manage, and issue certificates for workshops and events"
          actions={
            <button
              type="button"
              aria-expanded={formOpen}
              className={btnClass(formOpen ? "secondary" : "primary")}
              onClick={() => {
                if (formOpen) {
                  setActiveAction("none");
                  return;
                }
                setEditingEvent(null);
                setView("events");
                setActiveAction("workshop");
              }}
            >
              {formOpen ? <X size={16} /> : <Plus size={16} />}
              {formOpen ? "Cancel" : "Create Event"}
            </button>
          }
        />

        <WorkshopsStatTiles stats={stats} />

        <nav
          role="tablist"
          aria-label="Workshops sections"
          className="sticky top-0 z-20 -mx-1 flex gap-1 overflow-x-auto border-b border-line bg-canvas/95 px-1 backdrop-blur supports-[backdrop-filter]:bg-canvas/80"
        >
          {(
            [
              ["events", "Events", events.length],
              ["certificates", "Certificates", null],
            ] as const
          ).map(([value, label, count]) => {
            const active = view === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(value)}
                className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
                  active ? "border-primary text-fg" : "border-transparent text-fg-subtle hover:border-line-strong hover:text-fg"
                }`}
              >
                {label}
                {count ? (
                  <span
                    className={`rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums ${
                      active ? "bg-primary/10 text-primary" : "bg-elev-2 text-fg-subtle"
                    }`}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div role="tabpanel" hidden={view !== "certificates"}>
          <CreateHub events={events} />
        </div>

        {activeAction === "workshop" && view === "events" && (
          <div ref={formRef}>
            <CreateEventForm
              onCancel={() => {
                setActiveAction("none");
                setEditingEvent(null);
              }}
              onCreated={handleEventUpsert}
              initialEvent={editingEvent}
            />
          </div>
        )}

        <EventDetailsModal
          open={detailsOpen}
          onClose={() => {
            setDetailsOpen(false);
            setSelectedEventId(null);
            setEventDetails(null);
            setDetailsError(null);
          }}
          loading={detailsLoading}
          error={detailsError}
          event={eventDetails}
          showEnrolledStudents
        />

        <DeleteEventModal
          open={Boolean(deleteTarget)}
          title={deleteTarget?.title}
          loading={deleteLoading}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteConfirm}
        />

        <div role="tabpanel" hidden={view !== "events"}>
        <WorkshopsEventsList
          loadingEvents={loadingEvents}
          events={events}
          eventsError={eventsError}
          pagedEventsWithStatus={pagedEventsWithStatus}
          pageSize={pageSize}
          clampedPage={clampedPage}
          totalPages={totalPages}
          setCurrentPage={setCurrentPage}
          onViewDetails={(eventId) => {
            setSelectedEventId(eventId);
            setDetailsOpen(true);
          }}
          onEdit={(event) => {
            setEditingEvent(event);
            setActiveAction("workshop");
          }}
          onDelete={(event) => setDeleteTarget(event)}
        />
        </div>
    </SaPage>
  );
}
