import { useMemo, useState, type ReactNode } from "react";

function Glyph({ children, size = 18 }: { children: ReactNode; size?: number }) {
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
      {children}
    </svg>
  );
}

const icons = {
  plus: (
    <Glyph>
      <path d="M12 5v14M5 12h14" />
    </Glyph>
  ),
  upload: (
    <Glyph>
      <path d="M12 16V4m0 0L7 9m5-5 5 5M4 15v5h16v-5" />
    </Glyph>
  ),
  close: (
    <Glyph size={15}>
      <path d="m6 6 12 12M18 6 6 18" />
    </Glyph>
  ),
  grid: (
    <Glyph size={16}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </Glyph>
  ),
  list: (
    <Glyph size={16}>
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </Glyph>
  ),
  eye: (
    <Glyph size={16}>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </Glyph>
  ),
};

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
            ← Back to products
          </button>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function Field({
  label,
  hint,
  children,
  required,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-slate-700">
        {label} {required && <span className="text-danger">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-[10px] text-muted">{hint}</span>}
    </label>
  );
}

const inputClass =
  "h-10 w-full rounded-md border border-border bg-white px-3 text-xs text-ink outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-indigo-100";
const selectClass = `${inputClass} cursor-pointer`;

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-border p-3">
      <div>
        <div className="text-xs font-semibold">{label}</div>
        {description && <div className="mt-1 text-[10px] text-muted">{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? "bg-primary" : "bg-slate-300"}`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-4" : "translate-x-0.5"}`}
        />
      </button>
    </div>
  );
}

function TagEditor({
  label,
  values,
  onChange,
  placeholder,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
}) {
  const [value, setValue] = useState("");
  const add = () => {
    const clean = value.trim();
    if (clean && !values.includes(clean)) onChange([...values, clean]);
    setValue("");
  };
  return (
    <Field label={label}>
      <div className="rounded-md border border-border bg-white p-2">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {values.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700"
            >
              {item}
              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() => onChange(values.filter((current) => current !== item))}
                className="text-slate-400 hover:text-danger"
              >
                {icons.close}
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              }
            }}
            placeholder={placeholder}
            className="h-8 min-w-0 flex-1 border-0 px-1 text-xs outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={add}
            className="rounded-md border border-border px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            Add
          </button>
        </div>
      </div>
    </Field>
  );
}

const productTabs = [
  "Basic Information",
  "Product Attributes",
  "Variants",
  "Customization",
  "Printing Configuration",
];

export function ProductFormPage({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState("Basic Information");
  const [active, setActive] = useState(true);
  const [predefined, setPredefined] = useState(true);
  const [uploads, setUploads] = useState(true);
  const [colours, setColours] = useState(["Black", "White", "Navy", "Maroon"]);
  const [materials, setMaterials] = useState(["180 GSM Cotton", "220 GSM Cotton"]);
  const [sizes, setSizes] = useState(["S", "M", "L", "XL", "XXL"]);
  const [zones, setZones] = useState(["Front centre", "Left chest", "Back"]);
  const [variants, setVariants] = useState([
    {
      id: 1,
      name: "Black / M / 180 GSM Cotton",
      sku: "MAN-TS-BLK-M-180",
      price: "399",
      stock: "42",
      enabled: true,
    },
    {
      id: 2,
      name: "Black / L / 180 GSM Cotton",
      sku: "MAN-TS-BLK-L-180",
      price: "399",
      stock: "35",
      enabled: true,
    },
    {
      id: 3,
      name: "White / M / 180 GSM Cotton",
      sku: "MAN-TS-WHT-M-180",
      price: "399",
      stock: "28",
      enabled: true,
    },
    {
      id: 4,
      name: "Navy / XL / 220 GSM Cotton",
      sku: "MAN-TS-NVY-XL-220",
      price: "449",
      stock: "12",
      enabled: false,
    },
  ]);
  const updateVariant = (id: number, key: string, value: string | boolean) =>
    setVariants(
      variants.map((variant) => (variant.id === id ? { ...variant, [key]: value } : variant)),
    );

  return (
    <>
      <PageHeader
        title="Add Product"
        subtitle="Set up product details, variants and customization options."
        onBack={onBack}
        action={
          <div className="flex gap-2">
            <button
              onClick={onBack}
              className="h-10 rounded-md border border-border bg-white px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Save draft
            </button>
            <button
              onClick={onBack}
              className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              Save product
            </button>
          </div>
        }
      />
      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <div className="overflow-x-auto border-b border-border px-4">
          <div className="flex min-w-max">
            {productTabs.map((item, index) => (
              <button
                key={item}
                onClick={() => setTab(item)}
                className={`relative px-4 py-4 text-xs font-semibold ${tab === item ? "text-primary" : "text-slate-500 hover:text-slate-800"}`}
              >
                <span className="mr-2 inline-grid size-5 place-items-center rounded-full bg-slate-100 text-[10px]">
                  {index + 1}
                </span>
                {item}
                {tab === item && <span className="absolute inset-x-3 bottom-0 h-0.5 bg-primary" />}
              </button>
            ))}
          </div>
        </div>
        <div className="p-5 sm:p-6">
          {tab === "Basic Information" && (
            <div className="grid gap-8 xl:grid-cols-[1fr_320px]">
              <div>
                <div className="mb-5">
                  <h2 className="text-sm font-semibold">Basic information</h2>
                  <p className="mt-1 text-xs text-muted">
                    Information shown in the product catalogue.
                  </p>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Field label="Product name" required>
                      <input className={inputClass} defaultValue="Classic Cotton T-Shirt" />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Description">
                      <textarea
                        className="min-h-28 w-full rounded-md border border-border p-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100"
                        defaultValue="Comfortable round-neck cotton T-shirt suitable for DTF printing and custom artwork."
                      />
                    </Field>
                  </div>
                  <Field label="Category" required>
                    <select className={selectClass} defaultValue="T-Shirts">
                      <option>T-Shirts</option>
                      <option>Pants</option>
                      <option>Mouse Pads</option>
                      <option>Coffee Mugs</option>
                    </select>
                  </Field>
                  <Field label="SKU prefix" hint="Used when generating variant SKUs">
                    <input className={inputClass} defaultValue="MAN-TS" />
                  </Field>
                </div>
              </div>
              <div className="space-y-5">
                <Field label="Product images" hint="PNG, JPG or WEBP. Up to 8 images.">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="relative grid aspect-square place-items-center rounded-md border border-border bg-slate-50 text-primary">
                      <GarmentArt />
                      <span className="absolute bottom-1 rounded bg-white/90 px-1.5 py-0.5 text-[9px] text-slate-500">
                        Primary
                      </span>
                    </div>
                    <button className="grid aspect-square place-items-center rounded-md border border-dashed border-slate-300 text-slate-400 hover:border-primary hover:text-primary">
                      {icons.plus}
                    </button>
                  </div>
                </Field>
                <Toggle
                  checked={active}
                  onChange={setActive}
                  label="Product active"
                  description="Visible to customers and available for orders."
                />
              </div>
            </div>
          )}
          {tab === "Product Attributes" && (
            <div className="max-w-3xl">
              <div className="mb-6">
                <h2 className="text-sm font-semibold">Product attributes</h2>
                <p className="mt-1 text-xs text-muted">
                  Define the choices customers can select. Values can be added or removed at any
                  time.
                </p>
              </div>
              <div className="space-y-6">
                <TagEditor
                  label="Available colours"
                  values={colours}
                  onChange={setColours}
                  placeholder="Add a colour"
                />
                <TagEditor
                  label="Materials"
                  values={materials}
                  onChange={setMaterials}
                  placeholder="Add material or fabric"
                />
                <TagEditor
                  label="Sizes"
                  values={sizes}
                  onChange={setSizes}
                  placeholder="Add size"
                />
                <div className="rounded-md border border-border p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold">Product-specific attributes</div>
                      <div className="mt-1 text-[10px] text-muted">
                        Additional details unique to this product.
                      </div>
                    </div>
                    <button className="flex items-center gap-1 text-xs font-semibold text-primary">
                      {icons.plus}Add attribute
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Attribute name">
                      <input className={inputClass} defaultValue="Neck type" />
                    </Field>
                    <Field label="Values">
                      <input className={inputClass} defaultValue="Round neck, V-neck" />
                    </Field>
                  </div>
                </div>
              </div>
            </div>
          )}
          {tab === "Variants" && (
            <div>
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-sm font-semibold">Variant combinations</h2>
                  <p className="mt-1 text-xs text-muted">
                    Generated from colour, material and size attributes. 4 of 40 combinations shown.
                  </p>
                </div>
                <button className="rounded-md border border-border px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Regenerate combinations
                </button>
              </div>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full min-w-[820px] text-left">
                  <thead className="bg-slate-50">
                    <tr>
                      {[
                        "Enabled",
                        "Combination",
                        "SKU",
                        "Variant price",
                        "Stock qty.",
                        "Image",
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
                    {variants.map((variant) => (
                      <tr
                        key={variant.id}
                        className={!variant.enabled ? "bg-slate-50/60 opacity-70" : ""}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={variant.enabled}
                            onChange={(event) =>
                              updateVariant(variant.id, "enabled", event.target.checked)
                            }
                            className="size-4 accent-primary"
                          />
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">{variant.name}</td>
                        <td className="px-4 py-3">
                          <input
                            value={variant.sku}
                            onChange={(event) =>
                              updateVariant(variant.id, "sku", event.target.value)
                            }
                            className="h-8 w-44 rounded border border-border px-2 text-[11px] outline-none focus:border-primary"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex h-8 w-24 items-center rounded border border-border bg-white px-2 text-xs">
                            <span className="text-muted">₹</span>
                            <input
                              value={variant.price}
                              onChange={(event) =>
                                updateVariant(variant.id, "price", event.target.value)
                              }
                              className="min-w-0 flex-1 pl-1 outline-none"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            value={variant.stock}
                            onChange={(event) =>
                              updateVariant(variant.id, "stock", event.target.value)
                            }
                            className="h-8 w-20 rounded border border-border px-2 text-xs outline-none focus:border-primary"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <button className="rounded border border-border px-2 py-1 text-[10px] font-semibold text-slate-500">
                            Upload
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {tab === "Customization" && (
            <div className="max-w-3xl">
              <div className="mb-6">
                <h2 className="text-sm font-semibold">Customization options</h2>
                <p className="mt-1 text-xs text-muted">
                  Control how this product can be personalized by customers.
                </p>
              </div>
              <div className="space-y-4">
                <Toggle
                  checked={predefined}
                  onChange={setPredefined}
                  label="Predefined design customization"
                  description="Customers can select compatible artwork from the Design Library."
                />
                <Toggle
                  checked={uploads}
                  onChange={setUploads}
                  label="Customer-uploaded design enquiries"
                  description="Customers can upload artwork and request a quotation."
                />
                <div className="grid gap-5 pt-2 sm:grid-cols-2">
                  <Field label="Maximum designs allowed">
                    <input type="number" className={inputClass} defaultValue="2" />
                  </Field>
                  <Field label="Available print zones">
                    <select
                      multiple
                      className="h-28 w-full rounded-md border border-border p-2 text-xs outline-none focus:border-primary"
                      defaultValue={zones}
                    >
                      {["Front centre", "Left chest", "Back", "Left sleeve", "Right sleeve"].map(
                        (zone) => (
                          <option key={zone}>{zone}</option>
                        ),
                      )}
                    </select>
                  </Field>
                </div>
                <Field label="Compatible designs">
                  <div className="rounded-md border border-border p-3">
                    <div className="flex flex-wrap gap-2">
                      {["Coastal Lines", "Malpe Sunset", "Udupi Type", "Tiger Crest"].map(
                        (design) => (
                          <label
                            key={design}
                            className="flex items-center gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs"
                          >
                            <input type="checkbox" defaultChecked className="accent-primary" />
                            {design}
                          </label>
                        ),
                      )}
                    </div>
                  </div>
                </Field>
              </div>
            </div>
          )}
          {tab === "Printing Configuration" && (
            <div className="max-w-4xl">
              <div className="mb-6">
                <h2 className="text-sm font-semibold">Printing configuration</h2>
                <p className="mt-1 text-xs text-muted">
                  Set DTF production compatibility. Values below are examples and should be verified
                  before production.
                </p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Printing profile">
                  <select className={selectClass}>
                    <option>DTF — Cotton standard</option>
                    <option>DTF — Heavy fabric</option>
                  </select>
                </Field>
                <Field label="Compatible print zones">
                  <select className={selectClass}>
                    <option>Front, back, chest and sleeves</option>
                  </select>
                </Field>
                <Field label="Printable width (example, mm)">
                  <input className={inputClass} defaultValue="280" />
                </Field>
                <Field label="Printable height (example, mm)">
                  <input className={inputClass} defaultValue="350" />
                </Field>
              </div>
              <div className="mt-6">
                <TagEditor
                  label="Available print sizes"
                  values={["Small", "Medium", "Large", "A4 example", "A3 example"]}
                  onChange={() => {}}
                  placeholder="Add print size"
                />
              </div>
              <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-3 text-[11px] leading-5 text-amber-800">
                Example dimensions are shown for interface planning only. Confirm each measurement
                against actual garment templates and production equipment before saving.
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function GarmentArt({ back = false, activeZone }: { back?: boolean; activeZone?: string }) {
  return (
    <svg width="150" height="175" viewBox="0 0 150 175" fill="none">
      <path
        d="M50 17 15 37l13 31 17-8v98h60V60l17 8 13-31-35-20c-5 12-13 17-25 17S55 29 50 17Z"
        fill="#fff"
        stroke="#94a3b8"
        strokeWidth="2"
      />
      {!back && (
        <>
          <rect
            x="61"
            y="49"
            width="28"
            height="42"
            rx="2"
            fill={activeZone === "Front centre" ? "#c7d2fe" : "#f1f5f9"}
            stroke={activeZone === "Front centre" ? "#4f46e5" : "#cbd5e1"}
            strokeDasharray="3 3"
          />
          <rect
            x="50"
            y="43"
            width="15"
            height="15"
            rx="2"
            fill={activeZone === "Left chest" ? "#c7d2fe" : "#f8fafc"}
            stroke={activeZone === "Left chest" ? "#4f46e5" : "#cbd5e1"}
            strokeDasharray="2 2"
          />
        </>
      )}
      {back && (
        <rect
          x="57"
          y="42"
          width="36"
          height="53"
          rx="2"
          fill={activeZone === "Back" ? "#c7d2fe" : "#f1f5f9"}
          stroke={activeZone === "Back" ? "#4f46e5" : "#cbd5e1"}
          strokeDasharray="3 3"
        />
      )}
    </svg>
  );
}

const designs = [
  {
    name: "Coastal Lines",
    category: "Abstract",
    products: "T-Shirts, Mouse Pads",
    zones: "Front, Back",
    status: "Active",
    tone: "from-indigo-200 to-blue-100",
  },
  {
    name: "Malpe Sunset",
    category: "Places",
    products: "T-Shirts, Mugs",
    zones: "Front, Wrap",
    status: "Active",
    tone: "from-orange-200 to-rose-100",
  },
  {
    name: "Udupi Type",
    category: "Typography",
    products: "T-Shirts, Pants",
    zones: "Front, Left leg",
    status: "Active",
    tone: "from-emerald-200 to-teal-100",
  },
  {
    name: "Tiger Crest",
    category: "Illustration",
    products: "T-Shirts",
    zones: "Left chest, Back",
    status: "Inactive",
    tone: "from-amber-200 to-yellow-100",
  },
  {
    name: "Karavali Waves",
    category: "Abstract",
    products: "All products",
    zones: "Front, Back, Wrap",
    status: "Active",
    tone: "from-cyan-200 to-indigo-100",
  },
  {
    name: "Yakshagana Mark",
    category: "Culture",
    products: "T-Shirts, Mugs",
    zones: "Front, Left chest",
    status: "Active",
    tone: "from-red-200 to-amber-100",
  },
];

function Artwork({ tone, name }: { tone: string; name: string }) {
  return (
    <div
      className={`relative grid aspect-[4/3] place-items-center overflow-hidden bg-gradient-to-br ${tone}`}
    >
      <div className="absolute size-28 rotate-12 rounded-full border-[16px] border-white/40" />
      <div className="relative text-center text-sm font-bold uppercase tracking-[0.18em] text-slate-700/80">
        {name.split(" ")[0]}
        <div className="mx-auto mt-2 h-0.5 w-10 bg-slate-700/50" />
      </div>
    </div>
  );
}

export function DesignLibraryPage() {
  const [view, setView] = useState<"grid" | "table">("grid");
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);
  return (
    <>
      <PageHeader
        title="Design Library"
        subtitle="Manage predefined artwork available for product customization."
        action={
          <button
            onClick={() => setUploading(true)}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            {icons.upload}Upload Design
          </button>
        }
      />
      {uploading && (
        <div className="mb-6 rounded-lg border border-primary/30 bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold">Upload design</h2>
              <p className="mt-1 text-xs text-muted">
                Add production-ready artwork and publishing details.
              </p>
            </div>
            <button
              onClick={() => setUploading(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              {icons.close}
            </button>
          </div>
          <div className="grid gap-6 p-5 lg:grid-cols-[1fr_280px]">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Design name" required>
                <input className={inputClass} placeholder="e.g. Coastal Lines" />
              </Field>
              <Field label="Category">
                <select className={selectClass}>
                  <option>Abstract</option>
                  <option>Typography</option>
                  <option>Places</option>
                  <option>Culture</option>
                </select>
              </Field>
              <div className="sm:col-span-2">
                <Field label="Description">
                  <textarea
                    className="min-h-20 w-full rounded-md border border-border p-3 text-xs outline-none focus:border-primary"
                    placeholder="Describe the artwork and recommended use."
                  />
                </Field>
              </div>
              <Field label="Compatible products">
                <select
                  multiple
                  className="h-24 w-full rounded-md border border-border p-2 text-xs"
                >
                  <option>T-Shirts</option>
                  <option>Pants</option>
                  <option>Mouse Pads</option>
                  <option>Coffee Mugs</option>
                </select>
              </Field>
              <Field label="Compatible print zones">
                <select
                  multiple
                  className="h-24 w-full rounded-md border border-border p-2 text-xs"
                >
                  <option>Front centre</option>
                  <option>Left chest</option>
                  <option>Back</option>
                  <option>Left sleeve</option>
                </select>
              </Field>
              <Field label="Supported print sizes">
                <input className={inputClass} placeholder="Small, Medium, Large" />
              </Field>
              <Field label="Status">
                <select className={selectClass}>
                  <option>Draft</option>
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </Field>
            </div>
            <div>
              <Field label="Artwork upload">
                <button
                  onClick={() => setPreview(true)}
                  className="grid aspect-square w-full place-items-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-center hover:border-primary"
                >
                  <span>
                    <span className="mx-auto mb-2 grid size-9 place-items-center rounded-full bg-white text-primary shadow-sm">
                      {icons.upload}
                    </span>
                    <span className="block text-xs font-semibold text-slate-600">
                      {preview ? "Artwork uploaded" : "Choose artwork file"}
                    </span>
                    <span className="mt-1 block text-[10px] text-muted">
                      PNG, SVG or production PDF
                    </span>
                  </span>
                </button>
              </Field>
              {preview && (
                <button className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border border-border py-2 text-xs font-semibold text-primary">
                  {icons.eye}Preview artwork
                </button>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-border px-5 py-4">
            <button
              onClick={() => setUploading(false)}
              className="rounded-md border border-border px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Save draft
            </button>
            <button
              onClick={() => setUploading(false)}
              className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white"
            >
              Publish design
            </button>
          </div>
        </div>
      )}
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <input className={`${inputClass} pl-3`} placeholder="Search design library..." />
        </div>
        <div className="flex items-center gap-2">
          <select className="h-9 rounded-md border border-border bg-white px-3 text-xs text-slate-600">
            <option>All categories</option>
            <option>Abstract</option>
            <option>Typography</option>
            <option>Culture</option>
          </select>
          <div className="flex rounded-md border border-border bg-white p-1">
            <button
              aria-label="Grid view"
              onClick={() => setView("grid")}
              className={`grid size-7 place-items-center rounded ${view === "grid" ? "bg-primary-soft text-primary" : "text-slate-400"}`}
            >
              {icons.grid}
            </button>
            <button
              aria-label="Table view"
              onClick={() => setView("table")}
              className={`grid size-7 place-items-center rounded ${view === "table" ? "bg-primary-soft text-primary" : "text-slate-400"}`}
            >
              {icons.list}
            </button>
          </div>
        </div>
      </div>
      {view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {designs.map((design) => (
            <div
              key={design.name}
              className="overflow-hidden rounded-lg border border-border bg-white shadow-card"
            >
              <Artwork tone={design.tone} name={design.name} />
              <div className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-semibold">{design.name}</div>
                    <div className="mt-1 text-[10px] text-muted">{design.category}</div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-semibold ${design.status === "Active" ? "bg-green-50 text-success" : "bg-slate-100 text-slate-500"}`}
                  >
                    {design.status}
                  </span>
                </div>
                <div className="mt-3 border-t border-slate-100 pt-3 text-[10px] leading-5 text-muted">
                  <div>
                    <span className="font-semibold text-slate-500">Products:</span>{" "}
                    {design.products}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Zones:</span> {design.zones}
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <button className="flex-1 rounded-md border border-border py-1.5 text-[11px] font-semibold text-slate-600">
                    Edit
                  </button>
                  <button className="grid w-8 place-items-center rounded-md border border-border text-slate-500">
                    {icons.eye}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-slate-50">
              <tr>
                {["Design", "Category", "Compatible products", "Print zones", "Status", ""].map(
                  (head) => (
                    <th
                      key={head}
                      className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted"
                    >
                      {head}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {designs.map((design) => (
                <tr key={design.name}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className={`size-10 rounded bg-gradient-to-br ${design.tone}`} />
                      <span className="text-xs font-semibold">{design.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{design.category}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{design.products}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{design.zones}</td>
                  <td className="px-4 py-3 text-xs">{design.status}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-primary">Edit</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const zoneData = [
  { name: "Front centre", width: "280", height: "350", sizes: "S, M, L", status: true },
  { name: "Left chest", width: "100", height: "100", sizes: "S, M", status: true },
  { name: "Back", width: "280", height: "380", sizes: "M, L", status: true },
  { name: "Left sleeve", width: "80", height: "120", sizes: "S", status: false },
  { name: "Right sleeve", width: "80", height: "120", sizes: "S", status: false },
];

export function CustomizationPage() {
  const [product, setProduct] = useState("Classic Cotton T-Shirt");
  const [zone, setZone] = useState("Front centre");
  const selected = zoneData.find((item) => item.name === zone)!;
  const pants = product.includes("Pants");
  return (
    <>
      <PageHeader
        title="Customization Settings"
        subtitle="Configure customer choices and printable areas for each product."
        action={
          <button className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white">
            Save configuration
          </button>
        }
      />
      <div className="mb-6 rounded-lg border border-border bg-white p-4 shadow-card">
        <Field label="Product">
          <select
            value={product}
            onChange={(event) => {
              setProduct(event.target.value);
              setZone(event.target.value.includes("Pants") ? "Left thigh" : "Front centre");
            }}
            className={`${selectClass} max-w-md`}
          >
            <option>Classic Cotton T-Shirt</option>
            <option>Oversized T-Shirt</option>
            <option>Custom Printed Pants</option>
          </select>
        </Field>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-lg border border-border bg-white shadow-card">
          <div className="border-b border-border p-5">
            <h2 className="text-sm font-semibold">Product customization</h2>
            <p className="mt-1 text-xs text-muted">Customer-selectable options for {product}.</p>
          </div>
          <div className="grid gap-5 p-5 sm:grid-cols-2">
            <Field label="Available colours">
              <div className="flex h-10 items-center gap-2 rounded-md border border-border px-3">
                {["bg-black", "bg-white", "bg-slate-800", "bg-red-800"].map((color) => (
                  <span
                    key={color}
                    className={`size-5 rounded-full border border-slate-300 ${color}`}
                  />
                ))}
                <button className="ml-auto text-[11px] font-semibold text-primary">Edit</button>
              </div>
            </Field>
            <Field label="Available materials">
              <input className={inputClass} defaultValue="180 GSM Cotton, 220 GSM Cotton" />
            </Field>
            <Field label="Available sizes">
              <input className={inputClass} defaultValue="S, M, L, XL, XXL" />
            </Field>
            <Field label="Maximum designs per product">
              <input type="number" className={inputClass} defaultValue="2" />
            </Field>
            <Field label="Allowed print dimensions">
              <input className={inputClass} defaultValue="Defined per print zone" />
            </Field>
            <Field label="Compatible predefined designs">
              <select className={selectClass}>
                <option>6 selected designs</option>
              </select>
            </Field>
          </div>
        </div>
        <div className="rounded-lg border border-border bg-white shadow-card">
          <div className="border-b border-border p-5">
            <h2 className="text-sm font-semibold">Print zone preview</h2>
            <p className="mt-1 text-xs text-muted">Select a highlighted zone to configure it.</p>
          </div>
          <div className="grid min-h-72 place-items-center bg-slate-50 p-5">
            {pants ? (
              <div className="text-center">
                <svg width="150" height="190" viewBox="0 0 150 190">
                  <path
                    d="M35 15h80l-8 158-31-6-2-86-2 86-31 6L35 15Z"
                    fill="white"
                    stroke="#94a3b8"
                    strokeWidth="2"
                  />
                  <rect
                    x="42"
                    y="44"
                    width="24"
                    height="48"
                    rx="2"
                    fill="#c7d2fe"
                    stroke="#4f46e5"
                    strokeDasharray="3 3"
                  />
                  <rect
                    x="84"
                    y="95"
                    width="20"
                    height="38"
                    rx="2"
                    fill="#f1f5f9"
                    stroke="#cbd5e1"
                    strokeDasharray="3 3"
                  />
                </svg>
                <div className="mt-2 text-[10px] text-muted">Example pants zone layout</div>
              </div>
            ) : (
              <div className="flex gap-5">
                <button onClick={() => setZone(zone === "Back" ? "Front centre" : zone)}>
                  <GarmentArt activeZone={zone} />
                </button>
                <button onClick={() => setZone("Back")}>
                  <GarmentArt back activeZone={zone} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[280px_1fr]">
        <div className="rounded-lg border border-border bg-white p-3 shadow-card">
          <div className="px-2 pb-3 text-xs font-semibold">Print zones</div>
          <div className="space-y-1">
            {(pants
              ? ["Left thigh", "Right thigh", "Left lower leg", "Right lower leg"]
              : zoneData.map((item) => item.name)
            ).map((item) => (
              <button
                key={item}
                onClick={() => setZone(item)}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-xs font-medium ${zone === item ? "bg-primary-soft text-primary" : "text-slate-600 hover:bg-slate-50"}`}
              >
                <span>{item}</span>
                <span
                  className={`size-1.5 rounded-full ${zoneData.find((data) => data.name === item)?.status === false ? "bg-slate-300" : "bg-success"}`}
                />
              </button>
            ))}
          </div>
          <button className="mt-3 flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-slate-300 py-2 text-[11px] font-semibold text-slate-500">
            {icons.plus}Add custom zone
          </button>
        </div>
        <div className="rounded-lg border border-border bg-white p-5 shadow-card">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Zone configuration</h2>
              <p className="mt-1 text-xs text-muted">
                Example values — verify against production templates.
              </p>
            </div>
            <Toggle checked={selected?.status ?? true} onChange={() => {}} label="Active" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Zone name">
              <input
                className={inputClass}
                value={zone}
                onChange={(event) => setZone(event.target.value)}
              />
            </Field>
            <Field label="Zone position">
              <select className={selectClass}>
                <option>{pants ? "Upper leg" : zone.includes("Back") ? "Back" : "Front"}</option>
              </select>
            </Field>
            <Field label="Printable width (mm, example)">
              <input className={inputClass} defaultValue={selected?.width ?? "120"} />
            </Field>
            <Field label="Printable height (mm, example)">
              <input className={inputClass} defaultValue={selected?.height ?? "180"} />
            </Field>
            <Field label="Available print sizes">
              <input className={inputClass} defaultValue={selected?.sizes ?? "S, M"} />
            </Field>
          </div>
        </div>
      </div>
    </>
  );
}

const pricingRules = [
  ["Heavy cotton material", "Material", "Fixed amount", "+₹50", "Active"],
  ["XXL and above", "Size", "Fixed amount", "+₹40", "Active"],
  ["Large print", "Print size", "Fixed amount", "+₹120", "Active"],
  ["Additional design", "Design count", "Fixed amount", "+₹80", "Active"],
  ["25–49 units", "Quantity", "Percentage", "−8%", "Active"],
  ["50+ units", "Quantity", "Percentage", "−12%", "Active"],
];

export function PricingRulesPage() {
  const [quantity, setQuantity] = useState(10);
  const [material, setMaterial] = useState("180 GSM Cotton");
  const [size, setSize] = useState("M");
  const [printSize, setPrintSize] = useState("Medium");
  const [designCount, setDesignCount] = useState(1);
  const base = 399 * quantity;
  const materialCharge = material === "220 GSM Cotton" ? 50 * quantity : 0;
  const sizeCharge = size === "XXL" ? 40 * quantity : 0;
  const printCharge =
    printSize === "Large" ? 120 * quantity : printSize === "Medium" ? 60 * quantity : 0;
  const designCharge = Math.max(0, designCount - 1) * 80 * quantity;
  const subtotal = base + materialCharge + sizeCharge + printCharge + designCharge;
  const discountRate = quantity >= 50 ? 0.12 : quantity >= 25 ? 0.08 : 0;
  const discount = Math.round(subtotal * discountRate);
  const total = subtotal - discount;
  return (
    <>
      <PageHeader
        title="Pricing Rules"
        subtitle="Manage product adjustments, print charges and quantity discounts."
        action={
          <div className="flex gap-2">
            <button className="h-10 rounded-md border border-border bg-white px-4 text-xs font-semibold text-slate-600">
              Review changes
            </button>
            <button className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white">
              Save pricing
            </button>
          </div>
        }
      />
      <div className="mb-6 rounded-lg border border-border bg-white p-4 shadow-card">
        <Field label="Product">
          <select className={`${selectClass} max-w-md`}>
            <option>Classic Cotton T-Shirt — Base ₹399</option>
            <option>Oversized T-Shirt — Base ₹549</option>
            <option>Custom Printed Pants — Base ₹699</option>
          </select>
        </Field>
      </div>
      <div className="grid gap-6 2xl:grid-cols-[1.4fr_0.8fr]">
        <div className="space-y-6">
          <div className="rounded-lg border border-border bg-white shadow-card">
            <div className="flex items-center justify-between border-b border-border p-5">
              <div>
                <h2 className="text-sm font-semibold">Pricing rules</h2>
                <p className="mt-1 text-xs text-muted">
                  All adjustments applied after the product base price.
                </p>
              </div>
              <button className="flex items-center gap-1 text-xs font-semibold text-primary">
                {icons.plus}Add rule
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left">
                <thead className="bg-slate-50">
                  <tr>
                    {["Rule", "Applies to", "Adjustment type", "Value", "Status", ""].map(
                      (head) => (
                        <th
                          key={head}
                          className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted"
                        >
                          {head}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pricingRules.map((rule) => (
                    <tr key={rule[0]}>
                      <td className="px-4 py-3 text-xs font-semibold">{rule[0]}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{rule[1]}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{rule[2]}</td>
                      <td
                        className={`px-4 py-3 text-xs font-semibold ${rule[3].startsWith("−") ? "text-success" : ""}`}
                      >
                        {rule[3]}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-semibold text-success">
                          {rule[4]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-primary">Edit</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="rounded-lg border border-border bg-white p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Variant-based pricing</h2>
                <p className="mt-1 text-xs text-muted">
                  Override the base price for specific variants.
                </p>
              </div>
              <button className="text-xs font-semibold text-primary">Manage variants</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["Regular cotton", "₹399"],
                ["Heavy cotton", "₹449"],
                ["Premium oversized", "₹549"],
              ].map(([name, price]) => (
                <div key={name} className="rounded-md border border-border p-3">
                  <div className="text-[10px] text-muted">{name}</div>
                  <div className="mt-1 text-sm font-bold">{price}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="h-fit rounded-lg border border-border bg-white shadow-card 2xl:sticky 2xl:top-24">
          <div className="border-b border-border p-5">
            <h2 className="text-sm font-semibold">Pricing calculator</h2>
            <p className="mt-1 text-xs text-muted">
              Preview the estimated selling price before saving.
            </p>
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-2 2xl:grid-cols-1">
            <Field label="Colour">
              <select className={selectClass}>
                <option>Black</option>
                <option>White</option>
                <option>Navy</option>
              </select>
            </Field>
            <Field label="Material">
              <select
                value={material}
                onChange={(event) => setMaterial(event.target.value)}
                className={selectClass}
              >
                <option>180 GSM Cotton</option>
                <option>220 GSM Cotton</option>
              </select>
            </Field>
            <Field label="Size">
              <select
                value={size}
                onChange={(event) => setSize(event.target.value)}
                className={selectClass}
              >
                <option>M</option>
                <option>L</option>
                <option>XL</option>
                <option>XXL</option>
              </select>
            </Field>
            <Field label="Print size">
              <select
                value={printSize}
                onChange={(event) => setPrintSize(event.target.value)}
                className={selectClass}
              >
                <option>Small</option>
                <option>Medium</option>
                <option>Large</option>
              </select>
            </Field>
            <Field label="Number of designs">
              <input
                type="number"
                min="1"
                value={designCount}
                onChange={(event) => setDesignCount(Number(event.target.value))}
                className={inputClass}
              />
            </Field>
            <Field label="Quantity">
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(event) => setQuantity(Number(event.target.value))}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="border-t border-border bg-slate-50 p-5">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Base price ({quantity} × ₹399)</span>
                <span>₹{base.toLocaleString("en-IN")}</span>
              </div>
              {materialCharge > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Material adjustment</span>
                  <span>+₹{materialCharge.toLocaleString("en-IN")}</span>
                </div>
              )}
              {sizeCharge > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Size adjustment</span>
                  <span>+₹{sizeCharge.toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Print size charge</span>
                <span>+₹{printCharge.toLocaleString("en-IN")}</span>
              </div>
              {designCharge > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Additional designs</span>
                  <span>+₹{designCharge.toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between text-success">
                <span>Quantity discount ({discountRate * 100}%)</span>
                <span>−₹{discount.toLocaleString("en-IN")}</span>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between border-t border-border pt-4">
              <div>
                <div className="text-[10px] uppercase tracking-wide text-muted">
                  Final estimated price
                </div>
                <div className="mt-1 text-2xl font-bold">₹{total.toLocaleString("en-IN")}</div>
              </div>
              <div className="text-right text-[10px] text-muted">
                ₹{Math.round(total / quantity).toLocaleString("en-IN")} per item
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
