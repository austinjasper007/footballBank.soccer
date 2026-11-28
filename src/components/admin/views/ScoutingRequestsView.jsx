"use client";

import { useEffect, useMemo, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import LoadingSplash from "@/components/ui/loading-splash";
import { Button } from "@/components/ui/button";
import {
  scoutingRequestStatuses,
} from "@/lib/scoutingOptions";

const statusNames = {
  NEW: "New",
  REVIEWING: "Reviewing",
  SHORTLISTED: "Shortlisted",
  COMPLETED: "Completed",
  DECLINED: "Declined",
};

export default function ScoutingRequestsView({ refreshPulse = 0 }) {
  const { toast } = useToast();
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("NEW");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/scouting-requests")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load requests.");
        if (active) setRequests(data);
      })
      .catch((error) => {
        if (active) {
          toast({
            title: "Could not load scouting requests",
            description: error.message,
            variant: "destructive",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshPulse, toast]);

  const counts = useMemo(
    () =>
      Object.fromEntries(
        ["ALL", ...scoutingRequestStatuses].map((filter) => [
          filter,
          filter === "ALL"
            ? requests.length
            : requests.filter((request) => request.status === filter).length,
        ]),
      ),
    [requests],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((request) => {
      const matchesStatus = statusFilter === "ALL" || request.status === statusFilter;
      const searchText = [
        request.organizationName,
        request.contactName,
        request.email,
        request.position,
        request.nationality,
        request.serviceType,
      ].join(" ").toLowerCase();
      return matchesStatus && searchText.includes(query);
    });
  }, [requests, search, statusFilter]);

  function openRequest(request) {
    setSelected(request);
    setStatus(request.status);
    setNotes(request.adminNotes || "");
  }

  async function saveRequest() {
    if (!selected) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/scouting-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id, status, adminNotes: notes }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update this request.");
      setRequests((current) => current.map((request) => request.id === data.id ? data : request));
      setSelected(data);
      setNotes(data.adminNotes || "");
      toast({ title: "Request updated", description: "Status and internal notes have been saved." });
    } catch (error) {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingSplash message="Loading scouting requests..." />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-primary-muted">
          {requests.length} total request{requests.length === 1 ? "" : "s"} · keep status and internal notes up to date.
        </p>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search organization, contact or profile..."
          aria-label="Search scouting requests"
          className="h-10 w-full rounded-md border border-divider bg-primary-card px-3 text-sm sm:max-w-sm"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {["ALL", ...scoutingRequestStatuses].map((filter) => (
          <button
            key={filter}
            type="button"
            onClick={() => setStatusFilter(filter)}
            className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
              statusFilter === filter
                ? "border-primary-action bg-primary-action text-white"
                : "border-divider bg-primary-card text-primary-text"
            }`}
          >
            {filter === "ALL" ? "All" : statusNames[filter]} ({counts[filter]})
          </button>
        ))}
      </div>
      <div className="overflow-x-auto border border-divider bg-primary-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-divider bg-secondary-bg-alt text-xs uppercase tracking-wide text-primary-muted">
            <tr>
              <th className="px-4 py-3">Organization / contact</th>
              <th className="px-4 py-3">Player brief</th>
              <th className="px-4 py-3">Timeline</th>
              <th className="px-4 py-3">Email notification</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Received</th>
              <th className="px-4 py-3"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((request) => (
              <tr key={request.id} className="border-b border-divider last:border-0">
                <td className="px-4 py-4">
                  <p className="font-semibold">{request.organizationName}</p>
                  <p className="mt-1 text-xs text-primary-muted">{request.contactName} · {request.email}</p>
                </td>
                <td className="px-4 py-4">
                  <p>{request.position} · {request.ageRange}</p>
                  <p className="mt-1 text-xs text-primary-muted">{request.nationality}</p>
                </td>
                <td className="px-4 py-4">{request.timeline}</td>
                <td className="px-4 py-4">
                  <span className={request.notificationStatus === "SENT" ? "text-accent-green" : "text-accent-red"}>
                    {request.notificationStatus === "SENT" ? "Sent" : "Failed"}
                  </span>
                </td>
                <td className="px-4 py-4">
                  <span className="rounded-full bg-secondary-bg-alt px-2.5 py-1 text-xs font-semibold">
                    {statusNames[request.status] || request.status}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-xs text-primary-muted">
                  {new Date(request.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-4">
                  <Button variant="outline" size="sm" onClick={() => openRequest(request)}>
                    View
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-primary-muted">No scouting requests found.</p>
        )}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-primary-navy/60 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="scouting-request-title"
        >
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-divider bg-primary-card p-5 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-5 border-b border-divider pb-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-action">
                  Scouting request · {new Date(selected.createdAt).toLocaleString()}
                </p>
                <h2 id="scouting-request-title" className="mt-2 font-heading text-3xl uppercase">
                  {selected.organizationName}
                </h2>
                <p className="mt-1 text-sm text-primary-muted">{selected.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="border border-divider px-3 py-2 text-sm hover:bg-secondary-bg-alt"
              >
                Close
              </button>
            </div>

            <dl className="grid gap-x-8 gap-y-4 py-6 text-sm sm:grid-cols-2">
              {[
                ["Organization type", selected.organizationType],
                ["Based in", selected.organizationCountry],
                ["Contact", selected.contactName],
                ["Email", selected.email],
                ["Phone", selected.phone],
                ["Service requested", selected.serviceType],
                ["Age range", selected.ageRange],
                ["Position", selected.position],
                ["Nationality", selected.nationality],
                ["Playing level", selected.playingLevel],
                ["Competition", selected.competitionType],
                ["Preferred foot", selected.preferredFoot],
                ["Budget", selected.budgetRange],
                ["Timeline", selected.timeline],
                ["Email notification", selected.notificationStatus],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs uppercase tracking-wide text-primary-muted">{label}</dt>
                  <dd className="mt-1 break-words font-medium">{value || "Not provided"}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-divider py-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-primary-muted">Additional description</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                {selected.extraDescription || "No additional description provided."}
              </p>
            </div>
            {selected.notificationError && (
              <p className="mb-5 border border-accent-red/30 bg-accent-red/5 p-3 text-xs leading-5 text-accent-red">
                Email delivery detail: {selected.notificationError}
              </p>
            )}
            <div className="grid gap-5 border-t border-divider pt-5 sm:grid-cols-[12rem_1fr]">
              <label className="text-sm font-semibold" htmlFor="scouting-status">
                Request status
                <select
                  id="scouting-status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className="mt-2 w-full rounded-md border border-divider bg-white px-3 py-2.5 font-normal"
                >
                  {scoutingRequestStatuses.map((value) => (
                    <option key={value} value={value}>{statusNames[value]}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold" htmlFor="scouting-admin-notes">
                Internal notes
                <textarea
                  id="scouting-admin-notes"
                  value={notes}
                  maxLength={3000}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={4}
                  placeholder="Record follow-ups, qualification notes, decision context or next actions..."
                  className="mt-2 w-full resize-y rounded-md border border-divider bg-white px-3 py-2.5 text-sm font-normal leading-6"
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end">
              <Button variant="action" onClick={saveRequest} disabled={saving}>
                {saving ? "Saving..." : "Save record"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
