import { create } from 'zustand';
import { getActivePromotionsApi } from '../api/promotions.api';

let activePromotionsCache = [];
let lastFetch = 0;

async function getActivePromotions() {
  const now = Date.now();
  if (now - lastFetch > 30000) {
    try {
      activePromotionsCache = await getActivePromotionsApi();
      lastFetch = now;
    } catch (e) {
      // use existing cache on error
    }
  }
  return activePromotionsCache;
}

function computePromotionDiscount(product, quantity, promotions) {
  for (const p of promotions) {
    if (p.applies_to === 'all') {
      const discount = p.type === 'percentage'
        ? (product.sale_price || 0) * (p.value / 100)
        : p.value;
      return { amount: Math.round(discount * 100) / 100, promotion_id: p.id, name_ar: p.name_ar, name_en: p.name_en };
    }
    if (p.applies_to === 'category' && product.category_id && Number(p.target_id) === Number(product.category_id)) {
      const discount = p.type === 'percentage'
        ? (product.sale_price || 0) * (p.value / 100)
        : p.value;
      return { amount: Math.round(discount * 100) / 100, promotion_id: p.id, name_ar: p.name_ar, name_en: p.name_en };
    }
    if (p.applies_to === 'product' && Number(p.target_id) === Number(product.id)) {
      const discount = p.type === 'percentage'
        ? (product.sale_price || 0) * (p.value / 100)
        : p.value;
      return { amount: Math.round(discount * 100) / 100, promotion_id: p.id, name_ar: p.name_ar, name_en: p.name_en };
    }
  }
  return null;
}

const useCartStore = create((set, get) => ({
  items: [], // elements: { product, quantity, promotion_discount: { amount, promotion_id, name_ar, name_en } | null }
  discountAmount: 0,
  taxRate: 19, // 19% VAT
  paymentMethod: 'cash',
  amountPaid: 0,
  notes: '',
  customer: null, // { id, name, phone }

  addToCart: async (product) => {
    const { items } = get();
    const existing = items.find(item => item.product.id === product.id);

    if (existing) {
      if (existing.quantity >= product.quantity) {
        throw new Error(`عذراً، لا تتوفر كمية أكبر في المخزن لهذا المنتج: ${product.name_ar}`);
      }
      const newItems = items.map(item =>
        item.product.id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      );
      set({ items: newItems });
    } else {
      if (product.quantity < 1) {
        throw new Error(`عذراً، المنتج ${product.name_ar} غير متوفر في المخزن حالياً`);
      }
      const promotions = await getActivePromotions();
      const promoDiscount = computePromotionDiscount(product, 1, promotions);
      set({ items: [...items, { product, quantity: 1, promotion_discount: promoDiscount }] });
    }
  },

  removeFromCart: (productId) => {
    const { items } = get();
    set({ items: items.filter(item => item.product.id !== productId) });
  },

  updateQuantity: (productId, quantity) => {
    const { items } = get();
    const targetItem = items.find(item => item.product.id === productId);
    if (!targetItem) return;

    const parsedQty = parseInt(quantity, 10);
    if (isNaN(parsedQty) || parsedQty <= 0) {
      get().removeFromCart(productId);
      return;
    }

    if (parsedQty > targetItem.product.quantity) {
      throw new Error(`الكمية المطلوبة تتجاوز المتاح في المخزن للمنتج: ${targetItem.product.name_ar}`);
    }

    const newItems = items.map(item =>
      item.product.id === productId ? { ...item, quantity: parsedQty } : item
    );
    set({ items: newItems });
  },

  setDiscount: (amount) => {
    set({ discountAmount: Math.round(Math.max(0, parseFloat(amount || 0)) * 100) / 100 }); // math: round to 2dp
  },

  setPaymentMethod: (method) => {
    set({ paymentMethod: method });
  },

  setAmountPaid: (paid) => {
    set({ amountPaid: Math.round(Math.max(0, parseFloat(paid || 0)) * 100) / 100 }); // math: round to 2dp
  },

  setNotes: (notes) => {
    set({ notes });
  },

  setCustomer: (customer) => {
    set({ customer: { id: customer.id, name: customer.name, phone: customer.phone || '' } });
  },

  removeCustomer: () => {
    set({ customer: null });
  },

  setTaxRate: (rate) => {
    set({ taxRate: Math.round(Math.max(0, parseFloat(rate) || 0) * 100) / 100 }); // math: round to 2dp
  },

  clearCart: () => {
    set({
      items: [],
      discountAmount: 0,
      paymentMethod: 'cash',
      amountPaid: 0,
      notes: '',
      customer: null
    });
  },

  refreshPromotions: async () => {
    lastFetch = 0;
    try {
      const promotions = await getActivePromotions();
      const { items } = get();
      const newItems = items.map(item => {
        const promoDiscount = computePromotionDiscount(item.product, item.quantity, promotions);
        return { ...item, promotion_discount: promoDiscount };
      });
      set({ items: newItems });
    } catch (e) {
      // silent
    }
  },

  // Computations
  getSubtotal: () => {
    return Math.round(get().items.reduce((sum, item) => sum + (item.product.sale_price * item.quantity), 0) * 100) / 100; // math: round to 2dp
  },

  getPromotionDiscountTotal: () => {
    return Math.round(get().items.reduce((sum, item) => {
      if (item.promotion_discount) {
        return sum + (item.promotion_discount.amount * item.quantity);
      }
      return sum;
    }, 0) * 100) / 100;
  },

  getTaxAmount: () => {
    const subtotal = get().getSubtotal();
    const discount = get().discountAmount;
    const promoDiscount = get().getPromotionDiscountTotal();
    const base = Math.max(0, subtotal - discount - promoDiscount);
    return Math.round(base * (get().taxRate / 100) * 100) / 100; // math: round to 2dp instead of integer
  },

  getFinalTotal: () => {
    const subtotal = get().getSubtotal();
    const discount = get().discountAmount;
    const promoDiscount = get().getPromotionDiscountTotal();
    const tax = get().getTaxAmount();
    return Math.round(Math.max(0, subtotal - discount - promoDiscount + tax) * 100) / 100; // math: round to 2dp
  },

  getChangeAmount: () => {
    const total = get().getFinalTotal();
    const paid = get().amountPaid;
    return paid > total ? Math.round((paid - total) * 100) / 100 : 0; // math: round to 2dp
  }
}));

export default useCartStore;
