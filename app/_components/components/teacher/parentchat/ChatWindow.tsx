"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ArrowLeft,
  Check,
  X,
  Send,
  UserPlus,
  PhoneOff,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { fetchMessages as fetchMessagesApi, sendMessage } from "@/lib/api/communication";
import { Chat } from "./ChatList";
import TimellyLoader from "../../common/TimellyLoader";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";
import { InitialsAvatar } from "../../common/ui";

type Message = {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
};

type Props = {
  chat: Chat;
  onBack: () => void;
  onApprove: () => void;
  onReject: () => void;
  onEndChat?: () => void;
  variant?: "teacher" | "parent";
};

export default function ChatWindow({
  chat,
  onBack,
  onApprove,
  onReject,
  onEndChat,
  variant = "teacher",
}: Props) {
  // English for teachers; follows the parent portal language when rendered inside it.
  const { t } = useParentT();
  const { data: session } = useSession();
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState("");
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);

  const fetchMessages = useCallback(async () => {
    if (chat.status !== "approved" && chat.status !== "ended") return;
    setLoadingMessages(true);
    try {
      const { ok, data } = await fetchMessagesApi(chat.id);
      if (!ok) return;
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    } catch {
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  }, [chat.id, chat.status]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  const handleSend = async () => {
    const text = messageInput.trim();
    if (!text || sending || !canChat) return;
    setSending(true);
    try {
      const { ok, data } = await sendMessage(chat.id, text);
      if (!ok) {
        console.error(data?.message ?? "Failed to send");
        return;
      }
      setMessages((prev) => [...prev, data]);
      setMessageInput("");
    } catch (e) {
      console.error("Send error:", e);
    } finally {
      setSending(false);
    }
  };

  const isPending = chat.status === "pending";
  const isRejected = chat.status === "rejected";
  const isEnded = chat.status === "ended";
  const canChat = chat.status === "approved";
  const myId = session?.user?.id ?? "";

  return (
    <div className="flex flex-col h-full w-full min-h-0">

      {/* ================= Header ================= */}
      <div className="p-3 sm:p-4 border-b border-line shrink-0">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              onClick={onBack}
              className="lg:hidden text-fg shrink-0 p-1 -m-1 touch-manipulation"
              aria-label={t("chat.back")}
            >
              <ArrowLeft size={22} />
            </button>

            <InitialsAvatar name={chat.parent} src={chat.avatar} />

            <div className="min-w-0">
              <p className="font-semibold text-fg truncate">
                {chat.parent}
              </p>
              <p className="text-xs md:text-sm text-primary truncate">
                {variant === "parent" ? t("chat.about", { name: chat.student }) : `Parent of ${chat.student}`}
              </p>
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">

            {/* Approve / Reject: only teacher sees these */}
            {isPending && variant === "teacher" && (
              <>
                <button
                  onClick={onApprove}
                  className="px-3 py-2 sm:py-1.5 rounded-full bg-primary text-on-primary text-xs sm:text-sm flex items-center gap-1 touch-manipulation min-h-[44px] sm:min-h-0"
                >
                  <Check size={16} />
                  <span className="hidden sm:inline">Approve</span>
                </button>

                <button
                  onClick={onReject}
                  className="px-3 py-2 sm:py-1.5 rounded-full bg-red-500/20 text-red-700 dark:text-red-400 text-xs sm:text-sm flex items-center gap-1 touch-manipulation min-h-[44px] sm:min-h-0"
                >
                  <X size={16} />
                  <span className="hidden sm:inline">Reject</span>
                </button>
              </>
            )}

            {/* End chat: only teacher can end an approved chat */}
            {canChat && variant === "teacher" && onEndChat && (
              <button
                onClick={onEndChat}
                className="px-3 py-2 sm:py-1.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400 text-xs sm:text-sm flex items-center gap-1 touch-manipulation min-h-[44px] sm:min-h-0"
                title="End chat"
                aria-label="End chat"
              >
                <PhoneOff size={16} />
                <span className="hidden sm:inline">End chat</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ================= Body ================= */}
      {isPending && (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
          <div className="w-16 h-16 rounded-full bg-elev-2 flex items-center justify-center mb-4">
            <UserPlus className="text-primary" size={28} />
          </div>

          <p className="text-lg text-fg">
            {variant === "parent" ? t("chat.waitingTitle", { name: chat.parent }) : `${chat.parent} wants to connect with you`}
          </p>
          <p className="text-sm text-fg-subtle mt-2">
            {variant === "parent" ? t("chat.waitingDesc") : "Approve to start chatting"}
          </p>
        </div>
      )}

      {!isPending && !isRejected && (
        <div className="flex-1 flex flex-col p-3 sm:p-4 overflow-hidden min-h-0">
          {isEnded && (
            <p className="text-center text-amber-700 dark:text-amber-400 text-sm py-2 border-b border-line mb-2">
              {t("chat.ended")}
            </p>
          )}
          <div className="flex-1 space-y-3 overflow-y-auto">
            {loadingMessages ? (
              <div className="py-4">
                <TimellyLoader compact bare title={t("chat.loadingMessages")} steps={[t("nav.chat")]} />
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center text-fg-muted text-sm py-4">
                {isEnded ? t("chat.noMessagesEnded") : t("chat.noMessages")}
              </div>
            ) : (
              messages.map((m) => {
                const isMe = m.senderId === myId;
                return (
                  <div
                    key={m.id}
                    className={`max-w-[85%] sm:max-w-[75%] rounded-xl p-3 text-sm ${
                      isMe
                        ? "ml-auto bg-primary text-on-primary"
                        : "bg-elev-2 text-fg"
                    }`}
                  >
                    {m.content}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {isRejected && (
        <div className="flex-1 flex items-center justify-center text-fg-muted text-sm">
          {t("chat.closed")}
        </div>
      )}

      {/* ================= Input ================= */}
      {!isRejected && !isEnded && (
        <div className="p-3 sm:p-4 pb-4 border-t border-line flex items-center gap-2 sm:gap-3 shrink-0">
          <input
            disabled={isPending || !canChat}
            value={messageInput}
            onChange={(e) => setMessageInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            className="flex-1 min-w-0 bg-elev-1 rounded-xl px-4 py-3 sm:py-2.5 text-base sm:text-sm outline-none text-fg disabled:opacity-40"
            placeholder={
              isPending
                ? variant === "parent"
                  ? t("chat.waitingDesc")
                  : "Approve request to start chatting…"
                : t("chat.typeMessage")
            }
          />

          <button
            disabled={isPending || !canChat || sending}
            onClick={handleSend}
            className="text-primary disabled:opacity-40 p-2 -m-2 touch-manipulation min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center"
            aria-label={t("chat.send")}
          >
            <Send size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
