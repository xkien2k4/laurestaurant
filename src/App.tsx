import React, { useState, useEffect } from 'react';
import { RestaurantProvider, useRestaurant } from './context/RestaurantContext';
import { LoginModal } from './components/LoginModal';
import { Navbar } from './components/Navbar';
import { AIChatbot } from './components/AIChatbot';

// Admin components
import { AdminDashboard } from './components/admin/AdminDashboard';
import { MenuManagement } from './components/admin/MenuManagement';
import { UserManagement } from './components/admin/UserManagement';
import { AreaTableManagement } from './components/admin/AreaTableManagement';
import { InventoryManagement } from './components/admin/InventoryManagement';
import { RevenueReport } from './components/admin/RevenueReport';

// Staff components
import { TableLayout } from './components/staff/TableLayout';
import { OrderManagement } from './components/staff/OrderManagement';
import { ReservationManagement } from './components/staff/ReservationManagement';
import { InvoiceManagement } from './components/staff/InvoiceManagement';
import { OrderHistory } from './components/staff/OrderHistory';

// Chef components
import { ChefDashboard } from './components/chef/ChefDashboard';

const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useRestaurant();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 z-50 space-y-2 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`p-3.5 rounded-xl border shadow-lg text-xs font-medium flex items-center justify-between gap-3 ${
            t.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : t.type === 'error'
              ? 'bg-red-50 border-red-300 text-red-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          <span>{t.message}</span>
          <button
            onClick={() => dismissToast(t.id)}
            className="px-2 py-0.5 rounded bg-black/5 hover:bg-black/10 text-stone-700 text-[11px] shrink-0"
          >
            Đóng
          </button>
        </div>
      ))}
    </div>
  );
};

const MainContent: React.FC = () => {
  const { currentUser } = useRestaurant();
  const [activeTab, setActiveTab] = useState<string>('admin_dashboard');
  const [selectedTableForOrder, setSelectedTableForOrder] = useState<string | undefined>();

  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'admin') setActiveTab('admin_dashboard');
    else if (currentUser.role === 'staff') setActiveTab('staff_tables');
    else if (currentUser.role === 'chef') setActiveTab('chef_dashboard');
    setSelectedTableForOrder(undefined);
  }, [currentUser?.id, currentUser?.role]);

  if (!currentUser) {
    return (
      <>
        <LoginModal />
        <ToastStack />
      </>
    );
  }

  const handleOpenOrder = (tableId: string) => {
    setSelectedTableForOrder(tableId);
    setActiveTab('staff_orders');
  };

  const handleOpenCheckout = (tableId: string) => {
    setSelectedTableForOrder(tableId);
    setActiveTab('staff_invoices');
  };

  return (
    <div className="min-h-screen bg-[#faf8f5] text-stone-900 flex flex-col font-sans">
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setSelectedTableForOrder(undefined);
          setActiveTab(tab);
        }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {/* Admin Tabs */}
        {currentUser.role === 'admin' && activeTab === 'admin_dashboard' && (
          <AdminDashboard setActiveTab={setActiveTab} />
        )}
        {currentUser.role === 'admin' && activeTab === 'menu_mgmt' && <MenuManagement />}
        {currentUser.role === 'admin' && activeTab === 'table_mgmt' && <AreaTableManagement />}
        {currentUser.role === 'admin' && activeTab === 'inventory_mgmt' && <InventoryManagement />}
        {currentUser.role === 'admin' && activeTab === 'user_mgmt' && <UserManagement />}
        {currentUser.role === 'admin' && activeTab === 'revenue_report' && <RevenueReport />}

        {/* Staff Tabs */}
        {currentUser.role === 'staff' && activeTab === 'staff_tables' && (
          <TableLayout onOpenOrder={handleOpenOrder} onOpenCheckout={handleOpenCheckout} />
        )}
        {currentUser.role === 'staff' && activeTab === 'staff_orders' && (
          <OrderManagement
            initialTableId={selectedTableForOrder}
            onBackToTables={() => setActiveTab('staff_tables')}
            onGoToCheckout={handleOpenCheckout}
          />
        )}
        {currentUser.role === 'staff' && activeTab === 'staff_reservations' && (
          <ReservationManagement onOpenOrderForTable={handleOpenOrder} />
        )}
        {currentUser.role === 'staff' && activeTab === 'staff_invoices' && (
          <InvoiceManagement
            initialTableId={selectedTableForOrder}
            onBackToTables={() => setActiveTab('staff_tables')}
          />
        )}
        {currentUser.role === 'staff' && activeTab === 'staff_history' && <OrderHistory />}

        {/* Chef Tabs */}
        {currentUser.role === 'chef' &&
          (activeTab === 'chef_dashboard' || activeTab === 'chef_menu' || activeTab === 'chef_inventory') && (
            <ChefDashboard activeTab={activeTab} setActiveTab={setActiveTab} />
          )}
      </main>

      <AIChatbot />
      <ToastStack />
    </div>
  );
};

export default function App() {
  return (
    <RestaurantProvider>
      <MainContent />
    </RestaurantProvider>
  );
}
