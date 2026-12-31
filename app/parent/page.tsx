"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import RequiredRoles from "@/app/_components/auth/RequiredRoles";
import AppLayout from "@/app/_components/AppLayout";
import { PARENT_MENU_ITEMS } from "@/app/_components/constants/sidebar";
import ParentHomeTab from "@/app/_components/components/parent/home/ParentHome";
import ParentProfileTab from "@/app/_components/components/parent/profile/ParentProfile";
import ParentAttendanceTab from "@/app/_components/components/parent/attendance/ParentAttendance";
import ParentHomeworkTab from "@/app/_components/components/parent/homework/ParentHomework";
import ParentTimetableTab from "@/app/_components/components/parent/timetable/ParentTimetable";
import ParentMarksTab from "@/app/_components/components/parent/marks/ParentMarksTab";
import ParentExamsTab from "@/app/_components/components/parent/examsSyllabus/ParentExamsTab";
import ParentFeesTab from "@/app/_components/components/parent/fees/ParentFeesTab";
import ParentChatsTab from "@/app/_components/components/parent/chat/ParentChat";
import ParentWorkshopsTab from "@/app/_components/components/parent/workshops/ParentWorkshopsTab";
import ParentCertificatesTab from "@/app/_components/components/parent/certificates/ParentCerticates";
import ParentLeavesTab from "@/app/_components/components/parent/leaves/LeaveApplications";
import ParentSettingsTab from "@/app/_components/components/parent/settings/ParentSettings";
import ParentAnalyticsTab from "@/app/_components/components/parent/analytics/ParentAnalyticsTab";
import ParentTimellyLoader from "@/app/_components/components/parent/ParentTimellyLoader";
import ParentSubscriptionTab from "@/app/_components/components/parent/subscription/ParentSubscriptionTab";
import {
  peekParentDetailsFromBootstrap,
  warmParentPortalBootstrap,
} from "@/lib/parent/loadParentPortal";
import ParentConsentGate from "@/app/_components/components/parent/ParentConsentGate";
import { Lock } from "lucide-react";
import {
  ParentI18nProvider,
  ParentLanguageSwitcher,
  useParentT,
  type MsgKey,
} from "@/app/_components/i18n/parent/ParentI18n";

const NAV_KEYS: Record<string, MsgKey> = {
  analytics: "nav.analytics",
  dashboard: "nav.dashboard",
  profile: "nav.profile",
  homework: "nav.homework",
  timetable: "nav.timetable",
  attendance: "nav.attendance",
  marks: "nav.marks",
  exams: "nav.exams",
  chat: "nav.chat",
  workshops: "nav.workshops",
  certificates: "nav.certificates",
  fees: "nav.fees",
  leave: "nav.leave",
  settings: "nav.settings",
  subscription: "nav.subscription",
};

type SubscriptionStatusResponse = {
  status: "ACTIVE" | "EXPIRED";
  isTrial: boolean;
  billingMode: string;
  amount: number;
  remainingDays: number | null;
  expiresAt: string | null;
  trialDays?: number;
  deactivated?: boolean;
  message?: string;
};

function ParentDashboardInner() {
  const { data: session } = useSession();
  const tab = useSearchParams().get("tab") ?? "dashboard";
  const { t } = useParentT();
  const title = NAV_KEYS[tab] ? t(NAV_KEYS[tab]) : tab;
  const menuItems = useMemo(
    () =>
      PARENT_MENU_ITEMS.map((item) => ({
        ...item,
        label: item.action === "logout" ? t("nav.logout") : item.tab && NAV_KEYS[item.tab] ? t(NAV_KEYS[item.tab]) : item.label,
        description: item.tab === "analytics" ? t("nav.analytics.desc") : item.description,
      })),
    [t]
  );
  const [profile, setProfile] = useState({
    name: session?.user?.name ?? "Parent",
    subtitle: "Parent",
    image: (session?.user as any)?.image ?? null,
    email: session?.user?.email ?? undefined,
    phone: (session?.user as any)?.mobile ?? undefined,
    address: undefined as string | undefined,
    userId: (session?.user as any)?.id ?? undefined,
  });

  const [subStatus, setSubStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [loadingSub, setLoadingSub] = useState(true);

  const renderTabContent = () => {
    switch (tab) {
      case "analytics":
        return <ParentAnalyticsTab />;
      case "dashboard":
        return <ParentHomeTab />;
      case "profile":
        return <ParentProfileTab />;
      case "homework":
        return <ParentHomeworkTab />;
      case "timetable":
        return <ParentTimetableTab />;
      case "attendance":
        return <ParentAttendanceTab />;
      case "marks":
        return <ParentMarksTab />;
      case "exams":
        return <ParentExamsTab />;
      case "fees":
        return <ParentFeesTab />;
      case "subscription":
        return <ParentSubscriptionTab />;
      case "chat":
        return <ParentChatsTab />;
      case "workshops":
        return <ParentWorkshopsTab />;
      case "certificates":
        return <ParentCertificatesTab />;
      case "leave":
        return <ParentLeavesTab />;
      case "settings":
        return <ParentSettingsTab />;
      default:
        return <div>Unknown Tab</div>;
    }
  };

  const userMobile = (session?.user as any)?.mobile;
  const userId = (session?.user as any)?.id;
  useEffect(() => {
    let cancelled = false;
    const studentId = session?.user?.studentId;

    (async () => {
      try {
        if (studentId) {
          const boot = await warmParentPortalBootstrap(studentId).catch(() => null);
          if (cancelled) return;
          if (boot?.parentDetails?.address) {
            setProfile((prev) => ({
              ...prev,
              address: boot.parentDetails.address || prev.address,
            }));
          }
        }

        const cachedDetails = peekParentDetailsFromBootstrap();
        if (cachedDetails?.address) {
          setProfile((prev) => ({ ...prev, address: cachedDetails.address || prev.address }));
        }

        const userRes = await fetch("/api/user/me");
        const userData = await userRes.json();
        if (cancelled || !userRes.ok) return;

        const u = userData.user;
        if (u) {
          setProfile((prev) => ({
            name: u.name ?? prev.name ?? session?.user?.name ?? "Parent",
            subtitle: "Parent",
            image: u.photoUrl ?? prev.image ?? session?.user?.image ?? null,
            email: u.email ?? prev.email ?? session?.user?.email ?? undefined,
            phone: u.mobile ?? prev.phone ?? (session?.user as any)?.mobile ?? undefined,
            address: prev.address ?? cachedDetails?.address ?? undefined,
            userId: u.id ?? prev.userId ?? (session?.user as any)?.id ?? undefined,
          }));
        }
      } catch {
        // fallback default
      }
    })();

    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the individual session fields so a new session object does not refetch
  }, [
    session?.user?.studentId,
    session?.user?.name,
    session?.user?.image,
    session?.user?.email,
    userMobile,
    userId,
  ]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoadingSub(true);
        const studentId = session?.user?.studentId;
        if (studentId) {
          await warmParentPortalBootstrap(studentId).catch(() => undefined);
        }
        if (cancelled) return;
        const res = await fetch("/api/parent/subscription/status", { credentials: "include" });
        const data = await res.json();
        if (!cancelled && res.ok) {
          setSubStatus(data as SubscriptionStatusResponse);
        }
      } catch {
        if (!cancelled) setSubStatus(null);
      } finally {
        if (!cancelled) setLoadingSub(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.user?.studentId]);

  const isLocked =
    subStatus &&
    subStatus.billingMode === "PARENT_SUBSCRIPTION" &&
    subStatus.status !== "ACTIVE" &&
    !subStatus.isTrial;

  const _shouldLockThisTab =
    isLocked && !["fees", "subscription"].includes(tab);

  // User request: when subscription is required, show the popup card,
  // but do NOT show it on the fees page.
  const showSubscriptionModal = isLocked && !loadingSub && tab !== "fees";
  const blurBackground = showSubscriptionModal ? "blur-sm" : "";

  return (
    <RequiredRoles allowedRoles={["STUDENT"]}>
      <AppLayout
        activeTab={tab}
        title={title}
        menuItems={menuItems}
        profile={profile}
        enableSwitchAccounts
        headerActions={<ParentLanguageSwitcher />}
        chromeLabels={{
          welcomeBack: t("chrome.welcomeBack"),
          confirmLogout: t("chrome.confirmLogout"),
          logoutMessage: t("chrome.logoutMessage"),
          logout: t("nav.logout"),
          cancel: t("chrome.cancel"),
        }}
      >
        <div className="relative min-h-[70vh]">
          <ParentConsentGate />
          <div className={blurBackground}>{renderTabContent()}</div>

          {showSubscriptionModal && (
            <>
              <div className="fixed inset-0 z-30 bg-overlay pointer-events-none" />
              <div className="fixed left-1/2 top-1/2 z-40 -translate-x-1/2 -translate-y-1/2 px-4 w-full max-w-sm">
                <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 text-center text-fg shadow-pop">
                  <div className="mb-3 flex justify-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
                      <Lock className="h-6 w-6 text-primary" />
                    </div>
                  </div>
                  <h3 className="mb-1.5 text-lg font-semibold">{t("sub.required.title")}</h3>
                  <p className="mb-2 text-sm text-fg-muted">{t("sub.required.body")}</p>
                  <p className="mb-5 text-xs text-fg-subtle">{t("sub.required.body2")}</p>
                  <button
                    type="button"
                    onClick={() => (window.location.href = "/parent?tab=subscription")}
                    className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
                  >
                    {t("sub.required.cta")}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </AppLayout>
    </RequiredRoles>
  );
}

export default function ParentDashboardContent() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center px-4 py-10">
          <ParentTimellyLoader preset="shell" className="w-full max-w-lg" />
        </div>
      }
    >
      <ParentI18nProvider>
        <ParentDashboardInner />
      </ParentI18nProvider>
    </Suspense>
  );
}
