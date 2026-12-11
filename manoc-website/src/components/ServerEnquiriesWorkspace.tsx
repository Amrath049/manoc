import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../lib/api';
import { formatInr } from '../lib/catalog';
import {
  acceptQuotationOnServer,
  countActiveEnquiries,
  CUSTOMER_UPLOAD_ACCEPT,
  CustomerEnquiryDetail,
  CustomerEnquirySummary,
  CustomerMessage,
  CustomerQuotation,
  fetchConversationMessages,
  fetchEnquiryDetail,
  getCustomerSignedAssetUrl,
  MAX_ACTIVE_ENQUIRIES,
  MAX_CHAT_ATTACHMENTS,
  rejectQuotationOnServer,
  sendConversationMessage,
  uploadCustomerAsset,
  validateCustomerUploadFile,
} from '../lib/enquiries';

const button =
  'inline-flex min-h-12 items-center justify-center gap-5 bg-[#20221f] px-7 text-sm font-medium text-white transition-colors hover:bg-[#44473f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:ring-stone-600';
const secondaryButton =
  'inline-flex min-h-11 items-center justify-center gap-3 border border-stone-300 px-4 text-sm hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-stone-600';

export function ServerEnquiriesWorkspace({
  summaries,
  activeId,
  onSelect,
  onRefreshList,
  onStartCustomOrder,
  onNewEnquiry,
  onViewOrder,
}: {
  summaries: CustomerEnquirySummary[];
  activeId: string;
  onSelect: (id: string) => void;
  onRefreshList: () => Promise<void>;
  onStartCustomOrder: (detail: CustomerEnquiryDetail, quote: CustomerQuotation) => void;
  onNewEnquiry: () => void;
  onViewOrder: (orderNumber: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [detail, setDetail] = useState<CustomerEnquiryDetail | null>(null);
  const [messages, setMessages] = useState<CustomerMessage[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState('');

  const selectedId = activeId || summaries[0]?.id || '';

  const loadSelected = useCallback(async (id: string) => {
    if (!id) {
      setDetail(null);
      setMessages([]);
      return;
    }
    setLoadingDetail(true);
    setError('');
    try {
      const data = await fetchEnquiryDetail(id);
      setDetail(data);
      setMessages(data.conversation?.messages ?? []);

      const assetIds = Array.from(
        new Set([
          ...data.artworkAssets.map((a) => a.originalFileAssetId),
          ...(data.conversation?.messages ?? [])
            .map((m) => m.fileAssetId)
            .filter((x): x is string => Boolean(x)),
        ]),
      );

      if (assetIds.length > 0) {
        const nextUrls: Record<string, string> = {};
        await Promise.all(
          assetIds.map(async (aid) => {
            try {
              nextUrls[aid] = await getCustomerSignedAssetUrl(aid);
            } catch {
              // Skip unreadable asset preview gracefully
            }
          }),
        );
        setSignedUrls(nextUrls);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load enquiry details.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void loadSelected(selectedId);
  }, [selectedId, loadSelected]);

  useEffect(() => {
    const convId = detail?.conversation?.id;
    if (!convId) return;
    const id = window.setInterval(async () => {
      try {
        const res = await fetchConversationMessages(convId);
        setMessages(res.messages);
      } catch {
        // Ignore silent background polling failure
      }
    }, 30000);
    return () => window.clearInterval(id);
  }, [detail?.conversation?.id]);

  const filtered = summaries.filter((s) => statusFilter === 'ALL' || s.status === statusFilter);
  const activeQuote =
    detail?.quotations.find((q) => q.status === 'ACCEPTED') ??
    detail?.quotations.find((q) => q.status === 'SENT') ??
    detail?.quotations[0];

  async function handleAccept(quote: CustomerQuotation) {
    setBusyAction(true);
    setError('');
    try {
      await acceptQuotationOnServer(quote.id);
      await onRefreshList();
      if (detail) await loadSelected(detail.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not accept quotation.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleReject(quote: CustomerQuotation) {
    setBusyAction(true);
    setError('');
    try {
      await rejectQuotationOnServer(quote.id, rejectReason.trim() || undefined);
      setShowRejectBox(false);
      setRejectReason('');
      await onRefreshList();
      if (detail) await loadSelected(detail.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reject quotation.');
    } finally {
      setBusyAction(false);
    }
  }

  const activeEnquiryCount = countActiveEnquiries(summaries);
  const atEnquiryLimit = activeEnquiryCount >= MAX_ACTIVE_ENQUIRIES;
  const isClosedEnquiry =
    detail != null && ['REJECTED', 'CONVERTED', 'CANCELLED'].includes(detail.status);
  const customerAttachmentCount = messages.filter(
    (m) => m.sender.role !== 'ADMIN' && Boolean(m.fileAsset),
  ).length;
  const atChatAttachmentLimit = customerAttachmentCount >= MAX_CHAT_ATTACHMENTS;

  async function handleSelectAttachment(file: File | null) {
    if (!file) {
      setAttachment(null);
      return;
    }
    const errMsg = await validateCustomerUploadFile(file, 'MESSAGE_ATTACHMENT');
    if (errMsg) {
      setError(errMsg);
      setAttachment(null);
      return;
    }
    setError('');
    setAttachment(file);
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!detail?.conversation?.id || !replyText.trim()) return;
    setBusyAction(true);
    setError('');
    try {
      let fileAssetId: string | undefined;
      if (attachment) {
        const uploaded = await uploadCustomerAsset(attachment, 'MESSAGE_ATTACHMENT');
        fileAssetId = uploaded.id;
      }
      await sendConversationMessage(detail.conversation.id, replyText.trim(), fileAssetId);
      setReplyText('');
      setAttachment(null);
      await loadSelected(detail.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send message.');
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-3 text-xs tracking-widest text-stone-600">YOUR MANOC / CUSTOM STUDIO</p>
          <h1 className="text-4xl font-medium tracking-tight md:text-5xl">Ideas in the making.</h1>
          <p className="mt-4 text-sm leading-7 text-stone-600">
            Track your custom briefs, review versioned quotations, and convert accepted quotes into COD orders.
          </p>
          <p className="mt-2 text-xs font-medium text-stone-700">
            Active enquiries: {activeEnquiryCount} / {MAX_ACTIVE_ENQUIRIES}
            {atEnquiryLimit ? ' — limit reached until an active enquiry is completed, rejected, or cancelled.' : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={() => void onRefreshList()} className={secondaryButton}>
            Refresh
          </button>
          <button
            disabled={atEnquiryLimit}
            onClick={onNewEnquiry}
            title={atEnquiryLimit ? `Maximum ${MAX_ACTIVE_ENQUIRIES} active enquiries allowed` : undefined}
            className={`${button} disabled:cursor-not-allowed disabled:bg-stone-400`}
          >
            New enquiry
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-6 border-l-2 border-red-700 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-[310px_minmax(0,1fr)]">
        <aside className="min-w-0">
          <label className="block text-sm">
            Enquiry status
            <select
              aria-label="Filter enquiries by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="mb-5 mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3"
            >
              {['ALL', 'SUBMITTED', 'UNDER_REVIEW', 'QUOTATION_SENT', 'ACCEPTED', 'CONVERTED', 'REJECTED'].map(
                (st) => (
                  <option key={st} value={st}>
                    {st === 'ALL' ? 'All statuses' : st.replace(/_/g, ' ')}
                  </option>
                ),
              )}
            </select>
          </label>
          <div className="space-y-3">
            {filtered.map((s) => {
              const totalQty = s.items.reduce((sum, it) => sum + it.quantity, 0);
              const quote = s.quotations[0];
              return (
                <button
                  key={s.id}
                  onClick={() => onSelect(s.id)}
                  className={`w-full border p-5 text-left focus-visible:ring-2 ${
                    selectedId === s.id
                      ? 'border-stone-800 bg-[#eeede6]'
                      : 'border-stone-200 hover:border-stone-500'
                  }`}
                >
                  <div className="flex justify-between gap-2 text-xs">
                    <span>{s.enquiryNumber}</span>
                    {quote?.status === 'SENT' && (
                      <span className="font-medium text-[#405039]">QUOTATION READY</span>
                    )}
                  </div>
                  <h2 className="mt-2 text-base font-medium">
                    {s.items[0]?.product?.name ?? `${s.enquiryType.replace(/_/g, ' ')} Request`}
                  </h2>
                  <p className="mt-1 text-sm text-stone-600">
                    {totalQty ? `${totalQty} pieces · ` : ''}
                    {new Date(s.createdAt).toLocaleDateString()}
                  </p>
                  <span className="mt-3 inline-block border border-stone-300 bg-[#faf9f6] px-2 py-1 text-xs">
                    {s.status.replace(/_/g, ' ')}
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="border border-dashed border-stone-300 p-6 text-sm leading-7 text-stone-600">
                No enquiries yet. Start a custom print brief in the studio to receive a quotation.
              </p>
            )}
          </div>
        </aside>

        {!selectedId || loadingDetail || !detail ? (
          <div className="flex min-h-80 flex-col items-center justify-center border border-stone-200 bg-[#f1f0ea] p-8 text-center">
            <p className="text-sm text-stone-600">
              {loadingDetail ? 'Loading enquiry details…' : 'Select an enquiry to view artwork, quotes, and messages.'}
            </p>
          </div>
        ) : (
          <article className="min-w-0 border border-stone-200 p-5 md:p-8">
            <div className="flex flex-wrap justify-between gap-4">
              <div>
                <p className="text-xs tracking-widest text-stone-600">
                  {detail.enquiryNumber} · {detail.enquiryType.replace(/_/g, ' ')}
                </p>
                <h2 className="mt-2 text-2xl font-medium tracking-tight">
                  {detail.items[0]?.product?.name ?? 'Custom Enquiry Brief'}
                </h2>
              </div>
              <span className="h-fit border border-stone-300 bg-[#eeede6] px-3 py-2 text-xs">
                {detail.status.replace(/_/g, ' ')}
              </span>
            </div>

            {detail.items.length > 0 && (
              <div className="mt-6 space-y-2 border-t border-stone-200 pt-5 text-sm text-stone-700">
                {detail.items.map((it) => (
                  <div key={it.id} className="flex flex-wrap justify-between gap-2">
                    <span>
                      {it.product?.name ?? 'Custom specification'}{' '}
                      {it.placements.length > 0 &&
                        `(${it.placements.map((p) => `${p.printZone.name}: ${p.printSize.name}`).join(', ')})`}
                    </span>
                    <span className="font-medium">{it.quantity} pcs</span>
                  </div>
                ))}
              </div>
            )}

            {detail.artworkAssets.length > 0 && (
              <div className="mt-6 border-t border-stone-200 pt-5">
                <h3 className="text-sm font-medium uppercase tracking-wide text-stone-600">
                  Submitted Artwork
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {detail.artworkAssets.map((art) => {
                    const url = signedUrls[art.originalFileAssetId];
                    return (
                      <div key={art.id} className="flex items-center gap-3 border border-stone-200 p-3">
                        {url && art.originalFileAsset.mimeType.startsWith('image/') ? (
                          <img
                            src={url}
                            alt={art.originalFileAsset.originalFilename}
                            className="h-14 w-14 shrink-0 bg-stone-100 object-contain"
                          />
                        ) : (
                          <span className="grid h-14 w-14 shrink-0 place-items-center bg-stone-200 text-xs font-medium">
                            FILE
                          </span>
                        )}
                        <div className="min-w-0 text-xs">
                          <p className="truncate font-medium">{art.originalFileAsset.originalFilename}</p>
                          <p className="mt-1 text-stone-600">Review: {art.reviewStatus.replace(/_/g, ' ')}</p>
                          {art.reviewNotes && <p className="mt-1 text-stone-600">{art.reviewNotes}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <section className="mt-6 border-t border-stone-200 pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-medium">Quotation</h3>
                {activeQuote && (
                  <span className="border border-stone-300 px-2.5 py-1 text-xs">
                    {activeQuote.quotationNumber} · v{activeQuote.version} · {activeQuote.status}
                  </span>
                )}
              </div>

              {activeQuote ? (
                <>
                  <div className="mt-5 space-y-3 text-sm">
                    {activeQuote.items.map((line) => (
                      <div key={line.id} className="flex justify-between gap-4">
                        <span>
                          {line.label} × {line.quantity}
                        </span>
                        <span>{formatInr(Number(line.totalPrice))}</span>
                      </div>
                    ))}
                    {Number(activeQuote.discount) > 0 && (
                      <div className="flex justify-between text-emerald-800">
                        <span>Discount</span>
                        <span>−{formatInr(Number(activeQuote.discount))}</span>
                      </div>
                    )}
                    {Number(activeQuote.tax) > 0 && (
                      <div className="flex justify-between text-stone-600">
                        <span>Tax</span>
                        <span>{formatInr(Number(activeQuote.tax))}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-stone-600">
                      <span>Shipping</span>
                      <span>
                        {Number(activeQuote.shippingCharge) > 0
                          ? formatInr(Number(activeQuote.shippingCharge))
                          : 'Included'}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-stone-300 pt-4 text-lg font-medium">
                      <span>Total ({activeQuote.currency})</span>
                      <span>{formatInr(Number(activeQuote.total))}</span>
                    </div>
                  </div>
                  {activeQuote.customerNotes && (
                    <p className="mt-4 bg-[#eeede6] p-3 text-xs leading-6 text-stone-700">
                      {activeQuote.customerNotes}
                    </p>
                  )}

                  {activeQuote.status === 'SENT' && (
                    <div className="mt-6 space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <button
                          disabled={busyAction}
                          onClick={() => void handleAccept(activeQuote)}
                          className={button}
                        >
                          {busyAction ? 'Processing…' : 'Accept Quotation'}
                        </button>
                        <button
                          disabled={busyAction}
                          onClick={() => setShowRejectBox((v) => !v)}
                          className="min-h-12 border border-stone-800 px-5 text-sm hover:bg-stone-100"
                        >
                          Reject Quotation
                        </button>
                      </div>
                      {showRejectBox && (
                        <div className="border border-stone-300 bg-[#faf9f6] p-4">
                          <input
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Optional feedback for a revised quote…"
                            className="min-h-11 w-full border border-stone-300 px-3 text-sm"
                          />
                          <button
                            disabled={busyAction}
                            onClick={() => void handleReject(activeQuote)}
                            className="mt-3 min-h-10 bg-stone-900 px-4 text-xs font-medium text-white"
                          >
                            Confirm rejection
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {activeQuote.status === 'ACCEPTED' && detail.orders.length === 0 && (
                    <div className="mt-6">
                      <p className="mb-3 text-sm leading-6 text-stone-600">
                        Quotation accepted. Confirm your delivery address in the dedicated custom-order step to place your COD order.
                      </p>
                      <button
                        onClick={() => onStartCustomOrder(detail, activeQuote)}
                        className={`${button} w-full`}
                      >
                        Place COD Order from Quotation →
                      </button>
                    </div>
                  )}

                  {detail.orders.length > 0 && (
                    <div className="mt-6 border border-stone-300 bg-[#eeede6] p-4 text-sm">
                      Linked order:{' '}
                      <button
                        onClick={() => onViewOrder(detail.orders[0].orderNumber)}
                        className="font-medium underline"
                      >
                        {detail.orders[0].orderNumber} ({detail.orders[0].status})
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-3 text-sm text-stone-600">
                  Our team is reviewing your enquiry and will publish your quotation here shortly.
                </p>
              )}
            </section>

            {detail.conversation && (
              <section className="mt-7 border-t border-stone-200 pt-6">
                <h3 className="text-lg font-medium">Conversation</h3>
                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
                  {messages.map((m) => {
                    const fileUrl = m.fileAssetId ? signedUrls[m.fileAssetId] : undefined;
                    return (
                      <div
                        key={m.id}
                        className={`p-3.5 text-sm ${
                          m.messageType === 'SYSTEM'
                            ? 'bg-stone-100 text-xs text-stone-600'
                            : m.sender.role === 'CUSTOMER'
                              ? 'ml-6 bg-[#eeede6]'
                              : 'mr-6 border border-stone-300 bg-white'
                        }`}
                      >
                        <div className="text-xs font-medium text-stone-600">
                          {m.sender.name} · {new Date(m.createdAt).toLocaleString()}
                        </div>
                        <p className="mt-1 whitespace-pre-wrap">{m.content}</p>
                        {m.fileAsset && (
                          <p className="mt-1 text-xs underline">
                            {fileUrl ? (
                              <a href={fileUrl} target="_blank" rel="noreferrer">
                                {m.fileAsset.originalFilename}
                              </a>
                            ) : (
                              m.fileAsset.originalFilename
                            )}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={handleSendMessage} className="mt-4 space-y-3">
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Ask about print sizing, fabric, or revisions…"
                    className="w-full border border-stone-300 bg-transparent p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <input
                        type="file"
                        accept={CUSTOMER_UPLOAD_ACCEPT}
                        disabled={busyAction || isClosedEnquiry || atChatAttachmentLimit}
                        onChange={(e) => {
                          void handleSelectAttachment(e.target.files?.[0] ?? null);
                          e.target.value = '';
                        }}
                        className="text-xs text-stone-600 disabled:cursor-not-allowed disabled:opacity-50"
                      />
                      {attachment && (
                        <div className="flex items-center gap-3 text-xs text-stone-700">
                          <span>
                            Selected: <strong>{attachment.name}</strong> ({(attachment.size / 1024).toFixed(0)} KB)
                          </span>
                          <button
                            type="button"
                            onClick={() => setAttachment(null)}
                            className="underline"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                      <p className="text-[11px] text-stone-500">
                        {isClosedEnquiry
                          ? 'File attachments are closed for completed or rejected enquiries.'
                          : atChatAttachmentLimit
                            ? `Attachment limit reached (${customerAttachmentCount}/${MAX_CHAT_ATTACHMENTS} files in this chat).`
                            : `PNG, JPG, WebP or PDF · max 2 MB · ${customerAttachmentCount}/${MAX_CHAT_ATTACHMENTS} attachments used`}
                      </p>
                    </div>
                    <button disabled={busyAction || !replyText.trim()} className={secondaryButton}>
                      Send message
                    </button>
                  </div>
                </form>
              </section>
            )}
          </article>
        )}
      </div>
    </>
  );
}
