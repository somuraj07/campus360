

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Award, CalendarDays, CheckCircle, List } from "lucide-react";
import { Alert, EmptyState, SearchBox, Segmented, TablePager } from "../../common/ui";
import { Stat, StatSheet, Sheet, DiaryPage, DiaryHeader } from "../kit/diary";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";
import EventCard from "../../schooladmin/workshops/EventCard";
import EventDetailsModal from "../../schooladmin/workshops/EventDetailsModal";
import ParentTimellyLoader from "../ParentTimellyLoader";
import { useSession } from "next-auth/react";
import { fetchParentEventsList, peekParentPortalAny } from "@/lib/parent/loadParentPortal";
import { fetchEventDetails } from "@/lib/api/eventDetails";
import { getErrorMessage, getErrorName } from "@/lib/errors/errorInfo";

/* ================= TYPES ================= */

interface EventItem {
  id: string;
  title: string;
  description?: string | null;
  eventDate?: string | null;
  location?: string | null;
  mode?: string | null;
  additionalInfo?: string | null;
  photo?: string | null;
  maxSeats?: number | null;
  hasCertificate?: boolean;
  teacher?: { name?: string | null; email?: string | null; photoUrl?: string | null } | null;
  _count?: { registrations: number };
}

function isPast(e: { eventDate?: string | null }) {
  if (!e.eventDate) return false;
  const t = new Date(e.eventDate).getTime();
  return !Number.isNaN(t) && t < Date.now();
}


/* ================= MAIN ================= */

export default function ParentWorkshopsTab() {
  const { data: session } = useSession();
  const { t } = useParentT();
  const studentId = session?.user?.studentId ?? null;
  const PAGE_SIZE = 6;
  const [when, setWhen] = useState<"upcoming" | "past" | "all">("upcoming");
  const [events, setEvents] = useState<EventItem[]>(() => {
    const peeked = peekParentPortalAny<{ events: EventItem[] }>("events", "all");
    return peeked?.events ?? [];
  });
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [eventDetails, setEventDetails] = useState<EventItem | null>(null);
  const [page, setPage] = useState(1);

  /* ================= FETCH EVENTS ================= */

  const fetchEvents = useCallback(async () => {
    if (!studentId) {
      setLoadingEvents(false);
      return;
    }
    const hasCache = events.length > 0;
    try {
      if (!hasCache) setLoadingEvents(true);
      setEventsError(null);

      const data = await fetchParentEventsList(studentId);
      setEvents(Array.isArray(data?.events) ? (data.events as EventItem[]) : []);
    } catch (err: unknown) {
      console.error("Failed to load workshops:", err);
      setEventsError("failed");
    } finally {
      setLoadingEvents(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reloads only when the student changes; events.length only gates the loading flag
  }, [studentId]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  /* ================= FETCH DETAILS ================= */

  useEffect(() => {
    if (!detailsOpen || !selectedEventId) return;

    const controller = new AbortController();

    const fetchDetails = async () => {
      try {
        setDetailsLoading(true);
        setDetailsError(null);

        const { ok, data } = await fetchEventDetails(selectedEventId, controller.signal);

        if (!ok)
          throw new Error(data?.message || "Failed to load event details");

        setEventDetails((data?.event as EventItem | undefined) ?? null);
      } catch (err: unknown) {
        if (getErrorName(err) === "AbortError") return;
        setDetailsError(getErrorMessage(err) || "Failed to load event details");
      } finally {
        setDetailsLoading(false);
      }
    };

    fetchDetails();
    return () => controller.abort();
  }, [detailsOpen, selectedEventId]);

  /* ================= FILTER ================= */

  const filteredEvents = useMemo(() => {
    const term = query.trim().toLowerCase();
    const list = events.filter((event) => {
      if (when === "upcoming" && isPast(event)) return false;
      if (when === "past" && !isPast(event)) return false;
      if (!term) return true;
      return [event.title, event.description, event.teacher?.name, event.location, event.mode]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
    // Upcoming: soonest first. Past/all: most recent first.
    const ts = (e: EventItem) => (e.eventDate ? new Date(e.eventDate).getTime() || 0 : 0);
    return list.sort((a, b) => (when === "upcoming" ? ts(a) - ts(b) : ts(b) - ts(a)));
  }, [events, query, when]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const paginatedEvents = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredEvents.slice(start, start + PAGE_SIZE);
  }, [filteredEvents, page]);

  useEffect(() => {
    setPage(1);
  }, [query, events.length, when]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  /* ================= STATS ================= */

  const stats = useMemo(() => {
    const completed = events.filter(isPast).length;
    return {
      total: events.length,
      completed,
      upcoming: events.length - completed,
      withCert: events.filter((e) => e.hasCertificate).length,
    };
  }, [events]);

  /* ================= UI ================= */

  return (
    <DiaryPage>
      <DiaryHeader eyebrow={t("common.yourChild")} title={t("nav.workshops")} description={t("ws.desc")} />

      <StatSheet phoneCols={2}>
        <Stat label={t("ws.upcoming")} value={stats.upcoming} icon={CalendarDays} tone="sky" />
        <Stat label={t("ws.completed")} value={stats.completed} icon={CheckCircle} tone="green" />
        <Stat label={t("ws.withCert")} value={stats.withCert} icon={Award} tone="gold" />
        <Stat label={t("ws.total")} value={stats.total} icon={List} tone="navy" />
      </StatSheet>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          value={when}
          onChange={setWhen}
          options={[
            { value: "upcoming", label: t("ws.upcoming") },
            { value: "past", label: t("ws.completed") },
            { value: "all", label: t("common.all") },
          ]}
        />
        <SearchBox value={query} onChange={setQuery} placeholder={t("ws.search")} className="sm:w-72" />
      </div>

      {loadingEvents && <ParentTimellyLoader preset="workshops" compact className="w-full" />}
      {eventsError && <Alert tone="error">{t("common.loadFailed")}</Alert>}

      {!loadingEvents && !eventsError && filteredEvents.length === 0 && (
        <Sheet>
          <EmptyState
            icon={CalendarDays}
            title={events.length === 0 ? t("ws.emptyTitle") : t("ws.noMatch")}
            description={events.length === 0 ? t("ws.emptyDesc") : undefined}
          />
        </Sheet>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
        {paginatedEvents.map((event) => (
          <EventCard
            key={event.id}
            title={event.title}
            description={event.description}
            eventDate={event.eventDate}
            location={event.location}
            mode={event.mode}
            registrations={event._count?.registrations ?? 0}
            maxSeats={event.maxSeats}
            hasCertificate={event.hasCertificate}
            teacherName={event.teacher?.name ?? ""}
            status={isPast(event) ? "completed" : "upcoming"}
            photo={event.photo}
            additionalInfo={event.additionalInfo}
            showActions={false}
            onViewDetails={() => {
              setSelectedEventId(event.id);
              setDetailsOpen(true);
            }}
          />
        ))}
      </div>

      {!loadingEvents && !eventsError && filteredEvents.length > PAGE_SIZE && (
        <div className="overflow-hidden rounded-2xl border border-line bg-elev-1">
          <TablePager
            page={page}
            totalPages={totalPages}
            total={filteredEvents.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
            labels={{ previous: t("common.previous"), next: t("common.next"), range: (from, to, total) => t("common.showing", { from, to, total }) }}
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
        showEnrollAction
        onEnrollSuccess={() => {
          fetchEvents();
          if (selectedEventId) {
            fetchEventDetails(selectedEventId)
              .then(({ data: d }) => d?.event && setEventDetails(d.event as EventItem))
              .catch(() => {});
          }
        }}
      />
    </DiaryPage>
  );
}
