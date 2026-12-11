const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { ObjectId } = require('mongodb');

const { connectDB } = require('../config/db');
const {
  listAllOrders,
  findOrderByNumber,
  findOrderById,
  updateOrderStatus,
} = require('../models/Order');
const {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../models/Product');
const { listCustomers } = require('../models/Customer');
const { authenticateAdmin } = require('../middleware/auth');
const multer = require('multer');
const {
  isR2Configured,
  uploadMedia,
  deleteMedia,
} = require('../services/r2');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max (covers images and videos)
  },
});

const router = express.Router();

function getAdminSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.AUTH_JWT_SECRET;
}

function normalizeAdminOrder(order, customerLookup = {}) {
  if (!order) return null;
  const id = order._id ? order._id.toString() : order.orderNumber;
  const isPaid = order.paymentStatus === 'paid';
  const isShipped = order.orderStatus === 'shipped' || order.orderStatus === 'delivered' || order.fulfillmentStatus === 'FULFILLED';
  const addr = order.shippingAddress || {};
  const resolvedEmail =
    addr.email ||
    order.customerEmail ||
    customerLookup[String(order.customerId)] ||
    '';

  const normalizedItems = (order.items || []).map((i) => ({
    ...i,
    name: i.name || i.title || 'Product',
    title: i.name || i.title || 'Product',
    variantTitle: i.variant || i.variantTitle || '',
    sku: i.sku || '',
    quantity: Number(i.quantity || 0),
    price: Number(i.price || 0),
    lineTotal: Number(i.lineTotal ?? (Number(i.price || 0) * Number(i.quantity || 0))),
    image: i.image || '',
  }));

  return {
    ...order,
    id,
    orderNumber: order.orderNumber,
    name: `#${order.orderNumber}`,
    subtotal: Number(order.subtotal ?? order.total ?? 0),
    shippingFee: Number(order.shippingFee || 0),
    total: Number(order.total || 0),
    shippingMethod: order.shippingMethod || { id: 'standard', name: 'Standard Delivery' },
    paymentMethod: order.paymentMethod || (isPaid ? 'razorpay' : 'pending'),
    financialStatus: isPaid ? 'PAID' : (order.paymentStatus ? order.paymentStatus.toUpperCase() : 'PENDING'),
    fulfillmentStatus: isShipped ? 'FULFILLED' : 'UNFULFILLED',
    tags: isShipped ? ['shipped'] : [],
    note: order.notes || order.note || '',
    customer: {
      name: addr.name || 'Customer',
      phone: addr.phone || '',
      email: resolvedEmail,
    },
    shippingAddress: {
      ...addr,
      name: addr.name || 'Customer',
      email: resolvedEmail,
      phone: addr.phone || '',
      address1: addr.address1 || addr.addressLine1 || '',
      address2: addr.address2 || addr.addressLine2 || '',
      addressLine1: addr.addressLine1 || addr.address1 || '',
      addressLine2: addr.addressLine2 || addr.address2 || '',
      city: addr.city || '',
      province: addr.province || addr.state || '',
      state: addr.state || addr.province || '',
      zip: addr.zip || addr.postalCode || '',
      postalCode: addr.postalCode || addr.zip || '',
      country: addr.country || 'India',
    },
    items: normalizedItems,
    lineItems: normalizedItems,
  };
}

/**
 * Helper: build per-product sales statistics from paid orders
 */
async function getPaidProductSalesStats(db) {
  const paidOrders = await db
    .collection('orders')
    .find({ paymentStatus: 'paid' })
    .project({ items: 1, total: 1 })
    .toArray();

  const byProductId = new Map();
  const byProductName = new Map();
  let totalUnitsSold = 0;
  let totalPaidRevenue = 0;

  for (const order of paidOrders) {
    totalPaidRevenue += Number(order.total || 0);
    for (const item of order.items || []) {
      const qty = Math.max(0, Number(item.quantity || 0));
      const lineRev = Number(item.lineTotal ?? Number(item.price || 0) * qty);
      totalUnitsSold += qty;

      if (item.productId) {
        const key = String(item.productId);
        const prev = byProductId.get(key) || { soldCount: 0, soldRevenue: 0 };
        byProductId.set(key, {
          soldCount: prev.soldCount + qty,
          soldRevenue: prev.soldRevenue + lineRev,
        });
      }

      if (item.name) {
        const nameKey = String(item.name).trim().toLowerCase();
        const prev = byProductName.get(nameKey) || { soldCount: 0, soldRevenue: 0 };
        byProductName.set(nameKey, {
          soldCount: prev.soldCount + qty,
          soldRevenue: prev.soldRevenue + lineRev,
        });
      }
    }
  }

  return {
    paidOrderCount: paidOrders.length,
    totalUnitsSold,
    totalPaidRevenue,
    byProductId,
    byProductName,
  };
}

/**
 * Admin Login
 * POST /api/admin/login
 */
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required',
      });
    }

    const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const envAdminPassword = process.env.ADMIN_PASSWORD || '';

    let isAuthenticated = false;

    // Check configured environment credentials
    if (envAdminEmail && envAdminPassword && email === envAdminEmail && password === envAdminPassword) {
      isAuthenticated = true;
    } else {
      // Check database admins collection if present
      const db = await connectDB();
      const adminUser = await db.collection('admins').findOne({ email });
      if (adminUser && adminUser.passwordHash) {
        isAuthenticated = await bcrypt.compare(password, adminUser.passwordHash);
      }
    }

    if (!isAuthenticated) {
      return res.status(401).json({
        success: false,
        error: 'Invalid admin credentials',
      });
    }

    const secret = getAdminSecret();
    if (!secret) {
      return res.status(500).json({
        success: false,
        error: 'Admin authentication secret not configured',
      });
    }

    const token = jwt.sign(
      {
        sub: 'admin_primary',
        email,
        role: 'admin',
      },
      secret,
      { expiresIn: '12h' }
    );

    return res.json({
      success: true,
      token,
      email,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Exchange customer token for admin session if user is admin
 * POST /api/admin/exchange-token
 */
router.post('/exchange-token', async (req, res, next) => {
  try {
    const { customerAccessToken } = req.body;
    if (!customerAccessToken) {
      return res.status(400).json({ success: false, error: 'Token missing' });
    }

    const secret = process.env.AUTH_JWT_SECRET;
    const payload = jwt.verify(customerAccessToken, secret);

    const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (payload.email && envAdminEmail && payload.email.toLowerCase() === envAdminEmail) {
      const adminSecret = getAdminSecret();
      const token = jwt.sign(
        { sub: payload.sub, email: payload.email, role: 'admin' },
        adminSecret,
        { expiresIn: '12h' }
      );
      return res.json({ success: true, token, email: payload.email });
    }

    return res.status(403).json({ success: false, error: 'User is not an authorized administrator' });
  } catch (error) {
    return res.status(401).json({ success: false, error: 'Invalid token' });
  }
});

/**
 * List orders for Admin
 * GET /api/admin/orders
 */
router.get('/orders', authenticateAdmin, async (req, res, next) => {
  try {
    const limit = Number(req.query.first || req.query.limit || 100);
    const page = Number(req.query.page || 1);
    const status = req.query.status;
    const search = req.query.search;

    const result = await listAllOrders({ page, limit, status, search });
    const db = await connectDB();

    // Populate missing emails from customer accounts if needed
    const customerIds = [
      ...new Set(
        result.orders
          .map((o) => o.customerId)
          .filter((id) => id && ObjectId.isValid(String(id)))
          .map((id) => new ObjectId(String(id)))
      ),
    ];

    const customerLookup = {};
    if (customerIds.length > 0) {
      const customers = await db
        .collection('customers')
        .find({ _id: { $in: customerIds } })
        .project({ email: 1 })
        .toArray();
      for (const c of customers) {
        customerLookup[c._id.toString()] = c.email;
      }
    }

    const salesStats = await getPaidProductSalesStats(db);

    res.json({
      success: true,
      orders: result.orders.map((o) => normalizeAdminOrder(o, customerLookup)),
      pagination: result.pagination,
      salesStats: {
        paidOrderCount: salesStats.paidOrderCount,
        totalUnitsSold: salesStats.totalUnitsSold,
        totalPaidRevenue: salesStats.totalPaidRevenue,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get single order details
 * GET /api/admin/orders/:orderNumber
 */
router.get('/orders/:orderNumber', authenticateAdmin, async (req, res, next) => {
  try {
    const { orderNumber } = req.params;
    let order = await findOrderByNumber(orderNumber);
    if (!order && ObjectId.isValid(orderNumber)) {
      order = await findOrderById(orderNumber);
    }

    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    res.json({
      success: true,
      order: normalizeAdminOrder(order),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Update order status
 * PATCH /api/admin/orders/:orderNumber
 */
router.patch('/orders/:orderNumber', authenticateAdmin, async (req, res, next) => {
  try {
    const { orderNumber } = req.params;
    const updated = await updateOrderStatus(orderNumber, req.body);

    if (!updated) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    res.json({
      success: true,
      order: normalizeAdminOrder(updated),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Ship order (compatibility with AdminDashboard)
 * POST /api/admin/ship-order
 */
router.post('/ship-order', authenticateAdmin, async (req, res, next) => {
  try {
    const { orderId, trackingNumber, carrier } = req.body;
    let order = await findOrderByNumber(orderId);
    if (!order && ObjectId.isValid(orderId)) {
      order = await findOrderById(orderId);
    }

    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const updated = await updateOrderStatus(order.orderNumber, {
      orderStatus: 'shipped',
      trackingNumber: trackingNumber || `TRK${Date.now()}`,
      carrier: carrier || 'Standard Express',
    });

    res.json({
      success: true,
      message: 'Order marked as shipped',
      order: normalizeAdminOrder(updated),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Unship / Revoke shipment (compatibility with AdminDashboard)
 * POST /api/admin/unship-order
 */
router.post('/unship-order', authenticateAdmin, async (req, res, next) => {
  try {
    const { orderId } = req.body;
    let order = await findOrderByNumber(orderId);
    if (!order && ObjectId.isValid(orderId)) {
      order = await findOrderById(orderId);
    }

    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const updated = await updateOrderStatus(order.orderNumber, {
      orderStatus: 'confirmed',
      trackingNumber: null,
      carrier: null,
    });

    res.json({
      success: true,
      message: 'Shipment revoked',
      order: normalizeAdminOrder(updated),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * List customers
 * GET /api/admin/customers
 */
router.get('/customers', authenticateAdmin, async (req, res, next) => {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    const result = await listCustomers({ page, limit });

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * List products (including inactive) with per-product sold quantities
 * GET /api/admin/products
 */
router.get('/products', authenticateAdmin, async (req, res, next) => {
  try {
    const result = await getProducts({
      search: req.query.search || '',
      category: req.query.category || '',
      sort: req.query.sort || 'newest',
      page: req.query.page,
      limit: req.query.limit || 100,
      includeInactive: true,
    });

    const db = await connectDB();
    const salesStats = await getPaidProductSalesStats(db);

    let totalStock = 0;
    let activeProducts = 0;
    let outOfStockCount = 0;
    let lowStockCount = 0;

    const enrichedProducts = result.products.map((product) => {
      const idStr = product._id ? product._id.toString() : '';
      const slugStr = product.slug ? String(product.slug) : '';
      const nameKey = product.name ? String(product.name).trim().toLowerCase() : '';

      const byId = salesStats.byProductId.get(idStr);
      const bySlug = slugStr ? salesStats.byProductId.get(slugStr) : null;
      const byName = nameKey ? salesStats.byProductName.get(nameKey) : null;
      const matched = byId || bySlug || byName || { soldCount: 0, soldRevenue: 0 };

      const stockQty = Math.max(0, Number(product.stock ?? product.inventory ?? 0));
      totalStock += stockQty;
      if (product.isActive !== false) activeProducts += 1;
      if (stockQty === 0) outOfStockCount += 1;
      else if (stockQty <= 5) lowStockCount += 1;

      return {
        ...product,
        id: idStr,
        stock: stockQty,
        soldCount: matched.soldCount,
        soldRevenue: matched.soldRevenue,
      };
    });

    res.json({
      success: true,
      products: enrichedProducts,
      pagination: result.pagination,
      summary: {
        totalProducts: enrichedProducts.length,
        activeProducts,
        totalStock,
        outOfStockCount,
        lowStockCount,
        totalUnitsSold: salesStats.totalUnitsSold,
        totalPaidRevenue: salesStats.totalPaidRevenue,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Create product
 * POST /api/admin/products
 */
router.post('/products', authenticateAdmin, async (req, res, next) => {
  try {
    const product = await createProduct(req.body);
    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Update product
 * PATCH /api/admin/products/:id
 */
router.patch('/products/:id', authenticateAdmin, async (req, res, next) => {
  try {
    const product = await updateProduct(req.params.id, req.body);
    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    res.json({
      success: true,
      message: 'Product updated successfully',
      product,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Delete product
 * DELETE /api/admin/products/:id
 */
router.delete('/products/:id', authenticateAdmin, async (req, res, next) => {
  try {
    const deleted = await deleteProduct(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    res.json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * View payment logs
 * GET /api/admin/payments
 */
router.get('/payments', authenticateAdmin, async (req, res, next) => {
  try {
    const db = await connectDB();
    const orders = await db.collection('orders')
      .find({ paymentStatus: 'paid' })
      .sort({ paidAt: -1, createdAt: -1 })
      .limit(50)
      .toArray();

    const payments = orders.map(o => ({
      orderNumber: o.orderNumber,
      amount: o.total,
      currency: o.currency,
      paymentMethod: o.paymentMethod,
      razorpayOrderId: o.razorpayOrderId,
      razorpayPaymentId: o.razorpayPaymentId,
      paidAt: o.paidAt || o.updatedAt,
      customer: o.shippingAddress?.name,
    }));

    res.json({
      success: true,
      payments,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Check media storage status (Cloudflare R2 or Local Fallback)
 * GET /api/admin/media/status
 */
router.get('/media/status', authenticateAdmin, (req, res) => {
  const configured = isR2Configured();
  return res.json({
    success: true,
    configured,
    storageMode: configured ? 'r2' : 'local',
    bucket: configured ? process.env.R2_BUCKET_NAME : null,
    publicUrl: configured ? (process.env.R2_PUBLIC_URL || null) : '/uploads',
    message: configured
      ? 'Cloudflare R2 storage is connected and ready for uploads.'
      : 'Using local server media storage (/uploads) while Cloudflare R2 is paused.',
  });
});

/**
 * Upload media (image or video) to Cloudflare R2 (or local /uploads while R2 is paused)
 * POST /api/admin/media/upload
 */
router.post(
  '/media/upload',
  authenticateAdmin,
  upload.array('files', 10),
  async (req, res, next) => {
    try {
      const files = req.files || [];
      if (files.length === 0 && req.file) {
        files.push(req.file);
      }

      if (files.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No files provided for upload',
        });
      }

      const folder = String(req.body.folder || 'products').trim();

      const results = [];
      for (const file of files) {
        const uploaded = await uploadMedia({
          fileBuffer: file.buffer,
          mimeType: file.mimetype,
          originalName: file.originalname,
          folder,
        });
        results.push(uploaded);
      }

      const storageLabel = isR2Configured() ? 'Cloudflare R2' : 'server local storage';

      return res.status(201).json({
        success: true,
        storageMode: isR2Configured() ? 'r2' : 'local',
        message: `Successfully uploaded ${results.length} media file(s) to ${storageLabel}`,
        files: results,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Delete media from Cloudflare R2
 * DELETE /api/admin/media
 */
router.delete('/media', authenticateAdmin, async (req, res, next) => {
  try {
    const key = String(req.body.key || req.query.key || '').trim();

    if (!key) {
      return res.status(400).json({
        success: false,
        error: 'Media key is required',
      });
    }

    await deleteMedia(key);

    return res.json({
      success: true,
      message: `Media object '${key}' deleted successfully from Cloudflare R2`,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

