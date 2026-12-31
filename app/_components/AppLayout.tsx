"use client";

import { useState } from "react";
import { SidebarItem } from "./types/sidebar";
import AppSidebar from "./components/common/Sidebar";
import AppHeader from "./components/common/AppHeader";
import MobileMoreOptions from "./components/mobilescreens/MobileMoreOptions";
import BottomNavBar from "./components/mobilescreens/BottomNavbar";
import { ToastProvider } from "./context/ToastContext";
import DeleteConfirmation from "./components/common/DeleteConfirmation";
import { signOutOfDevice } from "@/lib/auth/clientSignOut";
import { SchoolBrandProvider } from "./context/SchoolBrandContext";
import { NotificationCenter } from "./context/NotificationCenter";
import PlanAccessBar from "./components/common/PlanAccessBar";

type Props = {
  title: string;
  menuItems: SidebarItem[];
  profile: {
    name: string;
    subtitle?: string;
    image?: string | null;
    email?: string;
    phone?: string;
    userId?: string;
    address?: string;
    status?: string;
  };
  activeTab: string;
  children?: React.ReactNode;
  /** When true, header hides search and notification (e.g. for Super Admin) */
  hideSearchAndNotifications?: boolean;
  /** When true, shows Switch accounts in sidebar (student portal) */
  enableSwitchAccounts?: boolean;
  /** Extra header controls (parent portal language switcher). */
  headerActions?: React.ReactNode;
  /** Translated chrome strings; English when omitted. */
  chromeLabels?: { welcomeBack?: string; confirmLogout?: string; logoutMessage?: string; logout?: string; cancel?: string };
};

export default function AppLayout({
  title,
  menuItems,
  profile,
  activeTab,
  children,
  hideSearchAndNotifications = false,
  enableSwitchAccounts = false,
  headerActions,
  chromeLabels,
}: Props) {
  const [showMore, setShowMore] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  return (
    <SchoolBrandProvider>
    <ToastProvider>
      {/* Live notifications: in-app pop-ups, background-tab system alerts, bell sync (school portals only). */}
      <NotificationCenter />
      <div className="relative z-10 flex h-dvh max-h-dvh overflow-hidden">
        {/* DESKTOP SIDEBAR - profile from layout (sidebar + header show same) */}
        <aside className="hidden lg:block shrink-0">
          <AppSidebar
            menuItems={menuItems}
            profile={profile}
            activeTab={activeTab}
            onLogoutRequest={() => setShowLogoutConfirm(true)}
            enableSwitchAccounts={enableSwitchAccounts}
          />
        </aside>

        {/* MAIN */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col pb-16 xl:pb-0">
          <AppHeader
            title={title}
            profile={profile}
            hideSearchAndNotifications={hideSearchAndNotifications}
            headerActions={headerActions}
            welcomeLabel={chromeLabels?.welcomeBack}
          />
          {/* School plan: trial / renewal reminder, and the redirect once access has ended. */}
          <PlanAccessBar />

          <main className="min-h-0 min-w-0 w-full max-w-full flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-y-contain px-3 py-3 sm:p-4 md:p-6 [scrollbar-gutter:stable] [-webkit-overflow-scrolling:touch]">
            {children}
          </main>
        </div>

        {/* MOBILE BOTTOM NAV */}
        <BottomNavBar
          menuItems={menuItems}
          activeTab={activeTab}
          onMoreClick={() => setShowMore(true)}
        />

        {/* MORE OPTIONS SHEET */}
        {showMore && (
          <MobileMoreOptions
            items={menuItems}
            onClose={() => setShowMore(false)}
            onLogoutRequest={() => setShowLogoutConfirm(true)}
          />
        )}

        <DeleteConfirmation
          isOpen={showLogoutConfirm}
          userName={profile?.name}
          title={chromeLabels?.confirmLogout ?? "Confirm Logout"}
          message={chromeLabels?.logoutMessage ?? "Are you sure you want to logout?"}
          confirmLabel={chromeLabels?.logout ?? "Logout"}
          cancelLabel={chromeLabels?.cancel ?? "Cancel"}
          onCancel={() => setShowLogoutConfirm(false)}
          onConfirm={async () => {
            await signOutOfDevice({ callbackUrl: "/" });
            setShowLogoutConfirm(false);
          }}
        />
      </div>
    </ToastProvider>
    </SchoolBrandProvider>
  );
}
