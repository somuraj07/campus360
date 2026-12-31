import { InitialsAvatar } from "../../../common/ui";
import { Pencil, Trash2 } from "lucide-react";
import type { AppointmentRow } from "./appointTeacherTypes";

export function AppointTeacherTable({
  appointments,
  removingId,
  onEdit,
  onRemove,
}: {
  appointments: AppointmentRow[];
  removingId: string | null;
  onEdit: (item: AppointmentRow) => void;
  onRemove: (classId: string) => void;
}) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[600px] text-left text-sm">
        <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          <tr>
            <th className="px-5 py-2.5">Class</th>
            <th className="px-3 py-2.5">Class teacher</th>
            <th className="px-3 py-2.5">Email</th>
            <th className="px-5 py-2.5">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line-subtle">
          {appointments.map((item) => (
            <tr key={item.classId} className="transition-colors hover:bg-elev-2">
              <td className="px-5 py-3 font-semibold text-fg">{item.className}</td>
              <td className="px-3 py-3">
                <span className="flex items-center gap-2.5">
                  <InitialsAvatar name={item.teacherName} src={item.avatar || null} size="sm" />
                  <span className="text-fg">{item.teacherName}</span>
                </span>
              </td>
              <td className="px-3 py-3 text-fg-muted">{item.teacherEmail}</td>
              <td className="px-5 py-3">
                <div className="flex justify-end gap-0.5">
                  <button type="button" onClick={() => onEdit(item)} className={ROW_BTN} title="Change teacher" aria-label={`Change teacher for ${item.className}`}>
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={removingId === item.classId}
                    onClick={() => onRemove(item.classId)}
                    className={`${ROW_BTN} hover:!bg-red-500/10 hover:!text-red-600`}
                    title="Remove"
                    aria-label={`Remove class teacher for ${item.className}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ROW_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-3 hover:text-fg disabled:opacity-40";
