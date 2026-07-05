import React, { useState, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useBundlesStore from '../store/useBundlesStore';
import useInventoryStore from '../store/useInventoryStore';
import useSettingsStore from '../store/useSettingsStore';
import useNotification from '../hooks/useNotification';
import formatCurrency from '../utils/formatCurrency';
import {
  Plus, Edit2, Trash2, Search, Package, Image as ImageIcon,   ShoppingBag, ChevronDown, X, RefreshCw
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';

export default function Bundles() {
  const { showSuccess, showError, showWarning } = useNotification();
  const { language } = useSettingsStore();
  const isEn = language === 'en';

  const { bundles, isLoading, fetchBundles, addBundle, updateBundle, deleteBundle } = useBundlesStore(
    useShallow(state => ({
      bundles: state.bundles,
      isLoading: state.isLoading,
      fetchBundles: state.fetchBundles,
      addBundle: state.addBundle,
      updateBundle: state.updateBundle,
      deleteBundle: state.deleteBundle,
    }))
  );
  const products = useInventoryStore(state => state.products);
  const fetchProducts = useInventoryStore(state => state.fetchProducts);

  const handleRefresh = () => {
    fetchBundles({ force: true });
    fetchProducts({ force: true });
    showSuccess(isEn ? 'Bundles refreshed' : 'تم تحديث الحزم');
  };

  const [searchTerm, setSearchTerm] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name_ar: '',
    name_en: '',
    price: '',
    image_url: ''
  });
  const [bundleItems, setBundleItems] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [productSearch, setProductSearch] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false, title: '', message: '', onConfirm: null, isLoading: false
  });

  useEffect(() => {
    fetchBundles();
    fetchProducts();
    const handleSync = () => { fetchBundles(); fetchProducts(); };
    window.addEventListener('data-synced', handleSync);
    window.addEventListener('dashboard-refresh', handleSync);
    return () => {
      window.removeEventListener('data-synced', handleSync);
      window.removeEventListener('dashboard-refresh', handleSync);
    };
  }, []);

  const filteredBundles = bundles.filter(b =>
    (b.name_ar || '').toLowerCase().includes((searchTerm || '').toLowerCase()) ||
    (b.name_en || '').toLowerCase().includes((searchTerm || '').toLowerCase())
  );

  const clearFieldError = (field) => {
    setFormErrors(prev => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setImageFile(null);
    setFormData({ name_ar: '', name_en: '', price: '', image_url: '' });
    setBundleItems([]);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (b) => {
    setEditingId(Number(b.id));
    setImageFile(null);
    setFormData({
      name_ar: b.name_ar,
      name_en: b.name_en || '',
      price: String(b.price),
      image_url: b.image_url || ''
    });
    setBundleItems((b.items || []).map(it => ({
      product_id: it.product_id,
      product: products.find(p => p.id === it.product_id) || { id: it.product_id, name_ar: '...', name_en: '' },
      quantity: it.quantity
    })));
    setIsModalOpen(true);
  };

  const addProductToBundle = (product) => {
    if (bundleItems.some(it => it.product_id === product.id)) {
      showWarning(isEn ? 'Product already in bundle' : 'المنتج موجود بالفعل في الحزمة');
      return;
    }
    setBundleItems(prev => [...prev, { product_id: product.id, product, quantity: 1 }]);
    setProductSearch('');
    setShowProductDropdown(false);
  };

  const removeProductFromBundle = (productId) => {
    setBundleItems(prev => prev.filter(it => it.product_id !== productId));
  };

  const updateBundleItemQty = (productId, qty) => {
    const parsed = parseInt(qty, 10);
    if (isNaN(parsed) || parsed <= 0) {
      removeProductFromBundle(productId);
      return;
    }
    setBundleItems(prev => prev.map(it =>
      it.product_id === productId ? { ...it, quantity: parsed } : it
    ));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showWarning(isEn ? 'File size exceeds 5MB limit' : 'حجم الصورة يتجاوز الحد المسموح به');
      return;
    }
    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setFormData(prev => ({ ...prev, image_url: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleDrag = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    else if (e.type === "dragleave") setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault(); e.stopPropagation(); setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (!file.type.startsWith("image/")) {
        showWarning(isEn ? "Only image files are allowed" : "يسمح فقط بملفات الصور");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showWarning(isEn ? "File size exceeds 5MB limit" : "حجم الصورة يتجاوز الحد المسموح به");
        return;
      }
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setFormData(prev => ({ ...prev, image_url: reader.result }));
      reader.readAsDataURL(file);
    }
  };

  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    const errors = {};
    if (!formData.name_ar?.trim()) errors.name_ar = isEn ? 'This field is required' : 'هذا الحقل مطلوب';
    if (!formData.price && formData.price !== 0) errors.price = isEn ? 'This field is required' : 'هذا الحقل مطلوب';
    if (bundleItems.length === 0) errors.items = isEn ? 'Add at least one product' : 'أضف منتجاً واحداً على الأقل';
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) { setIsSaving(false); return; }

    const payload = {
      name_ar: formData.name_ar.trim(),
      name_en: formData.name_en?.trim() || '',
      price: parseFloat(formData.price),
      image_url: formData.image_url || '',
      items: bundleItems.map(it => ({ product_id: it.product_id, quantity: it.quantity }))
    };

    try {
      if (editingId) {
        const apiPayload = { ...payload };
        if (imageFile) apiPayload.image = imageFile;
        else apiPayload.image_url = formData.image_url;
        await updateBundle(editingId, apiPayload);
        showSuccess(isEn ? 'Bundle updated successfully!' : 'تم تعديل الحزمة بنجاح!');
      } else {
        const addPayload = { ...payload };
        if (imageFile) addPayload.image = imageFile;
        await addBundle(addPayload);
        showSuccess(isEn ? 'Bundle created successfully!' : 'تمت إضافة الحزمة بنجاح!');
      }
      setIsModalOpen(false);
    } catch (err) {
      showError(err.message || (isEn ? 'Failed to save bundle' : 'فشل حفظ الحزمة'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = (id, name) => {
    setConfirmModal({
      isOpen: true,
      title: isEn ? 'Confirm Deletion' : 'تأكيد الحذف',
      message: isEn ? `Are you sure you want to delete "${name}" permanently?` : `هل أنت متأكد من حذف الحزمة: ${name} نهائياً؟`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isLoading: true }));
        try {
          await deleteBundle(id);
          showSuccess(isEn ? 'Bundle deleted successfully' : 'تم حذف الحزمة بنجاح');
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          showError(err.message || (isEn ? 'Failed to delete bundle' : 'فشل حذف الحزمة'));
          setConfirmModal(prev => ({ ...prev, isLoading: false }));
        }
      },
      isLoading: false
    });
  };

  const filteredProducts = products.filter(p => {
    if (!productSearch.trim()) return true;
    const t = productSearch.toLowerCase();
    return (p.name_ar || '').toLowerCase().includes(t) || (p.name_en || '').toLowerCase().includes(t) || (p.sku || '').toLowerCase().includes(t);
  });

  const headers = isEn
    ? ['Bundle', 'Price', 'Products', 'Actions']
    : ['العمليات', 'المنتجات', 'السعر', 'الحزمة'];

  return (
    <div className="flex flex-col gap-6 text-right pb-10 pt-6 select-none">
      <div className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-3 md:gap-4 ${isEn ? 'text-left' : 'text-right'}`}>
        <div className="flex flex-col">
          <h2 className="text-xl md:text-2xl lg:text-3xl font-black text-text-primary">
            {isEn ? 'Bundles & Packages' : 'الحزم والباقات'}
          </h2>
          <p className="text-[11px] md:text-xs font-semibold text-text-secondary mt-0.5 md:mt-1">
            {isEn ? 'Create product bundles with discounted prices' : 'إنشاء حزم منتجات بسعر مخفض'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="h-10 md:h-11 px-3 md:px-4 text-[10px] md:text-xs font-bold bg-subtle border border-medium text-text-secondary rounded-xl hover:bg-hover hover:text-text-primary flex items-center gap-1.5 md:gap-2 transition-all"
          >
            <RefreshCw className="w-3.5 md:w-4.5 h-3.5 md:h-4.5" />
            <span>{isEn ? 'Refresh' : 'تحديث'}</span>
          </button>
          <Button
            onClick={handleOpenAdd}
            variant="primary"
            className={`h-10 md:h-11 px-4 md:px-5 text-[10px] md:text-xs font-bold flex items-center gap-1.5 md:gap-2 ${isEn ? 'flex-row-reverse' : ''}`}
          >
            <Plus className="w-3.5 md:w-4.5 h-3.5 md:h-4.5 text-on-accent" />
            <span>{isEn ? 'Add Bundle' : 'إضافة حزمة جديدة'}</span>
          </Button>
        </div>
      </div>

      <div className={`glass-panel p-3 md:p-5 rounded-xl md:rounded-2xl border border-medium flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-5 ${isEn ? 'flex-row-reverse' : ''}`}>
        <div className="relative w-full md:max-w-sm">
          <div className={`absolute top-1/2 -translate-y-1/2 text-text-secondary ${isEn ? 'left-3 md:left-4' : 'right-3 md:right-4'}`}>
            <Search className="w-3.5 md:w-4.5 h-3.5 md:h-4.5" />
          </div>
          <input
            type="text"
            placeholder={isEn ? "Search bundles..." : "ابحث في الحزم..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full h-10 md:h-11 bg-subtle border border-medium rounded-xl text-[10px] md:text-xs font-semibold focus:border-accent-primary outline-none transition-all ${isEn ? 'pl-9 md:pl-11 pr-3 md:pr-4 text-left' : 'pr-9 md:pr-11 pl-3 md:pl-4 text-right'}`}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin h-8 w-8 border-4 border-accent-primary border-t-transparent rounded-full" />
        </div>
      ) : filteredBundles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-text-disabled select-none gap-3">
          <ShoppingBag className="w-16 h-16 opacity-10" />
          <span className="text-xs font-bold">{isEn ? 'No bundles created yet.' : 'لا توجد حزم بعد.'}</span>
          <Button onClick={handleOpenAdd} variant="primary" className="text-xs font-bold">
            <Plus className="w-4 h-4" /> {isEn ? 'Create First Bundle' : 'إنشاء أول حزمة'}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBundles.map(b => (
            <div key={b.id} className="glass-panel rounded-2xl border border-medium overflow-hidden hover:border-accent-primary/30 transition-all">
              <div className="relative aspect-[16/9] bg-gradient-to-br from-bg-card to-bg-primary flex items-center justify-center overflow-hidden">
                {b.image_url ? (
                  <img src={b.image_url} alt={b.name_ar} className="w-full h-full object-cover" />
                ) : (
                  <ShoppingBag className="w-12 h-12 text-text-disabled opacity-30" />
                )}
                <div className="absolute top-2 left-2 bg-accent-primary text-on-accent text-xs font-black px-3 py-1 rounded-full">
                  {formatCurrency(b.price)}
                </div>
              </div>
              <div className="p-4 flex flex-col gap-3">
                <div>
                  <h3 className="text-sm font-black text-text-primary">{b.name_ar}</h3>
                  {b.name_en && <span className="text-[10px] text-text-disabled font-medium">{b.name_en}</span>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(b.items || []).map((it, idx) => {
                    const prod = products.find(p => p.id === it.product_id);
                    return (
                      <span key={idx} className="text-[9px] bg-subtle border border-light rounded-full px-2 py-1 text-text-secondary font-medium">
                        {prod?.name_ar || it.product_name || '...'}
                        <span className="text-text-disabled mx-0.5">×</span>
                        {it.quantity}
                      </span>
                    );
                  })}
                </div>
                <div className="flex gap-2 mt-1">
                  <button onClick={() => handleOpenEdit(b)} className="flex-1 h-9 rounded-xl bg-subtle border border-medium text-xs font-bold text-text-primary hover:bg-hover transition-all flex items-center justify-center gap-1.5">
                    <Edit2 className="w-3.5 h-3.5" /> {isEn ? 'Edit' : 'تعديل'}
                  </button>
                  <button onClick={() => handleDelete(b.id, b.name_ar)} className="flex-1 h-9 rounded-xl bg-status-danger/5 border border-status-danger/20 text-xs font-bold text-status-danger hover:bg-status-danger/10 transition-all flex items-center justify-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5" /> {isEn ? 'Delete' : 'حذف'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? (isEn ? 'Edit Bundle' : 'تعديل الحزمة') : (isEn ? 'Add New Bundle' : 'إضافة حزمة جديدة')}
        size="lg"
        footer={
          <div className="flex gap-3 justify-end px-6 py-3">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="h-11 px-5 text-xs font-extrabold rounded-xl border-2 border-default bg-transparent text-text-secondary hover:bg-hover hover:text-text-primary transition-all duration-200"
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="submit"
              form="bundle-form"
              disabled={isSaving}
              className="h-11 px-6 text-xs font-extrabold rounded-xl bg-accent-primary text-on-accent hover:brightness-110 active:scale-[0.95] shadow-lg shadow-accent-primary/20 transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none"
            >
              {isSaving ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  {isEn ? 'Saving...' : 'جارٍ الحفظ...'}
                </span>
              ) : (
                <span>{editingId ? (isEn ? 'Save Changes' : 'حفظ التعديلات') : (isEn ? 'Save Bundle' : 'إضافة الحزمة')}</span>
              )}
            </button>
          </div>
        }
      >
        <form id="bundle-form" onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2.5">
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Bundle Name (Arabic)' : 'اسم الحزمة بالعربية'} <span className="text-status-danger">*</span>
              </label>
              <input
                value={formData.name_ar}
                onChange={(e) => { setFormData(prev => ({ ...prev, name_ar: e.target.value })); clearFieldError('name_ar'); }}
                placeholder={isEn ? 'Example: Summer Collection' : 'مثال: تشكيلة الصيف'}
                className={`w-full h-[52px] bg-subtle border rounded-xl text-text-primary text-sm font-medium outline-none transition-all focus:border-accent-primary px-4 ${formErrors.name_ar ? 'border-status-danger' : 'border-default'}`}
              />
              {formErrors.name_ar && <span className="text-[11px] text-status-danger font-medium">{formErrors.name_ar}</span>}
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Bundle Name (English)' : 'الاسم بالإنجليزية (اختياري)'}
              </label>
              <input
                value={formData.name_en}
                onChange={(e) => setFormData(prev => ({ ...prev, name_en: e.target.value }))}
                placeholder="Example: Summer Collection"
                className="w-full h-[52px] bg-subtle border border-default rounded-xl text-text-primary text-sm font-medium outline-none transition-all focus:border-accent-primary px-4"
              />
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Bundle Price' : 'سعر الحزمة'} <span className="text-status-danger">*</span>
              </label>
              <input
                type="number"
                value={formData.price}
                onChange={(e) => { setFormData(prev => ({ ...prev, price: e.target.value })); clearFieldError('price'); }}
                placeholder="0"
                className={`w-full h-[52px] bg-subtle border rounded-xl text-text-primary text-sm font-medium outline-none transition-all focus:border-accent-primary px-4 ${formErrors.price ? 'border-status-danger' : 'border-default'}`}
              />
              {formErrors.price && <span className="text-[11px] text-status-danger font-medium">{formErrors.price}</span>}
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Bundle Image' : 'صورة الحزمة'}
              </label>
              {formData.image_url ? (
                <div className="relative group w-full h-[150px] rounded-2xl overflow-hidden bg-subtle border border-default flex items-center justify-center">
                  <img src={formData.image_url} alt="Bundle preview" className="w-full h-full object-contain p-2" />
                  <div className="absolute inset-0 bg-bg-primary/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button type="button" onClick={() => { setFormData(prev => ({ ...prev, image_url: '' })); setImageFile(null); }}
                      className="p-3 bg-status-danger text-on-accent rounded-full hover:scale-110 active:scale-95 transition-all shadow-lg"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div onDragEnter={handleDrag} onDragOver={handleDrag} onDragLeave={handleDrag} onDrop={handleDrop}
                  onClick={() => document.getElementById('bundle-image-upload').click()}
                  className={`relative w-full h-[150px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center p-6 cursor-pointer select-none transition-all duration-300 ${
                    dragActive ? 'border-accent-primary bg-hover' : 'border-default bg-subtle hover:border-accent-primary/50 hover:bg-selected'
                  }`}
                >
                  <input type="file" id="bundle-image-upload" accept="image/*" onChange={handleFileChange} className="hidden" />
                  <div className="w-12 h-12 rounded-full bg-hover flex items-center justify-center border border-medium text-accent-primary mb-3">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-black text-text-primary mb-1">
                    {isEn ? 'Drag & drop or browse' : 'اسحب وأفلت أو اضغط للتصفح'}
                  </p>
                </div>
              )}
            </div>
            <div className="md:col-span-2 flex flex-col gap-3">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Products in Bundle' : 'المنتجات في الحزمة'} <span className="text-status-danger">*</span>
              </label>
              {formErrors.items && <span className="text-[11px] text-status-danger font-medium">{formErrors.items}</span>}

              <div className="relative">
                <div className="flex gap-2 items-center">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder={isEn ? "Search products to add..." : "ابحث عن منتج لإضافته..."}
                      value={productSearch}
                      onChange={(e) => { setProductSearch(e.target.value); setShowProductDropdown(true); }}
                      onFocus={() => setShowProductDropdown(true)}
                      onBlur={() => setTimeout(() => setShowProductDropdown(false), 200)}
                      className="w-full h-[52px] bg-subtle border border-default rounded-xl px-4 text-sm font-medium outline-none focus:border-accent-primary transition-all"
                    />
                    {showProductDropdown && productSearch.trim() && (
                      <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-bg-primary border border-medium rounded-xl shadow-xl max-h-[220px] overflow-y-auto">
                        {filteredProducts.filter(p => !bundleItems.some(it => it.product_id === p.id)).slice(0, 10).map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={() => addProductToBundle(p)}
                            className="w-full text-right px-4 py-2.5 text-xs font-bold hover:bg-hover text-text-primary transition-all flex items-center justify-between"
                          >
                            <span className="text-accent-primary">{formatCurrency(p.sale_price)}</span>
                            <span>{p.name_ar} <span className="text-text-disabled text-[10px]">({p.sku})</span></span>
                          </button>
                        ))}
                        {filteredProducts.filter(p => !bundleItems.some(it => it.product_id === p.id)).length === 0 && (
                          <div className="px-4 py-3 text-xs text-text-secondary text-center">
                            {isEn ? 'No more products to add' : 'لا توجد منتجات أخرى لإضافتها'}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto">
                {bundleItems.length === 0 ? (
                  <div className="text-xs text-text-disabled text-center py-6">
                    {isEn ? 'No products added yet. Search and add products above.' : 'لم تُضف أي منتجات بعد. ابحث وأضف المنتجات أعلاه.'}
                  </div>
                ) : (
                  bundleItems.map(it => (
                    <div key={it.product_id} className="flex items-center justify-between p-3 rounded-xl bg-subtle border border-light gap-3">
                      <button
                        type="button"
                        onClick={() => removeProductFromBundle(it.product_id)}
                        className="p-1.5 text-text-disabled hover:text-status-danger rounded-lg transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-text-secondary">{isEn ? 'Qty:' : 'الكمية:'}</span>
                        <input
                          type="number"
                          min="1"
                          value={it.quantity}
                          onChange={(e) => updateBundleItemQty(it.product_id, e.target.value)}
                          className="w-16 h-8 text-center text-xs font-bold bg-bg-card border border-medium rounded-lg outline-none focus:border-accent-primary"
                        />
                      </div>
                      <div className="flex-1 text-right">
                        <span className="text-xs font-black text-text-primary">{it.product?.name_ar || '...'}</span>
                        <span className="text-[10px] text-text-disabled mr-2">
                          {formatCurrency(it.product?.sale_price || 0)} × {it.quantity}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        isLoading={confirmModal.isLoading}
      />
    </div>
  );
}
