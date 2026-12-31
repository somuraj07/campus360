import { InitialsAvatar } from "../../../common/ui";
import { Pencil, Trash2 } from "lucide-react";
import type { AppointmentRow } from "./appointTeacherTypes";

export function AppointTeacherMobileList({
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
    <ul className="divide-y divide-line-subtle md:hidden">
      {appointments.map((item) => (
        <li key={item.classId} className="flex items-center gap-3 px-5 py-3.5">
          <InitialsAvatar name={item.teacherName} src={item.avatar || null} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-fg">{item.className}</p>
            <p className="truncate text-xs text-fg-subtle">{item.teacherName}</p>
          </div>
          <div className="flex shrink-0 gap-0.5">
            <button type="button" onClick={() => onEdit(item)} className={ROW_BTN} aria-label={`Change teacher for ${item.className}`}>
              <Pencil size={15} />
            </button>
            <button
              type="button"
              disabled={removingId === item.classId}
              onClick={() => onRemove(item.classId)}
              className={`${ROW_BTN} hover:!bg-red-500/10 hover:!text-red-600`}
              aria-label={`Remove class teacher for ${item.className}`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

const ROW_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-3 hover:text-fg disabled:opacity-40";
