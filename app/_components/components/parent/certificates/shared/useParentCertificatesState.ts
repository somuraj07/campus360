import { useCallback, useEffect, useMemo, useState } from "react";
import type { MsgKey } from "@/app/_components/i18n/parent/ParentI18n";
import { useSession } from "next-auth/react";
import type { Certificate, CertificateRequest } from "./parentCertificatesHelpers";

export function useParentCertificatesState() {
  const { data: session } = useSession();
  const [certificateRequests, setCertificateRequests] = useState<CertificateRequest[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState("");
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [certificateType, setCertificateType] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  // `key` is a parent-portal translation key; the component renders it with t().
  const [message, setMessage] = useState<{ key: MsgKey; type: "success" | "error" } | null>(null);

  const fetchData = useCallback(async () => {
    if (!session) return;

    setLoading(true);
    try {
      let certReqRes = await fetch("/api/tc/list", { credentials: "include" });
      if (certReqRes.status === 404) {
        certReqRes = await fetch("/api/certificates/requests/list", { credentials: "include" });
      }
      if (certReqRes.ok) {
        const certReqData = await certReqRes.json();
        const requests = certReqData.certificateRequests || certReqData.tcs || [];
        setCertificateRequests(requests);
        if (requests?.[0]?.student?.user?.name) {
          setStudentName((prev) => prev || requests[0].student.user.name || "");
        }
      }

      const certRes = await fetch("/api/certificates/list", { credentials: "include" });
      if (certRes.ok) {
        const certData = await certRes.json();
        setCertificates(certData.certificates || []);
        if (certData.certificates?.[0]?.student?.user?.name) {
          setStudentName((prev) => prev || certData.certificates[0].student.user.name || "");
        }
      }

      if (session.user.name) {
        setStudentName((prev) => prev || session.user.name || "");
      }
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRequestCertificate = async () => {
    if (!certificateType) {
      setMessage({ key: "cert.err.type", type: "error" });
      return;
    }
    if (!requestReason.trim()) {
      setMessage({ key: "cert.err.reason", type: "error" });
      return;
    }

    setRequestLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/certificates/requests/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ certificateType, reason: requestReason }),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Certificate request failed:", data?.message);
        setMessage({ key: "cert.err.failed", type: "error" });
        return;
      }

      setMessage({ key: "cert.sent", type: "success" });
      setCertificateType("");
      setRequestReason("");
      setShowRequestModal(false);
      await fetchData();
      setTimeout(() => setMessage(null), 4000);
    } catch {
      setMessage({ key: "common.loadFailed", type: "error" });
    } finally {
      setRequestLoading(false);
    }
  };

  const pendingRequests = certificateRequests.filter((req) => req.status === "PENDING");
  const approvedRequests = certificateRequests.filter((req) => req.status === "APPROVED");
  const rejectedRequests = certificateRequests.filter((req) => req.status === "REJECTED");
  const totalIssued = certificates.length + approvedRequests.length;

  // Merge issued certificates (Certificate table) + approved requests (TransferCertificate) so "Approved Certificates" shows both
  const approvedCertificatesToShow = useMemo(() => {
    const fromIssued: Certificate[] = certificates;
    const fromRequests: Certificate[] = approvedRequests.map((req) => ({
      id: req.id,
      title: req.certificateType || "Certificate",
      description: req.reason,
      issuedDate: req.issuedDate || req.createdAt || new Date().toISOString(),
      certificateUrl: req.tcDocumentUrl,
      student: req.student,
    }));
    return [...fromIssued, ...fromRequests];
  }, [certificates, approvedRequests]);

  return {
    certificateRequests,
    certificates,
    loading,
    studentName,
    showRequestModal,
    setShowRequestModal,
    certificateType,
    setCertificateType,
    requestReason,
    setRequestReason,
    requestLoading,
    message,
    handleRequestCertificate,
    pendingRequests,
    approvedRequests,
    rejectedRequests,
    totalIssued,
    approvedCertificatesToShow,
  };
}
