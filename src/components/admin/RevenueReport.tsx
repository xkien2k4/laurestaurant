import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';

export const RevenueReport: React.FC = () => {
  const { invoices, orders } = useRestaurant();
  const [filterType, setFilterType] = useState<'all' | 'today' | 'month' | 'range'>('all');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [fromDate, setFromDate] = useState(new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const currentMonthStr = now.toISOString().slice(0, 7);

  const todayRevenue = invoices
    .filter((i) => i.createdAt.split('T')[0] === todayStr)
    .reduce((sum, i) => sum + i.totalAmount, 0);

  const monthRevenue = invoices
    .filter((i) => i.createdAt.slice(0, 7) === currentMonthStr)
    .reduce((sum, i) => sum + i.totalAmount, 0);

  const filteredInvoices = invoices.filter((inv) => {
    const invDateStr = inv.createdAt.split('T')[0];
    const invMonthStr = inv.createdAt.slice(0, 7);
    if (filterType === 'today') return invDateStr === selectedDate;
    if (filterType === 'month') return invMonthStr === selectedMonth;
    if (filterType === 'range') return invDateStr >= fromDate && invDateStr <= toDate;
    return true;
  });

  const filteredOrders = orders.filter((ord) => {
    const ordDateStr = ord.createdAt.split('T')[0];
    const ordMonthStr = ord.createdAt.slice(0, 7);
    if (filterType === 'today') return ordDateStr === selectedDate;
    if (filterType === 'month') return ordMonthStr === selectedMonth;
    if (filterType === 'range') return ordDateStr >= fromDate && ordDateStr <= toDate;
    return true;
  });

  const totalRevenue = filteredInvoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const totalInvoicesCount = filteredInvoices.length;
  const avgInvoiceValue = totalInvoicesCount > 0 ? Math.round(totalRevenue / totalInvoicesCount) : 0;

  // Group revenue by day for bar chart
  const revenueByDate: { [date: string]: number } = {};
  filteredInvoices.forEach((inv) => {
    const d = inv.createdAt.split('T')[0];
    revenueByDate[d] = (revenueByDate[d] || 0) + inv.totalAmount;
  });
  const chartEntries = Object.entries(revenueByDate).sort((a, b) => a[0].localeCompare(b[0]));
  const maxDayRevenue = Math.max(...chartEntries.map((e) => e[1]), 1);

  // Best sellers
  const itemSalesCount: { [itemName: string]: { count: number; revenue: number } } = {};
  filteredOrders.forEach((ord) => {
    if (ord.status === 'completed' || ord.status === 'served' || ord.status === 'cooking') {
      ord.items.forEach((item) => {
        if (!itemSalesCount[item.menuItemName]) {
          itemSalesCount[item.menuItemName] = { count: 0, revenue: 0 };
        }
        itemSalesCount[item.menuItemName].count += item.quantity;
        itemSalesCount[item.menuItemName].revenue += item.price * item.quantity;
      });
    }
  });

  const bestSellers = Object.entries(itemSalesCount)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Báo cáo doanh thu & Thống kê</h1>
          <p className="text-stone-500 text-sm">Thống kê doanh thu thực tế từ hóa đơn, món bán chạy và biểu đồ theo thời gian</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 bg-white border border-stone-200 p-2 rounded-xl shadow-sm">
          <button
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filterType === 'all' ? 'bg-emerald-600 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Tất cả
          </button>
          <button
            onClick={() => setFilterType('today')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filterType === 'today' ? 'bg-emerald-600 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Theo ngày
          </button>
          <button
            onClick={() => setFilterType('month')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filterType === 'month' ? 'bg-emerald-600 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Theo tháng
          </button>
          <button
            onClick={() => setFilterType('range')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filterType === 'range' ? 'bg-emerald-600 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Khoảng thời gian
          </button>
        </div>
      </div>

      {/* Filter inputs */}
      {filterType !== 'all' && (
        <div className="bg-white border border-stone-200 rounded-2xl p-4 flex flex-wrap items-center gap-4 shadow-sm">
          {filterType === 'today' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-stone-500">Chọn ngày:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-stone-50 border border-stone-300 rounded-lg px-3 py-1.5 text-sm text-stone-900"
              />
            </div>
          )}
          {filterType === 'month' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-stone-500">Chọn tháng:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-stone-50 border border-stone-300 rounded-lg px-3 py-1.5 text-sm text-stone-900"
              />
            </div>
          )}
          {filterType === 'range' && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-500">Từ ngày:</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="bg-stone-50 border border-stone-300 rounded-lg px-3 py-1.5 text-sm text-stone-900"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-500">Đến ngày:</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="bg-stone-50 border border-stone-300 rounded-lg px-3 py-1.5 text-sm text-stone-900"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-stone-500 text-xs font-medium mb-2">Doanh thu theo bộ lọc</div>
          <div className="text-2xl font-bold text-emerald-700 mb-1">
            {totalRevenue.toLocaleString('vi-VN')} đ
          </div>
          <div className="text-xs text-stone-500">
            {totalInvoicesCount} hóa đơn | {filteredOrders.length} order
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-stone-500 text-xs font-medium mb-2">Doanh thu hôm nay</div>
          <div className="text-2xl font-bold text-stone-900 mb-1">
            {todayRevenue.toLocaleString('vi-VN')} đ
          </div>
          <div className="text-xs text-stone-500">Ngày {todayStr}</div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-stone-500 text-xs font-medium mb-2">Doanh thu tháng này</div>
          <div className="text-2xl font-bold text-stone-900 mb-1">
            {monthRevenue.toLocaleString('vi-VN')} đ
          </div>
          <div className="text-xs text-stone-500">Tháng {currentMonthStr}</div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="text-stone-500 text-xs font-medium mb-2">Giá trị trung bình / Hóa đơn</div>
          <div className="text-2xl font-bold text-amber-700 mb-1">
            {avgInvoiceValue.toLocaleString('vi-VN')} đ
          </div>
          <div className="text-xs text-stone-500">Trung bình mỗi bàn thanh toán</div>
        </div>
      </div>

      {/* Revenue Chart */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
        <h2 className="text-lg font-bold text-stone-900 mb-4">Biểu đồ doanh thu theo ngày</h2>
        {chartEntries.length === 0 ? (
          <p className="text-sm text-stone-500 py-8 text-center">Chưa có dữ liệu doanh thu trong khoảng thời gian đã chọn.</p>
        ) : (
          <div className="space-y-3">
            {chartEntries.map(([dateKey, amount]) => {
              const pct = Math.max(4, Math.round((amount / maxDayRevenue) * 100));
              return (
                <div key={dateKey} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-stone-700 font-medium">{dateKey}</span>
                    <span className="text-emerald-700 font-bold">{amount.toLocaleString('vi-VN')} đ</span>
                  </div>
                  <div className="w-full h-3 bg-stone-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-amber-500 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Best Sellers & Invoice List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm lg:col-span-1 space-y-4">
          <h2 className="text-lg font-bold text-stone-900">Món ăn bán chạy</h2>
          <div className="space-y-3">
            {bestSellers.length === 0 ? (
              <p className="text-xs text-stone-500 text-center py-6">Chưa có dữ liệu bán hàng</p>
            ) : (
              bestSellers.map(([name, data], idx) => (
                <div
                  key={name}
                  className="flex items-center justify-between bg-stone-50 p-3 rounded-xl border border-stone-200"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                        idx === 0
                          ? 'bg-amber-500 text-white'
                          : idx === 1
                          ? 'bg-stone-400 text-white'
                          : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-semibold text-stone-900 text-sm">{name}</div>
                      <div className="text-xs text-stone-500">Đã bán: {data.count} phần</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-emerald-700">{data.revenue.toLocaleString('vi-VN')} đ</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-stone-900">Danh sách hóa đơn thanh toán</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
                  <th className="p-3">Mã HĐ</th>
                  <th className="p-3">Bàn</th>
                  <th className="p-3">Nhân viên</th>
                  <th className="p-3">PT Thanh toán</th>
                  <th className="p-3">Tổng tiền</th>
                  <th className="p-3 text-right">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-stone-500 text-xs">
                      Chưa có hóa đơn nào trong khoảng thời gian này
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-stone-50 transition">
                      <td className="p-3 font-mono text-xs font-bold text-emerald-700">{inv.id}</td>
                      <td className="p-3 font-semibold text-stone-900">{inv.tableName}</td>
                      <td className="p-3 text-stone-600 text-xs">{inv.staffName}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-stone-100 text-stone-700 uppercase border border-stone-200">
                          {inv.paymentMethod === 'cash' ? 'Tiền mặt' : 'Chuyển khoản QR'}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-stone-900">{inv.totalAmount.toLocaleString('vi-VN')} đ</td>
                      <td className="p-3 text-right text-stone-500 text-xs">
                        {new Date(inv.createdAt).toLocaleString('vi-VN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
