import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useSettingsStore from '../store/useSettingsStore';
import { getCurrentCashSessionApi, openCashSessionApi, closeCashSessionApi, getCashSessionsHistoryApi } from '../api/cash-sessions.api';
import useNotification from '../hooks/useNotification';
import { DollarSign, CheckCircle, X, Clock, TrendingUp, RotateCw, ChevronLeft, ChevronRight, Wallet, RefreshCw } from 'lucide-react';
import formatCurrency from '../utils/formatCurrency';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';

export default function CashRegister() {
  const navigate = useNavigate();
  const { language } = useSettingsStore();
  const { showSuccess, showError, showWarning } = useNotification();
  const isEn = language === 'en';

  const [currentSession, setCurrentSession] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpenModalOpen, setIsOpenModalOpen] = useState(false);
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [openingAmount, setOpeningAmount] = useState('');
  const [closingAmount, setClosingAmount] = useState('');
  const [closeNotes, setCloseNotes] = useState('');

  const [history, setHistory] = useState([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchCurrentSession = async () => {
    try {
      setIsLoading(true);
      const session = await getCurrentCashSessionApi();
      setCurrentSession(session);
    } catch (error) {
      setCurrentSession(null);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchHistory = async (page = 1) => {
    try {
      setHistoryLoading(true);
      const result = await getCashSessionsHistoryApi(page, 10);
      setHistory(result.data || []);
      setHistoryPage(result.page || 1);
      setHistoryTotalPages(result.totalPages || 1);
      setHistoryTotal(result.total || 0);
    } catch (error) {
      console.error('fetchHistory error:', error);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentSession();
    fetchHistory(1);

    const interval = setInterval(() => {
      fetchCurrentSession();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const handleOpenSession = async () => {
    if (!openingAmount || parseFloat(openingAmount) <= 0) {
      showWarning(isEn ? 'Please enter a valid opening amount' : 'الرجاء إدخال مبلغ افتتاحي صالح');
      return;
    }

    try {
      setIsLoading(true);
      await openCashSessionApi(parseFloat(openingAmount));
      showSuccess(isEn ? 'Cash session opened successfully' : 'تم فتح جلسة الكاشير بنجاح');
      setIsOpenModalOpen(false);
      setOpeningAmount('');
      fetchCurrentSession();
      fetchHistory(1);
    } catch (error) {
      showError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCloseSession = async () => {
    if (!closingAmount || parseFloat(closingAmount) < 0) {
      showWarning(isEn ? 'Please enter a valid closing amount' : 'الرجاء إدخال مبلغ إغلاق صالح');
      return;
    }

    if (!currentSession) {
      showError(isEn ? 'No open cash session to close' : 'لا توجد جلسة كاشير مفتوحة للإغلاق');
      return;
    }

    try {
      setIsLoading(true);
      const result = await closeCashSessionApi(currentSession.id, parseFloat(closingAmount), closeNotes);
      showSuccess(isEn ? 'Cash session closed successfully' : 'تم إغلاق جلسة الكاشير بنجاح');
      setIsCloseModalOpen(false);
      setClosingAmount('');
      setCloseNotes('');
      fetchCurrentSession();
      fetchHistory(1);
    } catch (error) {
      showError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = () => {
    fetchCurrentSession();
    fetchHistory(historyPage);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString(isEn ? 'en-US' : 'ar-DZ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'open':
        return 'bg-green-500/20 text-green-600 border-green-500/30';
      case 'closed':
        return 'bg-gray-500/20 text-gray-600 border-gray-500/30';
      default:
        return 'bg-gray-500/20 text-gray-600 border-gray-500/30';
    }
  };

  const getStatusText = (status) => {
    return isEn ? status.charAt(0).toUpperCase() + status.slice(1) : status === 'open' ? 'مفتوح' : 'مُغلق';
  };

  return (
    <div className="flex flex-col gap-6 text-right pb-10 pt-6 select-none h-full">
      <div className="flex items-center justify-between border-b border-light pb-4 mb-6">
        <div className="flex items-center gap-3">
          <Wallet className="w-6 h-6 text-accent-primary" />
          <h1 className="text-2xl font-bold text-text-primary">
            {isEn ? 'Cash Register' : 'الكاشير'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={handleRefresh}
            className="bg-subtle hover:bg-hover border border-medium text-text-primary p-2"
            title={isEn ? 'Refresh' : 'تحديث'}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
          {currentSession && (
            <div className={`px-4 py-2 rounded-full border text-sm font-semibold ${getStatusColor(currentSession.status)}`}>
              {getStatusText(currentSession.status)}
            </div>
          )}
        </div>
      </div>

      {!currentSession ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Wallet className="w-16 h-16 text-text-disabled mb-4" />
          <h2 className="text-xl font-semibold text-text-primary mb-2">
            {isEn ? 'No Open Cash Session' : 'لا توجد جلسة كاشير مفتوحة'}
          </h2>
          <p className="text-text-secondary mb-6">
            {isEn ? 'Please open a cash session to start recording cash sales' : 'الرجاء فتح جلسة كاشير لتسجيل المبيعات النقدية'}
          </p>
          <Button
            onClick={() => setIsOpenModalOpen(true)}
            className="bg-accent-primary hover:bg-accent-primary/90 text-on-accent"
          >
            {isEn ? 'Open Cash Session' : 'فتح جلسة الكاشير'}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="glass-panel rounded-2xl border border-medium p-6">
              <h3 className="text-lg font-bold text-text-primary mb-4">
                {isEn ? 'Cash Session Details' : 'تفاصيل جلسة الكاشير'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-text-secondary">
                    {isEn ? 'Session ID' : 'رقم الجلسة'}
                  </label>
                  <p className="text-text-primary font-mono">{currentSession.id}</p>
                </div>
                <div>
                  <label className="text-sm font-semibold text-text-secondary">
                    {isEn ? 'Opening Amount' : 'المبلغ الافتتاحي'}
                  </label>
                  <p className="text-text-primary font-mono">{formatCurrency(currentSession.opening_amount)}</p>
                </div>
                {currentSession.closing_amount !== null && currentSession.closing_amount !== undefined ? (
                  <>
                    <div>
                      <label className="text-sm font-semibold text-text-secondary">
                        {isEn ? 'Expected Amount' : 'المبلغ المتوقع'}
                      </label>
                      <p className="font-mono text-text-primary">
                        {formatCurrency(currentSession.expected_amount || 0)}
                      </p>
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-text-secondary">
                        {isEn ? 'Closing Amount' : 'المبلغ الفعلي'}
                      </label>
                      <p className="text-text-primary font-mono">{formatCurrency(currentSession.closing_amount)}</p>
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-text-secondary">
                        {isEn ? 'Difference' : 'الفرق'}
                      </label>
                      <p className={`font-mono ${(currentSession.difference || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatCurrency(currentSession.difference || 0)}
                      </p>
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="text-sm font-semibold text-text-secondary">
                      {isEn ? 'Cash Sales (so far)' : 'المبيعات النقدية حتى الآن'}
                    </label>
                    <p className="text-text-primary font-mono">
                      {isEn ? 'Calculated at close' : 'تُحتسب عند الإغلاق'}
                    </p>
                  </div>
                )}
                <div>
                  <label className="text-sm font-semibold text-text-secondary">
                    {isEn ? 'Opened At' : 'تاريخ الافتتاح'}
                  </label>
                  <p className="text-text-primary">{formatDate(currentSession.opened_at)}</p>
                </div>
                {currentSession.closed_at && (
                  <div>
                    <label className="text-sm font-semibold text-text-secondary">
                      {isEn ? 'Closed At' : 'تاريخ الإغلاق'}
                    </label>
                    <p className="text-text-primary">{formatDate(currentSession.closed_at)}</p>
                  </div>
                )}
              </div>
              {currentSession.notes && (
                <div className="mt-4">
                  <label className="text-sm font-semibold text-text-secondary">
                    {isEn ? 'Notes' : 'الملاحظات'}
                  </label>
                  <p className="text-text-primary">{currentSession.notes}</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {currentSession.status === 'open' ? (
              <div className="glass-panel rounded-2xl border border-medium p-6">
                <h3 className="text-lg font-bold text-text-primary mb-4">
                  {isEn ? 'Close Cash Session' : 'إغلاق جلسة الكاشير'}
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-text-secondary mb-2">
                      {isEn ? 'Closing Amount (Physical Count)' : 'المبلغ الفعلي (العدّ)'}
                    </label>
                    <input
                      type="number"
                      value={closingAmount}
                      onChange={(e) => setClosingAmount(e.target.value)}
                      placeholder={isEn ? 'Enter the actual cash count' : 'أدخل المبلغ الفعلي الملموس'}
                      className="w-full px-4 py-2 border border-medium rounded-xl focus:border-accent-primary focus:outline-none bg-bg-primary text-text-primary"
                      step="0.01"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-text-secondary mb-2">
                      {isEn ? 'Notes' : 'الملاحظات'}
                    </label>
                    <textarea
                      value={closeNotes}
                      onChange={(e) => setCloseNotes(e.target.value)}
                      placeholder={isEn ? 'Optional notes about the closing' : 'ملاحظات اختيارية حول الإغلاق'}
                      className="w-full px-4 py-2 border border-medium rounded-xl focus:border-accent-primary focus:outline-none h-20 resize-none bg-bg-primary text-text-primary"
                    />
                  </div>
                  <Button
                    onClick={() => setIsCloseModalOpen(true)}
                    disabled={!closingAmount || isLoading}
                    className="w-full bg-status-danger hover:bg-status-danger/90 text-on-accent"
                  >
                    {isLoading ? (isEn ? 'Closing...' : 'جاري الإغلاق...') : (isEn ? 'Close Session' : 'إغلاق الجلسة')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="glass-panel rounded-2xl border border-medium p-6">
                <h3 className="text-lg font-bold text-text-primary mb-4">
                  {isEn ? 'Session Closed' : 'جلسة مغلقة'}
                </h3>
                <div className="flex items-center justify-center py-8">
                  <CheckCircle className="w-12 h-12 text-green-500" />
                  <p className="mr-3 text-text-primary font-semibold">
                    {isEn ? 'This cash session has been closed' : 'تم إغلاق جلسة الكاشير هذه'}
                  </p>
                </div>
              </div>
            )}

            <div className="glass-panel rounded-2xl border border-medium p-6">
              <h3 className="text-lg font-bold text-text-primary mb-4">
                {isEn ? 'Quick Actions' : 'الإجراءات السريعة'}
              </h3>
              <div className="space-y-3">
                <Button
                  onClick={() => navigate('/sales')}
                  className="w-full bg-subtle hover:bg-hover border border-medium text-text-primary"
                >
                  <span className="flex items-center gap-2">
                    <RotateCw className="w-4 h-4" />
                    {isEn ? 'Go to Sales' : 'الذهاب إلى المبيعات'}
                  </span>
                </Button>
                <Button
                  onClick={() => navigate('/reports')}
                  className="w-full bg-subtle hover:bg-hover border border-medium text-text-primary"
                >
                  <span className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    {isEn ? 'View Reports' : 'عرض التقارير'}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Session History */}
      <div className="glass-panel rounded-2xl border border-medium p-6 mt-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-text-primary">
            {isEn ? 'Session History' : 'سجل الجلسات'}
          </h3>
          {historyTotal > 0 && (
            <span className="text-sm text-text-secondary">
              {isEn ? `Total: ${historyTotal}` : `المجموع: ${historyTotal}`}
            </span>
          )}
        </div>

        {historyLoading && history.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 rounded-xl bg-accent-primary/10 border border-accent-primary/30 flex items-center justify-center">
              <svg className="animate-spin h-5 w-5 text-accent-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
          </div>
        ) : history.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Clock className="w-12 h-12 text-text-disabled mb-3" />
            <p className="text-text-secondary">
              {isEn ? 'No session history yet' : 'لا يوجد سجل جلسات بعد'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="border-b border-light">
                    <th className="text-sm font-semibold text-text-secondary pb-2">#</th>
                    <th className="text-sm font-semibold text-text-secondary pb-2">
                      {isEn ? 'Opened' : 'الافتتاح'}
                    </th>
                    <th className="text-sm font-semibold text-text-secondary pb-2">
                      {isEn ? 'Closed' : 'الإغلاق'}
                    </th>
                    <th className="text-sm font-semibold text-text-secondary pb-2">
                      {isEn ? 'Opening' : 'الافتتاحي'}
                    </th>
                    <th className="text-sm font-semibold text-text-secondary pb-2">
                      {isEn ? 'Expected' : 'متوقع'}
                    </th>
                    <th className="text-sm font-semibold text-text-secondary pb-2">
                      {isEn ? 'Closing' : 'الفعلي'}
                    </th>
                    <th className="text-sm font-semibold text-text-secondary pb-2">
                      {isEn ? 'Diff' : 'الفرق'}
                    </th>
                    <th className="text-sm font-semibold text-text-secondary pb-2">
                      {isEn ? 'Status' : 'الحالة'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((session) => (
                    <tr key={session.id} className="border-b border-light hover:bg-subtle">
                      <td className="py-3 text-text-primary font-mono text-sm">{session.id}</td>
                      <td className="py-3 text-text-primary text-sm">{formatDate(session.opened_at)}</td>
                      <td className="py-3 text-text-primary text-sm">{session.closed_at ? formatDate(session.closed_at) : '-'}</td>
                      <td className="py-3 text-text-primary font-mono text-sm">{formatCurrency(session.opening_amount)}</td>
                      <td className="py-3 text-text-primary font-mono text-sm">{session.expected_amount !== null ? formatCurrency(session.expected_amount) : '-'}</td>
                      <td className="py-3 text-text-primary font-mono text-sm">{session.closing_amount !== null ? formatCurrency(session.closing_amount) : '-'}</td>
                      <td className="py-3">
                        {session.difference !== null ? (
                          <span className={`font-mono text-sm font-bold ${session.difference >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {session.difference >= 0 ? '+' : ''}{formatCurrency(session.difference)}
                          </span>
                        ) : '-'}
                      </td>
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusColor(session.status)}`}>
                          {getStatusText(session.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {historyTotalPages > 1 && (
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-light">
                <span className="text-sm text-text-secondary">
                  {isEn ? `Page ${historyPage} of ${historyTotalPages}` : `الصفحة ${historyPage} من ${historyTotalPages}`}
                </span>
                <div className="flex gap-2">
                  <Button
                    onClick={() => fetchHistory(historyPage - 1)}
                    disabled={historyPage <= 1 || historyLoading}
                    className="bg-subtle hover:bg-hover border border-medium text-text-primary p-2"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                  <Button
                    onClick={() => fetchHistory(historyPage + 1)}
                    disabled={historyPage >= historyTotalPages || historyLoading}
                    className="bg-subtle hover:bg-hover border border-medium text-text-primary p-2"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <Modal
        isOpen={isOpenModalOpen}
        onClose={() => setIsOpenModalOpen(false)}
        title={isEn ? 'Open Cash Session' : 'فتح جلسة الكاشير'}
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-text-secondary mb-2">
              {isEn ? 'Opening Amount' : 'المبلغ الافتتاحي'}
            </label>
            <input
              type="number"
              value={openingAmount}
              onChange={(e) => setOpeningAmount(e.target.value)}
              placeholder={isEn ? 'Enter the opening cash amount' : 'أدخل مبلغ الكاشير الافتتاحي'}
              className="w-full px-4 py-2 border border-medium rounded-xl focus:border-accent-primary focus:outline-none bg-bg-primary text-text-primary"
              step="0.01"
              autoFocus
            />
          </div>
          <div className="flex gap-3 justify-end pt-4">
            <Button
              onClick={() => setIsOpenModalOpen(false)}
              className="bg-subtle hover:bg-hover border border-medium text-text-primary"
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </Button>
            <Button
              onClick={handleOpenSession}
              disabled={!openingAmount || isLoading}
              className="bg-accent-primary hover:bg-accent-primary/90 text-on-accent"
            >
              {isLoading ? (isEn ? 'Opening...' : 'جاري الفتح...') : (isEn ? 'Open Session' : 'فتح الجلسة')}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={isCloseModalOpen}
        onClose={() => setIsCloseModalOpen(false)}
        title={isEn ? 'Confirm Close' : 'تأكيد الإغلاق'}
        size="sm"
      >
        <div className="space-y-4">
          {currentSession && (
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 text-sm">
              <p className="font-bold text-text-primary mb-2">
                {isEn ? 'Expected cash amount' : 'المبلغ النقدي المتوقع'}
              </p>
              <p className="text-2xl font-black text-accent-primary">
                {formatCurrency(currentSession.opening_amount)} 
                <span className="text-sm font-bold text-text-secondary mx-1">
                  {isEn ? '+ sales' : '+ المبيعات'}
                </span>
                = <span className="text-text-primary">{isEn ? '(calculated at close)' : '(يُحتسب عند الإغلاق)'}</span>
              </p>
            </div>
          )}
          <div>
            <label className="block text-sm font-semibold text-text-secondary mb-2">
              {isEn ? 'Closing Amount (Physical Count)' : 'المبلغ الفعلي (العدّ)'}
            </label>
            <input
              type="number"
              value={closingAmount}
              onChange={(e) => setClosingAmount(e.target.value)}
              placeholder={isEn ? 'Enter the actual cash count' : 'أدخل المبلغ الفعلي الملموس'}
              className="w-full px-4 py-2 border border-medium rounded-xl focus:border-accent-primary focus:outline-none bg-bg-primary text-text-primary"
              step="0.01"
              autoFocus
            />
          </div>
          <div className="flex gap-3 justify-end pt-4">
            <Button
              onClick={() => setIsCloseModalOpen(false)}
              className="bg-subtle hover:bg-hover border border-medium text-text-primary"
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </Button>
            <Button
              onClick={handleCloseSession}
              disabled={!closingAmount || isLoading}
              className="bg-status-danger hover:bg-status-danger/90 text-on-accent"
            >
              {isLoading ? (isEn ? 'Closing...' : 'جاري الإغلاق...') : (isEn ? 'Close Session' : 'إغلاق الجلسة')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
