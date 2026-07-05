import React, { useState, useEffect } from 'react';
import useSuppliersStore from '../store/useSuppliersStore';
import useNotification from '../hooks/useNotification';
import useSettingsStore from '../store/useSettingsStore';
import { Truck, UserPlus, Search, Edit, Trash2 } from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';

export default function Suppliers() {
  const { showSuccess, showError } = useNotification();
  const { language } = useSettingsStore();
  const isEn = language === 'en';

  const { suppliers, isLoading, fetchSuppliers, addSupplier, updateSupplier, deleteSupplier } = useSuppliersStore();
  const [searchQuery, setSearchQuery] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', address: '', notes: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false, title: '', message: '', onConfirm: null, isLoading: false
  });

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const filtered = suppliers.filter(s =>
    (s.name || '').toLowerCase().includes((searchQuery || '').toLowerCase()) ||
    (s.phone || '').includes(searchQuery)
  );

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({ name: '', phone: '', email: '', address: '', notes: '' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (s) => {
    setEditingId(s.id);
    setFormData({
      name: s.name || '',
      phone: s.phone || '',
      email: s.email || '',
      address: s.address || '',
      notes: s.notes || ''
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showError(isEn ? 'Supplier name is required' : 'اسم المورد مطلوب');
      return;
    }
    setIsSubmitting(true);
    try {
      if (editingId) {
        await updateSupplier(editingId, formData);
        showSuccess(isEn ? 'Supplier updated successfully' : 'تم تحديث بيانات المورد بنجاح');
      } else {
        await addSupplier(formData);
        showSuccess(isEn ? 'Supplier added successfully' : 'تم إضافة المورد بنجاح');
      }
      setIsModalOpen(false);
    } catch (err) {
      showError(err.message || (isEn ? 'Failed to save supplier' : 'فشل حفظ بيانات المورد'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (id, name) => {
    setConfirmModal({
      isOpen: true,
      title: isEn ? 'Confirm Deletion' : 'تأكيد الحذف',
      message: isEn ? `Are you sure you want to delete "${name}"?` : `هل أنت متأكد من حذف المورد "${name}"؟`,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isLoading: true }));
        try {
          await deleteSupplier(id);
          showSuccess(isEn ? 'Supplier deleted successfully' : 'تم حذف المورد بنجاح');
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          showError(err.message || (isEn ? 'Failed to delete supplier' : 'فشل حذف المورد'));
          setConfirmModal(prev => ({ ...prev, isLoading: false }));
        }
      },
      isLoading: false
    });
  };

  return (
    <div className={`flex flex-col gap-6 pb-10 pt-6 select-none ${isEn ? 'text-left' : 'text-right'}`}>
      <div className={`flex items-center justify-between ${isEn ? 'flex-row-reverse' : ''}`}>
        <div className={`flex flex-col ${isEn ? 'items-start text-left' : 'items-start text-right'}`}>
          <h2 className={`text-2xl font-black text-text-primary flex items-center gap-3 ${isEn ? 'flex-row-reverse' : ''}`}>
            {isEn ? 'Suppliers Management' : 'إدارة الموردين'}
            <Truck className="w-8 h-8 text-accent-primary" />
          </h2>
          <p className="text-text-secondary text-sm mt-1 font-bold">{isEn ? 'Manage your suppliers and vendors' : 'إدارة الموردين والموزعين'}</p>
        </div>
        <Button onClick={handleOpenAdd} className={`h-12 px-6 flex items-center gap-2 text-xs font-bold ${isEn ? 'flex-row-reverse' : ''}`}>
          <UserPlus className="w-4.5 h-4.5" />
          {isEn ? 'Add Supplier' : 'إضافة مورد جديد'}
        </Button>
      </div>

      <div className="glass-panel rounded-2xl border border-medium flex flex-col overflow-hidden">
        <div className={`p-5 border-b border-light flex items-center gap-5 bg-subtle ${isEn ? 'flex-row-reverse' : ''}`}>
          <div className="relative w-full max-w-md">
            <Search className={`w-4.5 h-4.5 absolute top-1/2 -translate-y-1/2 text-text-secondary ${isEn ? 'left-4' : 'right-4'}`} />
            <input
              type="text"
              placeholder={isEn ? "Search supplier by name or phone..." : "ابحث عن مورد بالاسم أو الهاتف..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full h-11 bg-subtle border border-default rounded-xl text-xs font-bold text-text-primary outline-none focus:border-accent-primary transition-all ${isEn ? 'pl-11 pr-4 text-left' : 'pr-11 pl-4'}`}
            />
          </div>
          <span className="text-xs font-bold text-text-secondary">
            {isEn ? 'Total Count: ' : 'العدد الإجمالي: '}<span className="text-accent-primary font-black">{filtered.length}</span>
          </span>
        </div>

        <div className="overflow-x-auto min-h-[400px]">
          <table className={`w-full border-collapse text-xs font-bold ${isEn ? 'text-left' : 'text-right'}`}>
            <thead>
              <tr className="border-b border-medium bg-subtle text-text-secondary select-none">
                {isEn ? (
                  <>
                    <th className="p-5">Supplier Name</th>
                    <th className="p-5">Phone</th>
                    <th className="p-5">Email</th>
                    <th className="p-5">Address</th>
                    <th className="p-5">Notes</th>
                    <th className="p-5 w-24 text-center">Actions</th>
                  </>
                ) : (
                  <>
                    <th className="p-5 w-24 text-center">إجراءات</th>
                    <th className="p-5">ملاحظات</th>
                    <th className="p-5">العنوان</th>
                    <th className="p-5">البريد</th>
                    <th className="p-5">الهاتف</th>
                    <th className="p-5">اسم المورد</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-light">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="p-16 text-center text-text-secondary text-sm">
                    {isEn ? 'Loading...' : 'جاري التحميل...'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-16 text-center text-text-secondary text-sm">
                    {isEn ? 'No suppliers found.' : 'لا توجد نتائج للموردين.'}
                  </td>
                </tr>
              ) : (
                filtered.map(s => (
                  <tr key={s.id} className="hover:bg-hover transition-colors">
                    {isEn ? (
                      <>
                        <td className="p-5 text-text-primary font-extrabold">{s.name}</td>
                        <td className="p-5 text-text-secondary">{s.phone || '-'}</td>
                        <td className="p-5 text-text-secondary">{s.email || '-'}</td>
                        <td className="p-5 text-text-secondary">{s.address || '-'}</td>
                        <td className="p-5 text-text-secondary max-w-[200px] truncate">{s.notes || '-'}</td>
                        <td className="p-5 text-center flex items-center justify-center gap-2">
                          <button onClick={() => handleOpenEdit(s)} className="p-1.5 text-text-secondary hover:text-accent-primary hover:bg-accent-primary/10 rounded-lg transition-colors">
                            <Edit className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(s.id, s.name)} className="p-1.5 text-text-secondary hover:text-status-danger hover:bg-status-danger/10 rounded-lg transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="p-5 text-center flex items-center justify-center gap-2">
                          <button onClick={() => handleOpenEdit(s)} className="p-1.5 text-text-secondary hover:text-accent-primary hover:bg-accent-primary/10 rounded-lg transition-colors">
                            <Edit className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(s.id, s.name)} className="p-1.5 text-text-secondary hover:text-status-danger hover:bg-status-danger/10 rounded-lg transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                        <td className="p-5 text-text-secondary max-w-[200px] truncate">{s.notes || '-'}</td>
                        <td className="p-5 text-text-secondary">{s.address || '-'}</td>
                        <td className="p-5 text-text-secondary">{s.email || '-'}</td>
                        <td className="p-5 text-text-secondary dir-ltr">{s.phone || '-'}</td>
                        <td className="p-5 text-text-primary font-extrabold">{s.name}</td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId
          ? (isEn ? 'Edit Supplier' : 'تعديل بيانات المورد')
          : (isEn ? 'Add New Supplier' : 'إضافة مورد جديد')
        }
      >
        <form onSubmit={handleSubmit} className={`flex flex-col gap-4 ${isEn ? 'text-left' : 'text-right'}`}>
          <Input
            label={isEn ? "Supplier Name" : "اسم المورد"}
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <Input
            label={isEn ? "Phone Number" : "رقم الهاتف"}
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          />
          <Input
            label={isEn ? "Email (Optional)" : "البريد الإلكتروني (اختياري)"}
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />
          <Input
            label={isEn ? "Address (Optional)" : "العنوان (اختياري)"}
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text-secondary">
              {isEn ? "Notes (Optional)" : "ملاحظات (اختياري)"}
            </label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder={isEn ? "Additional notes about the supplier..." : "ملاحظات إضافية عن المورد..."}
              rows={3}
              className="w-full bg-subtle border border-default rounded-xl text-xs font-medium text-text-primary outline-none focus:border-accent-primary transition-all px-4 py-3 resize-none"
            />
          </div>
          <div className={`flex gap-3 mt-4 pt-4 border-t border-light ${isEn ? 'justify-start flex-row-reverse' : 'justify-end'}`}>
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)} className="text-xs">
              {isEn ? 'Cancel' : 'إلغاء'}
            </Button>
            <Button type="submit" isLoading={isSubmitting} className="text-xs px-8">
              {editingId
                ? (isEn ? 'Save Changes' : 'حفظ التعديلات')
                : (isEn ? 'Add Supplier' : 'إضافة المورد')
              }
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        isLoading={confirmModal.isLoading}
      />
    </div>
  );
}
