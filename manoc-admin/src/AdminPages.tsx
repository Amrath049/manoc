import { useEffect, useState, type ReactNode } from "react";
import { ApiError, apiRequest } from "./lib/api";
import { resolveMediaUrl, uploadFileToStorage } from "./lib/uploads";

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
          className={`pointer-events-none absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-4" : "translate-x-0"}`}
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

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

interface PrintProfileItem {
  id: string;
  name: string;
  printingMethod: string;
}

interface PrintZoneItem {
  id: string;
  name: string;
  slug: string;
  side: string;
}

interface PrintSizeItem {
  id: string;
  name: string;
  width: number;
  height: number;
  unit: string;
}

interface AdminProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  skuPrefix: string;
  categoryId: string;
  status: string;
  basePrice: number;
  isCustomizable: boolean;
  allowPredefinedDesigns: boolean;
  allowCustomerUploads: boolean;
  badge: string | null;
  images: Array<{
    id: string;
    isPrimary: boolean;
    fileAsset: { id: string; publicUrl: string | null; originalFilename: string };
  }>;
  attributes: Array<{
    id: string;
    name: string;
    displayType: string;
    values: Array<{ id: string; value: string }>;
  }>;
  variants: Array<{
    id: string;
    sku: string;
    price: number;
    stockQuantity: number;
    reservedQuantity: number;
    isActive: boolean;
    attributeValues: Array<{ attributeValue: { value: string } }>;
  }>;
  customizationConfig: {
    isEnabled: boolean;
    allowPredefinedDesigns: boolean;
    allowCustomerUploads: boolean;
    maxDesignsPerProduct: number;
    defaultPrintProfileId: string | null;
  } | null;
  printZones: Array<{
    printZoneId: string;
    printProfileId: string | null;
    isEnabled: boolean;
    printableWidth: number;
    printableHeight: number;
    unit: string;
  }>;
  printSizes: Array<{
    printSizeId: string;
    printZoneId: string | null;
    isEnabled: boolean;
  }>;
  compatibleDesigns: Array<{ designId: string }>;
}

const productTabs = [
  "Basic Information",
  "Product Attributes",
  "Variants",
  "Customization",
  "Printing Configuration",
];

export function ProductFormPage({
  productId,
  onBack,
  onSaved,
}: {
  productId?: string | null;
  onBack: () => void;
  onSaved?: (id: string) => void;
}) {
  const [tab, setTab] = useState("Basic Information");
  const [currentId, setCurrentId] = useState<string | null>(productId ?? null);
  const [loading, setLoading] = useState(Boolean(productId));
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [profiles, setProfiles] = useState<PrintProfileItem[]>([]);
  const [allZones, setAllZones] = useState<PrintZoneItem[]>([]);
  const [allSizes, setAllSizes] = useState<PrintSizeItem[]>([]);
  const [allDesigns, setAllDesigns] = useState<Array<{ id: string; name: string }>>([]);

  // Basic Info
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [skuPrefix, setSkuPrefix] = useState("MAN-PR");
  const [basePrice, setBasePrice] = useState("399");
  const [badge, setBadge] = useState("");
  const [status, setStatus] = useState("DRAFT");
  const [images, setImages] = useState<
    Array<{ fileAssetId: string; publicUrl: string | null; isPrimary: boolean }>
  >([]);

  // Attributes
  const [attrRows, setAttrRows] = useState<
    Array<{ name: string; displayType: string; values: string[] }>
  >([
    { name: "Colour", displayType: "COLOR_SWATCH", values: ["Black", "Off-White"] },
    { name: "Material", displayType: "MATERIAL", values: ["180 GSM Cotton"] },
    { name: "Size", displayType: "SIZE", values: ["S", "M", "L", "XL"] },
  ]);

  // Variants
  const [variants, setVariants] = useState<
    Array<{
      id: string;
      label: string;
      sku: string;
      price: string;
      stockQuantity: string;
      isActive: boolean;
    }>
  >([]);

  // Customization & Printing
  const [custEnabled, setCustEnabled] = useState(true);
  const [predefined, setPredefined] = useState(true);
  const [uploads, setUploads] = useState(true);
  const [maxDesigns, setMaxDesigns] = useState("2");
  const [defaultProfileId, setDefaultProfileId] = useState("");
  const [selectedZoneIds, setSelectedZoneIds] = useState<string[]>([]);
  const [selectedSizeIds, setSelectedSizeIds] = useState<string[]>([]);
  const [selectedDesignIds, setSelectedDesignIds] = useState<string[]>([]);
  const [zoneDimensions, setZoneDimensions] = useState<
    Record<string, { width: string; height: string }>
  >({});

  useEffect(() => {
    setCurrentId(productId ?? null);
  }, [productId]);

  useEffect(() => {
    let active = true;
    async function loadLookupsAndProduct() {
      setError("");
      try {
        const [catRes, profRes, zoneRes, sizeRes, designRes] = await Promise.all([
          apiRequest<AdminCategory[]>("/admin/categories"),
          apiRequest<PrintProfileItem[]>("/admin/print-profiles"),
          apiRequest<PrintZoneItem[]>("/admin/print-zones"),
          apiRequest<PrintSizeItem[]>("/admin/print-sizes"),
          apiRequest<Array<{ id: string; name: string }>>("/admin/designs?limit=100"),
        ]);
        if (!active) return;
        setCategories(catRes.data);
        setProfiles(profRes.data);
        setAllZones(zoneRes.data);
        setAllSizes(sizeRes.data);
        setAllDesigns(designRes.data);

        if (!currentId) {
          if (catRes.data[0]) setCategoryId(catRes.data[0].id);
          if (profRes.data[0]) setDefaultProfileId(profRes.data[0].id);
          setLoading(false);
          return;
        }

        setLoading(true);
        const prodRes = await apiRequest<AdminProductDetail>(`/admin/products/${currentId}`);
        if (!active) return;
        const p = prodRes.data;
        setName(p.name);
        setDescription(p.description);
        setCategoryId(p.categoryId);
        setSkuPrefix(p.skuPrefix);
        setBasePrice(String(p.basePrice));
        setBadge(p.badge ?? "");
        setStatus(p.status);
        setImages(
          p.images.map((img) => ({
            fileAssetId: img.fileAsset.id,
            publicUrl: img.fileAsset.publicUrl,
            isPrimary: img.isPrimary,
          })),
        );

        if (p.attributes.length > 0) {
          setAttrRows(
            p.attributes.map((a) => ({
              name: a.name,
              displayType: a.displayType,
              values: a.values.map((v) => v.value),
            })),
          );
        }

        setVariants(
          p.variants.map((v) => ({
            id: v.id,
            label: v.attributeValues.map((av) => av.attributeValue.value).join(" / ") || v.sku,
            sku: v.sku,
            price: String(v.price),
            stockQuantity: String(v.stockQuantity),
            isActive: v.isActive,
          })),
        );

        setCustEnabled(p.customizationConfig?.isEnabled ?? p.isCustomizable);
        setPredefined(p.customizationConfig?.allowPredefinedDesigns ?? p.allowPredefinedDesigns);
        setUploads(p.customizationConfig?.allowCustomerUploads ?? p.allowCustomerUploads);
        setMaxDesigns(String(p.customizationConfig?.maxDesignsPerProduct ?? 2));
        setDefaultProfileId(
          p.customizationConfig?.defaultPrintProfileId ?? profRes.data[0]?.id ?? "",
        );
        setSelectedZoneIds(p.printZones.filter((z) => z.isEnabled).map((z) => z.printZoneId));
        setSelectedSizeIds(
          Array.from(new Set(p.printSizes.filter((s) => s.isEnabled).map((s) => s.printSizeId))),
        );
        setSelectedDesignIds(p.compatibleDesigns.map((cd) => cd.designId));
        const dims: Record<string, { width: string; height: string }> = {};
        for (const pz of p.printZones) {
          dims[pz.printZoneId] = {
            width: String(pz.printableWidth),
            height: String(pz.printableHeight),
          };
        }
        setZoneDimensions(dims);
      } catch (err) {
        if (active) setError(err instanceof ApiError ? err.message : "Failed to load product data");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadLookupsAndProduct();
    return () => {
      active = false;
    };
  }, [currentId]);

  async function handleImageUpload(files: FileList | null) {
    if (!files?.length) return;
    setUploadingImage(true);
    setError("");
    try {
      const uploaded = await Promise.all(
        Array.from(files).map((file) => uploadFileToStorage(file, "PRODUCT_IMAGE")),
      );
      setImages((prev) => [
        ...prev,
        ...uploaded.map((asset, idx) => ({
          fileAssetId: asset.id,
          publicUrl: asset.publicUrl,
          isPrimary: prev.length === 0 && idx === 0,
        })),
      ]);
      setFeedback("Product image uploaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploadingImage(false);
    }
  }

  async function saveBasicProduct(targetStatus?: string) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        categoryId,
        skuPrefix: skuPrefix.trim().toUpperCase(),
        basePrice: Number(basePrice) || 0,
        badge: badge.trim() || undefined,
        status: targetStatus ?? status,
        isCustomizable: custEnabled,
        allowPredefinedDesigns: predefined,
        allowCustomerUploads: uploads,
        images: images.map((img, idx) => ({
          fileAssetId: img.fileAssetId,
          isPrimary: img.isPrimary,
          sortOrder: idx,
        })),
      };

      if (currentId) {
        await apiRequest(`/admin/products/${currentId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setFeedback("Product basic details saved.");
      } else {
        const res = await apiRequest<{ id: string }>("/admin/products", {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            attributes: attrRows
              .filter((a) => a.name.trim() && a.values.length > 0)
              .map((a) => ({
                name: a.name.trim(),
                displayType: a.displayType,
                values: a.values.map((v) => ({ value: v })),
              })),
          }),
        });
        setCurrentId(res.data.id);
        onSaved?.(res.data.id);
        setFeedback("Product created! You can now generate variants and customize print zones.");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  }

  async function saveAttributes() {
    if (!currentId) {
      setError("Save Basic Information first before syncing attributes.");
      return;
    }
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await apiRequest(`/admin/products/${currentId}/attributes`, {
        method: "PUT",
        body: JSON.stringify({
          attributes: attrRows
            .filter((a) => a.name.trim())
            .map((a) => ({
              name: a.name.trim(),
              displayType: a.displayType,
              values: a.values.map((v) => ({ value: v })),
            })),
        }),
      });
      setFeedback("Attributes saved. Use Variants tab to generate missing combinations.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save attributes");
    } finally {
      setSaving(false);
    }
  }

  async function regenerateVariants() {
    if (!currentId) {
      setError("Save the product first.");
      return;
    }
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const gen = await apiRequest<{ createdCount: number }>(
        `/admin/products/${currentId}/variants/generate`,
        {
          method: "POST",
          body: JSON.stringify({
            defaultPrice: Number(basePrice) || 0,
            defaultStock: 10,
          }),
        },
      );
      const prodRes = await apiRequest<AdminProductDetail>(`/admin/products/${currentId}`);
      setVariants(
        prodRes.data.variants.map((v) => ({
          id: v.id,
          label: v.attributeValues.map((av) => av.attributeValue.value).join(" / ") || v.sku,
          sku: v.sku,
          price: String(v.price),
          stockQuantity: String(v.stockQuantity),
          isActive: v.isActive,
        })),
      );
      setFeedback(`Generated ${gen.data.createdCount} new variant combinations.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to generate variants");
    } finally {
      setSaving(false);
    }
  }

  async function saveVariantRow(variantId: string) {
    const row = variants.find((v) => v.id === variantId);
    if (!row) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await apiRequest(`/admin/variants/${variantId}`, {
        method: "PATCH",
        body: JSON.stringify({
          sku: row.sku.trim(),
          price: Number(row.price),
          stockQuantity: Number(row.stockQuantity),
          isActive: row.isActive,
        }),
      });
      setFeedback(`Saved variant ${row.sku}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update variant");
    } finally {
      setSaving(false);
    }
  }

  async function saveCustomizationAndPrinting() {
    if (!currentId) {
      setError("Save Basic Information first before configuring customization.");
      return;
    }
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await apiRequest(`/admin/products/${currentId}/customization-config`, {
        method: "PUT",
        body: JSON.stringify({
          isEnabled: custEnabled,
          allowPredefinedDesigns: predefined,
          allowCustomerUploads: uploads,
          maxDesignsPerProduct: Math.max(1, Number(maxDesigns) || 2),
          defaultPrintProfileId: defaultProfileId || null,
          printZones: selectedZoneIds.map((zoneId) => ({
            printZoneId: zoneId,
            printProfileId: defaultProfileId || null,
            isEnabled: true,
            printableWidth: Number(zoneDimensions[zoneId]?.width ?? 280),
            printableHeight: Number(zoneDimensions[zoneId]?.height ?? 350),
            unit: "MM",
          })),
          printSizes: selectedSizeIds.map((sizeId) => ({
            printSizeId: sizeId,
            isEnabled: true,
          })),
          compatibleDesignIds: selectedDesignIds,
        }),
      });
      setFeedback("Customization & printing configuration saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save customization config");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-xs text-muted">
        Loading product workspace…
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={currentId ? `Edit Product${name ? ` · ${name}` : ""}` : "Add Product"}
        subtitle="Set up product details, attributes, variants, and customization options."
        onBack={onBack}
        action={
          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveBasicProduct("DRAFT")}
              className="h-10 rounded-md border border-border bg-white px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
            >
              Save draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveBasicProduct("ACTIVE")}
              className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save & publish"}
            </button>
          </div>
        }
      />

      {feedback && (
        <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-success">
          {feedback}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-danger">
          {error}
        </div>
      )}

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
                      <input
                        className={inputClass}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Classic Cotton T-Shirt"
                      />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Description" required>
                      <textarea
                        className="min-h-28 w-full rounded-md border border-border p-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Comfortable round-neck cotton T-shirt suitable for DTF printing."
                      />
                    </Field>
                  </div>
                  <Field label="Category" required>
                    <select
                      className={selectClass}
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="SKU prefix" required hint="Used when generating variant SKUs">
                    <input
                      className={inputClass}
                      value={skuPrefix}
                      onChange={(e) => setSkuPrefix(e.target.value.toUpperCase())}
                    />
                  </Field>
                  <Field label="Base price (INR ₹)" required>
                    <input
                      type="number"
                      min="0"
                      className={inputClass}
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                    />
                  </Field>
                  <Field label="Badge (optional)" hint="e.g. BESTSELLER, NEW ARRIVAL">
                    <input
                      className={inputClass}
                      value={badge}
                      onChange={(e) => setBadge(e.target.value)}
                    />
                  </Field>
                </div>
              </div>
              <div className="space-y-5">
                <Field label="Product images" hint="PNG, JPG or WEBP. Up to 8 images.">
                  <div className="grid grid-cols-3 gap-2">
                    {images.map((img, idx) => (
                      <div
                        key={img.fileAssetId}
                        className="group relative aspect-square overflow-hidden rounded-md border border-border bg-slate-50"
                      >
                        {img.publicUrl ? (
                          <img
                            src={resolveMediaUrl(img.publicUrl)}
                            alt="Product"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full place-items-center text-[10px] text-muted">
                            Uploaded
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) =>
                              prev.map((item, i) => ({ ...item, isPrimary: i === idx })),
                            )
                          }
                          className={`absolute bottom-1 left-1 rounded px-1.5 py-0.5 text-[9px] font-semibold ${img.isPrimary ? "bg-primary text-white" : "bg-white/90 text-slate-600"}`}
                        >
                          {img.isPrimary ? "Primary" : "Set main"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute right-1 top-1 hidden rounded bg-white/90 p-0.5 text-danger group-hover:block"
                        >
                          {icons.close}
                        </button>
                      </div>
                    ))}
                    <label className="grid aspect-square cursor-pointer place-items-center rounded-md border border-dashed border-slate-300 text-slate-400 hover:border-primary hover:text-primary">
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingImage}
                        className="sr-only"
                        onChange={(e) => {
                          void handleImageUpload(e.target.files);
                          e.target.value = "";
                        }}
                      />
                      {uploadingImage ? (
                        <span className="text-[10px]">…</span>
                      ) : (
                        icons.plus
                      )}
                    </label>
                  </div>
                </Field>
                <Toggle
                  checked={status === "ACTIVE"}
                  onChange={(val) => setStatus(val ? "ACTIVE" : "INACTIVE")}
                  label="Product active"
                  description="Visible to customers and available for orders."
                />
              </div>
            </div>
          )}

          {tab === "Product Attributes" && (
            <div className="max-w-3xl space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">Product attributes</h2>
                  <p className="mt-1 text-xs text-muted">
                    Define choices customers can select. Save attributes before regenerating
                    variants.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setAttrRows((prev) => [
                        ...prev,
                        { name: "Fit", displayType: "TEXT", values: [] },
                      ])
                    }
                    className="flex items-center gap-1 rounded-md border border-border px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {icons.plus}Add attribute
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveAttributes()}
                    className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                  >
                    Save attributes
                  </button>
                </div>
              </div>
              {attrRows.map((attr, idx) => (
                <div key={idx} className="space-y-3 rounded-md border border-border p-4">
                  <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
                    <Field label="Attribute name">
                      <input
                        className={inputClass}
                        value={attr.name}
                        onChange={(e) =>
                          setAttrRows((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, name: e.target.value } : row,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="Display type">
                      <select
                        className={selectClass}
                        value={attr.displayType}
                        onChange={(e) =>
                          setAttrRows((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, displayType: e.target.value } : row,
                            ),
                          )
                        }
                      >
                        <option value="COLOR_SWATCH">Color swatch</option>
                        <option value="MATERIAL">Material</option>
                        <option value="SIZE">Size</option>
                        <option value="TEXT">Text</option>
                      </select>
                    </Field>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => setAttrRows((prev) => prev.filter((_, i) => i !== idx))}
                        className="h-10 rounded-md border border-border px-3 text-xs text-danger hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <TagEditor
                    label={`Values for ${attr.name || "attribute"}`}
                    values={attr.values}
                    onChange={(values) =>
                      setAttrRows((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, values } : row)),
                      )
                    }
                    placeholder="Type value and press Enter"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === "Variants" && (
            <div>
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-sm font-semibold">Variant combinations</h2>
                  <p className="mt-1 text-xs text-muted">
                    {variants.length} active/inactive combinations for this product.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void regenerateVariants()}
                  className="rounded-md border border-border px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                >
                  Regenerate missing combinations
                </button>
              </div>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full min-w-[820px] text-left">
                  <thead className="bg-slate-50">
                    <tr>
                      {["Enabled", "Combination", "SKU", "Variant price", "Stock qty.", ""].map(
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
                    {variants.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-xs text-muted">
                          No variants yet. Save the product and click “Regenerate missing
                          combinations”.
                        </td>
                      </tr>
                    ) : (
                      variants.map((variant) => (
                        <tr
                          key={variant.id}
                          className={!variant.isActive ? "bg-slate-50/60 opacity-70" : ""}
                        >
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={variant.isActive}
                              onChange={(event) =>
                                setVariants((prev) =>
                                  prev.map((v) =>
                                    v.id === variant.id
                                      ? { ...v, isActive: event.target.checked }
                                      : v,
                                  ),
                                )
                              }
                              className="size-4 accent-primary"
                            />
                          </td>
                          <td className="px-4 py-3 text-xs font-medium">{variant.label}</td>
                          <td className="px-4 py-3">
                            <input
                              value={variant.sku}
                              onChange={(event) =>
                                setVariants((prev) =>
                                  prev.map((v) =>
                                    v.id === variant.id ? { ...v, sku: event.target.value } : v,
                                  ),
                                )
                              }
                              className="h-8 w-44 rounded border border-border px-2 font-mono text-[11px] outline-none focus:border-primary"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex h-8 w-24 items-center rounded border border-border bg-white px-2 text-xs">
                              <span className="text-muted">₹</span>
                              <input
                                type="number"
                                value={variant.price}
                                onChange={(event) =>
                                  setVariants((prev) =>
                                    prev.map((v) =>
                                      v.id === variant.id
                                        ? { ...v, price: event.target.value }
                                        : v,
                                    ),
                                  )
                                }
                                className="min-w-0 flex-1 pl-1 outline-none"
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              value={variant.stockQuantity}
                              onChange={(event) =>
                                setVariants((prev) =>
                                  prev.map((v) =>
                                    v.id === variant.id
                                      ? { ...v, stockQuantity: event.target.value }
                                      : v,
                                  ),
                                )
                              }
                              className="h-8 w-20 rounded border border-border px-2 text-xs outline-none focus:border-primary"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void saveVariantRow(variant.id)}
                              className="rounded border border-border px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-indigo-50"
                            >
                              Save
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "Customization" && (
            <div className="max-w-3xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">Customization options</h2>
                  <p className="mt-1 text-xs text-muted">
                    Control how customers personalize this product.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveCustomizationAndPrinting()}
                  className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  Save customization
                </button>
              </div>
              <Toggle
                checked={custEnabled}
                onChange={setCustEnabled}
                label="Enable customization for this product"
                description="Master toggle for both predefined designs and customer uploads."
              />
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
                  <input
                    type="number"
                    min="1"
                    max="10"
                    className={inputClass}
                    value={maxDesigns}
                    onChange={(e) => setMaxDesigns(e.target.value)}
                  />
                </Field>
                <Field label="Enabled print zones">
                  <div className="space-y-1.5 rounded-md border border-border p-3">
                    {allZones.map((zone) => (
                      <label key={zone.id} className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={selectedZoneIds.includes(zone.id)}
                          onChange={(e) =>
                            setSelectedZoneIds((prev) =>
                              e.target.checked
                                ? [...prev, zone.id]
                                : prev.filter((id) => id !== zone.id),
                            )
                          }
                          className="accent-primary"
                        />
                        {zone.name} ({zone.side})
                      </label>
                    ))}
                  </div>
                </Field>
              </div>
              <Field label="Compatible MANOC designs">
                <div className="flex flex-wrap gap-2 rounded-md border border-border p-3">
                  {allDesigns.map((design) => (
                    <label
                      key={design.id}
                      className="flex items-center gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={selectedDesignIds.includes(design.id)}
                        onChange={(e) =>
                          setSelectedDesignIds((prev) =>
                            e.target.checked
                              ? [...prev, design.id]
                              : prev.filter((id) => id !== design.id),
                          )
                        }
                        className="accent-primary"
                      />
                      {design.name}
                    </label>
                  ))}
                  {allDesigns.length === 0 && (
                    <span className="text-xs text-muted">No designs in library yet.</span>
                  )}
                </div>
              </Field>
            </div>
          )}

          {tab === "Printing Configuration" && (
            <div className="max-w-4xl space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">Printing configuration</h2>
                  <p className="mt-1 text-xs text-muted">
                    Configure DTF printing profile, printable zone dimensions, and allowed print
                    sizes.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveCustomizationAndPrinting()}
                  className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  Save printing config
                </button>
              </div>
              <Field label="Default printing profile">
                <select
                  className={`${selectClass} max-w-md`}
                  value={defaultProfileId}
                  onChange={(e) => setDefaultProfileId(e.target.value)}
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.printingMethod})
                    </option>
                  ))}
                </select>
              </Field>
              {selectedZoneIds.length > 0 && (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-700">
                    Printable dimensions (mm) per enabled zone
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {selectedZoneIds.map((zoneId) => {
                      const z = allZones.find((item) => item.id === zoneId);
                      const dims = zoneDimensions[zoneId] ?? { width: "280", height: "350" };
                      return (
                        <div key={zoneId} className="rounded-md border border-border p-3">
                          <div className="mb-2 text-xs font-semibold">{z?.name ?? zoneId}</div>
                          <div className="grid grid-cols-2 gap-2">
                            <Field label="Width (mm)">
                              <input
                                type="number"
                                className={inputClass}
                                value={dims.width}
                                onChange={(e) =>
                                  setZoneDimensions((prev) => ({
                                    ...prev,
                                    [zoneId]: { ...dims, width: e.target.value },
                                  }))
                                }
                              />
                            </Field>
                            <Field label="Height (mm)">
                              <input
                                type="number"
                                className={inputClass}
                                value={dims.height}
                                onChange={(e) =>
                                  setZoneDimensions((prev) => ({
                                    ...prev,
                                    [zoneId]: { ...dims, height: e.target.value },
                                  }))
                                }
                              />
                            </Field>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <Field label="Allowed print sizes">
                <div className="flex flex-wrap gap-2 rounded-md border border-border p-3">
                  {allSizes.map((sz) => (
                    <label
                      key={sz.id}
                      className="flex items-center gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={selectedSizeIds.includes(sz.id)}
                        onChange={(e) =>
                          setSelectedSizeIds((prev) =>
                            e.target.checked
                              ? [...prev, sz.id]
                              : prev.filter((id) => id !== sz.id),
                          )
                        }
                        className="accent-primary"
                      />
                      {sz.name}
                    </label>
                  ))}
                </div>
              </Field>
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
            fill={activeZone?.toLowerCase().includes("front") ? "#c7d2fe" : "#f1f5f9"}
            stroke={activeZone?.toLowerCase().includes("front") ? "#4f46e5" : "#cbd5e1"}
            strokeDasharray="3 3"
          />
          <rect
            x="50"
            y="43"
            width="15"
            height="15"
            rx="2"
            fill={activeZone?.toLowerCase().includes("chest") ? "#c7d2fe" : "#f8fafc"}
            stroke={activeZone?.toLowerCase().includes("chest") ? "#4f46e5" : "#cbd5e1"}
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
          fill={activeZone?.toLowerCase().includes("back") ? "#c7d2fe" : "#f1f5f9"}
          stroke={activeZone?.toLowerCase().includes("back") ? "#4f46e5" : "#cbd5e1"}
          strokeDasharray="3 3"
        />
      )}
    </svg>
  );
}

interface AdminDesignRow {
  id: string;
  name: string;
  category: string;
  description: string | null;
  status: string;
  fileAsset: { id: string; publicUrl: string | null; originalFilename: string };
  compatibleProducts: Array<{ product: { id: string; name: string } }>;
  compatibleZones: Array<{ printZone: { id: string; name: string } }>;
  compatibleSizes: Array<{ printSize: { id: string; name: string } }>;
}

export function DesignLibraryPage() {
  const [view, setView] = useState<"grid" | "table">("grid");
  const [designs, setDesigns] = useState<AdminDesignRow[]>([]);
  const [products, setProducts] = useState<Array<{ id: string; name: string }>>([]);
  const [zones, setZones] = useState<PrintZoneItem[]>([]);
  const [sizes, setSizes] = useState<PrintSizeItem[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Abstract");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [fileAssetId, setFileAssetId] = useState("");
  const [filePreviewUrl, setFilePreviewUrl] = useState("");
  const [compatProducts, setCompatProducts] = useState<string[]>([]);
  const [compatZones, setCompatZones] = useState<string[]>([]);
  const [compatSizes, setCompatSizes] = useState<string[]>([]);

  async function loadAll() {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: "50",
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(categoryFilter !== "All categories" ? { category: categoryFilter } : {}),
      });
      const [desRes, prodRes, zoneRes, sizeRes] = await Promise.all([
        apiRequest<AdminDesignRow[]>(`/admin/designs?${params.toString()}`),
        apiRequest<Array<{ id: string; name: string }>>("/admin/products?limit=100"),
        apiRequest<PrintZoneItem[]>("/admin/print-zones"),
        apiRequest<PrintSizeItem[]>("/admin/print-sizes"),
      ]);
      setDesigns(desRes.data);
      setProducts(prodRes.data);
      setZones(zoneRes.data);
      setSizes(sizeRes.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load design library");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, [search, categoryFilter]);

  function openNew() {
    setEditingId(null);
    setName("");
    setCategory("Abstract");
    setDescription("");
    setStatus("ACTIVE");
    setFileAssetId("");
    setFilePreviewUrl("");
    setCompatProducts([]);
    setCompatZones([]);
    setCompatSizes([]);
    setError("");
    setFormOpen(true);
  }

  function openEdit(d: AdminDesignRow) {
    setEditingId(d.id);
    setName(d.name ?? "");
    setCategory(d.category ?? "Abstract");
    setDescription(d.description ?? "");
    setStatus(d.status ?? "ACTIVE");
    setFileAssetId(d.fileAsset?.id ?? "");
    setFilePreviewUrl(resolveMediaUrl(d.fileAsset?.publicUrl ?? null));
    setCompatProducts((d.compatibleProducts ?? []).map((cp) => cp.product.id));
    setCompatZones((d.compatibleZones ?? []).map((cz) => cz.printZone.id));
    setCompatSizes((d.compatibleSizes ?? []).map((cs) => cs.printSize.id));
    setError("");
    setFormOpen(true);
  }

  async function handleFileSelect(files: FileList | null) {
    if (!files?.[0]) return;
    setUploading(true);
    setError("");
    try {
      const uploaded = await uploadFileToStorage(files[0], "DESIGN_ARTWORK");
      setFileAssetId(uploaded.id);
      setFilePreviewUrl(resolveMediaUrl(uploaded.publicUrl));
      setFeedback("Artwork uploaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Artwork upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function saveDesign(targetStatus?: string) {
    if (!name.trim() || !fileAssetId) {
      setError("Design name and uploaded artwork file are required.");
      return;
    }
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const payload = {
        name: name.trim(),
        category,
        description: description.trim() || undefined,
        status: targetStatus ?? status,
        fileAssetId,
        compatibleProductIds: compatProducts,
        compatibleZoneIds: compatZones,
        compatibleSizeIds: compatSizes,
      };
      if (editingId) {
        await apiRequest(`/admin/designs/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setFeedback("Design updated.");
      } else {
        await apiRequest("/admin/designs", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setFeedback("Design created.");
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save design");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Design Library"
        subtitle="Manage predefined artwork available for product customization."
        action={
          <button
            onClick={openNew}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            {icons.upload}Upload Design
          </button>
        }
      />

      {feedback && (
        <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-success">
          {feedback}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-danger">
          {error}
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) setFormOpen(false);
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-border bg-white shadow-popover">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold">{editingId ? `Edit design — ${name || "Design"}` : "Upload design"}</h2>
                <p className="mt-1 text-xs text-muted">
                  Update artwork, metadata, status, and product/zone/size compatibility rules.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close design editor"
                onClick={() => setFormOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                {icons.close}
              </button>
            </div>
            {error && (
              <div className="mx-5 mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-danger">
                {error}
              </div>
            )}
            <div className="grid gap-6 overflow-y-auto p-5 lg:grid-cols-[1fr_280px]">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Design name" required>
                <input
                  className={inputClass}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Coastal Lines"
                />
              </Field>
              <Field label="Category">
                <select
                  className={selectClass}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {["Abstract", "Botanical", "Typography", "Outdoors", "Places", "Culture"].map(
                    (c) => (
                      <option key={c}>{c}</option>
                    ),
                  )}
                </select>
              </Field>
              <div className="sm:col-span-2">
                <Field label="Description">
                  <textarea
                    className="min-h-20 w-full rounded-md border border-border p-3 text-xs outline-none focus:border-primary"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the artwork and recommended use."
                  />
                </Field>
              </div>
              <Field label="Compatible products">
                <div className="max-h-28 space-y-1 overflow-y-auto rounded-md border border-border p-2 text-xs">
                  {products.map((p) => (
                    <label key={p.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={compatProducts.includes(p.id)}
                        onChange={(e) =>
                          setCompatProducts((prev) =>
                            e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id),
                          )
                        }
                        className="accent-primary"
                      />
                      {p.name}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="Compatible print zones">
                <div className="max-h-28 space-y-1 overflow-y-auto rounded-md border border-border p-2 text-xs">
                  {zones.map((z) => (
                    <label key={z.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={compatZones.includes(z.id)}
                        onChange={(e) =>
                          setCompatZones((prev) =>
                            e.target.checked ? [...prev, z.id] : prev.filter((id) => id !== z.id),
                          )
                        }
                        className="accent-primary"
                      />
                      {z.name}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="Supported print sizes">
                <div className="max-h-28 space-y-1 overflow-y-auto rounded-md border border-border p-2 text-xs">
                  {sizes.map((s) => (
                    <label key={s.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={compatSizes.includes(s.id)}
                        onChange={(e) =>
                          setCompatSizes((prev) =>
                            e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id),
                          )
                        }
                        className="accent-primary"
                      />
                      {s.name}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="Status">
                <select
                  className={selectClass}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </Field>
            </div>
            <div>
              <Field label="Artwork upload" required>
                <label className="grid aspect-square w-full cursor-pointer place-items-center overflow-hidden rounded-md border border-dashed border-slate-300 bg-slate-50 text-center hover:border-primary">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml,application/pdf"
                    disabled={uploading}
                    className="sr-only"
                    onChange={(e) => {
                      void handleFileSelect(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  {filePreviewUrl ? (
                    <img
                      src={filePreviewUrl}
                      alt="Design artwork"
                      className="h-full w-full object-contain p-3"
                    />
                  ) : (
                    <span>
                      <span className="mx-auto mb-2 grid size-9 place-items-center rounded-full bg-white text-primary shadow-sm">
                        {icons.upload}
                      </span>
                      <span className="block text-xs font-semibold text-slate-600">
                        {uploading ? "Uploading…" : "Choose artwork file"}
                      </span>
                      <span className="mt-1 block text-[10px] text-muted">
                        PNG, SVG, JPG, WebP or PDF
                      </span>
                    </span>
                  )}
                </label>
              </Field>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-slate-50 px-5 py-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-md border border-border bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveDesign("DRAFT")}
                className="rounded-md border border-border bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Save draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveDesign(editingId ? status : "ACTIVE")}
                className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
              >
                {saving ? "Saving…" : editingId ? "Save changes" : "Publish design"}
              </button>
            </div>
          </div>
          </div>
        </div>
      )}

      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${inputClass} pl-3`}
            placeholder="Search design library..."
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-md border border-border bg-white px-3 text-xs text-slate-600"
          >
            <option>All categories</option>
            <option>Abstract</option>
            <option>Botanical</option>
            <option>Typography</option>
            <option>Outdoors</option>
            <option>Places</option>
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

      {loading ? (
        <div className="py-12 text-center text-xs text-muted">Loading designs…</div>
      ) : designs.length === 0 ? (
        <div className="rounded-lg border border-border bg-white py-12 text-center text-xs text-muted">
          No designs found. Upload your first MANOC artwork above.
        </div>
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {designs.map((design) => (
            <div
              key={design.id}
              className="overflow-hidden rounded-lg border border-border bg-white shadow-card"
            >
              <div className="grid aspect-[4/3] place-items-center bg-slate-100 p-4">
                {design.fileAsset.publicUrl ? (
                  <img
                    src={resolveMediaUrl(design.fileAsset.publicUrl)}
                    alt={design.name}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-xs font-semibold text-slate-500">{design.name}</span>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-semibold">{design.name}</div>
                    <div className="mt-1 text-[10px] text-muted">{design.category}</div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-semibold ${design.status === "ACTIVE" ? "bg-green-50 text-success" : "bg-slate-100 text-slate-500"}`}
                  >
                    {design.status}
                  </span>
                </div>
                <div className="mt-3 border-t border-slate-100 pt-3 text-[10px] leading-5 text-muted">
                  <div>
                    <span className="font-semibold text-slate-500">Products:</span>{" "}
                    {design.compatibleProducts.map((cp) => cp.product.name).join(", ") || "None"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Zones:</span>{" "}
                    {design.compatibleZones.map((cz) => cz.printZone.name).join(", ") || "None"}
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(design)}
                    className="flex-1 rounded-md border border-border py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Edit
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
                <tr key={design.id}>
                  <td className="px-4 py-3 text-xs font-semibold">{design.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{design.category}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {design.compatibleProducts.map((cp) => cp.product.name).join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {design.compatibleZones.map((cz) => cz.printZone.name).join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3 text-xs">{design.status}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => openEdit(design)}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function CustomizationPage() {
  const [products, setProducts] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [detail, setDetail] = useState<AdminProductDetail | null>(null);
  const [profiles, setProfiles] = useState<PrintProfileItem[]>([]);
  const [allZones, setAllZones] = useState<PrintZoneItem[]>([]);
  const [allSizes, setAllSizes] = useState<PrintSizeItem[]>([]);

  const [activeZoneId, setActiveZoneId] = useState("");
  const [isEnabled, setIsEnabled] = useState(true);
  const [allowPredefined, setAllowPredefined] = useState(true);
  const [allowUploads, setAllowUploads] = useState(true);
  const [maxDesigns, setMaxDesigns] = useState("2");
  const [defaultProfileId, setDefaultProfileId] = useState("");
  const [zoneConfig, setZoneConfig] = useState<
    Record<
      string,
      { isEnabled: boolean; width: string; height: string; profileId: string }
    >
  >({});
  const [sizeIds, setSizeIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiRequest<Array<{ id: string; name: string }>>("/admin/products?limit=100"),
      apiRequest<PrintProfileItem[]>("/admin/print-profiles"),
      apiRequest<PrintZoneItem[]>("/admin/print-zones"),
      apiRequest<PrintSizeItem[]>("/admin/print-sizes"),
    ])
      .then(([pRes, profRes, zRes, sRes]) => {
        setProducts(pRes.data);
        setProfiles(profRes.data);
        setAllZones(zRes.data);
        setAllSizes(sRes.data);
        if (pRes.data[0]) setSelectedProductId(pRes.data[0].id);
        if (zRes.data[0]) setActiveZoneId(zRes.data[0].id);
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Failed to load customization settings"),
      );
  }, []);

  useEffect(() => {
    if (!selectedProductId) return;
    apiRequest<AdminProductDetail>(`/admin/products/${selectedProductId}`)
      .then((res) => {
        const d = res.data;
        setDetail(d);
        setIsEnabled(d.customizationConfig?.isEnabled ?? d.isCustomizable);
        setAllowPredefined(
          d.customizationConfig?.allowPredefinedDesigns ?? d.allowPredefinedDesigns,
        );
        setAllowUploads(d.customizationConfig?.allowCustomerUploads ?? d.allowCustomerUploads);
        setMaxDesigns(String(d.customizationConfig?.maxDesignsPerProduct ?? 2));
        setDefaultProfileId(
          d.customizationConfig?.defaultPrintProfileId ?? profiles[0]?.id ?? "",
        );
        const map: typeof zoneConfig = {};
        for (const z of allZones) {
          const existing = d.printZones.find((pz) => pz.printZoneId === z.id);
          map[z.id] = {
            isEnabled: existing?.isEnabled ?? false,
            width: String(existing?.printableWidth ?? 280),
            height: String(existing?.printableHeight ?? 350),
            profileId: existing?.printProfileId ?? profiles[0]?.id ?? "",
          };
        }
        setZoneConfig(map);
        setSizeIds(
          Array.from(new Set(d.printSizes.filter((ps) => ps.isEnabled).map((ps) => ps.printSizeId))),
        );
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Failed to load product configuration"),
      );
  }, [selectedProductId, allZones.length, profiles.length]);

  async function saveConfiguration() {
    if (!selectedProductId) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const enabledZones = Object.entries(zoneConfig)
        .filter(([, cfg]) => cfg.isEnabled)
        .map(([printZoneId, cfg]) => ({
          printZoneId,
          printProfileId: cfg.profileId || defaultProfileId || null,
          isEnabled: true,
          printableWidth: Number(cfg.width) || 280,
          printableHeight: Number(cfg.height) || 350,
          unit: "MM",
        }));

      await apiRequest(`/admin/products/${selectedProductId}/customization-config`, {
        method: "PUT",
        body: JSON.stringify({
          isEnabled,
          allowPredefinedDesigns: allowPredefined,
          allowCustomerUploads: allowUploads,
          maxDesignsPerProduct: Math.max(1, Number(maxDesigns) || 2),
          defaultPrintProfileId: defaultProfileId || null,
          printZones: enabledZones,
          printSizes: sizeIds.map((printSizeId) => ({ printSizeId, isEnabled: true })),
        }),
      });
      setFeedback("Customization settings saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save customization settings");
    } finally {
      setSaving(false);
    }
  }

  const activeZone = allZones.find((z) => z.id === activeZoneId);
  const currentZoneCfg = zoneConfig[activeZoneId] ?? {
    isEnabled: false,
    width: "280",
    height: "350",
    profileId: defaultProfileId,
  };

  return (
    <>
      <PageHeader
        title="Customization Settings"
        subtitle="Configure customer choices and printable areas for each product."
        action={
          <button
            disabled={saving || !selectedProductId}
            onClick={() => void saveConfiguration()}
            className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save configuration"}
          </button>
        }
      />

      {feedback && (
        <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-success">
          {feedback}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-danger">
          {error}
        </div>
      )}

      <div className="mb-6 rounded-lg border border-border bg-white p-4 shadow-card">
        <Field label="Product">
          <select
            value={selectedProductId}
            onChange={(event) => setSelectedProductId(event.target.value)}
            className={`${selectClass} max-w-md`}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-lg border border-border bg-white shadow-card">
          <div className="border-b border-border p-5">
            <h2 className="text-sm font-semibold">Product customization</h2>
            <p className="mt-1 text-xs text-muted">
              Customization rules enforced for {detail?.name ?? "selected product"}.
            </p>
          </div>
          <div className="space-y-4 p-5">
            <Toggle
              checked={isEnabled}
              onChange={setIsEnabled}
              label="Customization enabled"
              description="Allow customers to customize this product."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Toggle
                checked={allowPredefined}
                onChange={setAllowPredefined}
                label="Predefined designs"
              />
              <Toggle
                checked={allowUploads}
                onChange={setAllowUploads}
                label="Customer uploads"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Maximum designs per product">
                <input
                  type="number"
                  min="1"
                  max="10"
                  className={inputClass}
                  value={maxDesigns}
                  onChange={(e) => setMaxDesigns(e.target.value)}
                />
              </Field>
              <Field label="Default printing profile">
                <select
                  className={selectClass}
                  value={defaultProfileId}
                  onChange={(e) => setDefaultProfileId(e.target.value)}
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Allowed print sizes">
              <div className="flex flex-wrap gap-2 rounded-md border border-border p-3">
                {allSizes.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-2 rounded bg-slate-50 px-2.5 py-1.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={sizeIds.includes(s.id)}
                      onChange={(e) =>
                        setSizeIds((prev) =>
                          e.target.checked
                            ? [...prev, s.id]
                            : prev.filter((id) => id !== s.id),
                        )
                      }
                      className="accent-primary"
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            </Field>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-white shadow-card">
          <div className="border-b border-border p-5">
            <h2 className="text-sm font-semibold">Print zone preview</h2>
            <p className="mt-1 text-xs text-muted">
              Active zone: {activeZone?.name ?? "Select a zone below"}
            </p>
          </div>
          <div className="grid min-h-72 place-items-center bg-slate-50 p-5">
            <div className="flex gap-5">
              <GarmentArt activeZone={activeZone?.name} />
              <GarmentArt back activeZone={activeZone?.name} />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[280px_1fr]">
        <div className="rounded-lg border border-border bg-white p-3 shadow-card">
          <div className="px-2 pb-3 text-xs font-semibold">Print zones</div>
          <div className="space-y-1">
            {allZones.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveZoneId(item.id)}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-xs font-medium ${activeZoneId === item.id ? "bg-primary-soft text-primary" : "text-slate-600 hover:bg-slate-50"}`}
              >
                <span>{item.name}</span>
                <span
                  className={`size-1.5 rounded-full ${zoneConfig[item.id]?.isEnabled ? "bg-success" : "bg-slate-300"}`}
                />
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-white p-5 shadow-card">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">
                Zone configuration · {activeZone?.name ?? "Zone"}
              </h2>
              <p className="mt-1 text-xs text-muted">
                Printable boundaries validated by the backend on cart &amp; enquiry submission.
              </p>
            </div>
            <Toggle
              checked={currentZoneCfg.isEnabled}
              onChange={(val) =>
                setZoneConfig((prev) => ({
                  ...prev,
                  [activeZoneId]: { ...currentZoneCfg, isEnabled: val },
                }))
              }
              label="Active"
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Printing profile">
              <select
                className={selectClass}
                value={currentZoneCfg.profileId}
                onChange={(e) =>
                  setZoneConfig((prev) => ({
                    ...prev,
                    [activeZoneId]: { ...currentZoneCfg, profileId: e.target.value },
                  }))
                }
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Printable width (mm)">
              <input
                type="number"
                className={inputClass}
                value={currentZoneCfg.width}
                onChange={(e) =>
                  setZoneConfig((prev) => ({
                    ...prev,
                    [activeZoneId]: { ...currentZoneCfg, width: e.target.value },
                  }))
                }
              />
            </Field>
            <Field label="Printable height (mm)">
              <input
                type="number"
                className={inputClass}
                value={currentZoneCfg.height}
                onChange={(e) =>
                  setZoneConfig((prev) => ({
                    ...prev,
                    [activeZoneId]: { ...currentZoneCfg, height: e.target.value },
                  }))
                }
              />
            </Field>
          </div>
        </div>
      </div>
    </>
  );
}

interface PricingRuleConditionItem {
  id?: string;
  conditionType: string;
  operator: string;
  value: Record<string, unknown>;
}

interface PricingRuleRecord {
  id: string;
  name: string;
  description?: string | null;
  productId?: string | null;
  scope: string;
  priority: number;
  adjustmentType: string;
  adjustmentValue: string | number;
  isDiscount: boolean;
  isActive: boolean;
  conditions: PricingRuleConditionItem[];
}

interface BulkTierRecord {
  id: string;
  productId?: string | null;
  minQuantity: number;
  maxQuantity?: number | null;
  discountType: string;
  discountValue: string | number;
  isActive: boolean;
}

interface PricingCalcResult {
  currency: string;
  baseUnitPrice: number;
  baseSubtotal: number;
  adjustmentsTotal: number;
  discountTotal: number;
  unitPrice: number;
  lineTotal: number;
  breakdownLines: Array<{
    label: string;
    type: string;
    amount: number;
    isDiscount: boolean;
  }>;
}

function summarizeRuleCondition(rule: PricingRuleRecord): string {
  if (!rule.conditions?.length) return rule.scope === "PRODUCT" ? "Selected product" : "All products";
  const cond = rule.conditions[0];
  const val = cond.value ?? {};
  if (cond.conditionType === "ATTRIBUTE_VALUE") {
    return `${String(val.attributeSlug ?? "attribute")}: ${String(val.value ?? "")}`;
  }
  if (cond.conditionType === "PRINT_SIZE") {
    return `Print size (${String(val.slug ?? val.printSizeId ?? "")})`;
  }
  if (cond.conditionType === "DESIGN_COUNT_MIN") {
    return `Designs ≥ ${String(val.count ?? 2)}`;
  }
  if (cond.conditionType === "QUANTITY_MIN") {
    return `Quantity ≥ ${String(val.quantity ?? 1)}`;
  }
  return cond.conditionType;
}

function formatRuleValue(rule: PricingRuleRecord): string {
  const num = Number(rule.adjustmentValue);
  const sign = rule.isDiscount ? "−" : "+";
  if (rule.adjustmentType === "PERCENTAGE") return `${sign}${num}%`;
  if (rule.adjustmentType === "FIXED_FLAT") return `${sign}₹${num} flat`;
  return `${sign}₹${num} / unit`;
}

export function PricingRulesPage() {
  const [products, setProducts] = useState<Array<{ id: string; name: string; basePrice: string | number }>>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [productDetail, setProductDetail] = useState<{
    variants: Array<{
      id: string;
      sku: string;
      price: string | number;
      isActive: boolean;
      attributeValues?: Array<{ attributeValue: { value: string } }>;
    }>;
    printZones?: Array<{ printZoneId: string; printZone: { id: string; name: string } }>;
    printSizes?: Array<{ printSizeId: string; printZoneId: string | null; printSize: { id: string; name: string; slug: string } }>;
  } | null>(null);
  const [rules, setRules] = useState<PricingRuleRecord[]>([]);
  const [tiers, setTiers] = useState<BulkTierRecord[]>([]);
  const [allPrintSizes, setAllPrintSizes] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [allPrintZones, setAllPrintZones] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Calculator state
  const [calcVariantId, setCalcVariantId] = useState<string>("");
  const [calcZoneId, setCalcZoneId] = useState<string>("");
  const [calcSizeId, setCalcSizeId] = useState<string>("");
  const [calcDesignCount, setCalcDesignCount] = useState(1);
  const [calcQuantity, setCalcQuantity] = useState(10);
  const [calcResult, setCalcResult] = useState<PricingCalcResult | null>(null);
  const [calcError, setCalcError] = useState("");

  // Rule modal state
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleForm, setRuleForm] = useState({
    name: "",
    description: "",
    scope: "GLOBAL",
    productId: "",
    priority: "10",
    adjustmentType: "FIXED_PER_UNIT",
    adjustmentValue: "50",
    isDiscount: false,
    isActive: true,
    conditionType: "NONE",
    attributeSlug: "size",
    attributeVal: "XXL",
    printSizeSlug: "",
    minCount: "2",
    minQty: "10",
  });

  // Bulk tier modal state
  const [tierModalOpen, setTierModalOpen] = useState(false);
  const [tierForm, setTierForm] = useState({
    minQuantity: "25",
    maxQuantity: "49",
    discountType: "PERCENTAGE",
    discountValue: "8",
    productId: "",
  });

  async function loadPricingData() {
    setLoading(true);
    try {
      const [prodRes, rulesRes, tiersRes, sizesRes, zonesRes] = await Promise.all([
        apiRequest<Array<{ id: string; name: string; basePrice: string | number }>>("/admin/products?limit=100"),
        apiRequest<PricingRuleRecord[]>("/admin/pricing-rules"),
        apiRequest<BulkTierRecord[]>("/admin/bulk-tiers"),
        apiRequest<Array<{ id: string; name: string; slug: string }>>("/admin/print-sizes"),
        apiRequest<Array<{ id: string; name: string; slug: string }>>("/admin/print-zones"),
      ]);
      const prodList = Array.isArray(prodRes.data) ? prodRes.data : [];
      setProducts(prodList);
      setRules(rulesRes.data);
      setTiers(tiersRes.data);
      setAllPrintSizes(sizesRes.data);
      setAllPrintZones(zonesRes.data);
      if (!selectedProductId && prodList.length > 0) {
        setSelectedProductId(prodList[0].id);
      }
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof ApiError ? err.message : "Failed to load pricing configuration" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPricingData();
  }, []);

  useEffect(() => {
    if (!selectedProductId) return;
    let active = true;
    apiRequest<{
      variants: Array<{
        id: string;
        sku: string;
        price: string | number;
        isActive: boolean;
        attributeValues?: Array<{ attributeValue: { value: string } }>;
      }>;
      printZones?: Array<{ printZoneId: string; printZone: { id: string; name: string } }>;
      printSizes?: Array<{ printSizeId: string; printZoneId: string | null; printSize: { id: string; name: string; slug: string } }>;
    }>(`/admin/products/${selectedProductId}`)
      .then((res) => {
        if (!active) return;
        const detail = res.data;
        setProductDetail(detail);
        setCalcVariantId(detail.variants?.[0]?.id ?? "");
        setCalcZoneId(detail.printZones?.[0]?.printZoneId ?? allPrintZones[0]?.id ?? "");
        setCalcSizeId(detail.printSizes?.[0]?.printSizeId ?? allPrintSizes[0]?.id ?? "");
      })
      .catch(() => {
        if (active) setProductDetail(null);
      });
    return () => {
      active = false;
    };
  }, [selectedProductId, allPrintZones.length, allPrintSizes.length]);

  useEffect(() => {
    if (!selectedProductId || calcQuantity < 1) return;
    const controller = new AbortController();
    const placements =
      calcDesignCount > 0 && calcZoneId && calcSizeId
        ? Array.from({ length: Math.min(10, calcDesignCount) }, () => ({
            printZoneId: calcZoneId,
            printSizeId: calcSizeId,
          }))
        : [];
    apiRequest<PricingCalcResult>("/pricing/calculate", {
      method: "POST",
      body: JSON.stringify({
        productId: selectedProductId,
        ...(calcVariantId ? { variantId: calcVariantId } : {}),
        quantity: calcQuantity,
        placements,
      }),
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        setCalcResult(res.data);
        setCalcError("");
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setCalcError(err instanceof ApiError ? err.message : "Could not calculate estimate");
      });
    return () => controller.abort();
  }, [selectedProductId, calcVariantId, calcZoneId, calcSizeId, calcDesignCount, calcQuantity, rules, tiers]);

  function openNewRuleModal() {
    setEditingRuleId(null);
    setRuleForm({
      name: "",
      description: "",
      scope: "GLOBAL",
      productId: selectedProductId,
      priority: "10",
      adjustmentType: "FIXED_PER_UNIT",
      adjustmentValue: "50",
      isDiscount: false,
      isActive: true,
      conditionType: "NONE",
      attributeSlug: "size",
      attributeVal: "XXL",
      printSizeSlug: allPrintSizes[0]?.slug ?? "",
      minCount: "2",
      minQty: "10",
    });
    setRuleModalOpen(true);
  }

  function openEditRuleModal(rule: PricingRuleRecord) {
    const cond = rule.conditions?.[0];
    const val = (cond?.value ?? {}) as Record<string, unknown>;
    setEditingRuleId(rule.id);
    setRuleForm({
      name: rule.name,
      description: rule.description ?? "",
      scope: rule.scope,
      productId: rule.productId ?? selectedProductId,
      priority: String(rule.priority),
      adjustmentType: rule.adjustmentType,
      adjustmentValue: String(rule.adjustmentValue),
      isDiscount: rule.isDiscount,
      isActive: rule.isActive,
      conditionType: cond?.conditionType ?? "NONE",
      attributeSlug: String(val.attributeSlug ?? "size"),
      attributeVal: String(val.value ?? ""),
      printSizeSlug: String(val.slug ?? ""),
      minCount: String(val.count ?? "2"),
      minQty: String(val.quantity ?? "10"),
    });
    setRuleModalOpen(true);
  }

  async function saveRule() {
    setFeedback(null);
    const conditions: PricingRuleConditionItem[] = [];
    if (ruleForm.conditionType === "ATTRIBUTE_VALUE") {
      conditions.push({
        conditionType: "ATTRIBUTE_VALUE",
        operator: "EQ",
        value: { attributeSlug: ruleForm.attributeSlug.trim(), value: ruleForm.attributeVal.trim() },
      });
    } else if (ruleForm.conditionType === "PRINT_SIZE") {
      conditions.push({
        conditionType: "PRINT_SIZE",
        operator: "EQ",
        value: { slug: ruleForm.printSizeSlug },
      });
    } else if (ruleForm.conditionType === "DESIGN_COUNT_MIN") {
      conditions.push({
        conditionType: "DESIGN_COUNT_MIN",
        operator: "GTE",
        value: { count: Number(ruleForm.minCount) || 2 },
      });
    } else if (ruleForm.conditionType === "QUANTITY_MIN") {
      conditions.push({
        conditionType: "QUANTITY_MIN",
        operator: "GTE",
        value: { quantity: Number(ruleForm.minQty) || 10 },
      });
    }

    const payload = {
      name: ruleForm.name.trim(),
      description: ruleForm.description.trim() || undefined,
      scope: ruleForm.scope,
      ...(ruleForm.scope === "PRODUCT" && ruleForm.productId ? { productId: ruleForm.productId } : {}),
      priority: Number(ruleForm.priority) || 10,
      adjustmentType: ruleForm.adjustmentType,
      adjustmentValue: Number(ruleForm.adjustmentValue) || 0,
      isDiscount: ruleForm.isDiscount,
      isActive: ruleForm.isActive,
      conditions,
    };

    try {
      if (editingRuleId) {
        await apiRequest(`/admin/pricing-rules/${editingRuleId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setFeedback({ type: "ok", text: "Pricing rule updated." });
      } else {
        await apiRequest("/admin/pricing-rules", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setFeedback({ type: "ok", text: "Pricing rule created." });
      }
      setRuleModalOpen(false);
      await loadPricingData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof ApiError ? err.message : "Failed to save rule" });
    }
  }

  async function toggleRuleActive(rule: PricingRuleRecord) {
    try {
      await apiRequest(`/admin/pricing-rules/${rule.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !rule.isActive }),
      });
      await loadPricingData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof ApiError ? err.message : "Failed to update status" });
    }
  }

  async function deleteRule(id: string) {
    try {
      await apiRequest(`/admin/pricing-rules/${id}`, { method: "DELETE" });
      setFeedback({ type: "ok", text: "Pricing rule deleted." });
      await loadPricingData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof ApiError ? err.message : "Failed to delete rule" });
    }
  }

  async function saveBulkTier() {
    try {
      await apiRequest("/admin/bulk-tiers", {
        method: "POST",
        body: JSON.stringify({
          ...(tierForm.productId ? { productId: tierForm.productId } : {}),
          minQuantity: Number(tierForm.minQuantity) || 10,
          ...(tierForm.maxQuantity ? { maxQuantity: Number(tierForm.maxQuantity) } : {}),
          discountType: tierForm.discountType,
          discountValue: Number(tierForm.discountValue) || 5,
          isActive: true,
        }),
      });
      setTierModalOpen(false);
      setFeedback({ type: "ok", text: "Bulk pricing tier added." });
      await loadPricingData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof ApiError ? err.message : "Failed to save bulk tier" });
    }
  }

  async function deleteBulkTier(id: string) {
    try {
      await apiRequest(`/admin/bulk-tiers/${id}`, { method: "DELETE" });
      setFeedback({ type: "ok", text: "Bulk pricing tier removed." });
      await loadPricingData();
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof ApiError ? err.message : "Failed to delete tier" });
    }
  }

  return (
    <>
      <PageHeader
        title="Pricing Rules"
        subtitle="Manage server-authoritative pricing adjustments, bulk quantity tiers, and live INR estimates."
        action={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTierModalOpen(true)}
              className="h-10 rounded-md border border-border bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Add bulk tier
            </button>
            <button
              type="button"
              onClick={openNewRuleModal}
              className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              Add pricing rule
            </button>
          </div>
        }
      />

      {feedback && (
        <div
          className={`mb-5 rounded-md border px-4 py-3 text-xs ${
            feedback.type === "err"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="mb-6 rounded-lg border border-border bg-white p-4 shadow-card">
        <Field label="Preview & Product Scope">
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className={`${selectClass} max-w-md`}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — Base ₹{Number(p.basePrice).toLocaleString("en-IN")}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-6 2xl:grid-cols-[1.4fr_0.8fr]">
        <div className="space-y-6">
          <div className="rounded-lg border border-border bg-white shadow-card">
            <div className="flex items-center justify-between border-b border-border p-5">
              <div>
                <h2 className="text-sm font-semibold">Pricing rules ({rules.length})</h2>
                <p className="mt-1 text-xs text-muted">
                  Evaluated by priority after product/variant base price.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewRuleModal}
                className="flex items-center gap-1 text-xs font-semibold text-primary"
              >
                {icons.plus}Add rule
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left">
                <thead className="bg-slate-50">
                  <tr>
                    {["Rule", "Condition", "Adjustment", "Value", "Status", "Actions"].map(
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
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-xs text-muted">
                        Loading pricing rules…
                      </td>
                    </tr>
                  ) : rules.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-xs text-muted">
                        No pricing rules configured yet.
                      </td>
                    </tr>
                  ) : (
                    rules.map((rule) => (
                      <tr key={rule.id}>
                        <td className="px-4 py-3">
                          <div className="text-xs font-semibold">{rule.name}</div>
                          {rule.description && (
                            <div className="text-[11px] text-muted">{rule.description}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {summarizeRuleCondition(rule)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {rule.adjustmentType.replace(/_/g, " ")}
                        </td>
                        <td
                          className={`px-4 py-3 text-xs font-semibold ${
                            rule.isDiscount ? "text-success" : ""
                          }`}
                        >
                          {formatRuleValue(rule)}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => void toggleRuleActive(rule)}
                            className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                              rule.isActive
                                ? "bg-green-50 text-success"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {rule.isActive ? "Active" : "Paused"}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => openEditRuleModal(rule)}
                              className="font-semibold text-primary hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteRule(rule.id)}
                              className="font-semibold text-danger hover:underline"
                            >
                              Delete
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

          <div className="rounded-lg border border-border bg-white p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Bulk quantity discount tiers ({tiers.length})</h2>
                <p className="mt-1 text-xs text-muted">
                  Product-specific tiers override global quantity brackets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTierModalOpen(true)}
                className="text-xs font-semibold text-primary"
              >
                + Add tier
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {tiers.map((tier) => (
                <div key={tier.id} className="flex items-start justify-between rounded-md border border-border p-3">
                  <div>
                    <div className="text-[11px] font-medium text-muted">
                      {tier.minQuantity}
                      {tier.maxQuantity ? `–${tier.maxQuantity}` : "+"} units
                    </div>
                    <div className="mt-1 text-sm font-bold text-success">
                      −{Number(tier.discountValue)}
                      {tier.discountType === "PERCENTAGE" ? "%" : "₹ / unit"}
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted">
                      {tier.productId ? "Product-specific" : "Global"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteBulkTier(tier.id)}
                    className="text-[11px] text-slate-400 hover:text-danger"
                    aria-label="Delete tier"
                  >
                    ×
                  </button>
                </div>
              ))}
              {tiers.length === 0 && (
                <p className="text-xs text-muted sm:col-span-3">No bulk tiers defined yet.</p>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-white p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Selected product variant prices</h2>
                <p className="mt-1 text-xs text-muted">
                  First 6 variants of the selected product (edit prices under Product Variants).
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {(productDetail?.variants ?? []).slice(0, 6).map((v) => (
                <div key={v.id} className="rounded-md border border-border p-3">
                  <div className="truncate font-mono text-[10px] text-muted">{v.sku}</div>
                  <div className="mt-0.5 truncate text-xs text-slate-600">
                    {v.attributeValues?.map((a) => a.attributeValue.value).join(" · ") || "Default"}
                  </div>
                  <div className="mt-1 text-sm font-bold">
                    ₹{Number(v.price).toLocaleString("en-IN")}
                  </div>
                </div>
              ))}
              {(!productDetail?.variants || productDetail.variants.length === 0) && (
                <p className="text-xs text-muted sm:col-span-3">
                  Select a product with variants to view base variant prices.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="h-fit rounded-lg border border-border bg-white shadow-card 2xl:sticky 2xl:top-24">
          <div className="border-b border-border p-5">
            <h2 className="text-sm font-semibold">Live Pricing Calculator</h2>
            <p className="mt-1 text-xs text-muted">
              Calculated live via <code className="font-mono">POST /pricing/calculate</code>.
            </p>
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-2 2xl:grid-cols-1">
            <Field label="Variant">
              <select
                value={calcVariantId}
                onChange={(e) => setCalcVariantId(e.target.value)}
                className={selectClass}
              >
                <option value="">Base product price</option>
                {(productDetail?.variants ?? []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.attributeValues?.map((a) => a.attributeValue.value).join(" · ") || v.sku} (₹
                    {Number(v.price)})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Print zone">
              <select
                value={calcZoneId}
                onChange={(e) => setCalcZoneId(e.target.value)}
                className={selectClass}
              >
                <option value="">No customization</option>
                {(productDetail?.printZones?.length
                  ? productDetail.printZones.map((pz) => pz.printZone)
                  : allPrintZones
                ).map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Print size">
              <select
                value={calcSizeId}
                onChange={(e) => setCalcSizeId(e.target.value)}
                className={selectClass}
              >
                <option value="">None</option>
                {(productDetail?.printSizes?.length
                  ? Array.from(
                      new Map(
                        productDetail.printSizes.map((ps) => [ps.printSize.id, ps.printSize]),
                      ).values(),
                    )
                  : allPrintSizes
                ).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Number of design placements">
              <input
                type="number"
                min="0"
                max="10"
                value={calcDesignCount}
                onChange={(e) => setCalcDesignCount(Math.max(0, Number(e.target.value) || 0))}
                className={inputClass}
              />
            </Field>
            <Field label="Quantity">
              <input
                type="number"
                min="1"
                value={calcQuantity}
                onChange={(e) => setCalcQuantity(Math.max(1, Number(e.target.value) || 1))}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="border-t border-border bg-slate-50 p-5">
            {calcError && (
              <p className="mb-3 rounded bg-red-50 p-2 text-xs text-red-700">{calcError}</p>
            )}
            {calcResult ? (
              <>
                <div className="space-y-2 text-xs">
                  {calcResult.breakdownLines.map((line, idx) => (
                    <div
                      key={`${line.label}-${idx}`}
                      className={`flex justify-between ${
                        line.isDiscount ? "text-success font-medium" : "text-slate-600"
                      }`}
                    >
                      <span>{line.label}</span>
                      <span>
                        {line.type === "BASE"
                          ? `₹${line.amount.toLocaleString("en-IN")}`
                          : `${line.isDiscount ? "−" : "+"}₹${line.amount.toLocaleString("en-IN")}`}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-end justify-between border-t border-border pt-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-wide text-muted">
                      Server-calculated total
                    </div>
                    <div className="mt-1 text-2xl font-bold">
                      ₹{calcResult.lineTotal.toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div className="text-right text-[10px] text-muted">
                    ₹{calcResult.unitPrice.toLocaleString("en-IN")} per item
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted">Select a product to simulate pricing.</p>
            )}
          </div>
        </div>
      </div>

      {ruleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold">
              {editingRuleId ? "Edit pricing rule" : "Create pricing rule"}
            </h3>
            <div className="mt-4 space-y-4">
              <Field label="Rule name *">
                <input
                  value={ruleForm.name}
                  onChange={(e) => setRuleForm((p) => ({ ...p, name: e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. A3 Large Print Surcharge"
                />
              </Field>
              <Field label="Description">
                <input
                  value={ruleForm.description}
                  onChange={(e) => setRuleForm((p) => ({ ...p, description: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Scope">
                  <select
                    value={ruleForm.scope}
                    onChange={(e) => setRuleForm((p) => ({ ...p, scope: e.target.value }))}
                    className={selectClass}
                  >
                    <option value="GLOBAL">Global</option>
                    <option value="PRODUCT">Specific Product</option>
                  </select>
                </Field>
                <Field label="Priority">
                  <input
                    type="number"
                    value={ruleForm.priority}
                    onChange={(e) => setRuleForm((p) => ({ ...p, priority: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
              </div>
              {ruleForm.scope === "PRODUCT" && (
                <Field label="Target product">
                  <select
                    value={ruleForm.productId}
                    onChange={(e) => setRuleForm((p) => ({ ...p, productId: e.target.value }))}
                    className={selectClass}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Adjustment type">
                  <select
                    value={ruleForm.adjustmentType}
                    onChange={(e) => setRuleForm((p) => ({ ...p, adjustmentType: e.target.value }))}
                    className={selectClass}
                  >
                    <option value="FIXED_PER_UNIT">Fixed ₹ / unit</option>
                    <option value="FIXED_FLAT">Fixed ₹ flat</option>
                    <option value="PERCENTAGE">Percentage (%)</option>
                  </select>
                </Field>
                <Field label="Value">
                  <input
                    type="number"
                    value={ruleForm.adjustmentValue}
                    onChange={(e) => setRuleForm((p) => ({ ...p, adjustmentValue: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={ruleForm.isDiscount}
                  onChange={(e) => setRuleForm((p) => ({ ...p, isDiscount: e.target.checked }))}
                  className="accent-primary"
                />
                Treat as discount (subtract instead of surcharge)
              </label>

              <Field label="Condition trigger">
                <select
                  value={ruleForm.conditionType}
                  onChange={(e) => setRuleForm((p) => ({ ...p, conditionType: e.target.value }))}
                  className={selectClass}
                >
                  <option value="NONE">Always apply (no extra condition)</option>
                  <option value="ATTRIBUTE_VALUE">Variant attribute (e.g. Size / Material)</option>
                  <option value="PRINT_SIZE">Print size placement</option>
                  <option value="DESIGN_COUNT_MIN">Minimum design placements</option>
                  <option value="QUANTITY_MIN">Minimum order quantity</option>
                </select>
              </Field>

              {ruleForm.conditionType === "ATTRIBUTE_VALUE" && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Attribute slug (size/material/colour)">
                    <input
                      value={ruleForm.attributeSlug}
                      onChange={(e) => setRuleForm((p) => ({ ...p, attributeSlug: e.target.value }))}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Exact attribute value">
                    <input
                      value={ruleForm.attributeVal}
                      onChange={(e) => setRuleForm((p) => ({ ...p, attributeVal: e.target.value }))}
                      className={inputClass}
                    />
                  </Field>
                </div>
              )}

              {ruleForm.conditionType === "PRINT_SIZE" && (
                <Field label="Print size">
                  <select
                    value={ruleForm.printSizeSlug}
                    onChange={(e) => setRuleForm((p) => ({ ...p, printSizeSlug: e.target.value }))}
                    className={selectClass}
                  >
                    {allPrintSizes.map((s) => (
                      <option key={s.id} value={s.slug}>
                        {s.name} ({s.slug})
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              {ruleForm.conditionType === "DESIGN_COUNT_MIN" && (
                <Field label="Minimum placements count">
                  <input
                    type="number"
                    min="1"
                    value={ruleForm.minCount}
                    onChange={(e) => setRuleForm((p) => ({ ...p, minCount: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
              )}

              {ruleForm.conditionType === "QUANTITY_MIN" && (
                <Field label="Minimum unit quantity">
                  <input
                    type="number"
                    min="1"
                    value={ruleForm.minQty}
                    onChange={(e) => setRuleForm((p) => ({ ...p, minQty: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRuleModalOpen(false)}
                className="rounded-md border border-border px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!ruleForm.name.trim()}
                onClick={() => void saveRule()}
                className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
              >
                {editingRuleId ? "Save changes" : "Create rule"}
              </button>
            </div>
          </div>
        </div>
      )}

      {tierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold">Add bulk pricing tier</h3>
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Min quantity *">
                  <input
                    type="number"
                    min="2"
                    value={tierForm.minQuantity}
                    onChange={(e) => setTierForm((p) => ({ ...p, minQuantity: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Max quantity (blank = open)">
                  <input
                    type="number"
                    value={tierForm.maxQuantity}
                    onChange={(e) => setTierForm((p) => ({ ...p, maxQuantity: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Discount type">
                  <select
                    value={tierForm.discountType}
                    onChange={(e) => setTierForm((p) => ({ ...p, discountType: e.target.value }))}
                    className={selectClass}
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_PER_UNIT">Fixed ₹ / unit</option>
                  </select>
                </Field>
                <Field label="Discount value">
                  <input
                    type="number"
                    min="1"
                    value={tierForm.discountValue}
                    onChange={(e) => setTierForm((p) => ({ ...p, discountValue: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
              </div>
              <Field label="Applies to product (optional)">
                <select
                  value={tierForm.productId}
                  onChange={(e) => setTierForm((p) => ({ ...p, productId: e.target.value }))}
                  className={selectClass}
                >
                  <option value="">All products (Global tier)</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setTierModalOpen(false)}
                className="rounded-md border border-border px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void saveBulkTier()}
                className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                Save tier
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
