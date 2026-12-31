"use client";

import { useState } from "react";
import { Heart, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { formatRelativeTime } from "../../../utils/format";
import { downloadImageFromUrl } from "../../../utils/downloadImage";
import type { NewsFeedItem } from "../../../hooks/useNewsFeeds";
import { InitialsAvatar } from "../../common/ui";

interface PostCardProps {
  post: NewsFeedItem;
  onLike: (id: string) => void;
  isLiking?: boolean;
}

export default function PostCard({ post, onLike, isLiking = false }: PostCardProps) {
  const photoUrl = post.createdBy?.photoUrl ?? null;
  const authorName = post.createdBy?.name ?? "School";
  const timeStr = formatRelativeTime(post.createdAt);

  const images = (post.photos && post.photos.length > 0) ? post.photos : (post.photo ? [post.photo] : []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [downloadingIndex, setDownloadingIndex] = useState<number | null>(null);
  const hasMultiple = images.length > 1;

  const handleDownloadImage = async (idx: number) => {
    const url = images[idx];
    if (!url) return;
    setDownloadingIndex(idx);
    try {
      await downloadImageFromUrl(url, `newsfeed-${post.id}-${idx + 1}`);
    } finally {
      setDownloadingIndex(null);
    }
  };

  const goPrev = () => setCurrentIndex((i) => (i <= 0 ? images.length - 1 : i - 1));
  const goNext = () => setCurrentIndex((i) => (i >= images.length - 1 ? 0 : i + 1));

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-elev-1">
      <header className="flex items-center gap-3 px-5 pt-4">
        <InitialsAvatar name={authorName || "School"} src={photoUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-fg">{authorName}</p>
          <p className="text-xs text-fg-subtle">{timeStr}</p>
        </div>
      </header>

      <div className="px-5 pb-4 pt-3">
        <h3 className="text-[15px] font-semibold leading-snug text-fg">{post.title}</h3>
        {post.description ? (
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-fg-muted">{post.description}</p>
        ) : null}
      </div>

      {images.length > 0 && (
        <div className="group relative w-full bg-well">
          <img src={images[currentIndex]} alt="" className="block max-h-[560px] w-full object-contain" />
          <button
            type="button"
            onClick={() => handleDownloadImage(currentIndex)}
            disabled={downloadingIndex === currentIndex}
            className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75 disabled:opacity-50"
            aria-label="Download image"
            title="Download image"
          >
            <Download size={16} />
          </button>
          {hasMultiple && (
            <>
              <button type="button" onClick={goPrev} className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75" aria-label="Previous photo">
                <ChevronLeft size={18} />
              </button>
              <button type="button" onClick={goNext} className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75" aria-label="Next photo">
                <ChevronRight size={18} />
              </button>
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white tabular-nums">
                {currentIndex + 1} / {images.length}
              </span>
            </>
          )}
        </div>
      )}

      <footer className="flex items-center border-t border-line px-3 py-2">
        <button
          type="button"
          onClick={() => onLike(post.id)}
          disabled={isLiking}
          aria-pressed={post.likedByMe}
          className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-fg-muted transition-colors hover:bg-elev-2 hover:text-fg disabled:opacity-60"
        >
          <Heart size={16} className={post.likedByMe ? "fill-red-500 text-red-500" : ""} />
          <span className="font-medium tabular-nums">{post.likes}</span>
          <span className="sr-only">likes</span>
        </button>
      </footer>
    </article>
  );
}
