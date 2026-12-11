import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Edit3,
  ImagePlus,
  IndianRupee,
  Layers,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Minus,
  Package,
  PackageCheck,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Truck,
  Undo2,
  Upload,
  User,
  X,
} from 'lucide-react'
import { useAdminAuth, getAdminToken } from '../hooks/useAdminAuth'
import { useShopifyAuth } from '../hooks/useCatalogAuth'
import SEO from '../components/SEO/SEO'

const money = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

const DEFAULT_CATEGORIES = [
  'Kitchen Appliances',
  'Home Appliances',
  'Electrical',
  'Home',
  'Lifestyle',
  'Stationery',
]

function financialTone(status) {
  const s = String(status).toLowerCase()
  if (s.includes('paid') && !s.includes('partially'))
    return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
  if (s.includes('pending')) return 'bg-amber-50 text-amber-700 ring-amber-600/20'
  if (s.includes('refunded') || s.includes('voided'))
    return 'bg-rose-50 text-rose-700 ring-rose-600/20'
  return 'bg-cappuccino/25 text-espresso ring-cappuccino/40'
}

function fulfillmentTone(status) {
  const s = String(status).toLowerCase()
  if (s === 'fulfilled') return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
  if (s.includes('partial')) return 'bg-sky-50 text-sky-700 ring-sky-600/20'
  return 'bg-caramel/15 text-mocha ring-caramel/30'
}

function Badge({ label, tone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-dm text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${tone}`}
    >
      {label || '—'}
    </span>
  )
}

function StatCard({ icon: Icon, label, value, hint, accent }) {
  return (
    <div className="rounded-[14px] border border-cappuccino/35 bg-cream-light p-4 sm:p-5">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
            {label}
          </p>
          <p className="mt-1.5 truncate font-playfair text-[24px] font-bold leading-none text-espresso sm:text-[28px]">
            {value}
          </p>
          {hint ? (
            <p className="mt-1.5 font-dm text-[11px] text-caramel">{hint}</p>
          ) : null}
        </div>
        <div
          className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] ${accent}`}
        >
          <Icon size={16} />
        </div>
      </div>
    </div>
  )
}

function OrderCard({ order, onShip, onRevoke }) {
  const [open, setOpen] = useState(false)
  const [shipping, setShipping] = useState(false)
  const [revoking, setRevoking] = useState(false)
  const addr = order.shippingAddress || {}
  const items = order.items || []
  const itemCount = items.reduce((s, it) => s + (it.quantity || 0), 0)

  const isShipped =
    String(order.fulfillmentStatus).toLowerCase() === 'fulfilled' ||
    (order.tags && order.tags.includes('shipped'))
  const displayFulfillment = isShipped ? 'FULFILLED' : order.fulfillmentStatus

  return (
    <div className="overflow-hidden rounded-[14px] border border-cappuccino/35 bg-cream-light transition-shadow hover:shadow-[0_8px_30px_rgba(59,42,34,0.08)]">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 p-4 text-left sm:gap-4 sm:p-5"
        type="button"
      >
        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-espresso/5 ring-1 ring-inset ring-cappuccino/30">
          <ShoppingBag size={17} className="text-mocha" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-playfair text-[17px] font-bold text-espresso">
              {order.name}
            </span>
            <Badge
              label={order.financialStatus}
              tone={financialTone(order.financialStatus)}
            />
            <Badge
              label={displayFulfillment}
              tone={fulfillmentTone(displayFulfillment)}
            />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-dm text-[12px] text-caramel">
            <span className="font-medium text-espresso/85">
              {order.customer?.name || addr.name || 'Customer'}
            </span>
            <span className="text-cappuccino">·</span>
            <span>
              {itemCount} item{itemCount !== 1 ? 's' : ''}
            </span>
            <span className="text-cappuccino">·</span>
            <span>
              {order.shippingMethod?.name || 'Standard Delivery'}
            </span>
            <span className="text-cappuccino">·</span>
            <span>
              {new Date(order.createdAt).toLocaleString('en-IN', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </p>
        </div>

        <div className="flex flex-shrink-0 items-center gap-3">
          <span className="font-playfair text-[18px] font-bold text-espresso">
            {money(order.total)}
          </span>
          <ChevronDown
            size={16}
            className={`text-caramel transition-transform duration-300 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      <div
        className={`grid transition-all duration-300 ease-out ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="border-t border-cappuccino/30 p-4 sm:p-5">
            {/* Customer + Shipping + Checkout Details */}
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-[12px] border border-cappuccino/20 bg-cream/60 p-4">
                <p className="mb-2.5 flex items-center gap-1.5 font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
                  <User size={12} /> Customer
                </p>
                <p className="font-dm text-[13px] font-semibold text-espresso">
                  {order.customer?.name || addr.name || '—'}
                </p>
                <p className="mt-1.5 flex items-center gap-1.5 break-all font-dm text-[12px] text-caramel">
                  <Mail size={11} className="flex-shrink-0" />
                  {order.customer?.email || addr.email || '—'}
                </p>
                <p className="mt-1 flex items-center gap-1.5 font-dm text-[12px] text-caramel">
                  <Phone size={11} className="flex-shrink-0" />
                  {order.customer?.phone || addr.phone || '—'}
                </p>
              </div>

              <div className="rounded-[12px] border border-cappuccino/20 bg-cream/60 p-4">
                <p className="mb-2.5 flex items-center gap-1.5 font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
                  <MapPin size={12} /> Shipping Address
                </p>
                {addr.address1 || addr.addressLine1 ? (
                  <p className="font-dm text-[12.5px] leading-relaxed text-espresso">
                    {addr.name}
                    <br />
                    {addr.address1 || addr.addressLine1}
                    {addr.address2 || addr.addressLine2
                      ? `, ${addr.address2 || addr.addressLine2}`
                      : ''}
                    <br />
                    {addr.city}, {addr.province || addr.state}{' '}
                    {addr.zip || addr.postalCode}
                    <br />
                    <span className="text-caramel">{addr.country || 'India'}</span>
                  </p>
                ) : (
                  <p className="font-dm text-[12px] text-caramel">
                    No shipping address recorded
                  </p>
                )}
              </div>

              <div className="rounded-[12px] border border-cappuccino/20 bg-cream/60 p-4">
                <p className="mb-2.5 flex items-center gap-1.5 font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
                  <CreditCard size={12} /> Checkout Details
                </p>
                <div className="space-y-1.5 font-dm text-[12px]">
                  <div className="flex justify-between gap-2">
                    <span className="text-caramel">Payment Mode</span>
                    <span className="font-semibold uppercase text-espresso">
                      {order.paymentMethod || 'Pending'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-caramel">Delivery</span>
                    <span className="font-medium text-espresso">
                      {order.shippingMethod?.name || 'Standard'} (
                      {order.shippingFee === 0
                        ? 'Free'
                        : money(order.shippingFee)}
                      )
                    </span>
                  </div>
                  {order.razorpayPaymentId ? (
                    <div className="flex justify-between gap-2">
                      <span className="text-caramel">Payment ID</span>
                      <span className="truncate font-mono text-[11px] text-espresso">
                        {order.razorpayPaymentId}
                      </span>
                    </div>
                  ) : null}
                  {order.paidAt ? (
                    <div className="flex justify-between gap-2">
                      <span className="text-caramel">Paid At</span>
                      <span className="text-espresso">
                        {new Date(order.paidAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ) : null}
                  {order.trackingNumber ? (
                    <div className="flex justify-between gap-2">
                      <span className="text-caramel">Tracking</span>
                      <span className="font-mono text-[11px] font-semibold text-mocha">
                        {order.trackingNumber}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Ordered Items */}
            <p className="mb-2 mt-5 flex items-center gap-1.5 font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
              <Package size={12} /> Items Purchased
            </p>
            <ul className="overflow-hidden rounded-[12px] border border-cappuccino/25 bg-white/40">
              {items.map((it, i) => (
                <li
                  key={`${it.productId || i}-${i}`}
                  className={`flex items-center gap-3 p-3 ${
                    i > 0 ? 'border-t border-cappuccino/20' : ''
                  }`}
                >
                  {it.image ? (
                    <img
                      src={it.image}
                      alt={it.name || it.title}
                      className="h-12 w-12 flex-shrink-0 rounded-[8px] object-cover ring-1 ring-cappuccino/30"
                    />
                  ) : (
                    <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-[8px] bg-cappuccino/30">
                      <Package size={16} className="text-caramel" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 font-dm text-[13px] font-semibold text-espresso">
                      {it.name || it.title}
                    </p>
                    <p className="font-dm text-[11px] text-caramel">
                      Unit Price: {money(it.price)}
                      {it.sku ? ` · SKU: ${it.sku}` : ''}
                      {it.variantTitle && it.variantTitle !== 'Default Title'
                        ? ` · ${it.variantTitle}`
                        : ''}
                    </p>
                  </div>
                  <span className="flex h-6 min-w-[30px] items-center justify-center rounded-full bg-espresso/5 px-2 font-dm text-[11px] font-semibold text-espresso">
                    ×{it.quantity}
                  </span>
                  <span className="w-24 text-right font-dm text-[13px] font-semibold text-espresso">
                    {money(it.lineTotal ?? it.price * it.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Checkout Price Summary */}
            <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-cappuccino/30 pt-4">
              {order.note ? (
                <p className="max-w-md flex-1 rounded-[8px] bg-caramel/10 px-3 py-2 font-dm text-[11px] text-mocha">
                  {order.note}
                </p>
              ) : (
                <div className="font-dm text-[12px] text-caramel">
                  Subtotal: <strong className="text-espresso">{money(order.subtotal)}</strong>
                  {' · '}
                  Shipping:{' '}
                  <strong className="text-espresso">
                    {order.shippingFee === 0 ? 'Free' : money(order.shippingFee)}
                  </strong>
                </div>
              )}
              <div className="text-right">
                <span className="font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
                  Total Paid
                </span>
                <p className="font-playfair text-[22px] font-bold leading-none text-espresso">
                  {money(order.total)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-cappuccino/30 pt-4">
              {!isShipped && (
                <button
                  onClick={async () => {
                    setShipping(true)
                    await onShip(order.id)
                    setShipping(false)
                  }}
                  disabled={shipping || revoking}
                  className="flex flex-1 items-center justify-center gap-2 rounded-[8px] bg-espresso px-4 py-2.5 font-dm text-[13px] font-semibold text-cream transition-all hover:bg-mocha disabled:opacity-70"
                  type="button"
                >
                  <Truck size={15} className={shipping ? 'animate-pulse' : ''} />
                  {shipping ? 'Marking as Shipped...' : 'Mark as Shipped'}
                </button>
              )}
              {isShipped && (
                <button
                  onClick={async () => {
                    if (
                      !window.confirm(
                        'Revoke shipment for this order? This will mark it as unfulfilled.'
                      )
                    )
                      return
                    setRevoking(true)
                    await onRevoke(order.id)
                    setRevoking(false)
                  }}
                  disabled={revoking || shipping}
                  className="flex flex-1 items-center justify-center gap-2 rounded-[8px] border border-rose-300 bg-rose-50 px-4 py-2.5 font-dm text-[13px] font-semibold text-rose-700 transition-all hover:bg-rose-100 disabled:opacity-70"
                  type="button"
                >
                  <Undo2 size={15} className={revoking ? 'animate-spin' : ''} />
                  {revoking ? 'Revoking...' : 'Revoke Shipment'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const EMPTY_PRODUCT_FORM = {
  name: '',
  brand: '',
  category: 'Kitchen Appliances',
  customCategory: '',
  price: '',
  originalPrice: '',
  stock: '10',
  sku: '',
  description: '',
  images: [],
  isActive: true,
  isNew: true,
}

function ProductFormPanel({
  editingProduct,
  existingCategories,
  onCancel,
  onSaved,
}) {
  const fileInputRef = useRef(null)
  const [form, setForm] = useState(() => {
    if (!editingProduct) return EMPTY_PRODUCT_FORM
    const cat = editingProduct.category || 'Kitchen Appliances'
    const isListed = existingCategories.includes(cat)
    return {
      name: editingProduct.name || '',
      brand: editingProduct.brand || '',
      category: isListed ? cat : '__custom__',
      customCategory: isListed ? '' : cat,
      price: String(editingProduct.price ?? ''),
      originalPrice:
        editingProduct.originalPrice != null
          ? String(editingProduct.originalPrice)
          : '',
      stock: String(editingProduct.stock ?? 0),
      sku: editingProduct.sku || '',
      description: editingProduct.description || '',
      images: Array.isArray(editingProduct.images)
        ? [...editingProduct.images]
        : [],
      isActive: editingProduct.isActive !== false,
      isNew: Boolean(editingProduct.isNew),
    }
  })

  const [imageUrlInput, setImageUrlInput] = useState('')
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const handlePhotoUpload = async (filesList) => {
    const files = Array.from(filesList || [])
    if (files.length === 0) return

    setUploadingPhotos(true)
    setFormError(null)
    try {
      const fd = new FormData()
      fd.append('folder', 'products')
      files.forEach((f) => fd.append('files', f))

      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${getAdminToken()}`,
        },
        body: fd,
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || 'Photo upload failed')
      }

      const uploadedUrls = (data.files || []).map((f) => f.url).filter(Boolean)
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedUrls],
      }))
    } catch (err) {
      setFormError(err.message || 'Unable to upload photos')
    } finally {
      setUploadingPhotos(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const addImageUrl = () => {
    const trimmed = imageUrlInput.trim()
    if (!trimmed) return
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, trimmed],
    }))
    setImageUrlInput('')
  }

  const removeImage = (idx) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError(null)

    const resolvedCategory =
      form.category === '__custom__'
        ? form.customCategory.trim()
        : form.category.trim()

    if (!form.name.trim()) {
      setFormError('Please enter a product name.')
      return
    }
    if (!resolvedCategory) {
      setFormError('Please enter or select a category.')
      return
    }
    if (form.price === '' || Number(form.price) < 0) {
      setFormError('Please enter a valid selling price.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        brand: form.brand.trim() || 'Little Essentials',
        category: resolvedCategory,
        price: Number(form.price),
        originalPrice: form.originalPrice !== '' ? Number(form.originalPrice) : null,
        stock: Math.max(0, Math.floor(Number(form.stock || 0))),
        sku: form.sku.trim(),
        description: form.description.trim(),
        images: form.images,
        isActive: form.isActive,
        isNew: form.isNew,
      }

      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id || editingProduct._id}`
        : '/api/admin/products'
      const method = editingProduct ? 'PATCH' : 'POST'

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAdminToken()}`,
        },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || 'Could not save product')
      }

      onSaved(data.product, Boolean(editingProduct))
    } catch (err) {
      setFormError(err.message || 'Error saving product')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mb-6 rounded-[18px] border border-cappuccino/50 bg-cream-light p-5 shadow-[0_14px_44px_rgba(59,42,34,0.08)] sm:p-6">
      <div className="mb-5 flex items-center justify-between border-b border-cappuccino/30 pb-4">
        <div>
          <p className="font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
            {editingProduct ? 'Edit Catalogue Item' : 'New Catalogue Upload'}
          </p>
          <h3 className="mt-1 font-playfair text-[24px] font-bold leading-tight text-espresso">
            {editingProduct ? `Update "${editingProduct.name}"` : 'Add New Product'}
          </h3>
        </div>
        <button
          onClick={onCancel}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-cappuccino/40 text-mocha transition-colors hover:bg-espresso hover:text-cream"
          type="button"
          aria-label="Close product form"
        >
          <X size={16} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Photo Upload Section */}
        <div>
          <label className="mb-2 block font-dm text-[11px] font-semibold uppercase tracking-ultra text-caramel">
            Product Photos
          </label>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed border-caramel/60 bg-cream/60 px-4 py-6 text-center transition-colors hover:border-espresso hover:bg-cream"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              multiple
              onChange={(e) => handlePhotoUpload(e.target.files)}
              className="hidden"
            />
            {uploadingPhotos ? (
              <div className="flex items-center gap-2 font-dm text-[13px] font-medium text-mocha">
                <Loader2 size={18} className="animate-spin" />
                <span>Uploading photo(s)...</span>
              </div>
            ) : (
              <>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-espresso/10 text-mocha">
                  <Upload size={18} />
                </div>
                <p className="font-dm text-[13px] font-semibold text-espresso">
                  Click to upload product photo(s)
                </p>
                <p className="mt-0.5 font-dm text-[11px] text-caramel">
                  Supports JPG, PNG, WEBP, AVIF (up to 10 MB per image)
                </p>
              </>
            )}
          </div>

          {/* Optional Paste URL */}
          <div className="mt-2.5 flex gap-2">
            <input
              type="url"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              placeholder="Or paste an existing image URL (https://...)"
              className="h-10 flex-1 rounded-[8px] border border-cappuccino/50 bg-cream px-3 font-dm text-[12px] text-espresso outline-none placeholder:text-caramel/60 focus:border-mocha"
            />
            <button
              onClick={addImageUrl}
              type="button"
              className="inline-flex h-10 items-center gap-1.5 rounded-[8px] border border-cappuccino/60 bg-cream-light px-3.5 font-dm text-[12px] font-semibold text-espresso transition-colors hover:bg-espresso hover:text-cream"
            >
              <ImagePlus size={14} /> Add URL
            </button>
          </div>

          {/* Preview Uploaded Photos */}
          {form.images.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-3">
              {form.images.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="group relative h-20 w-20 overflow-hidden rounded-[10px] border border-cappuccino/40 bg-cream shadow-sm"
                >
                  <img
                    src={url}
                    alt={`Product preview ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {idx === 0 && (
                    <span className="absolute bottom-1 left-1 rounded bg-espresso/85 px-1.5 py-0.5 font-dm text-[9px] font-semibold uppercase text-cream">
                      Cover
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-espresso/85 text-cream opacity-90 transition-opacity hover:bg-rose-600"
                    aria-label="Remove image"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Core Product Fields */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-dm text-[11px] font-semibold uppercase tracking-ultra text-caramel">
              Product Name *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Electric Kettle 1.5L"
              className="h-11 w-full rounded-[8px] border border-cappuccino/60 bg-cream px-3.5 font-dm text-[13px] text-espresso outline-none focus:border-mocha"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-dm text-[11px] font-semibold uppercase tracking-ultra text-caramel">
              Brand
            </label>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="e.g. Little Essentials / Philips"
              className="h-11 w-full rounded-[8px] border border-cappuccino/60 bg-cream px-3.5 font-dm text-[13px] text-espresso outline-none focus:border-mocha"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-dm text-[11px] font-semibold uppercase tracking-ultra text-caramel">
              Category *
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="h-11 w-full rounded-[8px] border border-cappuccino/60 bg-cream px-3.5 font-dm text-[13px] text-espresso outline-none focus:border-mocha"
            >
              {existingCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="__custom__">+ Enter Custom Category</option>
            </select>
            {form.category === '__custom__' && (
              <input
                type="text"
                value={form.customCategory}
                onChange={(e) =>
                  setForm({ ...form, customCategory: e.target.value })
                }
                placeholder="Enter new category name"
                className="mt-2 h-10 w-full rounded-[8px] border border-cappuccino/60 bg-cream px-3 font-dm text-[13px] text-espresso outline-none focus:border-mocha"
              />
            )}
          </div>

          <div>
            <label className="mb-1.5 block font-dm text-[11px] font-semibold uppercase tracking-ultra text-caramel">
              SKU Code
            </label>
            <input
              type="text"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="e.g. LE-KET-001"
              className="h-11 w-full rounded-[8px] border border-cappuccino/60 bg-cream px-3.5 font-dm text-[13px] text-espresso outline-none focus:border-mocha"
            />
          </div>
        </div>

        {/* Price & Stock Quantity */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block font-dm text-[11px] font-semibold uppercase tracking-ultra text-caramel">
              Selling Price (₹) *
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              placeholder="e.g. 1499"
              className="h-11 w-full rounded-[8px] border border-cappuccino/60 bg-cream px-3.5 font-dm text-[13px] font-semibold text-espresso outline-none focus:border-mocha"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-dm text-[11px] font-semibold uppercase tracking-ultra text-caramel">
              Original MRP (₹)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={form.originalPrice}
              onChange={(e) =>
                setForm({ ...form, originalPrice: e.target.value })
              }
              placeholder="Optional strikethrough"
              className="h-11 w-full rounded-[8px] border border-cappuccino/60 bg-cream px-3.5 font-dm text-[13px] text-espresso outline-none focus:border-mocha"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-dm text-[11px] font-semibold uppercase tracking-ultra text-caramel">
              Available Quantity (Stock) *
            </label>
            <input
              type="number"
              min="0"
              step="1"
              required
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
              placeholder="e.g. 25"
              className="h-11 w-full rounded-[8px] border border-cappuccino/60 bg-cream px-3.5 font-dm text-[13px] font-semibold text-espresso outline-none focus:border-mocha"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block font-dm text-[11px] font-semibold uppercase tracking-ultra text-caramel">
            Description
          </label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe key features, wattage, dimensions, and materials..."
            className="w-full rounded-[8px] border border-cappuccino/60 bg-cream p-3.5 font-dm text-[13px] text-espresso outline-none focus:border-mocha"
          />
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <label className="flex cursor-pointer items-center gap-2 font-dm text-[13px] text-espresso">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="h-4 w-4 accent-mocha"
            />
            Visible in Storefront
          </label>

          <label className="flex cursor-pointer items-center gap-2 font-dm text-[13px] text-espresso">
            <input
              type="checkbox"
              checked={form.isNew}
              onChange={(e) => setForm({ ...form, isNew: e.target.checked })}
              className="h-4 w-4 accent-mocha"
            />
            Highlight as New Arrival
          </label>
        </div>

        {formError && (
          <div className="rounded-[8px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-dm text-[12.5px] text-rose-700">
            {formError}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3 border-t border-cappuccino/30 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-[8px] border border-cappuccino/60 px-5 font-dm text-[13px] font-medium text-mocha transition-colors hover:bg-cream"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploadingPhotos}
            className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-espresso px-6 font-dm text-[13px] font-semibold text-cream transition-colors hover:bg-mocha disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Saving Product...
              </>
            ) : (
              <>
                <CheckCircle2 size={15} />
                {editingProduct ? 'Save Changes' : 'Publish Product'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}

function AdminProductCard({ product, onEdit, onUpdateStock, onDelete }) {
  const [stockDraft, setStockDraft] = useState(Number(product.stock ?? 0))
  const [updatingStock, setUpdatingStock] = useState(false)

  useEffect(() => {
    setStockDraft(Number(product.stock ?? 0))
  }, [product.stock])

  const stockChanged = stockDraft !== Number(product.stock ?? 0)
  const coverImage = product.images?.[0] || ''

  const saveStock = async (nextQty) => {
    const cleanQty = Math.max(0, Math.floor(Number(nextQty) || 0))
    setUpdatingStock(true)
    await onUpdateStock(product.id || product._id, cleanQty)
    setUpdatingStock(false)
  }

  return (
    <div className="flex flex-col gap-4 rounded-[14px] border border-cappuccino/35 bg-cream-light p-4 transition-shadow hover:shadow-[0_8px_28px_rgba(59,42,34,0.07)] sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        {coverImage ? (
          <img
            src={coverImage}
            alt={product.name}
            className="h-16 w-16 flex-shrink-0 rounded-[10px] object-cover ring-1 ring-cappuccino/30"
          />
        ) : (
          <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-[10px] bg-cappuccino/25">
            <Package size={20} className="text-caramel" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate font-playfair text-[17px] font-bold text-espresso">
              {product.name}
            </h4>
            {product.isActive === false ? (
              <Badge
                label="Hidden"
                tone="bg-cappuccino/30 text-mocha ring-cappuccino/50"
              />
            ) : (
              <Badge
                label="Live"
                tone="bg-emerald-50 text-emerald-700 ring-emerald-600/20"
              />
            )}
            {Number(product.stock ?? 0) === 0 ? (
              <Badge
                label="Out of Stock"
                tone="bg-rose-50 text-rose-700 ring-rose-600/20"
              />
            ) : Number(product.stock ?? 0) <= 5 ? (
              <Badge
                label="Low Stock"
                tone="bg-amber-50 text-amber-700 ring-amber-600/20"
              />
            ) : null}
          </div>

          <p className="mt-0.5 font-dm text-[12px] text-caramel">
            {product.category || 'Uncategorized'}
            {product.brand ? ` · ${product.brand}` : ''}
            {product.sku ? ` · SKU: ${product.sku}` : ''}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-3 font-dm text-[12px]">
            <span className="font-semibold text-espresso">
              Price: {money(product.price)}
            </span>
            <span className="rounded-full bg-espresso/5 px-2.5 py-0.5 font-semibold text-mocha">
              Sold: {Number(product.soldCount || 0)} units (
              {money(product.soldRevenue || 0)})
            </span>
          </div>
        </div>
      </div>

      {/* Quantity Adjuster + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cappuccino/25 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
        <div className="flex items-center gap-1.5">
          <span className="mr-1 font-dm text-[11px] font-semibold uppercase tracking-wide text-caramel">
            Qty:
          </span>
          <button
            type="button"
            onClick={() => setStockDraft((q) => Math.max(0, q - 1))}
            className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-cappuccino/60 bg-cream text-espresso transition-colors hover:bg-espresso hover:text-cream"
            aria-label="Decrease quantity"
          >
            <Minus size={13} />
          </button>
          <input
            type="number"
            min="0"
            value={stockDraft}
            onChange={(e) =>
              setStockDraft(Math.max(0, Math.floor(Number(e.target.value) || 0)))
            }
            className="h-8 w-14 rounded-[7px] border border-cappuccino/60 bg-cream text-center font-dm text-[12.5px] font-semibold text-espresso outline-none focus:border-mocha"
          />
          <button
            type="button"
            onClick={() => setStockDraft((q) => q + 1)}
            className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-cappuccino/60 bg-cream text-espresso transition-colors hover:bg-espresso hover:text-cream"
            aria-label="Increase quantity"
          >
            <Plus size={13} />
          </button>

          {stockChanged && (
            <button
              type="button"
              disabled={updatingStock}
              onClick={() => saveStock(stockDraft)}
              className="ml-1 inline-flex h-8 items-center gap-1 rounded-[7px] bg-mocha px-3 font-dm text-[11px] font-semibold text-cream transition-colors hover:bg-espresso disabled:opacity-60"
            >
              {updatingStock ? '...' : 'Save'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEdit(product)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-cappuccino/60 bg-cream px-3 font-dm text-[12px] font-medium text-espresso transition-colors hover:border-mocha hover:bg-espresso hover:text-cream"
          >
            <Edit3 size={13} /> Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(product)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-rose-200 bg-rose-50 text-rose-600 transition-colors hover:bg-rose-600 hover:text-white"
            aria-label="Delete product"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}

const ORDER_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'paid', label: 'Paid' },
  { key: 'pending', label: 'Pending' },
  { key: 'fulfilled', label: 'Shipped' },
]

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { email, logout, isAuthenticated } = useAdminAuth()
  const { logout: customerLogout } = useShopifyAuth()

  const [activeTab, setActiveTab] = useState('orders') // 'orders' | 'products' | 'sales'
  const [orders, setOrders] = useState([])
  const [ordersSalesStats, setOrdersSalesStats] = useState(null)
  const [products, setProducts] = useState([])
  const [productSummary, setProductSummary] = useState(null)
  const [mediaStatus, setMediaStatus] = useState(null)

  const [loading, setLoading] = useState(true)
  const [productsLoading, setProductsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [bannerMessage, setBannerMessage] = useState(null)

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  const [productQuery, setProductQuery] = useState('')
  const [productCategoryFilter, setProductCategoryFilter] = useState('All')
  const [showProductForm, setShowProductForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)

  const doLogout = useCallback(() => {
    logout()
    customerLogout()
    navigate('/login', { replace: true })
  }, [logout, customerLogout, navigate])

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/orders?limit=100', {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      })
      if (res.status === 401 || res.status === 403) {
        doLogout()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to load orders')
      setOrders(data.orders || [])
      if (data.salesStats) setOrdersSalesStats(data.salesStats)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [doLogout])

  const fetchAdminProducts = useCallback(async () => {
    setProductsLoading(true)
    try {
      const res = await fetch('/api/admin/products?limit=100', {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      })
      if (res.status === 401 || res.status === 403) {
        doLogout()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to load products')
      setProducts(data.products || [])
      if (data.summary) setProductSummary(data.summary)
    } catch (err) {
      setError(err.message)
    } finally {
      setProductsLoading(false)
    }
  }, [doLogout])

  const fetchMediaStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/media/status', {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        setMediaStatus(data)
      }
    } catch {
      // Non-blocking status check
    }
  }, [])

  const refreshAll = useCallback(() => {
    fetchOrders()
    fetchAdminProducts()
    fetchMediaStatus()
  }, [fetchOrders, fetchAdminProducts, fetchMediaStatus])

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true })
      return
    }
    refreshAll()
  }, [isAuthenticated, navigate, refreshAll])

  const handleShipOrder = async (orderId) => {
    try {
      const res = await fetch('/api/admin/ship-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAdminToken()}`,
        },
        body: JSON.stringify({ orderId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to ship order')

      setOrders((current) =>
        current.map((o) => (o.id === orderId ? data.order : o))
      )
    } catch (err) {
      alert(err.message)
    }
  }

  const handleRevokeOrder = async (orderId) => {
    try {
      const res = await fetch('/api/admin/unship-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAdminToken()}`,
        },
        body: JSON.stringify({ orderId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to revoke shipment')

      setOrders((current) =>
        current.map((o) => (o.id === orderId ? data.order : o))
      )
    } catch (err) {
      alert(err.message)
    }
  }

  const handleUpdateStock = async (productId, stock) => {
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAdminToken()}`,
        },
        body: JSON.stringify({ stock }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not update quantity')
      }
      setBannerMessage(`Updated quantity for "${data.product.name}" to ${stock}.`)
      await fetchAdminProducts()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleDeleteProduct = async (product) => {
    if (
      !window.confirm(
        `Delete "${product.name}" permanently from the catalogue?`
      )
    )
      return
    try {
      const id = product.id || product._id
      const res = await fetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not delete product')
      }
      setBannerMessage(`Deleted "${product.name}".`)
      await fetchAdminProducts()
    } catch (err) {
      alert(err.message)
    }
  }

  const stats = useMemo(() => {
    const paid = orders.filter((o) =>
      String(o.financialStatus).toLowerCase().includes('paid')
    )
    const revenue = paid.reduce((s, o) => s + Number(o.total || 0), 0)
    const unfulfilled = orders.filter((o) => {
      const isShipped =
        String(o.fulfillmentStatus).toLowerCase() === 'fulfilled' ||
        (o.tags && o.tags.includes('shipped'))
      return !isShipped
    }).length

    const unitsSoldFromOrders = paid.reduce(
      (sum, o) =>
        sum +
        (o.items || []).reduce((itemSum, it) => itemSum + Number(it.quantity || 0), 0),
      0
    )

    const totalUnitsSold =
      productSummary?.totalUnitsSold ??
      ordersSalesStats?.totalUnitsSold ??
      unitsSoldFromOrders

    const totalStock =
      productSummary?.totalStock ??
      products.reduce((sum, p) => sum + Number(p.stock ?? 0), 0)

    return {
      totalOrders: orders.length,
      paidCount: paid.length,
      revenue,
      unfulfilled,
      totalUnitsSold,
      totalProducts: productSummary?.totalProducts ?? products.length,
      totalStock,
    }
  }, [orders, products, productSummary, ordersSalesStats])

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders.filter((o) => {
      const isShipped =
        String(o.fulfillmentStatus).toLowerCase() === 'fulfilled' ||
        (o.tags && o.tags.includes('shipped'))
      if (filter === 'paid' && !String(o.financialStatus).toLowerCase().includes('paid'))
        return false
      if (
        filter === 'pending' &&
        !String(o.financialStatus).toLowerCase().includes('pending')
      )
        return false
      if (filter === 'fulfilled' && !isShipped) return false
      if (!q) return true
      const hay = [
        o.name,
        o.orderNumber,
        o.razorpayPaymentId,
        o.customer?.name,
        o.customer?.email,
        o.customer?.phone,
        o.shippingAddress?.city,
        ...(o.items || []).map((i) => i.name || i.title),
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [orders, query, filter])

  const availableCategories = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES)
    products.forEach((p) => {
      if (p.category) set.add(p.category)
    })
    return Array.from(set)
  }, [products])

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase()
    return products.filter((p) => {
      if (
        productCategoryFilter !== 'All' &&
        p.category !== productCategoryFilter
      )
        return false
      if (!q) return true
      return [p.name, p.brand, p.category, p.sku]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [products, productQuery, productCategoryFilter])

  const productsSortedBySales = useMemo(() => {
    return [...products].sort(
      (a, b) => Number(b.soldCount || 0) - Number(a.soldCount || 0)
    )
  }, [products])

  return (
    <main className="min-h-screen bg-cream pt-24 sm:pt-32">
      <SEO
        title="Admin Control Panel"
        description="Little Essentials store administration, product uploads, and checkout tracking."
        noIndex
      />

      <div className="mx-auto max-w-screen-lg px-4 py-6 sm:px-6 sm:py-8">
        {/* Page Header */}
        <header className="mb-6 flex flex-col gap-4 border-b border-cappuccino/35 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
              Admin Control Desk · {email || 'littleessentialsofficial@gmail.com'}
            </p>
            <h1 className="mt-1 font-playfair text-[30px] font-bold leading-tight text-espresso sm:text-[38px]">
              Store Catalogue & Checkout
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mediaStatus && (
              <span className="inline-flex h-9 items-center rounded-full border border-cappuccino/50 bg-cream-light px-3 font-dm text-[11px] font-medium text-mocha">
                Storage:{' '}
                <strong className="ml-1 text-espresso">
                  {mediaStatus.configured ? 'Cloudflare R2' : 'Local Server'}
                </strong>
              </span>
            )}
            <button
              onClick={refreshAll}
              className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-cappuccino/55 bg-cream-light px-3 font-dm text-[12px] font-medium text-espresso transition-colors hover:bg-espresso hover:text-cream"
              type="button"
            >
              <RefreshCw
                size={13}
                className={loading || productsLoading ? 'animate-spin' : ''}
              />
              Refresh
            </button>
            <button
              onClick={doLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-espresso px-3.5 font-dm text-[12px] font-semibold text-cream transition-colors hover:bg-mocha"
              type="button"
            >
              <LogOut size={13} /> Logout
            </button>
          </div>
        </header>

        {/* Overview KPI Cards */}
        <section className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard
            icon={ShoppingBag}
            label="Total Orders"
            value={stats.totalOrders}
            hint={`${stats.paidCount} paid checkouts`}
            accent="bg-espresso/5 text-mocha"
          />
          <StatCard
            icon={IndianRupee}
            label="Paid Revenue"
            value={money(stats.revenue)}
            hint="verified Razorpay totals"
            accent="bg-emerald-50 text-emerald-700"
          />
          <StatCard
            icon={TrendingUp}
            label="Products Sold"
            value={stats.totalUnitsSold}
            hint={`across ${stats.paidCount} confirmed orders`}
            accent="bg-caramel/15 text-mocha"
          />
          <StatCard
            icon={Layers}
            label="Inventory / To Ship"
            value={`${stats.totalStock} in stock`}
            hint={`${stats.totalProducts} products · ${stats.unfulfilled} to ship`}
            accent="bg-sky-50 text-sky-700"
          />
        </section>

        {/* Primary Section Tabs */}
        <nav
          aria-label="Admin sections"
          className="mb-6 flex flex-wrap gap-2 border-b border-cappuccino/35 pb-4"
        >
          {[
            {
              key: 'orders',
              label: `Orders & Checkout (${orders.length})`,
              icon: ShoppingBag,
            },
            {
              key: 'products',
              label: `Products & Upload (${products.length})`,
              icon: Package,
            },
            {
              key: 'sales',
              label: `Products Sold (${stats.totalUnitsSold})`,
              icon: BarChart3,
            },
          ].map((tabItem) => {
            const Icon = tabItem.icon
            const active = activeTab === tabItem.key
            return (
              <button
                key={tabItem.key}
                type="button"
                onClick={() => setActiveTab(tabItem.key)}
                className={`inline-flex h-10 items-center gap-2 rounded-full px-4 font-dm text-[12.5px] font-semibold transition-all ${
                  active
                    ? 'bg-espresso text-cream shadow-[0_6px_18px_rgba(59,42,34,0.16)]'
                    : 'border border-cappuccino/55 bg-cream-light text-mocha hover:border-mocha hover:text-espresso'
                }`}
              >
                <Icon size={14} />
                {tabItem.label}
              </button>
            )
          })}
        </nav>

        {bannerMessage && (
          <div className="mb-5 flex items-center justify-between rounded-[10px] border border-emerald-200 bg-emerald-50 px-4 py-3 font-dm text-[13px] text-emerald-800">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={16} />
              {bannerMessage}
            </span>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              className="text-emerald-700 hover:text-emerald-950"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {error ? (
          <div className="mb-4 rounded-[10px] border border-rose-200 bg-rose-50 p-3.5 font-dm text-[13px] text-rose-600">
            {error}
          </div>
        ) : null}

        {/* TAB 1: ORDERS & CHECKOUT DETAILS */}
        {activeTab === 'orders' && (
          <section>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-sm">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-caramel"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search order, customer, email, payment ID…"
                  className="h-11 w-full rounded-[10px] border border-cappuccino/55 bg-cream-light pl-9 pr-3 font-dm text-[13px] text-espresso outline-none transition-colors placeholder:text-caramel/60 focus:border-mocha"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ORDER_FILTERS.map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setFilter(f.key)}
                    className={`h-9 rounded-full px-3.5 font-dm text-[12px] font-medium transition-colors ${
                      filter === f.key
                        ? 'bg-espresso text-cream'
                        : 'border border-cappuccino/55 bg-cream-light text-espresso hover:border-caramel'
                    }`}
                    type="button"
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loading && orders.length === 0 ? (
              <div className="space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-[76px] animate-pulse rounded-[14px] border border-cappuccino/20 bg-cream-light"
                  />
                ))}
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-cappuccino/55 bg-cream-light py-16 text-center">
                <Clock size={26} className="mx-auto mb-3 text-caramel/60" />
                <p className="font-playfair text-[19px] font-semibold text-espresso">
                  {orders.length === 0 ? 'No orders yet' : 'No matching orders'}
                </p>
                <p className="mt-1 font-dm text-[13px] text-caramel">
                  {orders.length === 0
                    ? 'Completed customer checkouts will appear here automatically.'
                    : 'Try a different search or filter.'}
                </p>
              </div>
            ) : (
              <>
                <p className="mb-3 font-dm text-[12px] text-caramel">
                  Showing{' '}
                  <span className="font-semibold text-espresso">
                    {filteredOrders.length}
                  </span>{' '}
                  of {orders.length} orders · Click any order to inspect full
                  checkout & payment details
                </p>
                <div className="space-y-3">
                  {filteredOrders.map((o) => (
                    <OrderCard
                      key={o.id}
                      order={o}
                      onShip={handleShipOrder}
                      onRevoke={handleRevokeOrder}
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 2: PRODUCTS, PHOTO UPLOAD & STOCK MANAGEMENT */}
        {activeTab === 'products' && (
          <section>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-caramel"
                  />
                  <input
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder="Search products, brand, SKU…"
                    className="h-11 w-full rounded-[10px] border border-cappuccino/55 bg-cream-light pl-9 pr-3 font-dm text-[13px] text-espresso outline-none focus:border-mocha"
                  />
                </div>
                <select
                  value={productCategoryFilter}
                  onChange={(e) => setProductCategoryFilter(e.target.value)}
                  className="h-11 rounded-[10px] border border-cappuccino/55 bg-cream-light px-3 font-dm text-[12.5px] text-espresso outline-none focus:border-mocha"
                >
                  <option value="All">All Categories</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null)
                  setShowProductForm((prev) => (editingProduct ? true : !prev))
                }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-espresso px-5 font-dm text-[13px] font-semibold text-cream transition-colors hover:bg-mocha"
              >
                <Plus size={16} /> Upload New Product
              </button>
            </div>

            {showProductForm && (
              <ProductFormPanel
                key={editingProduct ? editingProduct.id || editingProduct._id : 'new'}
                editingProduct={editingProduct}
                existingCategories={availableCategories}
                onCancel={() => {
                  setShowProductForm(false)
                  setEditingProduct(null)
                }}
                onSaved={async (savedProduct, wasEdit) => {
                  setShowProductForm(false)
                  setEditingProduct(null)
                  setBannerMessage(
                    wasEdit
                      ? `Updated "${savedProduct.name}" successfully.`
                      : `Published "${savedProduct.name}" to the storefront!`
                  )
                  await fetchAdminProducts()
                }}
              />
            )}

            {productsLoading && products.length === 0 ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-24 animate-pulse rounded-[14px] border border-cappuccino/20 bg-cream-light"
                  />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-cappuccino/55 bg-cream-light py-16 text-center">
                <Package size={28} className="mx-auto mb-3 text-caramel/60" />
                <p className="font-playfair text-[19px] font-semibold text-espresso">
                  No matching products
                </p>
                <p className="mt-1 font-dm text-[13px] text-caramel">
                  Use “Upload New Product” above to add items and photos to your
                  catalogue.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredProducts.map((p) => (
                  <AdminProductCard
                    key={p.id || p._id}
                    product={p}
                    onEdit={(prod) => {
                      setEditingProduct(prod)
                      setShowProductForm(true)
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                    }}
                    onUpdateStock={handleUpdateStock}
                    onDelete={handleDeleteProduct}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: SALES & PRODUCTS SOLD BREAKDOWN */}
        {activeTab === 'sales' && (
          <section className="rounded-[16px] border border-cappuccino/40 bg-cream-light p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-cappuccino/30 pb-4">
              <div>
                <p className="font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
                  Inventory & Sales Velocity
                </p>
                <h2 className="mt-1 font-playfair text-[24px] font-bold text-espresso">
                  Products Sold Summary
                </h2>
              </div>
              <div className="flex gap-4 font-dm text-[12.5px]">
                <span className="text-caramel">
                  Total Sold:{' '}
                  <strong className="text-espresso">
                    {stats.totalUnitsSold} units
                  </strong>
                </span>
                <span className="text-caramel">
                  Remaining Stock:{' '}
                  <strong className="text-espresso">
                    {stats.totalStock} units
                  </strong>
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left">
                <thead>
                  <tr className="border-b border-cappuccino/35 font-dm text-[10px] font-semibold uppercase tracking-ultra text-caramel">
                    <th className="py-3 pr-3">Product</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3 text-right">Price</th>
                    <th className="px-3 py-3 text-right">In Stock</th>
                    <th className="px-3 py-3 text-right">Qty Sold</th>
                    <th className="py-3 pl-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cappuccino/20 font-dm text-[13px]">
                  {productsSortedBySales.map((p) => (
                    <tr key={p.id || p._id} className="hover:bg-cream/60">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          {p.images?.[0] ? (
                            <img
                              src={p.images[0]}
                              alt={p.name}
                              className="h-10 w-10 rounded-[7px] object-cover ring-1 ring-cappuccino/30"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-[7px] bg-cappuccino/25">
                              <Package size={15} className="text-caramel" />
                            </div>
                          )}
                          <div>
                            <p className="font-playfair text-[15px] font-bold text-espresso">
                              {p.name}
                            </p>
                            {p.sku ? (
                              <p className="text-[11px] text-caramel">
                                {p.sku}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-caramel">
                        {p.category || '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-espresso">
                        {money(p.price)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span
                          className={`font-semibold ${
                            Number(p.stock || 0) === 0
                              ? 'text-rose-600'
                              : Number(p.stock || 0) <= 5
                                ? 'text-amber-700'
                                : 'text-espresso'
                          }`}
                        >
                          {Number(p.stock || 0)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span className="inline-flex min-w-[34px] justify-center rounded-full bg-espresso/10 px-2.5 py-0.5 text-[12px] font-bold text-espresso">
                          {Number(p.soldCount || 0)}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right font-semibold text-espresso">
                        {money(p.soldRevenue || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {/* Bottom Admin Identity Footer */}
      <div className="mt-10 border-t border-cappuccino/30 bg-espresso">
        <div className="mx-auto flex max-w-screen-lg items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-caramel/20 ring-1 ring-inset ring-caramel/30">
              <PackageCheck size={17} className="text-caramel" />
            </div>
            <div>
              <p className="font-playfair text-[16px] font-bold leading-none text-cream">
                Little Essentials
              </p>
              <p className="mt-0.5 font-dm text-[10px] uppercase tracking-ultra text-caramel">
                Admin · Catalogue & Checkout Control
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden font-dm text-[12px] text-cream/65 sm:block">
              {email}
            </span>
            <button
              onClick={doLogout}
              className="flex h-9 items-center gap-1.5 rounded-[9px] bg-caramel px-3 font-dm text-[12px] font-medium text-espresso transition-colors hover:bg-cream"
              type="button"
            >
              <LogOut size={13} /> Logout
            </button>
          </div>
        </div>
      </div>
    </main>
  )
}
