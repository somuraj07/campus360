"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Check, Clock, Copy, Inbox, KeyRound, Lock, Mail, Plus } from "lucide-react";
import { Alert, Badge, DataTable, EmptyState, KpiCard, KpiGrid, LoadingBlock, Panel, SaPage, SaPageHeader, Segmented, Td, Th, btnClass, type Tone } from "../common/ui";

type TrialRequest = {
  id: string;
  schoolName: string;
  contactName: string;
  email: string;
  phone: string;
  city: string | null;
  studentCount: number | null;
  message: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
};
type TrialKey = {
  id: string;
  keyHint: string;
  trialDays: number;
  note: string | null;
  forSchool: string | null;
  forEmail: string | null;
  state: "UNUSED" | "USED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  usedAt: string | null;
  usedBySchool: string | null;
  createdAt: string;
};
type PlanSchool = {
  id: string;
  name: string;
  state: "TRIAL" | "ACTIVE" | "EXPIRED" | "LEGACY";
  endsAt: number | null;
  plan: string | null;
  cycle: string | null;
  students: number;
};
type NewKey = { key: string; activateUrl: string; trialDays: number; emailed: boolean; emailedTo: string | null; forSchool?: string };
type View = "requests" | "keys" | "schools";

const fmt = (v: string | number | null) => (v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-");
const KEY_TONE: Record<TrialKey["state"], Tone> = { UNUSED: "navy", USED: "green", REVOKED: "red", EXPIRED: "gold" };
const KEY_LABEL: Record<TrialKey["state"], string> = { UNUSED: "Not used yet", USED: "Used", REVOKED: "Revoked", EXPIRED: "Expired" };
const STATE_TONE: Record<PlanSchool["state"], Tone> = { TRIAL: "sky", ACTIVE: "green", EXPIRED: "red", LEGACY: "navy" };
const STATE_LABEL: Record<PlanSchool["state"], string> = { TRIAL: "On trial", ACTIVE: "Paid", EXPIRED: "Locked", LEGACY: "Not billed" };
const REQ_TONE: Record<TrialRequest["status"], Tone> = { PENDING: "gold", APPROVED: "green", REJECTED: "red" };
const REQ_LABEL: Record<TrialRequest["status"], string> = { PENDING: "Waiting", APPROVED: "Key sent", REJECTED: "Rejected" };

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={btnClass("secondary", "sm")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // clipboard blocked: the value is on screen to select by hand
        }
      }}
    >
      {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : label}
    </button>
  );
}

export default function Trials() {
  const [view, setView] = useState<View>("requests");
  const [data, setData] = useState<{ requests: TrialRequest[]; keys: TrialKey[]; schools: PlanSchool[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<NewKey | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/superadmin/trials", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message);
      setData(json);
      setError(null);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Could not load trials.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const call = async (id: string, url: string, method: "POST" | "PATCH", body: unknown) => {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.message || "That didn't work. Please try again.");
        return null;
      }
      await load();
      return json;
    } catch {
      setError("That didn't work. Please check your connection and try again.");
      return null;
    } finally {
      setBusy(null);
    }
  };

  const createKey = async (request?: TrialRequest, emailKey = false) => {
    const json = await call(request?.id ?? "new-key", "/api/superadmin/trials", "POST", { requestId: request?.id, emailKey });
    if (json?.key) setNewKey({ ...json, forSchool: request?.schoolName });
  };

  const pending = data?.requests.filter((r) => r.status === "PENDING").length ?? 0;
  const onTrial = data?.schools.filter((s) => s.state === "TRIAL").length ?? 0;
  const paid = data?.schools.filter((s) => s.state === "ACTIVE").length ?? 0;
  const lockedCount = data?.schools.filter((s) => s.state === "EXPIRED").length ?? 0;

  return (
    <SaPage>
      <SaPageHeader
        title="Trials & plans"
        description="Schools ask for a trial, you send a key, and the key gives them 7 days. After that the school is locked until it buys a plan."
        actions={
          <button type="button" onClick={() => createKey()} disabled={busy !== null} className={btnClass("primary")}>
            <Plus size={16} /> New trial key
          </button>
        }
      />

      {error && <Alert tone="error">{error}</Alert>}

      {newKey && (
        <Alert tone="success">
          <p className="font-semibold">
            Trial key{newKey.forSchool ? ` for ${newKey.forSchool}` : ""} ({newKey.trialDays} days)
          </p>
          <p className="mt-1 select-all font-mono text-lg tracking-wider">{newKey.key}</p>
          <p className="mt-1 text-xs">
            {newKey.emailed
              ? `Emailed to ${newKey.emailedTo}. `
              : "Not emailed. "}
            Copy it now: for safety it is shown only once. It works one time and must be used within 14 days.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <CopyButton value={newKey.key} label="Copy key" />
            <CopyButton value={newKey.activateUrl} label="Copy sign-up link" />
            <button type="button" onClick={() => setNewKey(null)} className={btnClass("ghost", "sm")}>
              Done
            </button>
          </div>
        </Alert>
      )}

      <KpiGrid phoneCols={2}>
        <KpiCard label="Requests waiting" value={pending} icon={Inbox} tone="gold" />
        <KpiCard label="On trial" value={onTrial} icon={Clock} tone="sky" />
        <KpiCard label="Paid schools" value={paid} icon={BadgeCheck} tone="green" />
        <KpiCard label="Locked" value={lockedCount} icon={Lock} tone="red" />
      </KpiGrid>

      <Segmented<View>
        value={view}
        onChange={setView}
        options={[
          { value: "requests", label: `Requests${pending ? ` (${pending})` : ""}` },
          { value: "keys", label: "Keys" },
          { value: "schools", label: "Schools" },
        ]}
      />

      {!data ? (
        <LoadingBlock />
      ) : view === "requests" ? (
        <Panel bodyClassName="p-0">
          {data.requests.length === 0 ? (
            <EmptyState icon={Mail} title="No trial requests yet" description="Requests from the “Start a free trial” page appear here and are emailed to you." />
          ) : (
            <DataTable
              minWidth={900}
              head={
                <tr>
                  <Th>School</Th>
                  <Th>Contact</Th>
                  <Th align="right">Students</Th>
                  <Th>Requested</Th>
                  <Th>Status</Th>
                  <Th align="right">Action</Th>
                </tr>
              }
            >
              {data.requests.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <p className="font-medium text-fg">{r.schoolName}</p>
                    <p className="text-xs text-fg-subtle">{r.city || "-"}</p>
                    {r.message && <p className="mt-1 max-w-xs text-xs text-fg-muted">{r.message}</p>}
                  </Td>
                  <Td>
                    <p className="text-fg">{r.contactName}</p>
                    <p className="text-xs text-fg-subtle">{r.email}</p>
                    <p className="text-xs text-fg-subtle">{r.phone}</p>
                  </Td>
                  <Td align="right">{r.studentCount?.toLocaleString("en-IN") ?? "-"}</Td>
                  <Td>{fmt(r.createdAt)}</Td>
                  <Td>
                    <Badge tone={REQ_TONE[r.status]}>{REQ_LABEL[r.status]}</Badge>
                  </Td>
                  <Td align="right">
                    {r.status === "REJECTED" ? null : (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" disabled={busy !== null} onClick={() => createKey(r, true)} className={btnClass("primary", "sm")}>
                          <Mail size={13} /> {r.status === "PENDING" ? "Approve & email key" : "Send a new key"}
                        </button>
                        {r.status === "PENDING" && (
                          <>
                            <button type="button" disabled={busy !== null} onClick={() => createKey(r, false)} className={btnClass("secondary", "sm")}>
                              <KeyRound size={13} /> Key only
                            </button>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => call(r.id, `/api/superadmin/trials/${r.id}`, "PATCH", { action: "reject-request" })}
                              className={btnClass("dangerSoft", "sm")}
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </Td>
                </tr>
              ))}
            </DataTable>
          )}
        </Panel>
      ) : view === "keys" ? (
        <Panel bodyClassName="p-0">
          {data.keys.length === 0 ? (
            <EmptyState icon={KeyRound} title="No trial keys yet" description="Create one with “New trial key”, or approve a request." />
          ) : (
            <DataTable
              minWidth={820}
              head={
                <tr>
                  <Th>Key</Th>
                  <Th>For</Th>
                  <Th>Trial</Th>
                  <Th>Created</Th>
                  <Th>Status</Th>
                  <Th align="right">Action</Th>
                </tr>
              }
            >
              {data.keys.map((k) => (
                <tr key={k.id}>
                  <Td className="font-mono text-xs">TRIAL-····-····-{k.keyHint}</Td>
                  <Td>
                    <p className="text-fg">{k.usedBySchool ?? k.forSchool ?? "Anyone you give it to"}</p>
                    {k.forEmail && <p className="text-xs text-fg-subtle">{k.forEmail}</p>}
                  </Td>
                  <Td>{k.trialDays} days</Td>
                  <Td>{fmt(k.createdAt)}</Td>
                  <Td>
                    <Badge tone={KEY_TONE[k.state]}>{KEY_LABEL[k.state]}</Badge>
                    <p className="mt-1 text-xs text-fg-subtle">{k.state === "USED" ? `on ${fmt(k.usedAt)}` : k.state === "UNUSED" ? `use by ${fmt(k.expiresAt)}` : ""}</p>
                  </Td>
                  <Td align="right">
                    {k.state === "UNUSED" && (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => call(k.id, `/api/superadmin/trials/${k.id}`, "PATCH", { action: "revoke-key" })}
                        className={btnClass("dangerSoft", "sm")}
                      >
                        Revoke
                      </button>
                    )}
                  </Td>
                </tr>
              ))}
            </DataTable>
          )}
        </Panel>
      ) : (
        <Panel bodyClassName="p-0">
          {data.schools.length === 0 ? (
            <EmptyState title="No schools on a trial or plan yet" description="Schools that sign up with a trial key appear here." />
          ) : (
            <DataTable
              minWidth={820}
              head={
                <tr>
                  <Th>School</Th>
                  <Th align="right">Students</Th>
                  <Th>Plan</Th>
                  <Th>Status</Th>
                  <Th>Ends</Th>
                  <Th align="right">Action</Th>
                </tr>
              }
            >
              {data.schools.map((s) => (
                <tr key={s.id}>
                  <Td className="font-medium text-fg">{s.name}</Td>
                  <Td align="right">{s.students.toLocaleString("en-IN")}</Td>
                  <Td>{s.plan ? `${s.plan.charAt(0)}${s.plan.slice(1).toLowerCase()} · ${s.cycle === "ANNUAL" ? "Annual" : "Monthly"}` : "-"}</Td>
                  <Td>
                    <Badge tone={STATE_TONE[s.state]} dot>
                      {STATE_LABEL[s.state]}
                    </Badge>
                  </Td>
                  <Td>{fmt(s.endsAt)}</Td>
                  <Td align="right">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => call(s.id, `/api/superadmin/schools/${s.id}/access`, "PATCH", { action: "extend", days: 7 })}
                        className={btnClass("secondary", "sm")}
                      >
                        + 7 days
                      </button>
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => call(s.id, `/api/superadmin/schools/${s.id}/access`, "PATCH", { action: "extend", days: 30 })}
                        className={btnClass("secondary", "sm")}
                      >
                        + 30 days
                      </button>
                    </div>
                  </Td>
                </tr>
              ))}
            </DataTable>
          )}
        </Panel>
      )}
    </SaPage>
  );
}
