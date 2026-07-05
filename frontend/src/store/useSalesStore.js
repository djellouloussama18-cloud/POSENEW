import { create } from 'zustand';
import { getSalesApi } from '../api/sales.api';
import { getReportsSummaryApi, getReportsChartsApi } from '../api/reports.api';

const STALE_MS = 60 * 1000;

const useSalesStore = create((set, get) => ({
  recentSales: [],
  summary: {
    totalRevenue: 0,
    netProfit: 0,
    profitMargin: 0,
    avgInvoice: 0,
    lowStockCount: 0,
    topProduct: 'None',
    topProductQty: 0,
    invoiceCount: 0,
    totalInventoryValue: 0,
    expectedProfit: 0,
  },
  chartsData: {
    salesTrend: [],
    categorySplit: [],
    topProducts: [],
    financialTimeline: []
  },
  dashboardLastFetchedAt: null,
  salesList: [],
  salesListPagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
  salesListLastFetchedAt: null,
  isLoading: false,

  loadDashboardStats: async (force = false, period = 'week') => {
    const { summary, dashboardLastFetchedAt } = get();
    if (!force && summary.totalRevenue > 0 && dashboardLastFetchedAt && Date.now() - dashboardLastFetchedAt < STALE_MS) {
      return;
    }
    set({ isLoading: true });
    try {
      const [sumRes, chartsRes, salesRes] = await Promise.all([
        getReportsSummaryApi(period),
        getReportsChartsApi(period),
        getSalesApi(period)
      ]);
      const salesData = salesRes.data || salesRes || [];
      set({
        summary: sumRes,
        chartsData: chartsRes,
        recentSales: salesData.slice(0, 5),
        dashboardLastFetchedAt: Date.now(),
        isLoading: false
      });
    } catch (err) {
      console.error('Failed to load dashboard stats:', err);
      set({ isLoading: false });
    }
  },

  loadRecentSales: async () => {
    try {
      const sales = await getSalesApi();
      const salesData = sales.data || sales || [];
      set({ recentSales: salesData.slice(0, 5) });
    } catch (err) {
      console.error('Failed to load recent sales:', err);
    }
  },

  fetchSalesList: async ({ force = false, page = 1, limit = 25, status = '', period = null } = {}) => {
    const { salesList, salesListLastFetchedAt } = get();
    if (!force && salesList.length > 0 && salesListLastFetchedAt && Date.now() - salesListLastFetchedAt < STALE_MS) {
      return;
    }
    set({ isLoading: true });
    try {
      const result = await getSalesApi(period, status, page, limit);
      const data = result.data || [];
      set({
        salesList: data,
        salesListPagination: { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages },
        salesListLastFetchedAt: Date.now(),
        isLoading: false
      });
    } catch (err) {
      console.error('Failed to fetch sales list:', err);
      set({ isLoading: false });
    }
  }
}));

export default useSalesStore;
