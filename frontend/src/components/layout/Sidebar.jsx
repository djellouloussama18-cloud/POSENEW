import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useCartStore from '../../store/useCartStore';
import useInventoryStore from '../../store/useInventoryStore';
import useSettingsStore from '../../store/useSettingsStore';
import useNotesStore from '../../store/useNotesStore';
import useLicenseStore from '../../store/useLicenseStore';
import useAuthStore from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';
import ConnectionStatus from '../ui/ConnectionStatus';
import {
  Home,
  Receipt,
  Package,
  TrendingUp,
  TrendingDown,
  QrCode,
  Printer,
  Settings,
  Users,
  StickyNote,
  CalendarDays,
  ShoppingBag,
  Percent,
  Truck,
  History,
  Wallet,
  X
} from 'lucide-react';

export default function Sidebar({ isExpanded, setIsExpanded }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { language, settings, storeName } = useSettingsStore();
  const isEn = language === 'en';
  const [localLogo, setLocalLogo] = useState('');
  const logoFailedRef = useRef(false);

  useEffect(() => {
    const handler = (e) => setLocalLogo(`${e.detail.newUrl}?t=${Date.now()}`);
    window.addEventListener('store-logo-updated', handler);
    return () => window.removeEventListener('store-logo-updated', handler);
  }, []);

  const logoUrl = localLogo || (settings.store_logo ? `${settings.store_logo}?t=${Date.now()}` : null);

  const cartItemsCount = useCartStore(state => state.items.length);
  const products = useInventoryStore(state => state.products);
  const lowStockCount = products.filter(p => p.quantity <= p.min_quantity).length;
  const unreadNotes = useNotesStore(state => state.unreadCount.total);
  const fetchUnreadCount = useNotesStore(state => state.fetchUnreadCount);

  useEffect(() => {
    fetchUnreadCount();
    const channel = supabase.channel('notes-realtime')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'notes' },
        () => { fetchUnreadCount(); }
      )
      .subscribe();
    return () => { channel.unsubscribe(); };
  }, []);

  const [isHovered, setIsHovered] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setIsOpen(prev => !prev);
    window.addEventListener('toggle-sidebar', toggle);
    return () => window.removeEventListener('toggle-sidebar', toggle);
  }, []);

  const menuItems = [
    { type: 'link', path: '/', label: isEn ? 'Home' : 'الرئيسية', icon: Home },
    { type: 'group', label: isEn ? 'Store' : 'المتجر' },
    { type: 'link', path: '/sales', label: isEn ? 'Sales' : 'المبيعات', icon: Receipt, badge: cartItemsCount > 0 ? String(cartItemsCount) : null },
    { type: 'link', path: '/sales-log', label: isEn ? 'Sales Log' : 'سجل الفواتير', icon: History },
    { type: 'link', path: '/cash-register', label: isEn ? 'Cash Register' : 'الصندوق', icon: Wallet },
    { type: 'link', path: '/inventory', label: isEn ? 'Inventory' : 'المخزون', icon: Package, alert: lowStockCount > 0 ? lowStockCount : null },
    { type: 'link', path: '/bundles', label: isEn ? 'Bundles' : 'الحزم', icon: ShoppingBag },
    { type: 'link', path: '/promotions', label: isEn ? 'Promotions' : 'العروض', icon: Percent },
    { type: 'group', label: isEn ? 'Parties & Accounts' : 'الأطراف والحسابات' },
    { type: 'link', path: '/customers', label: isEn ? 'Customers' : 'الزبائن', icon: Users },
    { type: 'link', path: '/suppliers', label: isEn ? 'Suppliers' : 'الموردون', icon: Truck },
    { type: 'group', label: isEn ? 'Reports' : 'التقارير' },
    { type: 'link', path: '/reports', label: isEn ? 'Reports' : 'التقارير', icon: TrendingUp },
    { type: 'link', path: '/expenses', label: isEn ? 'Expenses' : 'المصاريف', icon: TrendingDown },
    { type: 'group', label: isEn ? 'Tools' : 'الأدوات' },
    { type: 'link', path: '/calendar', label: isEn ? 'Sales Calendar' : 'تقويم المبيعات', icon: CalendarDays },
    { type: 'link', path: '/barcode', label: isEn ? 'Barcode' : 'الباركود', icon: QrCode },
    { type: 'link', path: '/print', label: isEn ? 'Printing' : 'الطباعة', icon: Printer },
    { type: 'group', label: isEn ? 'System' : 'النظام' },
    { type: 'link', path: '/notes', label: isEn ? 'Notes' : 'الملاحظات', icon: StickyNote, alert: unreadNotes > 0 ? unreadNotes : null },
    { type: 'link', path: '/settings', label: isEn ? 'Settings' : 'الإعدادات', icon: Settings },
  ];

  const expanded = isExpanded || isHovered || isOpen;

  return (
    <>
    <aside
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`fixed top-0 ${isEn ? 'left-0 border-r' : 'right-0 border-l'} h-full z-40 bg-bg-primary/95 border-light backdrop-blur-md flex flex-col transition-all duration-300 select-none no-print ${
        isOpen ? 'flex' : 'hidden'
      } md:flex ${
        expanded ? 'w-60' : 'w-[72px]'
      } ${isOpen ? 'w-full' : ''} ${isExpanded ? 'md:w-60' : ''} md:translate-x-0`}
    >
      {/* 1. Header */}
      <div className={`h-16 flex items-center justify-between px-4 border-b border-light flex-shrink-0 ${isEn ? 'flex-row-reverse' : ''}`}>
        <button
          onClick={() => setIsOpen(false)}
          className="md:hidden p-1 text-text-secondary hover:text-accent-primary rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
        {expanded ? (
          <div className={`flex items-center gap-2 ${isEn ? 'flex-row-reverse' : ''}`}>
            {logoUrl && (
              <img
                src={logoUrl}
                alt="Store Logo"
                onError={(e) => {
                  if (!logoFailedRef.current) {
                    logoFailedRef.current = true;
                    e.target.style.display = 'none';
                  }
                }}
                className="w-8 h-8 rounded-xl object-contain bg-bg-card border border-default p-0.5"
              />
            )}
            <span className="font-black text-sm tracking-widest bg-gradient-to-r from-accent-primary to-accent-secondary bg-clip-text text-transparent">
              {storeName || settings.store_name}
            </span>
          </div>
        ) : (
          <div className="w-full flex justify-center">
            {logoUrl && (
              <img
                src={logoUrl}
                alt="Store Logo"
                onError={(e) => {
                  if (!logoFailedRef.current) {
                    logoFailedRef.current = true;
                    e.target.style.display = 'none';
                  }
                }}
                className="w-7 h-7 rounded-lg object-contain bg-bg-card border border-default p-0.5"
              />
            )}
          </div>
        )}
      </div>

      {/* 2. Menu Links (scrollable) */}
      <nav className="flex flex-col gap-1.5 p-3 mt-4 overflow-y-auto flex-grow">
        {menuItems.map((item, idx) => {
          if (item.type === 'group') {
            if (!expanded) return null;
            return (
              <div key={idx} className={`px-4 py-1.5 ${isEn ? 'text-left' : 'text-right'}`}>
                <span className="text-[10px] font-black text-text-disabled uppercase tracking-widest select-none">
                  {item.label}
                </span>
              </div>
            );
          }
          const isActive = location.pathname === item.path;
          const Icon = item.icon;

          return (
            <button
              key={idx}
              onClick={() => {
                navigate(item.path);
                setIsOpen(false);
                setIsExpanded(false);
              }}
              className={`relative w-full h-[52px] rounded-xl flex items-center transition-all duration-200 group flex-shrink-0 ${
                expanded ? 'justify-start px-4 gap-4' : 'justify-center'
              } ${isEn && expanded ? 'flex-row-reverse' : ''} ${
                isActive
                  ? `bg-active ${isEn ? 'border-l-4' : 'border-r-4'} border-accent-primary text-accent-primary`
                  : 'text-text-secondary hover:bg-hover hover:text-text-primary'
              }`}
            >
              <Icon className={`w-5 h-5 flex-shrink-0 transition-transform group-hover:scale-105 ${isActive ? 'text-accent-primary' : ''}`} />

              {expanded && (
                <span className="text-sm font-bold tracking-wide transition-all duration-200">
                  {item.label}
                </span>
              )}

              {!expanded && item.badge && (
                <span className={`absolute top-2 ${isEn ? 'left-2' : 'right-2'} w-2.5 h-2.5 rounded-full bg-accent-primary border-2 border-bg-primary`} />
              )}
              {!expanded && item.alert && (
                <span className={`absolute top-2 ${isEn ? 'left-2' : 'right-2'} w-2.5 h-2.5 rounded-full bg-status-warning border-2 border-bg-primary`} />
              )}

              {expanded && item.badge && (
                <span className={`${isEn ? 'ml-auto' : 'mr-auto'} text-[10px] font-black bg-accent-primary text-on-accent px-2 py-0.5 rounded-full animate-bounce`}>
                  {item.badge}
                </span>
              )}
              {expanded && item.alert && (
                <span className={`${isEn ? 'ml-auto' : 'mr-auto'} text-[10px] font-black bg-status-warning text-on-accent px-2 py-0.5 rounded-full`}>
                  {item.alert}
                </span>
              )}

              {!expanded && (
                <div className={`absolute ${isEn ? 'left-16 group-hover:left-20' : 'right-16 group-hover:right-20'} bg-[var(--color-tooltip-bg)] border border-accent-primary/20 text-text-primary text-xs font-bold px-3 py-1.5 rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-all duration-200 z-50 shadow-xl whitespace-nowrap`}>
                  {item.label}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* 3. User Info */}
      {expanded && (() => {
        const user = useAuthStore.getState().user;
        if (!user) return null;
        const roleLabel = isEn
          ? (user.role === 'admin' ? 'Manager' : user.role === 'cashier' ? 'Cashier' : user.role)
          : (user.role === 'admin' ? 'مدير' : user.role === 'cashier' ? 'كاشير' : user.role);
        return (
          <div className="border-t border-light bg-bg-secondary/40 px-4 py-2.5 flex items-center gap-3 flex-shrink-0">
            <div className="w-8 h-8 rounded-full bg-accent-primary/20 border border-accent-primary/30 flex items-center justify-center text-accent-primary font-black text-sm">
              {user.full_name?.charAt(0) || user.username?.charAt(0) || 'U'}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-black text-text-primary truncate">{user.full_name || user.username || ''}</span>
              <span className="text-[9px] font-bold text-accent-primary">{roleLabel}</span>
            </div>
          </div>
        );
      })()}

      {/* 4. Connection Status Footer */}
      <div className="border-t border-light bg-bg-secondary/40 p-3 flex flex-col items-center gap-1 flex-shrink-0">
        <ConnectionStatus />
        {useLicenseStore.getState().serial && (
          <span className="text-[9px] text-text-disabled font-bold tracking-wider select-none">
            {isEn ? 'License: ' : 'الترخيص: '}{useLicenseStore.getState().serial}
          </span>
        )}
      </div>
    </aside>

    {isOpen && (
      <div
        className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm md:hidden"
        onClick={() => setIsOpen(false)}
      />
    )}
    </>
  );
}
