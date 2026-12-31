"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { SaPage, SaPageHeader, btnClass } from "../common/ui";
import FeeStatCards from "./fees/FeeStatCards";
import AdmissionFeeDayReport from "./fees/AdmissionFeeDayReport";
import OfflinePaymentForm from "./fees/OfflinePaymentForm";
import AddExtraFeeForm from "./fees/AddExtraFeeForm";
import HostelMessFeesPanel from "./fees/HostelMessFeesPanel";
import ExtraFeeHeadTemplatesPanel from "./fees/ExtraFeeHeadTemplatesPanel";
import ExtraFeesList from "./fees/ExtraFeesList";
import FeeStructureConfig from "./fees/FeeStructureConfig";
import FeeRecordsTable from "./fees/FeeRecordsTable";
import FeeTransactionsList from "./fees/FeeTransactionsList";
import FeesSectionNav, { feesSectionHref, feesSectionMeta } from "./fees/FeesSectionNav";
import { Banknote, ClipboardList } from "lucide-react";
import PettyCashSection from "./fees/PettyCashSection";
import ReceiptLookup from "./fees/ReceiptLookup";
import BulkFeeEdit from "./fees/BulkFeeEdit";
import type { Class, Student, FeeSummary, FeeRecord, FeeStructure, ExtraFee } from "./fees/types";
import Spinner from "../common/Spinner";
import {
  feesPageReady,
  feesRequirementsForSection,
  type FeesSection,
} from "@/lib/fees/feesPageRequirements";
import { invalidateFeesTransactionsCache } from "@/lib/fees/feesTransactionsCache";
import {
  invalidateSchoolFeesPageCache,
  loadSchoolFeesPage,
  peekLastFeesSchoolId,
  peekSchoolFeesPageForSection,
  warmSchoolFeesPage,
} from "@/lib/fees/loadSchoolFeesPage";

type FeesTabProps = {
  section?: FeesSection;
};

function SectionLoader() {
  return (
    <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-line bg-elev-1">
      <Spinner />
    </div>
  );
}

function applySnapshot(
  snap: Awaited<ReturnType<typeof loadSchoolFeesPage>>,
  setters: {
    setFees: (v: FeeRecord[]) => void;
    setFeeRecords: (v: FeeRecord[] | null) => void;
    setStats: (v: FeeSummary | null) => void;
    setClasses: (v: Class[] | null) => void;
    setStudents: (v: Student[] | null) => void;
    setStructures: (v: FeeStructure[] | null) => void;
    setExtraFees: (v: ExtraFee[] | null) => void;
  }
) {
  setters.setFees(snap.fees);
  setters.setStats(snap.stats);
  if (snap.feeRecords !== null) setters.setFeeRecords(snap.feeRecords);
  if (snap.classes !== null) setters.setClasses(snap.classes);
  if (snap.students !== null) setters.setStudents(snap.students);
  if (snap.structures !== null) setters.setStructures(snap.structures);
  if (snap.extraFees !== null) setters.setExtraFees(snap.extraFees);
}

export default function FeesTab({ section }: FeesTabProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const schoolId = session?.user?.schoolId ?? null;
  const req = useMemo(() => feesRequirementsForSection(section), [section]);

  const initialSnap = peekSchoolFeesPageForSection(
    schoolId ?? peekLastFeesSchoolId(),
    section
  );
  const pettyCashOnly = section === "petty-cash";

  const [fees, setFees] = useState<FeeRecord[]>(initialSnap?.fees ?? []);
  const [feeRecords, setFeeRecords] = useState<FeeRecord[] | null>(initialSnap?.feeRecords ?? null);
  const [stats, setStats] = useState<FeeSummary | null>(initialSnap?.stats ?? null);
  const [classes, setClasses] = useState<Class[] | null>(initialSnap?.classes ?? null);
  const [students, setStudents] = useState<Student[] | null>(initialSnap?.students ?? null);
  const [structures, setStructures] = useState<FeeStructure[] | null>(initialSnap?.structures ?? null);
  const [extraFees, setExtraFees] = useState<ExtraFee[] | null>(initialSnap?.extraFees ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const setters = {
    setFees,
    setFeeRecords,
    setStats,
    setClasses,
    setStudents,
    setStructures,
    setExtraFees,
  };

  const sectionReady = useMemo(
    () =>
      pettyCashOnly ||
      feesPageReady(req, {
        stats,
        feeRecords: req.feeRecords ? feeRecords : null,
        classes: req.classes ? classes : null,
        students: req.students ? students : null,
        structures: req.structures ? structures : null,
        extraFees: req.extraFees ? extraFees : null,
      }),
    [pettyCashOnly, req, stats, feeRecords, classes, students, structures, extraFees]
  );

  const fetchData = useCallback(
    async (options?: { revalidate?: boolean }) => {
      try {
        const snap = await loadSchoolFeesPage(section, {
          schoolId,
          revalidate: options?.revalidate,
        });
        applySnapshot(snap, setters);
        setLoadError(null);
      } catch (e) {
        console.error(e);
        setLoadError(e instanceof Error ? e.message : "Failed to load fees data");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setters is an object of stable React state setters, recreated each render
    [schoolId, section]
  );

  useEffect(() => {
    if (pettyCashOnly) return;
    const cached = peekSchoolFeesPageForSection(schoolId, section);
    if (cached) applySnapshot({ ...cached, fromCache: true }, setters);

    const controller = new AbortController();
    void loadSchoolFeesPage(section, {
      schoolId,
      revalidate: true,
      signal: controller.signal,
    })
      .then((snap) => {
        applySnapshot(snap, setters);
        setLoadError(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.error(err);
        setLoadError(err instanceof Error ? err.message : "Failed to load fees data");
      });
    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- setters is an object of stable React state setters, recreated each render
  }, [schoolId, section, pettyCashOnly]);

  useEffect(() => {
    if (schoolId) warmSchoolFeesPage(schoolId);
  }, [schoolId]);

  const reloadAfterMutation = useCallback(() => {
    void (async () => {
      if (schoolId) {
        invalidateSchoolFeesPageCache(schoolId);
        invalidateFeesTransactionsCache(schoolId);
      }
      await fetchData({ revalidate: true });
      try {
        router.refresh();
      } catch {
        /* noop */
      }
    })();
  }, [router, fetchData, schoolId]);

  const recordsForTable = req.feeRecords ? (feeRecords ?? []) : fees;
  const classesList = classes ?? [];
  const studentsList = students ?? [];
  const structuresList = structures ?? [];
  const extraFeesList = extraFees ?? [];

  const sectionMeta = feesSectionMeta(pathname);
  const isOverview = section === undefined || section === "overview";

  return (
    <SaPage>
        <SaPageHeader
          eyebrow="Finance"
          title={sectionMeta.title}
          description={sectionMeta.description}
          actions={
            isOverview ? (
              <>
                <button
                  type="button"
                  onClick={() => router.push(feesSectionHref("fees-records"))}
                  className={btnClass("secondary")}
                >
                  <ClipboardList size={16} />
                  Fee records
                </button>
                <button
                  type="button"
                  onClick={() => router.push(feesSectionHref("offline-payment"))}
                  className={btnClass("primary")}
                >
                  <Banknote size={16} />
                  Record payment
                </button>
              </>
            ) : undefined
          }
        />

        <FeesSectionNav schoolId={schoolId} />

        {loadError && (
          <div className="flex flex-col gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-800 dark:text-red-200 sm:flex-row sm:items-center sm:justify-between">
            <span>Couldn&apos;t load fees data: {loadError}</span>
            <button
              type="button"
              onClick={() => void fetchData({ revalidate: true })}
              className={`${btnClass("dangerSoft", "sm")} self-start sm:self-auto`}
            >
              Retry
            </button>
          </div>
        )}

        {(section === undefined || section === "overview") && (
          <div id="fees-section-overview" className="scroll-mt-28 space-y-6">
            {!sectionReady && req.summary ? (
              <SectionLoader />
            ) : (
              <FeeStatCards stats={stats} />
            )}
            <AdmissionFeeDayReport />
          </div>
        )}

        {(section === undefined || section === "offline-payment" || section === "add-extra-fees") && (
          <div
            className={
              section === undefined
                ? "grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6"
                : section === "add-extra-fees"
                  ? "mx-auto w-full max-w-6xl"
                  : "w-full"
            }
          >
            {(section === undefined || section === "offline-payment") && (
              <div id="fees-section-offline-payment" className="scroll-mt-28 min-w-0">
                {!sectionReady && section === "offline-payment" ? (
                  <SectionLoader />
                ) : (
                  <OfflinePaymentForm
                    classes={classesList}
                    structures={structuresList}
                    extraFees={extraFeesList}
                    students={studentsList}
                    onSuccess={reloadAfterMutation}
                  />
                )}
              </div>
            )}
            {(section === undefined || section === "add-extra-fees") && (
              <div
                id="fees-section-add-extra-fees"
                className={`scroll-mt-28 min-w-0 flex flex-col ${section === "add-extra-fees" ? "gap-6" : section === undefined ? "mt-4" : ""}`}
              >
                {section === "add-extra-fees" && (
                  <>
                    {!sectionReady ? (
                      <SectionLoader />
                    ) : (
                      <>
                        <HostelMessFeesPanel
                          classes={classesList}
                          extraFees={extraFeesList}
                          schoolResidencyHeadName="Hostel Fee"
                          classHeadName="Mess Fee"
                          onSuccess={reloadAfterMutation}
                        />
                        <ExtraFeeHeadTemplatesPanel onSuccess={reloadAfterMutation} />
                      </>
                    )}
                  </>
                )}
                {section === "add-extra-fees" && !sectionReady ? null : (
                  <AddExtraFeeForm classes={classesList} students={studentsList} onSuccess={reloadAfterMutation} />
                )}
              </div>
            )}
          </div>
        )}

        {(section === undefined || section === "fee-structure") && (
          <div id="fees-section-fee-structure" className="scroll-mt-28">
            {!sectionReady && section === "fee-structure" ? (
              <SectionLoader />
            ) : (
              <FeeStructureConfig
                classes={classesList}
                structures={structuresList}
                onSuccess={reloadAfterMutation}
              />
            )}
          </div>
        )}

        {(section === undefined || section === "extra-fees-catalog") && (
          <div id="fees-section-extra-fees-catalog" className="scroll-mt-28">
            {!sectionReady && section === "extra-fees-catalog" ? (
              <SectionLoader />
            ) : (
              <ExtraFeesList
                extraFees={extraFeesList}
                classes={classesList}
                students={studentsList}
                onSuccess={reloadAfterMutation}
              />
            )}
          </div>
        )}

        {(section === undefined || section === "transactions") && (
          <div id="fees-section-transactions" className="scroll-mt-28">
            <FeeTransactionsList
              schoolId={schoolId}
              classes={classesList}
              onSuccess={reloadAfterMutation}
            />
          </div>
        )}

        {(section === undefined || section === "student-fee-records" || section === "fees-records") && (
          <div id="fees-section-student-fee-records" className="scroll-mt-28">
            {!sectionReady && (section === "fees-records" || section === "student-fee-records") ? (
              <SectionLoader />
            ) : (
              <FeeRecordsTable fees={recordsForTable} classes={classesList} />
            )}
          </div>
        )}

        {section === "receipt-lookup" && (
          <div id="fees-section-receipt-lookup" className="scroll-mt-28 w-full">
            <ReceiptLookup />
          </div>
        )}

        {section === "bulk-fee-edit" && (
          <div id="fees-section-bulk-fee-edit" className="scroll-mt-28 w-full">
            <BulkFeeEdit />
          </div>
        )}

        {(section === undefined || section === "petty-cash") && (
          <div
            id="fees-section-petty-cash"
            className={`scroll-mt-28 ${section === undefined ? "" : "w-full"}`}
          >
            <PettyCashSection />
          </div>
        )}
    </SaPage>
  );
}
