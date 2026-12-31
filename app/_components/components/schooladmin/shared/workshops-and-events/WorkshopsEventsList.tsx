import { CalendarDays } from "lucide-react";
import { Alert, EmptyState, btnClass } from "../../../common/ui";
import TimellyLoader from "../../../common/TimellyLoader";
import EventCard from "../../workshops/EventCard";
import type { EventItem } from "./workshopsAndEventsTypes";

export function WorkshopsEventsList({
  loadingEvents,
  events,
  eventsError,
  pagedEventsWithStatus,
  pageSize,
  clampedPage,
  totalPages,
  setCurrentPage,
  onViewDetails,
  onEdit,
  onDelete,
}: {
  loadingEvents: boolean;
  events: EventItem[];
  eventsError: string | null;
  pagedEventsWithStatus: Array<{ event: EventItem; status: "upcoming" | "completed" }>;
  pageSize: number;
  clampedPage: number;
  totalPages: number;
  setCurrentPage: (updater: (p: number) => number) => void;
  onViewDetails: (eventId: string) => void;
  onEdit: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
}) {
  return (
    <section className="space-y-4">
      {loadingEvents && events.length > 0 ? <p className="text-xs text-fg-subtle">Refreshing events…</p> : null}

      {eventsError && (
        <Alert tone="error">{eventsError}</Alert>
      )}

      {loadingEvents && events.length === 0 && !eventsError && (
        <TimellyLoader
          compact
          title="Loading workshops"
          steps={["Events", "Registrations", "Schedules"]}
        />
      )}

      {!loadingEvents && events.length === 0 && !eventsError && (
        <div className="rounded-2xl border border-dashed border-line">
          <EmptyState icon={CalendarDays} title="No workshops or events yet" description="Use Create Event to plan the first one." />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {pagedEventsWithStatus.map(({ event, status }) => (
          <EventCard
            key={event.id}
            title={event.title}
            description={event.description}
            eventDate={event.eventDate}
            location={event.location}
            mode={event.mode}
            registrations={event._count?.registrations ?? 0}
            maxSeats={event.maxSeats}
            teacherName={event.teacher?.name ?? ""}
            status={status}
            photo={event.photo}
            additionalInfo={event.additionalInfo}
            onViewDetails={() => onViewDetails(event.id)}
            onEdit={() => onEdit(event)}
            onDelete={() => onDelete(event)}
          />
        ))}
      </div>

      {events.length > pageSize && (
        <div className="flex items-center justify-between pt-3">
          <span className="text-xs text-fg-subtle">
            Page {clampedPage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={clampedPage === 1}
              className={btnClass("secondary", "sm")}
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={clampedPage === totalPages}
              className={btnClass("secondary", "sm")}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
