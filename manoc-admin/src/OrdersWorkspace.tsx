import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./lib/api";
import {
  addAdminOrderNote,
  fetchAdminOrderDetail,
  fetchAdminOrders,
  updateAdminOrderStatus,
  updateAdminPaymentStatus,
  type AdminOrderDetail,
  type AdminOrderSummary,
} from "./lib/operations";

const inputClass =
  "h-10 w-full rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100";
const selectClass = `${inputClass} cursor-pointer`;

function OrderBadge({ value }: { value: string }) {
  const v = value.toUpperCase();
  const tone =
    v === "DELIVERED" || v === "PAID" || v === "COMPLETED"
      ? "bg-green-50 text-success"
      : v === "CANCELLED" || v === "FAILED" || v === "RETURNED"
        ? "bg-red-50 text-danger"
        : v === "SHIPPED" || v === "READY_TO_SHIP"
          ? "bg-blue-50 text-blue-700"
          : v === "PENDING"
            ? "bg-amber-50 text-warning"
            : "bg-indigo-50 text-primary";
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${tone}`}>
      {value.replace(/_/g, " ")}
    </span>
  );
}

const ORDER_TABS = [
  { label: "All orders", status: "" },
  { label: "Pending", status: "PENDING" },
  { label: "Confirmed", status: "CONFIRMED" },
  { label: "Processing", status: "PROCESSING" },
  { label: "Shipped", status: "SHIPPED" },
  { label: "Delivered", status: "DELIVERED" },
  { label: "Cancelled", status: "CANCELLED" },
];

export function OrdersPage({ onView }: { onView: (orderId: string) => void }) {
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<AdminOrderSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminOrders({
        status: statusFilter || undefined,
        search: search || undefined,
        page,
        limit: 20,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
          <p className="mt-1 text-sm text-muted">
            Manage retail and quotation orders, COD payment confirmation, and fulfillment progress.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search order # or customer…"
            className="h-10 w-60 rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary"
          />
          <button
            onClick={() => void load()}
            className="h-10 rounded-md border border-border bg-white px-3 text-xs font-semibold hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {ORDER_TABS.map((tab) => (
          <button
            key={tab.label}
            onClick={() => {
              setPage(1);
              setStatusFilter(tab.status);
            }}
            className={`rounded-full px-3.5 py-2 text-xs font-semibold ${
              statusFilter === tab.status
                ? "bg-slate-900 text-white"
                : "border border-border bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.label}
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
          <table className="w-full min-w-[820px] text-left">
            <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-muted">
              <tr>
                {[
                  "Order #",
                  "Customer",
                  "Items",
                  "Source",
                  "Total",
                  "Payment",
                  "Order Status",
                  "Date",
                  "Action",
                ].map((col) => (
                  <th key={col} className="px-5 py-3">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-muted">
                    Loading orders…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center text-muted">
                    No orders match this view.
                  </td>
                </tr>
              ) : (
                items.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-semibold text-primary">
                      {o.orderNumber}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-ink">{o.customer.name}</div>
                      <div className="text-[11px] text-muted">{o.customer.email}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {o.primaryItemName}
                      {o.itemCount > 1 ? ` +${o.itemCount - 1}` : ""} ({o.totalQuantity} pcs)
                    </td>
                    <td className="px-5 py-3 text-muted">{o.source.replace(/_/g, " ")}</td>
                    <td className="px-5 py-3 font-semibold">₹{o.total.toLocaleString("en-IN")}</td>
                    <td className="px-5 py-3">
                      <OrderBadge value={o.paymentStatus} />
                    </td>
                    <td className="px-5 py-3">
                      <OrderBadge value={o.status} />
                    </td>
                    <td className="px-5 py-3 text-muted">
                      {new Date(o.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => onView(o.id)}
                        className="font-semibold text-primary hover:underline"
                      >
                        Manage →
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted">
          <span>{total} total orders</span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-border px-2.5 py-1 disabled:opacity-40"
            >
              Prev
            </button>
            <span>Page {page}</span>
            <button
              disabled={items.length < 20}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-border px-2.5 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export function OrderDetailPage({
  orderId,
  onBack,
  onOpenProduction,
}: {
  orderId: string | null;
  onBack: () => void;
  onOpenProduction?: (jobId: string) => void;
}) {
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [statusInput, setStatusInput] = useState("CONFIRMED");
  const [statusNote, setStatusNote] = useState("");
  const [paymentStatusInput, setPaymentStatusInput] = useState("PAID");
  const [txRefInput, setTxRefInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminOrderDetail(orderId);
      setOrder(data);
      setStatusInput(data.status);
      setPaymentStatusInput(data.paymentStatus);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load order details");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!orderId) {
    return (
      <div className="rounded-lg border border-border bg-white p-8 text-center">
        <p className="text-sm font-semibold">No order selected</p>
        <button onClick={onBack} className="mt-3 text-xs font-semibold text-primary">
          ← Back to orders
        </button>
      </div>
    );
  }

  if (loading || !order) {
    return (
      <div className="rounded-lg border border-border bg-white p-8 text-center text-xs text-muted">
        {error || "Loading order details…"}
      </div>
    );
  }

  const addr = order.deliveryAddressSnapshot as Record<string, string | null | undefined>;

  const handleStatusSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateAdminOrderStatus(order.id, {
        status: statusInput,
        note: statusNote.trim() || undefined,
      });
      setStatusNote("");
      setNotice("Order status updated.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update order status");
    } finally {
      setSaving(false);
    }
  };

  const handlePaymentSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateAdminPaymentStatus(order.id, {
        paymentStatus: paymentStatusInput,
        transactionReference: txRefInput.trim() || undefined,
      });
      setTxRefInput("");
      setNotice("Payment status updated.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update payment status");
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async () => {
    if (!noteInput.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await addAdminOrderNote(order.id, noteInput.trim());
      setNoteInput("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save note");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="mb-6">
        <button onClick={onBack} className="mb-2 text-xs font-semibold text-primary hover:underline">
          ← Back to orders
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{order.orderNumber}</h1>
          <OrderBadge value={order.status} />
          <OrderBadge value={order.paymentStatus} />
          <OrderBadge value={order.fulfillmentStatus} />
        </div>
        <p className="mt-1 text-sm text-muted">
          Placed {new Date(order.createdAt).toLocaleString("en-IN")} · {order.source.replace(/_/g, " ")} ·{" "}
          {order.paymentMethod}
        </p>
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
        <div className="space-y-6 xl:col-span-8">
          <section className="rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Line Items ({order.items.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-[10px] uppercase text-muted">
                  <tr>
                    <th className="py-2">Product</th>
                    <th className="py-2">SKU</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Unit</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {order.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 font-semibold">{it.productNameSnapshot}</td>
                      <td className="py-2.5 font-mono text-muted">{it.variantSkuSnapshot}</td>
                      <td className="py-2.5 text-right">{it.quantity}</td>
                      <td className="py-2.5 text-right">₹{it.unitPrice.toLocaleString("en-IN")}</td>
                      <td className="py-2.5 text-right font-semibold">
                        ₹{it.totalPrice.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 space-y-1.5 border-t border-border pt-3 text-xs">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span>₹{order.subtotal.toLocaleString("en-IN")}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount</span>
                  <span>−₹{order.discount.toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between text-muted">
                <span>
                  Delivery
                  {order.deliveryLocationNameSnapshot ? ` (${order.deliveryLocationNameSnapshot})` : ""}
                </span>
                <span>₹{order.shippingCharge.toLocaleString("en-IN")}</span>
              </div>
              {order.deliveryChargesSnapshot?.breakdown &&
                order.deliveryChargesSnapshot.breakdown.length > 0 && (
                  <div className="space-y-1 pl-3 text-[11px] text-muted">
                    {order.deliveryChargesSnapshot.breakdown.map((b, idx) => (
                      <div key={`${b.label}-${idx}`} className="flex justify-between">
                        <span>{b.label}</span>
                        <span>₹{Number(b.amount).toLocaleString("en-IN")}</span>
                      </div>
                    ))}
                  </div>
                )}
              <div className="flex justify-between border-t border-border pt-2 text-sm font-bold">
                <span>Total ({order.currency})</span>
                <span>₹{order.total.toLocaleString("en-IN")}</span>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Status Timeline</h2>
            <div className="space-y-2.5 text-xs">
              {order.statusHistory.map((h) => (
                <div key={h.id} className="flex items-start justify-between gap-4 border-l-2 border-primary pl-3">
                  <div>
                    <div className="font-semibold">
                      {h.previousStatus ? `${h.previousStatus} → ` : ""}
                      {h.newStatus}
                    </div>
                    {h.note && <div className="text-muted">{h.note}</div>}
                  </div>
                  <div className="shrink-0 text-[11px] text-muted">
                    {new Date(h.createdAt).toLocaleString("en-IN")}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Internal Admin Notes</h2>
            <div className="flex gap-2">
              <input
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add internal fulfillment or coordination note…"
                className={inputClass}
              />
              <button
                disabled={saving || !noteInput.trim()}
                onClick={() => void handleAddNote()}
                className="h-10 shrink-0 rounded-md bg-slate-900 px-4 text-xs font-semibold text-white disabled:opacity-50"
              >
                Add note
              </button>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              {order.internalNotes.map((n) => (
                <div key={n.id} className="rounded bg-slate-50 p-3">
                  <div className="font-semibold text-ink">
                    {n.authorName} · {new Date(n.createdAt).toLocaleString("en-IN")}
                  </div>
                  <div className="mt-1 text-slate-700">{n.note}</div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6 xl:col-span-4">
          <section className="rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Customer & Shipping Address</h2>
            <div className="text-xs leading-6 text-slate-700">
              <div className="font-semibold text-ink">{addr.fullName || order.customer.name}</div>
              <div>{addr.addressLine1}</div>
              {addr.addressLine2 && <div>{addr.addressLine2}</div>}
              <div>
                {addr.city}, {addr.state} {addr.postalCode}
              </div>
              {addr.landmark && <div className="text-muted">Landmark: {addr.landmark}</div>}
              <div className="mt-2 text-muted">{addr.phone || order.customer.phone}</div>
              <div className="text-muted">{addr.email || order.customer.email}</div>
              {(order.deliveryLocationNameSnapshot ||
                (typeof order.deliveryLatitude === "number" &&
                  typeof order.deliveryLongitude === "number")) && (
                <div className="mt-3 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
                  {order.deliveryLocationNameSnapshot && (
                    <div className="font-semibold text-ink">
                      Area: {order.deliveryLocationNameSnapshot}
                    </div>
                  )}
                  {typeof order.deliveryLatitude === "number" &&
                    typeof order.deliveryLongitude === "number" && (
                      <div className="text-muted">
                        Pin: {order.deliveryLatitude.toFixed(5)}, {order.deliveryLongitude.toFixed(5)}
                      </div>
                    )}
                </div>
              )}
            </div>
          </section>

          <section className="space-y-3 rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="text-sm font-semibold">Order Status Control</h2>
            <select
              value={statusInput}
              onChange={(e) => setStatusInput(e.target.value)}
              className={selectClass}
            >
              {["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"].map(
                (st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ),
              )}
            </select>
            <input
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Optional status history note…"
              className={inputClass}
            />
            <button
              disabled={saving}
              onClick={() => void handleStatusSave()}
              className="h-10 w-full rounded-md bg-primary text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
            >
              Save order status
            </button>
          </section>

          <section className="space-y-3 rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="text-sm font-semibold">COD / Payment Confirmation</h2>
            <select
              value={paymentStatusInput}
              onChange={(e) => setPaymentStatusInput(e.target.value)}
              className={selectClass}
            >
              {["PENDING", "PAID", "FAILED", "REFUNDED"].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <input
              value={txRefInput}
              onChange={(e) => setTxRefInput(e.target.value)}
              placeholder="Receipt / courier COD reference…"
              className={inputClass}
            />
            <button
              disabled={saving}
              onClick={() => void handlePaymentSave()}
              className="h-10 w-full rounded-md bg-slate-900 text-xs font-semibold text-white disabled:opacity-50"
            >
              Update payment status
            </button>
          </section>

          {order.productionJob && (
            <section className="rounded-lg border border-border bg-white p-5 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Production Job</h2>
                <OrderBadge value={order.productionJob.status} />
              </div>
              {onOpenProduction && (
                <button
                  onClick={() => onOpenProduction(order.productionJob!.id)}
                  className="mt-3 text-xs font-semibold text-primary hover:underline"
                >
                  Open in Production Board →
                </button>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
