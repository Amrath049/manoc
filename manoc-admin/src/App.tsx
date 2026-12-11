import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { AdminLoginPage } from "./components/AdminLoginPage";
import { Breadcrumbs, ConfirmDialog, Pagination } from "./components/ui";
import { AuthProvider, useAdminAuth, type AdminUser } from "./context/AuthContext";
import { ApiError, apiRequest } from "./lib/api";
import { fetchAdminConversations, fetchAdminEnquiries } from "./lib/enquiries";
import { fetchAdminDashboard, fetchAdminOrders } from "./lib/operations";
import { resolveMediaUrl } from "./lib/uploads";

const ProductVariantsPage = lazy(() =>
  import("./ProductVariantsPage").then((module) => ({ default: module.ProductVariantsPage })),
);

//test

const ProductFormPage = lazy(() =>
  import("./AdminPages").then((module) => ({ default: module.ProductFormPage })),
);
const DesignLibraryPage = lazy(() =>
  import("./AdminPages").then((module) => ({ default: module.DesignLibraryPage })),
);
const CustomizationPage = lazy(() =>
  import("./AdminPages").then((module) => ({ default: module.CustomizationPage })),
);
const PricingRulesPage = lazy(() =>
  import("./AdminPages").then((module) => ({ default: module.PricingRulesPage })),
);
const LiveDashboardPage = lazy(() =>
  import("./AdminManagementWorkspace").then((module) => ({ default: module.DashboardPage })),
);
const QuotationsPage = lazy(() =>
  import("./AdminManagementWorkspace").then((module) => ({ default: module.QuotationsPage })),
);
const CustomersPage = lazy(() =>
  import("./AdminManagementWorkspace").then((module) => ({ default: module.CustomersPage })),
);
const OrdersPage = lazy(() =>
  import("./OrdersWorkspace").then((module) => ({ default: module.OrdersPage })),
);
const OrderDetailPage = lazy(() =>
  import("./OrdersWorkspace").then((module) => ({ default: module.OrderDetailPage })),
);
const EnquiriesPage = lazy(() =>
  import("./EnquiriesWorkspace").then((module) => ({ default: module.EnquiriesPage })),
);
const EnquiryDetailPage = lazy(() =>
  import("./EnquiriesWorkspace").then((module) => ({ default: module.EnquiryDetailPage })),
);
const MessagesPage = lazy(() =>
  import("./MessagesWorkspace").then((module) => ({ default: module.MessagesPage })),
);
const InventoryPage = lazy(() =>
  import("./OperationsWorkspace").then((module) => ({ default: module.InventoryPage })),
);
const ProductionPage = lazy(() =>
  import("./OperationsWorkspace").then((module) => ({ default: module.ProductionPage })),
);
const ProductionDetailPage = lazy(() =>
  import("./OperationsWorkspace").then((module) => ({ default: module.ProductionDetailPage })),
);
const ShipmentsPage = lazy(() =>
  import("./OperationsWorkspace").then((module) => ({ default: module.ShipmentsPage })),
);
const DeliveryLocationsPage = lazy(() =>
  import("./DeliveryLocationsWorkspace").then((module) => ({
    default: module.DeliveryLocationsWorkspace,
  })),
);
const SettingsPage = lazy(() =>
  import("./AdminManagementWorkspace").then((module) => ({ default: module.SettingsPage })),
);
const AuditLogsPage = lazy(() =>
  import("./AdminManagementWorkspace").then((module) => ({ default: module.AuditLogsPage })),
);

type IconName =
  | "dashboard"
  | "orders"
  | "enquiries"
  | "quotations"
  | "customers"
  | "products"
  | "variants"
  | "designs"
  | "customize"
  | "pricing"
  | "inventory"
  | "production"
  | "shipments"
  | "deliveryLocations"
  | "messages"
  | "settings"
  | "search"
  | "bell"
  | "menu"
  | "chevron"
  | "collapse"
  | "plus"
  | "more"
  | "eye"
  | "help"
  | "logout"
  | "user"
  | "trend";

const paths: Record<IconName, ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  orders: (
    <>
      <path d="M6 2h12l2 5H4l2-5Z" />
      <path d="M4 7v15h16V7M9 11h6" />
    </>
  ),
  enquiries: (
    <>
      <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z" />
      <path d="M8 9h8M8 13h5" />
    </>
  ),
  quotations: (
    <>
      <path d="M6 2h9l4 4v16H6zM14 2v5h5M9 12h6M9 16h4" />
    </>
  ),
  customers: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  products: (
    <>
      <path d="m12 2 9 5-9 5-9-5 9-5Z" />
      <path d="m3 7 9 5 9-5M3 12l9 5 9-5M3 17l9 5 9-5" />
    </>
  ),
  variants: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect x="13" y="3" width="8" height="8" rx="2" />
      <rect x="3" y="13" width="8" height="8" rx="2" />
      <path d="M17 14v6M14 17h6" />
    </>
  ),
  designs: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="m21 15-5-5L5 21" />
    </>
  ),
  customize: (
    <>
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
    </>
  ),
  pricing: (
    <>
      <path d="M20.6 13.6 11 23l-9-9 9.6-9.6A2 2 0 0 1 13 4h7v7a2 2 0 0 1-.4 1.2Z" />
      <circle cx="16.5" cy="7.5" r="1" />
    </>
  ),
  inventory: (
    <>
      <path d="M4 6h16v15H4zM2 3h20v3H2zM9 10h6" />
    </>
  ),
  production: (
    <>
      <path d="M3 21h18M5 21V10l5 3V8l5 3V3h4v18" />
    </>
  ),
  shipments: (
    <>
      <path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z" />
      <circle cx="7" cy="19" r="2" />
      <circle cx="18" cy="19" r="2" />
    </>
  ),
  deliveryLocations: (
    <>
      <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
      <circle cx="12" cy="11" r="2.2" />
    </>
  ),
  messages: (
    <>
      <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19 12a7 7 0 0 0-.1-1l2-1.6-2-3.4-2.4 1A8 8 0 0 0 15 6l-.3-2.6h-4L10.5 6A7 7 0 0 0 9 7L6.6 6 4.7 9.4 6.8 11a7 7 0 0 0 0 2l-2.1 1.6L6.6 18 9 17a7 7 0 0 0 1.5 1l.2 2.6h4L15 18a7 7 0 0 0 1.5-1l2.4 1 2-3.4-2-1.6c0-.3.1-.7.1-1Z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  collapse: <path d="m15 18-6-6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.6 2.6 0 1 1 3.35 2.49c-.85.32-.85 1-.85 1.51M12 17h.01" />
    </>
  ),
  logout: (
    <>
      <path d="M10 17l5-5-5-5M15 12H3" />
      <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 22a8 8 0 0 1 16 0" />
    </>
  ),
  trend: <path d="m3 17 6-6 4 4 8-9M15 6h6v6" />,
};

function Icon({
  name,
  size = 18,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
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

const navigation = [
  { label: "OVERVIEW", items: [{ name: "Dashboard", icon: "dashboard" as IconName }] },
  {
    label: "SALES",
    items: [
      { name: "Orders", icon: "orders" as IconName },
      { name: "Enquiries", icon: "enquiries" as IconName },
      { name: "Quotations", icon: "quotations" as IconName },
      { name: "Customers", icon: "customers" as IconName },
    ],
  },
  {
    label: "CATALOG",
    items: [
      { name: "Products", icon: "products" as IconName },
      { name: "Product Variants", icon: "variants" as IconName },
      { name: "Design Library", icon: "designs" as IconName },
      { name: "Customization Settings", icon: "customize" as IconName },
      { name: "Pricing Rules", icon: "pricing" as IconName },
    ],
  },
  {
    label: "OPERATIONS",
    items: [
      { name: "Inventory", icon: "inventory" as IconName },
      { name: "Production", icon: "production" as IconName },
      { name: "Shipments", icon: "shipments" as IconName },
      { name: "Delivery Locations", icon: "deliveryLocations" as IconName },
    ],
  },
  { label: "COMMUNICATION", items: [{ name: "Messages", icon: "messages" as IconName }] },
  {
    label: "SYSTEM",
    items: [
      { name: "Audit Logs", icon: "quotations" as IconName },
      { name: "Settings", icon: "settings" as IconName },
    ],
  },
];

const recentOrders = [
  {
    id: "#MN-1048",
    customer: "Coastal Fitness Club",
    product: "Classic Cotton T-Shirt",
    date: "12 Jun 2025",
    amount: "₹15,840",
    payment: "Paid",
    status: "In production",
  },
  {
    id: "#MN-1047",
    customer: "Rakesh Shetty",
    product: "Custom Coffee Mug",
    date: "12 Jun 2025",
    amount: "₹3,588",
    payment: "Pending",
    status: "Design approval",
  },
  {
    id: "#MN-1046",
    customer: "St. Mary’s College",
    product: "Oversized T-Shirt",
    date: "11 Jun 2025",
    amount: "₹35,200",
    payment: "Paid",
    status: "Ready to ship",
  },
  {
    id: "#MN-1045",
    customer: "Ananya Rao",
    product: "Custom Mouse Pad",
    date: "10 Jun 2025",
    amount: "₹1,794",
    payment: "Paid",
    status: "Delivered",
  },
];

const enquiries = [
  {
    name: "Nisha Pai",
    product: "Oversized T-Shirt",
    quantity: 25,
    date: "Today, 10:40 AM",
    status: "New",
  },
  {
    name: "Udupi Riders Club",
    product: "Classic Cotton T-Shirt",
    quantity: 60,
    date: "Today, 9:15 AM",
    status: "Contacted",
  },
  {
    name: "Karthik Bhat",
    product: "Custom Coffee Mug",
    quantity: 18,
    date: "Yesterday",
    status: "Quote sent",
  },
];

const products = [
  {
    name: "Classic Cotton T-Shirt",
    category: "T-Shirts",
    variants: 28,
    price: "₹399",
    status: "Active",
    updated: "12 Jun 2025",
    type: "tee",
    color: "bg-indigo-100 text-indigo-700",
  },
  {
    name: "Oversized T-Shirt",
    category: "T-Shirts",
    variants: 20,
    price: "₹549",
    status: "Active",
    updated: "10 Jun 2025",
    type: "tee",
    color: "bg-amber-100 text-amber-700",
  },
  {
    name: "Regular Fit T-Shirt",
    category: "T-Shirts",
    variants: 24,
    price: "₹449",
    status: "Active",
    updated: "8 Jun 2025",
    type: "tee",
    color: "bg-emerald-100 text-emerald-700",
  },
  {
    name: "Custom Printed Pants",
    category: "Pants",
    variants: 12,
    price: "₹699",
    status: "Active",
    updated: "5 Jun 2025",
    type: "pants",
    color: "bg-slate-200 text-slate-700",
  },
  {
    name: "Custom Mouse Pad",
    category: "Accessories",
    variants: 4,
    price: "₹299",
    status: "Inactive",
    updated: "2 Jun 2025",
    type: "pad",
    color: "bg-blue-100 text-blue-700",
  },
  {
    name: "Custom Coffee Mug",
    category: "Drinkware",
    variants: 6,
    price: "₹349",
    status: "Active",
    updated: "29 May 2025",
    type: "mug",
    color: "bg-rose-100 text-rose-700",
  },
];

function ProductArt({ type, color }: { type: string; color: string }) {
  return (
    <div className={`grid size-11 place-items-center rounded-md ${color}`}>
      {type === "tee" && (
        <svg width="27" height="27" viewBox="0 0 28 28" fill="none">
          <path
            d="M9 5 4 8l2 5 3-1v11h10V12l3 1 2-5-5-3c-1 2-2.5 3-5 3S10 7 9 5Z"
            fill="currentColor"
            opacity=".8"
          />
        </svg>
      )}
      {type === "pants" && (
        <svg width="25" height="27" viewBox="0 0 25 28">
          <path d="M6 3h13l-1 21-5-1-1-12-1 12-5 1V3Z" fill="currentColor" opacity=".8" />
        </svg>
      )}
      {type === "pad" && (
        <svg width="29" height="22" viewBox="0 0 29 22">
          <rect x="2" y="3" width="25" height="16" rx="3" fill="currentColor" opacity=".7" />
          <path d="m5 15 6-6 4 4 3-3 6 6" fill="none" stroke="white" strokeWidth="1.5" />
        </svg>
      )}
      {type === "mug" && (
        <svg width="28" height="27" viewBox="0 0 28 27">
          <path d="M5 5h14v16H7a2 2 0 0 1-2-2V5Z" fill="currentColor" opacity=".8" />
          <path
            d="M19 9h2.5a3.5 3.5 0 0 1 0 7H19"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      )}
    </div>
  );
}

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "AD"
  );
}

function Sidebar({
  open,
  collapsed,
  active,
  user,
  counts,
  onNavigate,
  onClose,
  onCollapse,
  onLogout,
}: {
  open: boolean;
  collapsed: boolean;
  active: string;
  user: AdminUser;
  counts: Record<string, number>;
  onNavigate: (page: string) => void;
  onClose: () => void;
  onCollapse: () => void;
  onLogout: () => void;
}) {
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-card transition-all duration-200 ${collapsed ? "lg:w-[76px]" : "lg:w-64"} w-64 ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-5">
          <div className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-sm font-bold text-white">
            M
          </div>
          {!collapsed && (
            <div className="overflow-hidden">
              <div className="text-sm font-bold tracking-wide">MANOC</div>
              <div className="whitespace-nowrap text-xs text-muted">Admin panel</div>
            </div>
          )}
        </div>
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-5">
          {navigation.map((section) => (
            <div className="mb-5" key={section.label}>
              {!collapsed && (
                <div className="mb-2 px-3 text-[10px] font-semibold tracking-[0.13em] text-slate-400">
                  {section.label}
                </div>
              )}
              {collapsed && <div className="mx-auto mb-2 h-px w-7 bg-slate-100 first:hidden" />}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const selected = active === item.name;
                  return (
                    <button
                      title={collapsed ? item.name : undefined}
                      key={item.name}
                      onClick={() => {
                        onNavigate(item.name);
                        onClose();
                      }}
                      className={`relative flex w-full items-center gap-3 rounded-md py-2.5 text-sm font-medium transition-colors ${collapsed ? "justify-center px-2" : "px-3 text-left"} ${selected ? "bg-primary-soft text-primary" : "text-slate-600 hover:bg-slate-50 hover:text-ink"}`}
                    >
                      {selected && (
                        <span className="absolute -left-3 top-2 h-6 w-0.5 rounded-r bg-primary" />
                      )}
                      <Icon name={item.icon} size={18} />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.name}</span>
                          {typeof counts[item.name] === "number" && counts[item.name] > 0 && (
                            <span className="min-w-5 rounded-full bg-slate-100 px-1.5 py-0.5 text-center text-[10px] font-semibold text-slate-500">
                              {counts[item.name]}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="shrink-0 border-t border-border p-3">
          <button
            onClick={onCollapse}
            className={`mb-2 hidden w-full items-center gap-3 rounded-md px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 lg:flex ${collapsed ? "justify-center" : ""}`}
          >
            <Icon name="collapse" className={collapsed ? "rotate-180" : ""} />
            {!collapsed && "Collapse sidebar"}
          </button>
          <div
            className={`flex items-center rounded-md bg-slate-50 p-2 ${collapsed ? "justify-center" : "gap-2.5"}`}
          >
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-800 text-[10px] font-semibold text-white">
              {getInitials(user.name)}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold">{user.name}</div>
                <div className="truncate text-[10px] text-muted">
                  {user.adminSubRole || "Administrator"}
                </div>
              </div>
            )}
          </div>
          {!collapsed && (
            <div className="mt-1 grid grid-cols-2 gap-1">
              <button
                onClick={() => {
                  onNavigate("Settings");
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 rounded-md py-2 text-[11px] font-medium text-slate-500 hover:bg-slate-50"
              >
                <Icon name="user" size={14} />
                Profile
              </button>
              <button
                onClick={onLogout}
                className="flex items-center justify-center gap-1.5 rounded-md py-2 text-[11px] font-medium text-slate-500 hover:bg-slate-50"
              >
                <Icon name="logout" size={14} />
                Logout
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

function Status({
  children,
  tone = "indigo",
}: {
  children: ReactNode;
  tone?: "indigo" | "green" | "amber" | "blue" | "slate";
}) {
  const styles = {
    indigo: "bg-indigo-50 text-primary",
    green: "bg-green-50 text-success",
    amber: "bg-amber-50 text-warning",
    blue: "bg-blue-50 text-blue-700",
    slate: "bg-slate-100 text-slate-600",
  };
  return (
    <span
      className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

function Topbar({
  page,
  user,
  counts,
  onMenu,
  onNavigate,
  onLogout,
}: {
  page: string;
  user: AdminUser;
  counts: Record<string, number>;
  onMenu: () => void;
  onNavigate: (page: string) => void;
  onLogout: () => void;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          aria-label="Open navigation"
          onClick={onMenu}
          className="grid size-9 shrink-0 place-items-center rounded-md text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Icon name="menu" size={21} />
        </button>
        <div className="hidden min-w-0 sm:block">
          <Breadcrumbs
            items={[
              "MANOC",
              page === "Dashboard"
                ? "Overview"
                : page.includes("Order") || page.includes("Enquir")
                  ? "Sales"
                  : page.includes("Production") ||
                      page === "Inventory" ||
                      page === "Shipments" ||
                      page === "Delivery Locations"
                    ? "Operations"
                    : page === "Messages"
                      ? "Communication"
                      : page === "Settings" || page === "Audit Logs"
                        ? "System"
                        : "Catalog",
              page,
            ]}
          />
          <div className="mt-0.5 truncate text-sm font-semibold">{page}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="relative hidden md:block">
          <Icon
            name="search"
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            aria-label="Global search"
            placeholder="Search orders, products, customers..."
            className="h-9 w-64 rounded-md border border-border bg-slate-50 pl-9 pr-3 text-xs outline-none placeholder:text-slate-400 focus:border-primary focus:bg-white focus:ring-2 focus:ring-indigo-100 xl:w-80"
          />
        </div>
        <button
          aria-label="Search"
          className="grid size-9 place-items-center rounded-md text-slate-600 hover:bg-slate-100 md:hidden"
        >
          <Icon name="search" size={18} />
        </button>
        <div className="relative">
          <button
            aria-label="Notifications"
            onClick={() => {
              setNotificationsOpen(!notificationsOpen);
              setProfileOpen(false);
            }}
            className="relative grid size-9 place-items-center rounded-md text-slate-600 hover:bg-slate-100"
          >
            <Icon name="bell" size={19} />
            {(counts.Enquiries > 0 || counts.Production > 0 || counts.Messages > 0) && (
              <span className="absolute right-2 top-1.5 size-2 rounded-full border-2 border-white bg-danger" />
            )}
          </button>
          {notificationsOpen && (
            <div className="absolute right-0 top-11 w-72 rounded-lg border border-border bg-white p-2 shadow-popover">
              <div className="px-2 py-2 text-xs font-semibold">Live Operations</div>
              <div className="space-y-1.5 text-xs">
                <button
                  onClick={() => {
                    onNavigate("Orders");
                    setNotificationsOpen(false);
                  }}
                  className="block w-full rounded-md bg-slate-50 p-2.5 text-left hover:bg-slate-100"
                >
                  <div className="font-medium">{counts.Orders ?? 0} total orders</div>
                  <div className="mt-0.5 text-muted">
                    {counts.Production ?? 0} currently in production
                  </div>
                </button>
                <button
                  onClick={() => {
                    onNavigate("Enquiries");
                    setNotificationsOpen(false);
                  }}
                  className="block w-full rounded-md bg-slate-50 p-2.5 text-left hover:bg-slate-100"
                >
                  <div className="font-medium">{counts.Enquiries ?? 0} enquiries on record</div>
                  <div className="mt-0.5 text-muted">
                    {counts.Messages ?? 0} unread customer messages
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="mx-1 h-6 w-px bg-border" />
        <div className="relative">
          <button
            onClick={() => {
              setProfileOpen(!profileOpen);
              setNotificationsOpen(false);
            }}
            className="flex items-center gap-2 rounded-md p-1 text-left hover:bg-slate-50"
          >
            <div className="grid size-8 place-items-center rounded-full bg-slate-800 text-[10px] font-semibold text-white">
              {getInitials(user.name)}
            </div>
            <div className="hidden lg:block">
              <div className="text-xs font-semibold">{user.name}</div>
              <div className="text-[10px] text-muted">{user.adminSubRole || "Administrator"}</div>
            </div>
            <Icon name="chevron" size={13} className="hidden rotate-90 text-slate-400 lg:block" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-11 w-48 rounded-lg border border-border bg-white p-1.5 shadow-popover">
              <button
                onClick={() => {
                  onNavigate("Settings");
                  setProfileOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"
              >
                <Icon name="user" size={15} />
                Profile settings
              </button>
              <button
                onClick={() => {
                  setProfileOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-danger hover:bg-red-50"
              >
                <Icon name="logout" size={15} />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function MetricCard({
  title,
  value,
  change,
  icon,
  note,
}: {
  title: string;
  value: string;
  change: string;
  icon: IconName;
  note: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-5 shadow-card">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-medium text-muted">{title}</div>
          <div className="mt-2 text-2xl font-bold tracking-tight">{value}</div>
        </div>
        <div className="grid size-9 place-items-center rounded-md bg-primary-soft text-primary">
          <Icon name={icon} size={19} />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-1.5 text-[11px]">
        <span className="font-semibold text-success">{change}</span>
        <span className="text-muted">{note}</span>
      </div>
    </div>
  );
}

function LineChart({ range }: { range: string }) {
  const points =
    range === "Last 7 days"
      ? "0,95 55,72 110,84 165,38 220,58 275,18 330,34 385,5"
      : "0,88 45,80 90,92 135,63 180,70 225,48 270,61 315,27 360,35 405,9";
  return (
    <div className="flex h-56">
      <div className="flex w-12 flex-col justify-between pb-6 text-[10px] text-slate-400">
        <span>₹40k</span>
        <span>₹30k</span>
        <span>₹20k</span>
        <span>₹10k</span>
        <span>₹0</span>
      </div>
      <div className="chart-grid relative flex-1 border-b border-slate-200 pb-6">
        <svg
          className="absolute inset-x-0 top-1 h-[calc(100%-28px)] w-full overflow-visible"
          viewBox="0 0 405 110"
          preserveAspectRatio="none"
        >
          <path
            d={`M${points.replace(/ /g, " L")}`}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
          {points.split(" ").map((point, i) => {
            const [x, y] = point.split(",");
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r="3.2"
                fill="white"
                stroke="var(--color-primary)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex justify-between text-[10px] text-slate-400">
          <span>Jun 06</span>
          <span>Jun 08</span>
          <span>Jun 10</span>
          <span>Jun 12</span>
        </div>
      </div>
    </div>
  );
}

function DashboardPage() {
  const [range, setRange] = useState("Last 7 days");
  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted">Here's what's happening with MANOC today.</p>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Orders"
          value="1,248"
          change="+12.5%"
          icon="orders"
          note="from last month"
        />
        <MetricCard
          title="Pending Orders"
          value="24"
          change="7 due today"
          icon="production"
          note="require attention"
        />
        <MetricCard
          title="New Enquiries"
          value="18"
          change="+5 today"
          icon="enquiries"
          note="since yesterday"
        />
        <MetricCard
          title="Total Revenue"
          value="₹1,28,450"
          change="+8.2%"
          icon="trend"
          note="from last month"
        />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.8fr)]">
        <div className="rounded-lg border border-border bg-card p-5 shadow-card">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Sales overview</h2>
              <p className="mt-1 text-xs text-muted">Revenue performance over time</p>
            </div>
            <select
              value={range}
              onChange={(event) => setRange(event.target.value)}
              className="rounded-md border border-border bg-white px-3 py-2 text-xs font-medium text-slate-600 outline-none focus:border-primary"
            >
              <option>Last 7 days</option>
              <option>Last 30 days</option>
            </select>
          </div>
          <div className="mb-3 flex gap-8 border-y border-slate-100 py-3">
            <div>
              <div className="text-[10px] uppercase tracking-wide text-muted">Revenue</div>
              <div className="mt-1 text-lg font-bold">₹82,640</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wide text-muted">Orders</div>
              <div className="mt-1 text-lg font-bold">86</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wide text-muted">Avg. order</div>
              <div className="mt-1 text-lg font-bold">₹961</div>
            </div>
          </div>
          <LineChart range={range} />
        </div>
        <div className="rounded-lg border border-border bg-card p-5 shadow-card">
          <div className="mb-5">
            <h2 className="text-base font-semibold">Production overview</h2>
            <p className="mt-1 text-xs text-muted">Live order progress by stage</p>
          </div>
          <div className="space-y-5">
            {[
              ["Artwork verification", 6, 30, "bg-amber-500"],
              ["Printing in progress", 9, 68, "bg-primary"],
              ["Quality check", 4, 45, "bg-blue-500"],
              ["Ready to ship", 5, 58, "bg-success"],
            ].map(([label, count, width, color]) => (
              <div key={label as string}>
                <div className="mb-2 flex justify-between text-xs">
                  <span className="font-medium text-slate-600">{label}</span>
                  <span className="font-bold">{count}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
                </div>
              </div>
            ))}
          </div>
          <button className="mt-6 w-full rounded-md border border-border py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
            Open production board
          </button>
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Recent orders</h2>
            <p className="mt-1 text-xs text-muted">Latest orders placed with MANOC</p>
          </div>
          <button className="flex items-center gap-1 text-xs font-semibold text-primary">
            View all <Icon name="chevron" size={13} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="border-b border-border bg-slate-50/80">
              <tr>
                {[
                  "Order ID",
                  "Customer",
                  "Product",
                  "Order date",
                  "Amount",
                  "Payment",
                  "Order status",
                  "",
                ].map((head) => (
                  <th
                    key={head}
                    className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wide text-slate-500"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentOrders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 text-xs font-semibold text-primary">{order.id}</td>
                  <td className="px-5 py-3.5 text-xs font-medium">{order.customer}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">{order.product}</td>
                  <td className="px-5 py-3.5 text-xs text-muted">{order.date}</td>
                  <td className="px-5 py-3.5 text-xs font-semibold">{order.amount}</td>
                  <td className="px-5 py-3.5">
                    <Status tone={order.payment === "Paid" ? "green" : "amber"}>
                      {order.payment}
                    </Status>
                  </td>
                  <td className="px-5 py-3.5">
                    <Status
                      tone={
                        order.status === "Delivered"
                          ? "green"
                          : order.status === "Ready to ship"
                            ? "blue"
                            : "indigo"
                      }
                    >
                      {order.status}
                    </Status>
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      aria-label={`View ${order.id}`}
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
      </section>

      <section className="mt-6 rounded-lg border border-border bg-card shadow-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Pending enquiries</h2>
            <p className="mt-1 text-xs text-muted">Customer requests awaiting action</p>
          </div>
          <button className="text-xs font-semibold text-primary">View all enquiries</button>
        </div>
        <div className="divide-y divide-slate-100">
          {enquiries.map((item) => (
            <div
              key={item.name}
              className="grid items-center gap-3 px-5 py-4 sm:grid-cols-[1.1fr_1.3fr_0.5fr_1fr_0.7fr_auto]"
            >
              <div className="text-xs font-semibold">{item.name}</div>
              <div className="text-xs text-slate-600">{item.product}</div>
              <div className="text-xs text-slate-600">Qty: {item.quantity}</div>
              <div className="text-xs text-muted">{item.date}</div>
              <div>
                <Status
                  tone={
                    item.status === "New"
                      ? "indigo"
                      : item.status === "Contacted"
                        ? "amber"
                        : "green"
                  }
                >
                  {item.status}
                </Status>
              </div>
              <button
                aria-label={`View enquiry from ${item.name}`}
                className="text-slate-400 hover:text-primary"
              >
                <Icon name="eye" size={17} />
              </button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  skuPrefix: string;
  basePrice: number;
  status: string;
  isCustomizable: boolean;
  updatedAt: string;
  category: { id: string; name: string };
  images: Array<{ fileAsset: { publicUrl: string | null } }>;
  _count: { variants: number };
}

function ProductsPage({
  onAdd,
  onEdit,
}: {
  onAdd: () => void;
  onEdit: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [items, setItems] = useState<AdminProductRow[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [archiveTarget, setArchiveTarget] = useState<AdminProductRow | null>(null);

  async function loadProducts() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        ...(query.trim() ? { search: query.trim() } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(status ? { status } : {}),
      });
      const res = await apiRequest<AdminProductRow[]>(`/admin/products?${params.toString()}`);
      setItems(res.data);
      setTotal(Number(res.meta?.total ?? res.data.length));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load products");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    apiRequest<Array<{ id: string; name: string }>>("/admin/categories")
      .then((res) => setCategories(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [page, query, categoryId, status]);

  async function archiveProduct(id: string) {
    try {
      await apiRequest(`/admin/products/${id}`, { method: "DELETE" });
      await loadProducts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to archive product");
    }
  }

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-muted">Manage products, availability and base pricing.</p>
        </div>
        <button
          onClick={onAdd}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-md bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover"
        >
          <Icon name="plus" size={17} />
          Add Product
        </button>
      </div>
      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-danger">
          {error}
        </div>
      )}
      <div className="rounded-lg border border-border bg-card shadow-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
          <div className="relative flex-1 md:max-w-sm">
            <Icon
              name="search"
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search products or SKU prefix..."
              className="h-9 w-full rounded-md border border-border pl-9 pr-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <select
            value={categoryId}
            onChange={(event) => {
              setCategoryId(event.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-border bg-white px-3 text-xs font-medium text-slate-600 outline-none focus:border-primary"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-border bg-white px-3 text-xs font-medium text-slate-600 outline-none focus:border-primary"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <div className="ml-auto text-xs text-muted">{total} products</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead className="border-b border-border bg-slate-50/80">
              <tr>
                {[
                  "Product",
                  "Category",
                  "Available variants",
                  "Base price",
                  "Status",
                  "Last updated",
                  "Actions",
                ].map((head) => (
                  <th
                    key={head}
                    className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wide text-slate-500"
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-xs text-muted">
                    Loading products…
                  </td>
                </tr>
              ) : (
                items.map((product) => {
                  const thumb = resolveMediaUrl(product.images[0]?.fileAsset?.publicUrl);
                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={product.name}
                              className="size-11 rounded-md border border-border object-cover"
                            />
                          ) : (
                            <ProductArt type="tee" color="bg-indigo-100 text-indigo-700" />
                          )}
                          <div>
                            <div className="text-xs font-semibold">{product.name}</div>
                            <div className="mt-1 text-[10px] text-muted">
                              {product.skuPrefix} ·{" "}
                              {product.isCustomizable ? "Customizable" : "Standard"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600">{product.category.name}</td>
                      <td className="px-5 py-3 text-xs font-medium">
                        {product._count.variants} variants
                      </td>
                      <td className="px-5 py-3 text-xs font-semibold">
                        ₹{Number(product.basePrice).toLocaleString("en-IN")}
                      </td>
                      <td className="px-5 py-3">
                        <Status
                          tone={
                            product.status === "ACTIVE"
                              ? "green"
                              : product.status === "DRAFT"
                                ? "amber"
                                : "slate"
                          }
                        >
                          {product.status}
                        </Status>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">
                        {new Date(product.updatedAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => onEdit(product.id)}
                            className="text-xs font-semibold text-primary hover:text-primary-hover"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setArchiveTarget(product)}
                            className="text-xs font-semibold text-danger hover:underline"
                          >
                            Archive
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!loading && items.length === 0 && (
          <div className="px-5 py-16 text-center">
            <div className="text-sm font-semibold">No products found</div>
            <div className="mt-1 text-xs text-muted">Try changing your search or filters.</div>
          </div>
        )}
        <Pagination page={page} totalItems={total} pageSize={pageSize} onChange={setPage} />
      </div>
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive product?"
        description={`Archive "${archiveTarget?.name ?? ""}"? It will be hidden from the customer storefront while preserving historical order records.`}
        confirmLabel="Archive product"
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) void archiveProduct(archiveTarget.id);
        }}
      />
    </>
  );
}

function ComingSoon({ page }: { page: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="max-w-sm text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-lg bg-primary-soft text-primary">
          <Icon name="settings" size={22} />
        </div>
        <h1 className="mt-4 text-xl font-bold">{page}</h1>
        <p className="mt-2 text-sm text-muted">
          This workspace is ready for the next MANOC workflow specification.
        </p>
      </div>
    </div>
  );
}

function AdminShell() {
  const { user, loading, login, logout } = useAdminAuth();
  const [page, setPage] = useState("Dashboard");
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [selectedEnquiryId, setSelectedEnquiryId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedProductionJobId, setSelectedProductionJobId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [navCounts, setNavCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadCounts = async () => {
      try {
        const [dash, ordersRes, enquiriesRes, convos] = await Promise.all([
          fetchAdminDashboard().catch(() => null),
          fetchAdminOrders({ limit: 1 }).catch(() => null),
          fetchAdminEnquiries({ limit: 1 }).catch(() => null),
          fetchAdminConversations().catch(() => []),
        ]);
        if (!active) return;
        const unreadMessages = convos.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
        setNavCounts({
          Orders: ordersRes?.meta?.total ?? dash?.kpis?.totalOrders ?? 0,
          Enquiries: enquiriesRes?.meta?.total ?? dash?.kpis?.pendingEnquiries ?? 0,
          Production: dash?.kpis?.inProductionCount ?? 0,
          Messages: unreadMessages,
        });
      } catch {
        // Keep existing counts if background refresh fails
      }
    };
    void loadCounts();
    return () => {
      active = false;
    };
  }, [user, page]);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas text-ink">
        <div className="text-center">
          <div className="mx-auto size-7 animate-spin rounded-full border-2 border-slate-200 border-t-primary" />
          <div className="mt-3 text-xs font-medium text-muted">Verifying MANOC session…</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AdminLoginPage onLogin={login} />;
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Sidebar
        open={sidebarOpen}
        collapsed={collapsed}
        active={page}
        user={user}
        counts={navCounts}
        onNavigate={setPage}
        onClose={() => setSidebarOpen(false)}
        onCollapse={() => setCollapsed(!collapsed)}
        onLogout={() => void logout()}
      />
      <div
        className={`transition-[padding] duration-200 ${collapsed ? "lg:pl-[76px]" : "lg:pl-64"}`}
      >
        <Topbar
          page={page}
          user={user}
          counts={navCounts}
          onMenu={() => setSidebarOpen(true)}
          onNavigate={setPage}
          onLogout={() => void logout()}
        />
        <main className="p-4 sm:p-6 lg:p-8">
          <WorkspaceErrorBoundary key={page}>
          <Suspense
            fallback={
              <div className="grid min-h-[60vh] place-items-center">
                <div className="text-center">
                  <div className="mx-auto size-7 animate-spin rounded-full border-2 border-slate-200 border-t-primary" />
                  <div className="mt-3 text-xs font-medium text-muted">
                    Loading MANOC workspace…
                  </div>
                </div>
              </div>
            }
          >
            {page === "Dashboard" ? (
              <LiveDashboardPage
                onNavigate={setPage}
                onOpenOrder={(id) => {
                  setSelectedOrderId(id);
                  setPage("Order Details");
                }}
                onOpenEnquiry={(id) => {
                  setSelectedEnquiryId(id);
                  setPage("Enquiry Details");
                }}
              />
            ) : page === "Orders" ? (
              <OrdersPage
                onView={(id) => {
                  setSelectedOrderId(id);
                  setPage("Order Details");
                }}
              />
            ) : page === "Order Details" ? (
              <OrderDetailPage
                orderId={selectedOrderId}
                onBack={() => setPage("Orders")}
                onOpenProduction={(jobId) => {
                  setSelectedProductionJobId(jobId);
                  setPage("Production Details");
                }}
              />
            ) : page === "Enquiries" ? (
              <EnquiriesPage
                onView={(id) => {
                  setSelectedEnquiryId(id);
                  setPage("Enquiry Details");
                }}
              />
            ) : page === "Enquiry Details" ? (
              <EnquiryDetailPage
                enquiryId={selectedEnquiryId}
                onBack={() => setPage("Enquiries")}
              />
            ) : page === "Quotations" ? (
              <QuotationsPage
                onOpenEnquiry={(id) => {
                  setSelectedEnquiryId(id);
                  setPage("Enquiry Details");
                }}
              />
            ) : page === "Customers" ? (
              <CustomersPage />
            ) : page === "Messages" ? (
              <MessagesPage />
            ) : page === "Inventory" ? (
              <InventoryPage />
            ) : page === "Production" ? (
              <ProductionPage
                onView={(id) => {
                  setSelectedProductionJobId(id);
                  setPage("Production Details");
                }}
              />
            ) : page === "Production Details" ? (
              <ProductionDetailPage
                jobId={selectedProductionJobId}
                onBack={() => setPage("Production")}
              />
            ) : page === "Shipments" ? (
              <ShipmentsPage />
            ) : page === "Delivery Locations" ? (
              <DeliveryLocationsPage />
            ) : page === "Audit Logs" ? (
              <AuditLogsPage />
            ) : page === "Settings" ? (
              <SettingsPage />
            ) : page === "Products" ? (
              <ProductsPage
                onAdd={() => {
                  setEditingProductId(null);
                  setPage("Add Product");
                }}
                onEdit={(id) => {
                  setEditingProductId(id);
                  setPage("Add Product");
                }}
              />
            ) : page === "Add Product" ? (
              <ProductFormPage
                productId={editingProductId}
                onBack={() => setPage("Products")}
                onSaved={(id) => setEditingProductId(id)}
              />
            ) : page === "Product Variants" ? (
              <ProductVariantsPage
                onOpenProduct={(id) => {
                  setEditingProductId(id);
                  setPage("Add Product");
                }}
              />
            ) : page === "Design Library" ? (
              <DesignLibraryPage />
            ) : page === "Customization Settings" ? (
              <CustomizationPage />
            ) : page === "Pricing Rules" ? (
              <PricingRulesPage />
            ) : (
              <ComingSoon page={page} />
            )}
          </Suspense>
          </WorkspaceErrorBoundary>
        </main>
      </div>
    </div>
  );
}

class WorkspaceErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-xs text-danger">
          <div className="font-semibold">Unable to render this admin workspace</div>
          <div className="mt-1 text-slate-700">{this.state.error.message}</div>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="mt-3 rounded-md bg-slate-900 px-3 py-1.5 font-semibold text-white"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <AdminShell />
    </AuthProvider>
  );
}
