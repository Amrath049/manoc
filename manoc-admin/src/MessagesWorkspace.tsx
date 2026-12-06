import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./lib/api";
import {
  fetchAdminConversationMessages,
  fetchAdminConversations,
  sendAdminConversationMessage,
  type AdminConversationSummary,
  type AdminMessage,
} from "./lib/enquiries";
import { getSignedAssetUrl, uploadFileToStorage } from "./lib/uploads";

export function MessagesPage() {
  const [conversations, setConversations] = useState<AdminConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [signedAttachments, setSignedAttachments] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(new Date());

  const loadConversations = useCallback(async () => {
    try {
      const list = await fetchAdminConversations(search);
      setConversations(list);
      setSelectedId((curr) => curr ?? list[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load conversations");
    } finally {
      setLoadingList(false);
    }
  }, [search]);

  const loadThread = useCallback(async (conversationId: string) => {
    try {
      const res = await fetchAdminConversationMessages(conversationId);
      setMessages(res.messages);
      setLastSyncedAt(new Date());

      const withFiles = res.messages.filter((m) => m.fileAssetId);
      if (withFiles.length > 0) {
        const nextUrls: Record<string, string> = {};
        await Promise.all(
          withFiles.map(async (m) => {
            if (!m.fileAssetId) return;
            try {
              nextUrls[m.fileAssetId] = await getSignedAssetUrl(m.fileAssetId);
            } catch {
              // Ignore inaccessible attachment
            }
          }),
        );
        setSignedAttachments((prev) => ({ ...prev, ...nextUrls }));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load messages");
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    void loadThread(selectedId);
    const id = window.setInterval(() => {
      void loadThread(selectedId);
      void loadConversations();
    }, 30000);
    return () => window.clearInterval(id);
  }, [selectedId, loadThread, loadConversations]);

  const activeConversation = conversations.find((c) => c.id === selectedId) ?? null;

  const handleSend = async () => {
    if (!selectedId || !replyText.trim()) return;
    setSending(true);
    setError(null);
    try {
      let fileAssetId: string | undefined;
      if (attachment) {
        const uploaded = await uploadFileToStorage(attachment, "MESSAGE_ATTACHMENT");
        fileAssetId = uploaded.id;
      }
      await sendAdminConversationMessage(selectedId, replyText.trim(), fileAssetId);
      setReplyText("");
      setAttachment(null);
      await loadThread(selectedId);
      await loadConversations();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Messages</h1>
          <p className="mt-1 text-sm text-muted">
            Communicate with customers across custom print enquiries and active orders.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted">
          <span>
            Last synced{" "}
            {lastSyncedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
          </span>
          <button
            onClick={() => {
              void loadConversations();
              if (selectedId) void loadThread(selectedId);
            }}
            className="h-9 rounded-md border border-border bg-white px-3 text-xs font-semibold text-ink hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="grid min-h-[600px] overflow-hidden rounded-lg border border-border bg-white shadow-card lg:grid-cols-12">
        <aside className="border-b border-border lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="border-b border-border p-4">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer or ENQ / order #…"
              className="h-10 w-full rounded-md border border-border bg-slate-50 px-3 text-xs outline-none focus:border-primary focus:bg-white"
            />
          </div>
          <div className="max-h-[540px] divide-y divide-border overflow-y-auto">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-muted">Loading conversations…</div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">No customer conversations yet.</div>
            ) : (
              conversations.map((c) => {
                const refLabel = c.enquiry?.enquiryNumber ?? c.order?.orderNumber ?? "Conversation";
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition ${
                      selectedId === c.id ? "bg-indigo-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white">
                      {c.customer.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-ink">{c.customer.name}</span>
                        {c.unreadCount > 0 && (
                          <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-white">
                            {c.unreadCount}
                          </span>
                        )}
                      </span>
                      <span className="block font-mono text-[10px] text-primary">{refLabel}</span>
                      <span className="mt-1 block truncate text-[11px] text-muted">
                        {c.lastMessage?.content ?? "No messages yet"}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section className="flex flex-col bg-slate-50/40 lg:col-span-8">
          {!activeConversation ? (
            <div className="grid flex-1 place-items-center p-8 text-xs text-muted">
              Select a conversation from the left sidebar.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white px-5 py-4">
                <div>
                  <div className="text-sm font-semibold">{activeConversation.customer.name}</div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {activeConversation.customer.email}
                    {activeConversation.enquiry
                      ? ` · ${activeConversation.enquiry.enquiryNumber} (${activeConversation.enquiry.status.replace(/_/g, " ")})`
                      : activeConversation.order
                        ? ` · ${activeConversation.order.orderNumber}`
                        : ""}
                  </div>
                </div>
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-primary">
                  {activeConversation.status}
                </span>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-5" style={{ maxHeight: 430 }}>
                {messages.map((m) => {
                  const isMine = m.sender.role === "ADMIN";
                  const isSystem = m.messageType === "SYSTEM";
                  const fileUrl = m.fileAssetId ? signedAttachments[m.fileAssetId] : undefined;
                  return (
                    <div key={m.id} className={isSystem ? "text-center" : isMine ? "ml-auto max-w-md" : "max-w-md"}>
                      <div
                        className={`rounded-lg px-4 py-2.5 text-xs leading-5 ${
                          isSystem
                            ? "inline-block bg-slate-200/70 text-[11px] text-slate-600"
                            : isMine
                              ? "bg-primary text-white"
                              : "border border-border bg-white text-slate-700"
                        }`}
                      >
                        <div className="whitespace-pre-wrap">{m.content}</div>
                        {m.fileAsset && (
                          <div className="mt-1.5 text-[11px] underline">
                            {fileUrl ? (
                              <a href={fileUrl} target="_blank" rel="noreferrer">
                                {m.fileAsset.originalFilename} ↗
                              </a>
                            ) : (
                              <span>{m.fileAsset.originalFilename}</span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className={`mt-1 text-[10px] text-muted ${isMine && !isSystem ? "text-right" : ""}`}>
                        {m.sender.name} · {new Date(m.createdAt).toLocaleString("en-IN")}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-border bg-white p-4">
                <textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a message or quotation update…"
                  className="w-full rounded-md border border-border p-3 text-xs outline-none focus:border-primary"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="file"
                    onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
                    className="text-xs text-muted"
                  />
                  <button
                    disabled={sending || !replyText.trim()}
                    onClick={() => void handleSend()}
                    className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
                  >
                    {sending ? "Sending…" : "Send reply"}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
