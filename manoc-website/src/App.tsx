import { Suspense, lazy, useEffect, useId, useRef, useState } from 'react';
import { CustomerDeliveryMap } from './components/CustomerDeliveryMap';
import { ServerEnquiriesWorkspace } from './components/ServerEnquiriesWorkspace';
import { AuthProvider, useCustomerAuth } from './context/AuthContext';

const ThreeShirtViewer = lazy(() =>
  import('./components/ThreeShirtViewer').then((m) => ({ default: m.ThreeShirtViewer })),
);
import { ApiError, apiRequest } from './lib/api';
import {
  countActiveEnquiries,
  CUSTOMER_UPLOAD_ACCEPT,
  CustomerEnquiryDetail,
  CustomerEnquirySummary,
  CustomerQuotation,
  MAX_ACTIVE_ENQUIRIES,
  convertQuotationToOrderOnServer,
  createEnquiryOnServer,
  fetchMyEnquiries,
  uploadCustomerAsset,
  validateCustomerUploadFile,
} from './lib/enquiries';
import {
  ApiCategory,
  ApiDesign,
  ApiPrintSizeConfig,
  ApiPrintZoneConfig,
  PricingCalculationResult,
  PublicSettings,
  UiProduct,
  calculateServerPrice,
  fetchCategories,
  fetchCompatibleDesigns,
  fetchCustomizationConfig,
  fetchDesigns,
  fetchProductBySlug,
  fetchProducts,
  fetchPublicSettings,
  findMatchingVariant,
  formatInr,
  mapApiProductCardToUiProduct,
  mapApiProductDetailToUiProduct,
  normalizeCategoryLabel,
} from './lib/catalog';
import {
  ActiveDeliveryLocationSummary,
  AddServerCartItemInput,
  DeliveryAvailabilityResult,
  SavedAddressRecord,
  ServerCart,
  ServerOrder,
  addServerCartItem,
  cancelCustomerOrder,
  checkDeliveryAvailability,
  createMyAddress,
  deleteMyAddress,
  fetchActiveDeliveryLocations,
  fetchMyAddresses,
  fetchMyOrders,
  fetchOrderByNumber,
  fetchServerCart,
  placeCodOrderOnServer,
  removeServerCartItem,
  syncGuestCartToServer,
  updateMyAddress,
  updateServerCartItem,
} from './lib/commerce';

type IconName = 'search' | 'bag' | 'user' | 'arrow' | 'close' | 'menu' | 'plus' | 'minus' | 'check' | 'chat';
function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, React.ReactNode> = {
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    bag: <><path d="M5 7h14l1 14H4L5 7Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
    arrow: <><path d="M4 12h16m-6-6 6 6-6 6" /></>,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    plus: <path d="M5 12h14M12 5v14" />,
    minus: <path d="M5 12h14" />,
    check: <path d="m5 12 4 4L20 5" />,
    chat: <><path d="M20 11.5a8 8 0 0 1-12 7l-5 1 1.5-4.5A8 8 0 1 1 20 11.5Z" /><path d="M8 7.5c0 4 2.5 6.5 6.5 7l1.5-2-2.5-1-1 1a6 6 0 0 1-3-3l1-1-1-2Z" /></>,
  };
  return <svg className={`h-5 w-5 shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">{paths[name]}</svg>;
}
function Photo({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return !src || failed ? <div className={`flex items-center justify-center bg-[#e7e3dc] ${className}`}><svg viewBox="0 0 200 200" role="img" aria-label={alt} className="h-3/5 w-3/5 text-[#777066]"><path d="m65 35-40 30 25 35 20-12v80h60V88l20 12 25-35-40-30-20 12H85Z" fill="currentColor" /><path d="M85 35q15 30 30 0" fill="none" stroke="#e7e3dc" strokeWidth="4" /></svg></div> : <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}
type Product = UiProduct;
type DesignSelection = { id: string; name: string; artwork: string; product: string; colour: string; material: string; placements: string[]; breakdown?: PricingCalculationResult['breakdownLines'] };
type BagPlacement = { designId: string; printZoneId: string; printSizeId: string; printProfileId?: string };
type BagItem = { key: string; serverCartItemId?: string; name: string; price: number; size: string; color: string; qty: number; image?: string; maxQty?: number; isAvailable?: boolean; productId?: string; variantId?: string; placements?: BagPlacement[]; custom?: CustomEnquiry; design?: DesignSelection };
type Page = 'Home' | 'Shop' | 'Categories' | 'Customise Your Design' | 'About' | 'Product' | 'Cart' | 'Checkout' | 'Custom Order' | 'My Enquiries' | 'My Orders' | 'Order Confirmation' | 'Enquiry Confirmation' | 'Login' | 'Sign Up' | 'Forgot Password' | 'Reset Password' | 'Profile' | 'Addresses' | 'Account Settings' | 'Bulk Orders' | 'Contact' | 'Shipping Policy' | 'Return and Refund Policy' | 'Privacy Policy' | 'Terms and Conditions' | 'Explore Designs' | 'Design Preview';
type EnquiryStatus = 'Submitted' | 'Under Review' | 'Quotation Ready' | 'Accepted' | 'Rejected';
type CustomEnquiry = {
  reference: string; createdAt: string; status: EnquiryStatus; product: string; image: string;
  colour: string; material: string; quantities: Record<string, number>; total: number;
  zones: Record<string, { size: string; art: string }>; artwork: Artwork[];
  contact: { name: string; email: string; notes: string; rights: boolean };
  messages: { author: 'You' | 'MANOC · demo'; text: string; at: string }[];
  quote?: { lines: { label: string; amount: number }[]; shipping: number };
  unread?: boolean; demo?: boolean; orderRef?: string;
};
type Address = {
  name: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pin: string;
  landmark: string;
  latitude?: number | null;
  longitude?: number | null;
  placeId?: string | null;
  formattedAddress?: string | null;
};
type Order = {
  id?: string;
  reference: string;
  createdAt: string;
  items: BagItem[];
  address: Address;
  subtotal: number;
  shipping: number;
  total: number;
  deliveryAreaName?: string | null;
  deliveryChargesBreakdown?: Array<{ label: string; amount: number; type: string; description?: string | null }> | null;
  stage?: number;
  statusLabel?: string;
  paymentStatus?: string;
  canCancel?: boolean;
  shipments?: ServerOrder['shipments'];
  statusHistory?: ServerOrder['statusHistory'];
  updates?: { stage: number; at: string; note?: string | null }[];
};
type Customer = { name: string; email: string; mobile: string; signedIn: boolean; addresses: (Address & { id: string; label: string; isDefault?: boolean })[]; newsletter: boolean; updates: boolean };

function mapServerCartToBagItems(cart: ServerCart): BagItem[] {
  return cart.items.map((item) => {
    const attrs = item.selectedAttributes.map((a) => a.value).filter(Boolean).join(' · ');
    const sizeAttr =
      item.selectedAttributes.find((a) => ['size', 'capacity', 'format'].includes(a.slug))?.value ??
      'Standard';
    const firstPlacement = item.placements[0];
    return {
      key: item.id,
      serverCartItemId: item.id,
      name: firstPlacement ? `${item.productName} + ${firstPlacement.designName}` : item.productName,
      price: item.unitPrice,
      qty: item.quantity,
      size: sizeAttr,
      color: attrs || item.sku,
      image: item.primaryImage || firstPlacement?.designArtworkUrl || '',
      maxQty: Math.max(1, item.availableStock),
      isAvailable: item.isAvailable,
      productId: item.productId,
      variantId: item.variantId,
      placements: item.placements.map((p) => ({
        designId: p.designId,
        printZoneId: p.printZoneId,
        printSizeId: p.printSizeId,
        printProfileId: p.printProfileId ?? undefined,
      })),
      design: firstPlacement
        ? {
            id: firstPlacement.designSlug,
            name: firstPlacement.designName,
            artwork: firstPlacement.designArtworkUrl || '',
            product: item.productName,
            colour: attrs,
            material: '',
            placements: item.placements.map((p) => `${p.printZoneName} · ${p.printSizeName}`),
          }
        : undefined,
    };
  });
}

function mapOrderStatusToStage(status: string, fulfillmentStatus: string): number {
  if (status === 'DELIVERED' || fulfillmentStatus === 'DELIVERED') return 5;
  if (status === 'SHIPPED' || fulfillmentStatus === 'SHIPPED' || fulfillmentStatus === 'PARTIALLY_SHIPPED') return 4;
  if (fulfillmentStatus === 'READY_TO_SHIP') return 3;
  if (status === 'PROCESSING' || fulfillmentStatus === 'IN_PRODUCTION') return 2;
  if (status === 'CONFIRMED') return 1;
  return 0;
}

function mapServerOrderToUiOrder(so: ServerOrder): Order {
  const addr = so.deliveryAddressSnapshot;
  const stage = mapOrderStatusToStage(so.status, so.fulfillmentStatus);
  return {
    id: so.id,
    reference: so.orderNumber,
    createdAt: so.createdAt,
    subtotal: so.subtotal,
    shipping: so.shippingCharge,
    total: so.total,
    deliveryAreaName: so.deliveryLocationNameSnapshot ?? addr.deliveryLocationName ?? null,
    deliveryChargesBreakdown: so.deliveryChargesSnapshot?.breakdown ?? null,
    stage,
    statusLabel: so.status,
    paymentStatus: so.paymentStatus,
    canCancel: so.canCancel ?? ['PENDING', 'CONFIRMED'].includes(so.status),
    shipments: so.shipments,
    statusHistory: so.statusHistory,
    address: {
      name: addr.fullName,
      mobile: addr.phone,
      email: addr.email,
      address: [addr.addressLine1, addr.addressLine2].filter(Boolean).join(', '),
      city: addr.city,
      state: addr.state,
      pin: addr.postalCode,
      landmark: addr.landmark || '',
      latitude: addr.latitude ?? so.deliveryLatitude ?? null,
      longitude: addr.longitude ?? so.deliveryLongitude ?? null,
      placeId: addr.placeId ?? null,
      formattedAddress: addr.formattedAddress ?? null,
    },
    items: so.items.map((it) => {
      const attrs = Array.isArray(it.selectedAttributesSnapshot)
        ? it.selectedAttributesSnapshot.map((a) => a.value).filter(Boolean).join(' · ')
        : '';
      const sizeAttr = Array.isArray(it.selectedAttributesSnapshot)
        ? (it.selectedAttributesSnapshot.find((a) => ['size', 'capacity', 'format'].includes(a.slug))?.value ?? 'Standard')
        : 'Standard';
      const firstPl = Array.isArray(it.designPlacementsSnapshot) ? it.designPlacementsSnapshot[0] : undefined;
      return {
        key: it.id,
        name: it.productNameSnapshot,
        price: it.unitPrice,
        qty: it.quantity,
        size: sizeAttr,
        color: attrs || it.variantSkuSnapshot,
        image: it.imageUrl || '',
        productId: it.productId ?? undefined,
        variantId: it.variantId ?? undefined,
        design: firstPl
          ? {
              id: firstPl.designId,
              name: firstPl.designName,
              artwork: '',
              product: it.productNameSnapshot,
              colour: attrs,
              material: '',
              placements: (it.designPlacementsSnapshot ?? []).map(
                (p) => `${p.printZoneName} · ${p.printSizeName}`,
              ),
            }
          : undefined,
      };
    }),
    updates: (so.statusHistory ?? []).map((h) => ({
      stage: mapOrderStatusToStage(h.newStatus, so.fulfillmentStatus),
      at: h.createdAt,
      note: h.note,
    })),
  };
}

function mapSavedAddressToUi(a: SavedAddressRecord, fallbackEmail = ''): Customer['addresses'][number] {
  return {
    id: a.id,
    label: a.label,
    isDefault: a.isDefault,
    name: a.fullName,
    mobile: a.phone,
    email: a.email || fallbackEmail,
    address: [a.addressLine1, a.addressLine2].filter(Boolean).join(', '),
    city: a.city,
    state: a.state,
    pin: a.postalCode,
    landmark: a.landmark || '',
    latitude: a.latitude ?? null,
    longitude: a.longitude ?? null,
    placeId: a.placeId ?? null,
    formattedAddress: a.formattedAddress ?? null,
  };
}
const blankCustomer: Customer = { name: '', email: '', mobile: '', signedIn: false, addresses: [], newsletter: false, updates: true };
const blankAddress: Address = { name: '', mobile: '', email: '', address: '', city: '', state: '', pin: '', landmark: '' };
const accountPages: Page[] = ['Profile', 'Addresses', 'My Orders', 'My Enquiries', 'Account Settings'];
const policyPages: Page[] = ['Shipping Policy', 'Return and Refund Policy', 'Privacy Policy', 'Terms and Conditions'];
const orderStages = ['Order Placed', 'Confirmed', 'In Production', 'Ready for Dispatch', 'Shipped', 'Delivered'];
// Replace launch placeholders with verified brand contact details. Never route customers to invented numbers.
const support = { email: '', mobile: '', whatsapp: '', instagram: '', pinterest: '' };
const fieldStyle = 'mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600';
const secondaryButton = 'inline-flex min-h-11 items-center justify-center gap-3 border border-stone-300 px-4 text-sm hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-stone-600';
const money = (n: number) => formatInr(n);
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
function localRead<T,>(key: string, fallback: T): T { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; } }
function localWrite(key: string, value: unknown) { localStorage.setItem(key, JSON.stringify(value)); }
// Frontend persistence adapters: replace these boundaries with authenticated backend APIs.
function artworkStore(mode: 'get' | 'put', id: string, data?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('manoc-artwork', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, transaction = db.transaction('files', mode === 'put' ? 'readwrite' : 'readonly');
      const request = mode === 'put' ? transaction.objectStore('files').put(data, id) : transaction.objectStore('files').get(id);
      let result = ''; request.onsuccess = () => { result = typeof request.result === 'string' ? request.result : ''; };
      transaction.oncomplete = () => { db.close(); resolve(result); };
      transaction.onerror = () => { db.close(); reject(transaction.error); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    };
  });
}
const quoteSubtotal = (e: CustomEnquiry) => e.quote?.lines.reduce((sum, line) => sum + line.amount, 0) || 0;
const lineTotal = (item: BagItem) => item.custom ? quoteSubtotal(item.custom) : item.price * item.qty;
const defaultShippingConfig = { defaultShippingCharge: 80, freeShippingThreshold: 2000, dispatchTime: '3–5 business days' };
function cartTotals(
  items: BagItem[],
  shippingConfig = defaultShippingConfig,
  deliveryChargeOverride?: number | null,
) {
  const subtotal = items.reduce((sum, item) => sum + lineTotal(item), 0);
  const standard = items.filter(item => !item.custom);
  const standardTotal = standard.reduce((sum, item) => sum + lineTotal(item), 0);
  const baseShipping =
    typeof deliveryChargeOverride === 'number'
      ? deliveryChargeOverride
      : (standard.length && standardTotal < shippingConfig.freeShippingThreshold ? shippingConfig.defaultShippingCharge : 0);
  const shipping = baseShipping + items.reduce((sum, item) => sum + (item.custom?.quote?.shipping || 0), 0);
  return { subtotal, shipping, total: subtotal + shipping };
}
function ArtworkPreview({ art }: { art: Artwork }) {
  const [src, setSrc] = useState(art.data);
  const [missing, setMissing] = useState(false);
  useEffect(() => { let active = true; if (!art.data) artworkStore('get', art.id).then(data => { if (active) { setSrc(data); setMissing(!data); } }).catch(() => { if (active) setMissing(true); }); return () => { active = false; }; }, [art.id, art.data]);
  return <div className="min-w-0 border border-stone-200 bg-[#faf9f6] p-3">{art.type.startsWith('image/') && src ? <Photo src={src} alt={art.name} className="h-24 w-full bg-stone-100 object-contain" /> : <div className="flex h-24 items-center justify-center bg-stone-100 px-2 text-center text-xs text-stone-600">{missing ? 'File not available on this device' : src ? 'PDF artwork' : 'Loading artwork…'}</div>}<p className="mt-2 break-all text-xs">{art.name}</p>{src && <a href={src} download={art.name} className="mt-1 inline-flex min-h-11 items-center text-xs underline">Download artwork</a>}</div>;
}
function CustomDetails({ enquiry, showQuote = false }: { enquiry: CustomEnquiry; showQuote?: boolean }) {
  return <details className="mt-3 text-sm"><summary className="min-h-11 cursor-pointer content-center underline underline-offset-4 focus-visible:ring-2">Customisation & artwork</summary><div className="space-y-3 pb-3 text-sm leading-6 text-stone-600"><p>Sizes: {Object.entries(enquiry.quantities).filter(([, q]) => q > 0).map(([s, q]) => `${s}: ${q}`).join(' · ')}</p>{Object.entries(enquiry.zones).map(([name, zone]) => <p key={name}>{name} · {zone.size}<br />{enquiry.artwork.find(a => a.id === zone.art)?.name}</p>)}<div className="grid grid-cols-2 gap-3">{enquiry.artwork.map(art => <ArtworkPreview key={art.id} art={art} />)}</div><p>Enquiry {enquiry.reference}</p>{showQuote && enquiry.quote && <div className="space-y-3 border-t border-stone-300 pt-4"><h4 className="font-medium text-stone-800">Accepted quotation · {enquiry.reference}</h4>{enquiry.quote.lines.map(line => <p key={line.label} className="flex justify-between gap-3"><span>{line.label}</span><span>{money(line.amount)}</span></p>)}<p className="flex justify-between"><span>Quoted delivery</span><span>{money(enquiry.quote.shipping)}</span></p><p className="flex justify-between font-medium text-stone-800"><span>Quoted total</span><span>{money(quoteSubtotal(enquiry) + enquiry.quote.shipping)}</span></p></div>}</div></details>;
}
function CartLine({ item, update, remove, productList = [] }: { item: BagItem; update?: (qty: number) => void; remove?: () => void; productList?: Product[] }) {
  const fallbackProduct = productList.find(p => p.name === item.name);
  return <article className="flex min-w-0 gap-4 border-b border-stone-200 py-6 md:gap-6">
    <Photo src={item.image || (fallbackProduct ? productPhoto(fallbackProduct, 400) : '')} alt={item.name} className="h-32 w-24 shrink-0 bg-stone-200 object-cover md:h-40 md:w-32" />
    <div className="min-w-0 flex-1"><div className="flex flex-wrap justify-between gap-2"><h3 className="text-base font-medium tracking-tight">{item.name}</h3><span className="text-sm font-medium">{money(lineTotal(item))}</span></div><p className="mt-2 text-sm leading-6 text-stone-600">{item.custom ? `${item.custom.colour} · ${item.custom.material} · Custom artwork` : item.color}<br />{item.custom ? `${item.qty} pieces · accepted quotation` : `Size: ${item.size} · ${money(item.price)} each`}</p>
      {item.custom && <CustomDetails enquiry={item.custom} showQuote />}
      {item.design && <div className="mt-3 flex gap-3 border-l border-stone-300 pl-3"><Photo src={item.design.artwork} alt={item.design.name} className="h-16 w-12 shrink-0 object-contain" /><div className="text-xs leading-6 text-stone-600"><p className="font-medium text-stone-800">MANOC design · {item.design.name}</p><p>{item.design.placements.join(' · ')}</p><a href={`#design-preview/${item.design.id}`} className="inline-flex min-h-11 items-center underline">View original design</a></div></div>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">{update && !item.custom ? <div className="flex items-center border border-stone-300"><button aria-label={`Decrease ${item.name} quantity`} disabled={item.qty <= 1} onClick={() => update(item.qty - 1)} className="flex h-11 w-11 items-center justify-center focus-visible:ring-2 disabled:text-stone-500"><Icon name="minus" /></button><input aria-label={`Quantity for ${item.name}`} type="number" min="1" max={item.maxQty || 99} value={item.qty} onChange={e => update(Math.max(1, Math.min(item.maxQty || 99, Math.floor(Number(e.target.value)) || 1)))} className="h-11 w-12 bg-transparent text-center text-sm focus-visible:ring-2" /><button aria-label={`Increase ${item.name} quantity`} disabled={item.qty >= (item.maxQty || 99)} onClick={() => update(item.qty + 1)} className="flex h-11 w-11 items-center justify-center focus-visible:ring-2 disabled:text-stone-500"><Icon name="plus" /></button></div> : <span className="text-xs text-stone-600">{item.custom ? 'Quoted quantities fixed; request a new quote to change.' : `Quantity: ${item.qty}`}</span>}{remove && <button onClick={remove} className="min-h-11 text-sm underline underline-offset-4">Remove</button>}</div>
    </div>
  </article>;
}
function OrderTotals({
  items,
  shippingConfig = defaultShippingConfig,
  deliveryLocation,
}: {
  items: BagItem[];
  shippingConfig?: typeof defaultShippingConfig;
  deliveryLocation?: DeliveryAvailabilityResult['deliveryLocation'] | null;
}) {
  const overrideCharge = deliveryLocation ? deliveryLocation.totalDeliveryCharge : null;
  const totals = cartTotals(items, shippingConfig, overrideCharge);
  return (
    <div className="space-y-4 text-sm">
      <div className="flex justify-between"><span>Subtotal</span><span>{money(totals.subtotal)}</span></div>
      {deliveryLocation ? (
        <div className="space-y-2 border-y border-stone-200 py-3">
          <div className="flex justify-between font-medium text-stone-800">
            <span>Delivery Area</span>
            <span>{deliveryLocation.name}</span>
          </div>
          {deliveryLocation.breakdown.map((b, idx) => (
            <div key={`${b.label}-${idx}`} className="flex justify-between text-xs text-stone-600">
              <span>{b.label}</span>
              <span>{money(b.amount)}</span>
            </div>
          ))}
          <div className="flex justify-between pt-1 font-medium text-stone-800">
            <span>Total Delivery Charges</span>
            <span>{money(deliveryLocation.totalDeliveryCharge)}</span>
          </div>
        </div>
      ) : (
        <>
          <div className="flex justify-between text-stone-600">
            <span>Delivery</span>
            <span>{totals.shipping ? money(totals.shipping) : 'Select location on map'}</span>
          </div>
          <p className="text-xs leading-6 text-stone-600">
            Delivery charges are calculated automatically based on your pinned delivery area.
          </p>
        </>
      )}
      <div className="flex justify-between border-t border-stone-300 pt-5 text-lg font-medium">
        <span>Total <span className="text-xs font-normal">INR</span></span>
        <span>{money(totals.total)}</span>
      </div>
    </div>
  );
}
function CheckoutForm({
  items,
  placeOrder,
  back,
  savedAddresses = [],
  initialAddress,
  addressOnly = false,
  quotedOrder = false,
  submitting = false,
  submitError = '',
  shippingConfig = defaultShippingConfig,
  codMaxOrderValue = 10000,
  isAuthenticated = false,
}: {
  items: BagItem[];
  placeOrder: (address: Address, options?: { selectedAddressId?: string; saveAddress?: boolean }) => void | Promise<void>;
  back: () => void;
  savedAddresses?: Customer['addresses'];
  initialAddress?: Address;
  addressOnly?: boolean;
  quotedOrder?: boolean;
  submitting?: boolean;
  submitError?: string;
  shippingConfig?: typeof defaultShippingConfig;
  codMaxOrderValue?: number;
  isAuthenticated?: boolean;
}) {
  const pickAddress = (a?: Partial<Address> | null): Address => ({
    name: typeof a?.name === 'string' ? a.name : '',
    mobile: typeof a?.mobile === 'string' ? a.mobile : '',
    email: typeof a?.email === 'string' ? a.email : '',
    address: typeof a?.address === 'string' ? a.address : '',
    city: typeof a?.city === 'string' ? a.city : '',
    state: typeof a?.state === 'string' ? a.state : '',
    pin: typeof a?.pin === 'string' ? a.pin : '',
    landmark: typeof a?.landmark === 'string' ? a.landmark : '',
    latitude: typeof a?.latitude === 'number' ? a.latitude : null,
    longitude: typeof a?.longitude === 'number' ? a.longitude : null,
    placeId: typeof a?.placeId === 'string' ? a.placeId : null,
    formattedAddress: typeof a?.formattedAddress === 'string' ? a.formattedAddress : null,
  });
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [saveAddress, setSaveAddress] = useState(true);
  const [address, setAddress] = useState<Address>(() => {
    if (addressOnly) return pickAddress(initialAddress || blankAddress);
    const draft = localRead<Partial<Address>>('manoc-checkout-draft', {});
    return {
      name: draft.name || initialAddress?.name || '',
      mobile: draft.mobile || initialAddress?.mobile || '',
      email: draft.email || initialAddress?.email || '',
      address: draft.address || initialAddress?.address || '',
      city: draft.city || initialAddress?.city || '',
      state: draft.state || initialAddress?.state || '',
      pin: draft.pin || initialAddress?.pin || '',
      landmark: draft.landmark || initialAddress?.landmark || '',
      latitude: typeof draft.latitude === 'number' ? draft.latitude : initialAddress?.latitude ?? null,
      longitude: typeof draft.longitude === 'number' ? draft.longitude : initialAddress?.longitude ?? null,
      placeId: typeof draft.placeId === 'string' ? draft.placeId : initialAddress?.placeId ?? null,
      formattedAddress:
        typeof draft.formattedAddress === 'string'
          ? draft.formattedAddress
          : initialAddress?.formattedAddress ?? null,
    };
  });
  const [activeZones, setActiveZones] = useState<ActiveDeliveryLocationSummary[]>([]);
  const [deliveryCheck, setDeliveryCheck] = useState<DeliveryAvailabilityResult | null>(null);
  const [checkingDelivery, setCheckingDelivery] = useState(false);

  useEffect(() => {
    fetchActiveDeliveryLocations()
      .then(setActiveZones)
      .catch(() => setActiveZones([]));
  }, []);

  useEffect(() => {
    if (typeof address.latitude !== 'number' || typeof address.longitude !== 'number') {
      setDeliveryCheck(null);
      return;
    }
    let cancelled = false;
    setCheckingDelivery(true);
    checkDeliveryAvailability(address.latitude, address.longitude)
      .then((res) => {
        if (!cancelled) setDeliveryCheck(res);
      })
      .catch(() => {
        if (!cancelled) {
          setDeliveryCheck({
            deliverable: false,
            message: 'Unable to verify delivery availability right now.',
            deliveryLocation: null,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingDelivery(false);
      });
    return () => {
      cancelled = true;
    };
  }, [address.latitude, address.longitude]);

  useEffect(() => {
    if (addressOnly || !initialAddress) return;
    setAddress((prev) => ({
      ...prev,
      name: prev.name || initialAddress.name || '',
      email: prev.email || initialAddress.email || '',
      mobile: prev.mobile || initialAddress.mobile || '',
    }));
  }, [addressOnly, initialAddress?.name, initialAddress?.email, initialAddress?.mobile]);
  useEffect(() => {
    if (!addressOnly && savedAddresses.length > 0 && !selectedAddressId && !address.address.trim()) {
      const preferred = savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0];
      if (preferred?.id) {
        setSelectedAddressId(preferred.id);
        setAddress(pickAddress(preferred));
      }
    }
  }, [addressOnly, savedAddresses]);
  useEffect(() => {
    if (!addressOnly) {
      try {
        localWrite('manoc-checkout-draft', address);
      } catch {
        /* ignore */
      }
    }
  }, [address, addressOnly]);
  const [errors, setErrors] = useState<Partial<Record<keyof Address, string>>>({});
  const [consent, setConsent] = useState(false);
  const [formError, setFormError] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);
  const fields: { key: 'name' | 'mobile' | 'email' | 'address' | 'city' | 'state' | 'pin' | 'landmark'; title: string; auto: string; type?: string; wide?: boolean }[] = [
    { key: 'name', title: 'Full name', auto: 'name', wide: true },
    { key: 'mobile', title: 'Mobile number', auto: 'tel', type: 'tel' },
    { key: 'email', title: 'Email address', auto: 'email', type: 'email' },
    { key: 'address', title: 'House / flat, street and area', auto: 'street-address', wide: true },
    { key: 'city', title: 'City', auto: 'address-level2' },
    { key: 'state', title: 'State / union territory', auto: 'address-level1' },
    { key: 'pin', title: 'PIN code', auto: 'postal-code' },
    { key: 'landmark', title: 'Landmark (optional)', auto: 'off' },
  ];
  const deliveryOverride =
    !quotedOrder && deliveryCheck?.deliverable && deliveryCheck.deliveryLocation
      ? deliveryCheck.deliveryLocation.totalDeliveryCharge
      : null;
  const orderTotals = cartTotals(items, shippingConfig, deliveryOverride);
  const overCodLimit = !addressOnly && orderTotals.total > codMaxOrderValue;
  const hasCoordinates = typeof address.latitude === 'number' && typeof address.longitude === 'number';
  const unserviceable = !addressOnly && hasCoordinates && !checkingDelivery && deliveryCheck?.deliverable === false;
  const missingMapPin = !addressOnly && !hasCoordinates;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const cleaned: Address = {
      name: (address.name ?? '').trim(),
      mobile: (address.mobile ?? '').trim(),
      email: (address.email ?? '').trim(),
      address: (address.address ?? '').trim(),
      city: (address.city ?? '').trim(),
      state: (address.state ?? '').trim(),
      pin: (address.pin ?? '').trim(),
      landmark: (address.landmark ?? '').trim(),
      latitude: address.latitude ?? null,
      longitude: address.longitude ?? null,
      placeId: address.placeId ?? null,
      formattedAddress: address.formattedAddress ?? null,
    };
    const next: typeof errors = {};
    if (cleaned.name.length < 2) next.name = 'Enter your full name (at least 2 characters).';
    if (!/^(?:91)?[6-9]\d{9}$/.test(cleaned.mobile.replace(/\D/g, ''))) next.mobile = 'Enter a valid 10-digit Indian mobile number.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned.email)) next.email = 'Enter a valid email address.';
    if (cleaned.address.length < 5) next.address = 'Include your house / flat, street and area (at least 5 characters).';
    for (const key of ['city', 'state'] as const) if (cleaned[key].length < 2 || !/[a-z]/i.test(cleaned[key])) next[key] = `Enter a valid ${key}.`;
    if (!/^[1-9]\d{5}$/.test(cleaned.pin)) next.pin = 'Enter a valid 6-digit Indian PIN code.';
    setErrors(next);
    const missingSummary = Object.keys(next).map((k) => fields.find((f) => f.key === k)?.title || k).join(', ');
    const mapIssue = !addressOnly
      ? !hasCoordinates
        ? 'Search or pin your exact delivery location on the map.'
        : deliveryCheck?.deliverable === false
          ? deliveryCheck.message
          : ''
      : '';
    setFormError(
      Object.keys(next).length
        ? `Please complete valid delivery details: ${missingSummary}.`
        : mapIssue
          ? mapIssue
          : consent || addressOnly
            ? ''
            : 'Please confirm your Cash on Delivery order details.',
    );
    if (Object.keys(next).length || mapIssue || (!consent && !addressOnly) || overCodLimit) {
      requestAnimationFrame(() => {
        errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        errorRef.current?.focus({ preventScroll: true });
      });
      return;
    }
    try {
      await placeOrder(cleaned, {
        selectedAddressId: selectedAddressId || undefined,
        saveAddress: !selectedAddressId && saveAddress && isAuthenticated,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit order. Please try again.');
    }
  }
  return <div className={`grid items-start gap-10 ${addressOnly ? '' : 'lg:grid-cols-[1.15fr_0.85fr] lg:gap-16'}`}>
    <form noValidate onSubmit={(e) => void submit(e)} className="min-w-0"><h2 className="text-2xl tracking-tight">{addressOnly ? 'A place for your everyday.' : 'Your details, then you’re all set.'}</h2><p className="mt-3 text-sm leading-7 text-stone-600">Delivery address: India. Fields marked * are required.</p>
      {!addressOnly && savedAddresses.length > 0 && <label className="mt-5 block text-sm">Use a saved address<select value={selectedAddressId} onChange={e => { const val = e.target.value; setSelectedAddressId(val); const chosen = savedAddresses.find(a => a.id === val); if (chosen) { setAddress(pickAddress(chosen)); setErrors({}); } }} className={fieldStyle}><option value="">Enter a new address or pick saved…</option>{savedAddresses.map(a => <option key={a.id} value={a.id}>{a.label} · {a.address}, {a.city}</option>)}</select></label>}
      {(Object.keys(errors).length > 0 || formError || submitError || overCodLimit) && <div ref={errorRef} tabIndex={-1} role="alert" className="mt-6 border border-red-700 bg-red-50 p-4 text-sm leading-7 text-red-800 outline-none">{submitError || (overCodLimit ? `Cash on Delivery is available up to ${money(codMaxOrderValue)}. Your order total is ${money(orderTotals.total)}.` : 'Please check the highlighted fields.')}{formError && <p>{formError}</p>}</div>}

      <div className="mt-6">
        <CustomerDeliveryMap
          latitude={address.latitude ?? null}
          longitude={address.longitude ?? null}
          activeZones={activeZones}
          onSelectLocation={(loc) => {
            setAddress((prev) => ({
              ...prev,
              latitude: loc.lat,
              longitude: loc.lng,
              placeId: loc.placeId ?? prev.placeId ?? null,
              formattedAddress: loc.formattedAddress ?? prev.formattedAddress ?? null,
              address: loc.fromSearch && loc.road ? loc.road : prev.address || loc.road || '',
              city: loc.city || prev.city,
              state: loc.state || prev.state,
              pin: loc.postalCode && /^[1-9]\d{5}$/.test(loc.postalCode) ? loc.postalCode : prev.pin,
            }));
            setErrors((prev) => ({ ...prev, city: undefined, state: undefined, pin: undefined }));
          }}
        />
        <div className="mt-3">
          {checkingDelivery ? (
            <p className="border border-stone-300 bg-stone-50 px-3 py-2 text-xs text-stone-700">
              Checking delivery availability for your pinned location…
            </p>
          ) : deliveryCheck?.deliverable && deliveryCheck.deliveryLocation ? (
            <div className="border border-emerald-700/30 bg-emerald-50/70 p-3.5 text-xs text-stone-800">
              <div className="flex flex-wrap items-center justify-between gap-2 font-medium text-emerald-950">
                <span>Delivery Area: {deliveryCheck.deliveryLocation.name}</span>
                <span>Total Delivery Charges: {money(deliveryCheck.deliveryLocation.totalDeliveryCharge)}</span>
              </div>
              <div className="mt-2 space-y-1 border-t border-emerald-900/15 pt-2 text-stone-700">
                {deliveryCheck.deliveryLocation.breakdown.map((b, idx) => (
                  <div key={`${b.label}-${idx}`} className="flex justify-between">
                    <span>{b.label}</span>
                    <span>{money(b.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : unserviceable ? (
            <div role="alert" className="border border-red-700 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900">
              {deliveryCheck?.message || "Sorry, we currently don't deliver to this location."}
            </div>
          ) : (
            <p className="border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              Pin your delivery location on the map above to verify serviceability and calculate exact delivery charges.
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">{fields.map((f, index) => <div key={f.key} className={f.wide ? 'sm:col-span-2' : ''}>{index === 3 && <h3 className="mb-6 mt-4 border-t border-stone-200 pt-6 text-xl">Delivery address</h3>}<label htmlFor={`checkout-${f.key}`} className="block text-sm">{f.title}{f.key !== 'landmark' && ' *'}</label><input id={`checkout-${f.key}`} required={f.key !== 'landmark'} aria-invalid={!!errors[f.key]} aria-describedby={errors[f.key] ? `error-${f.key}` : undefined} type={f.type || 'text'} autoComplete={f.auto} inputMode={f.key === 'pin' ? 'numeric' : undefined} maxLength={f.key === 'pin' ? 6 : undefined} value={address[f.key]} onChange={e => { setSelectedAddressId(''); setAddress({ ...address, [f.key]: e.target.value }); setErrors({ ...errors, [f.key]: undefined }); }} className={`mt-2 min-h-12 w-full border bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600 ${errors[f.key] ? 'border-red-700' : 'border-stone-300'}`} />{errors[f.key] && <p id={`error-${f.key}`} className="mt-2 text-sm text-red-800">{errors[f.key]}</p>}</div>)}</div>
      {!addressOnly && isAuthenticated && !selectedAddressId && <label className="mt-5 flex min-h-11 items-center gap-3 text-sm text-stone-700"><input type="checkbox" checked={saveAddress} onChange={e => setSaveAddress(e.target.checked)} className="h-4 w-4 accent-stone-800" />Save this delivery address to my account</label>}
      {!addressOnly && <><fieldset className="mt-8 border-t border-stone-200 pt-6"><legend className="text-xl">Payment method</legend><label className="mt-3 flex min-h-16 items-center gap-3 border border-stone-800 p-4 text-sm"><input type="radio" name="payment" checked readOnly className="h-4 w-4 accent-stone-800" /><span className="flex-1 font-medium">Cash on Delivery (COD)<span className="mt-1 block text-xs font-normal text-stone-600">Pay {money(orderTotals.total)} when your order arrives (eligible up to {money(codMaxOrderValue)}).</span></span><Icon name="check" /></label></fieldset><label className="mt-6 flex min-h-11 items-start gap-3 text-sm leading-6"><input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); if (e.target.checked && Object.keys(errors).length === 0) setFormError(''); }} className="mt-1 h-4 w-4 shrink-0 accent-stone-800" /><span>I confirm these delivery details and authorize this Cash on Delivery order. *</span></label></>}
      {(formError || submitError || overCodLimit) && !addressOnly && <div role="alert" className="mt-4 border-l-2 border-red-700 bg-red-50 px-4 py-3 text-sm text-red-800">{submitError || (overCodLimit ? `Cash on Delivery is available up to ${money(codMaxOrderValue)}.` : formError)}</div>}
      <button type="submit" disabled={submitting || (!addressOnly && (!items.length || checkingDelivery || unserviceable || missingMapPin)) || overCodLimit} className={`${button} mt-6 w-full disabled:cursor-not-allowed disabled:bg-stone-500`}>{submitting ? 'Placing order…' : addressOnly ? 'Save Delivery Address' : unserviceable ? 'Delivery unavailable for this area' : `${quotedOrder ? 'Place Accepted-Quote Order' : 'Place COD Order'} · ${money(orderTotals.total)}`}<Icon name="arrow" /></button><button type="button" className="mt-4 min-h-11 w-full text-sm underline" onClick={back}>{addressOnly ? 'Cancel' : quotedOrder ? 'Back to My Enquiry' : 'Back to cart'}</button>
    </form>
    {!addressOnly && <aside className="min-w-0 border border-stone-200 bg-[#f1f0ea] p-5 md:p-7 lg:sticky lg:top-6"><h2 className="text-xl font-medium">Your order</h2>{items.map(item => <CartLine key={item.key} item={item} />)}<div className="mt-6"><OrderTotals items={items} shippingConfig={shippingConfig} deliveryLocation={!quotedOrder ? deliveryCheck?.deliveryLocation : null} /></div><p className="mt-6 text-xs leading-6 text-stone-600">No card details required. Cash on Delivery order protected by atomic stock reservation, authoritative boundary verification, and duplicate-retry protection.</p></aside>}
  </div>;
}
function AccountView({
  page,
  customer,
  save,
  open,
  onAuthSuccess,
}: {
  page: Page;
  customer: Customer;
  save: (next: Customer) => boolean;
  open: (page: Page) => void;
  onAuthSuccess?: () => void;
}) {
  const authApi = useCustomerAuth();
  const [draft, setDraft] = useState(customer);
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [label, setLabel] = useState('Home');
  const [remove, setRemove] = useState<string | null>(null);
  useEffect(() => setDraft(customer), [customer]);
  useEffect(() => { setFeedback(''); setError(''); setEditing(null); }, [page]);
  const auth = page === 'Login' || page === 'Sign Up' || page === 'Forgot Password' || page === 'Reset Password';
  async function authenticate(event: React.FormEvent) {
    event.preventDefault(); setError(''); setFeedback(''); setSubmitting(true);
    try {
      if (page === 'Forgot Password') {
        await apiRequest('/auth/forgot-password', { method: 'POST', skipAuth: true, body: JSON.stringify({ email: draft.email.trim() }) });
        setFeedback('If an account exists for that email, reset instructions have been prepared.');
        return;
      }
      if (page === 'Reset Password') {
        await apiRequest('/auth/reset-password', { method: 'POST', skipAuth: true, body: JSON.stringify({ token: resetToken.trim(), newPassword: password }) });
        setPassword(''); setResetToken(''); setFeedback('Password reset successful. You can sign in now.');
        open('Login');
        return;
      }
      const user = page === 'Login'
        ? await authApi.login(draft.email.trim(), password)
        : await authApi.register({ name: draft.name.trim(), email: draft.email.trim(), phone: draft.mobile.trim() || undefined, password });
      save({ ...customer, name: user.name, email: user.email, mobile: user.phone || '', signedIn: true, newsletter: user.newsletterOptIn ?? customer.newsletter, updates: user.updatesOptIn ?? customer.updates });
      setPassword('');
      if (onAuthSuccess) onAuthSuccess();
      else open('Profile');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach MANOC API. Please check the backend connection.');
    } finally {
      setSubmitting(false);
    }
  }
  if (auth) return <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-2 md:px-10">
    <div className="relative hidden min-h-[620px] overflow-hidden md:block"><Photo src="/images/manoc-printed-campaign.png" alt="MANOC printed cotton tees in the everyday collection" className="h-full w-full object-cover object-[65%_center]" /><div className="absolute bottom-7 left-7 right-7 bg-[#faf9f6] p-6"><p className="text-xs tracking-widest">YOUR EVERYDAY, ALL IN ONE PLACE</p><p className="mt-3 font-serif text-4xl italic">A little more you.</p></div></div>
    <div className="flex flex-col justify-center py-5 lg:px-10"><p className="mb-4 text-xs tracking-widest text-stone-600">YOUR MANOC</p><h1 className="text-4xl font-medium tracking-tight">{page === 'Login' ? 'Good to see you again.' : page === 'Sign Up' ? 'Make yourself at home.' : page === 'Forgot Password' ? 'Reset your password.' : 'Choose a new password.'}</h1><p className="mt-5 text-sm leading-7 text-stone-600">Keep your details, delivery addresses, orders and ideas together.</p>
      <form onSubmit={e => void authenticate(e)} className="mt-6 space-y-5">
        {page === 'Sign Up' && <><label className="block text-sm">Your name *<input required minLength={2} autoComplete="name" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} className={fieldStyle} /></label><label className="block text-sm">Mobile number (optional)<input type="tel" pattern="(?:\+?91)?[6-9][0-9]{9}" placeholder="10-digit Indian mobile number" autoComplete="tel" value={draft.mobile} onChange={e => setDraft({ ...draft, mobile: e.target.value })} className={fieldStyle} /></label></>}
        {(page === 'Login' || page === 'Sign Up' || page === 'Forgot Password') && <label className="block text-sm">Email address *<input type="email" required autoComplete="email" value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} className={fieldStyle} /></label>}
        {page === 'Reset Password' && <label className="block text-sm">Reset token *<input required minLength={16} value={resetToken} onChange={e => setResetToken(e.target.value)} className={fieldStyle} /></label>}
        {(page === 'Login' || page === 'Sign Up' || page === 'Reset Password') && <label className="block text-sm">{page === 'Reset Password' ? 'New password *' : 'Password *'}<input type="password" required minLength={8} autoComplete={page === 'Login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} className={fieldStyle} /><span className="mt-2 block text-xs text-stone-600">Minimum 8 characters.</span></label>}
        {feedback && <p role="status" className="border border-stone-300 bg-[#eeede6] p-3 text-sm leading-6">{feedback}</p>}
        {error && <p role="alert" className="text-sm leading-6 text-red-800">{error}</p>}
        <button disabled={submitting} className={`${button} w-full disabled:bg-stone-500`} type="submit">{submitting ? 'Please wait…' : page === 'Login' ? 'Log in' : page === 'Sign Up' ? 'Create account' : page === 'Forgot Password' ? 'Request reset' : 'Update password'}<Icon name="arrow" /></button>
      </form>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        <button type="button" onClick={() => open(page === 'Login' ? 'Sign Up' : 'Login')} className="min-h-11 underline underline-offset-4">{page === 'Login' ? 'New here? Create an account' : 'Already have an account? Log in'}</button>
        {page === 'Login' && <button type="button" onClick={() => open('Forgot Password')} className="min-h-11 text-stone-600 underline underline-offset-4">Forgot password?</button>}
      </div>
    </div>
  </section>;
  return <div className="mx-auto max-w-3xl">
    <p className="mb-3 text-xs tracking-widest text-stone-600">YOUR MANOC / {page.toUpperCase()}</p><h1 className="text-4xl font-medium tracking-tight">{page === 'Profile' ? authApi.user ? `Hello, ${customer.name.split(' ')[0] || 'you'}.` : 'Your everyday, together.' : page === 'Addresses' ? 'A place to call yours.' : 'The little preferences.'}</h1>
    {!authApi.user && <div className="my-6 flex flex-wrap items-center justify-between gap-3 border border-stone-300 bg-[#eeede6] p-5"><p className="max-w-md text-sm leading-7 text-stone-600">Sign in or create an account to keep your orders, enquiries and saved details synced.</p><button className={secondaryButton} onClick={() => open('Login')}>Log in / Sign up</button></div>}
    {feedback && <p role="status" className="my-5 border border-stone-300 bg-[#eeede6] p-4 text-sm">{feedback}</p>}
    {error && <p role="alert" className="my-5 border border-red-300 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    {page === 'Profile' && <form className="mt-8 space-y-6" onSubmit={async e => {
      e.preventDefault(); setError(''); setFeedback('');
      if (authApi.user) {
        try {
          const updated = await authApi.updateProfile({ name: draft.name.trim(), phone: draft.mobile.trim() || undefined });
          save({ ...draft, name: updated.name, email: updated.email, mobile: updated.phone || '' });
          setFeedback('Profile saved.');
        } catch (err) { setError(err instanceof ApiError ? err.message : 'Unable to save profile.'); }
      } else if (save({ ...draft, name: draft.name.trim(), email: draft.email.trim() })) {
        setFeedback('Profile saved on this device.');
      }
    }}>
      {(['name', 'email', 'mobile'] as const).map(key => <label key={key} className="block text-sm">{key === 'name' ? 'Full name' : key === 'email' ? 'Email address' : 'Mobile number'} {key !== 'mobile' && '*'}<input type={key === 'email' ? 'email' : key === 'mobile' ? 'tel' : 'text'} required={key === 'name' || key === 'email'} readOnly={key === 'email' && Boolean(authApi.user)} minLength={key === 'name' ? 2 : undefined} pattern={key === 'mobile' ? '(?:\\+?91)?[6-9][0-9]{9}' : undefined} autoComplete={key === 'mobile' ? 'tel' : key} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} className={`${fieldStyle} ${key === 'email' && authApi.user ? 'bg-stone-100 text-stone-600' : ''}`} />{key === 'mobile' && <span className="mt-2 block text-xs text-stone-600">10-digit Indian mobile number.</span>}</label>)}<button className={button}>Save Profile <Icon name="check" /></button><p className="text-xs leading-6 text-stone-600">Profile changes do not alter previous order receipts or enquiry details.</p>
    </form>}
    {page === 'Addresses' && <div className="mt-8">{editing === null ? <><div className="mb-6 flex flex-wrap justify-between gap-4"><p className="text-sm text-stone-600">{customer.addresses.length} saved addresses · available at checkout</p><button className={secondaryButton} onClick={() => { setEditing('new'); setLabel('Home'); }}>Add Address <Icon name="plus" /></button></div><div className="space-y-4">{customer.addresses.length ? customer.addresses.map(a => <article key={a.id} className="border border-stone-200 p-6"><div className="flex items-center justify-between gap-2"><h2 className="text-lg font-medium">{a.label}</h2>{a.isDefault && <span className="border border-stone-300 bg-[#eeede6] px-2 py-0.5 text-[10px] tracking-wide">DEFAULT</span>}</div><address className="mt-3 text-sm not-italic leading-7 text-stone-600">{a.name}<br />{a.address}<br />{a.city}, {a.state} {a.pin}<br />{a.mobile}</address><div className="mt-3 flex gap-5"><button className="min-h-11 text-sm underline" onClick={() => { setEditing(a.id); setLabel(a.label); }}>Edit</button><button className="min-h-11 text-sm underline" onClick={() => setRemove(a.id)}>Remove</button></div></article>) : <div className="border border-dashed border-stone-300 bg-[#f1f0ea] p-8 text-center"><p className="font-serif text-3xl italic">Your next delivery starts here.</p><p className="mt-4 text-sm leading-7 text-stone-600">No saved addresses yet. Add one now to make your next checkout simpler.</p></div>}</div></> : <div className="border border-stone-200 p-5 md:p-8"><label className="mb-6 block text-sm">Address label<input maxLength={40} value={label} onChange={e => setLabel(e.target.value)} className={fieldStyle} placeholder="Home, studio, work…" /></label><CheckoutForm key={editing} addressOnly submitting={submitting} submitError={error} items={[]} initialAddress={customer.addresses.find(a => a.id === editing) || { ...blankAddress, name: customer.name, email: customer.email, mobile: customer.mobile }} back={() => setEditing(null)} placeOrder={async (address) => {
      setError(''); setFeedback('');
      if (authApi.user) {
        setSubmitting(true);
        try {
          const payload = {
            label: label.trim() || 'Home',
            fullName: address.name,
            phone: address.mobile,
            email: address.email,
            addressLine1: address.address,
            landmark: address.landmark || undefined,
            city: address.city,
            state: address.state,
            postalCode: address.pin,
            ...(typeof address.latitude === 'number' ? { latitude: address.latitude } : {}),
            ...(typeof address.longitude === 'number' ? { longitude: address.longitude } : {}),
            ...(address.placeId ? { placeId: address.placeId } : {}),
            ...(address.formattedAddress ? { formattedAddress: address.formattedAddress } : {}),
          };
          const savedRecord = editing === 'new' ? await createMyAddress(payload) : await updateMyAddress(editing, payload);
          const mapped = mapSavedAddressToUi(savedRecord, authApi.user.email);
          save({
            ...customer,
            addresses: editing === 'new' ? [...customer.addresses, mapped] : customer.addresses.map(a => a.id === editing ? mapped : a),
          });
          setEditing(null);
          setFeedback('Address saved to your account.');
        } catch (err) {
          setError(err instanceof ApiError ? err.message : 'Unable to save address.');
        } finally {
          setSubmitting(false);
        }
      } else {
        const savedAddress = { ...address, id: editing === 'new' ? uid('ADDR') : editing, label: label.trim() || 'Address' };
        if (save({ ...customer, addresses: editing === 'new' ? [...customer.addresses, savedAddress] : customer.addresses.map(a => a.id === editing ? savedAddress : a) })) {
          setEditing(null); setFeedback('Address saved on this device.');
        }
      }
    }} /></div>}</div>}
    {page === 'Account Settings' && <div className="mt-8 space-y-7"><form onSubmit={async e => {
      e.preventDefault(); setError(''); setFeedback('');
      if (authApi.user) {
        try {
          await authApi.updateProfile({ updatesOptIn: draft.updates, newsletterOptIn: draft.newsletter });
          save(draft);
          setFeedback('Preferences saved.');
        } catch (err) { setError(err instanceof ApiError ? err.message : 'Unable to save preferences.'); }
      } else if (save(draft)) {
        setFeedback('Preferences saved on this device.');
      }
    }} className="space-y-5 border-y border-stone-200 py-6"><h2 className="text-xl">Keep in touch, your way.</h2>{([{ key: 'updates', label: 'Order & enquiry updates', text: 'Show notifications for quotations and account activity.' }, { key: 'newsletter', label: 'A little MANOC in your inbox', text: 'New collections and studio updates.' }] as const).map(pref => <label key={pref.key} className="flex min-h-14 items-start gap-3 text-sm"><input type="checkbox" checked={draft[pref.key]} onChange={e => setDraft({ ...draft, [pref.key]: e.target.checked })} className="mt-1 h-4 w-4 accent-stone-800" /><span>{pref.label}<span className="mt-1 block text-sm leading-6 text-stone-600">{pref.text}</span></span></label>)}<button className={button}>Save Preferences</button></form><div><h2 className="text-xl">Session &amp; security</h2><p className="mt-3 text-sm leading-7 text-stone-600">{authApi.user ? `Signed in as ${authApi.user.email}.` : 'Not currently signed in to a MANOC account.'}</p><button className={`${secondaryButton} mt-5`} onClick={async () => { await authApi.logout(); save({ ...blankCustomer, addresses: customer.addresses }); open('Login'); }}>Sign out</button></div></div>}
    {remove && <Modal title="Remove this address?" close={() => setRemove(null)}><p className="text-sm leading-7 text-stone-600">This removes the saved address from your account. It won’t affect previous orders.</p><div className="mt-6 flex gap-3"><button disabled={submitting} className={button} onClick={async () => {
      if (authApi.user) {
        setSubmitting(true);
        try {
          await deleteMyAddress(remove);
          save({ ...customer, addresses: customer.addresses.filter(a => a.id !== remove) });
          setRemove(null); setFeedback('Saved address removed.');
        } catch (err) {
          setError(err instanceof ApiError ? err.message : 'Unable to remove address.');
        } finally {
          setSubmitting(false);
        }
      } else if (save({ ...customer, addresses: customer.addresses.filter(a => a.id !== remove) })) {
        setRemove(null); setFeedback('Saved address removed.');
      }
    }}>Remove address</button><button className={secondaryButton} onClick={() => setRemove(null)}>Keep address</button></div></Modal>}
  </div>;
}
function OrderTracking({ order, cancelOrder, canceling, contact }: { order: Order; cancelOrder?: (reason: string) => void; canceling?: boolean; contact: () => void }) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const isCancelled = order.statusLabel === 'CANCELLED';
  const current = order.stage || 0;
  const updates = order.updates || [{ stage: 0, at: order.createdAt }];
  return <section className="mb-9 border border-stone-200 bg-[#f1f0ea] p-5 md:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-xs tracking-widest text-stone-600">ORDER TRACKING · {order.reference}</p><h2 className="mt-3 text-3xl font-medium tracking-tight">{isCancelled ? 'Order Cancelled' : orderStages[current]}</h2><p className="mt-3 text-sm leading-7 text-stone-600">{order.paymentStatus ? `Payment status: ${order.paymentStatus} (Cash on Delivery)` : 'Live order status & timeline.'}</p></div><div className="flex flex-wrap gap-3">{order.canCancel && cancelOrder && <button type="button" onClick={() => setConfirmCancel(true)} className="min-h-11 border border-red-700 px-4 text-sm text-red-800 hover:bg-red-50">Cancel Order</button>}<button className={secondaryButton} onClick={contact}>Need a hand? Contact MANOC <Icon name="arrow" /></button></div></div>
    {!isCancelled && <ol aria-label="Order progress" className="my-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">{orderStages.map((stage, index) => <li key={stage} aria-current={index === current ? 'step' : undefined} className={`flex items-center gap-3 border-t-2 pt-4 xl:flex-col xl:items-start ${index <= current ? 'border-[#414d36]' : 'border-stone-300'}`}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs ${index <= current ? 'bg-[#292d26] text-white' : 'border border-stone-400 text-stone-600'}`}>{index < current ? <Icon name="check" className="h-4 w-4" /> : index + 1}</span><span className={`text-sm ${index === current ? 'font-semibold' : 'text-stone-600'}`}>{stage}</span></li>)}</ol>}
    {order.shipments && order.shipments.length > 0 && (
      <div className="mb-5 border border-stone-300 bg-[#faf9f6] p-4 text-sm">
        <p className="font-medium">Shipment &amp; courier tracking</p>
        {order.shipments.map((s) => (
          <p key={s.id} className="mt-1 text-stone-600">{s.courier} · {s.trackingNumber || 'Pending AWB'} · {s.status}</p>
        ))}
      </div>
    )}
    <details open><summary className="min-h-11 cursor-pointer content-center text-sm font-medium">Status history</summary><ul className="space-y-3 pb-3">{[...updates].reverse().map((u, i) => <li key={`${u.at}-${i}`} className="flex flex-wrap justify-between gap-2 border-b border-stone-200 pb-3 text-sm"><span>{order.statusHistory?.[updates.length - 1 - i]?.newStatus ?? orderStages[u.stage]}{u.note ? ` — ${u.note}` : ''}</span><time className="text-xs text-stone-600" dateTime={u.at}>{new Date(u.at).toLocaleString()}</time></li>)}</ul></details>
    {confirmCancel && cancelOrder && <Modal title="Cancel this order?" close={() => setConfirmCancel(false)}><p className="text-sm leading-7 text-stone-600">Reserved inventory will be released back to stock immediately.</p><label className="mt-4 block text-sm">Reason (optional)<input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className={fieldStyle} placeholder="Ordered wrong size, changing shipping details…" /></label><div className="mt-6 flex gap-3"><button disabled={canceling} className={button} onClick={() => { cancelOrder(cancelReason); setConfirmCancel(false); }}>{canceling ? 'Cancelling…' : 'Confirm cancellation'}</button><button className={secondaryButton} onClick={() => setConfirmCancel(false)}>Keep order</button></div></Modal>}
  </section>;
}
function SupportPage({
  bulk,
  context,
  whatsapp,
  defaultContact,
  onCreatedEnquiry,
}: {
  bulk: boolean;
  context: string;
  whatsapp: () => void;
  defaultContact?: { name: string; email: string; mobile: string };
  onCreatedEnquiry?: () => Promise<void>;
}) {
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: defaultContact?.name || '',
    mobile: defaultContact?.mobile || '',
    email: defaultContact?.email || '',
    product: 'T-shirts',
    quantity: '25',
    artwork: '',
    requirements: context && context !== 'whatsapp' ? `Regarding ${context}: ` : '',
  });
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const created = await createEnquiryOnServer({
        enquiryType: bulk ? 'BULK' : 'GENERAL',
        contactName: form.name.trim(),
        contactEmail: form.email.trim(),
        contactPhone: form.mobile.trim() || undefined,
        customerNotes: bulk
          ? `Product: ${form.product} | Est. qty: ${form.quantity} | Artwork: ${form.artwork}\n${form.requirements.trim()}`
          : form.requirements.trim(),
        initialMessage: form.requirements.trim(),
        ...(bulk
          ? {
              items: [
                {
                  quantity: Math.max(1, Number(form.quantity) || 25),
                  requestedDetails: {
                    productCategory: form.product,
                    artworkAvailability: form.artwork || 'Not specified',
                  },
                },
              ],
            }
          : {}),
      });
      setReference(created.enquiryNumber);
      if (onCreatedEnquiry) await onCreatedEnquiry();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Your enquiry could not be submitted. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }
  return <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-10 lg:px-16"><p className="mb-4 text-xs tracking-widest text-stone-600">{bulk ? 'FOR YOUR PEOPLE / BULK PRINTING' : 'HERE FOR YOUR EVERYDAY'}</p><h1 className="max-w-3xl text-4xl font-medium tracking-tight md:text-6xl">{bulk ? <>Big ideas.<br /><span className="font-serif italic font-normal">Made together.</span></> : <>A conversation<br />starts <span className="font-serif italic font-normal">right here.</span></>}</h1><p className="mt-6 max-w-xl text-sm leading-7 text-stone-600">{bulk ? 'Group tees, corporate gifting, event merchandise, and a shared identity. Tell us what you have in mind — we’ll help shape the brief.' : 'Questions about a product, your artwork, or a recent order? Share the details and keep your idea moving.'}</p>
    <div className="mt-12 grid items-start gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16"><aside className="min-w-0">{bulk ? <><Photo src="/images/manoc-printed-campaign.png" alt="Coordinated MANOC printed T-shirts for groups and teams" className="aspect-[4/3] w-full object-cover" /><div className="mt-6 space-y-4">{['Groups & communities', 'Corporate & brand orders', 'Events & celebrations'].map((title, index) => <div key={title} className="flex gap-4 border-b border-stone-200 py-3"><span className="text-xs text-stone-600">0{index + 1}</span><h2 className="text-base font-medium">{title}</h2></div>)}</div></> : <div className="space-y-7"><div><h2 className="text-xl font-medium">Talk to MANOC</h2><p className="mt-3 text-sm leading-7 text-stone-600">{support.email || 'Support email will be published at launch.'}<br />{support.mobile || 'Phone and studio details will be published at launch.'}</p></div><div id="whatsapp" className="border border-stone-300 bg-[#eeede6] p-6"><h2 className="text-xl">Prefer a quick chat?</h2><p className="mt-3 text-sm leading-7 text-stone-600">Our WhatsApp contact option will be ready when the verified brand number is connected.</p><button onClick={whatsapp} className={`${button} mt-5`}><Icon name="chat" />Contact on WhatsApp</button>{!support.whatsapp && <p className="mt-3 text-xs leading-6 text-stone-600">WhatsApp is not connected yet. Use the enquiry form to reach our team directly.</p>}</div><div><h2 className="text-base font-medium">Follow the everyday</h2><div className="mt-2 flex gap-5">{['Instagram', 'Pinterest'].map(social => <span key={social} className="inline-flex min-h-11 items-center text-sm text-stone-600">{social} · coming soon</span>)}</div></div></div>}</aside>
      {reference ? <div role="status" className="border border-stone-300 bg-[#eeede6] p-7 md:p-10"><Icon name="check" /><h2 className="mt-6 text-3xl tracking-tight">{bulk ? 'Your bulk enquiry is submitted.' : 'Your message is in.'}</h2><p className="mt-5 text-sm leading-7 text-stone-600">Reference <strong>{reference}</strong>. Our studio team has received your enquiry and will respond shortly.</p><button className={`${secondaryButton} mt-6`} onClick={() => setReference('')}>Send another enquiry</button></div> : <form onSubmit={submit} className="space-y-6 border border-stone-200 p-5 md:p-8"><h2 className="text-2xl tracking-tight">{bulk ? 'Tell us about your order.' : 'How can we help?'}</h2><p className="text-sm leading-7 text-stone-600">Fields marked * are required.</p>{(['name', 'mobile', 'email'] as const).map(key => <label key={key} className="block text-sm">{key === 'name' ? 'Customer name' : key === 'mobile' ? 'Mobile number' : 'Email address'} *<input required type={key === 'email' ? 'email' : key === 'mobile' ? 'tel' : 'text'} minLength={key === 'name' ? 2 : undefined} pattern={key === 'mobile' ? '[6-9][0-9]{9}' : undefined} placeholder={key === 'mobile' ? '10-digit Indian mobile number' : ''} autoComplete={key === 'mobile' ? 'tel' : key} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} className={fieldStyle} /></label>)}
        {bulk && <><div className="grid gap-5 sm:grid-cols-2"><label className="text-sm">Product type *<select value={form.product} onChange={e => setForm({ ...form, product: e.target.value })} className={fieldStyle}>{categories.slice(1).map(c => <option key={c}>{c}</option>)}<option>Mixed products</option></select></label><label className="text-sm">Estimated quantity *<input type="number" required min="1" max="100000" step="1" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} className={fieldStyle} /></label></div><label className="block text-sm">Custom artwork availability *<select required value={form.artwork} onChange={e => setForm({ ...form, artwork: e.target.value })} className={fieldStyle}><option value="">Choose an option</option><option>Yes, print-ready artwork</option><option>I need design assistance</option><option>Not yet decided</option></select></label></>}
        <label className="block text-sm">{bulk ? 'Additional requirements' : 'Your message'} *<textarea required minLength={10} rows={5} value={form.requirements} onChange={e => setForm({ ...form, requirements: e.target.value })} className={`${fieldStyle} py-3`} placeholder={bulk ? 'Sizes, preferred date, print locations, group name…' : 'Please include your order or enquiry reference where applicable.'} /></label>{error && <p role="alert" className="text-sm text-red-800">{error}</p>}<button disabled={submitting} className={`${button} w-full`}>{submitting ? 'Submitting…' : bulk ? 'Submit Bulk Enquiry' : 'Submit Enquiry'}<Icon name="arrow" /></button><p className="text-xs leading-6 text-stone-600">Submitted directly to the MANOC team. No order or charge is created.</p>
      </form>}
    </div>
  </section>;
}
function PolicyPage({ page, contact }: { page: Page; contact: () => void }) {
  const content: Record<string, [string, string][]> = {
    'Shipping Policy': [['Delivery & coverage', 'This storefront supports delivery across India. PIN codes are checked for format and regional serviceability.'], ['Delivery charges', 'Standard delivery is ₹80 across India, complimentary for standard products totalling ₹2,000 or more. Custom delivery follows the accepted quotation. All displayed prices are in INR.'], ['Production & tracking', 'Custom pieces require artwork and quotation approval before production. Production and transit estimates appear in the accepted quote.'], ['Delivery assistance', 'For any delivery question, have your order reference and address ready when contacting support.']],
    'Return and Refund Policy': [['Before purchasing', 'This is a draft customer-policy layout, not an active returns offer. Return windows, eligibility, exclusions and refund processing times must be finalised by MANOC before accepting live orders.'], ['Standard products', 'The final policy will explain condition requirements, proof of purchase, return shipping and how to request an exchange or refund. Keep packaging and order details until you are satisfied with your purchase.'], ['Custom printed products', 'Custom work is made to your approved artwork, specifications and size quantities. Review your brief and quotation carefully. Rights for defective, incorrect or damaged goods will be described in the final policy and remain subject to applicable law.'], ['How to request help', 'Contact MANOC with your order reference, a description of the issue and supporting photographs. No real payment is taken in this demo, so there is no live refund to process.']],
    'Privacy Policy': [['What stays on this device', 'Demo profile details, saved addresses, preferences, carts, support enquiries, conversations and demo orders are stored in your browser. Submitted artwork is stored in IndexedDB. Use sample personal information when exploring.'], ['Authentication & communications', 'Login and signup are demonstrations only. Passwords are neither stored nor verified. No email, WhatsApp message or customer enquiry is sent to MANOC. Admin messages and quotations are simulated.'], ['External resources', 'Product photography and fonts may load from external image and font providers. Those requests are governed by their respective policies. No payment gateway is connected.'], ['Your local data', 'Clear this site’s browser storage to remove demo records and artwork. Signing out does not delete local order history. A full privacy policy, retention rules and customer rights process are required before backend launch.']],
    'Terms and Conditions': [['Using this preview', 'MANOC is presented as a fashion and custom printing brand. This website is an interactive frontend demonstration. Sample prices, product specifications, availability, quotes and timelines are not a binding live offer.'], ['Orders & payment', 'Demo COD checkout creates a browser-only order record. It does not create a purchase contract, payment obligation, production request or delivery. Final sale, tax and fulfilment terms will be published before live ordering.'], ['Artwork & approvals', 'Only submit artwork you own or are authorised to reproduce. Check spelling, print zones, fixed print sizes, variants and size-wise quantities before approving a quotation. Live workflows will require final production terms.'], ['Support & final policies', 'Verified contact information, legal business details and final policies must be supplied by MANOC before launch. This draft is intended as a layout and user-experience foundation, not legal advice.']],
  };
  return <section className="mx-auto max-w-5xl px-5 py-14 md:px-10"><p className="mb-4 text-xs tracking-widest text-stone-600">THE DETAILS THAT MATTER</p><h1 className="text-4xl font-medium leading-tight tracking-tight md:text-5xl">{page}</h1><p className="mt-6 border-l-2 border-stone-400 pl-5 text-sm leading-7 text-stone-600">Preview policy · pending final MANOC approval before launch. This website does not process real orders or payments.</p><div className="mt-10 space-y-9">{content[page]?.map(([title, text], index) => <section key={title} className="border-t border-stone-200 pt-6"><h2 className="text-xl font-medium"><span className="mr-4 text-sm text-stone-600">0{index + 1}</span>{title}</h2><p className="mt-4 max-w-3xl text-sm leading-8 text-stone-600">{text}</p></section>)}</div><div className="mt-10 bg-[#eeede6] p-6"><h2 className="text-xl">Questions about the details?</h2><button onClick={contact} className="mt-3 inline-flex min-h-11 items-center gap-3 text-sm underline">Contact MANOC <Icon name="arrow" /></button></div></section>;
}
const categories = ['All', 'T-shirts', 'Pants', 'Mouse pads', 'Mugs'];
const button = 'inline-flex min-h-12 items-center justify-center gap-5 bg-[#20221f] px-7 text-sm font-medium text-white transition-colors hover:bg-[#44473f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:ring-stone-600';
const productPhoto = (p: Product, width = 1000) => {
  void width;
  return p.imageUrl || '';
};
function variantStock(p: Product, colour: number, material: number, size: string) {
  if (!p.inStock || colour < 0 || material < 0 || !size || !p.sizes.includes(size)) return 0;
  if (!p.detailedLoaded || p.variants.length === 0) return 10;
  const match = findMatchingVariant(
    p,
    p.colorNames[colour] ?? '',
    p.materials[material]?.name ?? 'Standard finish',
    size,
  );
  return match ? match.availableStock : 0;
}
function pickAvailableSize(sizes: string[], hasStock: (s: string) => boolean): string {
  const ordered = sizes.includes('M') ? ['M', ...sizes.filter((s) => s !== 'M')] : sizes;
  return ordered.find((s) => hasStock(s)) ?? '';
}
function findDefaultProductSelection(p: Product): { colour: number; material: number; size: string } {
  if (!p.inStock) return { colour: 0, material: 0, size: '' };
  for (let c = 0; c < Math.max(1, p.colors.length); c++) {
    for (let m = 0; m < Math.max(1, p.materials.length); m++) {
      const s = pickAvailableSize(p.sizes, (sz) => variantStock(p, c, m, sz) > 0);
      if (s) return { colour: c, material: m, size: s };
    }
  }
  return { colour: 0, material: 0, size: '' };
}
type PrintZone = {
  name: string;
  side: string;
  sizes: string[];
  x: number;
  y: number;
  printZoneId?: string;
  printProfileId?: string;
  sizeOptions?: Array<{ id: string; name: string }>;
};
const printSetup: Record<string, { maxDesigns: number; zones: PrintZone[] }> = {
  'T-shirts': { maxDesigns: 4, zones: [
    { name: 'Front', side: 'Front', sizes: ['A4 · 21 × 29.7 cm', 'A3 · 29.7 × 42 cm'], x: 50, y: 50 },
    { name: 'Chest', side: 'Front', sizes: ['Small · 10 × 10 cm'], x: 59, y: 35 },
    { name: 'Back', side: 'Back', sizes: ['A4 · 21 × 29.7 cm', 'A3 · 29.7 × 42 cm'], x: 50, y: 50 },
    { name: 'Left sleeve', side: 'Front', sizes: ['Sleeve · 8 × 8 cm'], x: 24, y: 30 },
    { name: 'Right sleeve', side: 'Front', sizes: ['Sleeve · 8 × 8 cm'], x: 76, y: 30 },
  ] },
  'Mugs': { maxDesigns: 2, zones: [{ name: 'Side A', side: 'Side A', sizes: ['Standard · 8 × 9 cm'], x: 48, y: 50 }, { name: 'Side B', side: 'Side B', sizes: ['Standard · 8 × 9 cm'], x: 48, y: 50 }] },
  'Mouse pads': { maxDesigns: 1, zones: [{ name: 'Top', side: 'Top', sizes: ['Standard · 20 × 16 cm'], x: 50, y: 50 }] },
};
type Artwork = { id: string; name: string; type: string; bytes: number; data: string; file?: File };
function EnquiriesView({ entries, activeRef, open, update, order, newEnquiry }: { entries: CustomEnquiry[]; activeRef: string; open: (ref: string) => void; update: (entry: CustomEnquiry) => void; order: (entry: CustomEnquiry) => void; newEnquiry: () => void }) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [message, setMessage] = useState('');
  const [action, setAction] = useState<'Accepted' | 'Rejected' | null>(null);
  const entry = entries.find(e => e.reference === activeRef);
  useEffect(() => { setMessage(''); setAction(null); }, [activeRef]);
  const filtered = entries.filter(e => statusFilter === 'All' || e.status === statusFilter);
  return <>
    <div className="mb-8 flex flex-wrap items-end justify-between gap-5"><div><p className="mb-3 text-xs tracking-widest text-stone-600">YOUR MANOC / CUSTOM STUDIO</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">Ideas in the making.</h1><p className="mt-4 text-sm leading-7 text-stone-600">Sign in to sync your custom enquiries with our studio team, review quotations, and place custom orders.</p></div><button onClick={newEnquiry} className={button}>New enquiry <Icon name="plus" /></button></div>
    <div className="grid items-start gap-8 lg:grid-cols-[310px_minmax(0,1fr)]">
      <aside className="min-w-0"><label className="block text-sm">Enquiry status<select aria-label="Filter enquiries by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="mb-5 mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3">{['All', 'Submitted', 'Under Review', 'Quotation Ready', 'Accepted', 'Rejected'].map(s => <option key={s}>{s}</option>)}</select></label><div className="space-y-3">{filtered.map(e => <button key={e.reference} onClick={() => open(e.reference)} className={`w-full border p-5 text-left focus-visible:ring-2 ${entry?.reference === e.reference ? 'border-stone-800 bg-[#eeede6]' : 'border-stone-200 hover:border-stone-500'}`}><div className="flex justify-between gap-3 text-xs"><span>{e.reference}</span>{e.unread && <span className="font-medium text-[#405039]">NEW QUOTE</span>}</div><h2 className="mt-3 text-base font-medium">{e.product}</h2><p className="mt-2 text-sm text-stone-600">{e.total} pieces · {new Date(e.createdAt).toLocaleDateString()}</p><span className="mt-4 inline-block border border-stone-300 bg-[#faf9f6] px-2 py-1 text-xs">{e.status}</span></button>)}{!filtered.length && <p className="border border-dashed border-stone-300 p-6 text-sm leading-7 text-stone-600">No enquiries yet. Sign in or start a new custom print brief.</p>}</div></aside>
      {!entry ? <div className="flex min-h-96 flex-col items-center justify-center border border-stone-200 bg-[#f1f0ea] p-8 text-center"><span className="font-serif text-5xl italic">Every idea starts somewhere.</span><p className="mt-5 max-w-sm text-sm leading-7 text-stone-600">Start a custom enquiry or sign in to view your submitted artwork, team messages, and quotations.</p><button className={`${button} mt-7`} onClick={newEnquiry}>Create Your Own <Icon name="arrow" /></button></div> : <article className="min-w-0 border border-stone-200 p-5 md:p-8">
        <div className="flex flex-wrap justify-between gap-4"><div><p className="text-xs tracking-widest text-stone-600">{entry.reference} · ENQUIRY, NOT AN ORDER</p><h2 className="mt-3 text-2xl font-medium tracking-tight">{entry.product}</h2></div><span className="h-fit border border-stone-300 bg-[#eeede6] px-3 py-2 text-xs">{entry.status}</span></div>
        <div className="mt-6 flex gap-5"><Photo src={entry.image} alt={entry.product} className="h-28 w-24 shrink-0 bg-stone-200 object-cover" /><div className="min-w-0 text-sm leading-7 text-stone-600"><p>{entry.colour} · {entry.material}</p><p>{Object.entries(entry.quantities).filter(([, q]) => q).map(([s, q]) => `${s}: ${q}`).join(' · ')} · {entry.total} total</p><p className="mt-2 whitespace-pre-line break-words">{entry.contact.notes}</p></div></div>
        <CustomDetails enquiry={entry} />
        <section className="mt-6 border-t border-stone-200 pt-6"><h3 className="text-xl font-medium">Your quotation</h3>{entry.quote ? <><div className="mt-5 space-y-4 text-sm">{entry.quote.lines.map(line => <div key={line.label} className="flex justify-between gap-4"><span>{line.label}</span><span>{money(line.amount)}</span></div>)}<div className="flex justify-between"><span>Delivery</span><span>{money(entry.quote.shipping)}</span></div><div className="flex justify-between border-t border-stone-300 pt-4 text-lg font-medium"><span>Total</span><span>{money(quoteSubtotal(entry) + entry.quote.shipping)}</span></div></div>
          {entry.status === 'Quotation Ready' && <div className="mt-6 grid gap-3 sm:grid-cols-2"><button className={button} onClick={() => setAction('Accepted')}>Accept Quotation <Icon name="check" /></button><button className="min-h-12 border border-stone-800 px-5 text-sm hover:bg-stone-100 focus-visible:ring-2" onClick={() => setAction('Rejected')}>Reject Quotation</button></div>}
          {entry.status === 'Accepted' && !entry.orderRef && <div className="mt-6"><p className="mb-4 text-sm leading-7 text-stone-600">Quotation accepted. Your order is not placed yet. Review this accepted brief and confirm delivery in the separate custom-order step. Your retail cart is not affected.</p><button className={`${button} w-full`} onClick={() => order(entry)}>Continue with accepted quotation <Icon name="arrow" /></button></div>}
          {entry.orderRef && <div className="mt-6 border border-stone-300 bg-[#eeede6] p-4 text-sm">Linked order: <a href={`#order-confirmation/${entry.orderRef}`} className="inline-flex min-h-11 items-center underline">{entry.orderRef}</a></div>}
          {entry.status === 'Rejected' && <p className="mt-5 border border-stone-200 p-4 text-sm leading-7 text-stone-600">Quotation declined. No order or charge was created. You can discuss a revised brief below or start a new enquiry.</p>}
        </> : <p className="mt-4 text-sm leading-7 text-stone-600">No quotation yet. Your brief {entry.status === 'Submitted' ? 'is queued for review' : 'is under review'}. No amount is due and no order has been placed.</p>}</section>
        <section className="mt-8 border-t border-stone-200 pt-6"><h3 className="text-xl font-medium">A conversation, not a guessing game.</h3><div role="log" aria-label="Enquiry conversation" aria-live="polite" className="my-5 max-h-96 space-y-4 overflow-y-auto">{entry.messages.length ? entry.messages.map((m, i) => <div key={`${m.at}-${i}`} className={`max-w-[95%] p-4 ${m.author === 'You' ? 'ml-auto bg-[#e6e7df]' : 'bg-stone-100'}`}><p className="flex flex-wrap justify-between gap-2 text-xs text-stone-600"><span className="font-medium">{m.author}</span><time dateTime={m.at}>{new Date(m.at).toLocaleString()}</time></p><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">{m.text}</p></div>) : <p className="text-sm text-stone-600">No messages yet. Add a note about your brief.</p>}</div>
          <form onSubmit={e => { e.preventDefault(); if (!message.trim()) return; update({ ...entry, messages: [...entry.messages, { author: 'You', text: message.trim(), at: new Date().toISOString() }] }); setMessage(''); }}><label className="block text-sm">Your message<textarea value={message} required maxLength={2000} rows={3} onChange={e => setMessage(e.target.value)} placeholder="Ask about your print, artwork, or quotation…" className="mt-2 w-full border border-stone-300 bg-transparent p-3 text-sm focus-visible:ring-2" /></label><button disabled={!message.trim()} className={`${button} mt-3 disabled:bg-stone-500`} type="submit">Send message <Icon name="arrow" /></button></form>
        </section>
      </article>}
    </div>
    {action && entry && <Modal title={action === 'Accepted' ? 'Accept this quotation?' : 'Reject this quotation?'} close={() => setAction(null)}><p className="text-sm leading-7 text-stone-600">{action === 'Accepted' ? `You’re accepting a quotation of ${money(quoteSubtotal(entry) + (entry.quote?.shipping || 0))}. You will still need to confirm your address and place the COD order.` : 'No order will be created. Your enquiry and conversation will remain available for reference.'}</p><div className="mt-7 flex flex-wrap gap-3"><button className={button} onClick={() => { update({ ...entry, status: action, unread: false, messages: [...entry.messages, { author: 'You', text: `Quotation ${action.toLowerCase()}.`, at: new Date().toISOString() }] }); setAction(null); }}>{action === 'Accepted' ? 'Confirm acceptance' : 'Confirm rejection'}</button><button className="min-h-12 px-4 text-sm underline" onClick={() => setAction(null)}>Keep reviewing</button></div></Modal>}
  </>;
}
function CustomStudio({
  initialProduct,
  productList,
  isAuthenticated,
  authLoading = false,
  activeEnquiryCount = 0,
  defaultContact,
  onLoginRequired,
  onViewEnquiries,
  onServerSubmitted,
  onSubmit,
}: {
  initialProduct: string;
  productList: Product[];
  isAuthenticated: boolean;
  authLoading?: boolean;
  activeEnquiryCount?: number;
  defaultContact?: { name: string; email: string };
  onLoginRequired: () => void;
  onViewEnquiries?: () => void;
  onServerSubmitted: (enquiry: CustomerEnquiryDetail) => void;
  onSubmit: (entry: CustomEnquiry) => Promise<void>;
}) {
  const enquiryLimitReached = isAuthenticated && activeEnquiryCount >= MAX_ACTIVE_ENQUIRIES;
  const available = productList.filter((p) => p.customisable && p.allowCustomerUploads);
  const [productId, setProductId] = useState(
    () => available.find((p) => p.name === initialProduct)?.id || available[0]?.id || '',
  );
  const [hydratedProduct, setHydratedProduct] = useState<Product | null>(null);
  const [liveConfig, setLiveConfig] = useState<{
    maxDesigns: number;
    zones: PrintZone[];
  } | null>(null);

  useEffect(() => {
    if (!available.length) return;
    const preferred = available.find((p) => p.name === initialProduct) ?? available[0];
    if (!productId || !available.some((p) => p.id === productId)) {
      setProductId(preferred.id);
    }
  }, [initialProduct, available.length]);

  const summaryProduct = available.find((p) => p.id === productId) ?? available[0];

  useEffect(() => {
    if (!summaryProduct) return;
    let active = true;
    Promise.all([
      summaryProduct.detailedLoaded
        ? Promise.resolve(null)
        : fetchProductBySlug(summaryProduct.slug).then(mapApiProductDetailToUiProduct),
      fetchCustomizationConfig(summaryProduct.id).catch(() => null),
    ])
      .then(([detail, custCfg]) => {
        if (!active) return;
        setHydratedProduct(detail ?? summaryProduct);
        if (custCfg?.printZones?.length) {
          const zonesMapped: PrintZone[] = custCfg.printZones.map((pz) => {
            const sideRaw = (pz.side || 'FRONT').toUpperCase();
            const sideLabel =
              sideRaw === 'BACK'
                ? 'Back'
                : sideRaw === 'TOP'
                  ? 'Top'
                  : sideRaw === 'LEFT'
                    ? 'Left'
                    : sideRaw === 'RIGHT'
                      ? 'Right'
                      : 'Front';
            const zoneSizeRows = custCfg.printSizes
              .filter((ps) => ps.printZoneId === null || ps.printZoneId === pz.printZoneId)
              .map((ps) => ({ id: ps.printSizeId, name: ps.name }));
            const zoneSizes = zoneSizeRows.map((s) => s.name);
            const fallbackSetup =
              printSetup[summaryProduct.category]?.zones.find(
                (fz) => fz.name.toLowerCase() === pz.name.toLowerCase(),
              ) ?? printSetup[summaryProduct.category]?.zones[0];
            return {
              name: pz.name,
              side: sideLabel,
              sizes: zoneSizes.length ? zoneSizes : fallbackSetup?.sizes ?? ['A4 · 21 × 29.7 cm'],
              sizeOptions: zoneSizeRows,
              printZoneId: pz.printZoneId,
              printProfileId: pz.printProfile?.id,
              x: pz.coordinateConfig?.previewXPercent ?? fallbackSetup?.x ?? 50,
              y: pz.coordinateConfig?.previewYPercent ?? fallbackSetup?.y ?? 50,
            };
          });
          setLiveConfig({
            maxDesigns: custCfg.maxDesignsPerProduct ?? 4,
            zones: zonesMapped,
          });
        } else {
          setLiveConfig(null);
        }
      })
      .catch(() => {
        if (active) setHydratedProduct(summaryProduct);
      });
    return () => {
      active = false;
    };
  }, [summaryProduct?.id]);

  const product = hydratedProduct?.id === summaryProduct?.id ? hydratedProduct : summaryProduct;
  const config =
    liveConfig ??
    (product ? printSetup[product.category] ?? printSetup['T-shirts'] : printSetup['T-shirts']);
  const [colour, setColour] = useState(0);
  const [material, setMaterial] = useState(0);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [zones, setZones] = useState<Record<string, { size: string; art: string }>>({});
  const [side, setSide] = useState(() => config.zones[0]?.side ?? 'Front');
  const [previewAngle, setPreviewAngle] = useState(0);
  const studioDrag = useRef<{ x: number; angle: number } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [contact, setContact] = useState({
    name: defaultContact?.name || '',
    email: defaultContact?.email || '',
    notes: '',
    rights: false,
  });
  const [saved, setSaved] = useState('');

  useEffect(() => {
    if (defaultContact?.name || defaultContact?.email) {
      setContact((prev) => ({
        ...prev,
        name: prev.name || defaultContact.name || '',
        email: prev.email || defaultContact.email || '',
      }));
    }
  }, [defaultContact?.name, defaultContact?.email]);

  const viewAngleForSide = (view: string) =>
    view === 'Back' ? 180 : view === 'Left' ? 270 : view === 'Right' ? 90 : 0;

  function buildDefaultQuantities(
    targetProduct: Product,
    cIdx: number,
    mIdx: number,
    existing?: Record<string, number>,
  ): Record<string, number> {
    const kept = Object.fromEntries(
      Object.entries(existing ?? {}).filter(
        ([s, q]) => q > 0 && variantStock(targetProduct, cIdx, mIdx, s) > 0,
      ),
    );
    if (Object.keys(kept).length > 0) return kept;
    const preferredSize =
      ['M', 'One size', ...targetProduct.sizes].find(
        (s) => targetProduct.sizes.includes(s) && variantStock(targetProduct, cIdx, mIdx, s) > 0,
      ) ?? targetProduct.sizes[0];
    return preferredSize ? { [preferredSize]: 1 } : {};
  }

  useEffect(() => {
    if (!product) return;
    if (config.zones.length && !config.zones.some((z) => z.side === side)) {
      setSide(config.zones[0].side);
      if (product.category === 'T-shirts') setPreviewAngle(viewAngleForSide(config.zones[0].side));
    }
    setQuantities((prev) => {
      const hasQty = Object.values(prev).some((q) => q > 0);
      return hasQty ? prev : buildDefaultQuantities(product, colour, material);
    });
  }, [product?.id, config]);

  if (!product) {
    return (
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-10 lg:px-16">
        <p className="text-sm text-stone-600">Loading custom studio configuration…</p>
      </section>
    );
  }

  const total = Object.values(quantities).reduce((sum, q) => sum + q, 0);
  const field =
    'mt-2 min-h-11 w-full border border-stone-300 bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600';
  const outline =
    'inline-flex min-h-10 items-center justify-center gap-2 border border-stone-300 px-3.5 text-xs font-medium hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-stone-600';

  function selectProduct(id: string) {
    const next = available.find((p) => p.id === id);
    if (!next) return;
    setProductId(id);
    setColour(0);
    setMaterial(0);
    setQuantities(buildDefaultQuantities(next, 0, 0));
    setZones({});
    setPreviewAngle(0);
    setError('');
    setSaved('');
  }

  function focusZoneView(zoneName: string) {
    const zoneCfg = config.zones.find((z) => z.name === zoneName);
    if (!zoneCfg) return;
    setSide(zoneCfg.side);
    if (product.category === 'T-shirts') setPreviewAngle(viewAngleForSide(zoneCfg.side));
  }

  function toggleZone(name: string, preferredArtId?: string) {
    const zoneCfg = config.zones.find((z) => z.name === name);
    const defaultSize = zoneCfg?.sizes[0] ?? '';
    const defaultArt = preferredArtId ?? artworks[0]?.id ?? '';
    setZones((old) => {
      const next = { ...old };
      if (next[name]) {
        delete next[name];
      } else {
        next[name] = { size: defaultSize, art: defaultArt };
      }
      return next;
    });
    focusZoneView(name);
  }

  function assignArtworkToZone(zoneName: string, artId: string) {
    const zoneCfg = config.zones.find((z) => z.name === zoneName);
    const defaultSize = zoneCfg?.sizes[0] ?? '';
    setZones((old) => ({
      ...old,
      [zoneName]: {
        size: old[zoneName]?.size || defaultSize,
        art: artId,
      },
    }));
    focusZoneView(zoneName);
    setError('');
  }

  async function upload(files: FileList | null, replace?: string) {
    if (!files?.length) return;
    if (enquiryLimitReached) {
      setError(
        `You have reached the maximum of ${MAX_ACTIVE_ENQUIRIES} active enquiries. Complete or resolve an existing enquiry before uploading new artwork.`,
      );
      return;
    }
    const chosen = Array.from(files);
    if (artworks.length + chosen.length - (replace ? 1 : 0) > config.maxDesigns) {
      setError(`This product supports up to ${config.maxDesigns} designs. Remove a design before adding another.`);
      return;
    }
    for (const file of chosen) {
      const errMsg = await validateCustomerUploadFile(file, 'CUSTOMER_ARTWORK');
      if (errMsg) {
        setError(errMsg);
        return;
      }
    }
    setUploading(true);
    setError('');
    try {
      const loaded = await Promise.all(
        chosen.map(
          (f) =>
            new Promise<Artwork>((resolve, reject) => {
              const reader = new FileReader();
              reader.onerror = () => reject(new Error('Could not read your file. Please try again.'));
              reader.onload = () =>
                resolve({
                  id: replace || crypto.randomUUID(),
                  name: f.name,
                  type: f.type,
                  bytes: f.size,
                  data: String(reader.result),
                  file: f,
                });
              reader.readAsDataURL(f);
            }),
        ),
      );
      setArtworks((old) =>
        replace ? old.map((a) => (a.id === replace ? loaded[0] : a)) : [...old, ...loaded],
      );

      // Immediately reflect uploaded artwork onto the live preview canvas.
      const primaryLoaded = loaded[0];
      if (!replace && primaryLoaded && config.zones.length > 0) {
        setZones((old) => {
          const entries = Object.entries(old);
          if (entries.length === 0) {
            const firstZone = config.zones[0];
            focusZoneView(firstZone.name);
            return {
              [firstZone.name]: {
                size: firstZone.sizes[0] ?? '',
                art: primaryLoaded.id,
              },
            };
          }
          const updated = { ...old };
          let changed = false;
          for (const [zName, zVal] of entries) {
            if (!zVal.art) {
              updated[zName] = { ...zVal, art: primaryLoaded.id };
              changed = true;
            }
          }
          return changed ? updated : old;
        });
      }
    } catch {
      setError('Could not read your artwork. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  function validateBrief(): string {
    if (!product.inStock) return 'This product is unavailable. Please choose another canvas.';
    if (!artworks.length || artworks.length > config.maxDesigns) {
      return `Upload 1–${config.maxDesigns} artwork file(s) before submitting.`;
    }
    const zoneEntries = Object.entries(zones);
    if (!zoneEntries.length) return 'Select at least one print zone to place your artwork.';
    if (zoneEntries.some(([, z]) => !z.size)) return 'Choose a print size for every selected zone.';
    if (zoneEntries.some(([, z]) => !artworks.some((a) => a.id === z.art))) {
      return 'Assign an uploaded artwork to every selected print zone.';
    }
    if (
      !total ||
      Object.entries(quantities).some(([s, q]) => q > 0 && !variantStock(product, colour, material, s))
    ) {
      return 'Add a quantity of at least 1 in an available size.';
    }
    if (!contact.name.trim() || !contact.email.trim()) {
      return 'Enter your name and email address for quotation updates.';
    }
    if (!contact.rights) {
      return 'Please confirm you own or have permission to reproduce this artwork.';
    }
    return '';
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (uploading) return;
    const briefErr = validateBrief();
    if (briefErr) {
      setError(briefErr);
      return;
    }
    if (!isAuthenticated) {
      setError('Please sign in to upload private artwork and submit a custom enquiry.');
      return;
    }
    if (enquiryLimitReached) {
      setError(
        `You have reached the maximum of ${MAX_ACTIVE_ENQUIRIES} active enquiries. Complete, cancel, or wait for resolution on an existing enquiry before submitting another.`,
      );
      return;
    }

    setUploading(true);
    setError('');
    try {
      const usedArtIds = Array.from(new Set(Object.values(zones).map((z) => z.art).filter(Boolean)));
      const usedArtworks = artworks.filter((a) => usedArtIds.includes(a.id));
      const assetIdByLocalId = new Map<string, string>();
      for (const art of usedArtworks) {
        if (!art.file) {
          throw new Error(`Missing raw file handle for "${art.name}". Please re-attach artwork.`);
        }
        const uploaded = await uploadCustomerAsset(art.file, 'CUSTOMER_ARTWORK');
        assetIdByLocalId.set(art.id, uploaded.id);
      }

      const placementPayloads = Object.entries(zones).map(([zoneName, z]) => {
        const zoneCfg = config.zones.find((cz) => cz.name === zoneName);
        const sizeCfg = zoneCfg?.sizeOptions?.find((sz) => sz.name === z.size);
        const assetId = assetIdByLocalId.get(z.art);
        if (!zoneCfg?.printZoneId || !sizeCfg?.id || !assetId) {
          throw new Error(`Customization zone/size metadata incomplete for "${zoneName}".`);
        }
        return {
          artworkFileAssetId: assetId,
          printZoneId: zoneCfg.printZoneId,
          printSizeId: sizeCfg.id,
          ...(zoneCfg.printProfileId ? { printProfileId: zoneCfg.printProfileId } : {}),
        };
      });

      const colourName = product.colorNames[colour] ?? '';
      const materialName = product.materials[material]?.name ?? 'Standard finish';
      const itemPayloads = Object.entries(quantities)
        .filter(([, q]) => q > 0)
        .map(([sizeName, qty]) => {
          const matchedVariant = findMatchingVariant(product, colourName, materialName, sizeName);
          return {
            productId: product.id,
            ...(matchedVariant?.id ? { variantId: matchedVariant.id } : {}),
            quantity: qty,
            requestedDetails: { colour: colourName, material: materialName, size: sizeName },
            placements: placementPayloads,
          };
        });

      const created = await createEnquiryOnServer({
        enquiryType: 'CUSTOM_DESIGN',
        contactName: contact.name.trim(),
        contactEmail: contact.email.trim(),
        customerNotes: contact.notes.trim() || undefined,
        rightsConfirmed: true,
        artworkAssets: Array.from(assetIdByLocalId.values()).map((originalFileAssetId) => ({
          originalFileAssetId,
        })),
        items: itemPayloads,
      });

      setSaved('');
      setQuantities(buildDefaultQuantities(product, colour, material));
      setZones({});
      setArtworks([]);
      setError('');
      onServerSubmitted(created);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        const reference = uid('ENQ');
        const record: CustomEnquiry = {
          reference,
          createdAt: new Date().toISOString(),
          status: 'Submitted',
          product: product.name,
          image: productPhoto(product, 500),
          colour: product.colorNames[colour],
          material: product.materials[material].name,
          quantities,
          total,
          zones,
          artwork: artworks,
          contact,
          messages: [],
        };
        await onSubmit(record);
      }
    } finally {
      setUploading(false);
    }
  }

  const previewArtwork = (zone: string) => artworks.find((a) => a.id === zones[zone]?.art);
  const studioPlacements = Object.keys(zones).flatMap((zoneName) => {
    const art = previewArtwork(zoneName);
    if (!art?.type.startsWith('image/') || !art.data) return [];
    const zoneCfg = config.zones.find((z) => z.name === zoneName);
    const lower = zoneName.toLowerCase();
    const mappedSide: 'front' | 'back' | 'left' | 'right' =
      zoneCfg?.side === 'Back'
        ? 'back'
        : zoneCfg?.side === 'Left' || lower.includes('left sleeve')
          ? 'left'
          : zoneCfg?.side === 'Right' || lower.includes('right sleeve')
            ? 'right'
            : 'front';
    const position: 'chest' | 'large' | 'sleeve' = lower.includes('chest')
      ? 'chest'
      : lower.includes('sleeve')
        ? 'sleeve'
        : 'large';
    return [{ side: mappedSide, position, artworkUrl: art.data }];
  });
  const activeSvgArt = (() => {
    const sideZones = config.zones.filter((z) => z.side === side);
    for (const z of [...sideZones, ...config.zones]) {
      const art = previewArtwork(z.name);
      if (art?.type.startsWith('image/') && art.data) return art.data;
    }
    return '';
  })();
  const normalPreviewAngle = ((previewAngle % 360) + 360) % 360;
  const activeZonesCount = Object.keys(zones).length;

  return (
    <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-10 lg:px-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5 border-b border-stone-200 pb-6">
        <div>
          <p className="mb-3 text-xs tracking-[0.18em] text-stone-600">THE MANOC CUSTOM STUDIO</p>
          <h1 className="text-4xl font-medium tracking-tight md:text-5xl">
            Place your design. <span className="font-serif italic font-normal">Make it yours.</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-stone-600">
            Drop your artwork directly onto any product, preview colours and placements live, and send your print brief in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAuthenticated && (
            <span
              className={`border px-3 py-2 text-xs ${
                enquiryLimitReached
                  ? 'border-amber-600 bg-amber-50 font-medium text-amber-900'
                  : 'border-stone-300 text-stone-700'
              }`}
            >
              ACTIVE ENQUIRIES: {activeEnquiryCount} / {MAX_ACTIVE_ENQUIRIES}
            </span>
          )}
          <span className="border border-stone-300 px-3 py-2 text-xs">ENQUIRY ONLY · NO PAYMENT</span>
        </div>
      </div>

      {enquiryLimitReached && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-amber-400 bg-amber-50 p-5 text-sm text-amber-950"
        >
          <div>
            <p className="font-medium">
              Active enquiry limit reached ({activeEnquiryCount}/{MAX_ACTIVE_ENQUIRIES})
            </p>
            <p className="mt-1 text-xs leading-6 text-amber-900">
              Customization and new artwork uploads are blocked until at least one of your active enquiries is completed, rejected, or cancelled.
            </p>
          </div>
          {onViewEnquiries && (
            <button
              type="button"
              onClick={onViewEnquiries}
              className="min-h-10 bg-stone-900 px-4 text-xs font-medium text-white"
            >
              View My Enquiries
            </button>
          )}
        </div>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12">
        <aside className="min-w-0 lg:sticky lg:top-6">
          <div className="bg-[#e8e5dd] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 py-1">
                <span className="text-xs tracking-widest">LIVE STUDIO PREVIEW</span>
                {product.category === 'T-shirts' && (
                  <span className="border border-stone-400 px-2 py-0.5 text-[11px]">
                    {Math.round(normalPreviewAngle)}°
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {Array.from(new Set(config.zones.map((z) => z.side))).map((view) => (
                  <button
                    key={view}
                    type="button"
                    aria-pressed={side === view}
                    onClick={() => {
                      setSide(view);
                      if (product.category === 'T-shirts') setPreviewAngle(viewAngleForSide(view));
                    }}
                    className={`min-h-9 px-3 text-xs font-medium transition-colors focus-visible:ring-2 ${
                      side === view
                        ? 'bg-[#faf9f6] text-stone-900 shadow-xs'
                        : 'text-stone-700 hover:bg-stone-300/70'
                    }`}
                  >
                    {view} view
                  </button>
                ))}
              </div>
            </div>

            {product.category === 'T-shirts' ? (
              <div
                role="slider"
                tabIndex={0}
                aria-label={`Rotate ${product.name} 3D studio preview`}
                aria-valuemin={0}
                aria-valuemax={359}
                aria-valuenow={Math.round(normalPreviewAngle) % 360}
                className="relative mx-auto aspect-[1/1.02] w-full cursor-grab touch-pan-y select-none outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-stone-600"
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  studioDrag.current = { x: e.clientX, angle: previewAngle };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (studioDrag.current) {
                    setPreviewAngle(studioDrag.current.angle + (e.clientX - studioDrag.current.x) * 0.65);
                  }
                }}
                onPointerUp={() => {
                  studioDrag.current = null;
                }}
                onPointerCancel={() => {
                  studioDrag.current = null;
                }}
                onKeyDown={(e) => {
                  if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
                    e.preventDefault();
                    setPreviewAngle(
                      e.key === 'Home'
                        ? 0
                        : e.key === 'End'
                          ? 180
                          : previewAngle + (e.key === 'ArrowRight' ? 15 : -15),
                    );
                  }
                }}
              >
                <Suspense fallback={null}>
                  <ThreeShirtViewer
                    colour={product.colors[colour] || '#242522'}
                    angle={previewAngle}
                    placements={studioPlacements}
                  />
                </Suspense>
              </div>
            ) : (
              <div className="relative mx-auto aspect-[1.2] w-full max-w-md py-4">
                <svg
                  viewBox="0 0 320 240"
                  role="img"
                  aria-label={`${product.name}, ${side.toLowerCase()} preview`}
                  className="h-full w-full drop-shadow-sm"
                >
                  <defs>
                    <linearGradient id="studio-mug-shade" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#000000" stopOpacity="0.14" />
                      <stop offset="32%" stopColor="#ffffff" stopOpacity="0.14" />
                      <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
                    </linearGradient>
                  </defs>
                  {product.category === 'Mugs' ? (
                    <>
                      <ellipse cx="145" cy="202" rx="68" ry="10" fill="#00000018" />
                      <path
                        d="M210 74h22c18 0 28 12 28 42s-10 44-28 44h-22"
                        stroke={product.colors[colour]}
                        strokeWidth="18"
                        strokeLinecap="round"
                        fill="none"
                      />
                      <path
                        d="M210 74h22c18 0 28 12 28 42s-10 44-28 44h-22"
                        stroke="#00000018"
                        strokeWidth="18"
                        strokeLinecap="round"
                        fill="none"
                      />
                      <rect x="77" y="48" width="136" height="148" rx="16" fill={product.colors[colour]} />
                      <rect
                        x="77"
                        y="48"
                        width="136"
                        height="148"
                        rx="16"
                        fill="url(#studio-mug-shade)"
                        stroke="#777066"
                        strokeWidth="1"
                      />
                      <ellipse
                        cx="145"
                        cy="52"
                        rx="68"
                        ry="11"
                        fill={product.colors[colour]}
                        stroke="#777066"
                        strokeWidth="1"
                      />
                      <ellipse cx="145" cy="52" rx="58" ry="7" fill="#00000028" />
                      {activeSvgArt && (
                        <image
                          href={activeSvgArt}
                          x="105"
                          y="84"
                          width="80"
                          height="84"
                          preserveAspectRatio="xMidYMid meet"
                        />
                      )}
                    </>
                  ) : product.category === 'Pants' ? (
                    <>
                      <ellipse cx="160" cy="222" rx="64" ry="8" fill="#00000014" />
                      <path
                        d="M108 24h104l14 188h-44l-22-116-22 116H94Z"
                        fill={product.colors[colour]}
                        stroke="#777066"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                      />
                      <path d="M108 42h104" stroke="#00000022" strokeWidth="1.5" />
                      {activeSvgArt && (
                        <image
                          href={activeSvgArt}
                          x="176"
                          y="70"
                          width="30"
                          height="34"
                          preserveAspectRatio="xMidYMid meet"
                        />
                      )}
                    </>
                  ) : (
                    <>
                      <rect
                        x="34"
                        y="42"
                        width="252"
                        height="162"
                        rx="14"
                        fill="#00000016"
                        transform="translate(0, 6)"
                      />
                      <rect
                        x="34"
                        y="40"
                        width="252"
                        height="162"
                        rx="14"
                        fill={product.colors[colour]}
                        stroke="#777066"
                        strokeWidth="1.2"
                      />
                      <rect
                        x="42"
                        y="48"
                        width="236"
                        height="146"
                        rx="10"
                        fill="none"
                        stroke="#ffffff26"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      {activeSvgArt && (
                        <image
                          href={activeSvgArt}
                          x="70"
                          y="56"
                          width="180"
                          height="130"
                          preserveAspectRatio="xMidYMid meet"
                        />
                      )}
                    </>
                  )}
                </svg>
              </div>
            )}

            <div className="mt-2 space-y-3 border-t border-stone-300/80 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wider text-stone-600">Colour:</span>
                  {product.colorNames.map((name, idx) => (
                    <button
                      key={name}
                      type="button"
                      title={name}
                      aria-label={`Select colour ${name}`}
                      aria-pressed={colour === idx}
                      onClick={() => {
                        setColour(idx);
                        setQuantities((prev) => buildDefaultQuantities(product, idx, material, prev));
                      }}
                      className={`h-6 w-6 rounded-full border transition-transform ${
                        colour === idx
                          ? 'scale-110 border-stone-900 ring-2 ring-stone-900 ring-offset-2 ring-offset-[#e8e5dd]'
                          : 'border-black/20 hover:scale-105'
                      }`}
                      style={{ background: product.colors[idx] || '#292d26' }}
                    />
                  ))}
                  <span className="text-xs font-medium text-stone-800">{product.colorNames[colour]}</span>
                </div>
                <span className="text-[11px] text-stone-600">
                  {activeZonesCount} {activeZonesCount === 1 ? 'zone' : 'zones'} active
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {config.zones.map((zone) => {
                  const selected = Boolean(zones[zone.name]);
                  const art = previewArtwork(zone.name);
                  return (
                    <button
                      key={zone.name}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        toggleZone(zone.name);
                        setError('');
                      }}
                      className={`inline-flex min-h-9 items-center gap-2 border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 ${
                        selected
                          ? 'border-stone-900 bg-[#292d26] text-white'
                          : 'border-stone-300 bg-[#faf9f6] text-stone-800 hover:border-stone-500'
                      }`}
                    >
                      {art?.type.startsWith('image/') ? (
                        <img src={art.data} alt="" className="h-4 w-4 rounded-xs bg-white object-contain" />
                      ) : (
                        <span aria-hidden="true">{selected ? '✓' : '+'}</span>
                      )}
                      <span>{zone.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="border-x border-b border-stone-200 p-5">
            <h2 className="text-lg font-medium">{product.name}</h2>
            <p className="mt-1 text-sm leading-6 text-stone-600">
              {product.colorNames[colour]} · {product.materials[material]?.name ?? 'Standard finish'}
            </p>
            <div className="mt-4 flex justify-between border-t border-stone-200 pt-4 text-sm">
              <span>
                {total} {total === 1 ? 'piece' : 'pieces'} · {activeZonesCount} print{' '}
                {activeZonesCount === 1 ? 'zone' : 'zones'}
              </span>
              <span className="font-medium">Quote pending</span>
            </div>
            <p className="mt-2 text-xs leading-6 text-stone-600">
              Custom print brief. Your final quotation and production timeline will be confirmed by the MANOC team.
            </p>
          </div>
        </aside>

        <form onSubmit={submit} className="min-w-0 space-y-6">
          {saved ? (
            <div className="border border-stone-300 p-7">
              <Icon name="check" />
              <h2 className="mt-5 text-3xl tracking-tight">Your brief is ready.</h2>
              <p className="mt-4 text-sm leading-7 text-stone-600">
                Reference {saved}. Your enquiry summary was saved on this device only.
              </p>
              <button className={`${outline} mt-6`} type="button" onClick={() => setSaved('')}>
                Edit enquiry
              </button>
            </div>
          ) : (
            <>
              {/* 01 · Design & Placements (Open first!) */}
              <section className="border border-stone-200 bg-white p-5 md:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] tracking-[0.18em] text-stone-500">01 · PLACE YOUR DESIGN</p>
                    <h2 className="mt-1 text-xl font-medium tracking-tight">Upload & position your artwork</h2>
                  </div>
                  <span className="text-xs text-stone-500">
                    {artworks.length}/{config.maxDesigns} files
                  </span>
                </div>

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!uploading && !enquiryLimitReached) setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    if (!uploading && !enquiryLimitReached) void upload(e.dataTransfer.files);
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center border border-dashed p-6 text-center transition-colors ${
                    dragActive
                      ? 'border-stone-900 bg-[#eeede6]'
                      : 'border-stone-400 bg-[#faf9f6] hover:border-stone-700'
                  } ${uploading || enquiryLimitReached ? 'cursor-not-allowed opacity-60' : ''}`}
                >
                  <span className="text-sm font-medium text-stone-900">
                    {uploading
                      ? 'Loading artwork preview…'
                      : artworks.length
                        ? 'Drop another artwork or click to add more'
                        : 'Drop your design here, or click to upload'}
                  </span>
                  <span className="mt-1.5 text-xs text-stone-600">
                    PNG, JPG, WebP or PDF · max 5 MB per file · Transparent PNG at 300 DPI recommended
                  </span>
                  <input
                    type="file"
                    multiple
                    accept={CUSTOMER_UPLOAD_ACCEPT}
                    disabled={uploading || enquiryLimitReached}
                    className="sr-only"
                    onChange={(e) => {
                      void upload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>

                {artworks.length > 0 && (
                  <div className="mt-4 space-y-3">
                    {artworks.map((art) => (
                      <div
                        key={art.id}
                        className="flex flex-col gap-3 border border-stone-200 bg-[#faf9f6] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {art.type.startsWith('image/') ? (
                            <Photo
                              src={art.data}
                              alt={art.name}
                              className="h-14 w-14 shrink-0 border border-stone-200 bg-white object-contain"
                            />
                          ) : (
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center border border-stone-200 bg-stone-100 text-xs font-medium">
                              PDF
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{art.name}</p>
                            <p className="text-xs text-stone-600">
                              {(art.bytes / 1024 / 1024).toFixed(2)} MB
                            </p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {config.zones.map((z) => {
                                const applied = zones[z.name]?.art === art.id;
                                return (
                                  <button
                                    key={z.name}
                                    type="button"
                                    onClick={() => assignArtworkToZone(z.name, art.id)}
                                    className={`border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                      applied
                                        ? 'border-stone-900 bg-[#292d26] text-white'
                                        : 'border-stone-300 bg-white text-stone-700 hover:border-stone-600'
                                    }`}
                                  >
                                    {applied ? `On ${z.name} ✓` : `+ ${z.name}`}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3 text-xs">
                          <label className="relative cursor-pointer underline">
                            Replace
                            <input
                              aria-label={`Replace ${art.name}`}
                              type="file"
                              accept={CUSTOMER_UPLOAD_ACCEPT}
                              disabled={uploading || enquiryLimitReached}
                              className="sr-only"
                              onChange={(e) => {
                                void upload(e.target.files, art.id);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            className="underline text-stone-600 hover:text-red-700"
                            onClick={() => {
                              setArtworks((old) => old.filter((a) => a.id !== art.id));
                              setZones((old) =>
                                Object.fromEntries(
                                  Object.entries(old).map(([n, z]) => [
                                    n,
                                    { ...z, art: z.art === art.id ? '' : z.art },
                                  ]),
                                ),
                              );
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-5 border-t border-stone-200 pt-5">
                  <p className="mb-3 text-xs font-medium uppercase tracking-wider text-stone-600">
                    Print zones &amp; sizes
                  </p>
                  <div className="space-y-3">
                    {config.zones.map((zone) => {
                      const active = zones[zone.name];
                      return (
                        <div
                          key={zone.name}
                          className={`border p-3.5 transition-colors ${
                            active ? 'border-stone-800 bg-[#faf9f6]' : 'border-stone-200 bg-white'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              aria-pressed={Boolean(active)}
                              onClick={() => {
                                toggleZone(zone.name);
                                setError('');
                              }}
                              className="flex items-center gap-2.5 text-left text-sm font-medium"
                            >
                              <span
                                className={`flex h-5 w-5 items-center justify-center border text-xs ${
                                  active
                                    ? 'border-stone-900 bg-[#292d26] text-white'
                                    : 'border-stone-400 text-stone-600'
                                }`}
                              >
                                {active ? '✓' : '+'}
                              </span>
                              <span>{zone.name}</span>
                              <span className="text-xs font-normal text-stone-500">({zone.side} view)</span>
                            </button>
                            {active && (
                              <button
                                type="button"
                                onClick={() => focusZoneView(zone.name)}
                                className="text-xs text-stone-600 underline"
                              >
                                Preview {zone.side.toLowerCase()}
                              </button>
                            )}
                          </div>

                          {active && (
                            <div className="mt-3 flex flex-col gap-3 border-t border-stone-200 pt-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="mr-1 text-xs text-stone-600">Print size:</span>
                                {zone.sizes.map((sz) => (
                                  <button
                                    key={sz}
                                    type="button"
                                    onClick={() =>
                                      setZones((old) => ({
                                        ...old,
                                        [zone.name]: { ...old[zone.name], size: sz },
                                      }))
                                    }
                                    className={`border px-2.5 py-1 text-xs transition-colors ${
                                      active.size === sz
                                        ? 'border-stone-900 bg-[#292d26] text-white'
                                        : 'border-stone-300 bg-white text-stone-700 hover:border-stone-500'
                                    }`}
                                  >
                                    {sz}
                                  </button>
                                ))}
                              </div>
                              {artworks.length > 0 && (
                                <select
                                  aria-label={`Artwork for ${zone.name}`}
                                  value={active.art}
                                  onChange={(e) =>
                                    setZones((old) => ({
                                      ...old,
                                      [zone.name]: { ...old[zone.name], art: e.target.value },
                                    }))
                                  }
                                  className="h-9 border border-stone-300 bg-white px-2.5 text-xs"
                                >
                                  <option value="">Choose artwork</option>
                                  {artworks.map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* 02 · Product, Colour & Material */}
              <section className="border border-stone-200 bg-white p-5 md:p-6 space-y-5">
                <div>
                  <p className="text-[11px] tracking-[0.18em] text-stone-500">02 · PRODUCT &amp; FINISH</p>
                  <h2 className="mt-1 text-xl font-medium tracking-tight">Choose your canvas</h2>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-stone-700">Product</p>
                  <div className="flex flex-wrap gap-2">
                    {available.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        disabled={!p.inStock}
                        onClick={() => selectProduct(p.id)}
                        className={`min-h-10 border px-3.5 py-2 text-xs font-medium transition-colors ${
                          product.id === p.id
                            ? 'border-stone-900 bg-[#292d26] text-white'
                            : 'border-stone-300 bg-[#faf9f6] text-stone-800 hover:border-stone-600'
                        } disabled:cursor-not-allowed disabled:opacity-45`}
                      >
                        {p.name}
                        {!p.inStock ? ' (Out of stock)' : ''}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-xs font-medium text-stone-700">
                      Colour — <span className="font-normal text-stone-600">{product.colorNames[colour]}</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {product.colorNames.map((name, idx) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => {
                            setColour(idx);
                            setQuantities((prev) => buildDefaultQuantities(product, idx, material, prev));
                          }}
                          className={`inline-flex items-center gap-2 border px-3 py-1.5 text-xs ${
                            colour === idx
                              ? 'border-stone-900 bg-[#eeede6] font-medium'
                              : 'border-stone-300 bg-white hover:border-stone-500'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/20"
                            style={{ background: product.colors[idx] || '#292d26' }}
                          />
                          <span>{name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-medium text-stone-700">Material</p>
                    <div className="flex flex-wrap gap-2">
                      {product.materials.map((m, idx) => (
                        <button
                          key={m.name}
                          type="button"
                          onClick={() => {
                            setMaterial(idx);
                            setQuantities((prev) => buildDefaultQuantities(product, colour, idx, prev));
                          }}
                          className={`border px-3 py-1.5 text-xs ${
                            material === idx
                              ? 'border-stone-900 bg-[#292d26] text-white'
                              : 'border-stone-300 bg-white text-stone-800 hover:border-stone-500'
                          }`}
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              {/* 03 · Sizes, Quantities & Submit Brief */}
              <section className="border border-stone-200 bg-white p-5 md:p-6 space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-[11px] tracking-[0.18em] text-stone-500">03 · SIZES &amp; REQUEST QUOTE</p>
                    <h2 className="mt-1 text-xl font-medium tracking-tight">Quantities &amp; brief details</h2>
                  </div>
                  <span className="text-sm font-medium">{total} pieces selected</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {product.sizes.map((s) => {
                    const enabled = variantStock(product, colour, material, s) > 0;
                    const qty = quantities[s] || 0;
                    return (
                      <div
                        key={s}
                        className={`flex items-center justify-between border px-3 py-2 ${
                          !enabled
                            ? 'border-stone-200 bg-stone-50 opacity-60'
                            : qty > 0
                              ? 'border-stone-900 bg-[#faf9f6]'
                              : 'border-stone-300 bg-white'
                        }`}
                      >
                        <span className={`text-sm font-medium ${!enabled ? 'line-through text-stone-500' : ''}`}>
                          {s}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!enabled || qty <= 0}
                            aria-label={`Decrease ${s} quantity`}
                            onClick={() =>
                              setQuantities({ ...quantities, [s]: Math.max(0, qty - 1) })
                            }
                            className="flex h-7 w-7 items-center justify-center border border-stone-300 text-sm disabled:opacity-40"
                          >
                            −
                          </button>
                          <input
                            aria-label={`Quantity for ${s}`}
                            type="number"
                            min="0"
                            step="1"
                            max="9999"
                            disabled={!enabled}
                            value={qty}
                            onChange={(e) =>
                              setQuantities({
                                ...quantities,
                                [s]: Math.max(0, Math.min(9999, Math.floor(Number(e.target.value)) || 0)),
                              })
                            }
                            className="h-7 w-11 bg-transparent text-center text-sm font-medium outline-none"
                          />
                          <button
                            type="button"
                            disabled={!enabled}
                            aria-label={`Increase ${s} quantity`}
                            onClick={() =>
                              setQuantities({ ...quantities, [s]: Math.min(9999, qty + 1) })
                            }
                            className="flex h-7 w-7 items-center justify-center border border-stone-300 text-sm disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="bg-[#eeede6] p-4 text-sm">
                  <div className="flex flex-wrap justify-between gap-2 font-medium">
                    <span>Estimated custom total</span>
                    <span>To be confirmed</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-6 text-stone-600">
                    Product, printing, setup, tax and delivery costs are confirmed in your custom quote. No payment is due now.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {(['name', 'email'] as const).map((key) => (
                    <label key={key} className="text-sm">
                      {key === 'name' ? 'Your name *' : 'Email address *'}
                      <input
                        required
                        type={key === 'email' ? 'email' : 'text'}
                        autoComplete={key}
                        value={contact[key]}
                        onChange={(e) => setContact({ ...contact, [key]: e.target.value })}
                        className={field}
                      />
                    </label>
                  ))}
                </div>

                <label className="block text-sm">
                  Notes or preferred delivery date
                  <textarea
                    value={contact.notes}
                    onChange={(e) => setContact({ ...contact, notes: e.target.value })}
                    rows={2}
                    placeholder="Placement notes, event date, or custom instructions…"
                    className={`${field} py-2.5`}
                  />
                </label>

                <label className="flex min-h-10 items-start gap-3 text-sm leading-6">
                  <input
                    type="checkbox"
                    required
                    checked={contact.rights}
                    onChange={(e) => setContact({ ...contact, rights: e.target.checked })}
                    className="mt-1 h-4 w-4 shrink-0 accent-stone-800"
                  />
                  I own or have permission to reproduce this artwork. *
                </label>

                {authLoading ? (
                  <p className="text-xs leading-6 text-stone-600">Checking your MANOC account session…</p>
                ) : !isAuthenticated ? (
                  <div className="border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                    <p className="font-medium">Sign in required to submit private artwork</p>
                    <p className="mt-1 text-xs leading-6 text-amber-900">
                      Sign in and you’ll return directly to this brief with your artwork kept intact.
                    </p>
                    <button
                      type="button"
                      onClick={onLoginRequired}
                      className="mt-3 min-h-10 bg-stone-900 px-4 text-xs font-medium text-white"
                    >
                      Sign in / Create account
                    </button>
                  </div>
                ) : (
                  <p className="text-xs leading-6 text-stone-600">
                    Signed in as <strong>{defaultContact?.name || contact.name}</strong> (
                    {defaultContact?.email || contact.email}). Your artwork uploads directly to private storage.
                  </p>
                )}

                {error && (
                  <div role="alert" className="border-l-2 border-red-700 bg-red-50 px-4 py-3 text-sm text-red-800">
                    {error}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-5">
                  <p className="text-xs text-stone-600">
                    {total} {total === 1 ? 'piece' : 'pieces'} · {activeZonesCount} print{' '}
                    {activeZonesCount === 1 ? 'zone' : 'zones'}
                  </p>
                  <button
                    disabled={uploading || enquiryLimitReached}
                    type="submit"
                    className={`${button} disabled:cursor-not-allowed disabled:bg-stone-500`}
                  >
                    {uploading ? 'Submitting enquiry…' : 'Submit Custom Enquiry'} <Icon name="arrow" />
                  </button>
                </div>
              </section>
            </>
          )}
        </form>
      </div>
    </section>
  );
}
type DesignProduct = {
  productId?: string;
  slug?: string;
  label?: string;
  type: 'T-shirt' | 'Mug' | 'Mouse Pad';
  material: string;
  price: number;
  sizes: string[];
  colours: { name: string; hex: string; stock: Record<string, number> }[];
  placements: { side: 'front' | 'back'; position: 'large' | 'chest'; label: string }[];
  compatibleZones?: ApiDesign['compatibleZones'];
  compatibleSizes?: ApiDesign['compatibleSizes'];
};
type ReadyDesign = {
  id: string;
  designId: string;
  name: string;
  category: string;
  artwork: string;
  story: string;
  products: DesignProduct[];
  compatibleZones: ApiDesign['compatibleZones'];
  compatibleSizes: ApiDesign['compatibleSizes'];
};
const designColours = [{ name: 'Off-White', hex: '#eee9dd' }, { name: 'Washed Black', hex: '#343632' }, { name: 'Stone Sand', hex: '#c6b69a' }, { name: 'Olive', hex: '#929982' }];

function buildReadyDesigns(designsList: ApiDesign[], productList: Product[]): ReadyDesign[] {
  return designsList.map((d) => {
    const mappedProducts: DesignProduct[] = d.compatibleProducts.map((cp) => {
      const fullProduct = productList.find((p) => p.id === cp.id || p.slug === cp.slug);
      const lowerName = cp.name.toLowerCase();
      const type: DesignProduct['type'] = lowerName.includes('mug')
        ? 'Mug'
        : lowerName.includes('mouse') || lowerName.includes('pad')
          ? 'Mouse Pad'
          : 'T-shirt';

      const sizes = fullProduct?.sizes?.length
        ? fullProduct.sizes
        : type === 'T-shirt'
          ? ['S', 'M', 'L', 'XL']
          : ['One size'];

      const colours = fullProduct?.colorNames.length
        ? fullProduct.colorNames.map((name, idx) => ({
            name,
            hex: fullProduct.colors[idx] ?? '#292d26',
            stock: Object.fromEntries(sizes.map((s) => [s, fullProduct.inStock ? 10 : 0])),
          }))
        : designColours.slice(0, 2).map((c) => ({
            ...c,
            stock: Object.fromEntries(sizes.map((s) => [s, 10])),
          }));

      const firstZone = d.compatibleZones[0];
      const firstSize = d.compatibleSizes[0];
      const isBackOnly = firstZone?.side === 'BACK';

      return {
        productId: cp.id,
        slug: cp.slug,
        label: cp.name,
        type,
        material:
          fullProduct?.materials?.[0]?.name ??
          (type === 'T-shirt'
            ? 'Cotton · Studio GSM'
            : type === 'Mug'
              ? 'Glazed ceramic · 330 ml'
              : 'Smooth fabric / rubber'),
        price: fullProduct?.price ?? cp.basePrice,
        sizes,
        colours,
        placements: [
          {
            side: isBackOnly ? 'back' : 'front',
            position: firstZone?.slug === 'left-chest' ? 'chest' : 'large',
            label: `${firstZone?.name ?? 'Front'} · ${firstSize?.name ?? 'Standard'}`,
          },
          ...(d.compatibleZones.some((z) => z.side === 'BACK') && !isBackOnly
            ? [{ side: 'back' as const, position: 'large' as const, label: 'Back · optional' }]
            : []),
        ],
        compatibleZones: d.compatibleZones,
        compatibleSizes: d.compatibleSizes,
      };
    });

    return {
      id: d.slug,
      designId: d.id,
      name: d.name,
      category: d.category,
      artwork: d.artworkUrl || '',
      story: d.story || d.description || 'Original artwork from the MANOC studio archive.',
      products: mappedProducts,
      compatibleZones: d.compatibleZones,
      compatibleSizes: d.compatibleSizes,
    };
  });
}
function modelGeometry(type: DesignProduct['type']) {
  const vertices: number[] = [];
  const triangle = (a: number[], b: number[], c: number[], n: number[], face: number, uv: number[][]) => {
    [a, b, c].forEach((v, i) => vertices.push(...v, ...n, ...uv[i], face));
  };
  if (type === 'Mug') {
    const segments = 64;
    for (let i = 0; i < segments; i++) {
      const u = i / segments, v = (i + 1) / segments, a = (u - .5) * Math.PI * 2, b = (v - .5) * Math.PI * 2;
      const point = (angle: number, y: number, r = .7) => [Math.sin(angle) * r, y, Math.cos(angle) * r];
      const normal = [Math.sin((a + b) / 2), 0, Math.cos((a + b) / 2)];
      triangle(point(a, -.8), point(b, -.8), point(b, .8), normal, 0, [[u, 0], [v, 0], [v, 1]]);
      triangle(point(a, -.8), point(b, .8), point(a, .8), normal, 0, [[u, 0], [v, 1], [u, 1]]);
      triangle(point(a, .8), point(b, .8), point(b, .8, .58), [0, 1, 0], 2, [[0, 0], [0, 0], [0, 0]]);
      triangle(point(a, .8), point(b, .8, .58), point(a, .8, .58), [0, 1, 0], 2, [[0, 0], [0, 0], [0, 0]]);
      triangle(point(a, .8, .58), point(b, .8, .58), point(b, -.7, .58), normal.map(x => -x), 2, [[0, 0], [0, 0], [0, 0]]);
      triangle(point(a, .8, .58), point(b, -.7, .58), point(a, -.7, .58), normal.map(x => -x), 2, [[0, 0], [0, 0], [0, 0]]);
      triangle([0, -.7, 0], point(a, -.7, .58), point(b, -.7, .58), [0, 1, 0], 2, [[0, 0], [0, 0], [0, 0]]);
    }
    for (let i = 0; i < 32; i++) for (let j = 0; j < 8; j++) {
      const point = (a: number, b: number) => [.77 + (.48 + .1 * Math.cos(b)) * Math.cos(a), (.48 + .1 * Math.cos(b)) * Math.sin(a), .1 * Math.sin(b)];
      const a = i / 32 * Math.PI * 2, b = (i + 1) / 32 * Math.PI * 2, c = j / 8 * Math.PI * 2, d = (j + 1) / 8 * Math.PI * 2;
      const normal = [Math.cos(a) * Math.cos(c), Math.sin(a) * Math.cos(c), Math.sin(c)];
      triangle(point(a, c), point(b, c), point(b, d), normal, 2, [[0, 0], [0, 0], [0, 0]]);
      triangle(point(a, c), point(b, d), point(a, d), normal, 2, [[0, 0], [0, 0], [0, 0]]);
    }
  } else {
    const outline = [[-1.12, .72], [-1.12, -.72], [1.12, -.72], [1.12, .72]];
    const cross = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const remaining = outline.map((_, i) => i), faces: number[][] = [];
    let guard = 0;
    while (remaining.length > 2 && guard++ < 100) {
      let found = false;
      for (let i = 0; i < remaining.length; i++) {
        const ids = [remaining[(i + remaining.length - 1) % remaining.length], remaining[i], remaining[(i + 1) % remaining.length]];
        const [a, b, c] = ids.map(id => outline[id]);
        if (cross(a, b, c) <= 0) continue;
        if (remaining.some(id => !ids.includes(id) && cross(a, b, outline[id]) >= 0 && cross(b, c, outline[id]) >= 0 && cross(c, a, outline[id]) >= 0)) continue;
        faces.push(ids); remaining.splice(i, 1); found = true; break;
      }
      if (!found) break;
    }
    const depth = .035;
    for (const face of [0, 1]) for (const ids of faces) {
      const points = ids.map(id => [...outline[id], face === 0 ? depth : -depth]);
      const uv = ids.map(id => [(outline[id][0] / 2.24 + .5) * (face === 0 ? 1 : -1) + (face === 0 ? 0 : 1), outline[id][1] / 2 + .5]);
      triangle(points[0], points[1], points[2], [0, 0, face === 0 ? 1 : -1], face, uv);
    }
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length, 0];
      triangle([...a, depth], [...b, depth], [...b, -depth], n, 2, [[0, 0], [0, 0], [0, 0]]);
      triangle([...a, depth], [...b, -depth], [...a, -depth], n, 2, [[0, 0], [0, 0], [0, 0]]);
    });
  }
  if (type === 'Mug') for (let i = 0; i < vertices.length; i += 9) {
    vertices[i] = (vertices[i] - .22) * .94;
    vertices[i + 1] *= .94;
    vertices[i + 2] *= .94;
  }
  return new Float32Array(vertices);
}
function DesignViewer({
  design,
  product,
  colour,
  angle,
  setAngle,
  placementsOverride,
}: {
  design: ReadyDesign;
  product: DesignProduct;
  colour: string;
  angle: number;
  setAngle: (n: number) => void;
  placementsOverride?: DesignProduct['placements'];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const render = useRef<() => void>(() => {});
  const rotation = useRef(angle);
  const drag = useRef<{ x: number; angle: number } | null>(null);
  const [fallback, setFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [artError, setArtError] = useState(false);
  const activePlacements = placementsOverride?.length ? placementsOverride : product.placements;
  const activePlacementsKey = JSON.stringify(activePlacements);
  const isThreeShirt = product.type === 'T-shirt' && !fallback;

  useEffect(() => {
    setFallback(false);
    setLoading(true);
    setArtError(false);
  }, [design.id, product.type]);

  useEffect(() => { rotation.current = angle; render.current(); }, [angle]);
  useEffect(() => {
    if (product.type === 'T-shirt') return;
    const node = canvas.current; if (!node) return;
    const gl = node.getContext('webgl', { alpha: true, antialias: true, preserveDrawingBuffer: true });
    if (!gl) { setFallback(true); setLoading(false); return; }
    setFallback(false); setLoading(true); setArtError(false);
    let alive = true;
    const shader = (type: number, source: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s); return s; };
    const vs = shader(gl.VERTEX_SHADER, `attribute vec3 p;attribute vec3 n;attribute vec2 uv;attribute float face;uniform float angle;uniform float aspect;varying vec2 vUV;varying float vFace;varying vec3 vN;varying vec3 vP;void main(){float c=cos(angle),s=sin(angle);mat3 ry=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vec3 q=ry*p;vec3 normal=normalize(ry*n);mat2 tilt=mat2(.992,-.126,.126,.992);q.yz=tilt*q.yz;normal.yz=tilt*normal.yz;float z=q.z-4.7;gl_Position=vec4(q.x*3.6/aspect,q.y*3.6,-1.002*z-.2002,-z);vUV=uv;vFace=face;vN=normal;vP=q;}`);
    const fs = shader(gl.FRAGMENT_SHADER, `precision mediump float;uniform sampler2D front;uniform sampler2D back;uniform vec3 base;varying vec2 vUV;varying float vFace;varying vec3 vN;varying vec3 vP;void main(){vec3 N=normalize(vN);vec3 V=normalize(vec3(0.,0.,4.7)-vP);float key=max(0.,dot(N,normalize(vec3(.55,.72,.9))));float fill=max(0.,dot(N,normalize(vec3(-.7,.25,.45))));float rim=pow(1.-max(0.,dot(N,V)),2.4);float light=.54+.36*key+.16*fill+.08*rim;vec3 color=vFace<.5?texture2D(front,vUV).rgb:vFace<1.5?texture2D(back,vUV).rgb:vFace<2.5?base:base*.38;if(vFace>2.5){light=.45+.25*key;}gl_FragColor=vec4(clamp(color*light,0.,1.),1.);}`);
    const program = gl.createProgram()!; gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { setFallback(true); setLoading(false); gl.deleteProgram(program); gl.deleteShader(vs); gl.deleteShader(fs); return; }
    gl.useProgram(program);
    const geometry = modelGeometry(product.type), buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);
    [['p', 3, 0], ['n', 3, 3], ['uv', 2, 6], ['face', 1, 8]].forEach(([name, size, offset]) => { const loc = gl.getAttribLocation(program, String(name)); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, Number(size), gl.FLOAT, false, 36, Number(offset) * 4); });
    const rgb = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16) / 255);
    gl.uniform3f(gl.getUniformLocation(program, 'base'), rgb[0], rgb[1], rgb[2]);
    const textures = [gl.createTexture()!, gl.createTexture()!];
    const surfaces = [0, 1].map(() => { const surface = document.createElement('canvas'); surface.width = surface.height = 1024; return surface; });
    const prepare = (side: number, artwork?: HTMLImageElement) => {
      const surface = surfaces[side], ctx = surface.getContext('2d')!;
      ctx.fillStyle = colour; ctx.fillRect(0, 0, 1024, 1024);
      if (product.type === 'Mug') {
        const gradient = ctx.createLinearGradient(0, 0, 1024, 0); gradient.addColorStop(0, '#00000025'); gradient.addColorStop(.5, '#ffffff12'); gradient.addColorStop(1, '#00000020'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1024, 1024);
      } else {
        ctx.strokeStyle = '#00000006'; ctx.lineWidth = 1; for (let i = 0; i < 1024; i += 5) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i + 10); ctx.stroke(); }
      }
      if (artwork) activePlacements.forEach(placement => {
        if (product.type === 'Mug') { if (side === 0 && placement.side === 'front') ctx.drawImage(artwork, 420, 200, 184, 624); }
        else if ((placement.side === 'front' ? 0 : 1) === side) {
          const [bx, by, bw, bh] = [307, 190, 410, 640];
          const naturalW = artwork.naturalWidth || bw;
          const naturalH = artwork.naturalHeight || bh;
          const scale = Math.min(bw / naturalW, bh / naturalH);
          const dw = naturalW * scale;
          const dh = naturalH * scale;
          ctx.drawImage(artwork, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
        }
      });
      gl.activeTexture(gl.TEXTURE0 + side); gl.bindTexture(gl.TEXTURE_2D, textures[side]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, surface);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program, side ? 'back' : 'front'), side);
    };
    prepare(0); prepare(1);
    render.current = () => {
      if (!alive) return;
      const width = Math.max(1, node.clientWidth), height = Math.max(1, node.clientHeight), ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (node.width !== Math.round(width * ratio) || node.height !== Math.round(height * ratio)) { node.width = Math.round(width * ratio); node.height = Math.round(height * ratio); }
      gl.viewport(0, 0, node.width, node.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      gl.uniform1f(gl.getUniformLocation(program, 'angle'), rotation.current * Math.PI / 180); gl.uniform1f(gl.getUniformLocation(program, 'aspect'), width / height);
      gl.drawArrays(gl.TRIANGLES, 0, geometry.length / 9);
    };
    if (design.artwork) {
      const image = new Image(); image.crossOrigin = 'anonymous';
      image.onload = () => { if (alive) { prepare(0, image); prepare(1, image); render.current(); setLoading(false); } };
      image.onerror = () => { if (alive) { setArtError(true); setFallback(true); setLoading(false); } };
      image.src = design.artwork;
    } else {
      setLoading(false);
    }
    const resize = new ResizeObserver(() => render.current()); resize.observe(node); render.current();
    return () => { alive = false; resize.disconnect(); render.current = () => {}; textures.forEach(t => gl.deleteTexture(t)); gl.deleteBuffer(buffer); gl.deleteProgram(program); gl.deleteShader(vs); gl.deleteShader(fs); };
  }, [design.id, design.artwork, product.type, colour, activePlacementsKey]);
  const normalAngle = ((angle % 360) + 360) % 360;
  const back = normalAngle > 90 && normalAngle < 270;
  const placement = activePlacements.find(p => p.side === (back ? 'back' : 'front'));
  return <div className="bg-[#e8e5dd] p-4 md:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs tracking-widest">MANOC / {fallback ? 'PRODUCT PREVIEW' : '360° PRODUCT VIEW'}</span><span className="border border-stone-400 px-2 py-1 text-xs">{Math.round(normalAngle)}°</span></div>
    <div role="slider" tabIndex={0} aria-label={`Rotate ${design.name} ${product.type}, left and right arrow keys rotate`} aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round(normalAngle) % 360} aria-valuetext={`${Math.round(normalAngle)} degrees, ${back ? 'back' : 'front'} view`} className="relative aspect-[1/1.08] w-full cursor-grab touch-pan-y select-none outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-stone-600"
      onPointerDown={e => { if (e.pointerType === 'mouse' && e.button !== 0) return; drag.current = { x: e.clientX, angle }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (drag.current) setAngle(drag.current.angle + (e.clientX - drag.current.x) * .65); }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onKeyDown={e => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { e.preventDefault(); setAngle(e.key === 'Home' ? 0 : e.key === 'End' ? 180 : angle + (e.key === 'ArrowRight' ? 15 : -15)); } }}>
      {isThreeShirt ? (
        <Suspense fallback={null}>
          <ThreeShirtViewer
            artworkUrl={design.artwork}
            colour={colour}
            angle={angle}
            placements={activePlacements.map((p) => ({ side: p.side, position: p.position }))}
            onReadyChange={(ready) => setLoading(!ready)}
            onArtError={(err) => setArtError(err)}
            onFallback={() => {
              setFallback(true);
              setLoading(false);
            }}
          />
        </Suspense>
      ) : (
        <canvas ref={canvas} data-manoc-design data-viewer-ready={!loading && !fallback} aria-hidden="true" className={`h-full w-full ${fallback ? 'invisible' : ''}`} />
      )}
      {fallback && <svg viewBox="0 0 300 300" role="img" aria-label={`${design.name}, ${back ? 'back' : 'front'} ${product.type} preview`} className="pointer-events-none absolute inset-0 h-full w-full"><path d={product.type === 'T-shirt' ? 'm100 35-70 40 25 40 35-15v155h120V100l35 15 25-40-70-40q-50 35-100 0Z' : product.type === 'Mug' ? 'M75 70h135v160H75Z M210 100h35v90h-35Z' : 'M30 65h240v170H30Z'} fill={colour} stroke="#777066" />{placement && design.artwork && <image href={design.artwork} x={placement.position === 'chest' ? 162 : 115} y={placement.position === 'chest' ? 90 : 110} width={placement.position === 'chest' ? 30 : 70} height={placement.position === 'chest' ? 38 : 88} />}</svg>}
      {loading && <span role="status" className="absolute bottom-5 left-1/2 -translate-x-1/2 bg-[#faf9f6] px-4 py-2 text-sm">Preparing your preview…</span>}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-400 pt-4"><div className="flex gap-2">{[['Front', 0], ['Back', 180]] .map(([title, value]) => <button key={title} aria-pressed={normalAngle === value} onClick={() => setAngle(Number(value))} className={`min-h-11 px-4 text-sm focus-visible:ring-2 ${normalAngle === value ? 'bg-[#faf9f6]' : 'hover:bg-stone-300'}`}>{title}</button>)}</div><div className="flex gap-2"><button aria-label="Rotate product left" onClick={() => setAngle(angle - 45)} className="flex h-11 w-11 items-center justify-center border border-stone-400 focus-visible:ring-2">↶</button><button aria-label="Rotate product right" onClick={() => setAngle(angle + 45)} className="flex h-11 w-11 items-center justify-center border border-stone-400 focus-visible:ring-2">↷</button></div></div>
    <p className="mt-4 text-center text-xs leading-6 text-stone-600">{!design.artwork ? 'No artwork uploaded yet for this design.' : artError ? 'Artwork could not load. Refresh to retry.' : fallback ? '3D is unavailable on this device. Front and back previews remain available.' : 'Drag or swipe to rotate · Arrow keys also work'}<br />Illustrative product mockup. {placement ? placement.label : 'No print configured on this side.'}</p>
  </div>;
}
function ExploreDesigns({ designs, open }: { designs: ReadyDesign[]; open: (design: ReadyDesign, product?: string) => void }) {
  const [search, setSearch] = useState(''), [category, setCategory] = useState('All'), [productType, setProductType] = useState('All products');
  const [inStockOnly, setInStockOnly] = useState(false), [sortBy, setSortBy] = useState('Featured');
  const matchingProducts = (d: ReadyDesign) => d.products.filter(p => productType === 'All products' || p.type === productType);
  const startingPrice = (d: ReadyDesign) => {
    const matched = matchingProducts(d);
    return matched.length ? Math.min(...matched.map(p => p.price)) : 0;
  };
  const visible = designs.filter(d =>
    (category === 'All' || d.category === category) &&
    `${d.name} ${d.category} ${d.story}`.toLowerCase().includes(search.trim().toLowerCase()) &&
    matchingProducts(d).length > 0 &&
    (!inStockOnly || matchingProducts(d).some(p => p.colours.some(c => Object.values(c.stock).some(n => n > 0))))
  ).sort((a, b) => sortBy === 'Price: low to high' ? startingPrice(a) - startingPrice(b) : sortBy === 'Price: high to low' ? startingPrice(b) - startingPrice(a) : sortBy === 'Name: A–Z' ? a.name.localeCompare(b.name) : 0);
  const filtered = Boolean(search || category !== 'All' || productType !== 'All products' || inStockOnly);
  function reset() { setSearch(''); setCategory('All'); setProductType('All products'); setInStockOnly(false); setSortBy('Featured'); }
  const previewHref = (d: ReadyDesign) => `#design-preview/${d.id}${productType === 'All products' ? '' : `/${productType.toLowerCase().replace(/ /g, '-')}`}`;
  return <section className="mx-auto max-w-[1440px] px-5 py-12 md:px-10 lg:px-16">
    <p className="mb-5 text-xs tracking-[0.18em] text-stone-600">MANOC ORIGINALS / THE DESIGN ARCHIVE</p>
    <div className="flex flex-wrap items-end justify-between gap-7"><div><h1 className="text-5xl font-medium leading-tight tracking-tight md:text-6xl">Good design.<br /><span className="font-serif italic font-normal">Already made yours.</span></h1><p className="mt-5 max-w-xl text-sm leading-7 text-stone-600">Pick an original. Find your colour. Make it an everyday favourite.<br />Ready-made MANOC designs, printed on your chosen piece — server-validated pricing &amp; stock.</p></div><p className="max-w-56 border-l border-stone-300 pl-5 text-xs leading-6 text-stone-600">Live catalogue powered by the MANOC Design Library and Customization Engine.</p></div>
    <div className="mb-7 mt-10 flex flex-wrap items-center justify-between gap-4 border-y border-stone-200 py-5"><label className="flex min-h-12 w-full items-center gap-3 border border-stone-300 px-4 md:max-w-sm"><Icon name="search" /><input aria-label="Search MANOC designs" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a design that feels like you…" className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:ring-2" /></label><label className="text-sm">Print it on<select aria-label="Filter designs by product type" value={productType} onChange={e => setProductType(e.target.value)} className="ml-3 min-h-11 border border-stone-300 bg-transparent px-3">{['All products', 'T-shirt', 'Mug', 'Mouse Pad'].map(t => <option key={t}>{t}</option>)}</select></label></div>
    <div className="mb-7 flex flex-wrap gap-2" aria-label="Design categories">{['All', ...new Set(designs.map(d => d.category))].map(c => <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={`min-h-11 px-5 text-sm focus-visible:ring-2 ${category === c ? 'bg-[#292d26] text-white' : 'border border-stone-300 hover:bg-stone-100'}`}>{c}</button>)}</div>
    <div className="mb-7 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-600">
      <p aria-live="polite">{visible.length} original {visible.length === 1 ? 'design' : 'designs'}</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-2"><input type="checkbox" checked={inStockOnly} onChange={e => setInStockOnly(e.target.checked)} className="h-5 w-5 accent-stone-800 focus-visible:ring-2" />In stock only</label>
        <label className="flex items-center gap-2">Sort by<select aria-label="Sort designs" value={sortBy} onChange={e => setSortBy(e.target.value)} className="min-h-11 max-w-full border border-stone-300 bg-transparent px-2">{['Featured', 'Price: low to high', 'Price: high to low', 'Name: A–Z'].map(s => <option key={s}>{s}</option>)}</select></label>
        {filtered && <button onClick={reset} className="min-h-11 underline focus-visible:ring-2">Reset filters</button>}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-7 lg:grid-cols-3">
      {visible.map(d => {
        const displayed = d.products.filter(p => productType === 'All products' || p.type === productType);
        return <article key={d.id} className="group min-w-0">
          <a href={previewHref(d)} onClick={e => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); open(d, productType); } }} className="relative block aspect-[4/4.6] overflow-hidden bg-[#e8e5dd] p-5 focus-visible:ring-2 md:p-9">
            <Photo src={d.artwork} alt={`${d.name} ready-made graphic design`} className="h-full w-full object-contain drop-shadow-sm transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
            <span className="absolute left-3 top-3 bg-[#faf9f6] px-2 py-1 text-xs">ORIGINAL / 0{designs.indexOf(d) + 1}</span>
            <span className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center bg-[#faf9f6]"><Icon name="arrow" /></span>
          </a>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <a href={previewHref(d)} onClick={e => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); open(d, productType); } }} className="inline-flex min-h-11 items-center text-xl font-medium tracking-tight hover:underline focus-visible:ring-2">{d.name}</a>
            <span className="text-xs text-stone-600">{d.category}</span>
          </div>
          <p className="mt-1 text-sm leading-6 text-stone-600">{d.products.map(p => `${p.type}${p.colours.some(c => Object.values(c.stock).some(n => n > 0)) ? '' : ' (sold out)'}`).join(' · ')}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5" aria-label={`Product colours: ${[...new Set(displayed.flatMap(p => p.colours.map(c => c.name)))].join(', ')}`}>
              {[...new Set(displayed.flatMap(p => p.colours.map(c => c.hex)))].map(c => <span key={c} className="h-3 w-3 rounded-full border border-black/20" style={{ background: c }} />)}
            </div>
            <span className="text-xs text-stone-600">From {money(Math.min(...displayed.map(p => p.price)))}</span>
          </div>
          <p className="mt-2 text-xs text-stone-600">{displayed.some(p => p.colours.some(c => Object.values(c.stock).some(n => n > 0))) ? 'Available on selected products' : 'Selected product currently sold out'}</p>
        </article>;
      })}
    </div>
    {!visible.length && <div className="border-y border-stone-200 py-16 text-center"><h2 className="font-serif text-3xl italic">Nothing in this corner just yet.</h2><p className="mt-4 text-sm text-stone-600">Try a different design name, category or product.</p><button onClick={reset} className={`${secondaryButton} mt-6`}>Show all designs</button></div>}
  </section>;
}
function DesignPurchase({
  design,
  allDesigns,
  initialProduct,
  add,
  browse,
}: {
  design: ReadyDesign;
  allDesigns: ReadyDesign[];
  initialProduct: string;
  add: (item: BagItem) => boolean;
  browse: () => void;
}) {
  const [productIndex, setProductIndex] = useState(() =>
    Math.max(0, design.products.findIndex((p) => p.type.toLowerCase().replace(/ /g, '-') === initialProduct)),
  );
  const product = design.products[productIndex] ?? design.products[0];
  const [liveProduct, setLiveProduct] = useState<Product | null>(null);
  const [zoneConfigs, setZoneConfigs] = useState<ApiPrintZoneConfig[]>([]);
  const [sizeConfigs, setSizeConfigs] = useState<ApiPrintSizeConfig[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [selectedSizeId, setSelectedSizeId] = useState('');
  const [colourIndex, setColourIndex] = useState(0);
  const [size, setSize] = useState(() =>
    pickAvailableSize(
      product?.sizes ?? [],
      (s) => (product?.colours[0]?.stock[s] ?? 10) > 0,
    ),
  );
  const [quantity, setQuantity] = useState(1);
  const [angle, setAngle] = useState(0);
  const [added, setAdded] = useState(false);
  const [pricing, setPricing] = useState<PricingCalculationResult | null>(null);

  useEffect(() => {
    if (!product?.slug || !product?.productId) return;
    let active = true;
    Promise.all([
      fetchProductBySlug(product.slug).then(mapApiProductDetailToUiProduct),
      fetchCustomizationConfig(product.productId),
    ])
      .then(([detail, cfg]) => {
        if (!active) return;
        setLiveProduct(detail);
        const sel = findDefaultProductSelection(detail);
        setColourIndex(sel.colour);
        setSize(sel.size);
        const compatibleZoneIds = new Set(design.compatibleZones.map((z) => z.id));
        const matchingZones = cfg.printZones.filter((pz) =>
          compatibleZoneIds.size ? compatibleZoneIds.has(pz.printZoneId) : true,
        );
        const zonesToUse = matchingZones.length ? matchingZones : cfg.printZones;
        setZoneConfigs(zonesToUse);
        setSizeConfigs(cfg.printSizes);
        const defaultZoneObj = zonesToUse.find((z) => z.side === 'FRONT') ?? zonesToUse[0];
        const defaultZone = defaultZoneObj?.printZoneId ?? '';
        setSelectedZoneId(defaultZone);
        setAngle(defaultZoneObj?.side === 'BACK' ? 180 : 0);
        const compatSizeIds = new Set(design.compatibleSizes.map((s) => s.id));
        const matchingSize = cfg.printSizes.find(
          (ps) =>
            (ps.printZoneId === null || ps.printZoneId === defaultZone) &&
            (compatSizeIds.size ? compatSizeIds.has(ps.printSizeId) : true),
        );
        setSelectedSizeId(matchingSize?.printSizeId ?? cfg.printSizes[0]?.printSizeId ?? '');
      })
      .catch(() => {
        if (active) setLiveProduct(null);
      });
    return () => {
      active = false;
    };
  }, [product?.productId, product?.slug, design.designId]);

  const effectiveColors = liveProduct?.colorNames.length
    ? liveProduct.colorNames.map((name, i) => ({
        name,
        hex: liveProduct.colors[i] ?? '#292d26',
      }))
    : product.colours;
  const effectiveSizes = liveProduct?.sizes?.length ? liveProduct.sizes : product.sizes;
  const colour = effectiveColors[colourIndex] ?? effectiveColors[0] ?? { name: 'Standard', hex: '#292d26' };
  const chosenSize = effectiveSizes.length === 1 ? effectiveSizes[0] : size;

  const matchedVariant =
    liveProduct && chosenSize
      ? findMatchingVariant(liveProduct, colour.name, liveProduct.materials[0]?.name ?? 'Standard finish', chosenSize)
      : undefined;

  const stock = matchedVariant
    ? matchedVariant.availableStock
    : product.colours[colourIndex]?.stock[chosenSize] ?? (chosenSize ? 10 : 0);

  const anyStock = liveProduct
    ? liveProduct.variants.some((v) => v.availableStock > 0)
    : product.colours.some((c) => Object.values(c.stock).some((n) => n > 0));

  useEffect(() => {
    if (!product?.productId || !selectedZoneId || !selectedSizeId) return;
    const ctrl = new AbortController();
    calculateServerPrice({
      productId: product.productId,
      variantId: matchedVariant?.id,
      quantity,
      mode: 'PREDEFINED_DESIGN',
      validateCompatibility: true,
      placements: [
        {
          designId: design.designId,
          printZoneId: selectedZoneId,
          printSizeId: selectedSizeId,
        },
      ],
    })
      .then((res) => {
        if (!ctrl.signal.aborted) setPricing(res);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setPricing(null);
      });
    return () => ctrl.abort();
  }, [product?.productId, matchedVariant?.id, quantity, selectedZoneId, selectedSizeId, design.designId]);

  const displayedUnitPrice = pricing?.unitPrice ?? matchedVariant?.price ?? product.price;
  const displayedTotal = pricing?.lineTotal ?? displayedUnitPrice * quantity;
  const zoneOptionsForSelect = zoneConfigs.length ? zoneConfigs : [];
  const sizeOptionsForSelect = sizeConfigs.filter(
    (ps) =>
      (ps.printZoneId === null || ps.printZoneId === selectedZoneId) &&
      (!design.compatibleSizes.length ||
        design.compatibleSizes.some((cs) => cs.id === ps.printSizeId)),
  );
  const activeZoneObj = zoneConfigs.find((z) => z.printZoneId === selectedZoneId);
  const activeZoneLabel =
    activeZoneObj?.name ??
    product.placements[0]?.label ??
    'Front';
  const activeSizeLabel =
    sizeConfigs.find((s) => s.printSizeId === selectedSizeId)?.name ?? 'Standard';
  const activePlacements: DesignProduct['placements'] = activeZoneObj
    ? [
        {
          side: activeZoneObj.side === 'BACK' ? 'back' : 'front',
          position: activeZoneObj.slug === 'left-chest' ? 'chest' : 'large',
          label: `${activeZoneObj.name} · ${activeSizeLabel}`,
        },
      ]
    : product.placements;

  return <section className="mx-auto max-w-[1440px] px-5 py-8 md:px-10 lg:px-16"><nav aria-label="Breadcrumb" className="mb-7 flex flex-wrap items-center gap-3 text-sm text-stone-600"><button onClick={browse} className="min-h-11 underline">Explore Designs</button><span>/</span><span>{design.name}</span></nav><div className="grid items-start gap-9 lg:grid-cols-[1.15fr_1fr] lg:gap-14"><div className="min-w-0 lg:sticky lg:top-5"><DesignViewer design={design} product={product} colour={colour.hex} angle={angle} setAngle={setAngle} placementsOverride={activePlacements} /><div className="mt-5 flex gap-4 border border-stone-200 p-4"><Photo src={design.artwork} alt={`${design.name} original artwork`} className="h-24 w-20 shrink-0 object-contain" /><div><p className="text-xs tracking-widest text-stone-600">THE ORIGINAL ARTWORK</p><p className="mt-2 text-lg font-medium">{design.name}</p><p className="mt-2 text-xs leading-6 text-stone-600">Curated MANOC placement. Select your piece, compatible print zone, and print size.</p></div></div></div><div className="min-w-0"><p className="mb-4 text-xs tracking-widest text-stone-600">MANOC ORIGINALS / {design.category.toUpperCase()}</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">{design.name}<span className="mt-2 block font-serif italic font-normal">For your everyday.</span></h1><div className="my-6 flex flex-wrap items-center justify-between gap-3"><p className="text-2xl">{money(displayedUnitPrice)}<span className="ml-2 text-sm text-stone-600">per piece</span></p><span className="border border-stone-300 px-3 py-2 text-xs">DESIGN &amp; PRINT INCLUDED</span></div><p className="mb-7 text-sm leading-7 text-stone-600">{design.story}</p>
      <div className="space-y-6"><fieldset><legend className="mb-3 text-sm font-medium">Choose your piece</legend><div className="flex flex-wrap gap-2">{design.products.map((p, i) => <button key={`${p.productId ?? p.type}-${i}`} aria-pressed={productIndex === i} onClick={() => { setProductIndex(i); setColourIndex(0); setSize(pickAvailableSize(p.sizes, (s) => (p.colours[0]?.stock[s] ?? 10) > 0)); setQuantity(1); setAdded(false); setPricing(null); }} className={`min-h-11 border px-4 text-sm focus-visible:ring-2 ${productIndex === i ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300'}`}>{p.label || p.type}</button>)}</div><p className="mt-3 text-sm text-stone-600">{product.material}</p></fieldset>
      <fieldset><legend className="mb-3 text-sm">Colour — <strong className="font-medium">{colour.name}</strong></legend><div className="flex flex-wrap gap-2">{effectiveColors.map((c, i) => <button key={c.name} aria-pressed={colourIndex === i} onClick={() => { setColourIndex(i); setQuantity(1); setAdded(false); if (liveProduct) { const nextSizes = liveProduct.sizes; if (!chosenSize || !findMatchingVariant(liveProduct, c.name, liveProduct.materials[0]?.name ?? 'Standard finish', chosenSize)?.availableStock) { setSize(pickAvailableSize(nextSizes, (s) => (findMatchingVariant(liveProduct, c.name, liveProduct.materials[0]?.name ?? 'Standard finish', s)?.availableStock ?? 0) > 0)); } } }} className={`flex min-h-11 items-center gap-2 border px-3 text-sm focus-visible:ring-2 ${colourIndex === i ? 'border-stone-800 ring-1 ring-stone-800' : 'border-stone-300'}`}><span className="h-4 w-4 rounded-full border border-black/20" style={{ background: c.hex }} />{c.name}</button>)}</div></fieldset>
      <fieldset><legend className="mb-3 text-sm">Size</legend><div className="flex flex-wrap gap-2">{effectiveSizes.map(s => {
        const sizeVariant = liveProduct ? findMatchingVariant(liveProduct, colour.name, liveProduct.materials[0]?.name ?? 'Standard finish', s) : undefined;
        const sizeAvailable = liveProduct ? (sizeVariant ? sizeVariant.availableStock > 0 : false) : true;
        return <button key={s} disabled={!sizeAvailable} aria-pressed={chosenSize === s} onClick={() => { setSize(s); setQuantity(1); setAdded(false); }} className={`min-h-11 min-w-11 border px-3 text-sm focus-visible:ring-2 disabled:cursor-not-allowed disabled:border-dashed disabled:bg-stone-100 disabled:text-stone-600 disabled:line-through ${chosenSize === s ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300'}`}>{s}</button>;
      })}</div><p className="mt-2 text-xs text-stone-600">Crossed-out sizes are unavailable.</p></fieldset>
      {zoneOptionsForSelect.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">Print zone
            <select value={selectedZoneId} onChange={(e) => { const nextId = e.target.value; setSelectedZoneId(nextId); const nextZone = zoneConfigs.find((z) => z.printZoneId === nextId); if (nextZone) setAngle(nextZone.side === 'BACK' ? 180 : 0); setAdded(false); }} className={fieldStyle}>
              {zoneOptionsForSelect.map((pz) => (
                <option key={pz.printZoneId} value={pz.printZoneId}>{pz.name} ({pz.side})</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">Print size
            <select value={selectedSizeId} onChange={(e) => { setSelectedSizeId(e.target.value); setAdded(false); }} className={fieldStyle}>
              {(sizeOptionsForSelect.length ? sizeOptionsForSelect : sizeConfigs).map((ps) => (
                <option key={ps.printSizeId} value={ps.printSizeId}>{ps.name}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4"><label className="text-sm">Quantity<input aria-label="Design product quantity" type="number" min={1} max={stock || 1} value={quantity} onChange={e => { setQuantity(Math.max(1, Math.min(stock || 1, Math.floor(Number(e.target.value)) || 1))); setAdded(false); }} className="ml-4 min-h-12 w-20 border border-stone-300 bg-transparent px-3 text-center focus-visible:ring-2" /></label><p aria-live="polite" className="text-sm text-stone-600">{!anyStock ? 'Product currently sold out' : !chosenSize ? 'Choose a size to continue' : `${stock} available`}</p></div>
      {pricing && pricing.breakdownLines.length > 0 && (
        <div className="border-y border-stone-200 py-4 text-sm">
          <h2 className="mb-2 font-medium">Server-calculated price breakdown</h2>
          <div className="space-y-1 text-stone-600">
            {pricing.breakdownLines.map((b, i) => (
              <p key={`${b.label}-${i}`} className={`flex justify-between ${b.isDiscount ? 'text-stone-900 font-medium' : ''}`}>
                <span>{b.label}</span>
                <span>{b.type === 'BASE' ? money(b.amount) : `${b.isDiscount ? '−' : '+'}${money(b.amount)}`}</span>
              </p>
            ))}
          </div>
        </div>
      )}
      <div aria-live="polite" className="bg-[#eeede6] p-4 text-sm leading-7">
        <p className="font-medium">Your selected piece</p>
        <p>{design.name} / {product.label || product.type} · {colour.name} · {chosenSize || 'Size not selected'} · {activeZoneLabel} ({activeSizeLabel})</p>
        <div className="mt-2 flex flex-wrap justify-between gap-2 border-t border-stone-300 pt-2"><span>{quantity} × {money(displayedUnitPrice)} · print included</span><strong className="font-medium">{money(displayedTotal)}</strong></div>
        <p className="mt-1 text-stone-600">Shipping calculated at checkout.</p>
      </div>
      <button disabled={!stock || !chosenSize || quantity > stock} className={`${button} w-full disabled:cursor-not-allowed disabled:bg-stone-500`} onClick={() => {
        if (!stock || quantity > stock || !chosenSize) return;
        const placementsSummary = [`${activeZoneLabel} · ${activeSizeLabel}`];
        const selection: DesignSelection = { id: design.id, name: design.name, artwork: design.artwork, product: product.type, colour: colour.name, material: product.material, placements: placementsSummary, breakdown: pricing?.breakdownLines };
        const key = `design-${design.designId}-${product.productId ?? product.type}-${colour.name}-${chosenSize}-${selectedZoneId}-${selectedSizeId}`;
        let image = design.artwork;
        try { image = document.querySelector<HTMLCanvasElement>('canvas[data-manoc-design][data-viewer-ready="true"]')?.toDataURL('image/webp', .82) || image; } catch { /* Keep the original artwork if canvas snapshots are unavailable. */ }
        const item: BagItem = {
          key,
          name: `${design.name} / ${liveProduct?.name ?? product.type}`,
          price: displayedUnitPrice,
          qty: quantity,
          size: chosenSize,
          color: `${colour.name} · ${design.name} (${activeZoneLabel})`,
          image,
          maxQty: stock,
          productId: product.productId,
          variantId: matchedVariant?.id,
          placements: selectedZoneId && selectedSizeId ? [{ designId: design.designId, printZoneId: selectedZoneId, printSizeId: selectedSizeId }] : undefined,
          design: selection,
        };
        setAdded(add(item));
      }}>{added ? 'Added to Cart' : `Add to Cart — ${money(displayedTotal)}`}<Icon name={added ? 'check' : 'bag'} /></button>
      {added && <a href="#cart" className="flex min-h-11 items-center justify-center gap-3 text-sm underline">View Cart <Icon name="arrow" /></a>}
      <p className="text-xs leading-6 text-stone-600">Ready-made MANOC design. Direct purchase — server-verified customization rules &amp; pricing.</p>
      <details className="border-t border-stone-200 pt-3"><summary className="min-h-11 cursor-pointer content-center text-sm font-medium">Care &amp; delivery</summary><p className="text-sm leading-7 text-stone-600">{product.type === 'T-shirt' ? 'Wash inside out at 30°C. Air dry; do not iron directly on the print.' : product.type === 'Mug' ? 'Hand wash with mild soap. Avoid abrasive cleaners.' : 'Spot clean with a damp cloth and air dry flat.'} Standard delivery ₹80, complimentary on standard items totalling ₹2,000+.</p></details>
      </div>
    </div></div>
    <section aria-labelledby="more-designs-heading" className="mt-16 border-t border-stone-200 pt-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h2 id="more-designs-heading" className="text-3xl tracking-tight">Another way to <span className="font-serif italic">express yourself.</span></h2><button onClick={browse} className="min-h-11 text-sm underline focus-visible:ring-2">View the full archive</button></div>
      <div className="grid gap-5 sm:grid-cols-3">{allDesigns.filter(d => d.id !== design.id).sort((a, b) => Number(b.category === design.category) - Number(a.category === design.category)).slice(0, 3).map(d => <a key={d.id} href={`#design-preview/${d.id}`} className="group min-w-0 focus-visible:ring-2">
        <div className="aspect-[4/3] bg-[#e8e5dd] p-6"><Photo src={d.artwork} alt={`${d.name} original graphic`} className="h-full w-full object-contain" /></div>
        <div className="flex min-h-11 items-center justify-between gap-3 pt-3"><h3 className="text-lg font-medium group-hover:underline">{d.name}</h3><Icon name="arrow" /></div>
        <p className="text-sm text-stone-600">{d.category} · From {d.products.length ? money(Math.min(...d.products.map(p => p.price))) : money(449)}</p>
      </a>)}</div>
    </section>
    </section>;
}
function ProductGallery({ product }: { product: Product }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [magnified, setMagnified] = useState(false);
  const primary = product.gallery[0] ?? productPhoto(product);
  const secondary = product.gallery[1] ?? primary;
  const views = [
    { title: product.badge === 'PRE-PRINTED' ? 'Printed studio view' : 'Full product', image: primary, crop: '' },
    { title: 'Alternate view', image: secondary, crop: product.gallery.length > 1 ? '' : 'scale-150' },
    { title: 'Texture crop', image: primary, crop: 'scale-[2.2] origin-[50%_65%]' },
  ];
  return <div className="min-w-0">
    <button onClick={() => { setZoom(true); setMagnified(false); }} aria-label={`Zoom ${product.name}: ${views[active].title}`} className="relative block aspect-[4/4.65] w-full overflow-hidden bg-[#eeede8] focus-visible:ring-2 focus-visible:ring-stone-600">
      <Photo key={views[active].title} src={views[active].image} alt={`${product.name} — ${views[active].title}`} className={`h-full w-full object-cover ${views[active].crop}`} />
      <span className="absolute bottom-4 right-4 flex min-h-11 items-center gap-2 bg-[#faf9f6] px-4 text-sm"><Icon name="search" />Zoom</span>
      {product.badge && <span className="absolute left-4 top-4 bg-[#faf9f6] px-3 py-2 text-xs">{product.badge}</span>}
    </button>
    <div className="mt-4 grid grid-cols-3 gap-3">{views.map((view, index) => <button key={view.title} onClick={() => setActive(index)} aria-label={`Show ${view.title}`} aria-pressed={active === index} className={`min-w-0 border p-1 focus-visible:ring-2 ${active === index ? 'border-stone-800' : 'border-stone-300'}`}><div className="aspect-[4/3] overflow-hidden bg-stone-200"><Photo src={view.image} alt="" className={`h-full w-full object-cover ${view.crop}`} /></div><span className="block px-1 py-2 text-xs">{index === 0 ? 'Full view' : view.title}</span></button>)}</div>
    <p className="mt-3 text-xs leading-6 text-stone-600">Featured colour shown. Detail thumbnails showcase stitching and fabric weave.</p>
    {zoom && <Modal title={`${product.name} — image zoom`} close={() => setZoom(false)}>
      <div className="mb-4 flex items-center justify-between gap-3 text-sm"><span>{views[active].title}</span><button aria-pressed={magnified} onClick={() => setMagnified(!magnified)} className="min-h-11 border border-stone-300 px-4 focus-visible:ring-2">{magnified ? 'Fit image' : 'Zoom 2×'}</button></div>
      <div tabIndex={0} aria-label="Zoomed image, scroll to explore" className="max-h-[60dvh] overflow-auto bg-stone-200 focus-visible:ring-2"><div className={`${magnified ? 'w-[200%]' : 'w-full'} overflow-hidden`}><Photo src={views[active].image} alt={`${product.name}, enlarged ${views[active].title}`} className={`h-auto w-full ${views[active].crop}`} /></div></div>
      <div className="mt-4 flex justify-between"><button className="min-h-11 px-3 text-sm underline" onClick={() => { setActive((active + 2) % 3); setMagnified(false); }}>Previous detail</button><button className="min-h-11 px-3 text-sm underline" onClick={() => { setActive((active + 1) % 3); setMagnified(false); }}>Next detail</button></div>
    </Modal>}
  </div>;
}
function ProductPurchase({
  product,
  onAdd,
  onAddConfigured,
  onCustomise,
}: {
  product: Product;
  onAdd: (price: number, size: string, colour: string, quantity: number, stock: number, variantId?: string) => void;
  onAddConfigured?: (item: BagItem) => void;
  onCustomise: () => void;
}) {
  const [defaultSel] = useState(() => findDefaultProductSelection(product));
  const [colour, setColour] = useState(defaultSel.colour);
  const [material, setMaterial] = useState(defaultSel.material);
  const [chosenSize, setChosenSize] = useState(defaultSel.size);
  const [quantity, setQuantity] = useState(1);

  // Workflow B: Predefined MANOC Design customization right on product detail
  const [showPredefined, setShowPredefined] = useState(false);
  const [compatibleDesigns, setCompatibleDesigns] = useState<ApiDesign[]>([]);
  const [zoneConfigs, setZoneConfigs] = useState<ApiPrintZoneConfig[]>([]);
  const [sizeConfigs, setSizeConfigs] = useState<ApiPrintSizeConfig[]>([]);
  const [selectedDesignId, setSelectedDesignId] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [selectedSizeId, setSelectedSizeId] = useState('');
  const [serverPrice, setServerPrice] = useState<PricingCalculationResult | null>(null);

  useEffect(() => {
    if (!showPredefined || !product.allowPredefinedDesigns) return;
    let active = true;
    Promise.all([
      fetchCompatibleDesigns(product.id),
      fetchCustomizationConfig(product.id),
    ])
      .then(([designs, cfg]) => {
        if (!active) return;
        setCompatibleDesigns(designs);
        setZoneConfigs(cfg.printZones);
        setSizeConfigs(cfg.printSizes);
        if (designs.length && !selectedDesignId) setSelectedDesignId(designs[0].id);
        if (cfg.printZones.length && !selectedZoneId) setSelectedZoneId(cfg.printZones[0].printZoneId);
        if (cfg.printSizes.length && !selectedSizeId) setSelectedSizeId(cfg.printSizes[0].printSizeId);
      })
      .catch(() => {
        if (active) setCompatibleDesigns([]);
      });
    return () => {
      active = false;
    };
  }, [showPredefined, product.id, product.allowPredefinedDesigns]);

  const colourName = product.colorNames[colour] ?? 'Original';
  const materialObj = product.materials[material] ?? { name: 'Standard finish', extra: 0 };
  const matchedVariant = chosenSize
    ? findMatchingVariant(product, colourName, materialObj.name, chosenSize)
    : undefined;

  const baseFallbackPrice = matchedVariant?.price ?? (product.price + materialObj.extra);
  const stock = variantStock(product, colour, material, chosenSize);
  const anyStock = (c: number, m: number) => product.sizes.some(s => variantStock(product, c, m, s) > 0);
  function choose(c: number, m: number) {
    setColour(c); setMaterial(m); setQuantity(1);
    if (!chosenSize || !variantStock(product, c, m, chosenSize)) {
      setChosenSize(pickAvailableSize(product.sizes, (s) => variantStock(product, c, m, s) > 0));
    }
  }

  useEffect(() => {
    const ctrl = new AbortController();
    const useDesign = showPredefined && selectedDesignId && selectedZoneId && selectedSizeId;
    calculateServerPrice({
      productId: product.id,
      variantId: matchedVariant?.id,
      quantity,
      ...(useDesign
        ? {
            mode: 'PREDEFINED_DESIGN' as const,
            validateCompatibility: true,
            placements: [
              {
                designId: selectedDesignId,
                printZoneId: selectedZoneId,
                printSizeId: selectedSizeId,
              },
            ],
          }
        : {}),
    })
      .then((res) => {
        if (!ctrl.signal.aborted) setServerPrice(res);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setServerPrice(null);
      });
    return () => ctrl.abort();
  }, [product.id, matchedVariant?.id, quantity, showPredefined, selectedDesignId, selectedZoneId, selectedSizeId]);

  const unitPrice = serverPrice?.unitPrice ?? baseFallbackPrice;
  const totalPrice = serverPrice?.lineTotal ?? unitPrice * quantity;
  const activeDesign = compatibleDesigns.find((d) => d.id === selectedDesignId);
  const activeZone = zoneConfigs.find((z) => z.printZoneId === selectedZoneId);
  const filteredSizesForZone = sizeConfigs.filter(
    (ps) =>
      (ps.printZoneId === null || ps.printZoneId === selectedZoneId) &&
      (!activeDesign?.compatibleSizes?.length ||
        activeDesign.compatibleSizes.some((cs) => cs.id === ps.printSizeId)),
  );
  const activePrintSize = sizeConfigs.find((s) => s.printSizeId === selectedSizeId);

  const optionClass = 'min-h-11 border px-3 text-sm focus-visible:ring-2 focus-visible:ring-stone-600 disabled:cursor-not-allowed disabled:border-dashed disabled:bg-stone-100 disabled:text-stone-600 disabled:line-through';
  return <div className="space-y-6">
    <div className="flex flex-wrap items-baseline justify-between gap-3"><p aria-live="polite" className="text-2xl">{money(unitPrice)}<span className="ml-2 text-sm text-stone-600">per piece</span></p><span className="text-xs tracking-wide">DESIGN: {(showPredefined && activeDesign ? activeDesign.name : product.design).toUpperCase()}</span></div>
    <p className="text-sm leading-7 text-stone-600">{product.description}</p>
    <fieldset><legend className="mb-3 text-sm">Colour — <span className="font-medium">{colourName}</span></legend><div className="flex flex-wrap gap-2">{product.colors.map((c, index) => <button key={`${c}-${index}`} disabled={!anyStock(index, material)} onClick={() => choose(index, material)} aria-pressed={colour === index} className={`${optionClass} flex items-center gap-2 ${colour === index ? 'border-stone-800 ring-1 ring-stone-800' : 'border-stone-300'}`}><span className="h-4 w-4 shrink-0 rounded-full border border-black/15" style={{ background: c }} />{product.colorNames[index]}</button>)}</div></fieldset>
    <fieldset><legend className="mb-3 text-sm">Material</legend><div className="flex flex-wrap gap-2">{product.materials.map((m, index) => <button key={m.name} disabled={!anyStock(colour, index)} aria-pressed={material === index} onClick={() => choose(colour, index)} className={`${optionClass} ${material === index ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300'}`}>{m.name}{m.extra > 0 ? ` (+${money(m.extra)})` : ''}</button>)}</div></fieldset>
    <fieldset><legend className="mb-3 text-sm">Size</legend><div className="flex flex-wrap gap-2">{product.sizes.map(s => <button key={s} disabled={!variantStock(product, colour, material, s)} aria-pressed={chosenSize === s} onClick={() => { setChosenSize(s); setQuantity(1); }} className={`${optionClass} min-w-11 ${chosenSize === s ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300'}`}>{s}</button>)}</div><p className="mt-2 text-xs text-stone-600">Crossed-out options are unavailable for this configuration.</p></fieldset>

    {product.allowPredefinedDesigns && (
      <div className="border border-stone-300 bg-[#f1f0ea] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs tracking-widest text-stone-600">PREDEFINED PRINT OPTION</p>
            <p className="mt-1 text-sm font-medium">Apply a MANOC Original Design</p>
          </div>
          <button
            type="button"
            aria-pressed={showPredefined}
            onClick={() => setShowPredefined((v) => !v)}
            className={`min-h-10 border px-3 text-xs font-medium ${showPredefined ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-400 bg-white'}`}
          >
            {showPredefined ? 'Remove design' : 'Add MANOC design'}
          </button>
        </div>

        {showPredefined && (
          <div className="mt-4 space-y-4 border-t border-stone-300 pt-4">
            {compatibleDesigns.length === 0 ? (
              <p className="text-xs text-stone-600">Loading compatible MANOC designs…</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {compatibleDesigns.map((d) => (
                    <button
                      type="button"
                      key={d.id}
                      onClick={() => setSelectedDesignId(d.id)}
                      className={`border p-2 text-left text-xs ${selectedDesignId === d.id ? 'border-stone-800 bg-white ring-1 ring-stone-800' : 'border-stone-300 bg-[#faf9f6]'}`}
                    >
                      {d.artworkUrl && <img src={d.artworkUrl} alt={d.name} className="mb-1 h-12 w-full object-contain" />}
                      <p className="truncate font-medium">{d.name}</p>
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">Print zone
                    <select value={selectedZoneId} onChange={(e) => setSelectedZoneId(e.target.value)} className={fieldStyle}>
                      {zoneConfigs.map((pz) => (
                        <option key={pz.printZoneId} value={pz.printZoneId}>{pz.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs">Print size
                    <select value={selectedSizeId} onChange={(e) => setSelectedSizeId(e.target.value)} className={fieldStyle}>
                      {(filteredSizesForZone.length ? filteredSizesForZone : sizeConfigs).map((ps) => (
                        <option key={ps.printSizeId} value={ps.printSizeId}>{ps.name}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    )}

    {serverPrice && serverPrice.breakdownLines.length > 1 && (
      <div className="border-y border-stone-200 py-3 text-xs text-stone-600 space-y-1">
        {serverPrice.breakdownLines.map((line, i) => (
          <div key={`${line.label}-${i}`} className="flex justify-between">
            <span>{line.label}</span>
            <span>{line.type === 'BASE' ? money(line.amount) : `${line.isDiscount ? '−' : '+'}${money(line.amount)}`}</span>
          </div>
        ))}
      </div>
    )}

    <div className="flex flex-wrap items-center justify-between gap-4"><label className="text-sm">Quantity<div className="mt-2 flex w-fit items-center border border-stone-300"><button aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(q => q - 1)} className="flex h-11 w-11 items-center justify-center disabled:text-stone-500 focus-visible:ring-2" type="button"><Icon name="minus" /></button><input aria-label="Product quantity" type="number" min={1} max={stock || 1} value={quantity} onChange={e => setQuantity(Math.max(1, Math.min(stock || 1, Math.floor(Number(e.target.value)) || 1)))} className="h-11 w-14 bg-transparent text-center text-sm focus-visible:ring-2" /><button aria-label="Increase quantity" disabled={!stock || quantity >= stock} onClick={() => setQuantity(q => q + 1)} className="flex h-11 w-11 items-center justify-center disabled:text-stone-500 focus-visible:ring-2" type="button"><Icon name="plus" /></button></div></label><p aria-live="polite" className="text-sm text-stone-600">{!product.inStock ? 'Currently out of stock' : !chosenSize ? 'Choose a size to see stock' : stock ? `${stock} available` : 'Combination unavailable'}</p></div>
    <button disabled={!stock || !chosenSize || quantity > stock} className={`${button} w-full disabled:cursor-not-allowed disabled:bg-stone-500`} onClick={() => {
      if (!stock || !chosenSize || quantity > stock) return;
      if (showPredefined && activeDesign && onAddConfigured) {
        const placementLabel = `${activeZone?.name ?? 'Front'} · ${activePrintSize?.name ?? 'Standard'}`;
        onAddConfigured({
          key: `prod-design-${product.id}-${matchedVariant?.id ?? chosenSize}-${activeDesign.id}-${selectedZoneId}-${selectedSizeId}`,
          name: `${product.name} + ${activeDesign.name}`,
          price: unitPrice,
          qty: quantity,
          size: chosenSize,
          color: `${colourName} · ${materialObj.name} · ${activeDesign.name}`,
          image: productPhoto(product, 500),
          maxQty: stock,
          productId: product.id,
          variantId: matchedVariant?.id,
          placements: selectedZoneId && selectedSizeId ? [{ designId: activeDesign.id, printZoneId: selectedZoneId, printSizeId: selectedSizeId }] : undefined,
          design: {
            id: activeDesign.slug,
            name: activeDesign.name,
            artwork: activeDesign.artworkUrl || '',
            product: product.name,
            colour: colourName,
            material: materialObj.name,
            placements: [placementLabel],
            breakdown: serverPrice?.breakdownLines,
          },
        });
      } else {
        onAdd(unitPrice, chosenSize, `${colourName} · ${materialObj.name} · ${product.design}`, quantity, stock, matchedVariant?.id);
      }
    }}>Add to Cart — {money(totalPrice)}<Icon name="bag" /></button>
    {product.allowCustomerUploads && <button onClick={onCustomise} className="flex min-h-12 w-full items-center justify-center gap-3 border border-stone-800 px-4 text-sm hover:bg-stone-100 focus-visible:ring-2">Upload Your Own Artwork <Icon name="arrow" /></button>}
    <p className="text-xs leading-6 text-stone-600">Pricing calculated live with active rules &amp; bulk quantity tiers.</p>
  </div>;
}

type Filters = { price: string; size: string; colour: string; stock: boolean };
const emptyFilters: Filters = { price: 'Any price', size: 'Any size', colour: 'Any colour', stock: false };
const displayCategory = (cat: string) => cat === 'All' ? 'All Products' : cat === 'Mouse pads' ? 'Mouse Pads' : cat;
function FilterPanel({ productList, categoryTabs, category, changeCategory, filters, change, reset }: { productList: Product[]; categoryTabs: string[]; category: string; changeCategory: (c: string) => void; filters: Filters; change: (f: Filters) => void; reset: () => void }) {
  const options = [
    { key: 'price' as const, title: 'Price range', values: ['Any price', 'Under ₹700', '₹700–₹1,200', 'Over ₹1,200'] },
    ...(['All', 'T-shirts', 'Pants'].includes(category) ? [{ key: 'size' as const, title: 'Clothing size', values: ['Any size', 'XS', 'S', 'M', 'L', 'XL', 'XXL'] }] : []),
    { key: 'colour' as const, title: 'Colour', values: ['Any colour', 'Black', 'White', 'Sand', 'Olive'] },
  ];
  return <div className="space-y-7 text-sm">
    <div className="flex items-center justify-between"><h3 className="font-medium">Refine your everyday</h3><button onClick={reset} className="min-h-11 underline underline-offset-4">Reset</button></div>
    <fieldset className="border-t border-stone-200 pt-5"><legend className="font-medium">Category</legend><div className="mt-2">{categoryTabs.map(cat => <label key={cat} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="radio" name="category-filter" checked={cat === category} onChange={() => changeCategory(cat)} className="h-4 w-4 accent-stone-800" />{displayCategory(cat)}<span className="ml-auto text-xs text-stone-600">{productList.filter(p => cat === 'All' || p.category === cat).length}</span></label>)}</div></fieldset>
    {options.map(option => <label key={option.key} className="block border-t border-stone-200 pt-5 font-medium">{option.title}<select value={filters[option.key]} onChange={e => change({ ...filters, [option.key]: e.target.value })} className="mt-3 min-h-12 w-full border border-stone-300 bg-transparent px-3 font-normal focus-visible:ring-2 focus-visible:ring-stone-600">{option.values.map(v => <option key={v}>{v}</option>)}</select></label>)}
    <fieldset className="border-t border-stone-200 pt-5"><legend className="font-medium">Availability</legend><label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={filters.stock} onChange={e => change({ ...filters, stock: e.target.checked })} className="h-4 w-4 accent-stone-800" />In stock only</label></fieldset>
    <p className="text-xs leading-6 text-stone-600">Live collection synced with MANOC Admin &amp; Pricing Engine.</p>
  </div>;
}
function Modal({ title, children, close, drawer = false }: { title: string; children: React.ReactNode; close: () => void; drawer?: boolean }) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'Tab') {
        const all = ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,a[href],[tabindex="0"]');
        if (!all?.length) return;
        const first = all[0], last = all[all.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return <div className={`fixed inset-0 z-50 flex bg-black/40 ${drawer ? 'justify-end' : 'items-center justify-center p-4'}`} onClick={close}>
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`${drawer ? 'h-dvh max-w-sm' : 'max-h-[90dvh] max-w-xl'} w-full overflow-y-auto bg-[#faf9f6] p-6 outline-none md:p-9`} onClick={e => e.stopPropagation()}>
      <div className="mb-7 flex items-center justify-between gap-4"><h2 id={titleId} className="text-2xl font-medium tracking-tight">{title}</h2><button aria-label="Close dialog" className="flex min-h-11 min-w-11 items-center justify-center" onClick={close}><Icon name="close" /></button></div>{children}
    </div>
  </div>;
}

function StorefrontApp() {
  const { user: authUser, loading: authLoading } = useCustomerAuth();
  const returnAfterAuthRef = useRef<Page | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [apiDesigns, setApiDesigns] = useState<ApiDesign[]>([]);
  const [apiCategories, setApiCategories] = useState<ApiCategory[]>([]);
  const [publicSettings, setPublicSettings] = useState<PublicSettings | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  async function loadCatalog() {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      const [settingsRes, prodRes, designsRes, categoriesRes] = await Promise.all([
        fetchPublicSettings().catch(() => null),
        fetchProducts({ limit: 50 }),
        fetchDesigns(),
        fetchCategories().catch(() => []),
      ]);
      if (settingsRes) setPublicSettings(settingsRes);
      setCatalogProducts(prodRes.items.map(mapApiProductCardToUiProduct));
      setApiDesigns(designsRes);
      setApiCategories(categoriesRes);
    } catch (err) {
      setCatalogError(
        err instanceof ApiError
          ? err.message
          : 'Unable to reach MANOC backend API. Please ensure the backend server is running.',
      );
    } finally {
      setCatalogLoading(false);
    }
  }

  useEffect(() => {
    void loadCatalog();
  }, []);

  const shippingCfg = publicSettings?.shipping ?? defaultShippingConfig;
  const homepageCfg = {
    announcementText:
      publicSettings?.homepage?.announcementText || 'Made for everyday. Made to be yours.',
    announcementRightText:
      publicSettings?.homepage?.announcementRightText ??
      `Free shipping on orders ${money(shippingCfg.freeShippingThreshold)}+`,
    heroEyebrow: publicSettings?.homepage?.heroEyebrow || 'THE EVERYDAY COLLECTION',
    heroHeadingLine1: publicSettings?.homepage?.heroHeadingLine1 || 'Everyday pieces.',
    heroHeadingItalic: publicSettings?.homepage?.heroHeadingItalic || 'Uniquely you.',
    heroSubtitle:
      publicSettings?.homepage?.heroSubtitle ||
      'Original fashion. Personal prints. Discover your next favourite tee, or bring your own artwork to life.',
    heroCtaLabel: publicSettings?.homepage?.heroCtaLabel || 'Shop Collection',
    heroImageUrl: publicSettings?.homepage?.heroImageUrl || '/images/manoc-printed-campaign.png',
    heroBadgeText: publicSettings?.homepage?.heroBadgeText || 'WEAR YOUR POINT OF VIEW.',
  };
  const defaultCategoryCaptions: Record<string, string> = {
    'T-shirts': 'Your new daily uniform',
    Pants: 'Room to move. Made to live in.',
    'Mouse pads': 'A little personality for your desk',
    Mugs: 'Make your morning a little more you',
  };
  const storefrontCategories = apiCategories.length
    ? apiCategories.map((cat) => {
        const filterName = normalizeCategoryLabel(cat.name);
        return {
          key: cat.id,
          label: cat.name === 'Mouse pads' ? 'Mouse Pads' : cat.name,
          filterName,
          caption:
            cat.description?.trim() ||
            defaultCategoryCaptions[filterName] ||
            `Explore MANOC ${cat.name.toLowerCase()}`,
          image:
            cat.imageAsset?.publicUrl ||
            catalogProducts.find((p) => p.category === filterName)?.imageUrl ||
            '',
        };
      })
    : [
        {
          key: 't-shirts',
          label: 'T-shirts',
          filterName: 'T-shirts',
          caption: defaultCategoryCaptions['T-shirts'],
          image: catalogProducts.find((p) => p.category === 'T-shirts')?.imageUrl ?? '',
        },
        {
          key: 'pants',
          label: 'Pants',
          filterName: 'Pants',
          caption: defaultCategoryCaptions.Pants,
          image: catalogProducts.find((p) => p.category === 'Pants')?.imageUrl ?? '',
        },
        {
          key: 'mouse-pads',
          label: 'Mouse Pads',
          filterName: 'Mouse pads',
          caption: defaultCategoryCaptions['Mouse pads'],
          image: catalogProducts.find((p) => p.category === 'Mouse pads')?.imageUrl ?? '',
        },
        {
          key: 'mugs',
          label: 'Mugs',
          filterName: 'Mugs',
          caption: defaultCategoryCaptions.Mugs,
          image: catalogProducts.find((p) => p.category === 'Mugs')?.imageUrl ?? '',
        },
      ];
  const categoryTabs = apiCategories.length
    ? ['All', ...Array.from(new Set(apiCategories.map((cat) => normalizeCategoryLabel(cat.name))))]
    : categories;
  const readyDesigns = buildReadyDesigns(apiDesigns, catalogProducts);

  const [page, setPage] = useState<Page>('Home');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('Popularity');
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [detail, setDetail] = useState<Product | null>(null);
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<'search' | 'bag' | 'account' | 'info' | 'bulk' | null>(null);
  const [enquiry, setEnquiry] = useState({ name: '', email: '', product: 'T-shirts', quantity: '25', details: '' });
  const [enquirySaved, setEnquirySaved] = useState(false);
  const [info, setInfo] = useState({ title: '', text: '' });
  const [selected, setSelected] = useState<Product | null>(null);
  const [, setSize] = useState('M');
  const [, setColorIndex] = useState(0);
  const [customContext, setCustomContext] = useState('');
  const [notice, setNotice] = useState('');
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [routeRef, setRouteRef] = useState('');
  const [designProduct, setDesignProduct] = useState('');
  const [trade, setTrade] = useState<{ enquiries: CustomEnquiry[]; orders: Order[] }>(() => localRead('manoc-commerce', { enquiries: [], orders: [] }));
  const [customer, setCustomer] = useState<Customer>(() => localRead('manoc-customer', blankCustomer));
  const [cartWarnings, setCartWarnings] = useState<string[]>([]);
  const [serverOrders, setServerOrders] = useState<Order[]>([]);
  const [serverEnquiries, setServerEnquiries] = useState<CustomerEnquirySummary[]>([]);
  const [pendingCustomCheckout, setPendingCustomCheckout] = useState<{
    detail: CustomerEnquiryDetail;
    quote: CustomerQuotation;
  } | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [activeServerOrder, setActiveServerOrder] = useState<Order | null>(null);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [cancelingOrder, setCancelingOrder] = useState(false);
  const checkoutIdemKeyRef = useRef<string>(crypto.randomUUID());
  const syncedUserIdRef = useRef<string | null>(null);

  const placing = useRef(false);
  const unread = trade.enquiries.filter(e => e.unread).length;

  async function hydrateProduct(slug: string): Promise<Product | null> {
    try {
      const apiDetail = await fetchProductBySlug(slug);
      const mapped = mapApiProductDetailToUiProduct(apiDetail);
      setCatalogProducts((prev) => prev.map((p) => (p.slug === slug ? mapped : p)));
      return mapped;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    const sync = () => {
      const parts = window.location.hash.slice(1).split('/');
      setRouteRef(parts[1] || '');
      setDesignProduct(parts[0] === 'design-preview' ? parts[2] || '' : '');
      if (parts[0] === 'product' && parts[1]) {
        const product = catalogProducts.find(p => p.slug === parts[1]);
        if (product) {
          setDetail(product);
          setPage('Product');
          setSize(product.sizes[0]);
          setColorIndex(0);
          if (!product.detailedLoaded) {
            void hydrateProduct(product.slug).then((full) => {
              if (full) setDetail(full);
            });
          }
        } else {
          void hydrateProduct(parts[1]).then((full) => {
            if (full) {
              setDetail(full);
              setPage('Product');
              setSize(full.sizes[0]);
            } else if (!catalogLoading) {
              setDetail(null);
              setPage('Shop');
            }
          });
        }
      } else if (parts[0] === 'shop') {
        setDetail(null); setPage('Shop');
        setCategory(categories.find(c => c.toLowerCase().replace(/ /g, '-') === parts[1]) || 'All');
      } else {
        const next = (['Home', 'Categories', 'Customise Your Design', 'About', 'Cart', 'Checkout', 'Custom Order', 'My Enquiries', 'My Orders', 'Order Confirmation', 'Enquiry Confirmation', 'Login', 'Sign Up', 'Forgot Password', 'Reset Password', 'Profile', 'Addresses', 'Account Settings', 'Bulk Orders', 'Contact', 'Explore Designs', 'Design Preview', ...policyPages] as Page[]).find(p => p.toLowerCase().replace(/ /g, '-') === parts[0]);
        setPage(next || 'Home'); setDetail(null);
      }
    };
    sync(); window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [catalogProducts.length, catalogLoading]);
  useEffect(() => {
    document.title = `MANOC — ${page === 'Home' ? 'Everyday pieces. Uniquely you.' : page}`;
    const frame = requestAnimationFrame(() => { const heading = Array.from(document.querySelectorAll<HTMLElement>('main h1')).find(h => h.getClientRects().length > 0); heading?.setAttribute('tabindex', '-1'); heading?.focus({ preventScroll: true }); if (page === 'Contact' && routeRef === 'whatsapp') document.getElementById('whatsapp')?.scrollIntoView({ block: 'center' }); });
    return () => cancelAnimationFrame(frame);
  }, [page, routeRef]);
  const [bag, setBag] = useState<BagItem[]>(() => { try { return JSON.parse(localStorage.getItem('manoc-bag') || '[]'); } catch { return []; } });
  const purchaseBag = bag.filter(item => !item.custom);
  useEffect(() => {
    checkoutIdemKeyRef.current = crypto.randomUUID();
    if (!authUser) {
      try { localWrite('manoc-bag', bag); } catch { setNotice('Browser storage is unavailable or full. Cart changes may not survive a refresh.'); }
    }
  }, [bag, authUser]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 3500); return () => clearTimeout(timer); }, [notice]);
  const count = purchaseBag.reduce((total, item) => total + item.qty, 0);

  async function refreshOrdersList() {
    if (!authUser) return;
    setOrdersLoading(true);
    try {
      const res = await fetchMyOrders({ limit: 50 });
      setServerOrders(res.items.map(mapServerOrderToUiOrder));
    } catch {
      // keep existing state on transient failure
    } finally {
      setOrdersLoading(false);
    }
  }

  // Synchronize user profile, saved DB addresses, server cart (merging guest bag), and DB orders upon sign-in
  useEffect(() => {
    if (!authUser) {
      syncedUserIdRef.current = null;
      setServerOrders([]);
      setServerEnquiries([]);
      setPendingCustomCheckout(null);
      setCartWarnings([]);
      if (!authLoading && customer.signedIn) {
        saveCustomer(blankCustomer);
      }
      return;
    }

    if (syncedUserIdRef.current === authUser.id) return;
    syncedUserIdRef.current = authUser.id;

    let active = true;
    (async () => {
      try {
        const guestItems = localRead<BagItem[]>('manoc-bag', []).filter(
          (i) => !i.custom && !i.serverCartItemId && i.productId && i.variantId,
        );

        let syncedCart: ServerCart;
        if (guestItems.length > 0) {
          const payload: AddServerCartItemInput[] = guestItems.map((i) => ({
            productId: i.productId!,
            variantId: i.variantId!,
            quantity: i.qty,
            ...(i.placements?.length ? { placements: i.placements } : {}),
          }));
          syncedCart = await syncGuestCartToServer(payload);
          localStorage.removeItem('manoc-bag');
          if (active && syncedCart.skippedItems?.length) {
            setNotice(
              `${syncedCart.skippedItems.length} guest cart item(s) could not be merged due to availability.`,
            );
          }
        } else {
          syncedCart = await fetchServerCart();
        }

        const [addressesRes, ordersRes, enquiriesRes] = await Promise.all([
          fetchMyAddresses().catch(() => []),
          fetchMyOrders({ limit: 50 }).catch(() => ({ items: [] })),
          fetchMyEnquiries().catch(() => ({ items: [], meta: { total: 0 } })),
        ]);

        if (!active) return;

        const customOnly = bag.filter((i) => Boolean(i.custom));
        setBag([...mapServerCartToBagItems(syncedCart), ...customOnly]);
        setCartWarnings(syncedCart.warnings ?? []);

        const mappedAddresses = addressesRes.map((a) => mapSavedAddressToUi(a, authUser.email));
        const nextCustomer: Customer = {
          name: authUser.name,
          email: authUser.email,
          mobile: authUser.phone || '',
          signedIn: true,
          addresses: mappedAddresses,
          newsletter: authUser.newsletterOptIn ?? false,
          updates: authUser.updatesOptIn ?? true,
        };
        setCustomer(nextCustomer);
        localWrite('manoc-customer', nextCustomer);
        setServerOrders(ordersRes.items.map(mapServerOrderToUiOrder));
        setServerEnquiries(enquiriesRes.items);
      } catch {
        // Ignore transient sync error on initial session check
      }
    })();

    return () => {
      active = false;
    };
  }, [authUser, authLoading]);

  useEffect(() => {
    if (page !== 'Order Confirmation' || !routeRef || !authUser) {
      setActiveServerOrder(null);
      return;
    }
    let active = true;
    fetchOrderByNumber(routeRef)
      .then((so) => {
        if (active) setActiveServerOrder(mapServerOrderToUiOrder(so));
      })
      .catch(() => {
        if (active) setActiveServerOrder(null);
      });
    return () => {
      active = false;
    };
  }, [page, routeRef, authUser]);
  function openPage(next: Page, ref = '') {
    setPage(next); setRouteRef(ref); setDetail(null); setMenu(false); setDialog(null);
    window.location.hash = `${next.toLowerCase().replace(/ /g, '-')}${ref ? `/${ref}` : ''}`;
    window.scrollTo({ top: 0 });
  }
  function saveTrade(next: typeof trade) {
    try { localWrite('manoc-commerce', next); setTrade(next); return true; }
    catch { setNotice('Unable to save changes. Browser storage may be full or unavailable.'); return false; }
  }
  function saveCustomer(next: Customer) {
    try { localWrite('manoc-customer', next); setCustomer(next); return true; }
    catch { setNotice('Unable to save your profile. Browser storage may be full or unavailable.'); return false; }
  }
  function whatsapp() {
    const waNumber = publicSettings?.contact?.whatsapp || support.whatsapp;
    if (waNumber) window.open(`https://wa.me/${waNumber.replace(/\D/g, '')}`, '_blank', 'noopener,noreferrer');
    else { openPage('Contact', 'whatsapp'); setNotice('WhatsApp is not connected yet. Please use the contact form.'); }
  }
  async function refreshServerEnquiries() {
    if (!authUser) return;
    try {
      const res = await fetchMyEnquiries();
      setServerEnquiries(res.items);
    } catch {
      // Ignore silent refresh error
    }
  }
  async function placeQuotedOrder(
    address: Address,
    checkoutOpts?: { selectedAddressId?: string; saveAddress?: boolean },
  ) {
    if (placing.current || !authUser || !pendingCustomCheckout) return;
    placing.current = true;
    setCheckoutSubmitting(true);
    setCheckoutError('');
    try {
      let resolvedAddressId = checkoutOpts?.selectedAddressId;
      if (!resolvedAddressId && checkoutOpts?.saveAddress) {
        try {
          const createdAddr = await createMyAddress({
            label: 'Home',
            fullName: address.name,
            phone: address.mobile,
            email: address.email,
            addressLine1: address.address,
            landmark: address.landmark || undefined,
            city: address.city,
            state: address.state,
            postalCode: address.pin,
            ...(typeof address.latitude === 'number' ? { latitude: address.latitude } : {}),
            ...(typeof address.longitude === 'number' ? { longitude: address.longitude } : {}),
            ...(address.placeId ? { placeId: address.placeId } : {}),
            ...(address.formattedAddress ? { formattedAddress: address.formattedAddress } : {}),
          });
          resolvedAddressId = createdAddr.id;
          const uiAddr = mapSavedAddressToUi(createdAddr, authUser.email);
          setCustomer((prev) => ({ ...prev, addresses: [...prev.addresses, uiAddr] }));
        } catch {
          // Fall back to inline address snapshot
        }
      }

      const res = await convertQuotationToOrderOnServer(
        pendingCustomCheckout.quote.id,
        {
          ...(resolvedAddressId
            ? {
                addressId: resolvedAddressId,
                ...(typeof address.latitude === 'number' && typeof address.longitude === 'number'
                  ? {
                      latitude: address.latitude,
                      longitude: address.longitude,
                      placeId: address.placeId ?? undefined,
                    }
                  : {}),
              }
            : {
                address: {
                  fullName: address.name,
                  phone: address.mobile,
                  email: address.email,
                  addressLine1: address.address,
                  landmark: address.landmark || undefined,
                  city: address.city,
                  state: address.state,
                  postalCode: address.pin,
                  country: 'India',
                  ...(typeof address.latitude === 'number' ? { latitude: address.latitude } : {}),
                  ...(typeof address.longitude === 'number' ? { longitude: address.longitude } : {}),
                  ...(address.placeId ? { placeId: address.placeId } : {}),
                  ...(address.formattedAddress ? { formattedAddress: address.formattedAddress } : {}),
                },
              }),
          paymentMethod: 'COD',
        },
        checkoutIdemKeyRef.current,
      );

      checkoutIdemKeyRef.current = crypto.randomUUID();
      const uiOrder = mapServerOrderToUiOrder(res.order);
      setActiveServerOrder(uiOrder);
      setServerOrders((prev) => [uiOrder, ...prev.filter((o) => o.reference !== uiOrder.reference)]);
      setPendingCustomCheckout(null);
      await refreshServerEnquiries();
      openPage('Order Confirmation', res.order.orderNumber);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to convert accepted quotation to a COD order.';
      setCheckoutError(msg);
      setNotice(msg);
    } finally {
      setCheckoutSubmitting(false);
      placing.current = false;
    }
  }
  async function submitCustom(entry: CustomEnquiry) {
    const artwork = entry.artwork.map(a => ({ ...a, id: `${entry.reference}-${a.id}` }));
    await Promise.all(artwork.map(a => artworkStore('put', a.id, a.data)));
    const zones = Object.fromEntries(Object.entries(entry.zones).map(([name, zone]) => [name, { ...zone, art: `${entry.reference}-${zone.art}` }]));
    const stored = { ...entry, zones, artwork: artwork.map(a => ({ ...a, data: '' })) };
    const next = { ...trade, enquiries: [stored, ...trade.enquiries] };
    localWrite('manoc-commerce', next); setTrade(next); openPage('Enquiry Confirmation', entry.reference);
  }
  function openEnquiry(ref: string) {
    const entry = trade.enquiries.find(e => e.reference === ref);
    if (entry?.unread) saveTrade({ ...trade, enquiries: trade.enquiries.map(e => e.reference === ref ? { ...e, unread: false } : e) });
    openPage('My Enquiries', ref);
  }
  function quotedCheckout(entry: CustomEnquiry) {
    if (entry.status !== 'Accepted' || !entry.quote || entry.orderRef) return;
    openPage('Custom Order', entry.reference);
  }
  function quotedItem(entry: CustomEnquiry): BagItem {
    return { key: `quote-${entry.reference}`, name: entry.product, image: entry.image, price: quoteSubtotal(entry) / entry.total, qty: entry.total, size: 'Mixed sizes', color: `${entry.colour} · ${entry.material} · Customer artwork`, custom: structuredClone(entry) };
  }
  async function placeOrder(
    address: Address,
    customRefOrOptions?: string | { selectedAddressId?: string; saveAddress?: boolean },
  ) {
    if (placing.current) return;
    const customRef = typeof customRefOrOptions === 'string' ? customRefOrOptions : undefined;
    const checkoutOpts = typeof customRefOrOptions === 'object' ? customRefOrOptions : undefined;

    const accepted = customRef ? trade.enquiries.find(e => e.reference === customRef) : undefined;
    if (customRef && (!accepted || accepted.status !== 'Accepted' || !accepted.quote || accepted.orderRef || accepted.total <= 0)) {
      setNotice('Accept an eligible quotation in My Enquiries before placing a custom order.'); return;
    }

    if (!customRef && authUser) {
      if (!purchaseBag.length) return;
      placing.current = true;
      setCheckoutSubmitting(true);
      setCheckoutError('');
      try {
        let resolvedAddressId = checkoutOpts?.selectedAddressId;
        if (!resolvedAddressId && checkoutOpts?.saveAddress) {
          try {
            const createdAddr = await createMyAddress({
              label: 'Home',
              fullName: address.name,
              phone: address.mobile,
              email: address.email,
              addressLine1: address.address,
              landmark: address.landmark || undefined,
              city: address.city,
              state: address.state,
              postalCode: address.pin,
              ...(typeof address.latitude === 'number' ? { latitude: address.latitude } : {}),
              ...(typeof address.longitude === 'number' ? { longitude: address.longitude } : {}),
              ...(address.placeId ? { placeId: address.placeId } : {}),
              ...(address.formattedAddress ? { formattedAddress: address.formattedAddress } : {}),
            });
            resolvedAddressId = createdAddr.id;
            const uiAddr = mapSavedAddressToUi(createdAddr, authUser.email);
            setCustomer((prev) => ({ ...prev, addresses: [...prev.addresses, uiAddr] }));
          } catch {
            // Fall back to inline address snapshot if address save fails
          }
        }

        const created = await placeCodOrderOnServer(
          {
            ...(resolvedAddressId
              ? {
                  addressId: resolvedAddressId,
                  ...(typeof address.latitude === 'number' && typeof address.longitude === 'number'
                    ? {
                        latitude: address.latitude,
                        longitude: address.longitude,
                        placeId: address.placeId ?? undefined,
                      }
                    : {}),
                }
              : {
                  address: {
                    fullName: address.name,
                    phone: address.mobile,
                    email: address.email,
                    addressLine1: address.address,
                    landmark: address.landmark || undefined,
                    city: address.city,
                    state: address.state,
                    postalCode: address.pin,
                    country: 'India',
                    ...(typeof address.latitude === 'number' ? { latitude: address.latitude } : {}),
                    ...(typeof address.longitude === 'number' ? { longitude: address.longitude } : {}),
                    ...(address.placeId ? { placeId: address.placeId } : {}),
                    ...(address.formattedAddress ? { formattedAddress: address.formattedAddress } : {}),
                  },
                }),
            paymentMethod: 'COD',
          },
          checkoutIdemKeyRef.current,
        );

        checkoutIdemKeyRef.current = crypto.randomUUID();
        const uiOrder = mapServerOrderToUiOrder(created);
        setActiveServerOrder(uiOrder);
        setServerOrders((prev) => [uiOrder, ...prev.filter((o) => o.reference !== uiOrder.reference)]);
        setBag((old) => old.filter((item) => Boolean(item.custom)));
        setCartWarnings([]);
        localStorage.removeItem('manoc-checkout-draft');
        openPage('Order Confirmation', created.orderNumber);
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Unable to place COD order. Please review your details.';
        setCheckoutError(msg);
        setNotice(msg);
      } finally {
        setCheckoutSubmitting(false);
        placing.current = false;
      }
      return;
    }

    const items = accepted ? [quotedItem(accepted)] : purchaseBag;
    if (!items.length || (!customRef && items.some(item => item.custom))) return;
    placing.current = true;
    const createdAt = new Date().toISOString();
    const order: Order = { reference: uid('MNC'), createdAt, items: structuredClone(items), address, ...cartTotals(items, shippingCfg), stage: 0, updates: [{ stage: 0, at: createdAt }] };
    const refs = new Set(items.flatMap(item => item.custom ? [item.custom.reference] : []));
    const next = { orders: [order, ...trade.orders], enquiries: trade.enquiries.map(e => refs.has(e.reference) ? { ...e, orderRef: order.reference } : e) };
    try {
      localWrite('manoc-commerce', next); setTrade(next);
      setBag(old => old.filter(item => accepted ? item.custom?.reference !== accepted.reference : Boolean(item.custom)));
      localStorage.removeItem('manoc-checkout-draft'); openPage('Order Confirmation', order.reference);
    } catch { setNotice('Your order could not be saved. Please check browser storage and try again.'); }
    finally { placing.current = false; }
  }
  const shownOrder =
    activeServerOrder ??
    serverOrders.find((o) => o.reference === routeRef) ??
    trade.orders.find((order) => order.reference === routeRef);
  const displayedOrders = authUser ? serverOrders : trade.orders;

  async function handleCancelOrder(orderId: string, reason: string) {
    setCancelingOrder(true);
    try {
      const updated = await cancelCustomerOrder(orderId, reason);
      const mapped = mapServerOrderToUiOrder(updated);
      setActiveServerOrder(mapped);
      setServerOrders((prev) => prev.map((o) => (o.id === mapped.id ? mapped : o)));
      setNotice('Order cancelled and reserved stock released.');
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Unable to cancel this order.');
    } finally {
      setCancelingOrder(false);
    }
  }
  const shownEnquiry = trade.enquiries.find(e => e.reference === routeRef);
  function navigate(next: Page, cat = 'All') {
    setPage(next); setDetail(null); setCategory(cat); setQuery(''); setFilters(emptyFilters); setMenu(false);
    window.location.hash = next === 'Shop' ? `shop/${cat.toLowerCase().replace(/ /g, '-')}` : next.toLowerCase().replace(/ /g, '-');
    window.scrollTo({ top: 0 });
  }
  function changeCategory(cat: string) { setCategory(cat); setFilters(f => ({ ...f, size: 'Any size' })); window.location.hash = `shop/${cat.toLowerCase().replace(/ /g, '-')}`; }
  function viewProduct(product: Product) {
    setSelected(null); setDialog(null); setDetail(product); setPage('Product'); setColorIndex(0); setSize(product.sizes[0]);
    window.location.hash = `product/${product.slug}`;
    window.scrollTo({ top: 0 });
    if (!product.detailedLoaded) {
      void hydrateProduct(product.slug).then((full) => {
        if (full) setDetail(full);
      });
    }
  }
  function openQuickView(product: Product) {
    setSelected(product);
    setSize(product.sizes[0]);
    setColorIndex(0);
    if (!product.detailedLoaded) {
      void hydrateProduct(product.slug).then((full) => {
        if (full) setSelected((curr) => (curr?.id === full.id ? full : curr));
      });
    }
  }
  function resetFilters() { setFilters(emptyFilters); setQuery(''); }
  async function add(productId: string, name: string, price: number, chosenSize: string, color: string, quantity = 1, stock = Infinity, variantId?: string) {
    if (authUser && variantId) {
      try {
        const updatedCart = await addServerCartItem({ productId, variantId, quantity });
        setBag([...mapServerCartToBagItems(updatedCart), ...bag.filter((i) => Boolean(i.custom))]);
        setCartWarnings(updatedCart.warnings ?? []);
        setSelected(null);
        setNotice('Added to your bag');
      } catch (err) {
        setNotice(err instanceof ApiError ? err.message : 'Unable to add item to cart.');
      }
      return;
    }

    const key = `${productId}-${variantId ?? chosenSize}-${color}`;
    const existing = bag.find(p => p.key === key)?.qty || 0;
    if (existing + quantity > stock) { setNotice(`Only ${stock} available; ${existing} already in your cart.`); return; }
    const product = catalogProducts.find(p => p.id === productId || p.name === name);
    setBag(old => old.some(p => p.key === key) ? old.map(p => p.key === key ? { ...p, qty: p.qty + quantity } : p) : [...old, { key, name, price, size: chosenSize, color, qty: quantity, image: product ? productPhoto(product, 500) : undefined, maxQty: Number.isFinite(stock) ? stock : 99, productId, variantId }]);
    setSelected(null); setNotice('Added to your bag');
  }
  function addReadyDesign(item: BagItem) {
    if (authUser && item.productId && item.variantId) {
      void addServerCartItem({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.qty,
        ...(item.placements?.length ? { placements: item.placements } : {}),
      })
        .then((updatedCart) => {
          setBag([...mapServerCartToBagItems(updatedCart), ...bag.filter((i) => Boolean(i.custom))]);
          setCartWarnings(updatedCart.warnings ?? []);
          setSelected(null);
          setNotice('MANOC design added to your cart.');
        })
        .catch((err) => {
          setNotice(err instanceof ApiError ? err.message : 'Unable to add design item to cart.');
        });
      return true;
    }

    const existing = bag.find(p => p.key === item.key)?.qty || 0;
    if (existing + item.qty > (item.maxQty || 99)) { setNotice(`Only ${item.maxQty} available; ${existing} already in your cart.`); return false; }
    const next = bag.some(p => p.key === item.key) ? bag.map(p => p.key === item.key ? { ...p, qty: p.qty + item.qty } : p) : [...bag, item];
    try { localWrite('manoc-bag', next); setBag(next); setSelected(null); setNotice('MANOC design added to your cart.'); return true; }
    catch { setNotice('Could not save your configured product. Please check browser storage.'); return false; }
  }
  async function updateBagItemQty(item: BagItem, nextQty: number) {
    const bounded = Math.max(1, Math.min(item.maxQty || 99, Math.floor(nextQty)));
    if (authUser && item.serverCartItemId) {
      try {
        const updatedCart = await updateServerCartItem(item.serverCartItemId, bounded);
        setBag([...mapServerCartToBagItems(updatedCart), ...bag.filter((i) => Boolean(i.custom))]);
        setCartWarnings(updatedCart.warnings ?? []);
      } catch (err) {
        setNotice(err instanceof ApiError ? err.message : 'Could not update quantity.');
      }
      return;
    }
    setBag(old => old.map(i => i.key === item.key ? { ...i, qty: bounded } : i));
  }
  async function removeBagItem(item: BagItem) {
    if (authUser && item.serverCartItemId) {
      try {
        const updatedCart = await removeServerCartItem(item.serverCartItemId);
        setBag([...mapServerCartToBagItems(updatedCart), ...bag.filter((i) => Boolean(i.custom))]);
        setCartWarnings(updatedCart.warnings ?? []);
      } catch (err) {
        setNotice(err instanceof ApiError ? err.message : 'Could not remove item.');
      }
      return;
    }
    setBag(old => old.filter(i => i.key !== item.key));
  }
  function showInfo(title: string, text: string) { setInfo({ title, text }); setDialog('info'); }
  function openBulk() { openPage('Bulk Orders'); }
  const searchMatches = catalogProducts.filter(p => `${p.name} ${p.category} ${p.colorNames.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  const filtered = searchMatches.filter(p =>
    (category === 'All' || normalizeCategoryLabel(p.category) === category) &&
    (filters.price === 'Any price' || (filters.price === 'Under ₹700' ? p.price < 700 : filters.price === '₹700–₹1,200' ? p.price >= 700 && p.price <= 1200 : p.price > 1200)) &&
    (filters.size === 'Any size' || p.sizes.includes(filters.size)) &&
    (filters.colour === 'Any colour' || p.colorNames.some(c => filters.colour === 'Black' ? /black|charcoal/i.test(c) : filters.colour === 'White' ? /white|ivory|chalk|stone|oatmeal/i.test(c) : c.toLowerCase().includes(filters.colour.toLowerCase()))) &&
    (!filters.stock || p.inStock)
  ).sort((a, b) => sort === 'Price: low to high' ? a.price - b.price : sort === 'Price: high to low' ? b.price - a.price : sort === 'Newest' ? a.slug.localeCompare(b.slug) : b.popularity - a.popularity);
  const activeFilters = [
    ...(category !== 'All' ? [{ label: displayCategory(category), clear: () => changeCategory('All') }] : []),
    ...(query ? [{ label: `Search: ${query}`, clear: () => setQuery('') }] : []),
    ...(['price', 'size', 'colour'] as const).filter(k => filters[k] !== emptyFilters[k]).map(k => ({ label: filters[k], clear: () => setFilters(f => ({ ...f, [k]: emptyFilters[k] })) })),
    ...(filters.stock ? [{ label: 'In stock', clear: () => setFilters(f => ({ ...f, stock: false })) }] : []),
  ];
  const filterPanel = <FilterPanel productList={catalogProducts} categoryTabs={categoryTabs} category={category} changeCategory={changeCategory} filters={filters} change={setFilters} reset={resetFilters} />;
  function productOptions(product: Product) {
    return <ProductPurchase key={`${product.id}-${product.detailedLoaded ? 'full' : 'card'}`} product={product}
      onAdd={(price, chosenSize, colour, quantity, stock, variantId) => add(product.id, product.name, price, chosenSize, colour, quantity, stock, variantId)}
      onAddConfigured={(item) => { void addReadyDesign(item); }}
      onCustomise={() => { setSelected(null); setCustomContext(product.name); navigate('Customise Your Design'); }} />;
  }
  function ProductCard({ product }: { product: Product }) {
    return <article className="group min-w-0 text-left">
      <div className="relative aspect-[4/4.65] overflow-hidden bg-[#eeede8]">
        <a href={`#product/${product.slug}`} onClick={e => { e.preventDefault(); viewProduct(product); }} aria-label={`View ${product.name}`} className="block h-full focus-visible:ring-2 focus-visible:ring-inset"><Photo src={productPhoto(product, 700)} alt={product.name} className="h-full w-full object-cover mix-blend-multiply transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none" /></a>
        {(product.badge || !product.inStock) && <span className="pointer-events-none absolute left-3 top-3 bg-[#faf9f6] px-2 py-1.5 text-xs tracking-wide">{!product.inStock ? 'OUT OF STOCK' : product.badge}</span>}
        <button onClick={() => openQuickView(product)} aria-label={`Quick view ${product.name}`} className="absolute bottom-3 right-3 flex min-h-11 items-center gap-2 bg-[#faf9f6] px-3 text-xs hover:bg-stone-200 focus-visible:ring-2">Quick View <Icon name="plus" /></button>
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm"><h3 className="font-medium"><a href={`#product/${product.slug}`} onClick={e => { e.preventDefault(); viewProduct(product); }} className="inline-flex min-h-11 items-center hover:underline focus-visible:ring-2">{product.name}</a></h3><span className="flex shrink-0 items-center">From {money(product.price)}</span></div>
      <p className="mt-1 text-sm text-stone-600">{product.colorNames.length} colours · {product.sizes.length > 1 ? `${product.sizes[0]}–${product.sizes[product.sizes.length - 1]}` : product.category === 'Mugs' ? '330 ml' : 'One size'}</p>
      <div className="mt-3 flex gap-1.5" aria-label={`Colours: ${product.colorNames.join(', ')}`}>{product.colors.map((c, idx) => <span key={`${c}-${idx}`} className="h-3 w-3 rounded-full border border-black/15" style={{ background: c }} />)}</div>
      <a href={`#product/${product.slug}`} onClick={e => { e.preventDefault(); viewProduct(product); }} className="mt-2 inline-flex min-h-11 items-center gap-3 text-sm underline underline-offset-4 focus-visible:ring-2">View Product <Icon name="arrow" className="h-4 w-4" /></a>
    </article>;
  }
  return <div className="min-h-screen overflow-x-hidden bg-[#faf9f6] font-sans text-[#242622] selection:bg-[#d8d6c5]">
    <div className="flex min-h-8 items-center justify-center bg-[#292d26] px-4 py-2 text-center text-xs tracking-wide text-white">{homepageCfg.announcementText}{homepageCfg.announcementRightText ? <><span className="mx-3 hidden sm:inline">—</span><span className="hidden sm:inline">{homepageCfg.announcementRightText}</span></> : null}</div>
    <header className="relative z-20 border-b border-stone-200 bg-[#faf9f6]">
      <div className="mx-auto flex h-22 max-w-[1500px] items-center justify-between gap-8 px-5 md:px-10 lg:px-16">
        <button onClick={() => navigate('Home')} aria-label="MANOC home" className="min-h-11 text-[33px] font-black tracking-[-2px]">MANOC<span className="ml-0.5 align-top text-sm">®</span></button>
        <nav className="hidden items-center gap-5 xl:flex" aria-label="Main navigation">{(['Home', 'Shop', 'Explore Designs', 'Categories', 'Customise Your Design', 'About'] as Page[]).map(item => <button key={item} onClick={() => navigate(item)} className={`min-h-11 border-b text-sm transition-colors hover:border-stone-600 ${page === item || (page === 'Design Preview' && item === 'Explore Designs') ? 'border-[#30352b]' : 'border-transparent'}`}>{item === 'Customise Your Design' ? 'Create Your Own' : item}</button>)}</nav>
        <div className="flex items-center gap-1 md:gap-3">{(['search', 'user', 'bag'] as IconName[]).map((name, i) => <button key={name} aria-label={['Search products', `Customer account, ${unread} new updates`, `Shopping bag, ${count} items`][i]} onClick={() => name === 'search' ? setDialog('search') : openPage(name === 'user' ? authUser ? 'Profile' : 'Login' : 'Cart')} className="relative flex min-h-11 min-w-11 items-center justify-center focus-visible:ring-2"><Icon name={name} />{((name === 'bag' && count > 0) || (name === 'user' && unread > 0 && customer.updates)) && <span className="absolute -right-1 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-stone-800 px-1 text-xs text-white">{name === 'bag' ? count : unread}</span>}</button>)}<button className="flex min-h-11 min-w-11 items-center justify-center xl:hidden" aria-label="Toggle navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name={menu ? 'close' : 'menu'} /></button></div>
      </div>
      {menu && <nav className="flex flex-col border-t border-stone-200 px-6 pb-5 xl:hidden" aria-label="Mobile navigation">{(['Home', 'Shop', 'Explore Designs', 'Categories', 'Customise Your Design', 'About', 'Bulk Orders', 'Contact', 'Profile'] as Page[]).map(item => <button key={item} className="min-h-12 text-left text-sm" onClick={() => navigate(item)}>{item === 'Profile' ? 'My Account' : item === 'Customise Your Design' ? 'Create Your Own' : item}</button>)}</nav>}
    </header>
    {catalogError && <div role="alert" className="flex flex-wrap items-center justify-center gap-4 border-b border-red-300 bg-red-50 px-5 py-3 text-sm text-red-900"><span>{catalogError}</span><button type="button" onClick={() => void loadCatalog()} className="underline font-medium">Retry loading catalogue</button></div>}
    {unread > 0 && customer.updates && <div className="flex flex-wrap items-center justify-center gap-x-4 border-b border-stone-200 bg-[#eeede6] px-5 py-2 text-sm"><span>You have {unread} new enquiry {unread === 1 ? 'update' : 'updates'}.</span><button onClick={() => openEnquiry(trade.enquiries.find(e => e.unread)!.reference)} className="min-h-11 underline underline-offset-4">View updates <span aria-hidden="true">↗</span></button></div>}

    <main>
      {page === 'Explore Designs' && <ExploreDesigns designs={readyDesigns} open={(design, product) => { window.location.hash = `design-preview/${design.id}${product && product !== 'All products' ? `/${product.toLowerCase().replace(/ /g, '-')}` : ''}`; window.scrollTo({ top: 0 }); }} />}
      {page === 'Design Preview' && (readyDesigns.find(d => d.id === routeRef || d.designId === routeRef) ? <DesignPurchase key={`${routeRef}-${designProduct}`} initialProduct={designProduct} allDesigns={readyDesigns} design={readyDesigns.find(d => d.id === routeRef || d.designId === routeRef)!} add={addReadyDesign} browse={() => openPage('Explore Designs')} /> : catalogLoading ? <section className="mx-auto max-w-4xl px-5 py-16 text-sm text-stone-600">Loading design details…</section> : <section className="mx-auto max-w-4xl px-5 py-16"><h1 className="text-4xl tracking-tight">That design isn’t in the archive.</h1><p className="mt-5 text-sm text-stone-600">It may no longer be available. Explore the current collection to find your next favourite.</p><button onClick={() => openPage('Explore Designs')} className={`${button} mt-7`}>Explore Designs <Icon name="arrow" /></button></section>)}
      {['Login', 'Sign Up', 'Forgot Password', 'Reset Password'].includes(page) && (
        <AccountView
          page={page}
          customer={customer}
          save={saveCustomer}
          open={openPage}
          onAuthSuccess={() => {
            const target = returnAfterAuthRef.current;
            returnAfterAuthRef.current = null;
            openPage(target || 'Profile');
          }}
        />
      )}
      {['Bulk Orders', 'Contact'].includes(page) && (
        <SupportPage
          key={`${page}-${routeRef}`}
          bulk={page === 'Bulk Orders'}
          context={routeRef}
          whatsapp={whatsapp}
          defaultContact={
            authUser ? { name: authUser.name, email: authUser.email, mobile: customer.mobile } : undefined
          }
          onCreatedEnquiry={authUser ? refreshServerEnquiries : undefined}
        />
      )}
      {policyPages.includes(page) && <PolicyPage page={page} contact={() => openPage('Contact')} />}
      {['Cart', 'Checkout', 'Custom Order', ...accountPages, 'Order Confirmation', 'Enquiry Confirmation'].includes(page) && <section className="mx-auto max-w-[1440px] px-5 pb-16 md:px-10 lg:px-16">
        <nav aria-label="Shopping and account" className="mb-9 flex flex-wrap items-center gap-x-5 border-b border-stone-200 py-3">{(['Cart', ...accountPages] as Page[]).map(tab => <button key={tab} aria-current={page === tab ? 'page' : undefined} onClick={() => openPage(tab)} className={`min-h-11 border-b text-sm focus-visible:ring-2 ${page === tab ? 'border-stone-800 font-medium' : 'border-transparent text-stone-600'}`}>{tab === 'My Enquiries' ? 'My Custom Enquiries' : tab === 'Account Settings' ? 'Settings' : tab === 'Addresses' ? 'Saved Addresses' : tab}{tab === 'Cart' ? ` (${count})` : tab === 'My Enquiries' && unread > 0 ? ` · ${unread} new` : ''}</button>)}<span className="text-xs text-stone-600">MANOC STORE</span></nav>
        {['Profile', 'Addresses', 'Account Settings'].includes(page) && <AccountView page={page} customer={customer} save={saveCustomer} open={openPage} />}
        {page === 'Cart' && <>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-3 text-xs tracking-widest text-stone-600">GOOD CHOICES, ALL TOGETHER</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">Your everyday edit.</h1></div><button onClick={() => navigate('Shop')} className="inline-flex min-h-11 items-center gap-3 border-b border-stone-500 text-sm">Continue Shopping <Icon name="arrow" /></button></div>
          <p className="mb-8 text-sm leading-7 text-stone-600">Ready-made products and MANOC designs only. Product, design, colour, size and quantity stay with each item. Customer-uploaded artwork is handled separately in My Custom Enquiries.</p>
          {cartWarnings.length > 0 && <div role="alert" className="mb-6 border border-amber-400 bg-amber-50 p-4 text-sm text-amber-900">{cartWarnings.map((w, i) => <p key={i}>{w}</p>)}</div>}
          {bag.some(item => item.custom) && <p role="status" className="mb-6 border border-stone-300 p-4 text-sm leading-7">A quotation from an earlier session is kept separate from this cart. Your enquiry is unchanged. <button className="min-h-11 underline focus-visible:ring-2" onClick={() => openPage('My Enquiries')}>Review custom quotations</button></p>}
          {purchaseBag.length ? <div className="grid items-start gap-10 lg:grid-cols-[1.35fr_0.8fr] lg:gap-16"><div className="min-w-0 border-t border-stone-200">{purchaseBag.map(item => <CartLine key={item.key} item={item} productList={catalogProducts} update={qty => { void updateBagItemQty(item, qty); }} remove={() => { void removeBagItem(item); }} />)}</div><aside className="border border-stone-200 bg-[#eeede6] p-6 md:p-8"><h2 className="mb-7 text-2xl tracking-tight">The whole picture.</h2><OrderTotals items={purchaseBag} shippingConfig={shippingCfg} /><button onClick={() => { setCheckoutError(''); openPage('Checkout'); }} className={`${button} mt-7 w-full`}>Proceed to COD Checkout <Icon name="arrow" /></button><p className="mt-5 text-center text-xs leading-6 text-stone-600">Cash on Delivery · {authUser ? 'Synced to your MANOC account' : 'Guest cart — sign in at checkout'}.</p></aside></div> : <div className="flex min-h-80 flex-col items-center justify-center border-y border-stone-200 bg-[#f1f0ea] px-6 text-center"><h2 className="font-serif text-4xl italic">A little room for something good.</h2><p className="mt-4 text-sm text-stone-600">Your retail cart is empty. Choose a ready-made design to buy directly.</p><button className={`${button} mt-7`} onClick={() => navigate('Explore Designs')}>Explore Designs <Icon name="arrow" /></button><button className="mt-3 min-h-11 text-sm underline" onClick={() => openPage('My Enquiries')}>Review custom enquiries separately</button></div>}
        </>}
        {page === 'Checkout' && <><p className="mb-3 text-xs tracking-widest text-stone-600">READY-MADE PURCHASE / CASH ON DELIVERY</p><h1 className="mb-5 text-4xl font-medium tracking-tight md:text-5xl">Make it yours.</h1><p className="mb-8 text-sm leading-7 text-stone-600">Checkout is for your selected retail products and MANOC designs. Pay via Cash on Delivery across India.</p>{!purchaseBag.length ? <div className="border border-stone-200 p-8"><p className="text-sm">Your retail cart is empty. Custom enquiries cannot be checked out here.</p><button className={`${button} mt-6`} onClick={() => navigate('Explore Designs')}>Explore Designs</button></div> : !authUser ? <div className="border border-stone-300 bg-[#eeede6] p-8"><h2 className="text-2xl font-medium tracking-tight">Sign in to place your COD order.</h2><p className="mt-3 max-w-xl text-sm leading-7 text-stone-600">Your cart items stay right here and will merge automatically into your MANOC account as soon as you sign in or register.</p><div className="mt-6 flex flex-wrap gap-3"><button className={button} onClick={() => openPage('Login')}>Log in to Checkout <Icon name="arrow" /></button><button className={secondaryButton} onClick={() => openPage('Sign Up')}>Create Account</button></div></div> : <CheckoutForm items={purchaseBag} submitting={checkoutSubmitting} submitError={checkoutError} shippingConfig={shippingCfg} codMaxOrderValue={publicSettings?.cod?.maxOrderValue ?? 10000} isAuthenticated={Boolean(authUser)} placeOrder={(address, opts) => placeOrder(address, opts)} back={() => openPage('Cart')} savedAddresses={customer.addresses} initialAddress={{ name: customer.name, email: customer.email, mobile: customer.mobile, address: '', city: '', state: '', pin: '', landmark: '' }} />}</>}
        {page === 'Custom Order' && (
          <>
            <p className="mb-3 text-xs tracking-widest text-stone-600">CREATE YOUR OWN / ACCEPTED QUOTATION</p>
            <h1 className="mb-5 text-4xl font-medium tracking-tight md:text-5xl">Confirm your custom order.</h1>
            {authUser && pendingCustomCheckout ? (
              <>
                <p className="mb-8 text-sm leading-7 text-stone-600">
                  Enquiry {pendingCustomCheckout.detail.enquiryNumber} · Quotation {pendingCustomCheckout.quote.quotationNumber} v{pendingCustomCheckout.quote.version} → COD Order ({formatInr(Number(pendingCustomCheckout.quote.total))}). Your retail cart stays separate and unchanged.
                </p>
                <CheckoutForm
                  key={pendingCustomCheckout.quote.id}
                  quotedOrder
                  submitting={checkoutSubmitting}
                  submitError={checkoutError}
                  isAuthenticated
                  items={pendingCustomCheckout.quote.items.map((qi) => ({
                    key: qi.id,
                    name: qi.label,
                    image: '',
                    price: Number(qi.unitPrice),
                    qty: qi.quantity,
                    size: 'Quoted batch',
                    color: `Quotation v${pendingCustomCheckout.quote.version}`,
                  }))}
                  shippingConfig={{
                    ...shippingCfg,
                    defaultShippingCharge: Number(pendingCustomCheckout.quote.shippingCharge),
                    freeShippingThreshold: Number.MAX_SAFE_INTEGER,
                  }}
                  codMaxOrderValue={publicSettings?.cod?.maxOrderValue ?? 100000}
                  placeOrder={(address, opts) => placeQuotedOrder(address, opts)}
                  back={() => openPage('My Enquiries', pendingCustomCheckout.detail.id)}
                  savedAddresses={customer.addresses}
                  initialAddress={{
                    name: customer.name,
                    email: customer.email,
                    mobile: customer.mobile,
                    address: '',
                    city: '',
                    state: '',
                    pin: '',
                    landmark: '',
                  }}
                />
              </>
            ) : shownEnquiry?.status === 'Accepted' && shownEnquiry.quote && !shownEnquiry.orderRef && shownEnquiry.total > 0 ? (
              <>
                <p className="mb-8 text-sm leading-7 text-stone-600">Enquiry {shownEnquiry.reference} → quotation accepted → place order. Only this approved artwork brief and its fixed quoted quantities are included. Your retail cart stays separate and unchanged.</p>
                <CheckoutForm key={shownEnquiry.reference} quotedOrder items={[quotedItem(shownEnquiry)]} shippingConfig={shippingCfg} codMaxOrderValue={publicSettings?.cod?.maxOrderValue ?? 10000} placeOrder={address => placeOrder(address, shownEnquiry.reference)} back={() => openEnquiry(shownEnquiry.reference)} savedAddresses={customer.addresses} initialAddress={{ name: customer.name, email: customer.email, mobile: customer.mobile, address: '', city: '', state: '', pin: '', landmark: '' }} />
              </>
            ) : (
              <div className="border border-stone-200 p-6">
                <p className="text-sm leading-7">This custom order is unavailable. Submit an enquiry, receive and accept a quotation first.</p>
                <button className={`${button} mt-5`} onClick={() => openPage('My Enquiries')}>Review My Custom Enquiries</button>
              </div>
            )}
          </>
        )}
        {page === 'My Enquiries' && (authUser ? (
          <ServerEnquiriesWorkspace
            summaries={serverEnquiries}
            activeId={routeRef}
            onSelect={(id) => openPage('My Enquiries', id)}
            onRefreshList={refreshServerEnquiries}
            onStartCustomOrder={(detail, quote) => {
              setPendingCustomCheckout({ detail, quote });
              setCheckoutError('');
              openPage('Custom Order', detail.id);
            }}
            onNewEnquiry={() => navigate('Customise Your Design')}
            onViewOrder={(orderNumber) => openPage('Order Confirmation', orderNumber)}
          />
        ) : (
          <EnquiriesView entries={trade.enquiries} activeRef={routeRef} open={openEnquiry} update={entry => { saveTrade({ ...trade, enquiries: trade.enquiries.map(e => e.reference === entry.reference ? entry : e) }); }} order={quotedCheckout} newEnquiry={() => navigate('Customise Your Design')} />
        ))}
        {page === 'Enquiry Confirmation' && (() => {
          const serverEnq = authUser ? serverEnquiries.find((e) => e.id === routeRef || e.enquiryNumber === routeRef) : undefined;
          return (
            <div className="mx-auto max-w-3xl">
              <div className="border border-stone-200 bg-[#eeede6] p-7 md:p-10">
                <Icon name="check" />
                <p className="mb-3 mt-6 text-xs tracking-widest">A GOOD IDEA, SAFELY SUBMITTED</p>
                <h1 className="text-4xl font-medium tracking-tight">Your enquiry is in.</h1>
                <p className="mt-5 text-sm leading-7 text-stone-600">
                  {serverEnq
                    ? `Reference ${serverEnq.enquiryNumber}. Our studio team has received your artwork and custom brief.`
                    : shownEnquiry
                      ? `Reference ${shownEnquiry.reference}.`
                      : 'This enquiry reference could not be loaded.'}
                </p>
                <button
                  className={`${button} mt-7`}
                  onClick={() => openPage('My Enquiries', serverEnq ? serverEnq.id : routeRef)}
                >
                  View My Enquiry <Icon name="arrow" />
                </button>
              </div>
              {shownEnquiry && <div className="mt-6 border border-stone-200 p-6"><h2 className="text-xl">{shownEnquiry.product}</h2><p className="mt-3 text-sm text-stone-600">{shownEnquiry.total} pieces · {shownEnquiry.colour} · {shownEnquiry.material}</p><CustomDetails enquiry={shownEnquiry} /></div>}
            </div>
          );
        })()}
        {page === 'My Orders' && <><div className="flex flex-wrap items-end justify-between gap-5"><div><p className="mb-3 text-xs tracking-widest text-stone-600">YOUR MANOC / ORDER HISTORY</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">Your everyday, on record.</h1></div>{authUser && <button className={secondaryButton} onClick={() => void refreshOrdersList()}>Refresh orders</button>}</div><p className="mt-4 text-sm leading-7 text-stone-600">{authUser ? 'Live orders synced from your MANOC account.' : 'Sign in to view your persisted MANOC orders.'}</p><div className="mt-9 space-y-4">{ordersLoading ? <p className="text-sm text-stone-600">Loading your orders…</p> : displayedOrders.length ? displayedOrders.map(order => <button key={order.reference} onClick={() => openPage('Order Confirmation', order.reference)} className="flex w-full flex-wrap items-center justify-between gap-5 border border-stone-200 p-6 text-left hover:bg-stone-100 focus-visible:ring-2"><div><p className="text-sm font-medium">{order.reference}</p><p className="mt-2 text-sm leading-6 text-stone-600">{new Date(order.createdAt).toLocaleDateString()} · {order.items.reduce((s, i) => s + i.qty, 0)} pieces</p><p className="mt-2 text-sm">{order.items.map(i => i.name).join(', ')}</p></div><div className="flex flex-wrap items-center gap-5"><span className="border border-stone-300 bg-[#eeede6] px-3 py-2 text-xs">{order.statusLabel === 'CANCELLED' ? 'Cancelled' : orderStages[order.stage || 0]}</span><span className="text-sm">{money(order.total)} · COD</span><Icon name="arrow" /></div></button>) : <div className="border border-dashed border-stone-300 p-8"><p className="font-serif text-3xl italic">Your everyday story starts here.</p><p className="mt-4 text-sm leading-7 text-stone-600">No orders yet. Your first purchase or accepted custom quotation will appear here after checkout.</p><button className={`${button} mt-5`} onClick={() => navigate('Shop')}>Discover the collection</button></div>}</div></>}
        {page === 'Order Confirmation' && shownOrder && <OrderTracking order={shownOrder} canceling={cancelingOrder} cancelOrder={shownOrder.id ? (reason) => { void handleCancelOrder(shownOrder.id!, reason); } : undefined} contact={() => openPage('Contact', shownOrder.reference)} />}
        {page === 'Order Confirmation' && (shownOrder ? <div className="mx-auto max-w-5xl"><div className="mb-9 bg-[#eeede6] p-7 md:p-10"><Icon name="check" /><p className="mb-3 mt-6 text-xs tracking-widest">THANK YOU FOR MAKING IT MANOC</p><h1 className="text-4xl font-medium tracking-tight">{shownOrder.statusLabel === 'CANCELLED' ? 'Order cancelled.' : 'Your order is confirmed.'}</h1><p className="mt-5 text-sm leading-7 text-stone-600">Order {shownOrder.reference} · {new Date(shownOrder.createdAt).toLocaleString()}</p></div><div className="grid gap-9 md:grid-cols-[1.2fr_0.8fr]"><div className="min-w-0"><h2 className="text-2xl">Your order</h2>{shownOrder.items.map(item => <CartLine key={item.key} item={item} productList={catalogProducts} />)}{shownOrder.items.filter(i => i.custom).map(i => <button key={i.key} className="min-h-11 text-sm underline" onClick={() => openEnquiry(i.custom!.reference)}>View linked enquiry {i.custom!.reference}</button>)}</div><div className="min-w-0"><h2 className="text-xl">Delivery details</h2><address className="mt-4 text-sm not-italic leading-7 text-stone-600">{shownOrder.address.name}<br />{shownOrder.address.address}<br />{shownOrder.address.city}, {shownOrder.address.state} {shownOrder.address.pin}<br />{shownOrder.address.landmark && <>{shownOrder.address.landmark}<br /></>}{shownOrder.deliveryAreaName && <>Area: {shownOrder.deliveryAreaName}<br /></>}{shownOrder.address.mobile}<br />{shownOrder.address.email}</address><div className="my-6 border-y border-stone-200 py-5 text-sm"><p className="font-medium">Cash on Delivery</p><p className="mt-2 text-stone-600">Amount payable: {money(shownOrder.total)} · {shownOrder.paymentStatus ?? 'PENDING'}</p></div><div className="space-y-4 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{money(shownOrder.subtotal)}</span></div>{shownOrder.deliveryChargesBreakdown?.length ? <div className="space-y-1.5 border-y border-stone-200 py-3">{shownOrder.deliveryAreaName && <div className="flex justify-between font-medium"><span>Delivery Area</span><span>{shownOrder.deliveryAreaName}</span></div>}{shownOrder.deliveryChargesBreakdown.map((b, idx) => <div key={`${b.label}-${idx}`} className="flex justify-between text-xs text-stone-600"><span>{b.label}</span><span>{money(b.amount)}</span></div>)}<div className="flex justify-between pt-1 font-medium"><span>Total Delivery Charges</span><span>{money(shownOrder.shipping)}</span></div></div> : <div className="flex justify-between text-stone-600"><span>Delivery</span><span>{shownOrder.shipping ? money(shownOrder.shipping) : 'Complimentary'}</span></div>}<div className="flex justify-between border-t border-stone-300 pt-5 text-lg font-medium"><span>Total <span className="text-xs font-normal">INR</span></span><span>{money(shownOrder.total)}</span></div></div></div></div><div className="mt-9 flex flex-wrap gap-4"><button className={button} onClick={() => navigate('Shop')}>Continue Shopping <Icon name="arrow" /></button><button className="min-h-12 px-4 text-sm underline" onClick={() => openPage('My Orders')}>View My Orders</button></div></div> : <div className="border border-stone-200 p-8"><h1 className="text-3xl">Order not found.</h1><button className={`${button} mt-6`} onClick={() => openPage('My Orders')}>View My Orders</button></div>)}
      </section>}
      {page === 'Home' && <>
        <section className="relative mx-auto grid min-h-[560px] max-w-[1600px] bg-[#e8e5dd] md:min-h-[590px] md:grid-cols-[44%_56%]">
          <div className="relative z-10 flex flex-col items-start justify-center px-6 py-14 md:pl-10 lg:pl-16 xl:pl-24">
            <p className="mb-6 flex items-center gap-3 text-xs font-medium tracking-[0.19em]"><span className="h-px w-7 bg-[#4b5043]" /> {homepageCfg.heroEyebrow}</p>
            <h1 className="text-6xl font-medium leading-[1.02] tracking-[-3.5px] md:text-[68px] xl:text-[82px]">{homepageCfg.heroHeadingLine1}<br /><span className="font-serif italic font-normal">{homepageCfg.heroHeadingItalic}</span></h1>
            <p className="mt-6 max-w-80 text-sm leading-7 text-stone-600">{homepageCfg.heroSubtitle}</p>
            <button className={`${button} mt-8`} onClick={() => navigate('Shop')}>{homepageCfg.heroCtaLabel} <Icon name="arrow" /></button>
            <button className="mt-4 flex min-h-11 items-center gap-3 border-b border-stone-500 text-sm focus-visible:ring-2" onClick={() => navigate('Customise Your Design')}>Create Your Own <Icon name="arrow" className="h-4 w-4" /></button>
            <p className="mt-1 max-w-80 text-sm leading-6 text-stone-600">Your artwork → enquiry → quotation → accept → order.</p>
            <button className="mt-3 flex min-h-11 items-center gap-3 border-b border-stone-500 text-sm focus-visible:ring-2" onClick={() => navigate('Explore Designs')}>Explore Designs <Icon name="arrow" className="h-4 w-4" /></button>
            <p className="mt-1 max-w-80 text-sm leading-6 text-stone-600">Our designs → choose variants → cart → COD checkout.</p>
          </div>
          <div className="relative min-h-[340px] md:min-h-full"><Photo src={homepageCfg.heroImageUrl} alt={`${homepageCfg.heroHeadingLine1} ${homepageCfg.heroHeadingItalic}`} className="absolute h-full w-full object-cover object-[64%_center]" />{homepageCfg.heroBadgeText ? <div className="absolute bottom-7 right-7 bg-[#292d26] px-4 py-2 text-xs tracking-[0.16em] text-white">{homepageCfg.heroBadgeText}</div> : null}</div>
        </section>
        <div className="grid grid-cols-2 gap-5 border-b border-stone-200 px-6 py-6 text-xs tracking-wide md:grid-cols-4 lg:px-16">{['Thoughtfully made', 'Premium, everyday comfort', 'Your design. Our craft.', `Free shipping over ${money(shippingCfg.freeShippingThreshold)}`].map((text, i) => <div key={text} className="flex items-center justify-center gap-3"><span className="text-lg">{['◇', '✧', '↗', '↗'][i]}</span>{text}</div>)}</div>
        <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-10 lg:px-16 lg:py-20">
          <div className="mb-8"><p className="mb-3 text-xs tracking-[0.18em] text-stone-600">FIND YOUR EVERYDAY</p><h2 className="text-3xl font-medium tracking-tight md:text-4xl">Four ways to make it yours.</h2></div>
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-4 lg:gap-7">
            {storefrontCategories.map(cat => <button key={cat.key} onClick={() => navigate('Shop', cat.filterName)} className="group min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4">
              <div className="aspect-[4/3.7] overflow-hidden bg-stone-200"><Photo src={cat.image} alt={`Explore MANOC ${cat.label.toLowerCase()}`} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none" /></div>
              <div className="mt-4 flex min-h-11 items-center justify-between gap-3"><h3 className="text-xl font-medium tracking-tight">{cat.label}</h3><Icon name="arrow" /></div>
              <p className="mt-1 text-sm leading-6 text-stone-600">{cat.caption}</p>
            </button>)}
          </div>
        </section>
        <section className="mx-auto max-w-[1440px] px-5 pb-16 md:px-10 lg:px-16 lg:pb-20">
          <div className="grid gap-8 bg-[#e9e8e0] p-6 md:grid-cols-2 md:items-center lg:p-10"><div><p className="mb-5 text-xs tracking-[0.18em] text-stone-600">A NEW WAY TO MAKE IT YOURS</p><h2 className="text-4xl font-medium leading-tight tracking-tight">Your kind of graphic.<br /><span className="font-serif italic font-normal">Our original designs.</span></h2><p className="mt-5 max-w-sm text-sm leading-7 text-stone-600">Discover ready-made artwork from the MANOC archive. See it on your piece, explore every angle, and add it straight to your cart. No upload. No enquiry.</p><button className={`${button} mt-7`} onClick={() => openPage('Explore Designs')}>Explore Designs <Icon name="arrow" /></button></div><div className="grid grid-cols-3 items-center gap-3">{readyDesigns.slice(0, 3).map((d, i) => <a key={d.id} href={`#design-preview/${d.id}`} onClick={() => openPage('Design Preview', d.id)} className={`block bg-[#faf9f6] p-2 shadow-sm transition-transform hover:-translate-y-1 focus-visible:ring-2 md:p-3 ${i === 1 ? '-rotate-3' : i === 2 ? 'rotate-3' : ''}`}><Photo src={d.artwork} alt={`${d.name} — shop this MANOC design`} className="aspect-[4/5] w-full object-contain" /><p className="mt-2 text-xs">{d.name}</p></a>)}</div></div>
        </section>
        <section className="mx-auto max-w-[1440px] px-5 pb-16 md:px-10 lg:px-16 lg:pb-20">
          <div className="mb-8 flex items-end justify-between gap-5"><div><p className="mb-3 text-xs tracking-[0.18em] text-stone-600">TRENDING PRODUCTS</p><h2 className="text-3xl font-medium tracking-[-1px] md:text-4xl">Your everyday favourites.</h2></div><button className="flex min-h-11 shrink-0 items-center gap-3 border-b border-stone-500 text-sm" onClick={() => navigate('Shop')}>Shop all <Icon name="arrow" /></button></div>
          {catalogLoading ? <p className="text-sm text-stone-600">Loading collection…</p> : <div className="grid grid-cols-2 gap-x-5 gap-y-9 lg:grid-cols-4 lg:gap-7">{catalogProducts.slice(0, 4).map(p => <ProductCard key={p.id} product={p} />)}</div>}
        </section>
        <section className="mx-5 mb-18 grid bg-[#e9e8e0] md:mx-10 md:grid-cols-2 lg:mx-16">
          <div className="relative flex min-h-80 items-center justify-center overflow-hidden bg-[#d4d0c4]"><span className="absolute left-6 top-6 text-xs tracking-widest">THE CUSTOM STUDIO / 01</span><div className="rotate-[-8deg] text-center"><svg viewBox="0 0 240 210" className="h-64 w-72 text-[#f4f1e8]" aria-hidden="true"><path d="m75 25-60 35 28 45 35-17v110h85V88l35 17 28-45-60-35-25 12h-40Z" fill="currentColor" /><path d="M101 27q20 25 40 0" fill="none" stroke="#ccc7b9" strokeWidth="3" /></svg><div className="absolute inset-0 flex flex-col items-center justify-center pt-5 text-[#414935]"><span className="font-serif text-4xl italic">your idea</span><span className="mt-2 text-xs tracking-[0.2em]">GOES HERE.</span></div></div></div>
          <div className="flex flex-col items-start justify-center p-8 lg:p-14"><p className="mb-5 text-xs tracking-[0.18em] text-stone-600">PERSONAL BY DESIGN</p><h2 className="text-4xl font-medium leading-tight tracking-tight">Your imagination.<br />Our blank canvas.</h2><p className="mt-5 max-w-sm text-sm leading-7 text-stone-600">Upload an original sketch, a favourite phrase, or your brand artwork. Choose a T-shirt, mug, or mouse pad and preview a print that’s entirely yours. Our custom studio brings it all together, with DTF printing for tees.</p><button onClick={() => navigate('Customise Your Design')} className={`${button} mt-7`}>Customise Now <Icon name="arrow" /></button></div>
        </section>
        <section className="mx-auto max-w-[1440px] px-6 pb-16 md:px-10 lg:px-16 lg:pb-20">
          <div className="mb-10 text-center"><p className="mb-3 text-xs tracking-[0.18em] text-stone-600">HOW IT WORKS</p><h2 className="text-3xl font-medium tracking-tight md:text-4xl">From an idea to your everyday.</h2></div>
          <ol className="grid gap-8 md:grid-cols-3 md:gap-10">
            {[
              ['Choose Product', 'Start with a tee, a mug, or a mouse pad. Find the right canvas for your idea.'],
              ['Upload Design', 'Add your artwork, choose your options, and see your design take shape in the studio.'],
              ['Get It Printed', 'Receive your MANOC quote, confirm it once approved, and track delivery cleanly.'],
            ].map(([title, description], index) => <li key={title} className="border-t border-stone-300 pt-6"><div className="mb-6 flex items-center justify-between"><span className="font-serif text-4xl italic text-stone-600">0{index + 1}</span>{index < 2 && <Icon name="arrow" />}</div><h3 className="text-xl font-medium">{title}</h3><p className="mt-3 max-w-sm text-sm leading-7 text-stone-600">{description}</p></li>)}
          </ol>
          <div className="mt-8 text-center"><button onClick={() => navigate('Customise Your Design')} className="inline-flex min-h-11 items-center gap-3 border-b border-stone-500 text-sm focus-visible:ring-2">Start with your idea <Icon name="arrow" /></button></div>
        </section>
        <section className="border-y border-stone-200 bg-[#eeede6] px-6 py-16 md:px-10 lg:px-16">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_2fr]"><div><p className="mb-4 text-xs tracking-[0.18em] text-stone-600">WHY MANOC</p><h2 className="text-3xl font-medium leading-tight tracking-tight md:text-4xl">Made with care.<br />Made for you.</h2></div>
            <div className="grid gap-8 md:grid-cols-3">{[
              ['Quality in every detail', 'Considered essentials and crisp, expressive prints. Good design deserves a great canvas.'],
              ['Your kind of custom', 'Original art, team identities, or something just for you. Make everyday pieces feel personal.'],
              ['One or a whole crew', 'A single favourite or a shared identity. Explore individual pieces and enquire about bulk printing.'],
            ].map(([title, description]) => <div key={title}><div className="mb-5 flex h-11 w-11 items-center justify-center border border-stone-400"><Icon name="check" /></div><h3 className="text-lg font-medium">{title}</h3><p className="mt-3 text-sm leading-7 text-stone-600">{description}</p></div>)}</div>
          </div>
        </section>
        <section className="mx-auto grid max-w-[1440px] gap-10 px-6 py-16 md:grid-cols-[1.3fr_1fr] md:items-center md:px-10 lg:px-16 lg:py-20">
          <div><p className="mb-5 text-xs tracking-[0.18em] text-stone-600">BETTER TOGETHER / BULK ORDERS</p><h2 className="text-4xl font-medium leading-tight tracking-tight md:text-5xl">Big ideas.<br /><span className="font-serif italic font-normal">A shared canvas.</span></h2><p className="mt-5 max-w-lg text-sm leading-7 text-stone-600">For your team, your business, your next event. Bring people together with custom clothing and everyday pieces that tell the same story.</p><button onClick={openBulk} className={`${button} mt-7`}>Enquire About Bulk Orders <Icon name="arrow" /></button></div>
          <div className="border-y border-stone-300">{[
            ['01', 'Teams & communities', 'Club tees, group identities, and moments worth sharing.'],
            ['02', 'Business & brand', 'Thoughtful merchandise, workwear, and branded gifting.'],
            ['03', 'Events & occasions', 'A personal touch for launches, celebrations, and gatherings.'],
          ].map(([number, title, description]) => <div key={number} className="flex gap-5 border-b border-stone-300 py-6 last:border-0"><span className="pt-1 text-xs text-stone-600">{number}</span><div><h3 className="text-lg font-medium">{title}</h3><p className="mt-2 text-sm leading-6 text-stone-600">{description}</p></div></div>)}</div>
        </section>
      </>}

      {(page === 'Shop' || page === 'Categories') && <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-10 lg:px-16">
        <nav aria-label="Breadcrumb" className="mb-7 flex items-center gap-3 text-xs text-stone-600"><button className="min-h-11 hover:underline" onClick={() => navigate('Home')}>HOME</button><span>/</span><span>{page === 'Categories' ? 'CATEGORIES' : 'SHOP'} {category !== 'All' ? `/ ${category.toUpperCase()}` : ''}</span></nav>
        {page === 'Categories' && (
          <div className="mb-12 grid grid-cols-2 gap-5 border-b border-stone-200 pb-12 lg:grid-cols-4 lg:gap-7">
            {storefrontCategories.map((cat) => (
              <button
                key={cat.key}
                onClick={() => changeCategory(cat.filterName)}
                className="group min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <div className={`aspect-[4/3.4] overflow-hidden bg-stone-200 ${category === cat.filterName ? 'ring-2 ring-[#292d26]' : ''}`}>
                  <Photo
                    src={cat.image}
                    alt={`Explore MANOC ${cat.label.toLowerCase()}`}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-medium tracking-tight">{cat.label}</h2>
                  <Icon name="arrow" />
                </div>
                <p className="mt-1 text-xs leading-5 text-stone-600">{cat.caption}</p>
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end justify-between gap-8"><div><p className="mb-4 text-xs tracking-[0.18em] text-stone-600">THE MANOC COLLECTION</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">{displayCategory(category)}<span className="font-serif italic font-normal">, uniquely you.</span></h1><p className="mt-5 max-w-xl text-sm leading-7 text-stone-600">{category === 'T-shirts' ? 'Easy silhouettes. Everyday comfort. Find the tee you’ll reach for on repeat.' : category === 'Pants' ? 'Relaxed shapes, thoughtful details. The foundation of your daily uniform.' : category === 'Mugs' ? 'For your first coffee, your afternoon pause, and everything in between.' : category === 'Mouse pads' ? 'A considered workspace starts with the little things. Make your desk your own.' : 'Considered clothing and everyday objects. Find something that feels like you.'}</p></div><span className="hidden shrink-0 font-serif text-5xl italic text-stone-600 lg:block">Less, but better.</span></div>
        <nav aria-label="Shop categories" className="mt-9 flex gap-2 overflow-x-auto border-b border-stone-200 pb-5">{categoryTabs.map(cat => <a href={`#shop/${cat.toLowerCase().replace(/ /g, '-')}`} key={cat} onClick={() => changeCategory(cat)} aria-current={category === cat ? 'page' : undefined} className={`inline-flex min-h-11 shrink-0 items-center px-5 text-sm focus-visible:ring-2 ${category === cat ? 'bg-[#292d26] text-white' : 'hover:bg-stone-200'}`}>{displayCategory(cat)}</a>)}</nav>
        <div className="my-6 flex flex-wrap items-center justify-between gap-4">
          <label className="flex min-h-12 w-full items-center gap-3 border border-stone-300 px-4 md:max-w-sm"><Icon name="search" /><input aria-label="Search the collection" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Find your next favourite…" className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:ring-2" /></label>
          <div className="flex w-full items-center justify-between gap-3 md:w-auto"><button className="flex min-h-11 items-center gap-3 border border-stone-300 px-4 text-sm lg:hidden" onClick={() => setFilterOpen(true)}>Filters {activeFilters.length > 0 && `(${activeFilters.length})`}<Icon name="plus" /></button><label className="flex items-center gap-2 text-sm"><span className="text-stone-600">Sort by</span><select aria-label="Sort products" value={sort} onChange={e => setSort(e.target.value)} className="min-h-11 max-w-52 bg-transparent px-2 focus-visible:ring-2">{['Popularity', 'Newest', 'Price: low to high', 'Price: high to low'].map(s => <option key={s}>{s}</option>)}</select></label></div>
        </div>
        {activeFilters.length > 0 && <div className="mb-7 flex flex-wrap items-center gap-2" aria-label="Active filters">{activeFilters.map(f => <button key={f.label} onClick={f.clear} aria-label={`Remove filter ${f.label}`} className="flex min-h-11 max-w-full items-center gap-3 border border-stone-300 px-3 text-xs hover:bg-stone-200 focus-visible:ring-2"><span className="truncate">{f.label}</span><Icon name="close" className="h-4 w-4" /></button>)}<button onClick={() => { resetFilters(); changeCategory('All'); }} className="min-h-11 px-3 text-sm underline underline-offset-4">Clear all</button></div>}
        <div className="grid gap-9 lg:grid-cols-[220px_minmax(0,1fr)] xl:gap-12">
          <aside aria-label="Product filters" className="hidden lg:block">{filterPanel}</aside>
          <div className="min-w-0"><p aria-live="polite" className="mb-6 text-sm text-stone-600">Showing {filtered.length} of {catalogProducts.filter(p => category === 'All' || normalizeCategoryLabel(p.category) === category).length} pieces</p>
            {catalogLoading ? <p className="py-12 text-sm text-stone-600">Loading products…</p> : filtered.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 xl:grid-cols-3">{filtered.map(p => <ProductCard key={p.id} product={p} />)}</div> : <div className="border-y border-stone-200 py-20 text-center"><h2 className="text-2xl tracking-tight">Nothing here just yet.</h2><p className="mt-4 text-sm text-stone-600">Try a different search or give your filters a little room.</p><button onClick={resetFilters} className={`${button} mt-7`}>Reset search & filters <Icon name="arrow" /></button></div>}
            <div className="mt-12 flex flex-col items-start justify-between gap-5 border-t border-stone-200 pt-7 md:flex-row md:items-center"><div><h2 className="text-xl font-medium">Have something else in mind?</h2><p className="mt-2 text-sm text-stone-600">Start with your own artwork in the custom studio.</p></div><button onClick={() => navigate('Customise Your Design')} className="flex min-h-11 shrink-0 items-center gap-3 border-b border-stone-500 text-sm">Make it yours <Icon name="arrow" /></button></div>
          </div>
        </div>
      </section>}

      {page === 'Product' && detail && <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-10 lg:px-16">
        <nav aria-label="Breadcrumb" className="mb-7 flex flex-wrap items-center gap-3 text-sm text-stone-600"><button className="min-h-11 hover:underline" onClick={() => navigate('Shop')}>All Products</button><span>/</span><button className="min-h-11 hover:underline" onClick={() => navigate('Shop', detail.category)}>{displayCategory(detail.category)}</button><span>/</span><span aria-current="page">{detail.name}</span></nav>
        <div className="grid items-start gap-9 md:grid-cols-2 lg:gap-16"><ProductGallery key={detail.id} product={detail} />
          <div className="min-w-0"><p className="mb-4 text-xs tracking-widest text-stone-600">{detail.category.toUpperCase()} / MANOC ESSENTIALS</p><h1 className="mb-6 text-4xl font-medium leading-tight tracking-tight lg:text-5xl">{detail.name}</h1>{productOptions(detail)}
            <div className="mt-8 divide-y divide-stone-200 border-y border-stone-200">
              {[
                ['Product details', `${detail.description} Design: ${detail.design}.`],
                ['Care instructions', detail.careInstructions],
                ['Delivery & returns', `Standard shipping: ${money(shippingCfg.defaultShippingCharge)}, complimentary on orders over ${money(shippingCfg.freeShippingThreshold)}. Estimated dispatch: ${shippingCfg.dispatchTime}.`],
              ].map(([title, text]) => <details key={title} open={title === 'Product details'} className="py-4 text-sm"><summary className="min-h-11 cursor-pointer content-center font-medium focus-visible:ring-2">{title}</summary><p className="pb-3 leading-7 text-stone-600">{text}</p></details>)}
            </div>
          </div>
        </div>
        <div className="mt-16 border-t border-stone-200 pt-10"><h2 className="mb-7 text-3xl tracking-tight">A little more your style.</h2><div className="grid grid-cols-2 gap-6 lg:grid-cols-4">{catalogProducts.filter(p => p.id !== detail.id).sort((a, b) => Number(b.category === detail.category) - Number(a.category === detail.category)).slice(0, 4).map(p => <ProductCard key={p.id} product={p} />)}</div></div>
      </section>}

      <div hidden={page !== 'Customise Your Design'}>
        <CustomStudio
          key={customContext}
          initialProduct={customContext}
          productList={catalogProducts}
          isAuthenticated={Boolean(authUser)}
          authLoading={authLoading}
          activeEnquiryCount={countActiveEnquiries(serverEnquiries)}
          defaultContact={authUser ? { name: authUser.name, email: authUser.email } : undefined}
          onViewEnquiries={() => openPage('My Enquiries')}
          onLoginRequired={() => {
            returnAfterAuthRef.current = 'Customise Your Design';
            openPage('Login');
          }}
          onServerSubmitted={(created) => {
            setServerEnquiries((prev) => [
              {
                id: created.id,
                enquiryNumber: created.enquiryNumber,
                enquiryType: created.enquiryType,
                status: created.status,
                contactName: created.contactName,
                contactEmail: created.contactEmail,
                createdAt: created.createdAt,
                items: created.items.map((it) => ({
                  id: it.id,
                  quantity: it.quantity,
                  product: it.product,
                })),
                quotations: [],
                conversation: created.conversation
                  ? { id: created.conversation.id, status: created.conversation.status, lastMessageAt: null }
                  : null,
                orders: [],
              },
              ...prev.filter((e) => e.id !== created.id),
            ]);
            void refreshServerEnquiries();
            openPage('Enquiry Confirmation', created.id);
          }}
          onSubmit={submitCustom}
        />
      </div>

      {page === 'About' && <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-10 lg:px-16"><div className="grid gap-10 md:grid-cols-2 lg:gap-16"><Photo src="/images/manoc-printed-campaign.png" alt="MANOC botanical and graphic T-shirts in a sunlit courtyard" className="h-full min-h-96 w-full object-cover" /><div className="flex flex-col justify-center py-4"><p className="mb-6 text-xs tracking-widest">A NOTE FROM MANOC</p><h1 className="text-5xl leading-tight tracking-tight md:text-6xl">Less noise.<br /><span className="font-serif italic font-normal">More you.</span></h1><p className="mt-7 text-sm leading-8 text-stone-600">We believe the pieces you reach for every day should feel considered, comfortable, and completely your own. MANOC brings together modern fashion, original graphics and custom printing — making room for self-expression without the noise.</p><p className="mt-5 text-sm leading-8 text-stone-600">A tee that feels like you. A mug that marks your morning. A desk that carries a little personality. Explore our collection of clothing and everyday objects, or start with your own blank canvas.</p><button className={`${button} mt-8 self-start`} onClick={() => navigate('Shop')}>Meet your new essentials <Icon name="arrow" /></button></div></div><div className="my-14 grid gap-8 border-y border-stone-200 py-10 md:grid-cols-3">{[['Fashion with intention', 'Relaxed silhouettes, easy layers, and everyday pieces that feel at home in your wardrobe.'], ['Your ideas, in print', 'Custom DTF printing for tees and personalisation for selected everyday objects. Choose the canvas, artwork and print brief.'], ['One or a whole crew', 'Individual pieces, team identities, business orders and events. Original designs, or something entirely your own.']].map(([title, text]) => <div key={title}><h2 className="text-xl font-medium">{title}</h2><p className="mt-4 text-sm leading-7 text-stone-600">{text}</p></div>)}</div><div className="flex flex-wrap items-center justify-between gap-6 bg-[#eeede6] p-7 md:p-10"><div><p className="mb-3 text-xs tracking-widest text-stone-600">YOUR STORY BELONGS HERE</p><h2 className="text-3xl tracking-tight">Bring an idea. Leave your mark.</h2></div><button className={button} onClick={() => navigate('Customise Your Design')}>Create Your Own <Icon name="arrow" /></button></div></section>}
    </main>

    <section className="border-y border-stone-200 bg-[#eeede6] px-6 py-12"><div className="mx-auto flex max-w-6xl flex-col justify-between gap-7 md:flex-row md:items-center"><div><h2 className="text-2xl font-medium tracking-tight">Good things. In your inbox.</h2><p className="mt-3 text-sm text-stone-600">New collections, fresh ideas, and a little MANOC.</p></div><form className="w-full md:w-96" onSubmit={e => { e.preventDefault(); try { localStorage.setItem('manoc-newsletter', email); } catch { setNotice('Unable to save your preference. Please check browser storage.'); return; } if (saveCustomer({ ...customer, newsletter: true })) setSubscribed(true); }}><div className="flex border-b border-stone-600"><input required type="email" aria-label="Your email address" placeholder="Your email address" value={email} onChange={e => { setEmail(e.target.value); setSubscribed(false); }} className="min-h-12 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:ring-2" /><button type="submit" aria-label="Subscribe to newsletter" className="flex min-h-12 min-w-12 items-center justify-center"><Icon name={subscribed ? 'check' : 'arrow'} /></button></div>{subscribed && <p role="status" className="mt-2 text-xs text-stone-600">Preference saved locally.</p>}</form></div></section>
    <footer className="mx-auto max-w-[1440px] px-6 py-12 lg:px-16">
      <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div><button onClick={() => navigate('Home')} className="min-h-11 text-4xl font-black tracking-[-2px]">MANOC®</button><p className="mt-4 text-sm leading-7 text-stone-600">Everyday essentials.<br />Endless possibilities.</p></div>
        <div><h3 className="mb-4 text-xs font-semibold tracking-widest">EXPLORE</h3>{categoryTabs.map(c => <button key={c} onClick={() => navigate('Shop', c)} className="block min-h-11 text-sm text-stone-600 hover:text-black">{c === 'All' ? 'Shop all' : displayCategory(c)}</button>)}</div>
        <div><h3 className="mb-4 text-xs font-semibold tracking-widest">MAKE IT PERSONAL</h3>
          <button className="block min-h-11 text-sm text-stone-600" onClick={() => openPage('Explore Designs')}>Explore Designs</button>
          <button className="block min-h-11 text-sm text-stone-600" onClick={() => navigate('Customise Your Design')}>Custom printing</button>
          <button className="block min-h-11 text-sm text-stone-600" onClick={() => showInfo('Artwork guidelines', 'Upload a PNG, JPG or WebP under 10 MB. Use a 300 DPI image at the intended print size. Transparent PNGs work best for T-shirts. Only submit artwork you have the right to reproduce.')}>Artwork guidelines</button>
          <button className="block min-h-11 text-sm text-stone-600" onClick={() => navigate('About')}>Our story</button>
          <button className="block min-h-11 text-sm text-stone-600" onClick={openBulk}>Bulk enquiries</button>
          <button className="block min-h-11 text-sm text-stone-600" onClick={() => openPage('My Enquiries')}>My Enquiries</button>
          <button className="block min-h-11 text-sm text-stone-600" onClick={() => openPage('My Orders')}>My Orders</button>
        </div>
        <div><h3 className="mb-4 text-xs font-semibold tracking-widest">HERE TO HELP</h3>
          {(['Contact', 'Shipping Policy', 'Return and Refund Policy', 'Profile'] as Page[]).map(label => <button key={label} className="block min-h-11 text-sm text-stone-600" onClick={() => openPage(label)}>{label === 'Profile' ? 'My Account' : label === 'Contact' ? 'Contact us' : label}</button>)}
          <button className="block min-h-11 text-sm text-stone-600" onClick={() => showInfo('Size guide', 'Relaxed unisex fit. Chest garment measurements: XS 96 cm, S 104 cm, M 112 cm, L 120 cm, XL 128 cm, XXL 136 cm. Measure a favourite tee flat and double the chest width to find your fit.')}>Size guide</button>
        </div>
      </div>
      <div className="mt-10 grid gap-7 border-t border-stone-200 py-7 md:grid-cols-2">
        <div><h3 className="text-xs font-semibold tracking-widest">LET’S TALK</h3><button onClick={() => openPage('Contact')} className="mt-2 min-h-11 text-sm underline underline-offset-4">Contact MANOC <span aria-hidden="true">↗</span></button><p className="text-sm leading-6 text-stone-600">{publicSettings?.contact?.supportEmail ? `${publicSettings.contact.supportEmail} · ${publicSettings.contact.businessHours}` : 'Verified email, WhatsApp and studio details.'}</p></div>
        <div className="md:text-right"><h3 className="text-xs font-semibold tracking-widest">FOLLOW THE EVERYDAY</h3><div className="mt-2 flex gap-5 md:justify-end">{['Instagram', 'Pinterest'].map(social => <button key={social} onClick={() => showInfo(`${social} — coming soon`, `MANOC’s official ${social} profile will be linked here.`)} className="min-h-11 text-sm underline underline-offset-4">{social} <span aria-hidden="true">↗</span></button>)}</div></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-5 text-xs text-stone-600"><span>© {new Date().getFullYear()} MANOC. Made for your everyday.</span><div className="flex flex-wrap gap-x-5">{policyPages.map(policy => <button key={policy} className="min-h-11 text-xs underline underline-offset-4" onClick={() => openPage(policy)}>{policy}</button>)}</div></div>
    </footer>
    {['Home', 'Shop', 'Categories', 'Product', 'About', 'Contact', 'Bulk Orders'].includes(page) && <button onClick={whatsapp} aria-label="Contact MANOC on WhatsApp" className="fixed bottom-5 right-5 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-stone-600 bg-[#292d26] text-white shadow-lg hover:bg-stone-700 focus-visible:ring-2 focus-visible:ring-stone-600 focus-visible:ring-offset-4"><Icon name="chat" className="h-6 w-6" /></button>}

    {notice && <div role="status" className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-4 bg-[#292d26] px-6 py-4 text-sm text-white shadow-lg"><Icon name="check" />{notice}</div>}
    {filterOpen && <Modal drawer title="Filters" close={() => setFilterOpen(false)}>{filterPanel}<button onClick={() => setFilterOpen(false)} className={`${button} mt-8 w-full`}>Show {filtered.length} pieces <Icon name="arrow" /></button></Modal>}
    {selected && <Modal title={selected.name} close={() => setSelected(null)}><Photo src={productPhoto(selected, 600)} alt={selected.name} className="mb-6 h-64 w-full bg-stone-200 object-cover" />{productOptions(selected)}<button onClick={() => viewProduct(selected)} className="mt-5 min-h-11 w-full text-sm underline underline-offset-4">View full product details</button></Modal>}
    {dialog && <Modal title={dialog === 'search' ? 'Find your everyday.' : dialog === 'bag' ? `Your bag (${count})` : dialog === 'account' ? 'Your MANOC.' : dialog === 'bulk' ? 'Something for the whole crew.' : info.title} close={() => setDialog(null)}>
      {dialog === 'bulk' && <form className="space-y-5" onSubmit={event => {
        event.preventDefault();
        try {
          localStorage.setItem('manoc-bulk-enquiry', JSON.stringify({ ...enquiry, savedAt: new Date().toISOString() }));
          setEnquirySaved(true);
        } catch { setNotice('Unable to save. Browser storage may be full or unavailable.'); }
      }}>
        <p className="text-sm leading-7 text-stone-600">Tell us about your team, business, or event. Saved as a local draft until live Bulk Enquiry endpoint connects.</p>
        <div className="grid gap-5 sm:grid-cols-2">{(['name', 'email'] as const).map(field => <label key={field} className="block text-sm">{field === 'name' ? 'Your name / organisation' : 'Email address'}<input required type={field === 'email' ? 'email' : 'text'} autoComplete={field === 'email' ? 'email' : 'name'} value={enquiry[field]} onChange={e => { setEnquiry({ ...enquiry, [field]: e.target.value }); setEnquirySaved(false); }} className="mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600" /></label>)}</div>
        <div className="grid grid-cols-2 gap-5"><label className="block text-sm">Product<select value={enquiry.product} onChange={e => { setEnquiry({ ...enquiry, product: e.target.value }); setEnquirySaved(false); }} className="mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3">{categories.slice(1).map(c => <option key={c}>{c}</option>)}</select></label><label className="block text-sm">Estimated quantity<input required type="number" min="1" max="100000" value={enquiry.quantity} onChange={e => { setEnquiry({ ...enquiry, quantity: e.target.value }); setEnquirySaved(false); }} className="mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3" /></label></div>
        <label className="block text-sm">Tell us about your idea<textarea required rows={4} value={enquiry.details} onChange={e => { setEnquiry({ ...enquiry, details: e.target.value }); setEnquirySaved(false); }} placeholder="Your design, preferred date, sizes, or anything else we should know…" className="mt-2 w-full border border-stone-300 bg-transparent p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600" /></label>
        <button type="submit" className={`${button} w-full`}>Save Enquiry Draft <Icon name="arrow" /></button>
        {enquirySaved && <p role="status" className="border border-stone-300 p-4 text-sm leading-6">Draft saved on this device.</p>}
      </form>}
      {dialog === 'search' && <><input autoFocus aria-label="Search products" placeholder="Try a tee, pants, or mug…" value={query} onChange={e => setQuery(e.target.value)} className="mb-5 min-h-12 w-full border-b border-stone-500 bg-transparent text-base outline-none focus-visible:ring-2" /><div>{searchMatches.length ? searchMatches.map(p => <button key={p.id} className="flex min-h-16 w-full items-center justify-between gap-3 border-b border-stone-200 py-3 text-left text-sm" onClick={() => viewProduct(p)}><span>{p.name}</span><span>{money(p.price)}</span></button>) : <p className="py-6 text-sm text-stone-600">No pieces found. Try “tee” or “mug”.</p>}</div></>}
      {dialog === 'account' && <div className="space-y-5 text-sm leading-7 text-stone-600"><p>A little space for your everyday favourites.</p><button className={button} onClick={() => { setDialog(null); navigate('Shop'); }}>Explore the collection <Icon name="arrow" /></button></div>}
      {dialog === 'info' && <p className="text-sm leading-8 text-stone-600">{info.text}</p>}
      {dialog === 'bag' && <>{purchaseBag.length ? <>
        {purchaseBag.map(item => <CartLine key={item.key} item={item} productList={catalogProducts} update={qty => { void updateBagItemQty(item, qty); }} remove={() => { void removeBagItem(item); }} />)}
        <div className="mt-4 border-t border-stone-300 pt-6"><OrderTotals items={purchaseBag} shippingConfig={shippingCfg} /><button className={`${button} mt-6 w-full`} onClick={() => { setCheckoutError(''); openPage('Checkout'); }}>Proceed to COD Checkout <Icon name="arrow" /></button></div>
      </> : <div className="py-8 text-center"><p className="mb-7 text-sm text-stone-600">Your retail cart is empty. Custom enquiries remain separate.</p><button className={button} onClick={() => openPage('Explore Designs')}>Explore Designs</button></div>}</>}
    </Modal>}
  </div>;
}

export default function App() {
  return (
    <AuthProvider>
      <StorefrontApp />
    </AuthProvider>
  );
}
