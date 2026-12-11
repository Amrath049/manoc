import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./lib/api";
import {
  createAdminShipment,
  createInventoryAdjustment,
  fetchAdminInventory,
  fetchAdminOrders,
  fetchAdminShipments,
  fetchInventoryMovements,
  fetchProductionJobDetail,
  fetchProductionJobs,
  updateAdminShipment,
  updateProductionJob,
  type AdminInventoryItem,
  type AdminInventoryMovement,
  type AdminOrderSummary,
  type AdminProductionJobDetail,
  type AdminProductionJobSummary,
  type AdminShipmentItem,
} from "./lib/operations";
import { getSignedAssetUrl } from "./lib/uploads";

const inputClass =
  "h-10 w-full rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100";
const selectClass = `${inputClass} cursor-pointer`;

function OpsBadge({ value }: { value: string }) {
  const v = value.toUpperCase();
  const tone =
    v === "COMPLETED" || v === "DELIVERED" || v === "HEALTHY" || v === "STOCK_ADDITION"
      ? "bg-green-50 text-success"
      : v === "HIGH" || v === "OUT_OF_STOCK" || v === "RETURNED" || v === "DELAYED" || v === "STOCK_REDUCTION"
        ? "bg-red-50 text-danger"
        : v === "PRINTING" || v === "SHIPPED" || v === "IN_TRANSIT" || v === "OUT_FOR_DELIVERY"
          ? "bg-blue-50 text-blue-700"
          : v === "QUEUED" || v === "LOW_STOCK" || v === "READY_TO_SHIP"
            ? "bg-amber-50 text-warning"
            : "bg-indigo-50 text-primary";
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${tone}`}>
      {value.replace(/_/g, " ")}
    </span>
  );
}

export function InventoryPage() {
  const [tab, setTab] = useState<"stock" | "movements">("stock");
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [items, setItems] = useState<AdminInventoryItem[]>([]);
  const [summary, setSummary] = useState({ totalSkus: 0, totalOnHand: 0, totalReserved: 0, lowStockCount: 0 });
  const [movements, setMovements] = useState<AdminInventoryMovement[]>([]);
  const [adjustTarget, setAdjustTarget] = useState<AdminInventoryItem | null>(null);
  const [moveType, setMoveType] = useState<"STOCK_ADDITION" | "STOCK_REDUCTION" | "MANUAL_CORRECTION">("STOCK_ADDITION");
  const [qtyDelta, setQtyDelta] = useState(10);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [invRes, movRes] = await Promise.all([
        fetchAdminInventory({ search: search || undefined, lowStockOnly: lowOnly }),
        fetchInventoryMovements(),
      ]);
      setItems(invRes.items);
      setSummary(invRes.summary);
      setMovements(movRes.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, [search, lowOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdjust = async () => {
    if (!adjustTarget || !note.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const signedDelta = moveType === "STOCK_REDUCTION" ? -Math.abs(qtyDelta) : qtyDelta;
      await createInventoryAdjustment({
        productVariantId: adjustTarget.id,
        movementType: moveType,
        quantityDelta: signedDelta,
        note: note.trim(),
      });
      setAdjustTarget(null);
      setNote("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Inventory adjustment failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>
          <p className="mt-1 text-sm text-muted">
            Monitor variant stock on hand, order reservations, and immutable movement ledger entries.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setTab("stock")}
            className={`h-9 rounded-md px-3.5 text-xs font-semibold ${
              tab === "stock" ? "bg-slate-900 text-white" : "border border-border bg-white"
            }`}
          >
            Stock Levels
          </button>
          <button
            onClick={() => setTab("movements")}
            className={`h-9 rounded-md px-3.5 text-xs font-semibold ${
              tab === "movements" ? "bg-slate-900 text-white" : "border border-border bg-white"
            }`}
          >
            Movement Ledger ({movements.length})
          </button>
        </div>
      </div>

      <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Active SKUs", summary.totalSkus],
          ["Units on hand", summary.totalOnHand],
          ["Reserved for orders", summary.totalReserved],
          ["Low stock alerts", summary.lowStockCount],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-lg border border-border bg-white p-4 shadow-card">
            <div className="text-[11px] font-semibold text-muted">{label}</div>
            <div className="mt-1.5 text-2xl font-bold">{val}</div>
          </div>
        ))}
      </section>

      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}

      {tab === "stock" ? (
        <div className="rounded-lg border border-border bg-white shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU or product name…"
              className="h-9 w-64 rounded-md border border-border px-3 text-xs outline-none focus:border-primary"
            />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={lowOnly}
                onChange={(e) => setLowOnly(e.target.checked)}
                className="accent-primary"
              />
              Show low stock only
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase text-muted">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3 text-right">On hand</th>
                  <th className="px-5 py-3 text-right">Reserved</th>
                  <th className="px-5 py-3 text-right">Available</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-muted">
                      Loading inventory…
                    </td>
                  </tr>
                ) : (
                  items.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-semibold">{v.product.name}</div>
                        <div className="text-[11px] text-muted">
                          {v.attributes.map((a) => `${a.attribute}: ${a.value}`).join(" / ")}
                        </div>
                      </td>
                      <td className="px-5 py-3 font-mono text-muted">{v.sku}</td>
                      <td className="px-5 py-3 text-right font-semibold">{v.stockQuantity}</td>
                      <td className="px-5 py-3 text-right text-muted">{v.reservedQuantity}</td>
                      <td className="px-5 py-3 text-right font-bold">{v.availableStock}</td>
                      <td className="px-5 py-3">
                        <OpsBadge
                          value={
                            v.availableStock === 0
                              ? "OUT_OF_STOCK"
                              : v.lowStock
                                ? "LOW_STOCK"
                                : "HEALTHY"
                          }
                        />
                      </td>
                      <td className="px-5 py-3">
                        <button
                          onClick={() => {
                            setAdjustTarget(v);
                            setMoveType("STOCK_ADDITION");
                            setQtyDelta(10);
                          }}
                          className="font-semibold text-primary hover:underline"
                        >
                          Adjust stock
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase text-muted">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3 text-right">Stock Δ</th>
                  <th className="px-5 py-3 text-right">Reserved Δ</th>
                  <th className="px-5 py-3">Note</th>
                  <th className="px-5 py-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 text-muted">
                      {new Date(m.createdAt).toLocaleString("en-IN")}
                    </td>
                    <td className="px-5 py-3 font-mono font-semibold">{m.productVariant.sku}</td>
                    <td className="px-5 py-3">
                      <OpsBadge value={m.movementType} />
                    </td>
                    <td className="px-5 py-3 text-right font-semibold">
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="px-5 py-3 text-right text-muted">
                      {m.reservedDelta > 0 ? `+${m.reservedDelta}` : m.reservedDelta}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{m.note}</td>
                    <td className="px-5 py-3 text-muted">{m.createdByUser?.name ?? "System"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {adjustTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold">Adjust Stock · {adjustTarget.sku}</h2>
            <p className="mt-1 text-xs text-muted">
              Current on-hand: {adjustTarget.stockQuantity} · Reserved: {adjustTarget.reservedQuantity}
            </p>
            <div className="mt-4 space-y-3">
              <select
                value={moveType}
                onChange={(e) => setMoveType(e.target.value as typeof moveType)}
                className={selectClass}
              >
                <option value="STOCK_ADDITION">Add Stock (+)</option>
                <option value="STOCK_REDUCTION">Reduce Stock (-)</option>
                <option value="MANUAL_CORRECTION">Manual Correction (±)</option>
              </select>
              <input
                type="number"
                value={qtyDelta}
                onChange={(e) => setQtyDelta(Number(e.target.value))}
                placeholder="Quantity change"
                className={inputClass}
              />
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason (e.g. Supplier restock / cycle count)…"
                className={inputClass}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setAdjustTarget(null)}
                  className="h-9 rounded border border-border px-4 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  disabled={saving || !note.trim()}
                  onClick={() => void handleAdjust()}
                  className="h-9 rounded bg-primary px-4 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Apply adjustment"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const PROD_STAGES = [
  "QUEUED",
  "DESIGN_REVIEW",
  "READY_FOR_PRINT",
  "PRINTING",
  "QUALITY_CHECK",
  "COMPLETED",
];

export function ProductionPage({ onView }: { onView: (jobId: string) => void }) {
  const [stageFilter, setStageFilter] = useState("");
  const [search, setSearch] = useState("");
  const [jobs, setJobs] = useState<AdminProductionJobSummary[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProductionJobs({
        status: stageFilter || undefined,
        search: search || undefined,
      });
      setJobs(res.items);
      setCounts(res.stageCounts);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load production board");
    } finally {
      setLoading(false);
    }
  }, [stageFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const advanceStage = async (jobId: string, nextStatus: string) => {
    try {
      await updateProductionJob(jobId, { status: nextStatus });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Stage update failed");
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Production Board</h1>
          <p className="mt-1 text-sm text-muted">
            6-stage printing & fulfillment pipeline synchronized with order readiness.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order # or customer…"
          className="h-10 w-60 rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary"
        />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {PROD_STAGES.map((st) => (
          <button
            key={st}
            onClick={() => setStageFilter((curr) => (curr === st ? "" : st))}
            className={`rounded-lg border p-3.5 text-left transition ${
              stageFilter === st
                ? "border-primary bg-indigo-50/70"
                : "border-border bg-white hover:border-slate-400"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase text-muted">{st.replace(/_/g, " ")}</div>
            <div className="mt-1 text-xl font-bold">{counts[st] ?? 0}</div>
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-border bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Order #</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Items</th>
                <th className="px-5 py-3">Priority</th>
                <th className="px-5 py-3">Current Stage</th>
                <th className="px-5 py-3">Move Stage</th>
                <th className="px-5 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-muted">
                    Loading production jobs…
                  </td>
                </tr>
              ) : jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-muted">
                    No production jobs found.
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-semibold text-primary">
                      {job.order.orderNumber}
                    </td>
                    <td className="px-5 py-3 font-medium">{job.order.customer.name}</td>
                    <td className="px-5 py-3 text-slate-600">
                      {job.order.items[0]?.productNameSnapshot ?? "Custom job"} (
                      {job.order.items.reduce((s, i) => s + i.quantity, 0)} pcs)
                    </td>
                    <td className="px-5 py-3">
                      <OpsBadge value={job.priority} />
                    </td>
                    <td className="px-5 py-3">
                      <OpsBadge value={job.status} />
                    </td>
                    <td className="px-5 py-3">
                      <select
                        value={job.status}
                        onChange={(e) => void advanceStage(job.id, e.target.value)}
                        className="h-8 rounded border border-border bg-white px-2 text-xs"
                      >
                        {PROD_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => onView(job.id)}
                        className="font-semibold text-primary hover:underline"
                      >
                        Inspect →
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function ProductionDetailPage({
  jobId,
  onBack,
}: {
  jobId: string | null;
  onBack: () => void;
}) {
  const [job, setJob] = useState<AdminProductionJobDetail | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("QUEUED");
  const [priority, setPriority] = useState("NORMAL");
  const [notes, setNotes] = useState("");
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!jobId) return;
    setError(null);
    try {
      const data = await fetchProductionJobDetail(jobId);
      setJob(data);
      setStatus(data.status);
      setPriority(data.priority);
      setNotes(data.notes ?? "");
      setChecklist(
        data.checklist ?? {
          artworkChecked: false,
          garmentPicked: false,
          printed: false,
          qcPassed: false,
        },
      );

      const assets = data.order.enquiry?.artworkAssets ?? [];
      const urls: Record<string, string> = {};
      await Promise.all(
        assets.map(async (art) => {
          try {
            urls[art.originalFileAssetId] = await getSignedAssetUrl(art.originalFileAssetId);
          } catch {
            // Skip unreadable
          }
        }),
      );
      setSignedUrls(urls);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load production job");
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!jobId || !job) {
    return (
      <div className="rounded-lg border border-border bg-white p-8 text-center text-xs text-muted">
        {error || "Select a production job from the board."}
        <div className="mt-3">
          <button onClick={onBack} className="font-semibold text-primary">
            ← Back to production board
          </button>
        </div>
      </div>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateProductionJob(job.id, { status, priority, checklist, notes });
      setNotice("Production job updated.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update production job");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="mb-6">
        <button onClick={onBack} className="mb-2 text-xs font-semibold text-primary hover:underline">
          ← Back to production board
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">Production · {job.order.orderNumber}</h1>
          <OpsBadge value={job.status} />
          <OpsBadge value={job.priority} />
        </div>
        <p className="mt-1 text-sm text-muted">Customer: {job.order.customer.name}</p>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-xs text-success">
          {notice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-7">
          <section className="rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Print Specifications & Items</h2>
            <div className="space-y-3 text-xs">
              {job.order.items.map((it) => (
                <div key={it.id} className="rounded border border-border p-3">
                  <div className="flex justify-between font-semibold">
                    <span>
                      {it.productNameSnapshot} ({it.variantSkuSnapshot})
                    </span>
                    <span>{it.quantity} pcs</span>
                  </div>
                  {Boolean(it.designPlacementsSnapshot) && (
                    <pre className="mt-2 overflow-x-auto rounded bg-slate-50 p-2 text-[11px] text-slate-600">
                      {JSON.stringify(it.designPlacementsSnapshot, null, 2)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          </section>

          {job.order.enquiry && (
            <section className="rounded-lg border border-border bg-white p-5 shadow-card">
              <h2 className="mb-3 text-sm font-semibold">
                Source Enquiry Artwork ({job.order.enquiry.enquiryNumber})
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {job.order.enquiry.artworkAssets.map((art) => (
                  <div key={art.id} className="rounded border border-border p-3 text-xs">
                    <div className="font-semibold">{art.originalFileAsset.originalFilename}</div>
                    <div className="mt-1 text-muted">Review: {art.reviewStatus}</div>
                    {signedUrls[art.originalFileAssetId] && (
                      <a
                        href={signedUrls[art.originalFileAssetId]}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block font-semibold text-primary hover:underline"
                      >
                        Download original artwork ↗
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-6 xl:col-span-5">
          <section className="space-y-4 rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="text-sm font-semibold">Stage & Quality Checklist</h2>
            <div className="grid grid-cols-2 gap-3">
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
                {PROD_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className={selectClass}>
                <option value="NORMAL">Normal Priority</option>
                <option value="HIGH">High Priority</option>
              </select>
            </div>
            <div className="space-y-2 border-y border-border py-3 text-xs">
              {[
                ["artworkChecked", "Artwork verified / print-ready"],
                ["garmentPicked", "Garments picked from inventory"],
                ["printed", "DTF / Print transfer completed"],
                ["qcPassed", "Final quality inspection passed"],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist[key])}
                    onChange={(e) =>
                      setChecklist((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="accent-primary"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Operator press temperature, cure notes, QC remarks…"
              className="w-full rounded-md border border-border p-3 text-xs outline-none focus:border-primary"
            />
            <button
              disabled={saving}
              onClick={() => void handleSave()}
              className="h-10 w-full rounded-md bg-primary text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save production progress"}
            </button>
          </section>
        </div>
      </div>
    </>
  );
}

const SHIPMENT_STATUSES = [
  "READY_TO_SHIP",
  "SHIPPED",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "DELAYED",
  "RETURNED",
];

export function ShipmentsPage() {
  const [shipments, setShipments] = useState<AdminShipmentItem[]>([]);
  const [orders, setOrders] = useState<AdminOrderSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [orderId, setOrderId] = useState("");
  const [courier, setCourier] = useState("Delhivery");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [shipStatus, setShipStatus] = useState("SHIPPED");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [shipRes, ordRes] = await Promise.all([
        fetchAdminShipments({ status: statusFilter || undefined, search: search || undefined }),
        fetchAdminOrders({ limit: 50 }),
      ]);
      setShipments(shipRes.items);
      const dispatchable = ordRes.items.filter(
        (o) => o.status !== "CANCELLED" && o.status !== "RETURNED",
      );
      setOrders(dispatchable);
      setOrderId((prev) => prev || dispatchable[0]?.id || "");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load shipments");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    if (!orderId || !courier.trim()) return;
    setError(null);
    try {
      await createAdminShipment({
        orderId,
        courier: courier.trim(),
        trackingNumber: trackingNumber.trim() || undefined,
        status: shipStatus,
      });
      setShowCreate(false);
      setTrackingNumber("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create shipment");
    }
  };

  const handleUpdate = async (id: string, nextStatus: string, markCodPaid = false) => {
    setError(null);
    try {
      await updateAdminShipment(id, { status: nextStatus, markCodPaid });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update shipment");
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Shipments</h1>
          <p className="mt-1 text-sm text-muted">
            Create manual courier dispatches, track transit milestones, and record COD collection.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
        >
          + Create Shipment
        </button>
      </div>

      <div className="mb-5 flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tracking # or order #…"
          className="h-10 w-64 rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-md border border-border bg-white px-3 text-xs"
        >
          <option value="">All shipment statuses</option>
          {SHIPMENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-border bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Order #</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Courier & Tracking</th>
                <th className="px-5 py-3 text-right">COD Amount</th>
                <th className="px-5 py-3">Payment</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-muted">
                    Loading shipments…
                  </td>
                </tr>
              ) : shipments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-muted">
                    No shipments created yet.
                  </td>
                </tr>
              ) : (
                shipments.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-semibold text-primary">
                      {s.order.orderNumber}
                    </td>
                    <td className="px-5 py-3">{s.order.customer.name}</td>
                    <td className="px-5 py-3">
                      <div className="font-semibold">{s.courier}</div>
                      <div className="font-mono text-[11px] text-muted">
                        {s.trackingNumber || "Pending AWB"}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right font-semibold">
                      ₹{s.codAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-5 py-3">
                      <OpsBadge value={s.order.paymentStatus} />
                    </td>
                    <td className="px-5 py-3">
                      <OpsBadge value={s.status} />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={s.status}
                          onChange={(e) => void handleUpdate(s.id, e.target.value, false)}
                          className="h-8 rounded border border-border bg-white px-2 text-xs"
                        >
                          {SHIPMENT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, " ")}
                            </option>
                          ))}
                        </select>
                        {s.status === "DELIVERED" && s.order.paymentStatus !== "PAID" && (
                          <button
                            onClick={() => void handleUpdate(s.id, "DELIVERED", true)}
                            className="rounded bg-success px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Mark COD Paid
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-border bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold">Create Shipment</h2>
            <div className="mt-4 space-y-3">
              <select value={orderId} onChange={(e) => setOrderId(e.target.value)} className={selectClass}>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} · {o.customer.name} (₹{o.total})
                  </option>
                ))}
              </select>
              <input
                value={courier}
                onChange={(e) => setCourier(e.target.value)}
                placeholder="Courier name (e.g. Delhivery, BlueDart)"
                className={inputClass}
              />
              <input
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="Tracking / AWB number"
                className={inputClass}
              />
              <select value={shipStatus} onChange={(e) => setShipStatus(e.target.value)} className={selectClass}>
                {SHIPMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setShowCreate(false)}
                  className="h-9 rounded border border-border px-4 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={() => void handleCreate()}
                  className="h-9 rounded bg-primary px-4 text-xs font-semibold text-white"
                >
                  Save shipment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
