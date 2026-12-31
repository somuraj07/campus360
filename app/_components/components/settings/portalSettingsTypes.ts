import type { ChangeEvent, Dispatch, RefObject, SetStateAction } from "react";

export type PortalVariant = "teacher" | "schooladmin" | "parent";

export type FormState = {
  name: string;
  email: string;
  mobile: string;
  language: string;
  timezone: string;
  photoUrl: string;
  location: string;
  address?: string;
  fatherName?: string;
  fatherPhone?: string;
  motherName?: string;
  occupation?: string;
};

export type PasswordState = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export type NotificationState = {
  emailNotifications: boolean;
  pushNotifications: boolean;
  parentMessages: boolean;
  workshopReminders: boolean;
  leaveStatusUpdates: boolean;
  homeworkReminders: boolean;
  attendanceAlerts: boolean;
  marksResults: boolean;
  feeReminders: boolean;
  schoolEvents: boolean;
};

export type PrivacyState = {
  profileVisibility: string;
  contactVisibility: string;
};

export type PreferencesState = {
  notifications: NotificationState;
  privacy: PrivacyState;
};

export type CommonSettingsProps = {
  form: FormState;
  setForm: Dispatch<SetStateAction<FormState>>;
  passwords: PasswordState;
  setPasswords: Dispatch<SetStateAction<PasswordState>>;
  prefs: PreferencesState;
  setPrefs: Dispatch<SetStateAction<PreferencesState>>;
  toggleNotification: (key: keyof NotificationState) => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
  handleUploadAvatar: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
  uploading: boolean;
};

export const CARD_CLASS = "overflow-hidden rounded-2xl border border-line bg-elev-1";
export const CARD_HEADER_CLASS = "border-b border-line px-5 py-4";
export const CARD_BODY_CLASS = "space-y-4 p-5";
export const LABEL_CLASS = "mb-1.5 block text-[13px] font-medium text-fg";

export const LANGUAGE_OPTIONS = [
  { label: "English", value: "English" },
  { label: "Hindi", value: "Hindi" },
];

export const TIMEZONE_OPTIONS = [
  { label: "IST (UTC+5:30)", value: "Asia/Kolkata" },
  { label: "UTC (UTC+0)", value: "UTC" },
  { label: "EST (UTC-5)", value: "America/New_York" },
  { label: "PST (UTC-8)", value: "America/Los_Angeles" },
];

export const VISIBILITY_OPTIONS = [
  { label: "Everyone", value: "everyone" },
  { label: "School Only", value: "school_only" },
  { label: "Teachers Only", value: "teachers_only" },
  { label: "Only Me", value: "only_me" },
];

export function humanizeVisibility(value: string): string {
  if (value === "school_only") return "School Only";
  if (value === "teachers_only") return "Teachers Only";
  if (value === "only_me") return "Only Me";
  return "Everyone";
}
