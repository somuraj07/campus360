"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Download, Heart, Newspaper } from "lucide-react";
import { downloadImageFromUrl } from "../../../utils/downloadImage";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";
import { relativeTime } from "@/app/_components/i18n/parent/format";
import { EmptyState, InitialsAvatar } from "../../common/ui";
import { CalendarLeaf, Sheet } from "../kit/diary";
import { ParentEvent, ParentFeed } from "./types";
import { toggleNewsfeedLike } from "@/lib/api/newsfeed";

/* ─────────────── Upcoming events (side panel) ─────────────── */

export function ParentHomeEventsPanel({ events }: { events: ParentEvent[] }) {
  const { t, locale } = useParentT();
  const todayKey = new Date().toDateString();
  return (
    <Sheet title={t("home.events.title")} icon={CalendarDays} bodyClassName="" className="h-full">
      {events.length === 0 ? (
        <EmptyState icon={CalendarDays} title={t("home.events.empty")} description={t("home.events.emptyDesc")} />
      ) : (
        <ul className="divide-y divide-line-subtle">
          {events.slice(0, 6).map((event) => {
            const parsed = event.eventDate ? new Date(event.eventDate) : null;
            const date = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
            const today = date?.toDateString() === todayKey;
            return (
              <li key={event.id} className="flex items-center gap-3 px-4 py-3 sm:px-6">
                <CalendarLeaf date={date} locale={locale} top={date ? undefined : t("home.events.tbd")} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-fg">{event.title}</p>
                  <p className="text-xs text-fg-subtle">
                    {event.type || t("home.events.event")}
                    {date ? ` · ${today ? t("common.today") : date.toLocaleDateString(locale, { weekday: "long" })}` : ""}
                    {today && date ? ` · ${date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })}` : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}

/* ─────────────── School updates (newsfeed) ─────────────── */

type LikeState = Record<string, { liked: boolean; likes: number; busy: boolean }>;

export default function ParentHomeUpdatesSection({ feeds }: { feeds: ParentFeed[] }) {
  const { t, locale } = useParentT();
  const topFeeds = feeds.slice(0, 3);
  const [likes, setLikes] = useState<LikeState>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    const next: LikeState = {};
    for (const f of feeds) next[f.id] = { liked: Boolean(f.likedByMe), likes: Number(f.likes ?? 0), busy: false };
    setLikes(next);
  }, [feeds]);

  const toggleLike = async (id: string) => {
    const prev = likes[id];
    if (!prev || prev.busy) return;
    const optimistic = { liked: !prev.liked, likes: Math.max(0, prev.likes + (prev.liked ? -1 : 1)), busy: true };
    setLikes((s) => ({ ...s, [id]: optimistic }));
    try {
      const { ok, data } = await toggleNewsfeedLike(id);
      if (!ok) throw new Error(data?.message || "Failed to update like");
      setLikes((s) => ({ ...s, [id]: { liked: Boolean(data?.liked), likes: Number(data?.likes ?? optimistic.likes), busy: false } }));
    } catch {
      setLikes((s) => ({ ...s, [id]: { ...prev, busy: false } }));
    }
  };

  return (
    <Sheet title={t("home.updates.title")} description={t("home.updates.desc")} icon={Newspaper} bodyClassName="">
      {topFeeds.length === 0 ? (
        <EmptyState icon={Newspaper} title={t("home.updates.empty")} description={t("home.updates.emptyDesc")} />
      ) : (
        <div className="grid grid-cols-1 gap-4 p-4 sm:p-6 md:grid-cols-2 xl:grid-cols-3">
          {topFeeds.map((feed) => {
            const like = likes[feed.id] ?? { liked: false, likes: 0, busy: false };
            const author = feed.createdBy?.name || t("common.school");
            return (
              <article key={feed.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
                {feed.photo && (
                  <div className="relative">
                    <img src={feed.photo} alt="" className="aspect-video w-full object-cover" loading="lazy" />
                    <button
                      type="button"
                      onClick={async () => {
                        setDownloadingId(feed.id);
                        try {
                          await downloadImageFromUrl(feed.photo!, `school-update-${feed.id}`);
                        } finally {
                          setDownloadingId(null);
                        }
                      }}
                      disabled={downloadingId === feed.id}
                      className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/75 disabled:opacity-50"
                      aria-label={t("common.downloadImage")}
                      title={t("common.downloadImage")}
                    >
                      <Download size={15} />
                    </button>
                  </div>
                )}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center gap-2.5">
                    <InitialsAvatar name={author} src={feed.createdBy?.photoUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-fg">{author}</p>
                      <p className="text-[11px] text-fg-subtle">{relativeTime(feed.createdAt, locale)}</p>
                    </div>
                  </div>
                  <h3 className="mt-3 line-clamp-2 font-display text-[17px] font-medium leading-snug text-fg">{feed.title}</h3>
                  <p className="mt-1 line-clamp-3 text-sm text-fg-muted">{feed.description}</p>
                  <div className="mt-auto pt-3">
                    <button
                      type="button"
                      onClick={() => toggleLike(feed.id)}
                      disabled={like.busy}
                      aria-pressed={like.liked}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                        like.liked
                          ? "bg-red-500/10 text-red-700 dark:text-red-300"
                          : "text-fg-muted hover:bg-elev-2 hover:text-fg"
                      }`}
                    >
                      <Heart size={14} className={like.liked ? "fill-current" : ""} />
                      <span className="tabular-nums">{like.likes}</span>
                      <span>{like.liked ? t("home.updates.liked") : t("home.updates.like")}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
