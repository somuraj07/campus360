"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FileText, Megaphone } from "lucide-react";
import { Badge, EmptyState, SearchBox, Segmented, TablePager, type Tone } from "../../common/ui";
import { CalendarLeaf, Sheet } from "../kit/diary";
import { ParentCircular } from "./types";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

const IMPORTANCE_FILTERS = ["all", "high", "medium", "low"] as const;
type ImportanceFilter = (typeof IMPORTANCE_FILTERS)[number];

const IMPORTANCE_TONE: Record<Exclude<ImportanceFilter, "all">, Tone> = {
  high: "red",
  medium: "gold",
  low: "sky",
};

const PAGE_SIZE = 4;

function normalizeImportance(value?: string | null): Exclude<ImportanceFilter, "all"> {
  const lower = value?.toLowerCase();
  if (lower === "high" || lower === "medium" || lower === "low") return lower;
  return "medium";
}

function fileLabel(path: string) {
  const parts = path.split("/");
  try {
    return decodeURIComponent(parts[parts.length - 1] || "Attachment");
  } catch {
    return parts[parts.length - 1] || "Attachment";
  }
}

export default function ParentHomeCircularsSection({ circulars }: { circulars: ParentCircular[] }) {
  const { t, locale } = useParentT();
  const [search, setSearch] = useState("");
  const [importance, setImportance] = useState<ImportanceFilter>("all");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return circulars.filter((item) => {
      const matchImportance = importance === "all" || importance === normalizeImportance(item.importanceLevel);
      const matchQuery =
        !query ||
        item.subject.toLowerCase().includes(query) ||
        item.referenceNumber.toLowerCase().includes(query) ||
        item.content.toLowerCase().includes(query);
      return matchImportance && matchQuery;
    });
  }, [circulars, importance, search]);

  useEffect(() => setPage(1), [importance, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <Sheet title={t("home.circ.title")} description={t("home.circ.desc")} icon={Megaphone} bodyClassName="">
      <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:px-6 sm:items-center sm:justify-between">
        <SearchBox value={search} onChange={setSearch} placeholder={t("home.circ.search")} className="sm:max-w-xs sm:flex-1" />
        <div className="overflow-x-auto no-scrollbar">
          <Segmented
            value={importance}
            onChange={setImportance}
            options={IMPORTANCE_FILTERS.map((f) => ({
              value: f,
              label: f === "all" ? t("common.all") : t(`importance.${f}`),
            }))}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={circulars.length === 0 ? t("home.circ.emptyTitle") : t("home.circ.noMatch")}
          description={circulars.length === 0 ? t("home.circ.emptyDesc") : t("home.circ.noMatchDesc")}
        />
      ) : (
        <ul className="divide-y divide-line-subtle">
          {paged.map((c) => {
            const level = normalizeImportance(c.importanceLevel);
            const isOpen = expanded === c.id;
            return (
              <li key={c.id} className="flex gap-3 px-4 py-4 sm:gap-4 sm:px-6">
                <CalendarLeaf date={new Date(c.date)} locale={locale} size="sm" />
                <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
                  <span className="font-mono tabular-nums">{c.referenceNumber || "—"}</span>
                  <span>{c.issuedBy?.name || t("common.school")}</span>
                  <span className="ml-auto">
                    <Badge tone={IMPORTANCE_TONE[level]} dot>
                      {t(`importance.${level}`)}
                    </Badge>
                  </span>
                </div>
                <h3 className="mt-1 text-[15px] font-semibold leading-snug text-fg">{c.subject}</h3>
                <p className={`mt-1 whitespace-pre-line text-sm leading-relaxed text-fg-muted ${isOpen ? "" : "line-clamp-2"}`}>{c.content}</p>
                {c.content.length > 160 && (
                  <button
                    type="button"
                    onClick={() => setExpanded(isOpen ? null : c.id)}
                    className="mt-1 text-xs font-semibold text-primary hover:underline"
                  >
                    {isOpen ? t("common.showLess") : t("common.readMore")}
                  </button>
                )}
                {(c.attachments?.length ?? 0) > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {c.attachments!.map((file) =>
                      /^https?:\/\//i.test(file) ? (
                        <a
                          key={file}
                          href={file}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-fg hover:bg-elev-2"
                        >
                          <FileText size={13} className="shrink-0 text-primary" />
                          <span className="truncate">{fileLabel(file)}</span>
                          <Download size={13} className="shrink-0 text-fg-subtle" />
                        </a>
                      ) : (
                        <span
                          key={file}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-fg-muted"
                        >
                          <FileText size={13} className="shrink-0 text-primary" />
                          <span className="truncate">{fileLabel(file)}</span>
                        </span>
                      )
                    )}
                  </div>
                )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > PAGE_SIZE && (
        <TablePager
          page={safePage}
          totalPages={totalPages}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          onChange={setPage}
          labels={{ previous: t("common.previous"), next: t("common.next"), range: (from, to, total) => t("common.showing", { from, to, total }) }}
        />
      )}
    </Sheet>
  );
}
