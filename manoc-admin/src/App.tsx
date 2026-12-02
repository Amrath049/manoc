import { useEffect, useId, useRef, useState } from 'react';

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
  return failed ? <div className={`flex items-center justify-center bg-[#e7e3dc] ${className}`}><svg viewBox="0 0 200 200" role="img" aria-label={alt} className="h-3/5 w-3/5 text-[#777066]"><path d="m65 35-40 30 25 35 20-12v80h60V88l20 12 25-35-40-30-20 12H85Z" fill="currentColor" /><path d="M85 35q15 30 30 0" fill="none" stroke="#e7e3dc" strokeWidth="4" /></svg></div> : <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}
const products = [
  { id: 1, name: 'The Everyday Oversized Tee', category: 'T-shirts', price: 32, color: 'Washed black', image: 'photo-1521572163474-6864f9cf17ab', badge: 'BESTSELLER', colors: ['#242522', '#e5dfd2', '#8b8c7b'] },
  { id: 2, name: 'Relaxed Essential Pants', category: 'Pants', price: 58, color: 'Sand', image: 'photo-1473966968600-fa801b869a1a', badge: '', colors: ['#c2b49d', '#292925', '#7e8170'] },
  { id: 3, name: 'Everyday Ceramic Mug', category: 'Mugs', price: 18, color: 'Natural white', image: 'photo-1514228742587-6b1558fcca3d', badge: 'MADE FOR YOUR DAILY', colors: ['#dedbd2', '#35342e'] },
  { id: 4, name: 'The Studio Mouse Pad', category: 'Mouse pads', price: 22, color: 'Charcoal', image: 'photo-1615663245857-ac93bb7c39e7', badge: '', colors: ['#343533', '#b6a38c'] },
  { id: 5, name: 'Botanical Study Printed Tee', category: 'T-shirts', price: 36, color: 'Ivory', image: 'photo-1503341504253-dff4815485f1', badge: 'NEW ARRIVAL', colors: ['#e8e2d7'] },
  { id: 6, name: 'Straight Leg Studio Pants', category: 'Pants', price: 64, color: 'Ink black', image: 'photo-1624378439575-d8705ad7ae80', badge: '', colors: ['#333330', '#b4a38a'] },
  { id: 7, name: 'The Sunday Stoneware Mug', category: 'Mugs', price: 24, color: 'Sand', image: 'photo-1513558161293-cdaf765edfd7', badge: 'NEW ARRIVAL', colors: ['#c2b49d', '#dedbd2'] },
  { id: 8, name: 'The Extended Desk Mat', category: 'Mouse pads', price: 34, color: 'Sand', image: 'photo-1585314614250-d213876625e1', badge: '', colors: ['#c2b49d', '#343533'] },
].map((p, index) => ({
  ...p, slug: p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  colorNames: [p.color, ...({ 1: ['Off-white', 'Olive'], 2: ['Black', 'Olive'], 3: ['Charcoal'], 4: ['Sand'], 5: [], 6: ['Sand'], 7: ['Natural white'], 8: ['Charcoal'] }[p.id] || [])],
  sizes: ['T-shirts', 'Pants'].includes(p.category) ? (p.id === 6 ? ['S', 'M', 'L', 'XL'] : ['XS', 'S', 'M', 'L', 'XL', 'XXL']) : ['One size'],
  inStock: p.id !== 7, popularity: [98, 84, 91, 75, 89, 70, 65, 80][index],
  materials: p.category === 'T-shirts' ? [{ name: 'Cotton · 220 gsm', extra: 0 }, { name: 'Heavyweight cotton · 280 gsm', extra: 8 }]
    : p.category === 'Pants' ? [{ name: 'Cotton twill', extra: 0 }, { name: 'Linen blend', extra: 12 }]
      : [{ name: p.category === 'Mugs' ? (p.id === 7 ? 'Stoneware' : 'Glazed ceramic') : 'Fabric / natural rubber', extra: 0 }],
  customisable: p.category !== 'Pants',
  design: p.id === 5 ? 'Botanical Study / 01' : 'Original solid',
  description: p.category === 'T-shirts' ? 'A relaxed unisex silhouette in soft, substantial cotton. Finished with a ribbed crew neck and an easy drape for repeat wear.'
    : p.category === 'Pants' ? 'An easy straight-leg shape with an elasticated waist and practical side pockets. A relaxed foundation for your everyday uniform.'
      : p.category === 'Mugs' ? 'A comfortable handle, a considered shape, and room for your daily ritual. A 350 ml ceramic companion for slow mornings and busy desks.'
        : 'A smooth fabric surface with a non-slip rubber base. A quiet, practical addition to your workspace, ready for your everyday ideas.',
}));
type Product = typeof products[number];
type DesignSelection = { id: string; name: string; artwork: string; product: string; colour: string; material: string; placements: string[] };
type BagItem = { key: string; name: string; price: number; size: string; color: string; qty: number; image?: string; maxQty?: number; custom?: CustomEnquiry; design?: DesignSelection };
type Page = 'Home' | 'Shop' | 'Categories' | 'Customise Your Design' | 'About' | 'Product' | 'Cart' | 'Checkout' | 'Custom Order' | 'My Enquiries' | 'My Orders' | 'Order Confirmation' | 'Enquiry Confirmation' | 'Login' | 'Sign Up' | 'Profile' | 'Addresses' | 'Account Settings' | 'Bulk Orders' | 'Contact' | 'Shipping Policy' | 'Return and Refund Policy' | 'Privacy Policy' | 'Terms and Conditions' | 'Explore Designs' | 'Design Preview';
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
type Address = { name: string; mobile: string; email: string; address: string; city: string; state: string; pin: string; landmark: string };
type Order = { reference: string; createdAt: string; items: BagItem[]; address: Address; subtotal: number; shipping: number; total: number; stage?: number; updates?: { stage: number; at: string }[] };
type Customer = { name: string; email: string; mobile: string; signedIn: boolean; addresses: (Address & { id: string; label: string })[]; newsletter: boolean; updates: boolean };
const blankCustomer: Customer = { name: '', email: '', mobile: '', signedIn: false, addresses: [], newsletter: false, updates: true };
const sampleAddress: Address = { name: 'Aarav Mehta', mobile: '9876543210', email: 'aarav@example.com', address: '24, Studio Apartments, 12th Main Road', city: 'Bengaluru', state: 'Karnataka', pin: '560038', landmark: 'Near the community park' };
const accountPages: Page[] = ['Profile', 'Addresses', 'My Orders', 'My Enquiries', 'Account Settings'];
const policyPages: Page[] = ['Shipping Policy', 'Return and Refund Policy', 'Privacy Policy', 'Terms and Conditions'];
const orderStages = ['Order Placed', 'Confirmed', 'In Production', 'Ready for Dispatch', 'Shipped', 'Delivered'];
// Replace launch placeholders with verified brand contact details. Never route customers to invented numbers.
const support = { email: '', mobile: '', whatsapp: '', instagram: '', pinterest: '' };
const fieldStyle = 'mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600';
const secondaryButton = 'inline-flex min-h-11 items-center justify-center gap-3 border border-stone-300 px-4 text-sm hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-stone-600';
const money = (n: number) => `$${n.toFixed(2)}`;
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
function cartTotals(items: BagItem[]) {
  const subtotal = items.reduce((sum, item) => sum + lineTotal(item), 0);
  const standard = items.filter(item => !item.custom);
  const standardTotal = standard.reduce((sum, item) => sum + lineTotal(item), 0);
  const shipping = (standard.length && standardTotal < 75 ? 6 : 0) + items.reduce((sum, item) => sum + (item.custom?.quote?.shipping || 0), 0);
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
function CartLine({ item, update, remove }: { item: BagItem; update?: (qty: number) => void; remove?: () => void }) {
  const fallbackProduct = products.find(p => p.name === item.name);
  return <article className="flex min-w-0 gap-4 border-b border-stone-200 py-6 md:gap-6">
    <Photo src={item.image || (fallbackProduct ? productPhoto(fallbackProduct, 400) : '/images/manoc-campaign.png')} alt={item.name} className="h-32 w-24 shrink-0 bg-stone-200 object-cover md:h-40 md:w-32" />
    <div className="min-w-0 flex-1"><div className="flex flex-wrap justify-between gap-2"><h3 className="text-base font-medium tracking-tight">{item.name}</h3><span className="text-sm font-medium">{money(lineTotal(item))}</span></div><p className="mt-2 text-sm leading-6 text-stone-600">{item.custom ? `${item.custom.colour} · ${item.custom.material} · Custom artwork` : item.color}<br />{item.custom ? `${item.qty} pieces · accepted quotation` : `Size: ${item.size} · ${money(item.price)} each`}</p>
      {item.custom && <CustomDetails enquiry={item.custom} showQuote />}
      {item.design && <div className="mt-3 flex gap-3 border-l border-stone-300 pl-3"><Photo src={item.design.artwork} alt={item.design.name} className="h-16 w-12 shrink-0 object-contain" /><div className="text-xs leading-6 text-stone-600"><p className="font-medium text-stone-800">MANOC design · {item.design.name}</p><p>{item.design.placements.join(' · ')}</p><a href={`#design-preview/${item.design.id}`} className="inline-flex min-h-11 items-center underline">View original design</a></div></div>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">{update && !item.custom ? <div className="flex items-center border border-stone-300"><button aria-label={`Decrease ${item.name} quantity`} disabled={item.qty <= 1} onClick={() => update(item.qty - 1)} className="flex h-11 w-11 items-center justify-center focus-visible:ring-2 disabled:text-stone-500"><Icon name="minus" /></button><input aria-label={`Quantity for ${item.name}`} type="number" min="1" max={item.maxQty || 99} value={item.qty} onChange={e => update(Math.max(1, Math.min(item.maxQty || 99, Math.floor(Number(e.target.value)) || 1)))} className="h-11 w-12 bg-transparent text-center text-sm focus-visible:ring-2" /><button aria-label={`Increase ${item.name} quantity`} disabled={item.qty >= (item.maxQty || 99)} onClick={() => update(item.qty + 1)} className="flex h-11 w-11 items-center justify-center focus-visible:ring-2 disabled:text-stone-500"><Icon name="plus" /></button></div> : <span className="text-xs text-stone-600">{item.custom ? 'Quoted quantities fixed; request a new quote to change.' : `Quantity: ${item.qty}`}</span>}{remove && <button onClick={remove} className="min-h-11 text-sm underline underline-offset-4">Remove</button>}</div>
    </div>
  </article>;
}
function OrderTotals({ items }: { items: BagItem[] }) {
  const totals = cartTotals(items);
  return <div className="space-y-4 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{money(totals.subtotal)}</span></div><div className="flex justify-between text-stone-600"><span>Delivery</span><span>{totals.shipping ? money(totals.shipping) : 'Complimentary'}</span></div><p className="text-xs leading-6 text-stone-600">Standard delivery $6; free for standard items totalling $75+. Custom delivery follows each accepted quote. No additional demo taxes.</p><div className="flex justify-between border-t border-stone-300 pt-5 text-lg font-medium"><span>Total <span className="text-xs font-normal">USD</span></span><span>{money(totals.total)}</span></div></div>;
}
function CheckoutForm({ items, placeOrder, back, savedAddresses = [], initialAddress, addressOnly = false, quotedOrder = false }: { items: BagItem[]; placeOrder: (address: Address) => void; back: () => void; savedAddresses?: Customer['addresses']; initialAddress?: Address; addressOnly?: boolean; quotedOrder?: boolean }) {
  const [address, setAddress] = useState<Address>(() => addressOnly ? initialAddress || sampleAddress : localRead('manoc-checkout-draft', initialAddress || { name: '', mobile: '', email: '', address: '', city: '', state: '', pin: '', landmark: '' }));
  useEffect(() => { if (!addressOnly) { try { localWrite('manoc-checkout-draft', address); } catch { /* The form remains usable without draft storage. */ } } }, [address, addressOnly]);
  const [errors, setErrors] = useState<Partial<Record<keyof Address, string>>>({});
  const [consent, setConsent] = useState(false);
  const [formError, setFormError] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);
  const fields: { key: keyof Address; title: string; auto: string; type?: string; wide?: boolean }[] = [
    { key: 'name', title: 'Full name', auto: 'name', wide: true }, { key: 'mobile', title: 'Mobile number', auto: 'tel', type: 'tel' }, { key: 'email', title: 'Email address', auto: 'email', type: 'email' },
    { key: 'address', title: 'House / flat, street and area', auto: 'street-address', wide: true }, { key: 'city', title: 'City', auto: 'address-level2' }, { key: 'state', title: 'State / union territory', auto: 'address-level1' }, { key: 'pin', title: 'PIN code', auto: 'postal-code' }, { key: 'landmark', title: 'Landmark (optional)', auto: 'off' },
  ];
  function submit(event: React.FormEvent) {
    event.preventDefault(); const next: typeof errors = {};
    if (address.name.trim().length < 2) next.name = 'Enter your full name (at least 2 characters).';
    if (!/^(?:91)?[6-9]\d{9}$/.test(address.mobile.replace(/\D/g, ''))) next.mobile = 'Enter a valid 10-digit Indian mobile number.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email.trim())) next.email = 'Enter a valid email address.';
    if (address.address.trim().length < 10) next.address = 'Include your house / flat, street and area (at least 10 characters).';
    for (const key of ['city', 'state'] as const) if (address[key].trim().length < 2 || !/[a-z]/i.test(address[key])) next[key] = `Enter a valid ${key}.`;
    if (!/^[1-9]\d{5}$/.test(address.pin.trim())) next.pin = 'Enter a valid 6-digit Indian PIN code.';
    setErrors(next); setFormError(consent || addressOnly ? '' : 'Please acknowledge that this is a demo order.');
    if (Object.keys(next).length || (!consent && !addressOnly)) { requestAnimationFrame(() => errorRef.current?.focus()); return; }
    placeOrder(Object.fromEntries(Object.entries(address).map(([k, v]) => [k, v.trim()])) as Address);
  }
  return <div className={`grid items-start gap-10 ${addressOnly ? '' : 'lg:grid-cols-[1.15fr_0.85fr] lg:gap-16'}`}>
    <form noValidate onSubmit={submit} className="min-w-0"><h2 className="text-2xl tracking-tight">{addressOnly ? 'A place for your everyday.' : 'Your details, then you’re all set.'}</h2><p className="mt-3 text-sm leading-7 text-stone-600">Delivery address: India. Fields marked * are required. Details are checked for format, not live delivery serviceability.</p>
      {!addressOnly && savedAddresses.length > 0 && <label className="mt-5 block text-sm">Use a saved address<select defaultValue="" onChange={e => { const selected = savedAddresses.find(a => a.id === e.target.value); if (selected) { setAddress(selected); setErrors({}); } }} className={fieldStyle}><option value="">Choose a saved address</option>{savedAddresses.map(a => <option key={a.id} value={a.id}>{a.label} · {a.address}, {a.city}</option>)}</select></label>}
      {(Object.keys(errors).length > 0 || formError) && <div ref={errorRef} tabIndex={-1} role="alert" className="mt-6 border border-red-700 bg-red-50 p-4 text-sm leading-7 text-red-800 outline-none">Please check the highlighted fields.{formError && <p>{formError}</p>}</div>}
      <button type="button" className="my-4 min-h-11 text-sm underline underline-offset-4" onClick={() => { setAddress({ name: 'Aarav Mehta', mobile: '9876543210', email: 'aarav@example.com', address: '24, Studio Apartments, 12th Main Road', city: 'Bengaluru', state: 'Karnataka', pin: '560038', landmark: 'Near the community park' }); setErrors({}); }}>Fill sample details</button>
      <div className="grid gap-5 sm:grid-cols-2">{fields.map((f, index) => <div key={f.key} className={f.wide ? 'sm:col-span-2' : ''}>{index === 3 && <h3 className="mb-6 mt-4 border-t border-stone-200 pt-6 text-xl">Delivery address</h3>}<label htmlFor={`checkout-${f.key}`} className="block text-sm">{f.title}{f.key !== 'landmark' && ' *'}</label><input id={`checkout-${f.key}`} required={f.key !== 'landmark'} aria-invalid={!!errors[f.key]} aria-describedby={errors[f.key] ? `error-${f.key}` : undefined} type={f.type || 'text'} autoComplete={f.auto} inputMode={f.key === 'pin' ? 'numeric' : undefined} maxLength={f.key === 'pin' ? 6 : undefined} value={address[f.key]} onChange={e => { setAddress({ ...address, [f.key]: e.target.value }); setErrors({ ...errors, [f.key]: undefined }); }} className={`mt-2 min-h-12 w-full border bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600 ${errors[f.key] ? 'border-red-700' : 'border-stone-300'}`} />{errors[f.key] && <p id={`error-${f.key}`} className="mt-2 text-sm text-red-800">{errors[f.key]}</p>}</div>)}</div>
      {!addressOnly && <><fieldset className="mt-8 border-t border-stone-200 pt-6"><legend className="text-xl">Payment method</legend><label className="mt-3 flex min-h-16 items-center gap-3 border border-stone-800 p-4 text-sm"><input type="radio" name="payment" checked readOnly className="h-4 w-4 accent-stone-800" /><span className="flex-1 font-medium">Cash on Delivery (COD)<span className="mt-1 block text-xs font-normal text-stone-600">Pay the displayed total when your order arrives.</span></span><Icon name="check" /></label></fieldset><label className="mt-6 flex min-h-11 items-start gap-3 text-sm leading-6"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-stone-800" /><span>I understand this is a frontend demo. No payment, delivery or production will take place. *</span></label></>}
      <button type="submit" disabled={!addressOnly && !items.length} className={`${button} mt-6 w-full disabled:bg-stone-500`}>{addressOnly ? 'Save Delivery Address' : `${quotedOrder ? 'Place Accepted-Quote Order' : 'Place Demo COD Order'} · ${money(cartTotals(items).total)}`}<Icon name="arrow" /></button><button type="button" className="mt-4 min-h-11 w-full text-sm underline" onClick={back}>{addressOnly ? 'Cancel' : quotedOrder ? 'Back to My Enquiry' : 'Back to cart'}</button>
    </form>
    {!addressOnly && <aside className="min-w-0 border border-stone-200 bg-[#f1f0ea] p-5 md:p-7 lg:sticky lg:top-6"><h2 className="text-xl font-medium">Your order</h2>{items.map(item => <CartLine key={item.key} item={item} />)}<div className="mt-6"><OrderTotals items={items} /></div><p className="mt-6 text-xs leading-6 text-stone-600">No card details required. Your delivery information stays in this browser. Use sample details to explore.</p></aside>}
  </div>;
}
function AccountView({ page, customer, save, open }: { page: Page; customer: Customer; save: (next: Customer) => boolean; open: (page: Page) => void }) {
  const [draft, setDraft] = useState(customer);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [label, setLabel] = useState('Home');
  const [remove, setRemove] = useState<string | null>(null);
  useEffect(() => setDraft(customer), [customer]);
  useEffect(() => { setFeedback(''); setError(''); setEditing(null); }, [page]);
  const auth = page === 'Login' || page === 'Sign Up';
  function authenticate(event: React.FormEvent) {
    event.preventDefault(); setError('');
    if (page === 'Login' && (!customer.email || customer.email.toLowerCase() !== draft.email.trim().toLowerCase())) { setError('No matching local demo profile. Create a demo account or use the sample account below.'); return; }
    if (page === 'Sign Up' && customer.email && customer.email.toLowerCase() !== draft.email.trim().toLowerCase()) { setError('A local demo profile already exists. Log in with that email or reset the local profile in settings.'); return; }
    if (password.length < 8) { setError('Use at least 8 characters for the demo password field.'); return; }
    if (save({ ...draft, name: draft.name.trim() || customer.name, email: draft.email.trim().toLowerCase(), signedIn: true })) { setPassword(''); open('Profile'); }
  }
  if (auth) return <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-2 md:px-10">
    <div className="relative hidden min-h-[620px] overflow-hidden md:block"><Photo src="/images/manoc-printed-campaign.png" alt="MANOC printed cotton tees in the everyday collection" className="h-full w-full object-cover object-[65%_center]" /><div className="absolute bottom-7 left-7 right-7 bg-[#faf9f6] p-6"><p className="text-xs tracking-widest">YOUR EVERYDAY, ALL IN ONE PLACE</p><p className="mt-3 font-serif text-4xl italic">A little more you.</p></div></div>
    <div className="flex flex-col justify-center py-5 lg:px-10"><p className="mb-4 text-xs tracking-widest text-stone-600">YOUR MANOC</p><h1 className="text-4xl font-medium tracking-tight">{page === 'Login' ? 'Good to see you again.' : 'Make yourself at home.'}</h1><p className="mt-5 text-sm leading-7 text-stone-600">Keep your details, delivery addresses, orders and ideas together.</p><div className="my-6 border border-stone-300 bg-[#eeede6] p-4 text-sm leading-7">Frontend demo only. This is not secure authentication. Passwords are neither stored nor verified; use a made-up password. Local demo records remain visible on this device.</div>
      <form onSubmit={authenticate} className="space-y-5">{page === 'Sign Up' && <label className="block text-sm">Your name *<input required minLength={2} autoComplete="name" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} className={fieldStyle} /></label>}<label className="block text-sm">Email address *<input type="email" required autoComplete="email" value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} className={fieldStyle} /></label><label className="block text-sm">Demo password *<input type="password" required minLength={8} autoComplete="off" value={password} onChange={e => setPassword(e.target.value)} className={fieldStyle} /><span className="mt-2 block text-xs text-stone-600">At least 8 characters. Do not use a real password.</span></label>{error && <p role="alert" className="text-sm leading-6 text-red-800">{error}</p>}<button className={`${button} w-full`} type="submit">{page === 'Login' ? 'Log in to demo' : 'Create demo account'}<Icon name="arrow" /></button></form>
      <button onClick={() => { if (save({ ...(customer.email ? customer : { ...blankCustomer, name: sampleAddress.name, email: sampleAddress.email, mobile: sampleAddress.mobile }), signedIn: true })) open('Profile'); }} className={`${secondaryButton} mt-4`}>Explore with a sample account</button><button onClick={() => open(page === 'Login' ? 'Sign Up' : 'Login')} className="mt-3 min-h-11 text-sm underline underline-offset-4">{page === 'Login' ? 'New here? Create an account' : 'Already have an account? Log in'}</button>
    </div>
  </section>;
  return <div className="mx-auto max-w-3xl">
    <p className="mb-3 text-xs tracking-widest text-stone-600">YOUR MANOC / {page.toUpperCase()}</p><h1 className="text-4xl font-medium tracking-tight">{page === 'Profile' ? customer.signedIn ? `Hello, ${customer.name.split(' ')[0] || 'you'}.` : 'Your everyday, together.' : page === 'Addresses' ? 'A place to call yours.' : 'The little preferences.'}</h1>
    {!customer.signedIn && <div className="my-6 flex flex-wrap items-center justify-between gap-3 border border-stone-300 bg-[#eeede6] p-5"><p className="max-w-md text-sm leading-7 text-stone-600">You’re browsing as a demo guest. Create a local profile or log in to explore the account screens.</p><button className={secondaryButton} onClick={() => open('Login')}>Log in / Sign up</button></div>}
    {feedback && <p role="status" className="my-5 border border-stone-300 bg-[#eeede6] p-4 text-sm">{feedback}</p>}
    {page === 'Profile' && <form className="mt-8 space-y-6" onSubmit={e => { e.preventDefault(); if (save({ ...draft, name: draft.name.trim(), email: draft.email.trim() })) setFeedback('Profile saved on this device.'); }}>
      {(['name', 'email', 'mobile'] as const).map(key => <label key={key} className="block text-sm">{key === 'name' ? 'Full name' : key === 'email' ? 'Email address' : 'Mobile number'} *<input type={key === 'email' ? 'email' : key === 'mobile' ? 'tel' : 'text'} required minLength={key === 'name' ? 2 : undefined} pattern={key === 'mobile' ? '[6-9][0-9]{9}' : undefined} autoComplete={key === 'mobile' ? 'tel' : key} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} className={fieldStyle} />{key === 'mobile' && <span className="mt-2 block text-xs text-stone-600">10-digit Indian mobile number.</span>}</label>)}<button className={button}>Save Profile <Icon name="check" /></button><p className="text-xs leading-6 text-stone-600">Profile changes do not alter previous order receipts or enquiry details.</p>
    </form>}
    {page === 'Addresses' && <div className="mt-8">{editing === null ? <><div className="mb-6 flex flex-wrap justify-between gap-4"><p className="text-sm text-stone-600">{customer.addresses.length} saved addresses · available at checkout</p><button className={secondaryButton} onClick={() => { setEditing('new'); setLabel('Home'); }}>Add Address <Icon name="plus" /></button></div><div className="space-y-4">{customer.addresses.length ? customer.addresses.map(a => <article key={a.id} className="border border-stone-200 p-6"><h2 className="text-lg font-medium">{a.label}</h2><address className="mt-3 text-sm not-italic leading-7 text-stone-600">{a.name}<br />{a.address}<br />{a.city}, {a.state} {a.pin}<br />{a.mobile}</address><div className="mt-3 flex gap-5"><button className="min-h-11 text-sm underline" onClick={() => { setEditing(a.id); setLabel(a.label); }}>Edit</button><button className="min-h-11 text-sm underline" onClick={() => setRemove(a.id)}>Remove</button></div></article>) : <div className="border border-dashed border-stone-300 bg-[#f1f0ea] p-8 text-center"><p className="font-serif text-3xl italic">Your next delivery starts here.</p><p className="mt-4 text-sm leading-7 text-stone-600">No saved addresses yet. Add one now to make your next checkout simpler.</p></div>}</div></> : <div className="border border-stone-200 p-5 md:p-8"><label className="mb-6 block text-sm">Address label<input maxLength={40} value={label} onChange={e => setLabel(e.target.value)} className={fieldStyle} placeholder="Home, studio, work…" /></label><CheckoutForm key={editing} addressOnly items={[]} initialAddress={customer.addresses.find(a => a.id === editing) || { ...sampleAddress, name: customer.name, email: customer.email, mobile: customer.mobile, address: '', city: '', state: '', pin: '', landmark: '' }} back={() => setEditing(null)} placeOrder={address => { const savedAddress = { ...address, id: editing === 'new' ? uid('ADDR') : editing, label: label.trim() || 'Address' }; if (save({ ...customer, addresses: editing === 'new' ? [...customer.addresses, savedAddress] : customer.addresses.map(a => a.id === editing ? savedAddress : a) })) { setEditing(null); setFeedback('Address saved. You can select it at checkout.'); } }} /></div>}</div>}
    {page === 'Account Settings' && <div className="mt-8 space-y-7"><form onSubmit={e => { e.preventDefault(); if (save(draft)) setFeedback('Preferences saved on this device. Email delivery is not connected.'); }} className="space-y-5 border-y border-stone-200 py-6"><h2 className="text-xl">Keep in touch, your way.</h2>{([{ key: 'updates', label: 'Order & enquiry updates', text: 'Show notifications for quotations and account activity.' }, { key: 'newsletter', label: 'A little MANOC in your inbox', text: 'New collections and studio updates. Email sending is not connected.' }] as const).map(pref => <label key={pref.key} className="flex min-h-14 items-start gap-3 text-sm"><input type="checkbox" checked={draft[pref.key]} onChange={e => setDraft({ ...draft, [pref.key]: e.target.checked })} className="mt-1 h-4 w-4 accent-stone-800" /><span>{pref.label}<span className="mt-1 block text-sm leading-6 text-stone-600">{pref.text}</span></span></label>)}<button className={button}>Save Preferences</button></form><div><h2 className="text-xl">Security & this demo</h2><p className="mt-3 text-sm leading-7 text-stone-600">Real authentication, password changes, recovery and secure account deletion need your backend. No passwords are stored in this demo. Signing out changes the demo session only; local orders and enquiries remain on this browser.</p><button className={`${secondaryButton} mt-5`} onClick={() => { if (save({ ...customer, signedIn: false })) open('Login'); }}>Sign out of demo</button></div></div>}
    {remove && <Modal title="Remove this address?" close={() => setRemove(null)}><p className="text-sm leading-7 text-stone-600">This removes the saved address from this device. It won’t change any previous orders.</p><div className="mt-6 flex gap-3"><button className={button} onClick={() => { if (save({ ...customer, addresses: customer.addresses.filter(a => a.id !== remove) })) { setRemove(null); setFeedback('Saved address removed.'); } }}>Remove address</button><button className={secondaryButton} onClick={() => setRemove(null)}>Keep address</button></div></Modal>}
  </div>;
}
function OrderTracking({ order, advance, contact }: { order: Order; advance: () => void; contact: () => void }) {
  const current = order.stage || 0;
  const updates = order.updates || [{ stage: 0, at: order.createdAt }];
  return <section className="mb-9 border border-stone-200 bg-[#f1f0ea] p-5 md:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-xs tracking-widest text-stone-600">ORDER TRACKING · {order.reference}</p><h2 className="mt-3 text-3xl font-medium tracking-tight">{orderStages[current]}</h2><p className="mt-3 text-sm leading-7 text-stone-600">Demo tracking — no courier or production service is connected.</p></div><button className={secondaryButton} onClick={contact}>Need a hand? Contact MANOC <Icon name="arrow" /></button></div>
    <ol aria-label="Order progress" className="my-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">{orderStages.map((stage, index) => <li key={stage} aria-current={index === current ? 'step' : undefined} className={`flex items-center gap-3 border-t-2 pt-4 xl:flex-col xl:items-start ${index <= current ? 'border-[#414d36]' : 'border-stone-300'}`}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs ${index <= current ? 'bg-[#292d26] text-white' : 'border border-stone-400 text-stone-600'}`}>{index < current ? <Icon name="check" className="h-4 w-4" /> : index + 1}</span><span className={`text-sm ${index === current ? 'font-semibold' : 'text-stone-600'}`}>{stage}</span></li>)}</ol>
    <details open><summary className="min-h-11 cursor-pointer content-center text-sm font-medium">Status updates</summary><ul className="space-y-3 pb-3">{[...updates].reverse().map((u, i) => <li key={`${u.at}-${i}`} className="flex flex-wrap justify-between gap-2 border-b border-stone-200 pb-3 text-sm"><span>{orderStages[u.stage]}</span><time className="text-xs text-stone-600" dateTime={u.at}>{new Date(u.at).toLocaleString()}</time></li>)}</ul></details>
    <details className="mt-3"><summary className="min-h-11 cursor-pointer content-center text-xs text-stone-600">Frontend demo controls</summary><button disabled={current === 5} onClick={advance} className={`${secondaryButton} mt-3 disabled:cursor-not-allowed disabled:text-stone-500`}>{current === 5 ? 'All demo stages complete' : `Simulate ${orderStages[current + 1]}`}</button></details>
  </section>;
}
function SupportPage({ bulk, context, whatsapp }: { bulk: boolean; context: string; whatsapp: () => void }) {
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', mobile: '', email: '', product: 'T-shirts', quantity: '25', artwork: '', requirements: context && context !== 'whatsapp' ? `Regarding order ${context}: ` : '' });
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const ref = uid(bulk ? 'BULK' : 'MSG');
    try { const entries = localRead<Record<string, unknown>[]>('manoc-support', []); localWrite('manoc-support', [{ ...form, reference: ref, type: bulk ? 'bulk' : 'contact', createdAt: new Date().toISOString() }, ...entries]); setReference(ref); setError(''); }
    catch { setError('Your enquiry could not be saved. Browser storage may be unavailable or full. Please try again.'); }
  }
  return <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-10 lg:px-16"><p className="mb-4 text-xs tracking-widest text-stone-600">{bulk ? 'FOR YOUR PEOPLE / BULK PRINTING' : 'HERE FOR YOUR EVERYDAY'}</p><h1 className="max-w-3xl text-4xl font-medium tracking-tight md:text-6xl">{bulk ? <>Big ideas.<br /><span className="font-serif italic font-normal">Made together.</span></> : <>A conversation<br />starts <span className="font-serif italic font-normal">right here.</span></>}</h1><p className="mt-6 max-w-xl text-sm leading-7 text-stone-600">{bulk ? 'Group tees, corporate gifting, event merchandise, and a shared identity. Tell us what you have in mind — we’ll help shape the brief.' : 'Questions about a product, your artwork, or a recent order? Share the details and keep your idea moving.'}</p>
    <div className="mt-12 grid items-start gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16"><aside className="min-w-0">{bulk ? <><Photo src="/images/manoc-printed-campaign.png" alt="Coordinated MANOC printed T-shirts for groups and teams" className="aspect-[4/3] w-full object-cover" /><div className="mt-6 space-y-4">{['Groups & communities', 'Corporate & brand orders', 'Events & celebrations'].map((title, index) => <div key={title} className="flex gap-4 border-b border-stone-200 py-3"><span className="text-xs text-stone-600">0{index + 1}</span><h2 className="text-base font-medium">{title}</h2></div>)}</div></> : <div className="space-y-7"><div><h2 className="text-xl font-medium">Talk to MANOC</h2><p className="mt-3 text-sm leading-7 text-stone-600">{support.email || 'Support email will be published at launch.'}<br />{support.mobile || 'Phone and studio details will be published at launch.'}</p></div><div id="whatsapp" className="border border-stone-300 bg-[#eeede6] p-6"><h2 className="text-xl">Prefer a quick chat?</h2><p className="mt-3 text-sm leading-7 text-stone-600">Our WhatsApp contact option will be ready when the verified brand number is connected.</p><button onClick={whatsapp} className={`${button} mt-5`}><Icon name="chat" />Contact on WhatsApp</button>{!support.whatsapp && <p className="mt-3 text-xs leading-6 text-stone-600">WhatsApp is not connected in this frontend demo. Use the enquiry form to save a local message.</p>}</div><div><h2 className="text-base font-medium">Follow the everyday</h2><div className="mt-2 flex gap-5">{['Instagram', 'Pinterest'].map(social => <span key={social} className="inline-flex min-h-11 items-center text-sm text-stone-600">{social} · coming soon</span>)}</div></div></div>}</aside>
      {reference ? <div role="status" className="border border-stone-300 bg-[#eeede6] p-7 md:p-10"><Icon name="check" /><h2 className="mt-6 text-3xl tracking-tight">{bulk ? 'Your group idea is saved.' : 'Your message is saved.'}</h2><p className="mt-5 text-sm leading-7 text-stone-600">Reference {reference}. Saved on this device only — not sent to MANOC. Email, WhatsApp and staff responses will need a backend connection.</p><button className={`${secondaryButton} mt-6`} onClick={() => setReference('')}>Edit and send another demo enquiry</button></div> : <form onSubmit={submit} className="space-y-6 border border-stone-200 p-5 md:p-8"><h2 className="text-2xl tracking-tight">{bulk ? 'Tell us about your order.' : 'How can we help?'}</h2><p className="text-sm leading-7 text-stone-600">Fields marked * are required. Use sample contact information in this demo.</p>{(['name', 'mobile', 'email'] as const).map(key => <label key={key} className="block text-sm">{key === 'name' ? 'Customer name' : key === 'mobile' ? 'Mobile number' : 'Email address'} *<input required type={key === 'email' ? 'email' : key === 'mobile' ? 'tel' : 'text'} minLength={key === 'name' ? 2 : undefined} pattern={key === 'mobile' ? '[6-9][0-9]{9}' : undefined} placeholder={key === 'mobile' ? '10-digit Indian mobile number' : ''} autoComplete={key === 'mobile' ? 'tel' : key} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} className={fieldStyle} /></label>)}
        {bulk && <><div className="grid gap-5 sm:grid-cols-2"><label className="text-sm">Product type *<select value={form.product} onChange={e => setForm({ ...form, product: e.target.value })} className={fieldStyle}>{categories.slice(1).map(c => <option key={c}>{c}</option>)}<option>Mixed products</option></select></label><label className="text-sm">Estimated quantity *<input type="number" required min="1" max="100000" step="1" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} className={fieldStyle} /></label></div><label className="block text-sm">Custom artwork availability *<select required value={form.artwork} onChange={e => setForm({ ...form, artwork: e.target.value })} className={fieldStyle}><option value="">Choose an option</option><option>Yes, print-ready artwork</option><option>I need design assistance</option><option>Not yet decided</option></select></label></>}
        <label className="block text-sm">{bulk ? 'Additional requirements' : 'Your message'} *<textarea required minLength={10} rows={5} value={form.requirements} onChange={e => setForm({ ...form, requirements: e.target.value })} className={`${fieldStyle} py-3`} placeholder={bulk ? 'Sizes, preferred date, print locations, group name…' : 'Please include your order or enquiry reference where applicable.'} /></label>{error && <p role="alert" className="text-sm text-red-800">{error}</p>}<button className={`${button} w-full`}>{bulk ? 'Submit Bulk Enquiry' : 'Submit Enquiry'}<Icon name="arrow" /></button><p className="text-xs leading-6 text-stone-600">Local frontend demo. Your details are saved on this browser, not sent to staff. No order is created by submitting this form.</p>
      </form>}
    </div>
  </section>;
}
function PolicyPage({ page, contact }: { page: Page; contact: () => void }) {
  const content: Record<string, [string, string][]> = {
    'Shipping Policy': [['Delivery & coverage', 'This preview demonstrates delivery-address entry for India. PIN codes are checked for format only. Live serviceability, carriers and dispatch locations will be confirmed before launch.'], ['Delivery charges', 'The demo uses $6 standard delivery, complimentary for standard products totalling $75 or more. Custom delivery follows the accepted quotation. All displayed prices are in USD and are illustrative.'], ['Production & tracking', 'Custom pieces require artwork and quotation approval before production. Production and transit estimates will appear in the final quote. The account timeline demonstrates order progress but is not linked to a courier.'], ['Delivery assistance', 'For a live delivery issue, have your order reference and address ready when contacting support. No packages are sent from this frontend demo.']],
    'Return and Refund Policy': [['Before purchasing', 'This is a draft customer-policy layout, not an active returns offer. Return windows, eligibility, exclusions and refund processing times must be finalised by MANOC before accepting live orders.'], ['Standard products', 'The final policy will explain condition requirements, proof of purchase, return shipping and how to request an exchange or refund. Keep packaging and order details until you are satisfied with your purchase.'], ['Custom printed products', 'Custom work is made to your approved artwork, specifications and size quantities. Review your brief and quotation carefully. Rights for defective, incorrect or damaged goods will be described in the final policy and remain subject to applicable law.'], ['How to request help', 'Contact MANOC with your order reference, a description of the issue and supporting photographs. No real payment is taken in this demo, so there is no live refund to process.']],
    'Privacy Policy': [['What stays on this device', 'Demo profile details, saved addresses, preferences, carts, support enquiries, conversations and demo orders are stored in your browser. Submitted artwork is stored in IndexedDB. Use sample personal information when exploring.'], ['Authentication & communications', 'Login and signup are demonstrations only. Passwords are neither stored nor verified. No email, WhatsApp message or customer enquiry is sent to MANOC. Admin messages and quotations are simulated.'], ['External resources', 'Product photography and fonts may load from external image and font providers. Those requests are governed by their respective policies. No payment gateway is connected.'], ['Your local data', 'Clear this site’s browser storage to remove demo records and artwork. Signing out does not delete local order history. A full privacy policy, retention rules and customer rights process are required before backend launch.']],
    'Terms and Conditions': [['Using this preview', 'MANOC is presented as a fashion and custom printing brand. This website is an interactive frontend demonstration. Sample prices, product specifications, availability, quotes and timelines are not a binding live offer.'], ['Orders & payment', 'Demo COD checkout creates a browser-only order record. It does not create a purchase contract, payment obligation, production request or delivery. Final sale, tax and fulfilment terms will be published before live ordering.'], ['Artwork & approvals', 'Only submit artwork you own or are authorised to reproduce. Check spelling, print zones, fixed print sizes, variants and size-wise quantities before approving a quotation. Live workflows will require final production terms.'], ['Support & final policies', 'Verified contact information, legal business details and final policies must be supplied by MANOC before launch. This draft is intended as a layout and user-experience foundation, not legal advice.']],
  };
  return <section className="mx-auto max-w-5xl px-5 py-14 md:px-10"><p className="mb-4 text-xs tracking-widest text-stone-600">THE DETAILS THAT MATTER</p><h1 className="text-4xl font-medium leading-tight tracking-tight md:text-5xl">{page}</h1><p className="mt-6 border-l-2 border-stone-400 pl-5 text-sm leading-7 text-stone-600">Preview policy · pending final MANOC approval before launch. This website does not process real orders or payments.</p><div className="mt-10 space-y-9">{content[page]?.map(([title, text], index) => <section key={title} className="border-t border-stone-200 pt-6"><h2 className="text-xl font-medium"><span className="mr-4 text-sm text-stone-600">0{index + 1}</span>{title}</h2><p className="mt-4 max-w-3xl text-sm leading-8 text-stone-600">{text}</p></section>)}</div><div className="mt-10 bg-[#eeede6] p-6"><h2 className="text-xl">Questions about the details?</h2><button onClick={contact} className="mt-3 inline-flex min-h-11 items-center gap-3 text-sm underline">Contact MANOC <Icon name="arrow" /></button></div></section>;
}
const categories = ['All', 'T-shirts', 'Pants', 'Mouse pads', 'Mugs'];
const button = 'inline-flex min-h-12 items-center justify-center gap-5 bg-[#20221f] px-7 text-sm font-medium text-white transition-colors hover:bg-[#44473f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:ring-stone-600';
const productPhoto = (p: Product, width = 1000) => p.id === 5 ? '/images/manoc-printed-campaign.png' : `https://images.unsplash.com/${p.image}?auto=format&fit=crop&w=${width}&q=90`;
function variantStock(p: Product, colour: number, material: number, size: string) {
  if (!p.inStock || colour < 0 || material < 0 || !size || !p.sizes.includes(size)) return 0;
  if ((p.id + colour + material + p.sizes.indexOf(size)) % 7 === 0) return 0;
  return 3 + ((p.id * 3 + colour * 2 + material + p.sizes.indexOf(size)) % 16);
}
type PrintZone = { name: string; side: string; sizes: string[]; x: number; y: number };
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
type Artwork = { id: string; name: string; type: string; bytes: number; data: string };
function sampleEnquiries(): CustomEnquiry[] {
  const art: Artwork = { id: 'sample-studio-art', name: 'studio-collective.svg', bytes: 220, type: 'image/svg+xml', data: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#eeede6"/><text x="200" y="140" font-family="serif" font-size="48" text-anchor="middle" fill="#292d26">studio</text><text x="200" y="185" font-family="sans-serif" font-size="18" letter-spacing="5" text-anchor="middle" fill="#292d26">COLLECTIVE / 01</text></svg>')}` };
  return (['Quotation Ready', 'Under Review', 'Submitted', 'Accepted', 'Rejected'] as EnquiryStatus[]).map((status, index) => ({
    reference: `DEMO-ENQ-00${index + 1}`, createdAt: new Date(Date.now() - (index + 1) * 86400000).toISOString(), status,
    product: products[0].name, image: productPhoto(products[0], 500), colour: 'Off-white', material: 'Cotton · 220 gsm',
    quantities: { S: 2, M: 3, L: 2 }, total: 7, zones: { Front: { size: 'A4 · 21 × 29.7 cm', art: art.id }, Back: { size: 'A4 · 21 × 29.7 cm', art: art.id } }, artwork: [art],
    contact: { name: 'Aarav Mehta', email: 'aarav@example.com', notes: ['Team launch · original studio artwork.', 'Please check print clarity on the back.', 'Our club’s next shared uniform.', 'Approved for our next workshop.', 'We are revising the artwork direction.'][index], rights: true },
    messages: [{ author: 'MANOC · demo', text: status === 'Quotation Ready' ? 'We’ve reviewed your artwork. Your sample quotation is ready below, including both print zones. Accept it when you’re ready to confirm delivery.' : 'Thanks for sharing your idea. This is a sample conversation to demonstrate the customer experience.', at: new Date(Date.now() - 3600000).toISOString() }],
    quote: ['Quotation Ready', 'Accepted', 'Rejected'].includes(status) ? { lines: [{ label: '7 cotton tees', amount: 224 }, { label: 'Front + back printing', amount: 42 }, { label: 'Artwork setup', amount: 12 }], shipping: 6 } : undefined,
    unread: status === 'Quotation Ready', demo: true,
  }));
}
function EnquiriesView({ entries, activeRef, open, update, loadSamples, order, newEnquiry }: { entries: CustomEnquiry[]; activeRef: string; open: (ref: string) => void; update: (entry: CustomEnquiry) => void; loadSamples: () => void; order: (entry: CustomEnquiry) => void; newEnquiry: () => void }) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [message, setMessage] = useState('');
  const [action, setAction] = useState<'Accepted' | 'Rejected' | null>(null);
  const entry = entries.find(e => e.reference === activeRef);
  useEffect(() => { setMessage(''); setAction(null); }, [activeRef]);
  const filtered = entries.filter(e => statusFilter === 'All' || e.status === statusFilter);
  function demoAdvance() {
    if (!entry) return;
    update({ ...entry, status: entry.status === 'Submitted' ? 'Under Review' : 'Quotation Ready', demo: true, unread: true,
      quote: entry.status === 'Submitted' ? undefined : { lines: [{ label: 'Sample product & printing package (illustrative only)', amount: 278 }], shipping: 6 },
      messages: [...entry.messages, { author: 'MANOC · demo', text: entry.status === 'Submitted' ? 'Demo update: your artwork is now under review.' : 'Demo update: your illustrative quotation is ready. These are sample amounts, not a business pricing formula.', at: new Date().toISOString() }] });
  }
  return <>
    <div className="mb-8 flex flex-wrap items-end justify-between gap-5"><div><p className="mb-3 text-xs tracking-widest text-stone-600">YOUR MANOC / CUSTOM STUDIO</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">Ideas in the making.</h1><p className="mt-4 text-sm leading-7 text-stone-600">Follow your enquiries, review quotes, and make it official when you’re ready.</p></div><button onClick={newEnquiry} className={button}>New enquiry <Icon name="plus" /></button></div>
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y border-stone-200 py-4"><p className="max-w-2xl text-sm leading-6 text-stone-600">Create Your Own: submit your artwork, receive a quotation, then accept it before placing a separate custom order. Enquiries never enter the shopping cart. Messages and admin updates are simulated in this local demo.</p><button className="min-h-11 text-sm underline underline-offset-4" onClick={loadSamples}>Load sample journeys</button></div>
    <div className="grid items-start gap-8 lg:grid-cols-[310px_minmax(0,1fr)]">
      <aside className="min-w-0"><label className="block text-sm">Enquiry status<select aria-label="Filter enquiries by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="mb-5 mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3">{['All', 'Submitted', 'Under Review', 'Quotation Ready', 'Accepted', 'Rejected'].map(s => <option key={s}>{s}</option>)}</select></label><div className="space-y-3">{filtered.map(e => <button key={e.reference} onClick={() => open(e.reference)} className={`w-full border p-5 text-left focus-visible:ring-2 ${entry?.reference === e.reference ? 'border-stone-800 bg-[#eeede6]' : 'border-stone-200 hover:border-stone-500'}`}><div className="flex justify-between gap-3 text-xs"><span>{e.reference}</span>{e.unread && <span className="font-medium text-[#405039]">NEW QUOTE</span>}</div><h2 className="mt-3 text-base font-medium">{e.product}</h2><p className="mt-2 text-sm text-stone-600">{e.total} pieces · {new Date(e.createdAt).toLocaleDateString()}</p><span className="mt-4 inline-block border border-stone-300 bg-[#faf9f6] px-2 py-1 text-xs">{e.status}</span>{e.demo && <span className="ml-2 text-xs text-stone-600">Sample</span>}</button>)}{!filtered.length && <p className="border border-dashed border-stone-300 p-6 text-sm leading-7 text-stone-600">No enquiries in this view. Create a custom brief or load the sample journeys.</p>}</div></aside>
      {!entry ? <div className="flex min-h-96 flex-col items-center justify-center border border-stone-200 bg-[#f1f0ea] p-8 text-center"><span className="font-serif text-5xl italic">Every idea starts somewhere.</span><p className="mt-5 max-w-sm text-sm leading-7 text-stone-600">Select an enquiry to see its artwork, messages and quotation. Or explore sample states, from submission to acceptance.</p><button className={`${button} mt-7`} onClick={loadSamples}>Explore sample enquiries <Icon name="arrow" /></button></div> : <article className="min-w-0 border border-stone-200 p-5 md:p-8">
        <div className="flex flex-wrap justify-between gap-4"><div><p className="text-xs tracking-widest text-stone-600">{entry.reference} · ENQUIRY, NOT AN ORDER</p><h2 className="mt-3 text-2xl font-medium tracking-tight">{entry.product}</h2></div><span className="h-fit border border-stone-300 bg-[#eeede6] px-3 py-2 text-xs">{entry.status}</span></div>
        <div className="mt-6 flex gap-5"><Photo src={entry.image} alt={entry.product} className="h-28 w-24 shrink-0 bg-stone-200 object-cover" /><div className="min-w-0 text-sm leading-7 text-stone-600"><p>{entry.colour} · {entry.material}</p><p>{Object.entries(entry.quantities).filter(([, q]) => q).map(([s, q]) => `${s}: ${q}`).join(' · ')} · {entry.total} total</p><p className="mt-2 whitespace-pre-line break-words">{entry.contact.notes}</p></div></div>
        <CustomDetails enquiry={entry} />
        <section className="mt-6 border-t border-stone-200 pt-6"><h3 className="text-xl font-medium">Your quotation</h3>{entry.quote ? <><p className="mt-2 text-xs leading-6 text-stone-600">Illustrative demo quotation · USD · not a live offer. No additional demo tax.</p><div className="mt-5 space-y-4 text-sm">{entry.quote.lines.map(line => <div key={line.label} className="flex justify-between gap-4"><span>{line.label}</span><span>{money(line.amount)}</span></div>)}<div className="flex justify-between"><span>Delivery</span><span>{money(entry.quote.shipping)}</span></div><div className="flex justify-between border-t border-stone-300 pt-4 text-lg font-medium"><span>Total</span><span>{money(quoteSubtotal(entry) + entry.quote.shipping)}</span></div></div>
          {entry.status === 'Quotation Ready' && <div className="mt-6 grid gap-3 sm:grid-cols-2"><button className={button} onClick={() => setAction('Accepted')}>Accept Quotation <Icon name="check" /></button><button className="min-h-12 border border-stone-800 px-5 text-sm hover:bg-stone-100 focus-visible:ring-2" onClick={() => setAction('Rejected')}>Reject Quotation</button></div>}
          {entry.status === 'Accepted' && !entry.orderRef && <div className="mt-6"><p className="mb-4 text-sm leading-7 text-stone-600">Quotation accepted. Your order is not placed yet. Review this accepted brief and confirm delivery in the separate custom-order step. Your retail cart is not affected.</p><button className={`${button} w-full`} onClick={() => order(entry)}>Continue with accepted quotation <Icon name="arrow" /></button></div>}
          {entry.orderRef && <div className="mt-6 border border-stone-300 bg-[#eeede6] p-4 text-sm">Linked order: <a href={`#order-confirmation/${entry.orderRef}`} className="inline-flex min-h-11 items-center underline">{entry.orderRef}</a></div>}
          {entry.status === 'Rejected' && <p className="mt-5 border border-stone-200 p-4 text-sm leading-7 text-stone-600">Quotation declined. No order or charge was created. You can discuss a revised brief below or start a new enquiry.</p>}
        </> : <p className="mt-4 text-sm leading-7 text-stone-600">No quotation yet. Your brief {entry.status === 'Submitted' ? 'has been submitted in this local demo' : 'is under review in this demo'}. No amount is due and no order has been placed.</p>}</section>
        <section className="mt-8 border-t border-stone-200 pt-6"><h3 className="text-xl font-medium">A conversation, not a guessing game.</h3><p className="mt-2 text-xs leading-6 text-stone-600">Messages are saved on this device only. MANOC replies are clearly labelled demo messages.</p><div role="log" aria-label="Enquiry conversation" aria-live="polite" className="my-5 max-h-96 space-y-4 overflow-y-auto">{entry.messages.length ? entry.messages.map((m, i) => <div key={`${m.at}-${i}`} className={`max-w-[95%] p-4 ${m.author === 'You' ? 'ml-auto bg-[#e6e7df]' : 'bg-stone-100'}`}><p className="flex flex-wrap justify-between gap-2 text-xs text-stone-600"><span className="font-medium">{m.author}</span><time dateTime={m.at}>{new Date(m.at).toLocaleString()}</time></p><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">{m.text}</p></div>) : <p className="text-sm text-stone-600">No messages yet. Add a note about your brief.</p>}</div>
          <form onSubmit={e => { e.preventDefault(); if (!message.trim()) return; update({ ...entry, messages: [...entry.messages, { author: 'You', text: message.trim(), at: new Date().toISOString() }] }); setMessage(''); }}><label className="block text-sm">Your message<textarea value={message} required maxLength={2000} rows={3} onChange={e => setMessage(e.target.value)} placeholder="Ask about your print, artwork, or quotation…" className="mt-2 w-full border border-stone-300 bg-transparent p-3 text-sm focus-visible:ring-2" /></label><button disabled={!message.trim()} className={`${button} mt-3 disabled:bg-stone-500`} type="submit">Send message <Icon name="arrow" /></button></form>
        </section>
        <details className="mt-8 border-t border-stone-200 pt-4"><summary className="min-h-11 cursor-pointer content-center text-xs text-stone-600">Frontend demo controls — simulate an admin update</summary><div className="mt-3 flex flex-wrap gap-3">{['Submitted', 'Under Review'].includes(entry.status) && <button onClick={demoAdvance} className="min-h-11 border border-stone-300 px-3 text-sm">{entry.status === 'Submitted' ? 'Simulate Under Review' : 'Simulate Quotation Ready'}</button>}<button onClick={() => update({ ...entry, unread: true, messages: [...entry.messages, { author: 'MANOC · demo', text: 'Demo reply: thanks for your note. We’ll confirm artwork placement and production details before a real order is processed.', at: new Date().toISOString() }] })} className="min-h-11 border border-stone-300 px-3 text-sm">Simulate admin reply</button></div></details>
      </article>}
    </div>
    {action && entry && <Modal title={action === 'Accepted' ? 'Accept this quotation?' : 'Reject this quotation?'} close={() => setAction(null)}><p className="text-sm leading-7 text-stone-600">{action === 'Accepted' ? `You’re accepting a demo quotation of ${money(quoteSubtotal(entry) + (entry.quote?.shipping || 0))}. You will still need to confirm your address and place the COD order.` : 'No order will be created. Your enquiry and conversation will remain available for reference.'}</p><div className="mt-7 flex flex-wrap gap-3"><button className={button} onClick={() => { update({ ...entry, status: action, unread: false, messages: [...entry.messages, { author: 'You', text: `Quotation ${action.toLowerCase()} in frontend demo.`, at: new Date().toISOString() }] }); setAction(null); }}>{action === 'Accepted' ? 'Confirm acceptance' : 'Confirm rejection'}</button><button className="min-h-12 px-4 text-sm underline" onClick={() => setAction(null)}>Keep reviewing</button></div></Modal>}
  </>;
}
function CustomStudio({ initialProduct, onSubmit }: { initialProduct: string; onSubmit: (entry: CustomEnquiry) => Promise<void> }) {
  const available = products.filter(p => p.customisable);
  const [productId, setProductId] = useState(available.find(p => p.name === initialProduct)?.id || available[0].id);
  const product = available.find(p => p.id === productId)!;
  const config = printSetup[product.category];
  const [step, setStep] = useState(0);
  const [colour, setColour] = useState(0);
  const [material, setMaterial] = useState(0);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [zones, setZones] = useState<Record<string, { size: string; art: string }>>({});
  const [side, setSide] = useState(config.zones[0].side);
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [contact, setContact] = useState({ name: '', email: '', notes: '', rights: false });
  const [saved, setSaved] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const total = Object.values(quantities).reduce((sum, q) => sum + q, 0);
  const steps = ['Product', 'Quantities', 'Print zones', 'Print sizes', 'Artwork', 'Review'];
  const field = 'mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600';
  const outline = 'inline-flex min-h-11 items-center justify-center gap-2 border border-stone-300 px-4 text-sm hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-stone-600';
  function go(next: number) { setStep(next); setError(''); requestAnimationFrame(() => heading.current?.focus()); }
  function selectProduct(id: number) {
    const next = available.find(p => p.id === id)!;
    setProductId(id); setColour(0); setMaterial(0); setQuantities({}); setZones({}); setSide(printSetup[next.category].zones[0].side); setError(''); setSaved('');
    // Artwork is intentionally retained so it can be reused after changing the canvas.
  }
  function toggleZone(name: string) {
    setZones(old => { const next = { ...old }; if (next[name]) delete next[name]; else next[name] = { size: '', art: '' }; return next; });
  }
  function validate(index: number) {
    if (index === 0 && !product.inStock) return 'This product is unavailable. Please choose another canvas.';
    if (index === 1 && (!total || Object.entries(quantities).some(([s, q]) => q > 0 && !variantStock(product, colour, material, s)))) return 'Add at least one item in an available size.';
    if (index === 2 && !Object.keys(zones).length) return 'Select at least one print zone.';
    if (index === 3 && Object.values(zones).some(z => !z.size)) return 'Choose a fixed print size for every selected zone.';
    if (index === 4 && (uploading || !artworks.length || artworks.length > config.maxDesigns || Object.values(zones).some(z => !artworks.some(a => a.id === z.art)))) return uploading ? 'Please wait for your artwork to finish loading.' : `Upload 1–${config.maxDesigns} designs and assign artwork to every print zone.`;
    return '';
  }
  async function upload(files: FileList | null, replace?: string) {
    if (!files?.length) return;
    const chosen = Array.from(files);
    if (artworks.length + chosen.length - (replace ? 1 : 0) > config.maxDesigns) { setError(`This product supports up to ${config.maxDesigns} designs. Remove a design before adding another.`); return; }
    if (chosen.some(f => !['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(f.type) || f.size > 10 * 1024 * 1024)) { setError('Choose PNG, JPG, WebP or PDF files, each up to 10 MB.'); return; }
    setUploading(true); setError('');
    try {
      const loaded = await Promise.all(chosen.map(f => new Promise<Artwork>((resolve, reject) => {
        const reader = new FileReader(); reader.onerror = () => reject(new Error('Could not read your file. Please try again.'));
        reader.onload = () => resolve({ id: replace || crypto.randomUUID(), name: f.name, type: f.type, bytes: f.size, data: String(reader.result) }); reader.readAsDataURL(f);
      })));
      setArtworks(old => replace ? old.map(a => a.id === replace ? loaded[0] : a) : [...old, ...loaded]);
    } catch { setError('Could not read your artwork. Please try again.'); } finally { setUploading(false); }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    for (let i = 0; i < 5; i++) { const message = validate(i); if (message) { go(i); setError(message); return; } }
    if (!contact.name.trim() || !contact.email.trim() || !contact.rights) { setError('Enter your name and email, and confirm your artwork rights.'); return; }
    const reference = uid('ENQ');
    const record: CustomEnquiry = { reference, createdAt: new Date().toISOString(), status: 'Submitted', product: product.name, image: productPhoto(product, 500), colour: product.colorNames[colour], material: product.materials[material].name, quantities, total, zones, artwork: artworks, contact, messages: [] };
    setUploading(true);
    try { await onSubmit(record); setSaved(''); setStep(0); setQuantities({}); setZones({}); setArtworks([]); setError(''); }
    catch { setError('Could not save your enquiry on this device. Browser storage may be unavailable or full.'); }
    finally { setUploading(false); }
  }
  const previewArtwork = (zone: string) => artworks.find(a => a.id === zones[zone]?.art);
  return <section className="mx-auto max-w-[1440px] px-5 py-12 md:px-10 lg:px-16">
    <p className="mb-4 text-xs tracking-[0.18em] text-stone-600">THE MANOC CUSTOM STUDIO</p><div className="flex flex-wrap items-end justify-between gap-5"><div><h1 className="text-4xl font-medium tracking-tight md:text-5xl">Your idea. <span className="font-serif italic font-normal">Made personal.</span></h1><p className="mt-4 max-w-2xl text-sm leading-7 text-stone-600">From a single piece to your whole crew. Build your print brief, one clear step at a time.</p></div><span className="border border-stone-300 px-3 py-2 text-xs">ENQUIRY ONLY · NO PAYMENT</span></div>
    <nav aria-label="Customisation progress" className="my-9 grid grid-cols-3 gap-2 border-y border-stone-200 py-4 md:grid-cols-6">{steps.map((label, index) => <button key={label} onClick={() => { if (index <= step) go(index); else { for (let i = 0; i < index; i++) { const message = validate(i); if (message) { go(i); setError(message); return; } } go(index); } }} aria-current={step === index ? 'step' : undefined} className={`flex min-h-12 items-center gap-2 px-2 text-left text-sm focus-visible:ring-2 ${step === index ? 'bg-[#292d26] text-white' : 'text-stone-600 hover:bg-stone-200'}`}><span className="text-xs">{String(index + 1).padStart(2, '0')}</span>{label}</button>)}</nav>
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
      <aside className="min-w-0 lg:sticky lg:top-6">
        <div className="bg-[#e8e5dd] p-5"><div className="flex flex-wrap justify-between gap-2"><span className="py-3 text-xs tracking-widest">YOUR CANVAS</span><div className="flex gap-1">{Array.from(new Set(config.zones.map(z => z.side))).map(view => <button key={view} aria-pressed={side === view} onClick={() => setSide(view)} className={`min-h-11 px-3 text-sm focus-visible:ring-2 ${side === view ? 'bg-[#faf9f6]' : 'hover:bg-stone-300'}`}>{view} view</button>)}</div></div>
          <div className="relative mx-auto aspect-[1.25] w-full max-w-md"><svg viewBox="0 0 300 240" role="img" aria-label={`${product.name}, ${side.toLowerCase()} preview with ${config.zones.filter(z => z.side === side && zones[z.name]).length} selected print zones`} className="h-full w-full drop-shadow-sm">
            {product.category === 'T-shirts' ? <><path d="m95 25-75 45 30 50 40-20v120h120V100l40 20 30-50-75-45-30 15h-50Z" fill={product.colors[colour]} stroke="#777066" strokeWidth="1" /><path d={side === 'Back' ? 'M125 28q25 14 50 0' : 'M125 28q25 38 50 0'} fill="none" stroke="#777066" strokeWidth="2" /></> : product.category === 'Mugs' ? <><path d="M218 70h32v95h-32" stroke={product.colors[colour]} strokeWidth="18" fill="none" /><rect x="65" y="45" width="155" height="160" rx="12" fill={product.colors[colour]} stroke="#777066" /></> : <rect x="20" y="40" width="260" height="160" rx="8" fill={product.colors[colour]} stroke="#777066" />}
          </svg>
          {config.zones.filter(z => z.side === side).map(zone => { const art = previewArtwork(zone.name); return <button key={zone.name} onClick={() => { toggleZone(zone.name); setError(''); }} aria-pressed={!!zones[zone.name]} aria-label={`${zones[zone.name] ? 'Remove' : 'Select'} ${zone.name} print zone`} style={{ left: `${zone.x}%`, top: `${zone.y}%` }} className={`absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-dashed px-2 text-xs focus-visible:ring-2 ${zones[zone.name] ? 'border-stone-800 bg-[#faf9f6]' : 'border-stone-500 bg-[#faf9f6]'}`}>{art?.type.startsWith('image/') ? <Photo src={art.data} alt={art.name} className="h-12 w-12 object-contain" /> : <span>{zones[zone.name] ? '✓ ' : '+ '}{zone.name}</span>}</button>; })}
          </div><p className="text-center text-xs leading-6 text-stone-600">Tap a print zone to select it. Placement is illustrative, not to scale.</p>
        </div>
        <div className="border-x border-b border-stone-200 p-5"><h2 className="text-lg font-medium">{product.name}</h2><p className="mt-2 text-sm leading-6 text-stone-600">{product.colorNames[colour]} · {product.materials[material].name}</p><div className="mt-4 flex justify-between border-t border-stone-200 pt-4 text-sm"><span>{total} pieces · {Object.keys(zones).length} print zones</span><span className="font-medium">Quote pending</span></div><p className="mt-3 text-xs leading-6 text-stone-600">Sample print configuration. No custom-print rates are configured. Your final estimate must be confirmed by the MANOC team.</p></div>
      </aside>
      <div className="min-w-0">
        {saved ? <div className="border border-stone-300 p-7"><Icon name="check" /><h2 className="mt-5 text-3xl tracking-tight">Your brief is ready.</h2><p className="mt-4 text-sm leading-7 text-stone-600">Reference {saved}. Your enquiry summary was saved on this device only. It has not been sent to MANOC. Artwork remains in this session and must be reattached after leaving.</p><p className="mt-4 text-sm leading-7 text-stone-600">Admin delivery and quote confirmation are not connected in this preview. No payment or production has been initiated.</p><button className={`${outline} mt-6`} onClick={() => { setSaved(''); go(5); }}>Edit enquiry</button></div> : <>
        <p className="mb-3 text-xs tracking-widest text-stone-600">STEP {step + 1} OF 6</p><h2 ref={heading} tabIndex={-1} className="mb-3 text-3xl font-medium tracking-tight outline-none">{['Choose your canvas.', 'A fit for everyone.', 'Where should it go?', 'Find the right scale.', 'Bring your artwork.', 'One last look.'][step]}</h2>
        <p className="mb-7 text-sm leading-7 text-stone-600">{['Select your product, colour and material. All options are required.', 'Add quantities to each size you need. Zero means that size is not included.', 'Select one or more available zones. Switch views to see the back.', 'Choose a configured fixed print size for each selected zone.', `Upload up to ${config.maxDesigns} designs, then assign a design to each print zone.`, 'Review every detail. Pricing is an estimate only and will be confirmed by the team.'][step]}</p>
        {error && <div role="alert" className="mb-6 border-l-2 border-red-700 bg-red-50 p-4 text-sm leading-6 text-red-800">{error}</div>}
        {step === 0 && <div className="space-y-6"><label className="block text-sm">Product *<select className={field} value={product.id} onChange={e => selectProduct(Number(e.target.value))}>{available.map(p => <option key={p.id} value={p.id} disabled={!p.inStock}>{p.name}{!p.inStock ? ' — unavailable' : ''}</option>)}</select></label><label className="block text-sm">Colour *<select className={field} value={colour} onChange={e => { setColour(Number(e.target.value)); setQuantities({}); }}>{product.colorNames.map((c, i) => <option key={c} value={i}>{c}</option>)}</select></label><label className="block text-sm">Material *<select className={field} value={material} onChange={e => { setMaterial(Number(e.target.value)); setQuantities({}); }}>{product.materials.map((m, i) => <option key={m.name} value={i}>{m.name}</option>)}</select></label><p className="border border-stone-200 p-4 text-sm leading-7 text-stone-600">Custom artwork replaces any predefined design. Changing product resets quantities and print zones; uploaded artwork is kept for reuse.</p></div>}
        {step === 1 && <div><div className="divide-y divide-stone-200 border-y border-stone-200">{product.sizes.map(s => { const enabled = variantStock(product, colour, material, s) > 0; return <label key={s} className="flex min-h-20 items-center justify-between gap-4 py-3 text-sm"><span className={enabled ? 'font-medium' : 'text-stone-600 line-through'}>{s}{!enabled && ' — unavailable'}</span><input aria-label={`Quantity for ${s}`} type="number" min="0" step="1" max="9999" disabled={!enabled} value={quantities[s] || 0} onChange={e => setQuantities({ ...quantities, [s]: Math.max(0, Math.min(9999, Math.floor(Number(e.target.value)) || 0)) })} className="min-h-12 w-24 border border-stone-300 bg-transparent px-3 text-center focus-visible:ring-2 disabled:bg-stone-100" /></label>; })}</div><p aria-live="polite" className="mt-5 flex justify-between text-lg font-medium"><span>Total quantity</span><span>{total} pieces</span></p><p className="mt-4 text-xs leading-6 text-stone-600">Bulk quantities are requests, not reserved stock. Availability will be confirmed with your quote.</p></div>}
        {step === 2 && <div className="grid gap-3 sm:grid-cols-2">{config.zones.map(zone => <button key={zone.name} aria-pressed={!!zones[zone.name]} onClick={() => { toggleZone(zone.name); setSide(zone.side); }} className={`${outline} min-h-20 justify-between ${zones[zone.name] ? 'border-stone-800 bg-stone-100' : ''}`}><span className="text-left">{zone.name}<span className="mt-1 block text-xs text-stone-600">{zone.side} view</span></span><Icon name={zones[zone.name] ? 'check' : 'plus'} /></button>)}</div>}
        {step === 3 && <div className="space-y-6">{Object.keys(zones).map(name => <label key={name} className="block text-sm">{name} — print size *<select className={field} value={zones[name].size} onChange={e => setZones({ ...zones, [name]: { ...zones[name], size: e.target.value } })}><option value="">Choose a print size</option>{config.zones.find(z => z.name === name)?.sizes.map(s => <option key={s}>{s}</option>)}</select></label>)}</div>}
        {step === 4 && <div className="space-y-6"><label className="block border border-dashed border-stone-400 p-5 text-sm">Add artwork *<input type="file" multiple accept="image/png,image/jpeg,image/webp,application/pdf" disabled={uploading} className="mt-4 min-h-11 w-full text-sm file:mr-3 file:border-0 file:bg-stone-200 file:px-3 file:py-3" onChange={e => { void upload(e.target.files); e.target.value = ''; }} /><span className="mt-3 block text-xs leading-6 text-stone-600">PNG, JPG, WebP or PDF · up to 10 MB per file · {artworks.length}/{config.maxDesigns} designs. Transparent PNG, 300 DPI recommended. PDF files are listed without an image preview.</span></label>{uploading && <p role="status" className="text-sm">Reading artwork…</p>}
          {artworks.map(art => <div key={art.id} className="flex min-w-0 gap-4 border border-stone-200 p-4">{art.type.startsWith('image/') ? <Photo src={art.data} alt={art.name} className="h-20 w-20 shrink-0 bg-stone-100 object-contain" /> : <span className="flex h-20 w-20 shrink-0 items-center justify-center bg-stone-200 text-sm">PDF</span>}<div className="min-w-0 flex-1"><p className="break-all text-sm font-medium">{art.name}</p><p className="mt-1 text-xs text-stone-600">{(art.bytes / 1024 / 1024).toFixed(2)} MB</p><div className="flex flex-wrap gap-4"><label className="relative flex min-h-11 cursor-pointer items-center text-sm underline">Replace<input aria-label={`Replace ${art.name}`} type="file" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={uploading} className="absolute inset-0 w-full cursor-pointer opacity-0 focus-visible:outline-2" onChange={e => { void upload(e.target.files, art.id); e.target.value = ''; }} /></label><button className="min-h-11 text-sm underline" onClick={() => { setArtworks(old => old.filter(a => a.id !== art.id)); setZones(old => Object.fromEntries(Object.entries(old).map(([n, z]) => [n, { ...z, art: z.art === art.id ? '' : z.art }]))); }}>Remove</button></div></div></div>)}
          {Object.keys(zones).map(name => <label key={name} className="block text-sm">Artwork for {name} *<select className={field} value={zones[name].art} onChange={e => setZones({ ...zones, [name]: { ...zones[name], art: e.target.value } })}><option value="">Assign a design</option>{artworks.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>)}
        </div>}
        {step === 5 && <form id="custom-review" onSubmit={submit} className="space-y-6">
          {[
            { title: 'Product & variants', text: `${product.name} · ${product.colorNames[colour]} · ${product.materials[material].name}`, edit: 0 },
            { title: `Size-wise quantities · ${total} total`, text: Object.entries(quantities).filter(([, q]) => q > 0).map(([s, q]) => `${s}: ${q}`).join(' · '), edit: 1 },
            { title: 'Print zones & sizes', text: Object.entries(zones).map(([n, z]) => `${n}: ${z.size} → ${artworks.find(a => a.id === z.art)?.name || 'Not assigned'}`).join('\n'), edit: 3 },
            { title: 'Uploaded artwork', text: artworks.map(a => a.name).join(', '), edit: 4 },
          ].map(row => <div key={row.title} className="border-b border-stone-200 pb-4"><div className="flex justify-between gap-3"><h3 className="text-sm font-medium">{row.title}</h3><button type="button" onClick={() => go(row.edit)} className="min-h-11 shrink-0 text-sm underline">Edit</button></div><p className="whitespace-pre-line break-words text-sm leading-7 text-stone-600">{row.text}</p></div>)}
          <div className="bg-[#eeede6] p-5"><div className="flex flex-wrap justify-between gap-3 text-sm font-medium"><span>Estimated custom total</span><span>To be confirmed</span></div><p className="mt-3 text-sm leading-7 text-stone-600">Custom pricing is not configured. Product, printing, setup, tax and delivery costs will be included in the admin-confirmed quote. No amount is due now.</p></div>
          <div className="grid gap-5 sm:grid-cols-2">{(['name', 'email'] as const).map(key => <label key={key} className="text-sm">{key === 'name' ? 'Your name *' : 'Email address *'}<input required type={key === 'email' ? 'email' : 'text'} autoComplete={key} value={contact[key]} onChange={e => setContact({ ...contact, [key]: e.target.value })} className={field} /></label>)}</div>
          <label className="block text-sm">Notes or preferred delivery date<textarea value={contact.notes} onChange={e => setContact({ ...contact, notes: e.target.value })} rows={3} className={`${field} py-3`} /></label>
          <label className="flex min-h-11 items-start gap-3 text-sm leading-6"><input type="checkbox" required checked={contact.rights} onChange={e => setContact({ ...contact, rights: e.target.checked })} className="mt-1 h-4 w-4 shrink-0 accent-stone-800" />I own or have permission to reproduce this artwork. *</label>
          <p className="text-xs leading-6 text-stone-600">Frontend demo: enquiry details and artwork are saved on this device. Nothing is sent to MANOC or an administrator.</p>
        </form>}
        <div className="mt-9 flex flex-wrap justify-between gap-4 border-t border-stone-200 pt-6"><button disabled={step === 0 || uploading} className={`${outline} disabled:cursor-not-allowed disabled:text-stone-500`} onClick={() => go(step - 1)}>Back</button>{step < 5 ? <button disabled={uploading} className={button} onClick={() => { const message = validate(step); if (message) setError(message); else go(step + 1); }}>Continue <Icon name="arrow" /></button> : <button disabled={uploading} type="submit" form="custom-review" className={button}>{uploading ? 'Saving enquiry…' : 'Submit Custom Enquiry'} <Icon name="arrow" /></button>}</div>
        </>}
      </div>
    </div>
  </section>;
}
type DesignProduct = {
  type: 'T-shirt' | 'Mug' | 'Mouse Pad'; material: string; price: number; sizes: string[];
  colours: { name: string; hex: string; stock: Record<string, number> }[];
  placements: { side: 'front' | 'back'; position: 'large' | 'chest'; label: string }[];
};
type ReadyDesign = { id: string; name: string; category: string; artwork: string; story: string; products: DesignProduct[] };
const designColours = [{ name: 'Off-white', hex: '#eee9dd' }, { name: 'Washed black', hex: '#343632' }, { name: 'Sand', hex: '#c6b69a' }, { name: 'Sage', hex: '#929982' }];
function configuredProduct(type: DesignProduct['type'], price: number, colours: number[], bothSides = false, soldOut = false): DesignProduct {
  const sizes = type === 'T-shirt' ? ['XS', 'S', 'M', 'L', 'XL', 'XXL'] : ['One size'];
  return { type, price, sizes, material: type === 'T-shirt' ? 'Heavyweight cotton · 240 gsm' : type === 'Mug' ? 'Glazed ceramic · 350 ml' : 'Fabric / rubber · 25 × 21 cm',
    colours: colours.map(index => ({ ...designColours[index], stock: Object.fromEntries(sizes.map((s, i) => [s, soldOut ? 0 : [6, 12, 18, 15, 8, 0][i]])) })),
    placements: [{ side: 'front', position: bothSides ? 'chest' : 'large', label: type === 'T-shirt' ? bothSides ? 'Left chest · 9 × 11 cm' : 'Front · 24 × 30 cm' : type === 'Mug' ? 'Front · 8 × 10 cm' : 'Top · 16 × 20 cm' }, ...(bothSides ? [{ side: 'back' as const, position: 'large' as const, label: 'Back · 24 × 30 cm' }] : [])],
  };
}
// Frontend catalogue adapter. Replace with published admin design records when connecting your backend.
const readyDesigns: ReadyDesign[] = [
  { id: 'field-notes', name: 'Field Notes', category: 'Botanical', artwork: '/designs/field-notes.svg', story: 'A small study in growing slowly. Botanical forms from the MANOC archive, made for everyday wandering.', products: [configuredProduct('T-shirt', 42, [0, 1, 3], true), configuredProduct('Mug', 24, [0])] },
  { id: 'slow-days', name: 'Slow Days Club', category: 'Typography', artwork: '/designs/slow-days.svg', story: 'For the days with no rush and nowhere else you need to be. An ode to taking your time.', products: [configuredProduct('T-shirt', 38, [0, 1, 2]), configuredProduct('Mug', 24, [0, 2])] },
  { id: 'after-hours', name: 'After Hours', category: 'Abstract', artwork: '/designs/after-hours.svg', story: 'Architectural shapes, quiet colours, a different state of mind. The everyday, after the clock stops.', products: [configuredProduct('T-shirt', 40, [0, 1]), configuredProduct('Mouse Pad', 28, [0, 1])] },
  { id: 'studio-01', name: 'Studio 01', category: 'Typography', artwork: '/designs/studio-01.svg', story: 'Independent minds. Everyday expression. A graphic signature from our first studio collection.', products: [configuredProduct('T-shirt', 42, [0, 1, 3], true), configuredProduct('Mouse Pad', 28, [0])] },
  { id: 'off-grid', name: 'Off Grid', category: 'Outdoors', artwork: '/designs/off-grid.svg', story: 'Less signal, more feeling. For your next walk, long way home, or unplanned escape.', products: [configuredProduct('T-shirt', 38, [0, 2, 3])] },
  { id: 'wave-form', name: 'Wave Form', category: 'Abstract', artwork: '/designs/wave-form.svg', story: 'A rhythm of lines for finding your own frequency. A little movement for your daily routine.', products: [configuredProduct('T-shirt', 40, [0, 1]), configuredProduct('Mouse Pad', 28, [0], false, true)] },
];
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
    const outline = type === 'T-shirt' ? [[-.24, .88], [-.62, .78], [-1, .42], [-.79, .13], [-.54, .34], [-.5, -.98], [.5, -.98], [.54, .34], [.79, .13], [1, .42], [.62, .78], [.24, .88], [.16, .73], [0, .69], [-.16, .73]] : [[-1.12, .72], [-1.12, -.72], [1.12, -.72], [1.12, .72]];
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
    const depth = type === 'T-shirt' ? .12 : .035;
    for (const face of [0, 1]) for (const ids of faces) {
      const points = ids.map(id => [...outline[id], face === 0 ? depth : -depth]);
      const uv = ids.map(id => [(outline[id][0] / (type === 'T-shirt' ? 2 : 2.24) + .5) * (face === 0 ? 1 : -1) + (face === 0 ? 0 : 1), outline[id][1] / 2 + .5]);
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
function DesignViewer({ design, product, colour, angle, setAngle }: { design: ReadyDesign; product: DesignProduct; colour: string; angle: number; setAngle: (n: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const render = useRef<() => void>(() => {});
  const rotation = useRef(angle);
  const drag = useRef<{ x: number; angle: number } | null>(null);
  const [fallback, setFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [artError, setArtError] = useState(false);
  useEffect(() => { rotation.current = angle; render.current(); }, [angle]);
  useEffect(() => {
    const node = canvas.current; if (!node) return;
    const gl = node.getContext('webgl', { alpha: true, antialias: true, preserveDrawingBuffer: true });
    if (!gl) { setFallback(true); setLoading(false); return; }
    setFallback(false); setLoading(true); setArtError(false);
    let alive = true;
    const shader = (type: number, source: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s); return s; };
    const vs = shader(gl.VERTEX_SHADER, `attribute vec3 p;attribute vec3 n;attribute vec2 uv;attribute float face;uniform float angle;uniform float aspect;varying vec2 vUV;varying float vFace;varying float light;void main(){float c=cos(angle),s=sin(angle);mat3 ry=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vec3 q=ry*p;vec3 normal=ry*n;q.yz=mat2(.992,-.126,.126,.992)*q.yz;float z=q.z-4.7;gl_Position=vec4(q.x*3.6/aspect,q.y*3.6,-1.002*z-.2002,-z);vUV=uv;vFace=face;light=.64+.36*max(0.,dot(normal,normalize(vec3(.5,.7,1.))));}`);
    const fs = shader(gl.FRAGMENT_SHADER, `precision mediump float;uniform sampler2D front;uniform sampler2D back;uniform vec3 base;varying vec2 vUV;varying float vFace;varying float light;void main(){vec3 color=vFace<.5?texture2D(front,vUV).rgb:vFace<1.5?texture2D(back,vUV).rgb:base;gl_FragColor=vec4(color*light,1.);}`);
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
      const gradient = ctx.createLinearGradient(0, 0, 1024, 0); gradient.addColorStop(0, '#00000025'); gradient.addColorStop(.5, '#ffffff12'); gradient.addColorStop(1, '#00000020'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1024, 1024);
      if (product.type !== 'Mug') { ctx.strokeStyle = '#00000008'; ctx.lineWidth = 1; for (let i = 0; i < 1024; i += 5) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i + 10); ctx.stroke(); } }
      if (artwork) product.placements.forEach(placement => {
        if (product.type === 'Mug') { if (side === 0 && placement.side === 'front') ctx.drawImage(artwork, 420, 200, 184, 624); }
        else if ((placement.side === 'front' ? 0 : 1) === side) {
          const [x, y, w, h] = product.type === 'Mouse Pad' ? [307, 190, 410, 640] : placement.position === 'chest' ? [568, 245, 95, 119] : [355, 245, 314, 393];
          ctx.drawImage(artwork, x, y, w, h);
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
    const image = new Image(); image.onload = () => { if (alive) { prepare(0, image); prepare(1, image); render.current(); setLoading(false); } };
    image.onerror = () => { if (alive) { setArtError(true); setFallback(true); setLoading(false); } }; image.src = design.artwork;
    const resize = new ResizeObserver(() => render.current()); resize.observe(node); render.current();
    return () => { alive = false; resize.disconnect(); render.current = () => {}; textures.forEach(t => gl.deleteTexture(t)); gl.deleteBuffer(buffer); gl.deleteProgram(program); gl.deleteShader(vs); gl.deleteShader(fs); };
  }, [design.id, design.artwork, product, colour]);
  const normalAngle = ((angle % 360) + 360) % 360;
  const back = normalAngle > 90 && normalAngle < 270;
  const placement = product.placements.find(p => p.side === (back ? 'back' : 'front'));
  return <div className="bg-[#e8e5dd] p-4 md:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs tracking-widest">MANOC / {fallback ? 'PRODUCT PREVIEW' : '360° PRODUCT VIEW'}</span><span className="border border-stone-400 px-2 py-1 text-xs">{Math.round(normalAngle)}°</span></div>
    <div role="slider" tabIndex={0} aria-label={`Rotate ${design.name} ${product.type}, left and right arrow keys rotate`} aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round(normalAngle) % 360} aria-valuetext={`${Math.round(normalAngle)} degrees, ${back ? 'back' : 'front'} view`} className="relative aspect-[1/1.08] w-full cursor-grab touch-pan-y select-none outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-stone-600"
      onPointerDown={e => { if (e.pointerType === 'mouse' && e.button !== 0) return; drag.current = { x: e.clientX, angle }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (drag.current) setAngle(drag.current.angle + (e.clientX - drag.current.x) * .65); }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onKeyDown={e => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { e.preventDefault(); setAngle(e.key === 'Home' ? 0 : e.key === 'End' ? 180 : angle + (e.key === 'ArrowRight' ? 15 : -15)); } }}>
      <canvas ref={canvas} data-manoc-design data-viewer-ready={!loading && !fallback} aria-hidden="true" className={`h-full w-full ${fallback ? 'invisible' : ''}`} />
      {fallback && <svg viewBox="0 0 300 300" role="img" aria-label={`${design.name}, ${back ? 'back' : 'front'} ${product.type} preview`} className="pointer-events-none absolute inset-0 h-full w-full"><path d={product.type === 'T-shirt' ? 'm100 35-70 40 25 40 35-15v155h120V100l35 15 25-40-70-40q-50 35-100 0Z' : product.type === 'Mug' ? 'M75 70h135v160H75Z M210 100h35v90h-35Z' : 'M30 65h240v170H30Z'} fill={colour} stroke="#777066" />{placement && <image href={design.artwork} x={placement.position === 'chest' ? 162 : 115} y={placement.position === 'chest' ? 90 : 110} width={placement.position === 'chest' ? 30 : 70} height={placement.position === 'chest' ? 38 : 88} />}</svg>}
      {loading && <span role="status" className="absolute bottom-5 left-1/2 -translate-x-1/2 bg-[#faf9f6] px-4 py-2 text-sm">Preparing your preview…</span>}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-400 pt-4"><div className="flex gap-2">{[['Front', 0], ['Back', 180]] .map(([title, value]) => <button key={title} aria-pressed={normalAngle === value} onClick={() => setAngle(Number(value))} className={`min-h-11 px-4 text-sm focus-visible:ring-2 ${normalAngle === value ? 'bg-[#faf9f6]' : 'hover:bg-stone-300'}`}>{title}</button>)}</div><div className="flex gap-2"><button aria-label="Rotate product left" onClick={() => setAngle(angle - 45)} className="flex h-11 w-11 items-center justify-center border border-stone-400 focus-visible:ring-2">↶</button><button aria-label="Rotate product right" onClick={() => setAngle(angle + 45)} className="flex h-11 w-11 items-center justify-center border border-stone-400 focus-visible:ring-2">↷</button></div></div>
    <p className="mt-4 text-center text-xs leading-6 text-stone-600">{artError ? 'Artwork could not load. Refresh to retry.' : fallback ? '3D is unavailable on this device. Front and back previews remain available.' : 'Drag or swipe to rotate · Arrow keys also work'}<br />Illustrative product mockup. {placement ? placement.label : 'No print configured on this side.'}</p>
  </div>;
}
function ExploreDesigns({ open }: { open: (design: ReadyDesign, product?: string) => void }) {
  const [search, setSearch] = useState(''), [category, setCategory] = useState('All'), [productType, setProductType] = useState('All products');
  const [inStockOnly, setInStockOnly] = useState(false), [sortBy, setSortBy] = useState('Featured');
  const matchingProducts = (d: ReadyDesign) => d.products.filter(p => productType === 'All products' || p.type === productType);
  const startingPrice = (d: ReadyDesign) => Math.min(...matchingProducts(d).map(p => p.price));
  const visible = readyDesigns.filter(d =>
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
    <div className="flex flex-wrap items-end justify-between gap-7"><div><h1 className="text-5xl font-medium leading-tight tracking-tight md:text-6xl">Good design.<br /><span className="font-serif italic font-normal">Already made yours.</span></h1><p className="mt-5 max-w-xl text-sm leading-7 text-stone-600">Pick an original. Find your colour. Make it an everyday favourite.<br />Ready-made MANOC designs, printed on your chosen piece — no uploads, no enquiries.</p></div><p className="max-w-56 border-l border-stone-300 pl-5 text-xs leading-6 text-stone-600">A considered collection of graphics for independent minds. Sample catalogue · admin connection pending.</p></div>
    <div className="mb-7 mt-10 flex flex-wrap items-center justify-between gap-4 border-y border-stone-200 py-5"><label className="flex min-h-12 w-full items-center gap-3 border border-stone-300 px-4 md:max-w-sm"><Icon name="search" /><input aria-label="Search MANOC designs" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a design that feels like you…" className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:ring-2" /></label><label className="text-sm">Print it on<select aria-label="Filter designs by product type" value={productType} onChange={e => setProductType(e.target.value)} className="ml-3 min-h-11 border border-stone-300 bg-transparent px-3">{['All products', 'T-shirt', 'Mug', 'Mouse Pad'].map(t => <option key={t}>{t}</option>)}</select></label></div>
    <div className="mb-7 flex flex-wrap gap-2" aria-label="Design categories">{['All', ...new Set(readyDesigns.map(d => d.category))].map(c => <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={`min-h-11 px-5 text-sm focus-visible:ring-2 ${category === c ? 'bg-[#292d26] text-white' : 'border border-stone-300 hover:bg-stone-100'}`}>{c}</button>)}</div>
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
            <span className="absolute left-3 top-3 bg-[#faf9f6] px-2 py-1 text-xs">ORIGINAL / 0{readyDesigns.indexOf(d) + 1}</span>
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
function DesignPurchase({ design, initialProduct, add, browse }: { design: ReadyDesign; initialProduct: string; add: (item: BagItem) => boolean; browse: () => void }) {
  const [productIndex, setProductIndex] = useState(() => Math.max(0, design.products.findIndex(p => p.type.toLowerCase().replace(/ /g, '-') === initialProduct))), [colourIndex, setColourIndex] = useState(0), [size, setSize] = useState(''), [quantity, setQuantity] = useState(1), [angle, setAngle] = useState(0), [added, setAdded] = useState(false);
  const product = design.products[productIndex], colour = product.colours[colourIndex];
  const chosenSize = product.sizes.length === 1 ? product.sizes[0] : size;
  const stock = colour.stock[chosenSize] || 0;
  const anyStock = product.colours.some(c => Object.values(c.stock).some(n => n > 0));
  return <section className="mx-auto max-w-[1440px] px-5 py-8 md:px-10 lg:px-16"><nav aria-label="Breadcrumb" className="mb-7 flex flex-wrap items-center gap-3 text-sm text-stone-600"><button onClick={browse} className="min-h-11 underline">Explore Designs</button><span>/</span><span>{design.name}</span></nav><div className="grid items-start gap-9 lg:grid-cols-[1.15fr_1fr] lg:gap-14"><div className="min-w-0 lg:sticky lg:top-5"><DesignViewer design={design} product={product} colour={colour.hex} angle={angle} setAngle={setAngle} /><div className="mt-5 flex gap-4 border border-stone-200 p-4"><Photo src={design.artwork} alt={`${design.name} original artwork`} className="h-24 w-20 shrink-0 object-contain" /><div><p className="text-xs tracking-widest text-stone-600">THE ORIGINAL ARTWORK</p><p className="mt-2 text-lg font-medium">{design.name}</p><p className="mt-2 text-xs leading-6 text-stone-600">The design stays fixed. Choose your piece, not a new print layout.</p></div></div></div><div className="min-w-0"><p className="mb-4 text-xs tracking-widest text-stone-600">MANOC ORIGINALS / {design.category.toUpperCase()}</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">{design.name}<span className="mt-2 block font-serif italic font-normal">For your everyday.</span></h1><div className="my-6 flex flex-wrap items-center justify-between gap-3"><p className="text-2xl">{money(product.price)}<span className="ml-2 text-sm text-stone-600">per piece</span></p><span className="border border-stone-300 px-3 py-2 text-xs">DESIGN & PRINT INCLUDED</span></div><p className="mb-7 text-sm leading-7 text-stone-600">{design.story}</p>
      <div className="space-y-6"><fieldset><legend className="mb-3 text-sm font-medium">Choose your piece</legend><div className="flex flex-wrap gap-2">{design.products.map((p, i) => <button key={p.type} aria-pressed={productIndex === i} onClick={() => { setProductIndex(i); setColourIndex(0); setSize(''); setQuantity(1); setAdded(false); }} className={`min-h-11 border px-4 text-sm focus-visible:ring-2 ${productIndex === i ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300'}`}>{p.type}{!p.colours.some(c => Object.values(c.stock).some(n => n > 0)) ? ' · sold out' : ''}</button>)}</div><p className="mt-3 text-sm text-stone-600">{product.material}</p></fieldset>
      <fieldset><legend className="mb-3 text-sm">Colour — <strong className="font-medium">{colour.name}</strong></legend><div className="flex flex-wrap gap-2">{product.colours.map((c, i) => <button key={c.name} disabled={!Object.values(c.stock).some(n => n > 0)} aria-pressed={colourIndex === i} onClick={() => { setColourIndex(i); if (!c.stock[chosenSize]) setSize(''); setQuantity(1); setAdded(false); }} className={`flex min-h-11 items-center gap-2 border px-3 text-sm focus-visible:ring-2 disabled:cursor-not-allowed disabled:line-through ${colourIndex === i ? 'border-stone-800 ring-1 ring-stone-800' : 'border-stone-300'}`}><span className="h-4 w-4 rounded-full border border-black/20" style={{ background: c.hex }} />{c.name}</button>)}</div></fieldset>
      <fieldset><legend className="mb-3 text-sm">{product.sizes.length === 1 ? 'Size' : 'Select size — required'}</legend><div className="flex flex-wrap gap-2">{product.sizes.map(s => <button key={s} disabled={!colour.stock[s]} aria-pressed={chosenSize === s} onClick={() => { setSize(s); setQuantity(1); setAdded(false); }} className={`min-h-11 min-w-11 border px-3 text-sm focus-visible:ring-2 disabled:cursor-not-allowed disabled:border-dashed disabled:bg-stone-100 disabled:text-stone-600 disabled:line-through ${chosenSize === s ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300'}`}>{s}</button>)}</div><p className="mt-2 text-xs text-stone-600">Crossed-out sizes are unavailable.</p></fieldset>
      <div className="flex flex-wrap items-center justify-between gap-4"><label className="text-sm">Quantity<input aria-label="Design product quantity" type="number" min={1} max={stock || 1} value={quantity} onChange={e => { setQuantity(Math.max(1, Math.min(stock || 1, Math.floor(Number(e.target.value)) || 1))); setAdded(false); }} className="ml-4 min-h-12 w-20 border border-stone-300 bg-transparent px-3 text-center focus-visible:ring-2" /></label><p aria-live="polite" className="text-sm text-stone-600">{!anyStock ? 'Product currently sold out' : !chosenSize ? 'Choose a size to continue' : `${stock} available · sample stock`}</p></div>
      <div className="border-y border-stone-200 py-4"><h2 className="mb-2 text-sm font-medium">Print placements · fixed for this design</h2>{product.placements.map(p => <p key={p.label} className="text-sm leading-7 text-stone-600">{p.label}</p>)}{!product.placements.some(p => p.side === 'back') && <p className="mt-2 text-xs text-stone-600">Back is intentionally unprinted.</p>}</div>
      {product.type === 'T-shirt' && <details className="border-b border-stone-200 pb-3">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-medium focus-visible:ring-2">Size guide · find your fit</summary>
        <p className="mb-3 text-sm leading-7 text-stone-600">Illustrative garment measurements in centimetres. Compare with a favourite tee laid flat. Final production measurements will be confirmed at launch.</p>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Sample T-shirt garment measurements in centimetres</caption><thead><tr>{['Size', 'Chest width', 'Length'].map(h => <th key={h} scope="col" className="border-b border-stone-300 py-3 pr-4 font-medium">{h}</th>)}</tr></thead><tbody>{product.sizes.map((s, i) => <tr key={s}><th scope="row" className="py-2 font-medium">{s}</th><td className="py-2">{48 + i * 3}</td><td className="py-2">{65 + i * 2}</td></tr>)}</tbody></table></div>
      </details>}
      <div aria-live="polite" className="bg-[#eeede6] p-4 text-sm leading-7">
        <p className="font-medium">Your selected piece</p>
        <p>{design.name} / {product.type} · {colour.name} · {chosenSize || 'Size not selected'}</p>
        <div className="mt-2 flex flex-wrap justify-between gap-2 border-t border-stone-300 pt-2"><span>{quantity} × {money(product.price)} · print included</span><strong className="font-medium">{money(quantity * product.price)}</strong></div>
        <p className="mt-1 text-stone-600">Shipping calculated at checkout.</p>
      </div>
      <button disabled={!stock || !chosenSize || quantity > stock} className={`${button} w-full disabled:cursor-not-allowed disabled:bg-stone-500`} onClick={() => {
        if (!stock || quantity > stock || !chosenSize) return;
        const selection: DesignSelection = { id: design.id, name: design.name, artwork: design.artwork, product: product.type, colour: colour.name, material: product.material, placements: product.placements.map(p => p.label) };
        const key = `design-${design.id}-${product.type}-${colour.name}-${chosenSize}`;
        let image = design.artwork;
        try { image = document.querySelector<HTMLCanvasElement>('canvas[data-manoc-design][data-viewer-ready="true"]')?.toDataURL('image/webp', .82) || image; } catch { /* Keep the original artwork if canvas snapshots are unavailable. */ }
        const item: BagItem = { key, name: `${design.name} / ${product.type}`, price: product.price, qty: quantity, size: chosenSize, color: `${colour.name} · ${product.material} · ${design.name}`, image, maxQty: stock, design: selection };
        setAdded(add(item));
      }}>{added ? 'Added to Cart' : `Add to Cart — ${money(product.price * quantity)}`}<Icon name={added ? 'check' : 'bag'} /></button>
      {added && <a href="#cart" className="flex min-h-11 items-center justify-center gap-3 text-sm underline">View Cart <Icon name="arrow" /></a>}
      <p className="text-xs leading-6 text-stone-600">Ready-made design. Direct purchase — no upload or enquiry required. Frontend demo with local cart storage; actual fulfilment is not connected.</p>
      <details className="border-t border-stone-200 pt-3"><summary className="min-h-11 cursor-pointer content-center text-sm font-medium">Care & delivery</summary><p className="text-sm leading-7 text-stone-600">{product.type === 'T-shirt' ? 'Wash inside out at 30°C. Air dry; do not iron directly on the print.' : product.type === 'Mug' ? 'Hand wash with mild soap. Avoid abrasive cleaners.' : 'Spot clean with a damp cloth and air dry flat.'} Standard demo shipping is $6, free on standard items totalling $75+. Final service details will be confirmed at launch.</p></details>
      </div>
    </div></div>
    <section aria-labelledby="more-designs-heading" className="mt-16 border-t border-stone-200 pt-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h2 id="more-designs-heading" className="text-3xl tracking-tight">Another way to <span className="font-serif italic">express yourself.</span></h2><button onClick={browse} className="min-h-11 text-sm underline focus-visible:ring-2">View the full archive</button></div>
      <div className="grid gap-5 sm:grid-cols-3">{readyDesigns.filter(d => d.id !== design.id).sort((a, b) => Number(b.category === design.category) - Number(a.category === design.category)).slice(0, 3).map(d => <a key={d.id} href={`#design-preview/${d.id}`} className="group min-w-0 focus-visible:ring-2">
        <div className="aspect-[4/3] bg-[#e8e5dd] p-6"><Photo src={d.artwork} alt={`${d.name} original graphic`} className="h-full w-full object-contain" /></div>
        <div className="flex min-h-11 items-center justify-between gap-3 pt-3"><h3 className="text-lg font-medium group-hover:underline">{d.name}</h3><Icon name="arrow" /></div>
        <p className="text-sm text-stone-600">{d.category} · From {money(Math.min(...d.products.map(p => p.price)))}</p>
      </a>)}</div>
    </section>
    </section>;
}
function ProductGallery({ product }: { product: Product }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [magnified, setMagnified] = useState(false);
  const views = [
    { title: product.id === 5 ? 'Campaign / selected botanical design' : 'Full product', image: productPhoto(product), crop: '' },
    { title: 'Detail crop', image: productPhoto(product, 1800), crop: 'scale-150' },
    { title: 'Texture crop', image: productPhoto(product, 2000), crop: 'scale-[2.2] origin-[50%_65%]' },
  ];
  return <div className="min-w-0">
    <button onClick={() => { setZoom(true); setMagnified(false); }} aria-label={`Zoom ${product.name}: ${views[active].title}`} className="relative block aspect-[4/4.65] w-full overflow-hidden bg-[#eeede8] focus-visible:ring-2 focus-visible:ring-stone-600">
      <Photo key={views[active].title} src={views[active].image} alt={`${product.name} — ${views[active].title}`} className={`h-full w-full object-cover ${views[active].crop}`} />
      <span className="absolute bottom-4 right-4 flex min-h-11 items-center gap-2 bg-[#faf9f6] px-4 text-sm"><Icon name="search" />Zoom</span>
      {product.id === 5 && <span className="absolute left-4 top-4 bg-[#faf9f6] px-3 py-2 text-xs">BOTANICAL STUDY / 01 · IVORY TEE</span>}
    </button>
    <div className="mt-4 grid grid-cols-3 gap-3">{views.map((view, index) => <button key={view.title} onClick={() => setActive(index)} aria-label={`Show ${view.title}`} aria-pressed={active === index} className={`min-w-0 border p-1 focus-visible:ring-2 ${active === index ? 'border-stone-800' : 'border-stone-300'}`}><div className="aspect-[4/3] overflow-hidden bg-stone-200"><Photo src={view.image} alt="" className={`h-full w-full object-cover ${view.crop}`} /></div><span className="block px-1 py-2 text-xs">{index === 0 ? 'Full view' : view.title}</span></button>)}</div>
    <p className="mt-3 text-xs leading-6 text-stone-600">Featured colour shown. Detail thumbnails are enlarged crops of the same photograph.{product.id === 5 ? ' Botanical design is on the ivory tee; charcoal tee shown for styling.' : ''}</p>
    {zoom && <Modal title={`${product.name} — image zoom`} close={() => setZoom(false)}>
      <div className="mb-4 flex items-center justify-between gap-3 text-sm"><span>{views[active].title}</span><button aria-pressed={magnified} onClick={() => setMagnified(!magnified)} className="min-h-11 border border-stone-300 px-4 focus-visible:ring-2">{magnified ? 'Fit image' : 'Zoom 2×'}</button></div>
      <div tabIndex={0} aria-label="Zoomed image, scroll to explore" className="max-h-[60dvh] overflow-auto bg-stone-200 focus-visible:ring-2"><div className={`${magnified ? 'w-[200%]' : 'w-full'} overflow-hidden`}><Photo src={productPhoto(product, 2400)} alt={`${product.name}, enlarged ${views[active].title}`} className={`h-auto w-full ${views[active].crop}`} /></div></div>
      <div className="mt-4 flex justify-between"><button className="min-h-11 px-3 text-sm underline" onClick={() => { setActive((active + 2) % 3); setMagnified(false); }}>Previous detail</button><button className="min-h-11 px-3 text-sm underline" onClick={() => { setActive((active + 1) % 3); setMagnified(false); }}>Next detail</button></div>
    </Modal>}
  </div>;
}
function ProductPurchase({ product, onAdd, onCustomise }: { product: Product; onAdd: (price: number, size: string, colour: string, quantity: number, stock: number) => void; onCustomise: () => void }) {
  const [colour, setColour] = useState(0);
  const [material, setMaterial] = useState(0);
  const [chosenSize, setChosenSize] = useState(product.sizes.length === 1 ? product.sizes[0] : '');
  const [quantity, setQuantity] = useState(1);
  const price = product.price + product.materials[material].extra;
  const stock = variantStock(product, colour, material, chosenSize);
  const anyStock = (c: number, m: number) => product.sizes.some(s => variantStock(product, c, m, s) > 0);
  function choose(c: number, m: number) { setColour(c); setMaterial(m); setQuantity(1); if (chosenSize && !variantStock(product, c, m, chosenSize)) setChosenSize(product.sizes.length === 1 ? product.sizes[0] : ''); }
  const optionClass = 'min-h-11 border px-3 text-sm focus-visible:ring-2 focus-visible:ring-stone-600 disabled:cursor-not-allowed disabled:border-dashed disabled:bg-stone-100 disabled:text-stone-600 disabled:line-through';
  return <div className="space-y-6">
    <div className="flex flex-wrap items-baseline justify-between gap-3"><p aria-live="polite" className="text-2xl">${price}<span className="ml-2 text-sm text-stone-600">per piece</span></p><span className="text-xs tracking-wide">DESIGN: {product.design.toUpperCase()}</span></div>
    <p className="text-sm leading-7 text-stone-600">{product.description}{product.id === 5 ? ' Botanical Study / 01 is included, printed on the ivory tee. No artwork upload needed.' : ''}</p>
    <fieldset><legend className="mb-3 text-sm">Colour — <span className="font-medium">{product.colorNames[colour]}</span></legend><div className="flex flex-wrap gap-2">{product.colors.map((c, index) => <button key={c} disabled={!anyStock(index, material)} onClick={() => choose(index, material)} aria-pressed={colour === index} className={`${optionClass} flex items-center gap-2 ${colour === index ? 'border-stone-800 ring-1 ring-stone-800' : 'border-stone-300'}`}><span className="h-4 w-4 shrink-0 rounded-full border border-black/15" style={{ background: c }} />{product.colorNames[index]}</button>)}</div></fieldset>
    <fieldset><legend className="mb-3 text-sm">Material</legend><div className="flex flex-wrap gap-2">{product.materials.map((m, index) => <button key={m.name} disabled={!anyStock(colour, index)} aria-pressed={material === index} onClick={() => choose(colour, index)} className={`${optionClass} ${material === index ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300'}`}>{m.name}{m.extra > 0 ? ` (+$${m.extra})` : ''}</button>)}</div></fieldset>
    <fieldset><legend className="mb-3 text-sm">{product.sizes.length === 1 ? 'Size' : 'Select your size — required'}</legend><div className="flex flex-wrap gap-2">{product.sizes.map(s => <button key={s} disabled={!variantStock(product, colour, material, s)} aria-pressed={chosenSize === s} onClick={() => { setChosenSize(s); setQuantity(1); }} className={`${optionClass} min-w-11 ${chosenSize === s ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300'}`}>{s}</button>)}</div><p className="mt-2 text-xs text-stone-600">Crossed-out options are unavailable for this configuration.</p></fieldset>
    <div className="flex flex-wrap items-center justify-between gap-4"><label className="text-sm">Quantity<div className="mt-2 flex w-fit items-center border border-stone-300"><button aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(q => q - 1)} className="flex h-11 w-11 items-center justify-center disabled:text-stone-500 focus-visible:ring-2" type="button"><Icon name="minus" /></button><input aria-label="Product quantity" type="number" min={1} max={stock || 1} value={quantity} onChange={e => setQuantity(Math.max(1, Math.min(stock || 1, Math.floor(Number(e.target.value)) || 1)))} className="h-11 w-14 bg-transparent text-center text-sm focus-visible:ring-2" /><button aria-label="Increase quantity" disabled={!stock || quantity >= stock} onClick={() => setQuantity(q => q + 1)} className="flex h-11 w-11 items-center justify-center disabled:text-stone-500 focus-visible:ring-2" type="button"><Icon name="plus" /></button></div></label><p aria-live="polite" className="text-sm text-stone-600">{!product.inStock ? 'Currently out of stock' : !chosenSize ? 'Choose a size to see stock' : stock ? `${stock} available · sample stock` : 'Combination unavailable'}</p></div>
    <button disabled={!stock || !chosenSize || quantity > stock} className={`${button} w-full disabled:cursor-not-allowed disabled:bg-stone-500`} onClick={() => { if (stock && chosenSize && quantity <= stock) onAdd(price, chosenSize, `${product.colorNames[colour]} · ${product.materials[material].name} · ${product.design}`, quantity, stock); }}>Add to Cart — ${price * quantity}<Icon name="bag" /></button>
    {product.customisable && <button onClick={onCustomise} className="flex min-h-12 w-full items-center justify-center gap-3 border border-stone-800 px-4 text-sm hover:bg-stone-100 focus-visible:ring-2">Customise This Product <Icon name="arrow" /></button>}
    <p className="text-xs leading-6 text-stone-600">A locally saved cart, not a live order. Prices and stock are sample data. Custom artwork is handled separately in the design studio.</p>
  </div>;
}

type Filters = { price: string; size: string; colour: string; stock: boolean };
const emptyFilters: Filters = { price: 'Any price', size: 'Any size', colour: 'Any colour', stock: false };
const displayCategory = (cat: string) => cat === 'All' ? 'All Products' : cat === 'Mouse pads' ? 'Mouse Pads' : cat;
function FilterPanel({ category, changeCategory, filters, change, reset }: { category: string; changeCategory: (c: string) => void; filters: Filters; change: (f: Filters) => void; reset: () => void }) {
  const options = [
    { key: 'price' as const, title: 'Price range', values: ['Any price', 'Under $25', '$25–$40', 'Over $40'] },
    ...(['All', 'T-shirts', 'Pants'].includes(category) ? [{ key: 'size' as const, title: 'Clothing size', values: ['Any size', 'XS', 'S', 'M', 'L', 'XL', 'XXL'] }] : []),
    { key: 'colour' as const, title: 'Colour', values: ['Any colour', 'Black', 'White', 'Sand', 'Olive'] },
  ];
  return <div className="space-y-7 text-sm">
    <div className="flex items-center justify-between"><h3 className="font-medium">Refine your everyday</h3><button onClick={reset} className="min-h-11 underline underline-offset-4">Reset</button></div>
    <fieldset className="border-t border-stone-200 pt-5"><legend className="font-medium">Category</legend><div className="mt-2">{categories.map(cat => <label key={cat} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="radio" name="category-filter" checked={cat === category} onChange={() => changeCategory(cat)} className="h-4 w-4 accent-stone-800" />{displayCategory(cat)}<span className="ml-auto text-xs text-stone-600">{products.filter(p => cat === 'All' || p.category === cat).length}</span></label>)}</div></fieldset>
    {options.map(option => <label key={option.key} className="block border-t border-stone-200 pt-5 font-medium">{option.title}<select value={filters[option.key]} onChange={e => change({ ...filters, [option.key]: e.target.value })} className="mt-3 min-h-12 w-full border border-stone-300 bg-transparent px-3 font-normal focus-visible:ring-2 focus-visible:ring-stone-600">{option.values.map(v => <option key={v}>{v}</option>)}</select></label>)}
    <fieldset className="border-t border-stone-200 pt-5"><legend className="font-medium">Availability</legend><label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={filters.stock} onChange={e => change({ ...filters, stock: e.target.checked })} className="h-4 w-4 accent-stone-800" />In stock only</label></fieldset>
    <p className="text-xs leading-6 text-stone-600">Sample collection · stock and variants shown for this storefront preview.</p>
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

export default function App() {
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
  const placing = useRef(false);
  const unread = trade.enquiries.filter(e => e.unread).length;
  useEffect(() => {
    const sync = () => {
      const parts = window.location.hash.slice(1).split('/');
      setRouteRef(parts[1] || '');
      setDesignProduct(parts[0] === 'design-preview' ? parts[2] || '' : '');
      if (parts[0] === 'product') {
        const product = products.find(p => p.slug === parts[1]);
        if (product) { setDetail(product); setPage('Product'); setSize(product.sizes[0]); setColorIndex(0); }
        else { setDetail(null); setPage('Shop'); }
      } else if (parts[0] === 'shop') {
        setDetail(null); setPage('Shop');
        setCategory(categories.find(c => c.toLowerCase().replace(/ /g, '-') === parts[1]) || 'All');
      } else {
        const next = (['Home', 'Categories', 'Customise Your Design', 'About', 'Cart', 'Checkout', 'Custom Order', 'My Enquiries', 'My Orders', 'Order Confirmation', 'Enquiry Confirmation', 'Login', 'Sign Up', 'Profile', 'Addresses', 'Account Settings', 'Bulk Orders', 'Contact', 'Explore Designs', 'Design Preview', ...policyPages] as Page[]).find(p => p.toLowerCase().replace(/ /g, '-') === parts[0]);
        setPage(next || 'Home'); setDetail(null);
      }
    };
    sync(); window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    document.title = `MANOC — ${page === 'Home' ? 'Everyday pieces. Uniquely you.' : page}`;
    const frame = requestAnimationFrame(() => { const heading = Array.from(document.querySelectorAll<HTMLElement>('main h1')).find(h => h.getClientRects().length > 0); heading?.setAttribute('tabindex', '-1'); heading?.focus({ preventScroll: true }); if (page === 'Contact' && routeRef === 'whatsapp') document.getElementById('whatsapp')?.scrollIntoView({ block: 'center' }); });
    return () => cancelAnimationFrame(frame);
  }, [page, routeRef]);
  const [bag, setBag] = useState<BagItem[]>(() => { try { return JSON.parse(localStorage.getItem('manoc-bag') || '[]'); } catch { return []; } });
  const purchaseBag = bag.filter(item => !item.custom);
  useEffect(() => { try { localWrite('manoc-bag', bag); } catch { setNotice('Browser storage is unavailable or full. Cart changes may not survive a refresh.'); } }, [bag]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 3500); return () => clearTimeout(timer); }, [notice]);
  const count = purchaseBag.reduce((total, item) => total + item.qty, 0);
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
    if (support.whatsapp) window.open(`https://wa.me/${support.whatsapp.replace(/\D/g, '')}`, '_blank', 'noopener,noreferrer');
    else { openPage('Contact', 'whatsapp'); setNotice('WhatsApp is not connected yet. Please use the contact form.'); }
  }
  function loadOrderSamples() {
    const seedEnquiries = sampleEnquiries();
    const custom = { ...seedEnquiries[3], orderRef: 'DEMO-ORDER-003' };
    const standard: BagItem = { key: 'sample-tee', name: products[0].name, price: products[0].price, qty: 2, size: 'M', color: 'Off-white · Cotton 220 gsm · Original solid', image: productPhoto(products[0], 500) };
    const made: BagItem = { key: `quote-${custom.reference}`, name: custom.product, price: quoteSubtotal(custom) / custom.total, qty: custom.total, size: 'Mixed sizes', color: `${custom.colour} · ${custom.material}`, image: custom.image, custom };
    const samples: Order[] = [2, 4, 5].map((stage, index) => {
      const createdAt = new Date(Date.now() - (7 + index) * 86400000).toISOString();
      const items = index === 2 ? [made] : [standard];
      return { reference: `DEMO-ORDER-00${index + 1}`, createdAt, items, address: sampleAddress, ...cartTotals(items), stage, updates: Array.from({ length: stage + 1 }, (_, i) => ({ stage: i, at: new Date(new Date(createdAt).getTime() + i * 86400000).toISOString() })) };
    });
    const saved = saveTrade({ orders: [...trade.orders, ...samples.filter(o => !trade.orders.some(old => old.reference === o.reference))], enquiries: trade.enquiries.some(e => e.reference === custom.reference) ? trade.enquiries.map(e => e.reference === custom.reference ? { ...e, orderRef: e.orderRef || custom.orderRef } : e) : [...trade.enquiries, custom] });
    if (saved) setNotice('Sample purchase journeys added to this browser.');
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
  function placeOrder(address: Address, customRef?: string) {
    if (placing.current) return;
    const accepted = customRef ? trade.enquiries.find(e => e.reference === customRef) : undefined;
    if (customRef && (!accepted || accepted.status !== 'Accepted' || !accepted.quote || accepted.orderRef || accepted.total <= 0)) {
      setNotice('Accept an eligible quotation in My Enquiries before placing a custom order.'); return;
    }
    const items = accepted ? [quotedItem(accepted)] : purchaseBag;
    if (!items.length || (!customRef && items.some(item => item.custom))) return;
    placing.current = true;
    const createdAt = new Date().toISOString();
    const order: Order = { reference: uid('MNC'), createdAt, items: structuredClone(items), address, ...cartTotals(items), stage: 0, updates: [{ stage: 0, at: createdAt }] };
    const refs = new Set(items.flatMap(item => item.custom ? [item.custom.reference] : []));
    const next = { orders: [order, ...trade.orders], enquiries: trade.enquiries.map(e => refs.has(e.reference) ? { ...e, orderRef: order.reference } : e) };
    try {
      localWrite('manoc-commerce', next); setTrade(next);
      setBag(old => old.filter(item => accepted ? item.custom?.reference !== accepted.reference : Boolean(item.custom)));
      localStorage.removeItem('manoc-checkout-draft'); openPage('Order Confirmation', order.reference);
    } catch { setNotice('Your demo order could not be saved. Please check browser storage and try again.'); }
    finally { placing.current = false; }
  }
  const shownOrder = trade.orders.find(order => order.reference === routeRef);
  const shownEnquiry = trade.enquiries.find(e => e.reference === routeRef);
  function navigate(next: Page, cat = 'All') {
    setPage(next); setDetail(null); setCategory(cat); setQuery(''); setFilters(emptyFilters); setMenu(false);
    window.location.hash = next === 'Shop' ? `shop/${cat.toLowerCase().replace(/ /g, '-')}` : next.toLowerCase().replace(/ /g, '-');
    window.scrollTo({ top: 0 });
  }
  function changeCategory(cat: string) { setCategory(cat); setFilters(f => ({ ...f, size: 'Any size' })); window.location.hash = `shop/${cat.toLowerCase().replace(/ /g, '-')}`; }
  function viewProduct(product: Product) { setSelected(null); setDialog(null); setDetail(product); setPage('Product'); setColorIndex(0); setSize(product.sizes[0]); window.location.hash = `product/${product.slug}`; window.scrollTo({ top: 0 }); }
  function resetFilters() { setFilters(emptyFilters); setQuery(''); }
  function add(name: string, price: number, chosenSize: string, color: string, quantity = 1, stock = Infinity) {
    const key = `${name}-${chosenSize}-${color}`;
    const existing = bag.find(p => p.key === key)?.qty || 0;
    if (existing + quantity > stock) { setNotice(`Only ${stock} available; ${existing} already in your cart.`); return; }
    const product = products.find(p => p.name === name);
    setBag(old => old.some(p => p.key === key) ? old.map(p => p.key === key ? { ...p, qty: p.qty + quantity } : p) : [...old, { key, name, price, size: chosenSize, color, qty: quantity, image: product ? productPhoto(product, 500) : undefined, maxQty: Number.isFinite(stock) ? stock : 99 }]);
    setSelected(null); setNotice('Added to your bag');
  }
  function addReadyDesign(item: BagItem) {
    const existing = bag.find(p => p.key === item.key)?.qty || 0;
    if (existing + item.qty > (item.maxQty || 0)) { setNotice(`Only ${item.maxQty} available; ${existing} already in your cart.`); return false; }
    const next = bag.some(p => p.key === item.key) ? bag.map(p => p.key === item.key ? { ...p, qty: p.qty + item.qty } : p) : [...bag, item];
    try { localWrite('manoc-bag', next); setBag(next); setNotice('MANOC design added to your cart.'); return true; }
    catch { setNotice('Could not save your configured product. Please check browser storage.'); return false; }
  }
  function showInfo(title: string, text: string) { setInfo({ title, text }); setDialog('info'); }
  function openBulk() { openPage('Bulk Orders'); }
  const searchMatches = products.filter(p => `${p.name} ${p.category} ${p.colorNames.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  const filtered = searchMatches.filter(p =>
    (category === 'All' || p.category === category) &&
    (filters.price === 'Any price' || (filters.price === 'Under $25' ? p.price < 25 : filters.price === '$25–$40' ? p.price >= 25 && p.price <= 40 : p.price > 40)) &&
    (filters.size === 'Any size' || p.sizes.includes(filters.size)) &&
    (filters.colour === 'Any colour' || p.colorNames.some(c => filters.colour === 'Black' ? /black|charcoal/i.test(c) : filters.colour === 'White' ? /white|ivory/i.test(c) : c.toLowerCase() === filters.colour.toLowerCase())) &&
    (!filters.stock || p.inStock)
  ).sort((a, b) => sort === 'Price: low to high' ? a.price - b.price : sort === 'Price: high to low' ? b.price - a.price : sort === 'Newest' ? b.id - a.id : b.popularity - a.popularity);
  const activeFilters = [
    ...(category !== 'All' ? [{ label: displayCategory(category), clear: () => changeCategory('All') }] : []),
    ...(query ? [{ label: `Search: ${query}`, clear: () => setQuery('') }] : []),
    ...(['price', 'size', 'colour'] as const).filter(k => filters[k] !== emptyFilters[k]).map(k => ({ label: filters[k], clear: () => setFilters(f => ({ ...f, [k]: emptyFilters[k] })) })),
    ...(filters.stock ? [{ label: 'In stock', clear: () => setFilters(f => ({ ...f, stock: false })) }] : []),
  ];
  const filterPanel = <FilterPanel category={category} changeCategory={changeCategory} filters={filters} change={setFilters} reset={resetFilters} />;
  function productOptions(product: Product) {
    return <ProductPurchase key={product.id} product={product}
      onAdd={(price, chosenSize, colour, quantity, stock) => add(product.name, price, chosenSize, colour, quantity, stock)}
      onCustomise={() => { setSelected(null); setCustomContext(product.name); navigate('Customise Your Design'); }} />;
  }
  function ProductCard({ product }: { product: Product }) {
    return <article className="group min-w-0 text-left">
      <div className="relative aspect-[4/4.65] overflow-hidden bg-[#eeede8]">
        <a href={`#product/${product.slug}`} onClick={() => viewProduct(product)} aria-label={`View ${product.name}`} className="block h-full focus-visible:ring-2 focus-visible:ring-inset"><Photo src={productPhoto(product, 700)} alt={product.name} className="h-full w-full object-cover mix-blend-multiply transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none" /></a>
        {(product.badge || !product.inStock) && <span className="pointer-events-none absolute left-3 top-3 bg-[#faf9f6] px-2 py-1.5 text-xs tracking-wide">{!product.inStock ? 'OUT OF STOCK' : product.badge}</span>}
        <button onClick={() => { setSelected(product); setSize(product.sizes[0]); setColorIndex(0); }} aria-label={`Quick view ${product.name}`} className="absolute bottom-3 right-3 flex min-h-11 items-center gap-2 bg-[#faf9f6] px-3 text-xs hover:bg-stone-200 focus-visible:ring-2">Quick View <Icon name="plus" /></button>
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm"><h3 className="font-medium"><a href={`#product/${product.slug}`} onClick={() => viewProduct(product)} className="inline-flex min-h-11 items-center hover:underline focus-visible:ring-2">{product.name}</a></h3><span className="flex shrink-0 items-center">From ${product.price}</span></div>
      <p className="mt-1 text-sm text-stone-600">{product.colorNames.length} colours · {product.sizes.length > 1 ? `${product.sizes[0]}–${product.sizes[product.sizes.length - 1]}` : product.category === 'Mugs' ? '350 ml' : 'One size'}</p>
      <div className="mt-3 flex gap-1.5" aria-label={`Colours: ${product.colorNames.join(', ')}`}>{product.colors.map(c => <span key={c} className="h-3 w-3 rounded-full border border-black/15" style={{ background: c }} />)}</div>
      <a href={`#product/${product.slug}`} onClick={() => viewProduct(product)} className="mt-2 inline-flex min-h-11 items-center gap-3 text-sm underline underline-offset-4 focus-visible:ring-2">View Product <Icon name="arrow" className="h-4 w-4" /></a>
    </article>;
  }
  return <div className="min-h-screen overflow-x-hidden bg-[#faf9f6] font-sans text-[#242622] selection:bg-[#d8d6c5]">
    <div className="flex min-h-8 items-center justify-center bg-[#292d26] px-4 py-2 text-center text-xs tracking-wide text-white">Made for everyday. Made to be yours. <span className="mx-3 hidden sm:inline">—</span><span className="hidden sm:inline">Free shipping on orders $75+</span></div>
    <header className="relative z-20 border-b border-stone-200 bg-[#faf9f6]">
      <div className="mx-auto flex h-22 max-w-[1500px] items-center justify-between gap-8 px-5 md:px-10 lg:px-16">
        <button onClick={() => navigate('Home')} aria-label="MANOC home" className="min-h-11 text-[33px] font-black tracking-[-2px]">MANOC<span className="ml-0.5 align-top text-sm">®</span></button>
        <nav className="hidden items-center gap-5 xl:flex" aria-label="Main navigation">{(['Home', 'Shop', 'Explore Designs', 'Categories', 'Customise Your Design', 'About'] as Page[]).map(item => <button key={item} onClick={() => navigate(item)} className={`min-h-11 border-b text-sm transition-colors hover:border-stone-600 ${page === item || (page === 'Design Preview' && item === 'Explore Designs') ? 'border-[#30352b]' : 'border-transparent'}`}>{item === 'Customise Your Design' ? 'Create Your Own' : item}</button>)}</nav>
        <div className="flex items-center gap-1 md:gap-3">{(['search', 'user', 'bag'] as IconName[]).map((name, i) => <button key={name} aria-label={['Search products', `Customer account, ${unread} new updates`, `Shopping bag, ${count} items`][i]} onClick={() => name === 'search' ? setDialog('search') : openPage(name === 'user' ? customer.signedIn ? 'Profile' : 'Login' : 'Cart')} className="relative flex min-h-11 min-w-11 items-center justify-center focus-visible:ring-2"><Icon name={name} />{((name === 'bag' && count > 0) || (name === 'user' && unread > 0 && customer.updates)) && <span className="absolute -right-1 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-stone-800 px-1 text-xs text-white">{name === 'bag' ? count : unread}</span>}</button>)}<button className="flex min-h-11 min-w-11 items-center justify-center xl:hidden" aria-label="Toggle navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name={menu ? 'close' : 'menu'} /></button></div>
      </div>
      {menu && <nav className="flex flex-col border-t border-stone-200 px-6 pb-5 xl:hidden" aria-label="Mobile navigation">{(['Home', 'Shop', 'Explore Designs', 'Categories', 'Customise Your Design', 'About', 'Bulk Orders', 'Contact', 'Profile'] as Page[]).map(item => <button key={item} className="min-h-12 text-left text-sm" onClick={() => navigate(item)}>{item === 'Profile' ? 'My Account' : item === 'Customise Your Design' ? 'Create Your Own' : item}</button>)}</nav>}
    </header>
    {unread > 0 && customer.updates && <div className="flex flex-wrap items-center justify-center gap-x-4 border-b border-stone-200 bg-[#eeede6] px-5 py-2 text-sm"><span>You have {unread} new enquiry {unread === 1 ? 'update' : 'updates'} in your demo account.</span><button onClick={() => openEnquiry(trade.enquiries.find(e => e.unread)!.reference)} className="min-h-11 underline underline-offset-4">View updates <span aria-hidden="true">↗</span></button></div>}

    <main>
      {page === 'Explore Designs' && <ExploreDesigns open={(design, product) => { window.location.hash = `design-preview/${design.id}${product && product !== 'All products' ? `/${product.toLowerCase().replace(/ /g, '-')}` : ''}`; window.scrollTo({ top: 0 }); }} />}
      {page === 'Design Preview' && (readyDesigns.find(d => d.id === routeRef) ? <DesignPurchase key={`${routeRef}-${designProduct}`} initialProduct={designProduct} design={readyDesigns.find(d => d.id === routeRef)!} add={addReadyDesign} browse={() => openPage('Explore Designs')} /> : <section className="mx-auto max-w-4xl px-5 py-16"><h1 className="text-4xl tracking-tight">That design isn’t in the archive.</h1><p className="mt-5 text-sm text-stone-600">It may no longer be available. Explore the current collection to find your next favourite.</p><button onClick={() => openPage('Explore Designs')} className={`${button} mt-7`}>Explore Designs <Icon name="arrow" /></button></section>)}
      {['Login', 'Sign Up'].includes(page) && <AccountView page={page} customer={customer} save={saveCustomer} open={openPage} />}
      {['Bulk Orders', 'Contact'].includes(page) && <SupportPage key={`${page}-${routeRef}`} bulk={page === 'Bulk Orders'} context={routeRef} whatsapp={whatsapp} />}
      {policyPages.includes(page) && <PolicyPage page={page} contact={() => openPage('Contact')} />}
      {['Cart', 'Checkout', 'Custom Order', ...accountPages, 'Order Confirmation', 'Enquiry Confirmation'].includes(page) && <section className="mx-auto max-w-[1440px] px-5 pb-16 md:px-10 lg:px-16">
        <nav aria-label="Shopping and account" className="mb-9 flex flex-wrap items-center gap-x-5 border-b border-stone-200 py-3">{(['Cart', ...accountPages] as Page[]).map(tab => <button key={tab} aria-current={page === tab ? 'page' : undefined} onClick={() => openPage(tab)} className={`min-h-11 border-b text-sm focus-visible:ring-2 ${page === tab ? 'border-stone-800 font-medium' : 'border-transparent text-stone-600'}`}>{tab === 'My Enquiries' ? 'My Custom Enquiries' : tab === 'Account Settings' ? 'Settings' : tab === 'Addresses' ? 'Saved Addresses' : tab}{tab === 'Cart' ? ` (${count})` : tab === 'My Enquiries' && unread > 0 ? ` · ${unread} new` : ''}</button>)}<span className="text-xs text-stone-600">BROWSER-ONLY DEMO</span></nav>
        {['Profile', 'Addresses', 'Account Settings'].includes(page) && <AccountView page={page} customer={customer} save={saveCustomer} open={openPage} />}
        {page === 'Cart' && <>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-3 text-xs tracking-widest text-stone-600">GOOD CHOICES, ALL TOGETHER</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">Your everyday edit.</h1></div><button onClick={() => navigate('Shop')} className="inline-flex min-h-11 items-center gap-3 border-b border-stone-500 text-sm">Continue Shopping <Icon name="arrow" /></button></div>
          <p className="mb-8 text-sm leading-7 text-stone-600">Ready-made products and MANOC designs only. Product, design, colour, size and quantity stay with each item. Customer-uploaded artwork is handled separately in My Custom Enquiries.</p>
          {bag.some(item => item.custom) && <p role="status" className="mb-6 border border-stone-300 p-4 text-sm leading-7">A quotation from an earlier session is kept separate from this cart. Your enquiry is unchanged. <button className="min-h-11 underline focus-visible:ring-2" onClick={() => openPage('My Enquiries')}>Review custom quotations</button></p>}
          {purchaseBag.length ? <div className="grid items-start gap-10 lg:grid-cols-[1.35fr_0.8fr] lg:gap-16"><div className="min-w-0 border-t border-stone-200">{purchaseBag.map(item => <CartLine key={item.key} item={item} update={qty => setBag(old => old.map(i => i.key === item.key ? { ...i, qty: Math.max(1, Math.min(item.maxQty || 99, Math.floor(qty))) } : i))} remove={() => setBag(old => old.filter(i => i.key !== item.key))} />)}</div><aside className="border border-stone-200 bg-[#eeede6] p-6 md:p-8"><h2 className="mb-7 text-2xl tracking-tight">The whole picture.</h2><OrderTotals items={purchaseBag} /><button onClick={() => openPage('Checkout')} className={`${button} mt-7 w-full`}>Proceed to COD Checkout <Icon name="arrow" /></button><p className="mt-5 text-center text-xs leading-6 text-stone-600">Cash on Delivery · No advance payment<br />Frontend preview — nothing is shipped.</p></aside></div> : <div className="flex min-h-80 flex-col items-center justify-center border-y border-stone-200 bg-[#f1f0ea] px-6 text-center"><h2 className="font-serif text-4xl italic">A little room for something good.</h2><p className="mt-4 text-sm text-stone-600">Your retail cart is empty. Choose a ready-made design to buy directly.</p><button className={`${button} mt-7`} onClick={() => navigate('Explore Designs')}>Explore Designs <Icon name="arrow" /></button><button className="mt-3 min-h-11 text-sm underline" onClick={() => openPage('My Enquiries')}>Review custom enquiries separately</button></div>}
        </>}
        {page === 'Checkout' && <><p className="mb-3 text-xs tracking-widest text-stone-600">READY-MADE PURCHASE / CASH ON DELIVERY</p><h1 className="mb-5 text-4xl font-medium tracking-tight md:text-5xl">Make it yours.</h1><p className="mb-8 text-sm leading-7 text-stone-600">Checkout is for your selected retail products and MANOC designs. No artwork upload or enquiry is required.</p>{purchaseBag.length ? <CheckoutForm items={purchaseBag} placeOrder={address => placeOrder(address)} back={() => openPage('Cart')} savedAddresses={customer.addresses} initialAddress={{ name: customer.name, email: customer.email, mobile: customer.mobile, address: '', city: '', state: '', pin: '', landmark: '' }} /> : <div className="border border-stone-200 p-8"><p className="text-sm">Your retail cart is empty. Custom enquiries cannot be checked out here.</p><button className={`${button} mt-6`} onClick={() => navigate('Explore Designs')}>Explore Designs</button></div>}</>}
        {page === 'Custom Order' && <><p className="mb-3 text-xs tracking-widest text-stone-600">CREATE YOUR OWN / ACCEPTED QUOTATION</p><h1 className="mb-5 text-4xl font-medium tracking-tight md:text-5xl">Confirm your custom order.</h1>{shownEnquiry?.status === 'Accepted' && shownEnquiry.quote && !shownEnquiry.orderRef && shownEnquiry.total > 0 ? <><p className="mb-8 text-sm leading-7 text-stone-600">Enquiry {shownEnquiry.reference} → quotation accepted → place order. Only this approved artwork brief and its fixed quoted quantities are included. Your retail cart stays separate and unchanged. Demo payment: Cash on Delivery.</p><CheckoutForm key={shownEnquiry.reference} quotedOrder items={[quotedItem(shownEnquiry)]} placeOrder={address => placeOrder(address, shownEnquiry.reference)} back={() => openEnquiry(shownEnquiry.reference)} savedAddresses={customer.addresses} initialAddress={{ name: customer.name, email: customer.email, mobile: customer.mobile, address: '', city: '', state: '', pin: '', landmark: '' }} /></> : <div className="border border-stone-200 p-6"><p className="text-sm leading-7">This custom order is unavailable. Submit an enquiry, receive and accept a quotation first. An enquiry already ordered cannot be placed again.</p><button className={`${button} mt-5`} onClick={() => openPage('My Enquiries')}>Review My Custom Enquiries</button></div>}</>}
        {page === 'My Enquiries' && <EnquiriesView entries={trade.enquiries} activeRef={routeRef} open={openEnquiry} update={entry => { saveTrade({ ...trade, enquiries: trade.enquiries.map(e => e.reference === entry.reference ? entry : e) }); }} loadSamples={() => {
          const samples = sampleEnquiries().filter(e => !trade.enquiries.some(old => old.reference === e.reference));
          if (saveTrade({ ...trade, enquiries: [...trade.enquiries, ...samples] })) openPage('My Enquiries', 'DEMO-ENQ-001');
        }} order={quotedCheckout} newEnquiry={() => navigate('Customise Your Design')} />}
        {page === 'Enquiry Confirmation' && <div className="mx-auto max-w-3xl"><div className="border border-stone-200 bg-[#eeede6] p-7 md:p-10"><Icon name="check" /><p className="mb-3 mt-6 text-xs tracking-widest">A GOOD IDEA, SAFELY SAVED</p><h1 className="text-4xl font-medium tracking-tight">Your enquiry is in.</h1><p className="mt-5 text-sm leading-7 text-stone-600">{shownEnquiry ? `Reference ${shownEnquiry.reference}. Your brief and artwork are saved in this browser. This is an enquiry, not a confirmed order. No payment is due.` : 'This enquiry is not available on this device.'}</p><p className="mt-4 text-sm leading-7 text-stone-600">Frontend demo: nothing was sent to an administrator. Use My Enquiries to explore review, quotation and acceptance with explicitly simulated updates.</p><button className={`${button} mt-7`} onClick={() => openEnquiry(routeRef)}>View My Enquiry <Icon name="arrow" /></button></div>{shownEnquiry && <div className="mt-6 border border-stone-200 p-6"><h2 className="text-xl">{shownEnquiry.product}</h2><p className="mt-3 text-sm text-stone-600">{shownEnquiry.total} pieces · {shownEnquiry.colour} · {shownEnquiry.material}</p><CustomDetails enquiry={shownEnquiry} /></div>}</div>}
        {page === 'My Orders' && <><div className="flex flex-wrap items-end justify-between gap-5"><div><p className="mb-3 text-xs tracking-widest text-stone-600">YOUR MANOC / ORDER HISTORY</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">Your everyday, on record.</h1></div><button className={secondaryButton} onClick={loadOrderSamples}>Load sample purchase journeys</button></div><p className="mt-4 text-sm leading-7 text-stone-600">Demo COD orders saved on this device. No real fulfilment or payment is connected.</p><div className="mt-9 space-y-4">{trade.orders.length ? trade.orders.map(order => <button key={order.reference} onClick={() => openPage('Order Confirmation', order.reference)} className="flex w-full flex-wrap items-center justify-between gap-5 border border-stone-200 p-6 text-left hover:bg-stone-100 focus-visible:ring-2"><div><p className="text-sm font-medium">{order.reference}</p><p className="mt-2 text-sm leading-6 text-stone-600">{new Date(order.createdAt).toLocaleDateString()} · {order.items.reduce((s, i) => s + i.qty, 0)} pieces</p><p className="mt-2 text-sm">{order.items.map(i => i.name).join(', ')}</p></div><div className="flex flex-wrap items-center gap-5"><span className="border border-stone-300 bg-[#eeede6] px-3 py-2 text-xs">{orderStages[order.stage || 0]}</span><span className="text-sm">{money(order.total)} · COD</span><Icon name="arrow" /></div></button>) : <div className="border border-dashed border-stone-300 p-8"><p className="font-serif text-3xl italic">Your everyday story starts here.</p><p className="mt-4 text-sm leading-7 text-stone-600">No orders yet. Your first purchase or accepted custom quotation will appear here after checkout.</p><button className={`${button} mt-5`} onClick={() => navigate('Shop')}>Discover the collection</button></div>}</div></>}
        {page === 'Order Confirmation' && shownOrder && <OrderTracking order={shownOrder} contact={() => openPage('Contact', shownOrder.reference)} advance={() => {
          const stage = Math.min(5, (shownOrder.stage || 0) + 1);
          saveTrade({ ...trade, orders: trade.orders.map(o => o.reference === shownOrder.reference ? { ...o, stage, updates: [...(o.updates || [{ stage: 0, at: o.createdAt }]), { stage, at: new Date().toISOString() }] } : o) });
        }} />}
        {page === 'Order Confirmation' && (shownOrder ? <div className="mx-auto max-w-5xl"><div className="mb-9 bg-[#eeede6] p-7 md:p-10"><Icon name="check" /><p className="mb-3 mt-6 text-xs tracking-widest">THANK YOU FOR MAKING IT MANOC</p><h1 className="text-4xl font-medium tracking-tight">Your demo order is confirmed.</h1><p className="mt-5 text-sm leading-7 text-stone-600">Order {shownOrder.reference} · {new Date(shownOrder.createdAt).toLocaleString()}<br />Saved on this device only. No payment is taken, email sent, or parcel dispatched.</p></div><div className="grid gap-9 md:grid-cols-[1.2fr_0.8fr]"><div className="min-w-0"><h2 className="text-2xl">Your order</h2>{shownOrder.items.map(item => <CartLine key={item.key} item={item} />)}{shownOrder.items.filter(i => i.custom).map(i => <button key={i.key} className="min-h-11 text-sm underline" onClick={() => openEnquiry(i.custom!.reference)}>View linked enquiry {i.custom!.reference}</button>)}</div><div className="min-w-0"><h2 className="text-xl">Delivery details</h2><address className="mt-4 text-sm not-italic leading-7 text-stone-600">{shownOrder.address.name}<br />{shownOrder.address.address}<br />{shownOrder.address.city}, {shownOrder.address.state} {shownOrder.address.pin}<br />{shownOrder.address.landmark && <>{shownOrder.address.landmark}<br /></>}{shownOrder.address.mobile}<br />{shownOrder.address.email}</address><div className="my-6 border-y border-stone-200 py-5 text-sm"><p className="font-medium">Cash on Delivery</p><p className="mt-2 text-stone-600">Demo amount payable: {money(shownOrder.total)}</p></div><OrderTotals items={shownOrder.items} /></div></div><div className="mt-9 flex flex-wrap gap-4"><button className={button} onClick={() => navigate('Shop')}>Continue Shopping <Icon name="arrow" /></button><button className="min-h-12 px-4 text-sm underline" onClick={() => openPage('My Orders')}>View My Orders</button></div></div> : <div className="border border-stone-200 p-8"><h1 className="text-3xl">Order not found on this device.</h1><button className={`${button} mt-6`} onClick={() => openPage('My Orders')}>View My Orders</button></div>)}
      </section>}
      {page === 'Home' && <>
        <section className="relative mx-auto grid min-h-[560px] max-w-[1600px] bg-[#e8e5dd] md:min-h-[590px] md:grid-cols-[44%_56%]">
          <div className="relative z-10 flex flex-col items-start justify-center px-6 py-14 md:pl-10 lg:pl-16 xl:pl-24">
            <p className="mb-6 flex items-center gap-3 text-xs font-medium tracking-[0.19em]"><span className="h-px w-7 bg-[#4b5043]" /> THE EVERYDAY COLLECTION</p>
            <h1 className="text-6xl font-medium leading-[1.02] tracking-[-3.5px] md:text-[68px] xl:text-[82px]">Everyday pieces.<br /><span className="font-serif italic font-normal">Uniquely you.</span></h1>
            <p className="mt-6 max-w-80 text-sm leading-7 text-stone-600">Original fashion. Personal prints. Discover your next favourite tee, or bring your own artwork to life.</p>
            <button className={`${button} mt-8`} onClick={() => navigate('Shop')}>Shop Collection <Icon name="arrow" /></button>
            <button className="mt-4 flex min-h-11 items-center gap-3 border-b border-stone-500 text-sm focus-visible:ring-2" onClick={() => navigate('Customise Your Design')}>Create Your Own <Icon name="arrow" className="h-4 w-4" /></button>
            <p className="mt-1 max-w-80 text-sm leading-6 text-stone-600">Your artwork → enquiry → quotation → accept → order.</p>
            <button className="mt-3 flex min-h-11 items-center gap-3 border-b border-stone-500 text-sm focus-visible:ring-2" onClick={() => navigate('Explore Designs')}>Explore Designs <Icon name="arrow" className="h-4 w-4" /></button>
            <p className="mt-1 max-w-80 text-sm leading-6 text-stone-600">Our designs → choose variants → cart → COD checkout.</p>
          </div>
          <div className="relative min-h-[340px] md:min-h-full"><Photo src="/images/manoc-printed-campaign.png" alt="Two models in ivory botanical-print and charcoal graphic T-shirts in a sunlit courtyard" className="absolute h-full w-full object-cover object-[64%_center]" /><div className="absolute bottom-7 right-7 bg-[#292d26] px-4 py-2 text-xs tracking-[0.16em] text-white">WEAR YOUR POINT OF VIEW.</div></div>
        </section>
        <div className="grid grid-cols-2 gap-5 border-b border-stone-200 px-6 py-6 text-xs tracking-wide md:grid-cols-4 lg:px-16">{['Thoughtfully made', 'Premium, everyday comfort', 'Your design. Our craft.', 'Free shipping over $75'].map((text, i) => <div key={text} className="flex items-center justify-center gap-3"><span className="text-lg">{['◇', '✧', '↗', '↗'][i]}</span>{text}</div>)}</div>
        <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-10 lg:px-16 lg:py-20">
          <div className="mb-8"><p className="mb-3 text-xs tracking-[0.18em] text-stone-600">FIND YOUR EVERYDAY</p><h2 className="text-3xl font-medium tracking-tight md:text-4xl">Four ways to make it yours.</h2></div>
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-4 lg:gap-7">
            {[
              { name: 'T-shirts', caption: 'Your new daily uniform', image: products[4].image },
              { name: 'Pants', caption: 'Room to move. Made to live in.', image: products[1].image },
              { name: 'Mouse pads', caption: 'A little personality for your desk', image: products[3].image },
              { name: 'Mugs', caption: 'Make your morning a little more you', image: products[2].image },
            ].map(cat => <button key={cat.name} onClick={() => navigate('Shop', cat.name)} className="group min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4">
              <div className="aspect-[4/3.7] overflow-hidden bg-stone-200"><Photo src={`https://images.unsplash.com/${cat.image}?auto=format&fit=crop&w=650&q=85`} alt={`Explore MANOC ${cat.name.toLowerCase()}`} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none" /></div>
              <div className="mt-4 flex min-h-11 items-center justify-between gap-3"><h3 className="text-xl font-medium tracking-tight">{cat.name === 'Mouse pads' ? 'Mouse Pads' : cat.name}</h3><Icon name="arrow" /></div>
              <p className="mt-1 text-sm leading-6 text-stone-600">{cat.caption}</p>
            </button>)}
          </div>
        </section>
        <section className="mx-auto max-w-[1440px] px-5 pb-16 md:px-10 lg:px-16 lg:pb-20">
          <div className="grid gap-8 bg-[#e9e8e0] p-6 md:grid-cols-2 md:items-center lg:p-10"><div><p className="mb-5 text-xs tracking-[0.18em] text-stone-600">A NEW WAY TO MAKE IT YOURS</p><h2 className="text-4xl font-medium leading-tight tracking-tight">Your kind of graphic.<br /><span className="font-serif italic font-normal">Our original designs.</span></h2><p className="mt-5 max-w-sm text-sm leading-7 text-stone-600">Discover ready-made artwork from the MANOC archive. See it on your piece, explore every angle, and add it straight to your cart. No upload. No enquiry.</p><button className={`${button} mt-7`} onClick={() => openPage('Explore Designs')}>Explore Designs <Icon name="arrow" /></button></div><div className="grid grid-cols-3 items-center gap-3">{readyDesigns.slice(0, 3).map((d, i) => <a key={d.id} href={`#design-preview/${d.id}`} onClick={() => openPage('Design Preview', d.id)} className={`block bg-[#faf9f6] p-2 shadow-sm transition-transform hover:-translate-y-1 focus-visible:ring-2 md:p-3 ${i === 1 ? '-rotate-3' : i === 2 ? 'rotate-3' : ''}`}><Photo src={d.artwork} alt={`${d.name} — shop this MANOC design`} className="aspect-[4/5] w-full object-contain" /><p className="mt-2 text-xs">{d.name}</p></a>)}</div></div>
        </section>
        <section className="mx-auto max-w-[1440px] px-5 pb-16 md:px-10 lg:px-16 lg:pb-20">
          <div className="mb-8 flex items-end justify-between gap-5"><div><p className="mb-3 text-xs tracking-[0.18em] text-stone-600">TRENDING PRODUCTS</p><h2 className="text-3xl font-medium tracking-[-1px] md:text-4xl">Your everyday favourites.</h2></div><button className="flex min-h-11 shrink-0 items-center gap-3 border-b border-stone-500 text-sm" onClick={() => navigate('Shop')}>Shop all <Icon name="arrow" /></button></div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-9 lg:grid-cols-4 lg:gap-7">{products.slice(0, 4).map(p => <ProductCard key={p.id} product={p} />)}</div>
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
              ['Get It Printed', 'Your idea becomes your own everyday piece. Printing and fulfilment will be available when ordering launches.'],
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
        <nav aria-label="Breadcrumb" className="mb-7 flex items-center gap-3 text-xs text-stone-600"><button className="min-h-11 hover:underline" onClick={() => navigate('Home')}>HOME</button><span>/</span><span>SHOP {category !== 'All' ? `/ ${category.toUpperCase()}` : ''}</span></nav>
        <div className="flex items-end justify-between gap-8"><div><p className="mb-4 text-xs tracking-[0.18em] text-stone-600">THE MANOC COLLECTION</p><h1 className="text-4xl font-medium tracking-tight md:text-5xl">{displayCategory(category)}<span className="font-serif italic font-normal">, uniquely you.</span></h1><p className="mt-5 max-w-xl text-sm leading-7 text-stone-600">{category === 'T-shirts' ? 'Easy silhouettes. Everyday comfort. Find the tee you’ll reach for on repeat.' : category === 'Pants' ? 'Relaxed shapes, thoughtful details. The foundation of your daily uniform.' : category === 'Mugs' ? 'For your first coffee, your afternoon pause, and everything in between.' : category === 'Mouse pads' ? 'A considered workspace starts with the little things. Make your desk your own.' : 'Considered clothing and everyday objects. Find something that feels like you.'}</p></div><span className="hidden shrink-0 font-serif text-5xl italic text-stone-600 lg:block">Less, but better.</span></div>
        <nav aria-label="Shop categories" className="mt-9 flex gap-2 overflow-x-auto border-b border-stone-200 pb-5">{categories.map(cat => <a href={`#shop/${cat.toLowerCase().replace(/ /g, '-')}`} key={cat} onClick={() => changeCategory(cat)} aria-current={category === cat ? 'page' : undefined} className={`inline-flex min-h-11 shrink-0 items-center px-5 text-sm focus-visible:ring-2 ${category === cat ? 'bg-[#292d26] text-white' : 'hover:bg-stone-200'}`}>{displayCategory(cat)}</a>)}</nav>
        <div className="my-6 flex flex-wrap items-center justify-between gap-4">
          <label className="flex min-h-12 w-full items-center gap-3 border border-stone-300 px-4 md:max-w-sm"><Icon name="search" /><input aria-label="Search the collection" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Find your next favourite…" className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:ring-2" /></label>
          <div className="flex w-full items-center justify-between gap-3 md:w-auto"><button className="flex min-h-11 items-center gap-3 border border-stone-300 px-4 text-sm lg:hidden" onClick={() => setFilterOpen(true)}>Filters {activeFilters.length > 0 && `(${activeFilters.length})`}<Icon name="plus" /></button><label className="flex items-center gap-2 text-sm"><span className="text-stone-600">Sort by</span><select aria-label="Sort products" value={sort} onChange={e => setSort(e.target.value)} className="min-h-11 max-w-52 bg-transparent px-2 focus-visible:ring-2">{['Popularity', 'Newest', 'Price: low to high', 'Price: high to low'].map(s => <option key={s}>{s}</option>)}</select></label></div>
        </div>
        {activeFilters.length > 0 && <div className="mb-7 flex flex-wrap items-center gap-2" aria-label="Active filters">{activeFilters.map(f => <button key={f.label} onClick={f.clear} aria-label={`Remove filter ${f.label}`} className="flex min-h-11 max-w-full items-center gap-3 border border-stone-300 px-3 text-xs hover:bg-stone-200 focus-visible:ring-2"><span className="truncate">{f.label}</span><Icon name="close" className="h-4 w-4" /></button>)}<button onClick={() => { resetFilters(); changeCategory('All'); }} className="min-h-11 px-3 text-sm underline underline-offset-4">Clear all</button></div>}
        <div className="grid gap-9 lg:grid-cols-[220px_minmax(0,1fr)] xl:gap-12">
          <aside aria-label="Product filters" className="hidden lg:block">{filterPanel}</aside>
          <div className="min-w-0"><p aria-live="polite" className="mb-6 text-sm text-stone-600">Showing {filtered.length} of {products.filter(p => category === 'All' || p.category === category).length} pieces</p>
            {filtered.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:gap-x-6 xl:grid-cols-3">{filtered.map(p => <ProductCard key={p.id} product={p} />)}</div> : <div className="border-y border-stone-200 py-20 text-center"><h2 className="text-2xl tracking-tight">Nothing here just yet.</h2><p className="mt-4 text-sm text-stone-600">Try a different search or give your filters a little room.</p><button onClick={resetFilters} className={`${button} mt-7`}>Reset search & filters <Icon name="arrow" /></button></div>}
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
                ['Product details', `${detail.description} Design: ${detail.design}. ${detail.id === 5 ? 'Botanical artwork is included in the listed price. Purchase directly, or choose a separate custom piece in the studio.' : 'Supplied in our original solid finish. Choose customisation separately where offered.'}`],
                ['Specifications & fit', `Style: MNC-${String(detail.id).padStart(3, '0')}. ${detail.category === 'T-shirts' ? 'Relaxed unisex fit, ribbed crew neck. 220 gsm cotton; 280 gsm upgrade available. Garment chest: XS 96, S 104, M 112, L 120, XL 128, XXL 136 cm.' : detail.category === 'Pants' ? 'Relaxed straight-leg fit, elasticated waist, side pockets. Cotton twill or linen-blend options. Refer to the available sizes above.' : detail.category === 'Mugs' ? '350 ml capacity. Comfortable curved handle. Glazed ceramic or stoneware as specified above.' : detail.id === 8 ? '80 × 30 cm extended format. 3 mm non-slip natural rubber base with a smooth fabric surface.' : '25 × 21 cm. 3 mm non-slip natural rubber base with a smooth fabric surface.'}`],
                ['Care instructions', detail.category === 'T-shirts' || detail.category === 'Pants' ? 'Wash inside out at 30°C on a gentle cycle with similar colours. Air dry. Do not bleach or tumble dry. Never iron directly over printed artwork.' : detail.category === 'Mugs' ? 'Hand wash with warm water and mild soap. Avoid abrasive cleaners and sudden temperature changes.' : 'Spot clean with a damp cloth. Do not machine wash. Leave flat to air dry away from direct heat.'],
                ['Delivery & returns', 'Standard shipping: $6, or free on orders over $75. This is a storefront preview; orders are not charged, printed, or shipped. Delivery estimates and full returns terms will be published before launch. Custom pieces will have separate production information.'],
              ].map(([title, text]) => <details key={title} open={title === 'Product details'} className="py-4 text-sm"><summary className="min-h-11 cursor-pointer content-center font-medium focus-visible:ring-2">{title}</summary><p className="pb-3 leading-7 text-stone-600">{text}</p></details>)}
            </div>
          </div>
        </div>
        <div className="mt-16 border-t border-stone-200 pt-10"><h2 className="mb-7 text-3xl tracking-tight">A little more your style.</h2><div className="grid grid-cols-2 gap-6 lg:grid-cols-4">{products.filter(p => p.id !== detail.id).sort((a, b) => Number(b.category === detail.category) - Number(a.category === detail.category)).slice(0, 4).map(p => <ProductCard key={p.id} product={p} />)}</div></div>
      </section>}

      <div hidden={page !== 'Customise Your Design'}><CustomStudio key={customContext} initialProduct={customContext} onSubmit={submitCustom} /></div>

      {page === 'About' && <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-10 lg:px-16"><div className="grid gap-10 md:grid-cols-2 lg:gap-16"><Photo src="/images/manoc-printed-campaign.png" alt="MANOC botanical and graphic T-shirts in a sunlit courtyard" className="h-full min-h-96 w-full object-cover" /><div className="flex flex-col justify-center py-4"><p className="mb-6 text-xs tracking-widest">A NOTE FROM MANOC</p><h1 className="text-5xl leading-tight tracking-tight md:text-6xl">Less noise.<br /><span className="font-serif italic font-normal">More you.</span></h1><p className="mt-7 text-sm leading-8 text-stone-600">We believe the pieces you reach for every day should feel considered, comfortable, and completely your own. MANOC brings together modern fashion, original graphics and custom printing — making room for self-expression without the noise.</p><p className="mt-5 text-sm leading-8 text-stone-600">A tee that feels like you. A mug that marks your morning. A desk that carries a little personality. Explore our collection of clothing and everyday objects, or start with your own blank canvas.</p><button className={`${button} mt-8 self-start`} onClick={() => navigate('Shop')}>Meet your new essentials <Icon name="arrow" /></button></div></div><div className="my-14 grid gap-8 border-y border-stone-200 py-10 md:grid-cols-3">{[['Fashion with intention', 'Relaxed silhouettes, easy layers, and everyday pieces that feel at home in your wardrobe.'], ['Your ideas, in print', 'Custom DTF printing for tees and personalisation for selected everyday objects. Choose the canvas, artwork and print brief.'], ['One or a whole crew', 'Individual pieces, team identities, business orders and events. Original designs, or something entirely your own.']].map(([title, text]) => <div key={title}><h2 className="text-xl font-medium">{title}</h2><p className="mt-4 text-sm leading-7 text-stone-600">{text}</p></div>)}</div><div className="flex flex-wrap items-center justify-between gap-6 bg-[#eeede6] p-7 md:p-10"><div><p className="mb-3 text-xs tracking-widest text-stone-600">YOUR STORY BELONGS HERE</p><h2 className="text-3xl tracking-tight">Bring an idea. Leave your mark.</h2></div><button className={button} onClick={() => navigate('Customise Your Design')}>Create Your Own <Icon name="arrow" /></button></div></section>}
    </main>

    <section className="border-y border-stone-200 bg-[#eeede6] px-6 py-12"><div className="mx-auto flex max-w-6xl flex-col justify-between gap-7 md:flex-row md:items-center"><div><h2 className="text-2xl font-medium tracking-tight">Good things. In your inbox.</h2><p className="mt-3 text-sm text-stone-600">New collections, fresh ideas, and a little MANOC.</p></div><form className="w-full md:w-96" onSubmit={e => { e.preventDefault(); try { localStorage.setItem('manoc-newsletter', email); } catch { setNotice('Unable to save your preference. Please check browser storage.'); return; } if (saveCustomer({ ...customer, newsletter: true })) setSubscribed(true); }}><div className="flex border-b border-stone-600"><input required type="email" aria-label="Your email address" placeholder="Your email address" value={email} onChange={e => { setEmail(e.target.value); setSubscribed(false); }} className="min-h-12 min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:ring-2" /><button type="submit" aria-label="Subscribe to newsletter" className="flex min-h-12 min-w-12 items-center justify-center"><Icon name={subscribed ? 'check' : 'arrow'} /></button></div>{subscribed && <p role="status" className="mt-2 text-xs text-stone-600">Preference saved locally. Live emails aren’t connected yet.</p>}</form></div></section>
    <footer className="mx-auto max-w-[1440px] px-6 py-12 lg:px-16">
      <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div><button onClick={() => navigate('Home')} className="min-h-11 text-4xl font-black tracking-[-2px]">MANOC®</button><p className="mt-4 text-sm leading-7 text-stone-600">Everyday essentials.<br />Endless possibilities.</p></div>
        <div><h3 className="mb-4 text-xs font-semibold tracking-widest">EXPLORE</h3>{['Shop all', 'T-shirts', 'Pants', 'Mouse pads', 'Mugs'].map(c => <button key={c} onClick={() => navigate('Shop', c === 'Shop all' ? 'All' : c)} className="block min-h-11 text-sm text-stone-600 hover:text-black">{c}</button>)}</div>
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
        <div><h3 className="text-xs font-semibold tracking-widest">LET’S TALK</h3><button onClick={() => openPage('Contact')} className="mt-2 min-h-11 text-sm underline underline-offset-4">Contact MANOC <span aria-hidden="true">↗</span></button><p className="text-sm leading-6 text-stone-600">Verified email, WhatsApp and studio details will be shared at launch.</p></div>
        <div className="md:text-right"><h3 className="text-xs font-semibold tracking-widest">FOLLOW THE EVERYDAY</h3><div className="mt-2 flex gap-5 md:justify-end">{['Instagram', 'Pinterest'].map(social => <button key={social} onClick={() => showInfo(`${social} — coming soon`, `MANOC’s official ${social} profile hasn’t been connected yet. Verified social links will be shared here at launch.`)} className="min-h-11 text-sm underline underline-offset-4">{social} <span aria-hidden="true">↗</span></button>)}</div></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-5 text-xs text-stone-600"><span>© {new Date().getFullYear()} MANOC. Made for your everyday.</span><div className="flex flex-wrap gap-x-5">{policyPages.map(policy => <button key={policy} className="min-h-11 text-xs underline underline-offset-4" onClick={() => openPage(policy)}>{policy}</button>)}</div></div>
    </footer>
    {['Home', 'Shop', 'Categories', 'Product', 'About', 'Contact', 'Bulk Orders'].includes(page) && <button onClick={whatsapp} aria-label="Contact MANOC on WhatsApp; not yet connected in this demo" className="fixed bottom-5 right-5 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-stone-600 bg-[#292d26] text-white shadow-lg hover:bg-stone-700 focus-visible:ring-2 focus-visible:ring-stone-600 focus-visible:ring-offset-4"><Icon name="chat" className="h-6 w-6" /></button>}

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
        <p className="text-sm leading-7 text-stone-600">Tell us about your team, business, or event. In this preview, your enquiry is saved as a draft on this device only — not sent to MANOC.</p>
        <div className="grid gap-5 sm:grid-cols-2">{(['name', 'email'] as const).map(field => <label key={field} className="block text-sm">{field === 'name' ? 'Your name / organisation' : 'Email address'}<input required type={field === 'email' ? 'email' : 'text'} autoComplete={field === 'email' ? 'email' : 'name'} value={enquiry[field]} onChange={e => { setEnquiry({ ...enquiry, [field]: e.target.value }); setEnquirySaved(false); }} className="mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600" /></label>)}</div>
        <div className="grid grid-cols-2 gap-5"><label className="block text-sm">Product<select value={enquiry.product} onChange={e => { setEnquiry({ ...enquiry, product: e.target.value }); setEnquirySaved(false); }} className="mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3">{categories.slice(1).map(c => <option key={c}>{c}</option>)}</select></label><label className="block text-sm">Estimated quantity<input required type="number" min="1" max="100000" value={enquiry.quantity} onChange={e => { setEnquiry({ ...enquiry, quantity: e.target.value }); setEnquirySaved(false); }} className="mt-2 min-h-12 w-full border border-stone-300 bg-transparent px-3" /></label></div>
        <label className="block text-sm">Tell us about your idea<textarea required rows={4} value={enquiry.details} onChange={e => { setEnquiry({ ...enquiry, details: e.target.value }); setEnquirySaved(false); }} placeholder="Your design, preferred date, sizes, or anything else we should know…" className="mt-2 w-full border border-stone-300 bg-transparent p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600" /></label>
        <button type="submit" className={`${button} w-full`}>Save Enquiry Draft <Icon name="arrow" /></button>
        {enquirySaved && <p role="status" className="border border-stone-300 p-4 text-sm leading-6">Draft saved on this device. It has not been submitted; live enquiries will be available at launch.</p>}
      </form>}
      {dialog === 'search' && <><input autoFocus aria-label="Search products" placeholder="Try a tee, pants, or mug…" value={query} onChange={e => setQuery(e.target.value)} className="mb-5 min-h-12 w-full border-b border-stone-500 bg-transparent text-base outline-none focus-visible:ring-2" /><div>{searchMatches.length ? searchMatches.map(p => <button key={p.id} className="flex min-h-16 w-full items-center justify-between gap-3 border-b border-stone-200 py-3 text-left text-sm" onClick={() => viewProduct(p)}><span>{p.name}</span><span>${p.price}</span></button>) : <p className="py-6 text-sm text-stone-600">No pieces found. Try “tee” or “mug”.</p>}</div></>}
      {dialog === 'account' && <div className="space-y-5 text-sm leading-7 text-stone-600"><p>A little space for your everyday favourites.</p><p>Account sign-in and order history aren’t connected in this preview. Your shopping bag is saved on this device, so you can keep exploring at your own pace.</p><button className={button} onClick={() => { setDialog(null); navigate('Shop'); }}>Explore the collection <Icon name="arrow" /></button></div>}
      {dialog === 'info' && <p className="text-sm leading-8 text-stone-600">{info.text}</p>}
      {dialog === 'bag' && <>{purchaseBag.length ? <>
        {purchaseBag.map(item => <CartLine key={item.key} item={item} update={qty => setBag(old => old.map(p => p.key === item.key ? { ...p, qty: Math.max(1, Math.min(item.maxQty || 99, Math.floor(qty))) } : p))} remove={() => setBag(old => old.filter(p => p.key !== item.key))} />)}
        <div className="mt-4 border-t border-stone-300 pt-6"><OrderTotals items={purchaseBag} /><button className={`${button} mt-6 w-full`} onClick={() => openPage('Checkout')}>Proceed to COD Checkout <Icon name="arrow" /></button></div>
      </> : <div className="py-8 text-center"><p className="mb-7 text-sm text-stone-600">Your retail cart is empty. Custom enquiries remain separate.</p><button className={button} onClick={() => openPage('Explore Designs')}>Explore Designs</button></div>}</>}
    </Modal>}
  </div>;
}
