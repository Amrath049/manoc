import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./lib/api";
import {
  createDraftQuotation,
  fetchAdminEnquiries,
  fetchAdminEnquiryDetail,
  reviseAdminQuotation,
  reviewAdminArtwork,
  sendAdminConversationMessage,
  sendAdminQuotation,
  updateAdminEnquiryStatus,
  updateDraftQuotation,
  type AdminEnquiryDetail,
  type AdminEnquirySummary,
  type QuotationLinePayload,
} from "./lib/enquiries";
import { getSignedAssetUrl, uploadFileToStorage } from "./lib/uploads";

const inputClass =
  "h-10 w-full rounded-md border border-border bg-white px-3 text-xs outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-indigo-100";
const selectClass = `${inputClass} cursor-pointer`;

function StatusBadge({ value }: { value: string }) {
  const normalized = value.toUpperCase();
  const tone =
    normalized === "ACCEPTED" || normalized === "APPROVED" || normalized === "CONVERTED"
      ? "bg-green-50 text-success"
      : normalized === "REJECTED" || normalized === "CANCELLED" || normalized === "REVISION_REQUESTED"
        ? "bg-red-50 text-danger"
        : normalized === "QUOTATION_SENT" || normalized === "SENT"
          ? "bg-blue-50 text-blue-700"
          : normalized === "EXPIRED" || normalized === "SUPERSEDED" || normalized === "SUBMITTED"
            ? "bg-amber-50 text-warning"
            : "bg-indigo-50 text-primary";
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${tone}`}>
      {value.replace(/_/g, " ")}
    </span>
  );
}

const ENQUIRY_FILTER_TABS = [
  { label: "All enquiries", status: "" },
  { label: "Submitted", status: "SUBMITTED" },
  { label: "Under review", status: "UNDER_REVIEW" },
  { label: "Quotation sent", status: "QUOTATION_SENT" },
  { label: "Accepted", status: "ACCEPTED" },
  { label: "Converted", status: "CONVERTED" },
  { label: "Rejected", status: "REJECTED" },
];

export function EnquiriesPage({ onView }: { onView: (id: string) => void }) {
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<AdminEnquirySummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminEnquiries({
        status: statusFilter || undefined,
        search: search || undefined,
        page,
        limit: 20,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load enquiries");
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
          <h1 className="text-2xl font-bold tracking-tight">Enquiries</h1>
          <p className="mt-1 text-sm text-muted">
            Review custom print requests, inspect private artwork, and manage versioned quotations.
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
            placeholder="Search ENQ # or contact…"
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
        {ENQUIRY_FILTER_TABS.map((tab) => (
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
          <table className="w-full min-w-[780px] text-left">
            <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-muted">
              <tr>
                {["Enquiry #", "Customer", "Type", "Items / Qty", "Latest quote", "Status", "Submitted", "Action"].map(
                  (col) => (
                    <th key={col} className="px-5 py-3">
                      {col}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-xs text-muted">
                    Loading enquiries…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-xs text-muted">
                    No enquiries match this filter yet.
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const totalQty = row.items.reduce((sum, it) => sum + it.quantity, 0);
                  const latestQuote = row.quotations[0];
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-primary">
                        {row.enquiryNumber}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <div className="font-semibold text-ink">{row.contactName}</div>
                        <div className="text-[11px] text-muted">{row.contactEmail}</div>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600">{row.enquiryType.replace(/_/g, " ")}</td>
                      <td className="px-5 py-3 text-xs text-muted">
                        {row.items.length} item(s) · {totalQty} qty
                      </td>
                      <td className="px-5 py-3 text-xs">
                        {latestQuote ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold">v{latestQuote.version}</span>
                            <span>₹{Number(latestQuote.total).toLocaleString("en-IN")}</span>
                            <StatusBadge value={latestQuote.status} />
                          </div>
                        ) : (
                          <span className="text-muted">No quote yet</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge value={row.status} />
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">
                        {new Date(row.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-5 py-3">
                        <button
                          onClick={() => onView(row.id)}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          View details →
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted">
          <span>{total} total enquiries</span>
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

export function EnquiryDetailPage({
  enquiryId,
  onBack,
}: {
  enquiryId: string | null;
  onBack: () => void;
}) {
  const [enquiry, setEnquiry] = useState<AdminEnquiryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [artworkNotes, setArtworkNotes] = useState<Record<string, string>>({});
  const [statusInput, setStatusInput] = useState("UNDER_REVIEW");
  const [adminNotesInput, setAdminNotesInput] = useState("");

  const [quoteItems, setQuoteItems] = useState<QuotationLinePayload[]>([
    { label: "Custom batch apparel + print", quantity: 10, unitPrice: 550 },
  ]);
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [shippingCharge, setShippingCharge] = useState(0);
  const [validUntil, setValidUntil] = useState("");
  const [quoteCustomerNotes, setQuoteCustomerNotes] = useState("");
  const [savingQuote, setSavingQuote] = useState(false);

  const [replyText, setReplyText] = useState("");
  const [replyAttachment, setReplyAttachment] = useState<File | null>(null);
  const [sendingMsg, setSendingMsg] = useState(false);

  const syncQuoteBuilderFromEnquiry = useCallback((data: AdminEnquiryDetail) => {
    const activeQuote = data.quotations.find((q) => q.status === "DRAFT") ?? data.quotations[0];
    if (activeQuote) {
      setQuoteItems(
        activeQuote.items.map((it) => ({
          productId: it.productId ?? undefined,
          variantId: it.variantId ?? undefined,
          label: it.label,
          quantity: it.quantity,
          unitPrice: Number(it.unitPrice),
        })),
      );
      setDiscount(Number(activeQuote.discount));
      setTax(Number(activeQuote.tax));
      setShippingCharge(Number(activeQuote.shippingCharge));
      setValidUntil(activeQuote.validUntil ? activeQuote.validUntil.slice(0, 10) : "");
      setQuoteCustomerNotes(activeQuote.customerNotes ?? "");
    } else if (data.items.length > 0) {
      setQuoteItems(
        data.items.map((it) => ({
          productId: it.productId ?? undefined,
          variantId: it.variantId ?? undefined,
          label: it.product?.name ?? "Custom garment",
          quantity: it.quantity,
          unitPrice: 599,
        })),
      );
    }
  }, []);

  const loadDetail = useCallback(async () => {
    if (!enquiryId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminEnquiryDetail(enquiryId);
      setEnquiry(data);
      setStatusInput(data.status);
      setAdminNotesInput(data.adminNotes ?? "");
      syncQuoteBuilderFromEnquiry(data);

      const urlMap: Record<string, string> = {};
      await Promise.all(
        data.artworkAssets.map(async (art) => {
          try {
            urlMap[art.originalFileAssetId] = await getSignedAssetUrl(art.originalFileAssetId);
          } catch {
            // Keep graceful fallback when storage file is missing
          }
        }),
      );
      setSignedUrls(urlMap);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load enquiry details");
    } finally {
      setLoading(false);
    }
  }, [enquiryId, syncQuoteBuilderFromEnquiry]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (!enquiryId) {
    return (
      <div className="rounded-lg border border-border bg-white p-8 text-center">
        <p className="text-sm font-semibold">No enquiry selected</p>
        <button onClick={onBack} className="mt-3 text-xs font-semibold text-primary">
          ← Back to enquiries
        </button>
      </div>
    );
  }

  if (loading || !enquiry) {
    return (
      <div className="rounded-lg border border-border bg-white p-8 text-center text-xs text-muted">
        {error || "Loading enquiry details…"}
      </div>
    );
  }

  const draftQuote = enquiry.quotations.find((q) => q.status === "DRAFT");
  const latestQuote = enquiry.quotations[0];
  const subtotal = quoteItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
  const grandTotal = Math.max(0, subtotal - discount + tax + shippingCharge);

  const handleSaveStatus = async () => {
    setError(null);
    setNotice(null);
    try {
      await updateAdminEnquiryStatus(enquiry.id, statusInput, adminNotesInput);
      setNotice("Enquiry status & internal notes updated.");
      await loadDetail();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update status");
    }
  };

  const handleReviewArtwork = async (
    artworkId: string,
    reviewStatus: "APPROVED" | "REVISION_REQUESTED",
  ) => {
    setError(null);
    setNotice(null);
    try {
      await reviewAdminArtwork(artworkId, reviewStatus, artworkNotes[artworkId]);
      setNotice(`Artwork marked ${reviewStatus.replace(/_/g, " ")}.`);
      await loadDetail();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Artwork review failed");
    }
  };

  const handleSaveDraft = async () => {
    setSavingQuote(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        items: quoteItems,
        discount,
        tax,
        shippingCharge,
        validUntil: validUntil ? new Date(`${validUntil}T23:59:59Z`).toISOString() : undefined,
        customerNotes: quoteCustomerNotes || undefined,
      };
      if (draftQuote) {
        await updateDraftQuotation(draftQuote.id, payload);
        setNotice(`Draft quotation v${draftQuote.version} saved.`);
      } else {
        await createDraftQuotation(enquiry.id, payload);
        setNotice("New draft quotation created.");
      }
      await loadDetail();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save quotation");
    } finally {
      setSavingQuote(false);
    }
  };

  const handleSendDraft = async () => {
    if (!draftQuote) return;
    setSavingQuote(true);
    setError(null);
    setNotice(null);
    try {
      await sendAdminQuotation(draftQuote.id);
      setNotice(`Quotation v${draftQuote.version} sent to customer.`);
      await loadDetail();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to send quotation");
    } finally {
      setSavingQuote(false);
    }
  };

  const handleReviseLatest = async () => {
    if (!latestQuote) return;
    setSavingQuote(true);
    setError(null);
    setNotice(null);
    try {
      await reviseAdminQuotation(latestQuote.id, {
        items: quoteItems,
        discount,
        tax,
        shippingCharge,
        validUntil: validUntil ? new Date(`${validUntil}T23:59:59Z`).toISOString() : undefined,
        customerNotes: quoteCustomerNotes || undefined,
      });
      setNotice(`Created revised v${latestQuote.version + 1} draft quotation.`);
      await loadDetail();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to revise quotation");
    } finally {
      setSavingQuote(false);
    }
  };

  const handleSendReply = async () => {
    if (!enquiry.conversation || !replyText.trim()) return;
    setSendingMsg(true);
    setError(null);
    try {
      let fileAssetId: string | undefined;
      if (replyAttachment) {
        const uploaded = await uploadFileToStorage(replyAttachment, "MESSAGE_ATTACHMENT");
        fileAssetId = uploaded.id;
      }
      await sendAdminConversationMessage(enquiry.conversation.id, replyText.trim(), fileAssetId);
      setReplyText("");
      setReplyAttachment(null);
      await loadDetail();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to send message");
    } finally {
      setSendingMsg(false);
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <button onClick={onBack} className="mb-2 text-xs font-semibold text-primary hover:underline">
            ← Back to enquiries
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{enquiry.enquiryNumber}</h1>
            <StatusBadge value={enquiry.status} />
            <span className="rounded bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
              {enquiry.enquiryType.replace(/_/g, " ")}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Submitted {new Date(enquiry.createdAt).toLocaleString("en-IN")} by {enquiry.contactName}
          </p>
        </div>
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
            <h2 className="mb-3 text-sm font-semibold">Customer & Request Overview</h2>
            <div className="grid gap-4 text-xs sm:grid-cols-2">
              <div>
                <div className="font-semibold text-ink">{enquiry.contactName}</div>
                <div className="mt-1 text-muted">{enquiry.contactEmail}</div>
                {enquiry.contactPhone && <div className="text-muted">{enquiry.contactPhone}</div>}
                <div className="mt-2 text-[11px] text-slate-600">
                  Rights confirmed: <strong>{enquiry.rightsConfirmed ? "Yes" : "No"}</strong>
                </div>
              </div>
              <div className="rounded-md bg-slate-50 p-3">
                <div className="text-[11px] font-semibold uppercase text-muted">Customer notes</div>
                <p className="mt-1 whitespace-pre-wrap text-slate-700">
                  {enquiry.customerNotes || "No notes added."}
                </p>
              </div>
            </div>

            {enquiry.items.length > 0 && (
              <div className="mt-4 overflow-x-auto border-t border-border pt-4">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase text-muted">
                    <tr>
                      <th className="py-1.5">Product</th>
                      <th className="py-1.5">Variant / Details</th>
                      <th className="py-1.5 text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {enquiry.items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-2 font-semibold">
                          {it.product?.name ?? "Custom / General Item"}
                        </td>
                        <td className="py-2 text-muted">
                          {it.variant?.sku || "Custom spec"}
                          {it.placements.length > 0 &&
                            ` · ${it.placements
                              .map((p) => `${p.printZone.name} (${p.printSize.name})`)
                              .join(", ")}`}
                        </td>
                        <td className="py-2 text-right font-semibold">{it.quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
              <select
                aria-label="Enquiry status"
                value={statusInput}
                onChange={(e) => setStatusInput(e.target.value)}
                className={selectClass}
              >
                {[
                  "SUBMITTED",
                  "UNDER_REVIEW",
                  "NEEDS_INFORMATION",
                  "QUOTATION_SENT",
                  "ACCEPTED",
                  "REJECTED",
                  "CONVERTED",
                  "CANCELLED",
                ].map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <input
                value={adminNotesInput}
                onChange={(e) => setAdminNotesInput(e.target.value)}
                placeholder="Internal admin note…"
                className={inputClass}
              />
              <button
                onClick={() => void handleSaveStatus()}
                className="h-10 rounded-md bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Update status
              </button>
            </div>
          </section>

          <section className="rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Uploaded Customer Artwork ({enquiry.artworkAssets.length})</h2>
            {enquiry.artworkAssets.length === 0 ? (
              <p className="text-xs text-muted">No artwork files attached to this enquiry.</p>
            ) : (
              <div className="space-y-3">
                {enquiry.artworkAssets.map((art) => {
                  const previewUrl = signedUrls[art.originalFileAssetId];
                  return (
                    <div key={art.id} className="rounded-md border border-border bg-slate-50/60 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {previewUrl && art.originalFileAsset.mimeType.startsWith("image/") ? (
                            <img
                              src={previewUrl}
                              alt={art.originalFileAsset.originalFilename}
                              className="h-14 w-14 rounded border border-border bg-white object-contain"
                            />
                          ) : (
                            <div className="grid h-14 w-14 place-items-center rounded border border-border bg-white text-[10px] font-bold text-primary">
                              FILE
                            </div>
                          )}
                          <div>
                            <div className="text-xs font-semibold">{art.originalFileAsset.originalFilename}</div>
                            <div className="text-[11px] text-muted">
                              {(art.originalFileAsset.size / 1024).toFixed(1)} KB · {art.originalFileAsset.mimeType}
                            </div>
                            {previewUrl && (
                              <a
                                href={previewUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-1 inline-block text-[11px] font-semibold text-primary hover:underline"
                              >
                                Open signed original ↗
                              </a>
                            )}
                          </div>
                        </div>
                        <StatusBadge value={art.reviewStatus} />
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <input
                          value={artworkNotes[art.id] ?? art.reviewNotes ?? ""}
                          onChange={(e) =>
                            setArtworkNotes((prev) => ({ ...prev, [art.id]: e.target.value }))
                          }
                          placeholder="Review note (e.g. Approved 300 DPI or needs vector)…"
                          className="h-9 flex-1 rounded-md border border-border bg-white px-3 text-xs"
                        />
                        <button
                          onClick={() => void handleReviewArtwork(art.id, "APPROVED")}
                          className="h-9 rounded-md bg-success px-3 text-xs font-semibold text-white"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => void handleReviewArtwork(art.id, "REVISION_REQUESTED")}
                          className="h-9 rounded-md border border-danger bg-white px-3 text-xs font-semibold text-danger"
                        >
                          Request revision
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-border bg-white p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold">Enquiry Conversation</h2>
            {!enquiry.conversation ? (
              <p className="text-xs text-muted">
                Guest enquiry — no authenticated customer thread is attached.
              </p>
            ) : (
              <>
                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                  {enquiry.conversation.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-md px-3.5 py-2.5 text-xs ${
                        m.messageType === "SYSTEM"
                          ? "bg-slate-100 text-slate-600"
                          : m.sender.role === "ADMIN"
                            ? "ml-8 bg-primary text-white"
                            : "mr-8 border border-border bg-slate-50 text-ink"
                      }`}
                    >
                      <div className="font-semibold">
                        {m.sender.name} · {new Date(m.createdAt).toLocaleString("en-IN")}
                      </div>
                      <div className="mt-1 whitespace-pre-wrap">{m.content}</div>
                      {m.fileAsset && (
                        <div className="mt-1 text-[11px] underline">
                          Attachment: {m.fileAsset.originalFilename}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-2 border-t border-border pt-3">
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to customer on this enquiry…"
                    className="w-full rounded-md border border-border p-2.5 text-xs outline-none focus:border-primary"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="file"
                      onChange={(e) => setReplyAttachment(e.target.files?.[0] ?? null)}
                      className="text-[11px] text-muted"
                    />
                    <button
                      disabled={sendingMsg || !replyText.trim()}
                      onClick={() => void handleSendReply()}
                      className="h-9 rounded-md bg-primary px-4 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {sendingMsg ? "Sending…" : "Send reply"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>

        <div className="space-y-6 xl:col-span-5">
          <section className="rounded-lg border border-border bg-white p-5 shadow-card xl:sticky xl:top-24">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Versioned Quotation Builder</h2>
                <p className="text-[11px] text-muted">
                  {draftQuote
                    ? `Editing Draft v${draftQuote.version} (${draftQuote.quotationNumber})`
                    : latestQuote
                      ? `Latest: ${latestQuote.quotationNumber} v${latestQuote.version}`
                      : "Create Version 1 Draft"}
                </p>
              </div>
              {latestQuote && <StatusBadge value={latestQuote.status} />}
            </div>

            <div className="space-y-3">
              {quoteItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <input
                    value={item.label}
                    onChange={(e) =>
                      setQuoteItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)),
                      )
                    }
                    placeholder="Line item description"
                    className={`${inputClass} col-span-6`}
                  />
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(e) =>
                      setQuoteItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, quantity: Math.max(1, Number(e.target.value)) } : row,
                        ),
                      )
                    }
                    className={`${inputClass} col-span-2`}
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.unitPrice}
                    onChange={(e) =>
                      setQuoteItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, unitPrice: Math.max(0, Number(e.target.value)) } : row,
                        ),
                      )
                    }
                    className={`${inputClass} col-span-3`}
                  />
                  <button
                    type="button"
                    disabled={quoteItems.length <= 1}
                    onClick={() => setQuoteItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 text-xs font-bold text-danger disabled:opacity-30"
                  >
                    ×
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setQuoteItems((prev) => [...prev, { label: "Custom screen/DTF charge", quantity: 1, unitPrice: 500 }])
                }
                className="text-xs font-semibold text-primary hover:underline"
              >
                + Add line item
              </button>

              <div className="grid grid-cols-3 gap-2 border-t border-border pt-3">
                <label className="text-[11px] font-semibold text-slate-600">
                  Discount (₹)
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className="text-[11px] font-semibold text-slate-600">
                  Tax (₹)
                  <input
                    type="number"
                    min={0}
                    value={tax}
                    onChange={(e) => setTax(Math.max(0, Number(e.target.value)))}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className="text-[11px] font-semibold text-slate-600">
                  Shipping (₹)
                  <input
                    type="number"
                    min={0}
                    value={shippingCharge}
                    onChange={(e) => setShippingCharge(Math.max(0, Number(e.target.value)))}
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] font-semibold text-slate-600">
                  Valid until
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <div className="flex flex-col justify-end rounded-md bg-slate-50 px-3 py-2 text-right">
                  <div className="text-[10px] uppercase text-muted">Quotation total</div>
                  <div className="text-lg font-bold">₹{grandTotal.toLocaleString("en-IN")}</div>
                </div>
              </div>

              <textarea
                rows={2}
                value={quoteCustomerNotes}
                onChange={(e) => setQuoteCustomerNotes(e.target.value)}
                placeholder="Customer-visible quotation terms or delivery timeline…"
                className="w-full rounded-md border border-border p-2.5 text-xs outline-none focus:border-primary"
              />

              <div className="grid gap-2 sm:grid-cols-2">
                {(draftQuote || !latestQuote) && (
                  <button
                    disabled={savingQuote}
                    onClick={() => void handleSaveDraft()}
                    className="h-10 rounded-md border border-border bg-white text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
                  >
                    {draftQuote ? "Save draft changes" : "Create draft v1"}
                  </button>
                )}
                {draftQuote && (
                  <button
                    disabled={savingQuote}
                    onClick={() => void handleSendDraft()}
                    className="h-10 rounded-md bg-primary text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
                  >
                    Send draft v{draftQuote.version}
                  </button>
                )}
                {!draftQuote && latestQuote && enquiry.status !== "CONVERTED" && (
                  <button
                    disabled={savingQuote}
                    onClick={() => void handleReviseLatest()}
                    className="h-10 rounded-md bg-slate-900 text-xs font-semibold text-white sm:col-span-2 disabled:opacity-50"
                  >
                    Revise quotation (create v{latestQuote.version + 1} Draft)
                  </button>
                )}
              </div>
            </div>

            {enquiry.quotations.length > 0 && (
              <div className="mt-5 border-t border-border pt-4">
                <div className="mb-2 text-[11px] font-semibold uppercase text-muted">Version history</div>
                <div className="space-y-2">
                  {enquiry.quotations.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between rounded border border-border px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold">v{q.version}</span> · ₹
                        {Number(q.total).toLocaleString("en-IN")}
                      </div>
                      <StatusBadge value={q.status} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
