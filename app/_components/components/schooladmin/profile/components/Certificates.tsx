import { Award, Download } from "lucide-react";
import { Panel, EmptyState } from "../../../common/ui";

type Certificate = {
  id: string;
  title: string;
  issuedDate: string;
  issuedBy: string | null;
  certificateUrl: string | null;
};

type Props = {
  certificates?: Certificate[];
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export const Certificates = ({ certificates = [] }: Props) => {
  return (
    <Panel
      title="Certificates"
      description={certificates.length ? `${certificates.length} issued` : undefined}
      icon={Award}
      bodyClassName={certificates.length ? "p-0" : "p-5"}
    >
      {certificates.length === 0 ? (
        <EmptyState icon={Award} title="No certificates" description="Certificates issued to this student will be listed here." />
      ) : (
        <ul className="divide-y divide-line-subtle">
          {certificates.map((c) => (
            <li key={c.id} className="flex items-center gap-4 px-5 py-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-fg">
                <Award size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold text-fg">{c.title}</p>
                <p className="mt-0.5 text-xs text-fg-subtle">
                  Issued {fmtDate(c.issuedDate)}
                  {c.issuedBy ? ` · ${c.issuedBy}` : ""}
                </p>
              </div>
              {c.certificateUrl ? (
                <a
                  href={c.certificateUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-elev-2 hover:text-primary"
                  aria-label={`Download ${c.title}`}
                >
                  <Download size={17} />
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
};
