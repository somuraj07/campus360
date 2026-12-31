"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCirclePlus, MessagesSquare } from "lucide-react";
import ChatWindow from "../../teacher/parentchat/ChatWindow";
import { Chat, Status } from "../../teacher/parentchat/ChatList";
import NewChatModal from "./NewChatModal";
import ParentTimellyLoader from "../ParentTimellyLoader";
import { approveAppointment, fetchAppointments as fetchAppointmentsApi } from "@/lib/api/communication";
import { Badge, EmptyState, InitialsAvatar, SearchBox, Segmented, btnClass } from "../../common/ui";
import { DiaryHeader } from "../kit/diary";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

function mapAppointmentToChat(apt: {
  id: string;
  status: string;
  note?: string | null;
  student?: { fatherName?: string | null; user?: { name: string | null; photoUrl: string | null } } | null;
  teacher?: { name: string | null; photoUrl: string | null; subject?: string | null } | null;
  messages?: { content: string }[];
}): Chat {
  const statusMap: Record<string, Status> = { pending: "pending", approved: "approved", rejected: "rejected", ended: "ended" };
  return {
    id: apt.id,
    parent: apt.teacher?.name ?? "",
    student: apt.student?.user?.name ?? "",
    lastMessage: apt.messages?.[0]?.content ?? apt.note ?? "",
    status: statusMap[apt.status.toLowerCase()] ?? "pending",
    // No stock-photo fallback: InitialsAvatar shows initials when this is empty.
    avatar: apt.teacher?.photoUrl ?? "",
  };
}

export default function ParentChatTab() {
  const { t } = useParentT();
  const [activeTab, setActiveTab] = useState<"all" | "approved" | "pending">("all");
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [query, setQuery] = useState("");

  const fetchAppointments = useCallback(async () => {
    try {
      const { ok, data } = await fetchAppointmentsApi();
      const list = ok && Array.isArray(data.appointments) ? data.appointments : [];
      setChats((list as Parameters<typeof mapAppointmentToChat>[0][]).map(mapAppointmentToChat));
    } catch {
      setChats([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;

  const filteredChats = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chats.filter(
      (c) =>
        (activeTab === "all" || c.status === activeTab) &&
        (!q || c.parent.toLowerCase().includes(q) || c.lastMessage.toLowerCase().includes(q))
    );
  }, [chats, activeTab, query]);

  const approveChat = async (id: string) => {
    try {
      const { ok } = await approveAppointment(id);
      if (ok) setChats((prev) => prev.map((c) => (c.id === id ? { ...c, status: "approved" as const } : c)));
    } catch {
      // keep UI state
    }
  };

  const statusBadge = (s: Status) =>
    s === "pending" ? (
      <Badge tone="gold">{t("chat.st.pending")}</Badge>
    ) : s === "ended" || s === "rejected" ? (
      <Badge tone="navy">{t("chat.st.closed")}</Badge>
    ) : null;

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.5rem)] min-h-0 w-full max-w-[1400px] flex-col gap-4 sm:gap-5 xl:h-[calc(100dvh-7rem)]">
      <div className={activeChat ? "hidden lg:block" : ""}>
        <DiaryHeader
          eyebrow={t("common.yourChild")}
          title={t("chat.title")}
          description={t("chat.desc")}
          actions={
            <button type="button" onClick={() => setShowModal(true)} className={`${btnClass("primary")} h-11`}>
              <MessageCirclePlus size={17} />
              {t("chat.new")}
            </button>
          }
        />
      </div>

      <div className="flex min-h-0 flex-1 gap-5">
        {/* Conversation list */}
        <section
          className={`min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-line bg-elev-1 lg:flex lg:w-96 lg:flex-none ${
            activeChat ? "hidden" : "flex"
          }`}
        >
          <div className="space-y-3 border-b border-line p-3 sm:p-4">
            <Segmented
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: "all", label: t("common.all") },
                { value: "approved", label: t("chat.st.active") },
                { value: "pending", label: t("chat.st.pending") },
              ]}
            />
            <SearchBox value={query} onChange={setQuery} placeholder={t("chat.search")} />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {loading ? (
              <ParentTimellyLoader preset="chat" compact bare className="py-8" />
            ) : filteredChats.length === 0 ? (
              <EmptyState
                icon={MessagesSquare}
                title={chats.length === 0 ? t("chat.emptyTitle") : t("chat.noMatch")}
                description={chats.length === 0 ? t("chat.emptyDesc") : undefined}
              />
            ) : (
              <ul className="divide-y divide-line-subtle">
                {filteredChats.map((chat) => (
                  <li key={chat.id}>
                    <button
                      type="button"
                      onClick={() => setActiveChatId(chat.id)}
                      className={`flex w-full gap-3 px-4 py-3.5 text-left transition hover:bg-elev-2 ${
                        chat.id === activeChatId ? "bg-primary/5" : ""
                      }`}
                    >
                      <InitialsAvatar name={chat.parent || t("common.teacher")} src={chat.avatar} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{chat.parent || t("common.teacher")}</p>
                          {statusBadge(chat.status)}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{chat.lastMessage || t("chat.noMessages")}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Conversation */}
        <section
          className={`min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-elev-1 ${
            activeChat ? "flex" : "hidden lg:flex"
          }`}
        >
          {activeChat ? (
            <ChatWindow
              chat={{ ...activeChat, parent: activeChat.parent || t("common.teacher") }}
              onBack={() => setActiveChatId(null)}
              onApprove={() => approveChat(activeChat.id)}
              onReject={() => {}}
              variant="parent"
            />
          ) : (
            <EmptyState icon={MessagesSquare} title={t("chat.pick")} />
          )}
        </section>
      </div>

      {showModal && <NewChatModal onClose={() => setShowModal(false)} onSuccess={fetchAppointments} />}
    </div>
  );
}
