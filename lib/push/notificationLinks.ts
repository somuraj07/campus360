/**
 * Where tapping a notification takes each kind of user. Pure (shared by the push sender on the
 * server and the in-app toasts in the browser).
 */
const PORTAL_BY_ROLE: Record<string, string> = {
  SCHOOLADMIN: "/schooladmin",
  TEACHER: "/teacher",
  STUDENT: "/parent",
  CHAIRMAN: "/chairman",
};

const TAB_BY_TYPE: Record<string, Partial<Record<string, string>>> = {
  LEAVE: { SCHOOLADMIN: "teacher-leaves", TEACHER: "leaves", STUDENT: "leave" },
  FEES: { SCHOOLADMIN: "fees", TEACHER: "fees", STUDENT: "fees" },
  CERTIFICATES: { SCHOOLADMIN: "certificates", TEACHER: "certificates", STUDENT: "certificates" },
  ATTENDANCE: { TEACHER: "attendance", STUDENT: "attendance" },
  WORKSHOPS: { SCHOOLADMIN: "workshops", TEACHER: "workshops", STUDENT: "workshops" },
  NEWS: { SCHOOLADMIN: "newsfeed", TEACHER: "newsfeed", STUDENT: "dashboard" },
  CIRCULAR: { SCHOOLADMIN: "circulars", TEACHER: "dashboard", STUDENT: "dashboard" },
  MARKS: { SCHOOLADMIN: "marks", TEACHER: "marks", STUDENT: "marks" },
  HOMEWORK: { TEACHER: "homework", STUDENT: "homework" },
};

export function notificationUrl(role: string | null | undefined, type: string | null | undefined): string {
  const portal = PORTAL_BY_ROLE[role ?? ""] ?? "/";
  const tab = TAB_BY_TYPE[(type ?? "").toUpperCase()]?.[role ?? ""];
  return tab ? `${portal}?tab=${tab}` : portal;
}

export const NOTIFICATION_TYPE_LABEL: Record<string, string> = {
  LEAVE: "Leave",
  FEES: "Fees",
  CERTIFICATES: "Certificates",
  ATTENDANCE: "Attendance",
  WORKSHOPS: "Workshop",
  NEWS: "News",
  CIRCULAR: "Circular",
  MARKS: "Marks",
  HOMEWORK: "Homework",
};
