"use client";

import { BarChart3 } from "lucide-react";
import { motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";

const BASE = "/schooladmin/analysis";

const SECTIONS: { slug: string; label: string }[] = [
  { slug: "", label: "Overview" },
  { slug: "gender-enrollment", label: "Boys & girls" },
  { slug: "admission-comparison", label: "Admissions" },
  { slug: "fee-collection", label: "Fee collection" },
  { slug: "fees-comparison", label: "Fees comparison" },
  { slug: "student-credentials", label: "Student credentials" },
];

function SectionPills() {
  const router = useRouter();
  const pathname = usePathname();
  const hrefFor = (slug: string) => (slug ? `${BASE}/${slug}` : BASE);

  return (
    <div className="sticky top-0 z-20 -mx-1 flex gap-1 overflow-x-auto border-b border-line bg-canvas/95 px-1 backdrop-blur [scrollbar-width:none] supports-[backdrop-filter]:bg-canvas/80 [&::-webkit-scrollbar]:hidden">
      {SECTIONS.map(({ slug, label }) => {
        const target = hrefFor(slug);
        const active = pathname === target;
        return (
          <button
            key={slug || "overview"}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => pathname !== target && router.push(target)}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30 ${
              active ? "border-primary text-fg" : "border-transparent text-fg-subtle hover:border-line-strong hover:text-fg"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

type Props = {
  /** When true, only pills (for use inside a parent header card). */
  embedded?: boolean;
};

export default function AnalysisSectionNav({ embedded = false }: Props) {
  if (embedded) {
    return (
      <nav className="w-full min-w-0" aria-label="Analysis sections">
        <SectionPills />
      </nav>
    );
  }

  return (
    <motion.nav
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="mb-4 rounded-xl border border-line bg-elev-1 p-3 shadow-card sm:mb-5 sm:rounded-2xl sm:p-5"
      aria-label="Jump to analysis section"
    >
      <div className="mb-2 flex flex-col gap-2 border-b border-line pb-2 sm:mb-4 sm:gap-3 sm:pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 sm:h-10 sm:w-10 sm:rounded-xl"
            aria-hidden
          >
            <BarChart3 className="h-[18px] w-[18px] text-primary" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight text-fg sm:text-base">Quick navigation</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-fg-muted sm:text-xs">
              Separate pages for each table; overview keeps charts and summary cards.
            </p>
          </div>
        </div>
      </div>
      <SectionPills />
    </motion.nav>
  );
}
