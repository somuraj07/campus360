"use client";

import { useEffect, useState } from "react";
import { fetchNotifications, markNotificationRead } from "@/lib/api/notifications";
import { CommonSettingsProps } from "./portalSettingsTypes";
import { SchoolAdminAccountCard } from "./shared";
import { SchoolEmailDomainCard } from "./shared";
import { SchoolResidencyMonthsCard } from "./shared";
import { SchoolUpiAccountCard } from "./shared";
import { SchoolAdminPasswordCard } from "./shared";
import {
  SchoolAdminNotificationsCard,
  type SchoolAdminNotification,
} from "./shared";
import { SchoolBrandingCard } from "./shared/SchoolBrandingCard";
import { ThemeSegmentedControl } from "../common/ThemeToggle";
import { Bell, Building2, CreditCard, Palette, ShieldCheck, UserRound } from "lucide-react";

export default function SchoolAdminSettingsView({
  form,
  setForm,
  passwords,
  setPasswords,
  fileInputRef,
  handleUploadAvatar,
  uploading,
}: CommonSettingsProps) {
  const [notifications, setNotifications] = useState<SchoolAdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(true);

  useEffect(() => {
    const loadNotifications = async () => {
      try {
        setLoadingNotifications(true);
        const { ok, data } = await fetchNotifications(10);
        if (ok) {
          setNotifications(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
        }
      } catch (error) {
        console.error("Failed to load notifications:", error);
      } finally {
        setLoadingNotifications(false);
      }
    };
    loadNotifications();
  }, []);

  const markOneRead = async (id: string) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? "s" : ""} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
    return date.toLocaleDateString();
  };

  const sections = [
    { id: "profile", label: "Profile", icon: UserRound },
    { id: "security", label: "Security", icon: ShieldCheck },
    { id: "school", label: "School", icon: Building2 },
    { id: "payments", label: "Payments", icon: CreditCard },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount },
  ] as const;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav
        aria-label="Settings sections"
        className="sticky top-0 z-10 -mx-1 flex gap-1 overflow-x-auto bg-canvas/95 px-1 py-1 backdrop-blur lg:top-4 lg:mx-0 lg:flex-col lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
      >
        {sections.map(({ id, label, icon: Icon, ...rest }) => {
          const badge = "badge" in rest ? rest.badge : 0;
          return (
            <a
              key={id}
              href={`#settings-${id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-fg-muted transition-colors hover:bg-elev-2 hover:text-fg"
            >
              <Icon size={16} className="text-fg-subtle" />
              {label}
              {badge ? (
                <span className="ml-auto rounded-full bg-primary px-1.5 py-px text-[10px] font-semibold text-on-primary tabular-nums">{badge}</span>
              ) : null}
            </a>
          );
        })}
      </nav>

      <div className="min-w-0 space-y-10">
        <SettingsSection id="profile" title="Profile" description="Your name, contact details and photo.">
          <SchoolAdminAccountCard
            form={form}
            setForm={setForm}
            fileInputRef={fileInputRef}
            handleUploadAvatar={handleUploadAvatar}
            uploading={uploading}
          />
        </SettingsSection>

        <SettingsSection id="security" title="Security" description="Change your sign-in password.">
          <SchoolAdminPasswordCard passwords={passwords} setPasswords={setPasswords} />
        </SettingsSection>

        <SettingsSection id="school" title="School" description="How the school's accounts and billing year work.">
          <SchoolEmailDomainCard />
          <SchoolResidencyMonthsCard />
        </SettingsSection>

        <SettingsSection id="payments" title="Payments" description="Where online fee payments are paid to.">
          <SchoolUpiAccountCard />
        </SettingsSection>

        <SettingsSection id="appearance" title="Appearance" description="Your own light/dark preference, and your school's look.">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-elev-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-fg">Theme</h3>
              <p className="mt-0.5 text-xs text-fg-subtle">Light, dark, or follow your device. Only affects you.</p>
            </div>
            <ThemeSegmentedControl />
          </div>
          <SchoolBrandingCard />
        </SettingsSection>

        <SettingsSection id="notifications" title="Notifications" description="Recent alerts for your account.">
          <SchoolAdminNotificationsCard
            notifications={notifications}
            unreadCount={unreadCount}
            loading={loadingNotifications}
            onMarkRead={markOneRead}
            formatTime={formatTime}
          />
        </SettingsSection>
      </div>
    </div>
  );
}

function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section id={`settings-${id}`} aria-labelledby={`settings-${id}-title`} className="scroll-mt-20 space-y-4">
      <div>
        <h2 id={`settings-${id}-title`} className="text-base font-semibold text-fg">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-fg-subtle">{description}</p>
      </div>
      {children}
    </section>
  );
}
