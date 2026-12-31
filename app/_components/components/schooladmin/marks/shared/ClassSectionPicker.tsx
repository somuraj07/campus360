import { Check, Loader2, Search } from "lucide-react";

export function ClassSectionPicker({
  selectMode,
  selectedKeys,
  classSearch,
  onClassSearchChange,
  allVisibleSelected,
  onSelectAllVisible,
  classesLoading,
  filteredOptions,
  onToggleKey,
}: {
  selectMode: "class" | "section";
  selectedKeys: Set<string>;
  classSearch: string;
  onClassSearchChange: (v: string) => void;
  allVisibleSelected: boolean;
  onSelectAllVisible: () => void;
  classesLoading: boolean;
  filteredOptions: { key: string; label: string; hint: string | null }[];
  onToggleKey: (key: string) => void;
}) {
  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <p className="text-xs text-fg-subtle">
          <span className="font-semibold text-fg tabular-nums">{selectedKeys.size}</span> selected
        </p>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
            <input
              value={classSearch}
              onChange={(e) => onClassSearchChange(e.target.value)}
              placeholder={selectMode === "class" ? "Search class…" : "Search section…"}
              className="h-9 w-full rounded-lg border border-line-strong bg-surface pl-9 pr-3 text-sm text-fg outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </div>
          <button
            type="button"
            onClick={onSelectAllVisible}
            className="h-9 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-fg hover:bg-elev-2"
          >
            {allVisibleSelected ? "Clear visible" : "Select all visible"}
          </button>
        </div>
      </div>

      {classesLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="animate-spin text-primary" size={24} />
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 max-h-64 overflow-y-auto no-scrollbar p-1">
          {filteredOptions.map((o) => {
            const on = selectedKeys.has(o.key);
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => onToggleKey(o.key)}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-left text-sm border transition ${
                  on
                    ? "border-primary bg-primary/[0.06] text-fg"
                    : "border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-md border shrink-0 ${
                    on ? "bg-primary border-primary text-on-primary" : "border-line-strong"
                  }`}
                >
                  {on ? <Check size={12} strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{o.label}</span>
                  {o.hint ? (
                    <span className="block text-[10px] text-fg-subtle truncate">{o.hint}</span>
                  ) : null}
                </span>
              </button>
            );
          })}
          {filteredOptions.length === 0 && (
            <p className="col-span-full text-sm text-fg-subtle py-4 text-center">
              No classes found
            </p>
          )}
        </div>
      )}
    </div>
  );
}
