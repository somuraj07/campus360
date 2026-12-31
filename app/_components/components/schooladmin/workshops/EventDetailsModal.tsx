"use client";

import { useState, useEffect } from "react";
import { CalendarDays, Clock, MapPin, Info, X } from "lucide-react";
import { fetchEventRegistrations, registerForEvent } from "@/lib/api/events";
import { formatDate, formatTime, EventDetailsSidebar } from "./shared/event-details";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

interface EventDetailsModalProps {
  open: boolean;
  onClose: () => void;
  loading?: boolean;
  error?: string | null;
  event?: {
    id: string;
    title: string;
    description?: string | null;
    eventDate?: string | null;
    location?: string | null;
    mode?: string | null;
    type?: string | null;
    level?: string | null;
    additionalInfo?: string | null;
    photo?: string | null;
    maxSeats?: number | null;
    amount?: number | null;
    isRegistered?: boolean;
    registration?: { id: string; paymentStatus: string } | null;
    teacher?: { name?: string | null; email?: string | null; photoUrl?: string | null } | null;
    _count?: { registrations: number };
    workshopCertificate?: {
      id: string;
      title: string;
      certificateUrl: string | null;
      issuedDate: string;
    } | null;
  } | null;
  showEnrollAction?: boolean;
  showEnrolledStudents?: boolean;
  onEnrollSuccess?: () => void;
}

export default function EventDetailsModal({
  open,
  onClose,
  loading,
  error,
  event,
  showEnrollAction = false,
  showEnrolledStudents = false,
  onEnrollSuccess,
}: EventDetailsModalProps) {
  const { t, locale } = useParentT();
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [enrolledStudents, setEnrolledStudents] = useState<
    Array<{ id: string; registrationId: string; name: string | null; email: string | null; class: string | null; paymentStatus: string }>
  >([]);

  useEffect(() => {
    if (open && showEnrolledStudents && event?.id) {
      fetchEventRegistrations(event.id)
        .then(({ data }) => {
          if (data?.students) setEnrolledStudents(data.students);
          else setEnrolledStudents([]);
        })
        .catch(() => setEnrolledStudents([]));
    } else {
      setEnrolledStudents([]);
    }
  }, [open, showEnrolledStudents, event?.id]);

  if (!open) return null;

  const isUpcoming = event?.eventDate
    ? new Date(event.eventDate).getTime() >= Date.now()
    : true;
  const statusLabel = isUpcoming ? t("ws.upcoming") : t("ws.completed");

  const isRegistered = event?.isRegistered ?? enrolled;
  const registration = event?.registration ?? null;
  const eventAmount = event?.amount ?? 0;
  const needsPayment = isRegistered && eventAmount > 0 && registration?.paymentStatus === "PENDING";
  const enrolledCount = event?._count?.registrations ?? 0;
  const maxSeats = event?.maxSeats ?? null;
  const isFull = maxSeats != null && maxSeats > 0 && enrolledCount >= maxSeats;
  const canEnroll = showEnrollAction && isUpcoming && !isRegistered && !isFull;

  const handleEnroll = async () => {
    if (!event?.id || !canEnroll) return;
    setEnrollLoading(true);
    setEnrollError(null);
    try {
      const { ok, data } = await registerForEvent(event.id);
      if (!ok) throw new Error(data?.message || "Enrollment failed");
      setEnrolled(true);
      onEnrollSuccess?.();
    } catch (err) {
      console.error("Enroll failed:", err);
      setEnrollError(t("ws.enrollFailed"));
    } finally {
      setEnrollLoading(false);
    }
  };
  // Empty → the sidebar shows initials instead of a stock placeholder photo.
  const instructorImage = event?.teacher?.photoUrl?.trim() ?? "";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-overlay sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="relative w-full overflow-hidden rounded-t-2xl border border-line-strong bg-surface p-4 shadow-pop animate-fadeIn sm:max-w-2xl sm:rounded-2xl sm:p-5 lg:max-w-5xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 text-fg-muted hover:text-fg transition cursor-pointer"
          aria-label={t("chrome.cancel")}
        >
          <X size={20} />
        </button>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 pr-10">
          <h3 className="text-lg sm:text-2xl font-semibold text-fg">
            {event?.title || t("ws.details")}
          </h3>
          <span className="inline-flex items-center rounded-full bg-primary/20 px-3 py-1 text-xs font-semibold text-primary">
            {statusLabel}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 sm:gap-4 text-[11px] sm:text-sm text-fg-muted">
          <div className="flex items-center gap-2">
            <CalendarDays size={14} className="text-primary" />
            <span>{formatDate(event?.eventDate, locale) || t("ws.dateTbc")}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock size={14} className="text-primary" />
            <span>{formatTime(event?.eventDate, locale) || "—"}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin size={14} className="text-primary" />
            <span className="truncate">{event?.location || "—"}</span>
          </div>
        </div>

        <div className="mt-4 max-h-[72vh] overflow-y-auto pr-1 sm:pr-2 no-scrollbar">
          {loading ? (
            <div className="rounded-2xl border border-line bg-elev-1 px-4 py-6 text-sm text-fg-muted">
              {t("loader.workshops.title")}…
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-4 text-sm text-red-700 dark:text-red-300">
              {t("common.loadFailed")}
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-line bg-elev-1 overflow-hidden">
                {event?.photo ? (
                  <img
                    src={event.photo}
                    alt=""
                    className="h-48 sm:h-60 w-full object-cover"
                  />
                ) : (
                  <div className="h-48 sm:h-60 w-full bg-gradient-to-br from-elev-2 via-elev-2 to-elev-2" />
                )}
              </div>

              <div className="mt-5 sm:mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
                <div className="lg:col-span-2 space-y-5">
                  <div className="rounded-2xl border border-line bg-elev-1 px-4 py-3 sm:px-5 sm:py-4">
                    <div className="flex items-center gap-2 text-fg font-semibold">
                      <span className="h-6 w-6 rounded-full text-primary flex items-center justify-center">
                        <Info size={18} />
                      </span>
                      {t("ws.about")}
                    </div>
                    <p className="mt-3 text-sm text-fg-muted leading-relaxed">
                      {event?.description || t("ws.noDesc")}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-line bg-elev-1 px-4 py-3 sm:px-5 sm:py-4">
                    <div className="text-sm font-semibold text-fg">
                      {t("ws.moreInfo")}
                    </div>
                    <p className="mt-2 text-fg-muted text-sm italic leading-relaxed">
                      {event?.additionalInfo || t("ws.noMoreInfo")}
                    </p>
                  </div>
                </div>

                <EventDetailsSidebar
                  instructorImage={instructorImage}
                  teacherName={event?.teacher?.name}
                  teacherEmail={event?.teacher?.email}
                  showEnrolledStudents={showEnrolledStudents}
                  enrolledStudents={enrolledStudents}
                  maxSeats={maxSeats}
                  enrolledCount={enrolledCount}
                  eventAmount={eventAmount}
                  showEnrollAction={showEnrollAction}
                  workshopCertificate={event?.workshopCertificate}
                  enrollError={enrollError}
                  isRegistered={isRegistered}
                  needsPayment={needsPayment}
                  registrationId={registration?.id}
                  onEnrollSuccess={onEnrollSuccess}
                  isFull={isFull}
                  enrollLoading={enrollLoading}
                  onEnroll={handleEnroll}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
