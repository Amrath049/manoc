import { useEffect, useState } from 'react';
import { Button, Pagination, StatusBadge } from './components/ui';
import { ApiError, apiRequest } from './lib/api';

interface AdminVariantRow {
  id: string;
  sku: string;
  price: number;
  stockQuantity: number;
  reservedQuantity: number;
  availableStock: number;
  lowStockThreshold: number;
  isActive: boolean;
  product: { id: string; name: string; slug: string };
  attributeValues: Array<{
    attributeValue: {
      value: string;
      attribute: { name: string };
    };
  }>;
}

export function ProductVariantsPage({ onOpenProduct }: { onOpenProduct: (id: string) => void }) {
  const [variants, setVariants] = useState<AdminVariantRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<
    Record<string, { sku: string; price: string; stockQuantity: string; isActive: boolean }>
  >({});

  const pageSize = 10;

  async function loadVariants() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(lowStockOnly ? { lowStockOnly: 'true' } : {}),
      });
      const res = await apiRequest<AdminVariantRow[]>(`/admin/variants?${params.toString()}`);
      setVariants(res.data);
      setTotal(Number(res.meta?.total ?? res.data.length));
      const nextDrafts: typeof drafts = {};
      for (const v of res.data) {
        nextDrafts[v.id] = {
          sku: v.sku,
          price: String(v.price),
          stockQuantity: String(v.stockQuantity),
          isActive: v.isActive,
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load variants');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadVariants();
  }, [page, search, lowStockOnly]);

  async function saveVariant(id: string) {
    const draft = drafts[id];
    if (!draft) return;
    setSavingId(id);
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/admin/variants/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          sku: draft.sku.trim(),
          price: Number(draft.price),
          stockQuantity: Number(draft.stockQuantity),
          isActive: draft.isActive,
        }),
      });
      setFeedback(`Saved variant ${draft.sku}`);
      await loadVariants();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save variant');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Product Variants</h1>
          <p className="mt-1 text-sm text-muted">
            Manage SKUs, INR pricing, stock levels, and variant availability across all products.
          </p>
        </div>
      </div>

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
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by SKU or product name..."
            className="h-9 w-full rounded-md border border-border px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100 md:max-w-sm"
          />
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => {
                setLowStockOnly(e.target.checked);
                setPage(1);
              }}
              className="size-4 accent-primary"
            />
            Low stock only
          </label>
          <div className="ml-auto text-xs text-muted">{total} variants</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left">
            <thead className="border-b border-border bg-slate-50">
              <tr>
                {['Active', 'Product', 'Attributes', 'SKU', 'Price (₹)', 'Stock', 'Reserved', 'Available', ''].map(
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
                  <td colSpan={9} className="px-4 py-12 text-center text-xs text-muted">
                    Loading variants…
                  </td>
                </tr>
              ) : variants.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-xs text-muted">
                    No variants match the current filters.
                  </td>
                </tr>
              ) : (
                variants.map((variant) => {
                  const d = drafts[variant.id] ?? {
                    sku: variant.sku,
                    price: String(variant.price),
                    stockQuantity: String(variant.stockQuantity),
                    isActive: variant.isActive,
                  };
                  const attrSummary =
                    variant.attributeValues.map((av) => av.attributeValue.value).join(' / ') ||
                    'Default';
                  const low = variant.availableStock <= variant.lowStockThreshold;
                  return (
                    <tr key={variant.id} className={!d.isActive ? 'bg-slate-50/60 opacity-75' : ''}>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={d.isActive}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [variant.id]: { ...d, isActive: e.target.checked },
                            }))
                          }
                          className="size-4 accent-primary"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => onOpenProduct(variant.product.id)}
                          className="text-left text-xs font-semibold text-primary hover:underline"
                        >
                          {variant.product.name}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{attrSummary}</td>
                      <td className="px-4 py-3">
                        <input
                          value={d.sku}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [variant.id]: { ...d, sku: e.target.value },
                            }))
                          }
                          className="h-8 w-44 rounded border border-border px-2 font-mono text-[11px] outline-none focus:border-primary"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          value={d.price}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [variant.id]: { ...d, price: e.target.value },
                            }))
                          }
                          className="h-8 w-24 rounded border border-border px-2 text-xs outline-none focus:border-primary"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          value={d.stockQuantity}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [variant.id]: { ...d, stockQuantity: e.target.value },
                            }))
                          }
                          className="h-8 w-20 rounded border border-border px-2 text-xs outline-none focus:border-primary"
                        />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">{variant.reservedQuantity}</td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={low ? 'danger' : 'success'}>
                          {variant.availableStock}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={savingId === variant.id}
                          onClick={() => void saveVariant(variant.id)}
                        >
                          {savingId === variant.id ? 'Saving…' : 'Save'}
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} totalItems={total} pageSize={pageSize} onChange={setPage} />
      </div>
    </>
  );
}
