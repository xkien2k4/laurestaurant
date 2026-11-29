import React from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { getEffectiveTableInfo } from '../../utils/tableAvailability';

interface AdminDashboardProps {
  setActiveTab: (tab: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ setActiveTab }) => {
  const { invoices, tables, orders, reservations, nowMs, ingredients, currentUser } = useRestaurant();

  const totalRevenue = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const occupiedTables = tables.filter(
    (t) => getEffectiveTableInfo(t, orders, reservations, nowMs).effectiveStatus === 'occupied'
  ).length;
  const totalTables = tables.length;
  const lowStockCount = ingredients.filter((i) => i.stockQuantity <= i.minStockQuantity).length;
  const activeOrdersCount = orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled').length;

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-red-50 via-white to-amber-50 border border-red-200 rounded-2xl p-6 shadow-sm relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-amber-200/30 rounded-full blur-3xl pointer-events-none"></div>
        <h1 className="text-2xl font-bold text-stone-900 mb-2">
          Xin chào, {currentUser?.fullName || 'Quản trị viên'}!
        </h1>
        <p className="text-stone-600 text-sm max-w-2xl">
          Chào mừng bạn đến với hệ thống quản lý nhà hàng lẩu LauRestaurant. Dưới đây là tình hình hoạt động tổng quan trong ngày.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-stone-500 text-sm font-medium">Tổng doanh thu hệ thống</span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
              VNĐ
            </span>
          </div>
          <div className="text-2xl font-bold text-stone-900 mb-1">
            {totalRevenue.toLocaleString('vi-VN')} đ
          </div>
          <div className="text-xs text-emerald-700 font-medium">
            Từ {invoices.length} hóa đơn thanh toán
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-stone-500 text-sm font-medium">Bàn đang phục vụ</span>
            <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 text-xs font-semibold border border-red-200">
              Sơ đồ
            </span>
          </div>
          <div className="text-2xl font-bold text-stone-900 mb-1">
            {occupiedTables} / {totalTables} <span className="text-sm font-normal text-stone-500">bàn</span>
          </div>
          <div className="text-xs text-stone-500">
            Tỷ lệ lấp đầy: {Math.round((occupiedTables / (totalTables || 1)) * 100)}%
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-stone-500 text-sm font-medium">Order đang hoạt động</span>
            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-xs font-semibold border border-amber-200">
              Order
            </span>
          </div>
          <div className="text-2xl font-bold text-stone-900 mb-1">
            {activeOrdersCount} <span className="text-sm font-normal text-stone-500">order</span>
          </div>
          <div className="text-xs text-amber-700 font-medium">
            Đang chế biến & phục vụ khách
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-stone-500 text-sm font-medium">Cảnh báo tồn kho</span>
            <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-700 text-xs font-semibold border border-orange-200">
              Kho
            </span>
          </div>
          <div className="text-2xl font-bold text-stone-900 mb-1">
            {lowStockCount} <span className="text-sm font-normal text-stone-500">nguyên liệu</span>
          </div>
          <div className="text-xs text-orange-700 font-medium">
            {lowStockCount > 0 ? 'Dưới mức tối thiểu cần nhập!' : 'Kho ổn định'}
          </div>
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-stone-900 mb-4">Quản lý hệ thống nhanh</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            onClick={() => setActiveTab('menu_mgmt')}
            className="flex items-center justify-between p-4 rounded-xl bg-stone-50 hover:bg-red-50/60 border border-stone-200 hover:border-red-300 transition group text-left"
          >
            <div>
              <div className="font-semibold text-stone-900 group-hover:text-red-700 transition">Quản lý thực đơn</div>
              <div className="text-xs text-stone-500 mt-0.5">Danh mục, món lẩu, giá & trạng thái</div>
            </div>
            <span className="text-xs font-semibold text-red-700">Mở &rarr;</span>
          </button>

          <button
            onClick={() => setActiveTab('table_mgmt')}
            className="flex items-center justify-between p-4 rounded-xl bg-stone-50 hover:bg-amber-50/60 border border-stone-200 hover:border-amber-300 transition group text-left"
          >
            <div>
              <div className="font-semibold text-stone-900 group-hover:text-amber-700 transition">Sơ đồ khu vực & Bàn</div>
              <div className="text-xs text-stone-500 mt-0.5">Tầng 1, Tầng 2, Sân vườn, VIP</div>
            </div>
            <span className="text-xs font-semibold text-amber-700">Mở &rarr;</span>
          </button>

          <button
            onClick={() => setActiveTab('inventory_mgmt')}
            className="flex items-center justify-between p-4 rounded-xl bg-stone-50 hover:bg-orange-50/60 border border-stone-200 hover:border-orange-300 transition group text-left"
          >
            <div>
              <div className="font-semibold text-stone-900 group-hover:text-orange-700 transition">Kho nguyên vật liệu</div>
              <div className="text-xs text-stone-500 mt-0.5">Nhập kho, xuất kho, kiểm kê</div>
            </div>
            <span className="text-xs font-semibold text-orange-700">Mở &rarr;</span>
          </button>

          <button
            onClick={() => setActiveTab('user_mgmt')}
            className="flex items-center justify-between p-4 rounded-xl bg-stone-50 hover:bg-blue-50/60 border border-stone-200 hover:border-blue-300 transition group text-left"
          >
            <div>
              <div className="font-semibold text-stone-900 group-hover:text-blue-700 transition">Quản lý người dùng</div>
              <div className="text-xs text-stone-500 mt-0.5">Tài khoản nhân viên, bếp, admin</div>
            </div>
            <span className="text-xs font-semibold text-blue-700">Mở &rarr;</span>
          </button>

          <button
            onClick={() => setActiveTab('revenue_report')}
            className="flex items-center justify-between p-4 rounded-xl bg-stone-50 hover:bg-emerald-50/60 border border-stone-200 hover:border-emerald-300 transition group text-left"
          >
            <div>
              <div className="font-semibold text-stone-900 group-hover:text-emerald-700 transition">Báo cáo doanh thu</div>
              <div className="text-xs text-stone-500 mt-0.5">Thống kê ngày, tháng, hóa đơn</div>
            </div>
            <span className="text-xs font-semibold text-emerald-700">Mở &rarr;</span>
          </button>
        </div>
      </div>
    </div>
  );
};
