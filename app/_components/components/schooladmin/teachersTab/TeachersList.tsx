"use client";

import { useState } from "react";
import { Eye, Pencil, Trash2, Users } from "lucide-react";
import { Badge, EmptyState, InitialsAvatar, LoadingBlock, Panel, SearchBox } from "../../common/ui";
import InlinePagination from "../schooladmincomponents/InlinePagination";
import ShowTeacher from "./ShowTeacher";

/* ================= Types ================= */

export interface TeacherRow {
  id: string;
  teacherId: string;
  name: string;
  avatar: string;
  subject: string;
  attendance: number;
  phone: string;
  status: "Active" | "On Leave";
}

interface Props {
  teachersLoading: boolean;
  filteredTeachers: TeacherRow[];
  pagedTeachers: TeacherRow[];
  attendanceDate: string;
  overallPct: number;
  presentCount: number;
  teachersCount: number;
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  page: number;
  totalPages: number;
  setPage: (p: number) => void;
  onDelete: (id: string) => void;
  onEditTeacher: (teacher: TeacherRow) => void;
}

/* ================= Component ================= */

export default function TeachersList({
  teachersLoading,
  filteredTeachers,
  pagedTeachers,
  searchTerm,
  setSearchTerm,
  page,
  totalPages,
  setPage,
  onDelete,
  onEditTeacher,
}: Props) {
  const [viewTeacher, setViewTeacher] =
    useState<TeacherRow | null>(null);

  const statusBadge = (t: TeacherRow) =>
    t.status === "Active" ? (
      <Badge tone="green" dot>
        Active
      </Badge>
    ) : (
      <Badge tone="gold" dot>
        On leave
      </Badge>
    );

  const rowActions = (t: TeacherRow) => (
    <div className="flex justify-end gap-0.5">
      <button type="button" onClick={() => setViewTeacher(t)} className={ROW_BTN} title="View" aria-label={`View ${t.name}`}>
        <Eye size={15} />
      </button>
      <button type="button" onClick={() => onEditTeacher(t)} className={ROW_BTN} title="Edit" aria-label={`Edit ${t.name}`}>
        <Pencil size={15} />
      </button>
      <button
        type="button"
        onClick={() => onDelete(t.id)}
        className={`${ROW_BTN} hover:!bg-red-500/10 hover:!text-red-600`}
        title="Delete"
        aria-label={`Delete ${t.name}`}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );

  return (
    <Panel
      title="All teachers"
      description={`${filteredTeachers.length.toLocaleString("en-IN")} teacher${filteredTeachers.length === 1 ? "" : "s"}`}
      icon={Users}
      bodyClassName="p-0"
      actions={<SearchBox value={searchTerm} onChange={setSearchTerm} placeholder="Search name, ID or subject" className="w-full sm:w-72" />}
    >
      {teachersLoading ? (
        <LoadingBlock label="Loading teachers…" />
      ) : pagedTeachers.length === 0 ? (
        <EmptyState icon={Users} title="No teachers found" description={searchTerm ? "Try a different search." : undefined} />
      ) : (
        <>
          {/* Mobile */}
          <ul className="divide-y divide-line-subtle md:hidden">
            {pagedTeachers.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-5 py-3.5">
                <InitialsAvatar name={t.name} src={t.avatar} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-fg">{t.name}</p>
                  <p className="mt-0.5 truncate text-xs text-fg-subtle">
                    {t.subject} · <span className="font-mono">{t.teacherId}</span>
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    {statusBadge(t)}
                    <span className="text-xs text-fg-muted tabular-nums">{t.attendance}% attendance</span>
                  </div>
                </div>
                {rowActions(t)}
              </li>
            ))}
          </ul>

          {/* Desktop */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                <tr>
                  <th className="px-5 py-2.5">Teacher</th>
                  <th className="px-3 py-2.5">ID</th>
                  <th className="px-3 py-2.5">Subject</th>
                  <th className="px-3 py-2.5">Attendance</th>
                  <th className="px-3 py-2.5">Phone</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-5 py-2.5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {pagedTeachers.map((t) => (
                  <tr key={t.id} className="transition-colors hover:bg-elev-2">
                    <td className="px-5 py-3">
                      <button type="button" onClick={() => setViewTeacher(t)} className="flex items-center gap-3 text-left">
                        <InitialsAvatar name={t.name} src={t.avatar} />
                        <span className="font-semibold text-fg hover:text-primary">{t.name}</span>
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-fg-muted">{t.teacherId}</td>
                    <td className="px-3 py-3 text-fg-muted">{t.subject}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span className="block h-1.5 w-20 overflow-hidden rounded-full bg-elev-3">
                          <span className="block h-full rounded-full bg-primary" style={{ width: `${t.attendance}%` }} />
                        </span>
                        <span className="text-xs font-medium text-fg-muted tabular-nums">{t.attendance}%</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-fg-muted tabular-nums">
                      {t.phone ? (
                        <a href={`tel:${t.phone}`} className="hover:text-primary">
                          {t.phone}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-3">{statusBadge(t)}</td>
                    <td className="px-5 py-3">{rowActions(t)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="border-t border-line px-5 py-3">
              <InlinePagination page={page} totalPages={totalPages} onChange={setPage} />
            </div>
          ) : null}
        </>
      )}

      {viewTeacher && (
        <ShowTeacher
          teacher={viewTeacher}
          onClose={() => setViewTeacher(null)}
          onEdit={(teacher) => {
            setViewTeacher(null);
            onEditTeacher(teacher);
          }}
        />
      )}
    </Panel>
  );
}

const ROW_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-3 hover:text-fg";
