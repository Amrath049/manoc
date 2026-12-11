import { useEffect, useState, type ReactNode } from "react";
import { ConfirmDialog } from "./components/ui";
import { ApiError, apiRequest } from "./lib/api";

const input =
  "h-10 w-full rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100";
const select = `${input} cursor-pointer`;

function Icon({ name, size = 17 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 11a8 8 0 1 0-2.3 5.7" />
        <path d="M20 4v7h-7" />
      </>
    ),
    clip: (
      <path d="m21 12-8.5 8.5A6 6 0 0 1 4 12l9.5-9.5a4 4 0 0 1 5.5 5.7l-9.5 9.3a2 2 0 0 1-2.8-2.8l8.8-8.8" />
    ),
    send: (
      <>
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    plus: <path d="M12 5v14M5 12h14" />,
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

function Header({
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
          <button onClick={onBack} className="mb-2 text-xs font-semibold text-primary">
            ← Back to production
          </button>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-lg border border-border bg-white shadow-card ${className}`}>
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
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
function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[9px] text-muted">{hint}</span>}
    </label>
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
function Summary({
  label,
  value,
  note,
  danger,
}: {
  label: string;
  value: string;
  note: string;
  danger?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-white p-5 shadow-card">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-2 text-2xl font-bold ${danger ? "text-danger" : ""}`}>{value}</div>
      <div className="mt-2 text-[10px] text-muted">{note}</div>
    </div>
  );
}

const conversations = [
  ["Nisha Pai", "NP", "Can you confirm if the artwork is print-ready?", "10:42 AM", 2],
  ["Coastal Fitness Club", "CF", "The mockup looks good. Please proceed.", "9:18 AM", 0],
  ["Rakesh Shetty", "RS", "When will my mugs be dispatched?", "Yesterday", 1],
  ["Udupi Riders Club", "UR", "Thank you for the quotation.", "Yesterday", 0],
  ["Ananya Rao", "AR", "Received the mouse pads. They look great!", "Mon", 0],
] as const;

export function MessagesPage() {
  const [selected, setSelected] = useState(0);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [updated, setUpdated] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setUpdated(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);
  const refresh = () => {
    setRefreshing(true);
    window.setTimeout(() => {
      setUpdated(new Date());
      setRefreshing(false);
    }, 450);
  };
  const send = () => {
    if (message.trim()) setSent([...sent, message.trim()]);
    setMessage("");
  };
  const active = conversations[selected];
  return (
    <>
      <Header
        title="Messages"
        subtitle="Manage customer conversations for orders, artwork and quotations."
      />
      <div className="grid min-h-[680px] overflow-hidden rounded-lg border border-border bg-white shadow-card lg:grid-cols-[330px_1fr]">
        <aside className="border-b border-border lg:border-b-0 lg:border-r">
          <div className="border-b border-border p-4">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                <Icon name="search" />
              </span>
              <input className={`${input} pl-9`} placeholder="Search conversations..." />
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto lg:max-h-[615px]">
            {conversations.map((item, index) => (
              <button
                key={item[0]}
                onClick={() => setSelected(index)}
                className={`flex w-full gap-3 border-b border-slate-100 px-4 py-4 text-left ${selected === index ? "bg-primary-soft" : "hover:bg-slate-50"}`}
              >
                <div className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-200 text-[10px] font-bold">
                  {item[1]}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2">
                    <span className="truncate text-xs font-semibold">{item[0]}</span>
                    <span className="text-[9px] text-muted">{item[3]}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="truncate text-[11px] text-muted">{item[2]}</span>
                    {item[4] > 0 && (
                      <span className="grid size-4 shrink-0 place-items-center rounded-full bg-primary text-[8px] font-bold text-white">
                        {item[4]}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </aside>
        <div className="flex min-h-[560px] flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <div className="flex items-center gap-3">
              <div className="grid size-9 place-items-center rounded-full bg-slate-800 text-[10px] font-bold text-white">
                {active[1]}
              </div>
              <div>
                <div className="text-xs font-semibold">{active[0]}</div>
                <div className="mt-0.5 text-[10px] text-muted">Customer · Active today</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-[9px] text-muted sm:block">
                {refreshing
                  ? "Checking…"
                  : `Updated ${updated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}{" "}
                · polls every 30s
              </span>
              <button
                onClick={refresh}
                className={`grid size-8 place-items-center rounded-md border border-border text-slate-500 ${refreshing ? "animate-spin" : ""}`}
              >
                <Icon name="refresh" />
              </button>
            </div>
          </div>
          <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/60 p-5">
            <div className="text-center text-[9px] text-slate-400">TODAY</div>
            <Bubble sender={active[0]} time="10:38 AM">
              Hi, I uploaded the revised artwork. Can you confirm if the fine lines are suitable for
              DTF printing?
            </Bubble>
            <Bubble sender="You" time="10:40 AM" mine>
              Thanks. We received the file and our artwork team is checking it now.
            </Bubble>
            <div className="max-w-md rounded-lg border border-border bg-white p-3">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded bg-indigo-50 text-primary">
                  <Icon name="clip" />
                </div>
                <div>
                  <div className="text-xs font-semibold">artwork-revised.ai</div>
                  <div className="mt-1 text-[9px] text-muted">Adobe Illustrator · 13.2 MB</div>
                </div>
              </div>
            </div>
            <Bubble sender={active[0]} time="10:42 AM">
              Can you confirm if the artwork is print-ready?
            </Bubble>
            {sent.map((item, index) => (
              <Bubble key={index} sender="You" time="Just now" mine>
                {item}
              </Bubble>
            ))}
          </div>
          <div className="border-t border-border p-4">
            <div className="flex items-end gap-2">
              <button className="grid size-10 shrink-0 place-items-center rounded-md border border-border text-slate-500">
                <Icon name="clip" />
              </button>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                className="min-h-10 flex-1 resize-none rounded-md border border-border px-3 py-2.5 text-xs outline-none focus:border-primary"
                placeholder="Type a message..."
              />
              <button
                onClick={send}
                className="flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-white"
              >
                <Icon name="send" />
                Send
              </button>
            </div>
            <div className="mt-2 text-[9px] text-muted">
              Messages refresh periodically. Manual refresh is also available.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
function Bubble({
  children,
  sender,
  time,
  mine,
}: {
  children: ReactNode;
  sender: string;
  time: string;
  mine?: boolean;
}) {
  return (
    <div className={`max-w-md ${mine ? "ml-auto" : ""}`}>
      <div
        className={`rounded-lg px-4 py-3 text-xs leading-5 ${mine ? "bg-primary text-white" : "border border-border bg-white text-slate-700"}`}
      >
        {children}
      </div>
      <div className={`mt-1 text-[9px] text-muted ${mine ? "text-right" : ""}`}>
        {sender} · {time}
      </div>
    </div>
  );
}

const stock = [
  ["Classic Cotton T-Shirt", "Black / Cotton / M", "MAN-TS-BLK-M-180", 42, 12, 15],
  ["Classic Cotton T-Shirt", "White / Cotton / L", "MAN-TS-WHT-L-180", 8, 6, 12],
  ["Oversized T-Shirt", "Navy / Heavy Cotton / XL", "MAN-OS-NVY-XL-220", 5, 5, 10],
  ["Regular Fit T-Shirt", "Maroon / Cotton / S", "MAN-RF-MRN-S-180", 24, 3, 10],
  ["Custom Printed Pants", "Black / Cotton Blend / L", "MAN-PT-BLK-L-CB", 14, 2, 8],
  ["Custom Coffee Mug", "White / 325 ml", "MAN-MUG-WHT-325", 68, 18, 20],
] as const;
export function InventoryPage() {
  const [adjust, setAdjust] = useState<number | null>(null);
  const [mode, setMode] = useState("Add stock");
  return (
    <>
      <Header
        title="Inventory"
        subtitle="Track stock at the product variant level."
        action={
          <button className="h-10 rounded-md border border-border bg-white px-4 text-xs font-semibold">
            Export inventory
          </button>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Summary label="Available units" value="161" note="Across 46 active variants" />
        <Summary label="Reserved units" value="46" note="Allocated to open orders" />
        <Summary label="Low-stock variants" value="2" note="Require replenishment" danger />
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-white shadow-card">
        <div className="flex gap-3 border-b border-border p-4">
          <div className="relative max-w-sm flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <Icon name="search" />
            </span>
            <input className={`${input} pl-9`} placeholder="Search product, variant or SKU..." />
          </div>
          <select className="rounded-md border border-border px-3 text-xs">
            <option>All stock levels</option>
            <option>Low stock</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead className="bg-slate-50">
              <tr>
                {["Product", "Variant", "SKU", "Available", "Reserved", "Stock level", ""].map(
                  (head) => (
                    <th
                      key={head}
                      className="px-5 py-3 text-[10px] font-semibold uppercase text-muted"
                    >
                      {head}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stock.map((row, index) => {
                const low = row[3] <= row[5];
                return (
                  <tr key={row[2]}>
                    <td className="px-5 py-4 text-xs font-semibold">{row[0]}</td>
                    <td className="px-5 py-4 text-xs text-slate-600">{row[1]}</td>
                    <td className="px-5 py-4 font-mono text-[10px] text-muted">{row[2]}</td>
                    <td className="px-5 py-4 text-sm font-bold">{row[3]}</td>
                    <td className="px-5 py-4 text-xs">{row[4]}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2 py-1 text-[10px] font-semibold ${low ? "bg-red-50 text-danger" : "bg-green-50 text-success"}`}
                      >
                        {low ? "Low stock" : "In stock"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => setAdjust(index)}
                        className="flex items-center gap-1 text-xs font-semibold text-primary"
                      >
                        <Icon name="edit" size={14} />
                        Adjust
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {adjust !== null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 p-4">
          <div className="w-full max-w-md rounded-lg bg-white shadow-popover">
            <div className="flex justify-between border-b border-border p-5">
              <div>
                <h2 className="text-sm font-semibold">Adjust stock</h2>
                <p className="mt-1 text-[10px] text-muted">
                  {stock[adjust][0]} · {stock[adjust][1]}
                </p>
              </div>
              <button onClick={() => setAdjust(null)}>×</button>
            </div>
            <div className="space-y-4 p-5">
              <div className="rounded-md bg-slate-50 p-3 text-xs">
                Current available <b className="float-right">{stock[adjust][3]}</b>
              </div>
              <Field label="Adjustment type">
                <div className="grid grid-cols-2 gap-2">
                  {["Add stock", "Reduce stock"].map((item) => (
                    <button
                      key={item}
                      onClick={() => setMode(item)}
                      className={`rounded-md border py-2.5 text-xs font-semibold ${mode === item ? "border-primary bg-primary-soft text-primary" : "border-border"}`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Quantity">
                <input type="number" className={input} defaultValue="10" />
              </Field>
              <Field label="Reason">
                <select className={select}>
                  <option>{mode === "Add stock" ? "New stock received" : "Damaged stock"}</option>
                  <option>Stock count correction</option>
                  <option>Production use</option>
                </select>
              </Field>
              <Field label="Internal note">
                <textarea className="min-h-20 w-full rounded-md border border-border p-3 text-xs" />
              </Field>
            </div>
            <div className="flex justify-end gap-2 border-t border-border p-4">
              <button
                onClick={() => setAdjust(null)}
                className="rounded-md border border-border px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => setAdjust(null)}
                className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white"
              >
                Record adjustment
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const stages = [
  "Artwork Verification",
  "Print Preparation",
  "Printing In Progress",
  "Heat Pressing / Finishing",
  "Quality Check",
  "Packed and Ready to Ship",
];
const jobs = [
  ["MN-1052", "Udupi Riders Club", "Classic T-Shirt", 60, "13 Jun", stages[0]],
  ["MN-1051", "Navya Events", "Oversized T-Shirt", 35, "13 Jun", stages[0]],
  ["MN-1050", "Pranav Stores", "Coffee Mug", 24, "12 Jun", stages[1]],
  ["MN-1048", "Coastal Fitness Club", "Classic T-Shirt", 32, "12 Jun", stages[2]],
  ["MN-1047", "Rakesh Shetty", "Coffee Mug", 12, "12 Jun", stages[3]],
  ["MN-1046", "St. Mary’s College", "Oversized T-Shirt", 80, "11 Jun", stages[4]],
  ["MN-1045", "Ananya Rao", "Mouse Pad", 6, "10 Jun", stages[5]],
] as const;
export function ProductionPage({ onView }: { onView: () => void }) {
  return (
    <>
      <Header
        title="Production"
        subtitle="Manage internal production stages independently from customer order status."
        action={
          <div className="rounded-md border border-border bg-white px-3 py-2 text-[10px] text-muted">
            <span className="mr-2 inline-block size-2 rounded-full bg-success" />
            Board updated just now
          </div>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Summary label="Active production jobs" value="7" note="132 total items in progress" />
        <Summary label="Due today" value="3" note="2 high-priority jobs" danger />
        <Summary label="Ready to ship" value="1" note="Quality check completed" />
      </div>
      <div className="overflow-x-auto pb-4">
        <div className="grid min-w-[1740px] grid-cols-6 gap-4">
          {stages.map((stage, i) => {
            const list = jobs.filter((job) => job[5] === stage);
            return (
              <div key={stage} className="rounded-lg bg-slate-100/70 p-3">
                <div className="mb-3 flex justify-between">
                  <div>
                    <div className="text-xs font-semibold">{stage}</div>
                    <div className="mt-1 text-[9px] text-muted">Stage {i + 1} of 6</div>
                  </div>
                  <span className="grid size-6 place-items-center rounded bg-white text-[10px] font-bold">
                    {list.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {list.map((job) => (
                    <button
                      key={job[0]}
                      onClick={onView}
                      className="w-full rounded-md border border-border bg-white p-3 text-left shadow-card hover:border-indigo-300"
                    >
                      <div className="flex justify-between">
                        <b className="text-[11px] text-primary">#{job[0]}</b>
                        <span className="text-[9px] text-muted">{job[4]}</span>
                      </div>
                      <div className="mt-3 text-xs font-semibold">{job[1]}</div>
                      <div className="mt-1 text-[10px] text-muted">{job[2]}</div>
                      <div className="mt-3 flex justify-between border-t border-slate-100 pt-2 text-[10px]">
                        <span className="text-muted">Quantity</span>
                        <b>{job[3]} units</b>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
export function ProductionDetailPage({ onBack }: { onBack: () => void }) {
  const [stage, setStage] = useState(stages[2]);
  const [savedStage, setSavedStage] = useState(stages[2]);
  const [confirmStage, setConfirmStage] = useState(false);
  const current = stages.indexOf(savedStage);
  return (
    <>
      <Header
        title="Production · #MN-1048"
        subtitle="Coastal Fitness Club · 32 Classic Cotton T-Shirts"
        onBack={onBack}
        action={
          <div className="flex gap-2">
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="h-10 rounded-md border border-border bg-white px-3 text-xs"
            >
              {stages.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <button
              onClick={() => setConfirmStage(true)}
              className="rounded-md bg-primary px-4 text-xs font-semibold text-white"
            >
              Update stage
            </button>
          </div>
        }
      />
      <div className="mb-6 overflow-x-auto rounded-lg border border-border bg-white p-5">
        <div className="flex min-w-[700px]">
          {stages.map((item, i) => (
            <div key={item} className="relative flex flex-1 flex-col items-center">
              <div
                className={`relative z-10 grid size-7 place-items-center rounded-full border-2 text-[10px] font-bold ${i <= current ? "border-primary bg-primary text-white" : "border-slate-200 bg-white text-slate-400"}`}
              >
                {i < current ? <Icon name="check" size={13} /> : i + 1}
              </div>
              {i < 5 && (
                <div
                  className={`absolute left-1/2 top-3 h-0.5 w-full ${i < current ? "bg-primary" : "bg-slate-200"}`}
                />
              )}
              <div className="mt-2 max-w-24 text-center text-[9px] font-semibold">{item}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Artwork and placement" subtitle="Approved production artwork">
          <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
            <div className="grid aspect-square place-items-center rounded-md bg-gradient-to-br from-indigo-200 to-blue-100">
              <div className="text-lg font-black uppercase tracking-[0.18em] text-indigo-900">
                Coastal
              </div>
            </div>
            <div className="space-y-4">
              <Info label="Artwork file" value="coastal-fitness-final.png" />
              <Info label="Print position" value="Front centre" />
              <Info label="Print size" value="Large · example 280 × 350 mm" />
              <Info label="Printing profile" value="DTF — Cotton standard" />
              <button className="w-full rounded-md border border-primary py-2 text-xs font-semibold text-primary">
                Open artwork preview
              </button>
            </div>
          </div>
        </Card>
        <Card title="Order specifications">
          <div className="grid grid-cols-2 gap-5">
            <Info label="Product" value="Classic Cotton T-Shirt" />
            <Info label="Quantity" value="32 units" />
            <Info label="Colour" value="Black" />
            <Info label="Material" value="180 GSM Cotton" />
            <Info label="Sizes" value="M × 14, L × 12, XL × 6" />
            <Info label="Required by" value="14 Jun 2025" />
          </div>
          <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800">
            Confirm white underbase opacity before the full print run.
          </div>
        </Card>
        <Card title="Production checklist" className="xl:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "Artwork dimensions verified",
              "Film prepared and labelled",
              "Test print approved",
              "Quantity count recorded",
            ].map((item, i) => (
              <label
                key={item}
                className="flex items-center gap-3 rounded-md border border-border p-3 text-xs"
              >
                <input type="checkbox" defaultChecked={i < 2} className="accent-primary" />
                {item}
              </label>
            ))}
          </div>
        </Card>
      </div>
      <ConfirmDialog
        open={confirmStage}
        title="Move production job?"
        description={`Move #MN-1048 from ${savedStage} to ${stage}. This changes the internal production stage only and will not update the customer-facing order status.`}
        confirmLabel="Update production"
        onClose={() => setConfirmStage(false)}
        onConfirm={() => setSavedStage(stage)}
      />
    </>
  );
}

const shipments = [
  ["MN-1046", "St. Mary’s College", "DTDC", "D1234567890", "13 Jun 2025", "In transit", "₹0"],
  ["MN-1045", "Ananya Rao", "India Post", "CK123456789IN", "11 Jun 2025", "Delivered", "₹0"],
  [
    "MN-1047",
    "Rakesh Shetty",
    "Local delivery",
    "Not assigned",
    "Not shipped",
    "Ready to ship",
    "₹3,588",
  ],
  [
    "MN-1044",
    "Pranav Stores",
    "Professional Couriers",
    "PRO9876543",
    "10 Jun 2025",
    "Delivery delayed",
    "₹0",
  ],
] as const;
export function ShipmentsPage() {
  const [editing, setEditing] = useState<number | null>(null);
  return (
    <>
      <Header
        title="Shipments"
        subtitle="Create and manually update shipment and delivery information."
        action={
          <button className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white">
            Create shipment
          </button>
        }
      />
      <div className="mb-5 rounded-md border border-blue-200 bg-blue-50 p-3 text-[11px] text-blue-800">
        Shipments are currently updated manually. Courier integrations can be connected later.
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-white shadow-card">
        <div className="border-b border-border p-4">
          <div className="relative max-w-sm">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <Icon name="search" />
            </span>
            <input className={`${input} pl-9`} placeholder="Search order or tracking..." />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-slate-50">
              <tr>
                {[
                  "Order ID",
                  "Customer",
                  "Courier",
                  "Tracking number",
                  "Shipping date",
                  "Shipment status",
                  "COD amount",
                  "",
                ].map((head) => (
                  <th
                    key={head}
                    className="px-5 py-3 text-[10px] font-semibold uppercase text-muted"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shipments.map((row, i) => (
                <tr key={row[0]}>
                  <td className="px-5 py-4 text-xs font-semibold text-primary">#{row[0]}</td>
                  <td className="px-5 py-4 text-xs font-medium">{row[1]}</td>
                  <td className="px-5 py-4 text-xs">{row[2]}</td>
                  <td className="px-5 py-4 font-mono text-[10px]">{row[3]}</td>
                  <td className="px-5 py-4 text-xs text-muted">{row[4]}</td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2 py-1 text-[10px] font-semibold ${row[5] === "Delivered" ? "bg-green-50 text-success" : row[5] === "Delivery delayed" ? "bg-red-50 text-danger" : "bg-blue-50 text-blue-700"}`}
                    >
                      {row[5]}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-xs font-semibold">{row[6]}</td>
                  <td className="px-5 py-4">
                    <button
                      onClick={() => setEditing(i)}
                      className="flex items-center gap-1 text-xs font-semibold text-primary"
                    >
                      <Icon name="edit" size={14} />
                      Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {editing !== null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white shadow-popover">
            <div className="flex justify-between border-b border-border p-5">
              <div>
                <h2 className="text-sm font-semibold">
                  Update shipment · #{shipments[editing][0]}
                </h2>
                <p className="mt-1 text-[10px] text-muted">{shipments[editing][1]}</p>
              </div>
              <button onClick={() => setEditing(null)}>×</button>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Courier">
                <select className={select} defaultValue={shipments[editing][2]}>
                  <option>DTDC</option>
                  <option>India Post</option>
                  <option>Professional Couriers</option>
                  <option>Local delivery</option>
                </select>
              </Field>
              <Field label="Tracking number">
                <input
                  className={input}
                  defaultValue={
                    shipments[editing][3] === "Not assigned" ? "" : shipments[editing][3]
                  }
                />
              </Field>
              <Field label="Shipping date">
                <input type="date" className={input} />
              </Field>
              <Field label="Shipment status">
                <select className={select} defaultValue={shipments[editing][5]}>
                  <option>Ready to ship</option>
                  <option>In transit</option>
                  <option>Out for delivery</option>
                  <option>Delivered</option>
                  <option>Delivery delayed</option>
                  <option>Returned</option>
                </select>
              </Field>
              <Field label="COD amount">
                <input className={input} defaultValue={shipments[editing][6]} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Internal note">
                  <textarea className="min-h-20 w-full rounded-md border border-border p-3 text-xs" />
                </Field>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-border p-4">
              <button
                onClick={() => setEditing(null)}
                className="rounded-md border border-border px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={() => setEditing(null)}
                className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white"
              >
                Save shipment
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const settingTabs = [
  "Business profile",
  "Contact details",
  "Product categories",
  "Shipping",
  "COD settings",
  "Notifications",
  "Admin accounts",
  "General",
];
export function SettingsPage() {
  const [tab, setTab] = useState(settingTabs[0]);
  return (
    <>
      <Header
        title="Settings"
        subtitle="Manage MANOC business configuration and administrator access."
        action={
          <button className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white">
            Save changes
          </button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
        <nav className="h-fit rounded-lg border border-border bg-white p-2 shadow-card">
          {settingTabs.map((item) => (
            <button
              key={item}
              onClick={() => setTab(item)}
              className={`w-full rounded-md px-3 py-2.5 text-left text-xs font-semibold ${tab === item ? "bg-primary-soft text-primary" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {item}
            </button>
          ))}
        </nav>
        <Card title={tab} subtitle={settingCopy[tab]}>
          {tab === "Business profile" ? (
            <Business />
          ) : tab === "Contact details" ? (
            <Contact />
          ) : tab === "Product categories" ? (
            <Categories />
          ) : tab === "Shipping" ? (
            <Shipping />
          ) : tab === "COD settings" ? (
            <Cod />
          ) : tab === "Notifications" ? (
            <Notifications />
          ) : tab === "Admin accounts" ? (
            <Admins />
          ) : (
            <General />
          )}
        </Card>
      </div>
    </>
  );
}
const settingCopy: Record<string, string> = {
  "Business profile": "Business identity used on orders and quotations.",
  "Contact details": "Public support and operational contact information.",
  "Product categories": "Manage the catalogue category structure.",
  Shipping: "Configure service areas and delivery defaults.",
  "COD settings": "Control cash-on-delivery availability and limits.",
  Notifications: "Choose which business events notify administrators.",
  "Admin accounts": "Manage staff roles and permissions.",
  General: "Regional and order-number configuration.",
};
function Business() {
  return (
    <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
      <Field label="Business name">
        <input className={input} defaultValue="MANOC" />
      </Field>
      <Field label="Legal business name">
        <input className={input} defaultValue="MANOC Custom Apparel" />
      </Field>
      <Field label="GSTIN">
        <input className={input} placeholder="Enter GSTIN if applicable" />
      </Field>
      <Field label="Business type">
        <input className={input} defaultValue="Customized apparel and merchandise" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Business address">
          <textarea
            className="min-h-24 w-full rounded-md border border-border p-3 text-xs"
            defaultValue="Brahmavara, Udupi, Karnataka, India"
          />
        </Field>
      </div>
    </div>
  );
}
function Contact() {
  return (
    <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
      <Field label="Primary phone">
        <input className={input} defaultValue="+91 98765 43210" />
      </Field>
      <Field label="WhatsApp">
        <input className={input} defaultValue="+91 98765 43210" />
      </Field>
      <Field label="Support email">
        <input className={input} defaultValue="support@manoc.in" />
      </Field>
      <Field label="Order email">
        <input className={input} defaultValue="orders@manoc.in" />
      </Field>
      <Field label="Business hours">
        <input className={input} defaultValue="Mon–Sat, 9:30 AM–7:00 PM" />
      </Field>
    </div>
  );
}
function Categories() {
  const [items, setItems] = useState<Array<{ id: string; name: string; isActive: boolean }>>([]);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const res = await apiRequest<Array<{ id: string; name: string; isActive: boolean }>>(
        "/admin/categories",
      );
      setItems(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load categories");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function addCategory() {
    if (!newName.trim()) return;
    setError("");
    try {
      await apiRequest("/admin/categories", {
        method: "POST",
        body: JSON.stringify({ name: newName.trim(), sortOrder: items.length + 1 }),
      });
      setNewName("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create category");
    }
  }

  async function saveCategory(id: string, payload: { name?: string; isActive?: boolean }) {
    setError("");
    try {
      await apiRequest(`/admin/categories/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update category");
    }
  }

  return (
    <div className="max-w-2xl space-y-3">
      {error && <div className="text-xs font-medium text-danger">{error}</div>}
      {items.map((item, i) => (
        <div key={item.id} className="flex items-center gap-3 rounded-md border border-border p-3">
          <span className="grid size-7 place-items-center rounded bg-slate-100 text-[10px]">
            {i + 1}
          </span>
          {editingId === item.id ? (
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="h-8 flex-1 rounded border border-border px-2 text-xs"
            />
          ) : (
            <b className="flex-1 text-xs">{item.name}</b>
          )}
          <button
            onClick={() => void saveCategory(item.id, { isActive: !item.isActive })}
            className={`text-[10px] font-semibold ${item.isActive ? "text-success" : "text-muted"}`}
          >
            {item.isActive ? "Active" : "Inactive"}
          </button>
          {editingId === item.id ? (
            <button
              onClick={() => void saveCategory(item.id, { name: editName })}
              className="text-xs font-semibold text-primary"
            >
              Save
            </button>
          ) : (
            <button
              onClick={() => {
                setEditingId(item.id);
                setEditName(item.name);
              }}
              className="text-xs font-semibold text-primary"
            >
              Edit
            </button>
          )}
        </div>
      ))}
      <div className="flex gap-2 pt-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New category name..."
          className={`${input} max-w-xs`}
        />
        <button
          onClick={() => void addCategory()}
          className="flex items-center gap-1 rounded-md bg-primary px-4 text-xs font-semibold text-white"
        >
          <Icon name="plus" />
          Add category
        </button>
      </div>
    </div>
  );
}
function Shipping() {
  return (
    <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
      <Field label="Default shipping charge">
        <input className={input} defaultValue="₹80" />
      </Field>
      <Field label="Free shipping threshold">
        <input className={input} defaultValue="₹2,000" />
      </Field>
      <Field label="Default dispatch time">
        <select className={select}>
          <option>3–5 business days</option>
        </select>
      </Field>
      <Field label="Primary courier">
        <select className={select}>
          <option>Manual selection per shipment</option>
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="Serviceable regions">
          <input className={input} defaultValue="Karnataka, India-wide by approval" />
        </Field>
      </div>
    </div>
  );
}
function Toggle({
  title,
  text,
  initial = true,
}: {
  title: string;
  text: string;
  initial?: boolean;
}) {
  const [on, setOn] = useState(initial);
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-border p-3">
      <div>
        <div className="text-xs font-semibold">{title}</div>
        <div className="mt-1 text-[10px] text-muted">{text}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => setOn(!on)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-primary" : "bg-slate-300"}`}
      >
        <span
          className={`pointer-events-none absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${on ? "translate-x-4" : "translate-x-0"}`}
        />
      </button>
    </div>
  );
}
function Cod() {
  return (
    <div className="max-w-xl space-y-4">
      <Toggle title="Enable cash on delivery" text="Offer COD for eligible orders and areas." />
      <Toggle
        title="Require order confirmation"
        text="An administrator must confirm each COD order."
      />
      <Field label="Maximum COD value">
        <input className={input} defaultValue="₹10,000" />
      </Field>
      <Field label="COD charge">
        <input className={input} defaultValue="₹50" />
      </Field>
    </div>
  );
}
function Notifications() {
  return (
    <div className="max-w-xl space-y-3">
      {[
        "New order received",
        "New custom design enquiry",
        "Quotation accepted",
        "Low stock reached",
        "Production deadline due",
        "Shipment exception",
      ].map((item, i) => (
        <Toggle
          key={item}
          title={item}
          text="Notify administrators by email and in-app notification."
          initial={i !== 5}
        />
      ))}
    </div>
  );
}
function Admins() {
  return (
    <div>
      <div className="mb-4 text-right">
        <button className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-white">
          Add administrator
        </button>
      </div>
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-[560px] text-left">
          <thead className="bg-slate-50">
            <tr>
              {["Administrator", "Email", "Role", "Status", ""].map((h) => (
                <th key={h} className="px-4 py-3 text-[10px] uppercase text-muted">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ["Ashwin Shetty", "ashwin@manoc.in", "Owner"],
              ["Megha P.", "megha@manoc.in", "Sales"],
              ["Kiran Rao", "kiran@manoc.in", "Production"],
            ].map((row) => (
              <tr key={row[0]} className="border-t border-slate-100">
                <td className="px-4 py-3 text-xs font-semibold">{row[0]}</td>
                <td className="px-4 py-3 text-xs text-muted">{row[1]}</td>
                <td className="px-4 py-3 text-xs">{row[2]}</td>
                <td className="px-4 py-3 text-[10px] font-semibold text-success">Active</td>
                <td className="px-4 py-3 text-xs font-semibold text-primary">Manage</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
function General() {
  return (
    <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
      <Field label="Currency">
        <select className={select}>
          <option>Indian Rupee (₹)</option>
        </select>
      </Field>
      <Field label="Time zone">
        <select className={select}>
          <option>Asia/Kolkata (IST)</option>
        </select>
      </Field>
      <Field label="Date format">
        <select className={select}>
          <option>DD MMM YYYY</option>
        </select>
      </Field>
      <Field label="Order ID prefix">
        <input className={input} defaultValue="MN-" />
      </Field>
      <Field label="Enquiry ID prefix">
        <input className={input} defaultValue="ENQ-" />
      </Field>
      <Field label="Quotation validity">
        <select className={select}>
          <option>7 days</option>
          <option>14 days</option>
        </select>
      </Field>
    </div>
  );
}
