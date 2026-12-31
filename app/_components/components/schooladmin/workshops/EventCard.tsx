"use client";

import { CalendarDays, Clock, MapPin, Users, Pencil, Trash2, Info, User, Award } from "lucide-react";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

interface EventCardProps {
  title: string;
  description?: string | null;
  eventDate?: string | null;
  location?: string | null;
  mode?: string | null;
  registrations?: number;
  maxSeats?: number | null;
  hasCertificate?: boolean;
  teacherName?: string | null;
  status?: "upcoming" | "completed";
  photo?: string | null;
  additionalInfo?: string | null;
  onViewDetails?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
}

const modeStyles: Record<string, string> = {
  offline: "bg-emerald-600 text-white",
  online: "bg-sky-600 text-white",
  hybrid: "bg-amber-600 text-white",
};

const statusStyles: Record<string, string> = {
  upcoming: "bg-primary text-on-primary",
  completed: "bg-black/55 text-white",
};

function formatDate(dateString?: string | null, locale = "en-US") {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(dateString?: string | null, locale = "en-US") {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function EventCard({
  title,
  description,
  eventDate,
  location: _location,
  mode,
  registrations,
  maxSeats,
  hasCertificate,
  teacherName,
  status,
  photo,
  additionalInfo,
  onViewDetails,
  onEdit,
  onDelete,
  showActions = true,
}: EventCardProps) {
  // English in admin/teacher portals; follows the parent portal language there.
  const { t, locale } = useParentT();
  const badgeMode = (mode || "").toLowerCase();
  const modeClass = modeStyles[badgeMode] ?? "bg-elev-2 text-fg";
  const statusClass = status ? statusStyles[status] : "bg-elev-2 text-fg-muted";

  const d = eventDate ? new Date(eventDate) : null;
  const validDate = d && !Number.isNaN(d.getTime()) ? d : null;
  const seatsPct = maxSeats ? Math.min(100, Math.round(((registrations ?? 0) / maxSeats) * 100)) : null;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-elev-1 transition-colors hover:border-line-strong">
      <div className="relative h-40 bg-elev-2">
        {photo ? (
          <img src={photo} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-fg-faint">
            <CalendarDays size={36} strokeWidth={1.5} aria-hidden />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${statusClass}`}>
            {status === "completed" ? t("ws.completed") : t("ws.upcoming")}
          </span>
          {mode ? (
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize shadow-sm ${modeClass}`}>
              <MapPin size={11} aria-hidden />
              {mode}
            </span>
          ) : null}
        </div>
        {hasCertificate && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-on-accent shadow-sm">
            <Award size={11} aria-hidden />
            {t("ws.certificate")}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start gap-3">
          {validDate ? (
            <div className="flex w-12 shrink-0 flex-col items-center rounded-xl border border-line bg-surface py-1.5 text-center" aria-hidden>
              <span className="text-[10px] font-semibold uppercase text-primary">
                {validDate.toLocaleDateString(locale, { month: "short" })}
              </span>
              <span className="text-lg font-semibold leading-none text-fg tabular-nums">{validDate.getDate()}</span>
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-fg">{title}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-fg-subtle">
              <span className="inline-flex items-center gap-1">
                <Clock size={12} aria-hidden />
                {formatDate(eventDate, locale) || t("ws.dateTbc")}
                {formatTime(eventDate, locale) ? ` · ${formatTime(eventDate, locale)}` : ""}
              </span>
            </p>
          </div>
          {showActions && (
            <div className="-mr-1.5 -mt-1 flex shrink-0">
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-2 hover:text-fg"
                aria-label={`Edit ${title}`}
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-red-500/10 hover:text-red-600"
                aria-label={`Delete ${title}`}
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </div>

        {description ? <p className="mt-3 line-clamp-2 text-sm text-fg-muted">{description}</p> : null}

        <div className="mt-3 space-y-2 text-xs text-fg-muted">
          <p className="flex items-center gap-2">
            <User size={13} className="shrink-0 text-fg-faint" aria-hidden />
            <span className="truncate">{teacherName || t("ws.noTeacher")}</span>
          </p>
          {additionalInfo ? (
            <p className="flex items-start gap-2">
              <Info size={13} className="mt-0.5 shrink-0 text-fg-faint" aria-hidden />
              <span className="line-clamp-2">{additionalInfo}</span>
            </p>
          ) : null}
          <div className="flex items-center gap-2">
            <Users size={13} className="shrink-0 text-fg-faint" aria-hidden />
            <span className="tabular-nums">
              {t("ws.enrolledCount", { n: `${registrations ?? 0}${maxSeats != null ? ` / ${maxSeats}` : ""}` })}
            </span>
            {seatsPct !== null ? (
              <span className="ml-auto block h-1.5 w-16 overflow-hidden rounded-full bg-elev-3">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${seatsPct}%` }} />
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={onViewDetails}
          className="mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg border border-line-strong bg-surface text-sm font-semibold text-fg transition-colors hover:bg-elev-2"
        >
          {t("ws.viewDetails")}
        </button>
      </div>
    </article>
  );
}
