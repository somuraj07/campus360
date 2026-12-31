"use client";

import { useState } from "react";
import { Calendar, FileText, ExternalLink } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { CircularRow } from "./types";
import { getImportanceBorderColor } from "./helpers";
import { Badge, InitialsAvatar } from "../../common/ui";

export default function CircularCard({ c }: { c: CircularRow }) {
  const [expanded, setExpanded] = useState(false);
  const contentPreview = c.content.length > 200 ? c.content.slice(0, 200) + "…" : c.content;
  const hasMoreContent = c.content.length > 200;
  const attachments = c.attachments ?? [];

  const level = c.importanceLevel;
  return (
    <article className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-elev-1 pl-1 break-words">
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: getImportanceBorderColor(level) }} aria-hidden />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-xs text-fg-subtle">{c.referenceNumber}</span>
          <Badge tone={level === "High" ? "red" : level === "Low" ? "sky" : "gold"}>{level || "Medium"}</Badge>
        </div>

        <h3 className="mt-2 text-[15px] font-semibold leading-snug text-fg">{c.subject}</h3>

        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-fg-muted">
          {expanded ? c.content : contentPreview}
          {hasMoreContent && (
            <button type="button" onClick={() => setExpanded(!expanded)} className="ml-1 text-sm font-medium text-primary hover:underline">
              {expanded ? "Show less" : "Show more"}
            </button>
          )}
        </p>

        {attachments.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {attachments.map((url, i) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-fg transition-colors hover:bg-elev-2"
              >
                <FileText size={13} className="shrink-0 text-fg-subtle" />
                Attachment {i + 1}
                <ExternalLink size={12} className="shrink-0 text-fg-faint" />
              </a>
            ))}
          </div>
        )}

        {(c.recipients?.length > 0 || c.targetClass) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {c.targetClass && (
              <Badge tone="navy">
                {c.targetClass.name}
                {c.targetClass.section ? ` ${c.targetClass.section}` : ""}
              </Badge>
            )}
            {(c.recipients ?? [])
              .filter((r) => r !== "all")
              .map((r) => (
                <span key={r} className="rounded-full border border-line px-2.5 py-0.5 text-xs capitalize text-fg-muted">
                  {r}
                </span>
              ))}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 [margin-top:max(1rem,auto)]">
          <span className="flex min-w-0 items-center gap-2 text-sm text-fg">
            <InitialsAvatar name={c.issuedBy?.name || "?"} size="sm" />
            <span className="truncate">{c.issuedBy?.name || "—"}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-fg-subtle">
            <Calendar size={13} />
            {formatDate(c.date)}
          </span>
        </div>
      </div>
    </article>
  );
}
