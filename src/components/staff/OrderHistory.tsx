import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { Order, Invoice } from '../../types';

export const OrderHistory: React.FC = () => {
  const { orders, invoices } = useRestaurant();
  const [activeSubTab, setActiveSubTab] = useState<'orders' | 'invoices'>('orders');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [detailInvoice, setDetailInvoice] = useState<Invoice | null>(null);

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.tableName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.staffName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDate = !dateFilter || o.createdAt.split('T')[0] === dateFilter;
    return matchesSearch && matchesDate;
  });

  const filteredInvoices = invoices.filter((inv) => {
    const matchesSearch =
      inv.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.orderId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.tableName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDate = !dateFilter || inv.createdAt.split('T')[0] === dateFilter;
    return matchesSearch && matchesDate;
  });

  const getOrderStatusBadge = (status: Order['status']) => {
    switch (status) {
      case 'pending':
        return <span className="px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-700 border border-amber-200">Chờ chế biến</span>;
      case 'cooking':
        return <span className="px-2 py-0.5 rounded text-xs bg-orange-50 text-orange-700 border border-orange-200">Đang chế biến</span>;
      case 'ready':
        return <span className="px-2 py-0.5 rounded text-xs bg-emerald-50 text-emerald-700 border border-emerald-200">Hoàn thành</span>;
      case 'served':
        return <span className="px-2 py-0.5 rounded text-xs bg-blue-50 text-blue-700 border border-blue-200">Đã phục vụ</span>;
      case 'completed':
        return <span className="px-2 py-0.5 rounded text-xs bg-emerald-50 text-emerald-800 border border-emerald-300 font-medium">Đã thanh toán</span>;
      case 'cancelled':
        return <span className="px-2 py-0.5 rounded text-xs bg-red-50 text-red-700 border border-red-200">Đã hủy</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Lịch sử Order & Hóa đơn</h1>
          <p className="text-stone-500 text-sm">Tra cứu danh sách order, chi tiết hóa đơn và các giao dịch đã thanh toán</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSubTab('orders')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeSubTab === 'orders' ? 'bg-amber-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Danh sách Order ({orders.length})
          </button>
          <button
            onClick={() => setActiveSubTab('invoices')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeSubTab === 'invoices' ? 'bg-amber-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Hóa đơn đã thanh toán ({invoices.length})
          </button>
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Tìm mã order, mã HĐ, tên bàn, nhân viên..."
          className="w-full sm:w-80 bg-stone-50 border border-stone-300 rounded-xl px-4 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-amber-600 focus:bg-white"
        />
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-stone-500">Lọc theo ngày:</span>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
          />
          {dateFilter && (
            <button
              onClick={() => setDateFilter('')}
              className="px-2.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs text-stone-700"
            >
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {activeSubTab === 'orders' ? (
        <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
                <th className="p-4">Mã Order</th>
                <th className="p-4">Bàn</th>
                <th className="p-4">Nhân viên</th>
                <th className="p-4">Số món</th>
                <th className="p-4">Tổng tiền</th>
                <th className="p-4">Trạng thái</th>
                <th className="p-4">Thời gian</th>
                <th className="p-4 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-stone-500 text-xs">
                    Không tìm thấy order nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-stone-50 transition">
                    <td className="p-4 font-mono text-xs font-bold text-amber-700">{ord.id}</td>
                    <td className="p-4 font-semibold text-stone-900">{ord.tableName}</td>
                    <td className="p-4 text-stone-600 text-xs">{ord.staffName}</td>
                    <td className="p-4 text-stone-700">{ord.items.length} món</td>
                    <td className="p-4 font-bold text-stone-900">{ord.totalAmount.toLocaleString('vi-VN')} đ</td>
                    <td className="p-4">{getOrderStatusBadge(ord.status)}</td>
                    <td className="p-4 text-stone-500 text-xs">{new Date(ord.createdAt).toLocaleString('vi-VN')}</td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => setDetailOrder(ord)}
                        className="px-3 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition"
                      >
                        Xem chi tiết
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
                <th className="p-4">Mã HĐ</th>
                <th className="p-4">Mã Order</th>
                <th className="p-4">Bàn</th>
                <th className="p-4">Thu ngân</th>
                <th className="p-4">PT Thanh toán</th>
                <th className="p-4">Tổng thanh toán</th>
                <th className="p-4">Thời gian</th>
                <th className="p-4 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-stone-500 text-xs">
                    Không tìm thấy hóa đơn nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-stone-50 transition">
                    <td className="p-4 font-mono text-xs font-bold text-emerald-700">{inv.id}</td>
                    <td className="p-4 font-mono text-xs text-stone-600">{inv.orderId}</td>
                    <td className="p-4 font-semibold text-stone-900">{inv.tableName}</td>
                    <td className="p-4 text-stone-600 text-xs">{inv.staffName}</td>
                    <td className="p-4 text-xs text-stone-700">
                      {inv.paymentMethod === 'cash' ? 'Tiền mặt' : 'Chuyển khoản QR'}
                    </td>
                    <td className="p-4 font-bold text-stone-900">{inv.totalAmount.toLocaleString('vi-VN')} đ</td>
                    <td className="p-4 text-stone-500 text-xs">{new Date(inv.createdAt).toLocaleString('vi-VN')}</td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => setDetailInvoice(inv)}
                        className="px-3 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition"
                      >
                        Xem hóa đơn
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Order Modal */}
      {detailOrder && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-stone-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-stone-900">Chi tiết Order {detailOrder.id}</h2>
                <p className="text-xs text-stone-500">
                  {detailOrder.tableName} &bull; {detailOrder.guestCount} khách &bull; {detailOrder.staffName}
                </p>
              </div>
              {getOrderStatusBadge(detailOrder.status)}
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {detailOrder.items.map((item) => (
                <div key={item.id} className="flex justify-between items-center bg-stone-50 border border-stone-200 p-2.5 rounded-xl text-xs">
                  <div>
                    <div className="font-semibold text-stone-900">
                      {item.menuItemName} x{item.quantity}
                    </div>
                    {item.note && <div className="text-stone-500 italic">Ghi chú: {item.note}</div>}
                  </div>
                  <span className="font-bold text-red-700">{(item.price * item.quantity).toLocaleString('vi-VN')} đ</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-stone-200 font-bold text-stone-900">
              <span>Tổng cộng:</span>
              <span className="text-lg text-red-700">{detailOrder.totalAmount.toLocaleString('vi-VN')} đ</span>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setDetailOrder(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-medium"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Invoice Modal */}
      {detailInvoice && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h2 className="text-xl font-bold text-stone-900">Chi tiết Hóa đơn {detailInvoice.id}</h2>
            <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-2 text-sm font-mono">
              <div className="flex justify-between">
                <span className="text-stone-500">Mã Order:</span>
                <span className="text-stone-900">{detailInvoice.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Bàn:</span>
                <span className="text-stone-900 font-bold">{detailInvoice.tableName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Thu ngân:</span>
                <span className="text-stone-900">{detailInvoice.staffName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Tạm tính:</span>
                <span className="text-stone-900">{detailInvoice.subTotal.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-700">Giảm giá:</span>
                <span className="text-amber-700">-{detailInvoice.discountAmount.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">VAT (10%):</span>
                <span className="text-stone-900">+{detailInvoice.tax.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-bold">
                <span className="text-stone-900">Tổng thanh toán:</span>
                <span className="text-emerald-700">{detailInvoice.totalAmount.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between text-xs text-stone-600">
                <span>Tiền khách đưa:</span>
                <span>{detailInvoice.customerPaid.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between text-xs text-emerald-700 font-semibold">
                <span>Tiền thừa:</span>
                <span>{detailInvoice.changeAmount.toLocaleString('vi-VN')} đ</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium"
              >
                In hóa đơn
              </button>
              <button
                onClick={() => setDetailInvoice(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-medium"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
