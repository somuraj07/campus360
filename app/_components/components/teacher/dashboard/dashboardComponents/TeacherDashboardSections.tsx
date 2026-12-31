"use client";

import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  MessageCircle,
  Users,
} from "lucide-react";
import { Badge, EmptyState, KpiCard, KpiGrid, Panel, btnClass } from "../../../common/ui";
import { formatNumber } from "../../../../utils/format";
import { TeacherDashboardData } from "./types";
import CircularNoticeCard from "../../../common/CircularNoticeCard";
import TeacherDashboardSideColumn from "./TeacherDashboardSideColumn";


function formatEventDate(value?: string | null) {
  if (!value) return "TBD";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "TBD";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatEventTime(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

interface DashboardContentProps {
  data: TeacherDashboardData;
  onManageClasses: () => void;
  onOpenChat: () => void;
}

export function TeacherDashboardContent({
  data,
  onManageClasses,
  onOpenChat,
}: DashboardContentProps) {
  const stats = data.stats;
  return (
    <>
      <KpiGrid>
        <KpiCard
          label="Total Classes"
          value={stats.totalClasses}
          icon={Users}
          hint={`${formatNumber(stats.totalStudents)} total students`}
        />
        <KpiCard label="Total Students" value={formatNumber(stats.totalStudents)} icon={BookOpen} tone="sky" hint="Across all classes" />
        <KpiCard label="Pending Chats" value={stats.pendingChats} icon={MessageCircle} tone="gold" hint="Parent messages" />
        <KpiCard label="Unread Alerts" value={stats.unreadAlerts} icon={Bell} tone="red" hint="In your notification bell" />
      </KpiGrid>

      <Panel title="Circulars & notices" description="Latest from your school" icon={Bell} bodyClassName="p-5">
        {data.circulars.length === 0 ? (
          <EmptyState icon={Bell} title="No circulars yet" />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.circulars.map((c) => (
              <CircularNoticeCard
                key={c.id}
                referenceNumber={c.referenceNumber}
                subject={c.subject}
                content={c.content}
                publishStatus={c.publishStatus}
                date={c.date}
                issuedBy={c.issuedBy}
                issuedByPhoto={c.issuedByPhoto}
                attachments={c.attachments}
                accentClassName="bg-primary"
              />
            ))}
          </div>
        )}
      </Panel>

      <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel
            title="Upcoming events"
            description="Meetings, workshops and deadlines"
            icon={Calendar}
            bodyClassName="p-0"
            actions={
              <button type="button" onClick={onManageClasses} className={btnClass("secondary", "sm")}>
                My classes
                <ArrowRight size={14} />
              </button>
            }
          >
            {data.events.length === 0 ? (
              <EmptyState icon={Calendar} title="No upcoming events" />
            ) : (
              <ul className="divide-y divide-line-subtle">
                {data.events.map((event) => (
                  <li key={event.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Calendar size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-fg">{event.title}</p>
                      <p className="text-xs text-fg-subtle">
                        {formatEventDate(event.eventDate)}
                        {formatEventTime(event.eventDate) ? ` · ${formatEventTime(event.eventDate)}` : ""}
                      </p>
                    </div>
                    {event.type ? <Badge tone="navy">{event.type}</Badge> : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <TeacherDashboardSideColumn
          notifications={data.notifications ?? []}
          recentChats={data.recentChats ?? []}
          onOpenChat={onOpenChat}
        />
      </section>
    </>
  );
}
