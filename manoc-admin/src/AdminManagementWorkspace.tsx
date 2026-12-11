import { useCallback, useEffect, useState } from "react";
import { ApiError, apiRequest } from "./lib/api";
import {
  createAdminTeamUser,
  fetchAdminAuditLogs,
  fetchAdminCustomerDetail,
  fetchAdminCustomers,
  fetchAdminDashboard,
  fetchAdminQuotations,
  fetchAdminSettings,
  fetchAdminTeamUsers,
  updateAdminCustomerStatus,
  updateAdminSettings,
  updateAdminTeamUser,
  type AdminAuditLogRow,
  type AdminCustomerSummary,
  type AdminDashboardResponse,
  type AdminQuotationRow,
  type AdminTeamUser,
} from "./lib/operations";

const inputClass =
  "h-10 w-full rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100";
const selectClass = `${inputClass} cursor-pointer`;

export function DashboardPage({
  onNavigate,
  onOpenOrder,
  onOpenEnquiry,
}: {
  onNavigate: (page: string) => void;
  onOpenOrder: (orderId: string) => void;
  onOpenEnquiry: (enquiryId: string) => void;
}) {
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminDashboard()
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="rounded-lg border border-border bg-white p-8 text-center text-xs text-muted">
        {error || "Loading live MANOC metrics…"}
      </div>
    );
  }

  const maxRev = Math.max(1, ...data.chartSeries.map((c) => c.revenue));

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted">Live MANOC revenue, production pipeline, and alerts.</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Total Revenue", `₹${data.kpis.totalRevenue.toLocaleString("en-IN")}`, `${data.kpis.totalOrders} valid orders`],
          ["Pending Enquiries", data.kpis.pendingEnquiries, "Awaiting quote or review"],
          ["In Production", data.kpis.inProductionCount, `${data.productionSummary.COMPLETED ?? 0} completed`],
          ["Low Stock SKUs", data.kpis.lowStockCount, `${data.kpis.activeCustomers} active customers`],
        ].map(([title, val, note]) => (
          <div key={String(title)} className="rounded-lg border border-border bg-white p-5 shadow-card">
            <div className="text-xs font-medium text-muted">{title}</div>
            <div className="mt-2 text-2xl font-bold">{val}</div>
            <div className="mt-2 text-[11px] text-muted">{note}</div>
          </div>
        ))}
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-12">
        <div className="rounded-lg border border-border bg-white p-5 shadow-card xl:col-span-7">
          <h2 className="text-base font-semibold">14-Day Revenue & Orders</h2>
          <p className="mt-0.5 text-xs text-muted">Daily non-cancelled gross order totals</p>
          <div className="mt-5 flex h-44 items-end gap-2 border-b border-border pb-2">
            {data.chartSeries.map((pt) => {
              const pct = Math.max(6, Math.round((pt.revenue / maxRev) * 100));
              return (
                <div key={pt.date} className="group flex flex-1 flex-col items-center gap-1" title={`${pt.date}: ₹${pt.revenue} (${pt.orders} orders)`}>
                  <div className="w-full rounded-t bg-primary/85 transition group-hover:bg-primary" style={{ height: `${pct}%` }} />
                  <span className="text-[9px] text-muted">{pt.date.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-white p-5 shadow-card xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Production Overview</h2>
            <button onClick={() => onNavigate("Production")} className="text-xs font-semibold text-primary">
              Open board →
            </button>
          </div>
          <div className="space-y-3 text-xs">
            {Object.entries(data.productionSummary).map(([stage, count]) => (
              <div key={stage} className="flex items-center justify-between">
                <span className="font-medium text-slate-600">{stage.replace(/_/g, " ")}</span>
                <span className="rounded bg-slate-100 px-2.5 py-0.5 font-bold">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-12">
        <div className="rounded-lg border border-border bg-white p-5 shadow-card xl:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">Recent Orders</h2>
            <button onClick={() => onNavigate("Orders")} className="text-xs font-semibold text-primary">
              View all →
            </button>
          </div>
          <div className="divide-y divide-border text-xs">
            {data.recentOrders.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <button onClick={() => onOpenOrder(o.id)} className="font-mono font-semibold text-primary hover:underline">
                    {o.orderNumber}
                  </button>
                  <div className="text-[11px] text-muted">
                    {o.customerName} · {o.primaryItem}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">₹{o.total.toLocaleString("en-IN")}</div>
                  <div className="text-[10px] text-muted">{o.status}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6 xl:col-span-5">
          <div className="rounded-lg border border-border bg-white p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">Pending Enquiries</h2>
              <button onClick={() => onNavigate("Enquiries")} className="text-xs font-semibold text-primary">
                Review →
              </button>
            </div>
            <div className="divide-y divide-border text-xs">
              {data.pendingEnquiries.length === 0 ? (
                <p className="py-3 text-muted">All enquiries handled.</p>
              ) : (
                data.pendingEnquiries.map((e) => (
                  <div key={e.id} className="flex items-center justify-between py-2">
                    <button onClick={() => onOpenEnquiry(e.id)} className="font-semibold text-primary hover:underline">
                      {e.enquiryNumber} · {e.contactName}
                    </button>
                    <span className="text-[11px] text-muted">{e.status.replace(/_/g, " ")}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-white p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">Low Stock Alerts</h2>
              <button onClick={() => onNavigate("Inventory")} className="text-xs font-semibold text-primary">
                Manage →
              </button>
            </div>
            <div className="divide-y divide-border text-xs">
              {data.lowStockItems.length === 0 ? (
                <p className="py-3 text-muted">All variant stock levels healthy.</p>
              ) : (
                data.lowStockItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-semibold">{item.productName}</div>
                      <div className="font-mono text-[11px] text-muted">{item.sku}</div>
                    </div>
                    <span className="font-bold text-danger">{item.availableStock} left</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export function QuotationsPage({ onOpenEnquiry }: { onOpenEnquiry: (enquiryId: string) => void }) {
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<AdminQuotationRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchAdminQuotations(status || undefined)
      .then((res) => setRows(res.items))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Quotations</h1>
          <p className="mt-1 text-sm text-muted">
            Versioned custom order proposals across all customer enquiries.
          </p>
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-md border border-border bg-white px-3 text-xs"
        >
          <option value="">All quotation statuses</option>
          {["DRAFT", "SENT", "ACCEPTED", "REJECTED", "EXPIRED", "SUPERSEDED"].map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-lg border border-border bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Quotation #</th>
                <th className="px-5 py-3">Enquiry</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Version</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-muted">
                    Loading quotations…
                  </td>
                </tr>
              ) : (
                rows.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-semibold text-primary">
                      {q.quotationNumber}
                    </td>
                    <td className="px-5 py-3 font-mono">{q.enquiry.enquiryNumber}</td>
                    <td className="px-5 py-3">{q.enquiry.contactName}</td>
                    <td className="px-5 py-3">v{q.version}</td>
                    <td className="px-5 py-3 text-right font-semibold">
                      ₹{Number(q.total).toLocaleString("en-IN")}
                    </td>
                    <td className="px-5 py-3 font-semibold">{q.status}</td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => onOpenEnquiry(q.enquiryId)}
                        className="font-semibold text-primary hover:underline"
                      >
                        Open enquiry →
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

export function CustomersPage() {
  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState<AdminCustomerSummary[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<Awaited<ReturnType<typeof fetchAdminCustomerDetail>> | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminCustomers(search);
      setCustomers(res.items);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleStatus = async (c: AdminCustomerSummary) => {
    await updateAdminCustomerStatus(c.id, !c.isActive);
    await load();
    if (selectedDetail?.id === c.id) {
      setSelectedDetail(await fetchAdminCustomerDetail(c.id));
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
          <p className="mt-1 text-sm text-muted">
            View registered storefront accounts, order totals, and enquiry history.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, phone…"
          className="h-10 w-64 rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="rounded-lg border border-border bg-white shadow-card xl:col-span-8">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase text-muted">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3 text-right">Orders</th>
                  <th className="px-5 py-3 text-right">Enquiries</th>
                  <th className="px-5 py-3 text-right">Spent</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-muted">
                      Loading customers…
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-semibold">{c.name}</div>
                        <div className="text-[11px] text-muted">{c.email}</div>
                      </td>
                      <td className="px-5 py-3 text-right">{c.orderCount}</td>
                      <td className="px-5 py-3 text-right">{c.enquiryCount}</td>
                      <td className="px-5 py-3 text-right font-semibold">
                        ₹{c.totalSpent.toLocaleString("en-IN")}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            c.isActive ? "bg-green-50 text-success" : "bg-red-50 text-danger"
                          }`}
                        >
                          {c.isActive ? "Active" : "Suspended"}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex gap-3">
                          <button
                            onClick={() => void fetchAdminCustomerDetail(c.id).then(setSelectedDetail)}
                            className="font-semibold text-primary hover:underline"
                          >
                            View
                          </button>
                          <button
                            onClick={() => void toggleStatus(c)}
                            className="font-semibold text-slate-600 hover:underline"
                          >
                            {c.isActive ? "Disable" : "Enable"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-white p-5 shadow-card xl:col-span-4">
          {!selectedDetail ? (
            <p className="text-xs text-muted">Select a customer to view saved addresses and activity.</p>
          ) : (
            <div className="space-y-4 text-xs">
              <div>
                <h2 className="text-sm font-bold">{selectedDetail.name}</h2>
                <p className="text-muted">{selectedDetail.email}</p>
                {selectedDetail.phone && <p className="text-muted">{selectedDetail.phone}</p>}
              </div>
              <div className="border-t border-border pt-3">
                <div className="mb-1.5 font-semibold uppercase text-muted">Recent Orders</div>
                {selectedDetail.orders.length === 0 ? (
                  <p className="text-muted">No orders yet.</p>
                ) : (
                  selectedDetail.orders.map((o) => (
                    <div key={o.id} className="flex justify-between py-1">
                      <span className="font-mono">{o.orderNumber}</span>
                      <span>₹{o.total.toLocaleString("en-IN")}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function SettingsPage() {
  const [tab, setTab] = useState("Shipping & COD");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [shippingCharge, setShippingCharge] = useState(80);
  const [freeThreshold, setFreeThreshold] = useState(2000);
  const [dispatchTime, setDispatchTime] = useState("3–5 business days");
  const [codEnabled, setCodEnabled] = useState(true);
  const [codMax, setCodMax] = useState(10000);
  const [supportPhone, setSupportPhone] = useState("");
  const [supportWhatsapp, setSupportWhatsapp] = useState("");
  const [supportEmail, setSupportEmail] = useState("");

  const [categories, setCategories] = useState<Array<{ id: string; name: string; isActive: boolean }>>([]);
  const [newCategory, setNewCategory] = useState("");
  const [admins, setAdmins] = useState<AdminTeamUser[]>([]);
  const [newAdmin, setNewAdmin] = useState({ name: "", email: "", password: "", adminSubRole: "SUPPORT" });

  const loadAll = useCallback(async () => {
    try {
      const [settingsRes, catsRes, adminsRes] = await Promise.all([
        fetchAdminSettings(),
        apiRequest<Array<{ id: string; name: string; isActive: boolean }>>("/admin/categories").then(
          (r) => r.data,
        ),
        fetchAdminTeamUsers(),
      ]);
      setShippingCharge(Number(settingsRes.shipping.defaultShippingCharge ?? 80));
      setFreeThreshold(Number(settingsRes.shipping.freeShippingThreshold ?? 2000));
      setDispatchTime(String(settingsRes.shipping.dispatchTime ?? "3–5 business days"));
      setCodEnabled(settingsRes.cod.enabled !== false);
      setCodMax(Number(settingsRes.cod.maxOrderValue ?? 10000));
      setSupportPhone(String(settingsRes.contact_details.phone ?? ""));
      setSupportWhatsapp(String(settingsRes.contact_details.whatsapp ?? ""));
      setSupportEmail(String(settingsRes.contact_details.supportEmail ?? ""));
      setCategories(catsRes);
      setAdmins(adminsRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load settings");
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveSettings = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateAdminSettings({
        shipping: {
          defaultShippingCharge: shippingCharge,
          freeShippingThreshold: freeThreshold,
          dispatchTime,
        },
        cod: {
          enabled: codEnabled,
          maxOrderValue: codMax,
        },
        contact_details: {
          phone: supportPhone,
          whatsapp: supportWhatsapp,
          supportEmail,
        },
      });
      setNotice("Platform settings saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async () => {
    if (!newCategory.trim()) return;
    await apiRequest("/admin/categories", {
      method: "POST",
      body: JSON.stringify({ name: newCategory.trim(), sortOrder: categories.length + 1 }),
    });
    setNewCategory("");
    await loadAll();
  };

  const handleCreateAdmin = async () => {
    if (!newAdmin.name || !newAdmin.email || newAdmin.password.length < 8) return;
    try {
      await createAdminTeamUser(newAdmin);
      setNewAdmin({ name: "", email: "", password: "", adminSubRole: "SUPPORT" });
      setNotice("Admin team member added.");
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create admin user");
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted">
            Configure MANOC shipping, COD limits, contact channels, categories, and team access.
          </p>
        </div>
        {(tab === "Shipping & COD" || tab === "Contact Details") && (
          <button
            disabled={saving}
            onClick={() => void handleSaveSettings()}
            className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        )}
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

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="h-fit rounded-lg border border-border bg-white p-2 shadow-card">
          {["Shipping & COD", "Contact Details", "Product Categories", "Admin Accounts"].map((item) => (
            <button
              key={item}
              onClick={() => setTab(item)}
              className={`w-full rounded-md px-3 py-2.5 text-left text-xs font-semibold ${
                tab === item ? "bg-primary-soft text-primary" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {item}
            </button>
          ))}
        </nav>

        <div className="rounded-lg border border-border bg-white p-6 shadow-card">
          {tab === "Shipping & COD" && (
            <div className="grid max-w-2xl gap-4 sm:grid-cols-2 text-xs">
              <label className="font-semibold">
                Default shipping charge (₹)
                <input
                  type="number"
                  value={shippingCharge}
                  onChange={(e) => setShippingCharge(Number(e.target.value))}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="font-semibold">
                Free shipping threshold (₹)
                <input
                  type="number"
                  value={freeThreshold}
                  onChange={(e) => setFreeThreshold(Number(e.target.value))}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="font-semibold sm:col-span-2">
                Dispatch estimate
                <input
                  value={dispatchTime}
                  onChange={(e) => setDispatchTime(e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="flex items-center gap-2 pt-2 font-semibold sm:col-span-2">
                <input
                  type="checkbox"
                  checked={codEnabled}
                  onChange={(e) => setCodEnabled(e.target.checked)}
                  className="accent-primary"
                />
                Enable Cash on Delivery (COD) checkout
              </label>
              <label className="font-semibold">
                Maximum COD order value (₹)
                <input
                  type="number"
                  value={codMax}
                  onChange={(e) => setCodMax(Number(e.target.value))}
                  className={`${inputClass} mt-1`}
                />
              </label>
            </div>
          )}

          {tab === "Contact Details" && (
            <div className="grid max-w-2xl gap-4 text-xs">
              <label className="font-semibold">
                Support phone
                <input
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="font-semibold">
                WhatsApp number
                <input
                  value={supportWhatsapp}
                  onChange={(e) => setSupportWhatsapp(e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="font-semibold">
                Support email
                <input
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
            </div>
          )}

          {tab === "Product Categories" && (
            <div className="max-w-xl space-y-3 text-xs">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between rounded border border-border p-3">
                  <span className="font-semibold">{cat.name}</span>
                  <button
                    onClick={() =>
                      void apiRequest(`/admin/categories/${cat.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ isActive: !cat.isActive }),
                      }).then(loadAll)
                    }
                    className={`font-semibold ${cat.isActive ? "text-success" : "text-muted"}`}
                  >
                    {cat.isActive ? "Active" : "Inactive"}
                  </button>
                </div>
              ))}
              <div className="flex gap-2 pt-2">
                <input
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="New category name…"
                  className={inputClass}
                />
                <button
                  onClick={() => void handleAddCategory()}
                  className="h-10 shrink-0 rounded bg-primary px-4 font-semibold text-white"
                >
                  Add
                </button>
              </div>
            </div>
          )}

          {tab === "Admin Accounts" && (
            <div className="space-y-5 text-xs">
              <div className="divide-y divide-border rounded border border-border">
                {admins.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                    <div>
                      <div className="font-semibold">{a.name}</div>
                      <div className="text-muted">
                        {a.email} · {a.adminSubRole}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        void updateAdminTeamUser(a.id, { isActive: !a.isActive }).then(loadAll)
                      }
                      className={`font-semibold ${a.isActive ? "text-success" : "text-danger"}`}
                    >
                      {a.isActive ? "Active" : "Disabled"}
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid gap-3 rounded border border-border bg-slate-50 p-4 sm:grid-cols-2">
                <input
                  value={newAdmin.name}
                  onChange={(e) => setNewAdmin((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Staff full name"
                  className={inputClass}
                />
                <input
                  type="email"
                  value={newAdmin.email}
                  onChange={(e) => setNewAdmin((p) => ({ ...p, email: e.target.value }))}
                  placeholder="staff@manoc.in"
                  className={inputClass}
                />
                <input
                  type="password"
                  value={newAdmin.password}
                  onChange={(e) => setNewAdmin((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Initial password (min 8 chars)"
                  className={inputClass}
                />
                <select
                  value={newAdmin.adminSubRole}
                  onChange={(e) => setNewAdmin((p) => ({ ...p, adminSubRole: e.target.value }))}
                  className={selectClass}
                >
                  {["OWNER", "SALES", "PRODUCTION", "SUPPORT"].map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => void handleCreateAdmin()}
                  className="h-10 rounded bg-slate-900 font-semibold text-white sm:col-span-2"
                >
                  Add team member
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function AuditLogsPage() {
  const [entityType, setEntityType] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AdminAuditLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<AdminAuditLogRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAuditLogs({
        entityType: entityType || undefined,
        search: search || undefined,
        page,
        limit: 30,
      });
      setItems(res.items);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  }, [entityType, search, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Audit Logs</h1>
          <p className="mt-1 text-sm text-muted">
            Read-only immutable ledger of catalog, pricing, enquiry, quotation, order, inventory, and security mutations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search action, entity ID, or actor…"
            className="h-10 w-60 rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary"
          />
          <select
            value={entityType}
            onChange={(e) => {
              setPage(1);
              setEntityType(e.target.value);
            }}
            className="h-10 rounded-md border border-border bg-white px-3 text-xs"
          >
            <option value="">All entities</option>
            {[
              "Product",
              "ProductVariant",
              "Category",
              "Design",
              "Enquiry",
              "Quotation",
              "ArtworkAsset",
              "Order",
              "ProductionJob",
              "Shipment",
              "User",
              "SystemSetting",
            ].map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="rounded-lg border border-border bg-white shadow-card xl:col-span-8">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted">
                      Loading audit logs…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted">
                      No audit logs match this filter.
                    </td>
                  </tr>
                ) : (
                  items.map((log) => (
                    <tr
                      key={log.id}
                      className={selected?.id === log.id ? "bg-indigo-50/70" : "hover:bg-slate-50/70"}
                    >
                      <td className="px-4 py-2.5 text-muted">
                        {new Date(log.createdAt).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-primary">
                        {log.action}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold">{log.entityType}</div>
                        <div className="font-mono text-[10px] text-muted">{log.entityId}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        {log.actorUser ? `${log.actorUser.name} (${log.actorUser.email})` : "System"}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          onClick={() => setSelected(log)}
                          className="font-semibold text-primary hover:underline"
                        >
                          Diff
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted">
            <span>{total} immutable log entries</span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-border px-2.5 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <span>Page {page}</span>
              <button
                disabled={items.length < 30}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-border px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-white p-5 shadow-card xl:col-span-4">
          <h2 className="mb-3 text-sm font-semibold">State Diff Inspector</h2>
          {!selected ? (
            <p className="text-xs text-muted">Select any audit row to inspect redacted before/after snapshots.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-mono font-semibold text-primary">{selected.action}</div>
                <div className="text-muted">
                  {selected.entityType} · {selected.entityId}
                </div>
              </div>
              {Boolean(selected.beforeData) && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold uppercase text-muted">Before</div>
                  <pre className="max-h-48 overflow-auto rounded bg-slate-50 p-2 text-[11px]">
                    {JSON.stringify(selected.beforeData, null, 2)}
                  </pre>
                </div>
              )}
              {Boolean(selected.afterData) && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold uppercase text-muted">After</div>
                  <pre className="max-h-56 overflow-auto rounded bg-slate-50 p-2 text-[11px]">
                    {JSON.stringify(selected.afterData, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
