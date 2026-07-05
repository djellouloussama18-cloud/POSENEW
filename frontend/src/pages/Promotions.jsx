import React, { useState, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import usePromotionsStore from '../store/usePromotionsStore';
import useInventoryStore from '../store/useInventoryStore';
import useSettingsStore from '../store/useSettingsStore';
import useNotification from '../hooks/useNotification';
import formatCurrency from '../utils/formatCurrency';
import {
  Plus, Edit2, Trash2, Search, Percent, Tag, CalendarDays, CheckCircle, XCircle, RefreshCw
} from 'lucide-react';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';

export default function Promotions() {
  const { showSuccess, showError } = useNotification();
  const { language } = useSettingsStore();
  const isEn = language === 'en';

  const { promotions, isLoading, fetchPromotions, addPromotion, updatePromotion, deletePromotion } = usePromotionsStore(
    useShallow(state => ({
      promotions: state.promotions,
      isLoading: state.isLoading,
      fetchPromotions: state.fetchPromotions,
      addPromotion: state.addPromotion,
      updatePromotion: state.updatePromotion,
      deletePromotion: state.deletePromotion,
    }))
  );
  const categories = useInventoryStore(state => state.categories);
  const products = useInventoryStore(state => state.products);
  const fetchProducts = useInventoryStore(state => state.fetchProducts);

  const handleRefresh = () => {
    fetchPromotions({ force: true });
    fetchProducts({ force: true });
    showSuccess(isEn ? 'Promotions refreshed' : 'تم تحديث العروض');
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name_ar: '', name_en: '', type: 'percentage', value: '',
    applies_to: 'all', target_id: '', start_date: '', end_date: '', active: 1
  });
  const [formErrors, setFormErrors] = useState({});

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false, title: '', message: '', onConfirm: null, isLoading: false
  });

  useEffect(() => {
    fetchPromotions();
    fetchProducts();
    const handler = () => { fetchPromotions(); };
    window.addEventListener('data-synced', handler);
    window.addEventListener('dashboard-refresh', handler);
    return () => {
      window.removeEventListener('data-synced', handler);
      window.removeEventListener('dashboard-refresh', handler);
    };
  }, []);

  const filtered = promotions.filter(p =>
    (p.name_ar || '').toLowerCase().includes((searchTerm || '').toLowerCase()) ||
    (p.name_en || '').toLowerCase().includes((searchTerm || '').toLowerCase())
  );

  const clearFieldError = (field) => {
    setFormErrors(prev => {
      if (!prev[field]) return prev;
      const next = { ...prev }; delete next[field]; return next;
    });
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({ name_ar: '', name_en: '', type: 'percentage', value: '', applies_to: 'all', target_id: '', start_date: '', end_date: '', active: 1 });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p) => {
    setEditingId(Number(p.id));
    setFormData({
      name_ar: p.name_ar || '',
      name_en: p.name_en || '',
      type: p.type || 'percentage',
      value: String(p.value || ''),
      applies_to: p.applies_to || 'all',
      target_id: p.target_id ? String(p.target_id) : '',
      start_date: p.start_date ? p.start_date.slice(0, 16) : '',
      end_date: p.end_date ? p.end_date.slice(0, 16) : '',
      active: p.active !== undefined ? p.active : 1
    });
    setIsModalOpen(true);
  };

  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    const errors = {};
    if (!formData.name_ar?.trim()) errors.name_ar = isEn ? 'This field is required' : 'هذا الحقل مطلوب';
    if (!formData.value && formData.value !== 0) errors.value = isEn ? 'This field is required' : 'هذا الحقل مطلوب';
    if (!formData.start_date) errors.start_date = isEn ? 'Start date required' : 'تاريخ البداية مطلوب';
    if (!formData.end_date) errors.end_date = isEn ? 'End date required' : 'تاريخ النهاية مطلوب';
    if (formData.applies_to !== 'all' && !formData.target_id) {
      errors.target_id = isEn ? 'Select target' : 'اختر الهدف';
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) { setIsSaving(false); return; }

    const payload = {
      name_ar: formData.name_ar.trim(),
      name_en: formData.name_en?.trim() || '',
      type: formData.type,
      value: parseFloat(formData.value),
      applies_to: formData.applies_to,
      target_id: formData.applies_to !== 'all' && formData.target_id ? Number(formData.target_id) : null,
      start_date: formData.start_date ? new Date(formData.start_date).toISOString() : null,
      end_date: formData.end_date ? new Date(formData.end_date).toISOString() : null,
      active: formData.active
    };

    try {
      if (editingId) {
        await updatePromotion(editingId, payload);
        showSuccess(isEn ? 'Promotion updated successfully!' : 'تم تعديل العرض بنجاح!');
      } else {
        await addPromotion(payload);
        showSuccess(isEn ? 'Promotion created successfully!' : 'تمت إضافة العرض بنجاح!');
      }
      setIsModalOpen(false);
    } catch (err) {
      showError(err.message || (isEn ? 'Failed to save promotion' : 'فشل حفظ العرض'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = (id, name) => {
    setConfirmModal({
      isOpen: true,
      title: isEn ? 'Confirm Deletion' : 'تأكيد الحذف',
      message: isEn ? `Are you sure you want to delete "${name}" permanently?` : `هل أنت متأكد من حذف العرض: ${name} نهائياً؟`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isLoading: true }));
        try {
          await deletePromotion(id);
          showSuccess(isEn ? 'Promotion deleted successfully' : 'تم حذف العرض بنجاح');
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          showError(err.message || (isEn ? 'Failed to delete promotion' : 'فشل حذف العرض'));
          setConfirmModal(prev => ({ ...prev, isLoading: false }));
        }
      },
      isLoading: false
    });
  };

  const now = new Date();

  function isActive(promo) {
    if (!promo.active) return false;
    const s = promo.start_date ? new Date(promo.start_date) : null;
    const e = promo.end_date ? new Date(promo.end_date) : null;
    if (s && e) return now >= s && now <= e;
    return false;
  }

  const targetLabel = (p) => {
    if (p.applies_to === 'all') return isEn ? 'All Products' : 'كل المنتجات';
    if (p.applies_to === 'category') {
      const c = categories.find(cat => cat.id === Number(p.target_id));
      return c ? c.name_ar || c.name_en : `#${p.target_id}`;
    }
    if (p.applies_to === 'product') {
      const prod = products.find(pr => pr.id === Number(p.target_id));
      return prod ? prod.name_ar || prod.name_en : `#${p.target_id}`;
    }
    return '-';
  };

  const typeLabel = (p) => {
    if (p.type === 'percentage') return `% ${p.value}`;
    return formatCurrency(p.value);
  };

  const headers = isEn
    ? ['Name', 'Discount', 'Applies To', 'Period', 'Status', 'Actions']
    : ['العمليات', 'الحالة', 'الفترة', 'ينطبق على', 'الخصم', 'الاسم'];

  return (
    <div className="flex flex-col gap-6 text-right pb-10 pt-6 select-none">
      <div className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-3 md:gap-4 ${isEn ? 'text-left' : 'text-right'}`}>
        <div className="flex flex-col">
          <h2 className="text-xl md:text-2xl lg:text-3xl font-black text-text-primary">
            {isEn ? 'Promotions' : 'العروض الترويجية'}
          </h2>
          <p className="text-[11px] md:text-xs font-semibold text-text-secondary mt-0.5 md:mt-1">
            {isEn ? 'Manage discounts and promotional offers' : 'إدارة الخصومات والعروض الترويجية'}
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
            <span>{isEn ? 'Add Promotion' : 'إضافة عرض جديد'}</span>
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
            placeholder={isEn ? "Search promotions..." : "ابحث في العروض..."}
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
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-text-disabled select-none gap-3">
          <Tag className="w-16 h-16 opacity-10" />
          <span className="text-xs font-bold">{isEn ? 'No promotions yet.' : 'لا توجد عروض ترويجية بعد.'}</span>
          <Button onClick={handleOpenAdd} variant="primary" className="text-xs font-bold">
            <Plus className="w-4 h-4" /> {isEn ? 'Create First Promotion' : 'إنشاء أول عرض'}
          </Button>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl border border-medium overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="border-b border-light bg-subtle/50">
                  {headers.map((h, i) => (
                    <th key={i} className={`px-4 py-3.5 text-[10px] md:text-xs font-extrabold text-text-secondary uppercase tracking-wider ${i === headers.length - 1 ? 'text-center' : ''}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => {
                  const active = isActive(p);
                  return (
                    <tr key={p.id} className="border-b border-light hover:bg-hover/30 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="text-xs md:text-sm font-black text-text-primary">{p.name_ar}</span>
                          {p.name_en && <span className="text-[10px] text-text-disabled font-medium">{p.name_en}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs font-bold text-accent-primary">{typeLabel(p)}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-[10px] md:text-xs font-bold text-text-secondary">{targetLabel(p)}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[9px] md:text-[10px] font-semibold text-text-secondary flex items-center gap-1">
                            <CalendarDays className="w-3 h-3" />
                            {p.start_date ? new Date(p.start_date).toLocaleDateString() : '-'}
                          </span>
                          <span className="text-[9px] md:text-[10px] font-semibold text-text-secondary flex items-center gap-1">
                            <CalendarDays className="w-3 h-3" />
                            {p.end_date ? new Date(p.end_date).toLocaleDateString() : '-'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1 text-[10px] md:text-xs font-bold px-2.5 py-1 rounded-full ${
                          active
                            ? 'bg-status-success/10 text-status-success'
                            : 'bg-text-disabled/10 text-text-disabled'
                        }`}>
                          {active ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          {active
                            ? (isEn ? 'Active' : 'نشط')
                            : (isEn ? 'Inactive' : 'غير نشط')}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => handleOpenEdit(p)} className="p-2 rounded-lg bg-subtle border border-medium text-text-secondary hover:text-accent-primary hover:border-accent-primary/30 transition-all">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(p.id, p.name_ar)} className="p-2 rounded-lg bg-status-danger/5 border border-status-danger/20 text-status-danger hover:bg-status-danger/10 transition-all">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? (isEn ? 'Edit Promotion' : 'تعديل العرض') : (isEn ? 'Add New Promotion' : 'إضافة عرض جديد')}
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
              form="promo-form"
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
                <span>{editingId ? (isEn ? 'Save Changes' : 'حفظ التعديلات') : (isEn ? 'Save Promotion' : 'إضافة العرض')}</span>
              )}
            </button>
          </div>
        }
      >
        <form id="promo-form" onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2.5">
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Name (Arabic)' : 'الاسم بالعربية'} <span className="text-status-danger">*</span>
              </label>
              <input
                value={formData.name_ar}
                onChange={(e) => { setFormData(prev => ({ ...prev, name_ar: e.target.value })); clearFieldError('name_ar'); }}
                placeholder={isEn ? 'Example: Summer Sale' : 'مثال: تخفيضات الصيف'}
                className={`w-full h-[52px] bg-subtle border rounded-xl text-text-primary text-sm font-medium outline-none transition-all focus:border-accent-primary px-4 ${formErrors.name_ar ? 'border-status-danger' : 'border-default'}`}
              />
              {formErrors.name_ar && <span className="text-[11px] text-status-danger font-medium">{formErrors.name_ar}</span>}
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Name (English)' : 'الاسم بالإنجليزية'}
              </label>
              <input
                value={formData.name_en}
                onChange={(e) => setFormData(prev => ({ ...prev, name_en: e.target.value }))}
                placeholder="Summer Sale"
                className="w-full h-[52px] bg-subtle border border-default rounded-xl text-text-primary text-sm font-medium outline-none transition-all focus:border-accent-primary px-4"
              />
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Discount Type' : 'نوع الخصم'} <span className="text-status-danger">*</span>
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value }))}
                className="w-full h-[52px] bg-subtle border border-default rounded-xl text-text-primary text-sm font-medium outline-none focus:border-accent-primary px-4 appearance-none"
              >
                <option value="percentage">{isEn ? 'Percentage' : 'نسبة مئوية'}</option>
                <option value="fixed">{isEn ? 'Fixed Amount' : 'قيمة ثابتة'}</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {formData.type === 'percentage' ? (isEn ? 'Percentage (%)' : 'النسبة (%)') : (isEn ? 'Amount' : 'المبلغ')} <span className="text-status-danger">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.value}
                onChange={(e) => { setFormData(prev => ({ ...prev, value: e.target.value })); clearFieldError('value'); }}
                placeholder="0"
                className={`w-full h-[52px] bg-subtle border rounded-xl text-text-primary text-sm font-medium outline-none transition-all focus:border-accent-primary px-4 ${formErrors.value ? 'border-status-danger' : 'border-default'}`}
              />
              {formErrors.value && <span className="text-[11px] text-status-danger font-medium">{formErrors.value}</span>}
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Applies To' : 'ينطبق على'} <span className="text-status-danger">*</span>
              </label>
              <select
                value={formData.applies_to}
                onChange={(e) => { setFormData(prev => ({ ...prev, applies_to: e.target.value, target_id: '' })); clearFieldError('target_id'); }}
                className="w-full h-[52px] bg-subtle border border-default rounded-xl text-text-primary text-sm font-medium outline-none focus:border-accent-primary px-4 appearance-none"
              >
                <option value="all">{isEn ? 'All Products' : 'كل المنتجات'}</option>
                <option value="category">{isEn ? 'Category' : 'فئة'}</option>
                <option value="product">{isEn ? 'Specific Product' : 'منتج محدد'}</option>
              </select>
            </div>
            {formData.applies_to !== 'all' && (
              <div className="flex flex-col gap-1.5 w-full">
                <label className="text-[13px] font-medium text-text-secondary">
                  {formData.applies_to === 'category' ? (isEn ? 'Category' : 'الفئة') : (isEn ? 'Product' : 'المنتج')} <span className="text-status-danger">*</span>
                </label>
                {formData.applies_to === 'category' ? (
                  <select
                    value={formData.target_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, target_id: e.target.value }))}
                    className={`w-full h-[52px] bg-subtle border rounded-xl text-text-primary text-sm font-medium outline-none focus:border-accent-primary px-4 appearance-none ${formErrors.target_id ? 'border-status-danger' : 'border-default'}`}
                  >
                    <option value="">{isEn ? 'Select category...' : 'اختر فئة...'}</option>
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>{c.name_ar || c.name_en}</option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={formData.target_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, target_id: e.target.value }))}
                    className={`w-full h-[52px] bg-subtle border rounded-xl text-text-primary text-sm font-medium outline-none focus:border-accent-primary px-4 appearance-none ${formErrors.target_id ? 'border-status-danger' : 'border-default'}`}
                  >
                    <option value="">{isEn ? 'Select product...' : 'اختر منتج...'}</option>
                    {products.map(pr => (
                      <option key={pr.id} value={pr.id}>{pr.name_ar || pr.name_en}</option>
                    ))}
                  </select>
                )}
                {formErrors.target_id && <span className="text-[11px] text-status-danger font-medium">{formErrors.target_id}</span>}
              </div>
            )}
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Start Date' : 'تاريخ البداية'} <span className="text-status-danger">*</span>
              </label>
              <input
                type="datetime-local"
                value={formData.start_date}
                onChange={(e) => { setFormData(prev => ({ ...prev, start_date: e.target.value })); clearFieldError('start_date'); }}
                className={`w-full h-[52px] bg-subtle border rounded-xl text-text-primary text-sm font-medium outline-none transition-all focus:border-accent-primary px-4 ${formErrors.start_date ? 'border-status-danger' : 'border-default'}`}
              />
              {formErrors.start_date && <span className="text-[11px] text-status-danger font-medium">{formErrors.start_date}</span>}
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'End Date' : 'تاريخ النهاية'} <span className="text-status-danger">*</span>
              </label>
              <input
                type="datetime-local"
                value={formData.end_date}
                onChange={(e) => { setFormData(prev => ({ ...prev, end_date: e.target.value })); clearFieldError('end_date'); }}
                className={`w-full h-[52px] bg-subtle border rounded-xl text-text-primary text-sm font-medium outline-none transition-all focus:border-accent-primary px-4 ${formErrors.end_date ? 'border-status-danger' : 'border-default'}`}
              />
              {formErrors.end_date && <span className="text-[11px] text-status-danger font-medium">{formErrors.end_date}</span>}
            </div>
            <div className="flex flex-col gap-1.5 w-full md:col-span-2">
              <label className="text-[13px] font-medium text-text-secondary">
                {isEn ? 'Status' : 'الحالة'}
              </label>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="active"
                    checked={formData.active === 1}
                    onChange={() => setFormData(prev => ({ ...prev, active: 1 }))}
                    className="accent-accent-primary"
                  />
                  <span className="text-xs font-bold text-status-success">{isEn ? 'Active' : 'نشط'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="active"
                    checked={formData.active === 0}
                    onChange={() => setFormData(prev => ({ ...prev, active: 0 }))}
                    className="accent-accent-primary"
                  />
                  <span className="text-xs font-bold text-text-disabled">{isEn ? 'Inactive' : 'غير نشط'}</span>
                </label>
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
