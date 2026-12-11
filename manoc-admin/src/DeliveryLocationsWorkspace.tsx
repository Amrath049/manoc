import { useCallback, useEffect, useState } from 'react';
import { ConfirmDialog } from './components/ui';
import { DeliveryBoundaryMap } from './components/DeliveryBoundaryMap';
import { ApiError } from './lib/api';
import {
  checkClientBoundaryOverlap,
  createAdminDeliveryLocation,
  deleteAdminDeliveryLocation,
  fetchAdminDeliveryLocations,
  toggleAdminDeliveryLocationStatus,
  updateAdminDeliveryLocation,
  validateAdminBoundary,
  type AdminDeliveryLocation,
  type BoundaryGeoJson,
} from './lib/deliveryLocations';

const inputClass =
  'h-10 w-full rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100';

interface ChargeDraft {
  key: string;
  name: string;
  amount: string;
  description: string;
  isEnabled: boolean;
}

function emptyCharge(): ChargeDraft {
  return {
    key: crypto.randomUUID(),
    name: '',
    amount: '0',
    description: '',
    isEnabled: true,
  };
}

export function DeliveryLocationsWorkspace() {
  const [locations, setLocations] = useState<AdminDeliveryLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [defaultCharge, setDefaultCharge] = useState('40');
  const [isActive, setIsActive] = useState(true);
  const [boundary, setBoundary] = useState<BoundaryGeoJson | null>(null);
  const [charges, setCharges] = useState<ChargeDraft[]>([]);
  const [deletingTarget, setDeletingTarget] = useState<AdminDeliveryLocation | null>(null);

  const loadLocations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminDeliveryLocations();
      setLocations(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load delivery locations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLocations();
  }, [loadLocations]);

  const startCreate = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setDefaultCharge('40');
    setIsActive(true);
    setBoundary(null);
    setCharges([]);
    setError(null);
    setNotice(null);
    setEditorOpen(true);
  };

  const startEdit = (loc: AdminDeliveryLocation) => {
    setEditingId(loc.id);
    setName(loc.name);
    setDescription(loc.description ?? '');
    setDefaultCharge(String(loc.defaultDeliveryCharge));
    setIsActive(loc.isActive);
    setBoundary(loc.boundaryGeoJson);
    setCharges(
      loc.charges.map((c) => ({
        key: c.id ?? crypto.randomUUID(),
        name: c.name,
        amount: String(c.amount),
        description: c.description ?? '',
        isEnabled: c.isEnabled,
      })),
    );
    setError(null);
    setNotice(null);
    setEditorOpen(true);
  };

  const overlapCheck = boundary
    ? checkClientBoundaryOverlap(boundary, locations, editingId)
    : null;

  const parsedDefaultCharge = Math.max(0, Number(defaultCharge) || 0);
  const enabledCustomTotal = charges
    .filter((c) => c.isEnabled && c.name.trim())
    .reduce((sum, c) => sum + Math.max(0, Number(c.amount) || 0), 0);
  const totalApplicableCharge = Math.round((parsedDefaultCharge + enabledCustomTotal) * 100) / 100;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (name.trim().length < 2) {
      setError('Enter a delivery area name (at least 2 characters).');
      return;
    }
    if (!boundary) {
      setError('Draw the delivery boundary polygon on the map before saving.');
      return;
    }
    if (isActive && overlapCheck && !overlapCheck.valid) {
      setError(overlapCheck.message);
      return;
    }

    const cleanedCharges = charges
      .filter((c) => c.name.trim() || Number(c.amount) > 0)
      .map((c, idx) => ({
        name: c.name.trim(),
        amount: Math.max(0, Number(c.amount) || 0),
        description: c.description.trim() || undefined,
        isEnabled: c.isEnabled,
        sortOrder: idx,
      }));

    if (cleanedCharges.some((c) => c.name.length < 2)) {
      setError('Each custom charge must have a name (at least 2 characters).');
      return;
    }

    setSaving(true);
    try {
      if (isActive) {
        const serverCheck = await validateAdminBoundary(boundary, editingId ?? undefined);
        if (!serverCheck.valid) {
          setError(serverCheck.message);
          return;
        }
      }

      if (editingId) {
        await updateAdminDeliveryLocation(editingId, {
          name: name.trim(),
          description: description.trim(),
          boundaryGeoJson: boundary,
          defaultDeliveryCharge: parsedDefaultCharge,
          isActive,
          charges: cleanedCharges,
        });
        setNotice(`Delivery location "${name.trim()}" updated.`);
      } else {
        await createAdminDeliveryLocation({
          name: name.trim(),
          description: description.trim() || undefined,
          boundaryGeoJson: boundary,
          defaultDeliveryCharge: parsedDefaultCharge,
          isActive,
          charges: cleanedCharges,
        });
        setNotice(`Delivery location "${name.trim()}" created.`);
      }

      setEditorOpen(false);
      await loadLocations();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save delivery location');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (loc: AdminDeliveryLocation) => {
    setError(null);
    setNotice(null);
    try {
      await toggleAdminDeliveryLocationStatus(loc.id, !loc.isActive);
      setNotice(
        `Delivery location "${loc.name}" ${!loc.isActive ? 'activated' : 'deactivated'}.`,
      );
      await loadLocations();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Cannot change delivery location status due to boundary overlap.',
      );
    }
  };

  const handleDelete = async () => {
    if (!deletingTarget) return;
    setError(null);
    setNotice(null);
    try {
      await deleteAdminDeliveryLocation(deletingTarget.id);
      setNotice(`Delivery location "${deletingTarget.name}" deleted.`);
      setDeletingTarget(null);
      await loadLocations();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete delivery location');
      setDeletingTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Delivery Locations</h1>
          <p className="mt-1 text-sm text-muted">
            Draw non-overlapping delivery boundaries on OpenStreetMap and configure area-specific delivery &amp; custom charges.
          </p>
        </div>
        {!editorOpen ? (
          <button
            type="button"
            onClick={startCreate}
            className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            + Add Delivery Location
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setEditorOpen(false)}
            className="h-10 rounded-md border border-border bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Back to list
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-xs text-success">
          {notice}
        </div>
      )}

      {editorOpen ? (
        <form onSubmit={(e) => void handleSave(e)} className="grid gap-6 xl:grid-cols-12">
          <div className="space-y-5 xl:col-span-7">
            <section className="rounded-lg border border-border bg-white p-5 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">
                  {editingId ? 'Edit Delivery Boundary' : 'Draw Delivery Boundary'}
                </h2>
                {overlapCheck && (
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      overlapCheck.valid || !isActive
                        ? 'bg-green-50 text-success'
                        : 'bg-red-50 text-danger'
                    }`}
                  >
                    {!isActive
                      ? 'Inactive zone (overlap check applies on activation)'
                      : overlapCheck.valid
                        ? 'No overlap detected'
                        : `Conflicts with ${overlapCheck.conflictName || 'existing zone'}`}
                  </span>
                )}
              </div>

              <DeliveryBoundaryMap
                value={boundary}
                onChange={setBoundary}
                existingLocations={locations}
                editingId={editingId}
                conflictId={isActive && overlapCheck && !overlapCheck.valid ? overlapCheck.conflictId : null}
              />

              {isActive && overlapCheck && !overlapCheck.valid && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-danger">
                  {overlapCheck.message}
                </div>
              )}
            </section>
          </div>

          <div className="space-y-5 xl:col-span-5">
            <section className="rounded-lg border border-border bg-white p-5 shadow-card space-y-4 text-xs">
              <h2 className="text-sm font-semibold">Area Details &amp; Charges</h2>

              <label className="block font-semibold">
                Location / Area Name *
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Brahmavara, Udupi, Kundapura"
                  className={`${inputClass} mt-1`}
                />
              </label>

              <label className="block font-semibold">
                Description (optional)
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Service notes, landmarks, or delivery window details…"
                  className="mt-1 w-full rounded-md border border-border bg-white p-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block font-semibold">
                  Default Delivery Charge (₹) *
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={defaultCharge}
                    onChange={(e) => setDefaultCharge(e.target.value)}
                    className={`${inputClass} mt-1`}
                  />
                </label>

                <label className="flex items-center gap-2.5 pt-5 font-semibold">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Active for customer checkout
                </label>
              </div>

              <div className="border-t border-border pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">Additional Custom Charges</p>
                    <p className="text-[11px] text-muted">
                      e.g. Handling Charge, Remote Area Charge, Express Fee
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCharges((prev) => [...prev, emptyCharge()])}
                    className="rounded-md border border-border px-2.5 py-1.5 font-semibold text-primary hover:bg-slate-50"
                  >
                    + Add Charge
                  </button>
                </div>

                {charges.length === 0 ? (
                  <p className="rounded border border-dashed border-border p-3 text-center text-[11px] text-muted">
                    No custom charges added. Only the default delivery charge applies.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {charges.map((ch) => (
                      <div
                        key={ch.key}
                        className="rounded-md border border-border bg-slate-50/70 p-3 space-y-2"
                      >
                        <div className="grid grid-cols-[1fr_100px] gap-2">
                          <input
                            value={ch.name}
                            onChange={(e) =>
                              setCharges((prev) =>
                                prev.map((item) =>
                                  item.key === ch.key ? { ...item, name: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="Charge name (e.g. Handling Charge)"
                            className={inputClass}
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={ch.amount}
                            onChange={(e) =>
                              setCharges((prev) =>
                                prev.map((item) =>
                                  item.key === ch.key ? { ...item, amount: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="₹"
                            className={inputClass}
                          />
                        </div>
                        <input
                          value={ch.description}
                          onChange={(e) =>
                            setCharges((prev) =>
                              prev.map((item) =>
                                item.key === ch.key
                                  ? { ...item, description: e.target.value }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Optional description…"
                          className="h-8 w-full rounded border border-border bg-white px-2.5 text-[11px] outline-none focus:border-primary"
                        />
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-2 font-medium text-slate-700">
                            <input
                              type="checkbox"
                              checked={ch.isEnabled}
                              onChange={(e) =>
                                setCharges((prev) =>
                                  prev.map((item) =>
                                    item.key === ch.key
                                      ? { ...item, isEnabled: e.target.checked }
                                      : item,
                                  ),
                                )
                              }
                              className="accent-primary"
                            />
                            Enabled
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setCharges((prev) => prev.filter((item) => item.key !== ch.key))
                            }
                            className="font-semibold text-danger hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-md border border-indigo-100 bg-indigo-50/70 p-4 space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>Default Delivery Charge</span>
                  <span>₹{parsedDefaultCharge.toLocaleString('en-IN')}</span>
                </div>
                {charges
                  .filter((c) => c.isEnabled && c.name.trim())
                  .map((c) => (
                    <div key={c.key} className="flex justify-between text-slate-600">
                      <span>{c.name.trim()}</span>
                      <span>₹{(Math.max(0, Number(c.amount) || 0)).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                <div className="flex justify-between border-t border-indigo-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Total Applicable Delivery Charge</span>
                  <span>₹{totalApplicableCharge.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving || (isActive && overlapCheck !== null && !overlapCheck.valid)}
                  className="h-10 flex-1 rounded-md bg-primary px-4 font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? 'Validating & Saving…' : editingId ? 'Update Delivery Location' : 'Save Delivery Location'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="h-10 rounded-md border border-border px-4 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </section>
          </div>
        </form>
      ) : (
        <div className="rounded-lg border border-border bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left">
              <thead className="border-b border-border bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3">Area Name</th>
                  <th className="px-5 py-3">Default Charge</th>
                  <th className="px-5 py-3">Custom Charges</th>
                  <th className="px-5 py-3">Total Delivery</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-muted">
                      Loading delivery locations…
                    </td>
                  </tr>
                ) : locations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-muted">
                      No delivery locations configured yet. Click &ldquo;+ Add Delivery Location&rdquo; to draw your first boundary on the map.
                    </td>
                  </tr>
                ) : (
                  locations.map((loc) => {
                    const enabledCustom = loc.charges.filter((c) => c.isEnabled);
                    return (
                      <tr key={loc.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-ink">{loc.name}</div>
                          {loc.description && (
                            <div className="mt-0.5 text-[11px] text-muted">{loc.description}</div>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          ₹{loc.defaultDeliveryCharge.toLocaleString('en-IN')}
                        </td>
                        <td className="px-5 py-3.5">
                          {enabledCustom.length === 0 ? (
                            <span className="text-muted">None enabled</span>
                          ) : (
                            <div className="space-y-0.5 text-[11px]">
                              {enabledCustom.map((c, idx) => (
                                <div key={`${c.name}-${idx}`}>
                                  {c.name}: <span className="font-semibold">₹{c.amount}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-bold text-slate-900">
                          ₹{loc.totalDeliveryCharge.toLocaleString('en-IN')}
                        </td>
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(loc)}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              loc.isActive
                                ? 'bg-green-50 text-success'
                                : 'bg-slate-100 text-muted'
                            }`}
                          >
                            {loc.isActive ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => startEdit(loc)}
                              className="font-semibold text-primary hover:underline"
                            >
                              Edit boundary
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTarget(loc)}
                              className="font-semibold text-danger hover:underline"
                            >
                              Delete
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
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingTarget)}
        title="Delete Delivery Location"
        description={`Are you sure you want to delete "${deletingTarget?.name ?? ''}"? Customers inside this boundary will no longer be serviceable unless another delivery location covers them.`}
        confirmLabel="Delete Location"
        onClose={() => setDeletingTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
