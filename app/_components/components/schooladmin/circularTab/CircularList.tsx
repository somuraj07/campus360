import { Scroll } from "lucide-react";
import { EmptyState } from "../../common/ui";
import { CircularRow } from "./types";
import CircularCard from "./circularCard";

export default function CircularList({
  circulars,
}: {
  circulars: CircularRow[];
}) {
  if (circulars.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line">
        <EmptyState icon={Scroll} title="No circulars match" description="Clear the filters or create a new circular." />
      </div>
    );
  }
  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {circulars.map((c) => (
        <CircularCard key={c.id} c={c} />
      ))}
    </div>
  );
}
