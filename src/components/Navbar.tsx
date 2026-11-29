import React, { useState } from 'react';
import { useRestaurant } from '../context/RestaurantContext';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  const { currentUser, logout, ingredients, orders } = useRestaurant();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!currentUser) return null;

  const lowStockCount = ingredients.filter((i) => i.stockQuantity <= i.minStockQuantity).length;
  const pendingCookingCount = orders
    .filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.items.filter((it) => it.status === 'pending' || it.status === 'cooking').length, 0);

  const readyToServeCount = orders
    .filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.items.filter((it) => it.status === 'ready').length, 0);

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return (
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
            Quản lý
          </span>
        );
      case 'staff':
        return (
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            Nhân viên
          </span>
        );
      case 'chef':
        return (
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200">
            Đầu bếp
          </span>
        );
      default:
        return null;
    }
  };

  const navItems =
    currentUser.role === 'admin'
      ? [
          { id: 'admin_dashboard', label: 'Tổng quan' },
          { id: 'menu_mgmt', label: 'Thực đơn' },
          { id: 'table_mgmt', label: 'Khu vực & Bàn' },
          { id: 'inventory_mgmt', label: 'Kho', badge: lowStockCount > 0 ? lowStockCount : undefined, badgeColor: 'bg-amber-500 text-white' },
          { id: 'user_mgmt', label: 'Người dùng' },
          { id: 'revenue_report', label: 'Doanh thu' },
        ]
      : currentUser.role === 'staff'
      ? [
          { id: 'staff_tables', label: 'Sơ đồ bàn', badge: readyToServeCount > 0 ? readyToServeCount : undefined, badgeColor: 'bg-emerald-600 text-white' },
          { id: 'staff_orders', label: 'Quản lý Order' },
          { id: 'staff_reservations', label: 'Đặt bàn trước' },
          { id: 'staff_invoices', label: 'Thanh toán & Hóa đơn' },
          { id: 'staff_history', label: 'Lịch sử HĐ' },
        ]
      : [
          { id: 'chef_dashboard', label: 'Bếp (KDS)', badge: pendingCookingCount > 0 ? pendingCookingCount : undefined, badgeColor: 'bg-red-600 text-white' },
          { id: 'chef_menu', label: 'Tạm hết món' },
          { id: 'chef_inventory', label: 'Tra cứu kho' },
        ];

  const activeColorClass =
    currentUser.role === 'admin'
      ? 'bg-red-700 text-white shadow-sm'
      : currentUser.role === 'staff'
      ? 'bg-amber-600 text-white shadow-sm'
      : 'bg-orange-600 text-white shadow-sm';

  return (
    <header className="bg-white border-b border-stone-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <img
              src="/assets/images/logo.png"
              alt="LauRestaurant Logo"
              className="h-11 w-auto object-contain"
            />
            <div>
              <span className="font-bold text-lg tracking-tight text-stone-900 flex items-center gap-2">
                LauRestaurant
                <span className="text-xs px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-medium hidden sm:inline">
                  Hệ thống lẩu
                </span>
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition relative ${
                  activeTab === item.id ? activeColorClass : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                {item.label}
                {item.badge !== undefined && (
                  <span
                    className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${item.badgeColor}`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <div className="text-sm font-semibold text-stone-900">{currentUser.fullName}</div>
                <div>{getRoleBadge(currentUser.role)}</div>
              </div>
              <button
                onClick={logout}
                className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-red-50 text-stone-700 hover:text-red-700 text-xs font-medium transition border border-stone-200 hover:border-red-300"
              >
                Đăng xuất
              </button>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden px-3 py-1.5 rounded-lg bg-stone-100 text-stone-700 text-xs font-medium border border-stone-200"
              >
                {mobileMenuOpen ? 'Đóng' : 'Menu'}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden pb-3 pt-2 border-t border-stone-200 flex flex-wrap gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  activeTab === item.id ? activeColorClass : 'bg-stone-100 text-stone-700'
                }`}
              >
                {item.label}
                {item.badge !== undefined ? ` (${item.badge})` : ''}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
};
