import { useMemo, useState, type ReactNode } from "react";
import { ConfirmDialog, Pagination } from "./components/ui";

const inputClass =
  "h-10 w-full rounded-md border border-border bg-white px-3 text-xs outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-indigo-100";
const selectClass = `${inputClass} cursor-pointer`;

function Icon({
  name,
  size = 18,
}: {
  name: "search" | "eye" | "arrow" | "note" | "send" | "file" | "check";
  size?: number;
}) {
  const paths = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
    arrow: <path d="m9 18 6-6-6-6" />,
    note: (
      <>
        <path d="M5 3h14v18H5z" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </>
    ),
    send: (
      <>
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
      </>
    ),
    file: (
      <>
        <path d="M6 2h9l4 4v16H6zM14 2v5h5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function PageHeader({
  title,
  subtitle,
  action,
  onBack,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  onBack?: () => void;
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        {onBack && (
          <button
            onClick={onBack}
            className="mb-2 text-xs font-semibold text-primary hover:text-primary-hover"
          >
            ← Back to list
          </button>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function Section({
  title,
  subtitle,
  children,
  action,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-lg border border-border bg-white shadow-card ${className}`}>
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {subtitle && <p className="mt-1 text-[11px] text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Status({ value }: { value: string }) {
  const tone =
    value === "Delivered" || value === "Paid" || value === "Accepted"
      ? "bg-green-50 text-success"
      : value === "Cancelled" || value === "Rejected" || value === "Returned"
        ? "bg-red-50 text-danger"
        : value === "Shipped" || value === "Sent"
          ? "bg-blue-50 text-blue-700"
          : value === "Pending" || value === "Pending confirmation" || value === "Expired"
            ? "bg-amber-50 text-warning"
            : "bg-indigo-50 text-primary";
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${tone}`}
    >
      {value}
    </span>
  );
}

const orders = [
  {
    id: "MN-1048",
    customer: "Coastal Fitness Club",
    date: "12 Jun 2025",
    product: "Classic Cotton T-Shirt × 32",
    quantity: 32,
    amount: "₹15,840",
    method: "UPI",
    payment: "Paid",
    status: "Processing",
  },
  {
    id: "MN-1047",
    customer: "Rakesh Shetty",
    date: "12 Jun 2025",
    product: "Custom Coffee Mug × 12",
    quantity: 12,
    amount: "₹3,588",
    method: "COD",
    payment: "Pending",
    status: "Pending confirmation",
  },
  {
    id: "MN-1046",
    customer: "St. Mary’s College",
    date: "11 Jun 2025",
    product: "Oversized T-Shirt × 80",
    quantity: 80,
    amount: "₹35,200",
    method: "Bank transfer",
    payment: "Paid",
    status: "Shipped",
  },
  {
    id: "MN-1045",
    customer: "Ananya Rao",
    date: "10 Jun 2025",
    product: "Custom Mouse Pad × 6",
    quantity: 6,
    amount: "₹1,794",
    method: "UPI",
    payment: "Paid",
    status: "Delivered",
  },
  {
    id: "MN-1044",
    customer: "Pranav Stores",
    date: "9 Jun 2025",
    product: "Regular Fit T-Shirt × 24",
    quantity: 24,
    amount: "₹10,776",
    method: "Card",
    payment: "Paid",
    status: "Confirmed",
  },
  {
    id: "MN-1043",
    customer: "Harsha Kini",
    date: "8 Jun 2025",
    product: "Custom Printed Pants × 2",
    quantity: 2,
    amount: "₹1,798",
    method: "UPI",
    payment: "Refunded",
    status: "Returned",
  },
  {
    id: "MN-1042",
    customer: "Navya Events",
    date: "7 Jun 2025",
    product: "Classic Cotton T-Shirt × 45",
    quantity: 45,
    amount: "₹19,755",
    method: "Bank transfer",
    payment: "Refunded",
    status: "Cancelled",
  },
];

const orderFilters = [
  "All orders",
  "Pending confirmation",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
];

export function OrdersPage({ onView }: { onView: () => void }) {
  const [filter, setFilter] = useState("All orders");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 4;
  const filtered = useMemo(
    () =>
      orders.filter(
        (order) =>
          (filter === "All orders" || order.status === filter) &&
          `${order.id} ${order.customer} ${order.product}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [filter, query],
  );
  const visibleOrders = filtered.slice((page - 1) * pageSize, page * pageSize);
  return (
    <>
      <PageHeader
        title="Orders"
        subtitle="Track and manage customer orders from confirmation to delivery."
        action={
          <button className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover">
            Create order
          </button>
        }
      />
      <div className="mb-5 overflow-x-auto">
        <div className="flex min-w-max gap-1 rounded-lg border border-border bg-white p-1.5 shadow-card">
          {orderFilters.map((item) => (
            <button
              key={item}
              onClick={() => {
                setFilter(item);
                setPage(1);
              }}
              className={`rounded-md px-3 py-2 text-[11px] font-semibold ${filter === item ? "bg-primary text-white" : "text-slate-500 hover:bg-slate-50"}`}
            >
              {item}
              <span className={`ml-1.5 ${filter === item ? "text-indigo-200" : "text-slate-400"}`}>
                {item === "All orders"
                  ? orders.length
                  : orders.filter((order) => order.status === item).length}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-white shadow-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <Icon name="search" size={16} />
            </span>
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              className={`${inputClass} pl-9`}
              placeholder="Search orders or customers..."
            />
          </div>
          <div className="ml-auto text-xs text-muted">{filtered.length} orders</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1120px] text-left">
            <thead className="border-b border-border bg-slate-50">
              <tr>
                {[
                  "Order ID",
                  "Customer",
                  "Order date",
                  "Product summary",
                  "Qty.",
                  "Total amount",
                  "Payment method",
                  "Payment status",
                  "Order status",
                  "",
                ].map((head) => (
                  <th
                    key={head}
                    className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleOrders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 text-xs font-semibold text-primary">#{order.id}</td>
                  <td className="px-4 py-3.5 text-xs font-medium">{order.customer}</td>
                  <td className="px-4 py-3.5 text-xs text-muted">{order.date}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">{order.product}</td>
                  <td className="px-4 py-3.5 text-xs">{order.quantity}</td>
                  <td className="px-4 py-3.5 text-xs font-semibold">{order.amount}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">{order.method}</td>
                  <td className="px-4 py-3.5">
                    <Status value={order.payment} />
                  </td>
                  <td className="px-4 py-3.5">
                    <Status value={order.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      onClick={onView}
                      aria-label={`View order ${order.id}`}
                      className="text-slate-400 hover:text-primary"
                    >
                      <Icon name="eye" size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="py-16 text-center text-sm text-muted">No orders match this filter.</div>
        )}
        <Pagination
          page={page}
          totalItems={filtered.length}
          pageSize={pageSize}
          onChange={setPage}
        />
      </div>
    </>
  );
}

function ProductThumb({ large = false }: { large?: boolean }) {
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-md bg-indigo-50 text-primary ${large ? "h-52 w-full" : "size-14"}`}
    >
      <svg width={large ? 120 : 38} height={large ? 135 : 42} viewBox="0 0 120 135">
        <path
          d="M38 15 10 32l11 25 14-6v72h50V51l14 6 11-25-28-17c-4 9-11 14-22 14S42 24 38 15Z"
          fill="currentColor"
          opacity=".78"
        />
        <rect x="47" y="45" width="27" height="37" rx="2" fill="white" opacity=".9" />
        <path d="m51 69 8-9 6 6 5-6" stroke="#4f46e5" strokeWidth="3" fill="none" />
      </svg>
    </div>
  );
}

export function OrderDetailPage({ onBack }: { onBack: () => void }) {
  const [orderStatus, setOrderStatus] = useState("Processing");
  const [savedStatus, setSavedStatus] = useState("Processing");
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [note, setNote] = useState("");
  const [notes, setNotes] = useState([
    "Artwork colour confirmed with customer — Ashwin, 12 Jun 11:40 AM",
  ]);
  const timeline = ["Order placed", "Confirmed", "Processing", "Shipped", "Delivered"];
  const progress = timeline.indexOf(savedStatus);
  return (
    <>
      <PageHeader
        title="Order #MN-1048"
        subtitle="Placed on 12 June 2025 at 10:24 AM"
        onBack={onBack}
        action={
          <div className="flex gap-2">
            <select
              value={orderStatus}
              onChange={(event) => setOrderStatus(event.target.value)}
              className="h-10 rounded-md border border-border bg-white px-3 text-xs font-semibold text-slate-600 outline-none"
            >
              <option>Pending confirmation</option>
              <option>Confirmed</option>
              <option>Processing</option>
              <option>Shipped</option>
              <option>Delivered</option>
              <option>Cancelled</option>
              <option>Returned</option>
            </select>
            <button
              onClick={() => setConfirmStatus(true)}
              className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white"
            >
              Update status
            </button>
          </div>
        }
      />
      <div className="mb-6 rounded-lg border border-border bg-white px-5 py-5 shadow-card">
        <div className="flex min-w-[620px] items-start overflow-x-auto">
          {timeline.map((item, index) => (
            <div key={item} className="relative flex flex-1 flex-col items-center">
              <div
                className={`relative z-10 grid size-7 place-items-center rounded-full border-2 text-[10px] font-bold ${index <= progress ? "border-primary bg-primary text-white" : "border-slate-200 bg-white text-slate-400"}`}
              >
                {index < progress ? <Icon name="check" size={14} /> : index + 1}
              </div>
              {index < timeline.length - 1 && (
                <div
                  className={`absolute left-1/2 top-3 h-0.5 w-full ${index < progress ? "bg-primary" : "bg-slate-200"}`}
                />
              )}
              <div
                className={`mt-2 text-[10px] font-semibold ${index <= progress ? "text-slate-700" : "text-slate-400"}`}
              >
                {item}
              </div>
              <div className="mt-1 text-[9px] text-muted">
                {index <= progress
                  ? (["12 Jun, 10:24", "12 Jun, 10:45", "12 Jun, 2:10 PM"][index] ?? "—")
                  : "Pending"}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.45fr_0.75fr]">
        <div className="space-y-6">
          <Section title="Order items" subtitle="1 product · 32 total units">
            <div className="flex gap-4">
              <ProductThumb />
              <div className="min-w-0 flex-1">
                <div className="flex flex-col justify-between gap-3 sm:flex-row">
                  <div>
                    <div className="text-sm font-semibold">Classic Cotton T-Shirt</div>
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-muted">
                      <span>
                        Colour: <b className="text-slate-600">Black</b>
                      </span>
                      <span>
                        Material: <b className="text-slate-600">180 GSM Cotton</b>
                      </span>
                      <span>
                        Size: <b className="text-slate-600">M</b>
                      </span>
                    </div>
                    <div className="mt-2 text-[11px] text-muted">SKU: MAN-TS-BLK-M-180</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold">₹15,840</div>
                    <div className="mt-1 text-[10px] text-muted">32 × ₹495</div>
                  </div>
                </div>
              </div>
            </div>
          </Section>
          <Section title="Customization details" subtitle="Approved production specification">
            <div className="grid gap-5 lg:grid-cols-[180px_1fr]">
              <div>
                <ProductThumb large />
                <div className="mt-2 text-center text-[10px] text-muted">Final product preview</div>
              </div>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Info label="Selected artwork" value="Coastal Lines" />
                  <Info label="Print position" value="Front centre" />
                  <Info label="Print size" value="Large" />
                  <Info label="Print method" value="DTF — Cotton standard" />
                </div>
                <div>
                  <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
                    Artwork preview
                  </div>
                  <div className="flex items-center gap-3 rounded-md border border-border p-3">
                    <div className="grid size-14 place-items-center rounded bg-gradient-to-br from-indigo-200 to-blue-100">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-800">
                        Coastal
                      </span>
                    </div>
                    <div className="flex-1">
                      <div className="text-xs font-semibold">coastal-lines-final.png</div>
                      <div className="mt-1 text-[10px] text-muted">
                        300 DPI · Transparent PNG · 8.4 MB
                      </div>
                    </div>
                    <button className="text-xs font-semibold text-primary">Preview</button>
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
                    Customer-uploaded files
                  </div>
                  <div className="flex items-center gap-3 rounded-md border border-border p-3">
                    <span className="text-slate-400">
                      <Icon name="file" />
                    </span>
                    <div className="flex-1 text-xs font-medium">placement-reference.pdf</div>
                    <button className="text-xs font-semibold text-primary">Download</button>
                  </div>
                </div>
              </div>
            </div>
          </Section>
          <Section title="Internal notes" subtitle="Only visible to MANOC staff">
            <div className="space-y-3">
              {notes.map((item) => (
                <div
                  key={item}
                  className="rounded-md bg-slate-50 p-3 text-xs leading-5 text-slate-600"
                >
                  {item}
                </div>
              ))}
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="min-h-20 w-full rounded-md border border-border p-3 text-xs outline-none focus:border-primary"
                placeholder="Add a production, delivery or customer note..."
              />
              <div className="text-right">
                <button
                  onClick={() => {
                    if (note.trim()) setNotes([...notes, `${note} — Ashwin, just now`]);
                    setNote("");
                  }}
                  className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs font-semibold text-slate-600"
                >
                  <Icon name="note" size={15} />
                  Add note
                </button>
              </div>
            </div>
          </Section>
        </div>
        <div className="space-y-6">
          <Section title="Customer information">
            <div className="space-y-4">
              <Info label="Name" value="Rahul Poojary" />
              <Info label="Phone" value="+91 98765 43210" />
              <Info label="Email" value="rahul.poojary@example.com" />
              <Info
                label="Shipping address"
                value="4-92, Coastal Residency, NH 66, Brahmavara, Udupi, Karnataka 576213"
              />
            </div>
          </Section>
          <Section title="Payment">
            <div className="space-y-3">
              <Row label="Payment method" value="UPI" />
              <Row label="Payment status" value={<Status value="Paid" />} />
              <Row label="Items subtotal" value="₹15,840" />
              <Row label="Shipping charge" value="₹0" />
              <div className="border-t border-border pt-3">
                <Row label="Total amount" value={<b className="text-base">₹15,840</b>} />
              </div>
            </div>
          </Section>
          <Section title="Delivery">
            <div className="space-y-3 text-xs">
              <Row label="Shipping method" value="Local courier" />
              <Row label="Expected dispatch" value="14 Jun 2025" />
              <Row label="Tracking ID" value="Not assigned" />
            </div>
          </Section>
        </div>
      </div>
      <ConfirmDialog
        open={confirmStatus}
        title="Update customer-facing order status?"
        description={`Change order #MN-1048 from ${savedStatus} to ${orderStatus}. This status is visible to the customer.`}
        confirmLabel="Update order"
        onClose={() => setConfirmStatus(false)}
        onConfirm={() => setSavedStatus(orderStatus)}
      />
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-xs font-medium leading-5 text-slate-700">{value}</div>
    </div>
  );
}
function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 text-xs">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium text-slate-700">{value}</span>
    </div>
  );
}

const enquiryData = [
  {
    id: "ENQ-0291",
    customer: "Nisha Pai",
    product: "Oversized T-Shirt",
    quantity: 25,
    date: "12 Jun 2025",
    status: "New",
    admin: "Unassigned",
  },
  {
    id: "ENQ-0290",
    customer: "Udupi Riders Club",
    product: "Classic Cotton T-Shirt",
    quantity: 60,
    date: "12 Jun 2025",
    status: "Under review",
    admin: "Ashwin S.",
  },
  {
    id: "ENQ-0289",
    customer: "Karthik Bhat",
    product: "Custom Coffee Mug",
    quantity: 18,
    date: "11 Jun 2025",
    status: "Quotation sent",
    admin: "Megha P.",
  },
  {
    id: "ENQ-0288",
    customer: "Coastal Dance Crew",
    product: "Custom Printed Pants",
    quantity: 14,
    date: "10 Jun 2025",
    status: "Accepted",
    admin: "Ashwin S.",
  },
  {
    id: "ENQ-0287",
    customer: "Aditi Kamath",
    product: "Regular Fit T-Shirt",
    quantity: 8,
    date: "9 Jun 2025",
    status: "Rejected",
    admin: "Megha P.",
  },
];

export function EnquiriesPage({ onView }: { onView: () => void }) {
  const [filter, setFilter] = useState("All enquiries");
  const filters = [
    "All enquiries",
    "New",
    "Under review",
    "Quotation sent",
    "Accepted",
    "Rejected",
  ];
  const filtered = enquiryData.filter(
    (item) => filter === "All enquiries" || item.status === filter,
  );
  return (
    <>
      <PageHeader
        title="Enquiries"
        subtitle="Review custom artwork requests and prepare customer quotations."
      />
      <div className="mb-5 overflow-x-auto">
        <div className="flex min-w-max gap-1 rounded-lg border border-border bg-white p-1.5 shadow-card">
          {filters.map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`rounded-md px-3 py-2 text-[11px] font-semibold ${filter === item ? "bg-primary text-white" : "text-slate-500 hover:bg-slate-50"}`}
            >
              {item}
              <span className="ml-1.5 opacity-70">
                {item === "All enquiries"
                  ? enquiryData.length
                  : enquiryData.filter((data) => data.status === item).length}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-white shadow-card">
        <div className="flex items-center border-b border-border p-4">
          <div className="relative max-w-sm flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <Icon name="search" size={16} />
            </span>
            <input className={`${inputClass} pl-9`} placeholder="Search enquiries..." />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-slate-50">
              <tr>
                {[
                  "Enquiry ID",
                  "Customer",
                  "Product",
                  "Quantity",
                  "Submitted date",
                  "Status",
                  "Assigned admin",
                  "",
                ].map((head) => (
                  <th
                    key={head}
                    className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4 text-xs font-semibold text-primary">#{item.id}</td>
                  <td className="px-5 py-4 text-xs font-medium">{item.customer}</td>
                  <td className="px-5 py-4 text-xs text-slate-600">{item.product}</td>
                  <td className="px-5 py-4 text-xs">{item.quantity}</td>
                  <td className="px-5 py-4 text-xs text-muted">{item.date}</td>
                  <td className="px-5 py-4">
                    <Status value={item.status === "Quotation sent" ? "Sent" : item.status} />
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-600">{item.admin}</td>
                  <td className="px-5 py-4">
                    <button
                      onClick={onView}
                      className="flex items-center gap-1 text-xs font-semibold text-primary"
                    >
                      View <Icon name="arrow" size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function EnquiryDetailPage({ onBack }: { onBack: () => void }) {
  const [quoteStatus, setQuoteStatus] = useState("Draft");
  const [items, setItems] = useState([
    { label: "25 × Oversized T-Shirt", amount: 13725 },
    { label: "Large DTF front print", amount: 3000 },
    { label: "Artwork preparation", amount: 750 },
  ]);
  const [shipping, setShipping] = useState(450);
  const total = items.reduce((sum, item) => sum + item.amount, 0) + shipping;
  return (
    <>
      <PageHeader
        title="Enquiry #ENQ-0291"
        subtitle="Submitted 12 June 2025 at 10:40 AM"
        onBack={onBack}
        action={
          <div className="flex items-center gap-2">
            <Status value={quoteStatus} />
            <select className="h-10 rounded-md border border-border bg-white px-3 text-xs font-semibold text-slate-600">
              <option>Assign to Ashwin S.</option>
              <option>Assign to Megha P.</option>
            </select>
          </div>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1.25fr_0.85fr]">
        <div className="space-y-6">
          <Section title="Customer and request">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Info label="Customer" value="Nisha Pai" />
              <Info label="Phone" value="+91 99887 76655" />
              <Info label="Email" value="nisha.pai@example.com" />
              <Info label="Requested product" value="Oversized T-Shirt" />
              <Info label="Colour" value="Black" />
              <Info label="Material" value="220 GSM Cotton" />
            </div>
            <div className="mt-5 border-t border-border pt-5">
              <div className="mb-3 text-[10px] font-semibold uppercase tracking-wide text-muted">
                Size-wise quantity
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  ["S", 3],
                  ["M", 7],
                  ["L", 8],
                  ["XL", 5],
                  ["XXL", 2],
                ].map(([size, qty]) => (
                  <div key={size} className="rounded-md border border-border px-3 py-2 text-xs">
                    <b>{size}</b>
                    <span className="ml-3 text-muted">{qty} pcs</span>
                  </div>
                ))}
              </div>
            </div>
          </Section>
          <Section title="Uploaded artwork" subtitle="Review file quality and requested placement">
            <div className="grid gap-5 md:grid-cols-[220px_1fr]">
              <div className="grid aspect-square place-items-center rounded-md bg-gradient-to-br from-cyan-100 to-indigo-200">
                <div className="text-center">
                  <div className="text-lg font-black uppercase tracking-[0.2em] text-indigo-900">
                    Karavali
                  </div>
                  <div className="mx-auto mt-3 h-1 w-20 bg-indigo-700/50" />
                  <div className="mt-2 text-[10px] font-semibold uppercase tracking-widest text-indigo-700">
                    Riders
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-md border border-border p-3">
                  <Icon name="file" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold">karavali-riders-final.ai</div>
                    <div className="mt-1 text-[10px] text-muted">Adobe Illustrator · 12.8 MB</div>
                  </div>
                  <button className="text-xs font-semibold text-primary">Download</button>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Info label="Print position" value="Front centre" />
                  <Info label="Requested print size" value="Large" />
                  <Info label="Number of designs" value="1" />
                  <Info label="Artwork review" value="Pending verification" />
                </div>
                <button className="w-full rounded-md border border-primary py-2 text-xs font-semibold text-primary">
                  Open full artwork preview
                </button>
              </div>
            </div>
          </Section>
          <Section title="Customization details">
            <p className="text-xs leading-6 text-slate-600">
              Customer requests the supplied artwork on the front centre, approximately A3-size.
              White ink underbase is required on black fabric. Please maintain the artwork
              proportions and share a final mockup before production.
            </p>
          </Section>
          <Section title="Conversation history" subtitle="Customer and MANOC messages">
            <div className="space-y-4">
              <div className="mr-10 rounded-md bg-slate-50 p-3">
                <div className="flex justify-between text-[10px]">
                  <b>Nisha Pai</b>
                  <span className="text-muted">12 Jun, 10:40 AM</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-600">
                  We need these for our riders' meet next month. Can you confirm whether the fine
                  lines will print clearly?
                </p>
              </div>
              <div className="ml-10 rounded-md bg-primary-soft p-3">
                <div className="flex justify-between text-[10px]">
                  <b className="text-primary">Ashwin · MANOC</b>
                  <span className="text-muted">12 Jun, 11:15 AM</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-600">
                  Thanks, Nisha. We’re reviewing the artwork and will include any preparation needed
                  in the quotation.
                </p>
              </div>
              <div className="flex gap-2">
                <input className={inputClass} placeholder="Write a reply..." />
                <button className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-white">
                  <Icon name="send" size={16} />
                </button>
              </div>
            </div>
          </Section>
        </div>
        <div>
          <Section
            title="Quotation"
            subtitle="Prepare and send a clear price proposal"
            className="xl:sticky xl:top-24"
            action={<Status value={quoteStatus} />}
          >
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold">Price breakdown</span>
                <div className="space-y-2">
                  {items.map((item, index) => (
                    <div key={index} className="flex gap-2">
                      <input
                        value={item.label}
                        onChange={(event) =>
                          setItems(
                            items.map((current, itemIndex) =>
                              itemIndex === index
                                ? { ...current, label: event.target.value }
                                : current,
                            ),
                          )
                        }
                        className={`${inputClass} flex-1`}
                      />
                      <div className="flex h-10 w-28 items-center rounded-md border border-border px-2 text-xs">
                        <span className="text-muted">₹</span>
                        <input
                          value={item.amount}
                          onChange={(event) =>
                            setItems(
                              items.map((current, itemIndex) =>
                                itemIndex === index
                                  ? { ...current, amount: Number(event.target.value) }
                                  : current,
                              ),
                            )
                          }
                          className="min-w-0 flex-1 pl-1 outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </label>
              <button
                onClick={() => setItems([...items, { label: "Additional charge", amount: 0 }])}
                className="text-[11px] font-semibold text-primary"
              >
                + Add breakdown item
              </button>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold">Shipping charges</span>
                <div className="flex h-10 items-center rounded-md border border-border px-3 text-xs">
                  <span className="text-muted">₹</span>
                  <input
                    value={shipping}
                    onChange={(event) => setShipping(Number(event.target.value))}
                    className="min-w-0 flex-1 pl-1 outline-none"
                  />
                </div>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold">
                  Quotation expiry date
                </span>
                <input type="date" className={inputClass} defaultValue="2025-06-19" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold">Notes for customer</span>
                <textarea
                  className="min-h-20 w-full rounded-md border border-border p-3 text-xs outline-none focus:border-primary"
                  defaultValue="Price includes artwork preparation and one digital mockup approval. Production begins after payment confirmation."
                />
              </label>
              <div className="rounded-md bg-slate-50 p-4">
                <Row
                  label="Items and printing"
                  value={`₹${items.reduce((sum, item) => sum + item.amount, 0).toLocaleString("en-IN")}`}
                />
                <div className="mt-2">
                  <Row label="Shipping" value={`₹${shipping.toLocaleString("en-IN")}`} />
                </div>
                <div className="mt-3 border-t border-border pt-3">
                  <Row
                    label="Total quotation"
                    value={<b className="text-lg">₹{total.toLocaleString("en-IN")}</b>}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setQuoteStatus("Draft")}
                  className="rounded-md border border-border py-2.5 text-xs font-semibold text-slate-600"
                >
                  Save draft
                </button>
                <button
                  onClick={() => setQuoteStatus("Sent")}
                  className="flex items-center justify-center gap-2 rounded-md bg-primary py-2.5 text-xs font-semibold text-white"
                >
                  <Icon name="send" size={14} />
                  Send quotation
                </button>
              </div>
              <div className="border-t border-border pt-4">
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
                  Quotation lifecycle
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["Draft", "Sent", "Accepted", "Rejected", "Expired"].map((item) => (
                    <button
                      key={item}
                      onClick={() => setQuoteStatus(item)}
                      className={`rounded-full border px-2 py-1 text-[9px] font-semibold ${quoteStatus === item ? "border-primary bg-primary-soft text-primary" : "border-border text-slate-400"}`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Section>
        </div>
      </div>
    </>
  );
}
