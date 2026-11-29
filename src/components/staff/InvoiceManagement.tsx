import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { PaymentMethod, Invoice } from '../../types';

interface InvoiceManagementProps {
  initialTableId?: string;
  onBackToTables: () => void;
}

export const InvoiceManagement: React.FC<InvoiceManagementProps> = ({ initialTableId, onBackToTables }) => {
  const { orders, checkoutOrder, notify, currentUser } = useRestaurant();

  const activeOrders = orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled');

  const [selectedOrderId, setSelectedOrderId] = useState<string>(() => {
    if (initialTableId) {
      const found = activeOrders.find((o) => o.tableId === initialTableId);
      if (found) return found.id;
    }
    return activeOrders[0]?.id || '';
  });

  useEffect(() => {
    if (initialTableId) {
      const found = activeOrders.find((o) => o.tableId === initialTableId);
      if (found) {
        setSelectedOrderId(found.id);
        return;
      }
    }
    if (!activeOrders.some((o) => o.id === selectedOrderId) && activeOrders.length > 0 && !successInvoice) {
      setSelectedOrderId(activeOrders[0].id);
    }
  }, [initialTableId, activeOrders.length, selectedOrderId]);

  const [hasDiscount, setHasDiscount] = useState<boolean>(false);
  const [discountType, setDiscountType] = useState<'percent' | 'amount'>('percent');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [customerPaid, setCustomerPaid] = useState<number>(0);

  const [showPreCheckModal, setShowPreCheckModal] = useState(false);
  const [showConfirmPaymentModal, setShowConfirmPaymentModal] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [successInvoice, setSuccessInvoice] = useState<Invoice | null>(null);

  const selectedOrder = activeOrders.find((o) => o.id === selectedOrderId);
  const unservedItems = selectedOrder ? selectedOrder.items.filter((it) => it.status !== 'served') : [];

  const getItemServingLabel = (status: string) => {
    switch (status) {
      case 'pending':
        return { text: 'Chờ chế biến', cls: 'bg-stone-100 text-stone-700 border-stone-300' };
      case 'cooking':
        return { text: 'Đang chế biến', cls: 'bg-orange-50 text-orange-700 border-orange-300' };
      case 'ready':
        return { text: 'Chờ bưng ra', cls: 'bg-amber-50 text-amber-800 border-amber-300' };
      case 'served':
        return { text: 'Đã lên món', cls: 'bg-emerald-50 text-emerald-700 border-emerald-300' };
      default:
        return { text: status, cls: 'bg-stone-100 text-stone-700 border-stone-300' };
    }
  };

  const subTotal = selectedOrder ? selectedOrder.totalAmount : 0;
  const activeDiscountVal = hasDiscount ? discountValue : 0;
  const discountAmount =
    discountType === 'percent'
      ? Math.round((subTotal * Math.min(100, Math.max(0, activeDiscountVal))) / 100)
      : Math.min(subTotal, Math.max(0, activeDiscountVal));

  const afterDiscount = Math.max(0, subTotal - discountAmount);
  const tax = Math.round(afterDiscount * 0.1);
  const finalTotal = afterDiscount + tax;

  useEffect(() => {
    if (selectedOrder) {
      setCustomerPaid(finalTotal);
      setPaymentError('');
    }
  }, [selectedOrderId, finalTotal]);

  const changeAmount = paymentMethod === 'cash' ? Math.max(0, customerPaid - finalTotal) : 0;
  const cashShortage = paymentMethod === 'cash' && customerPaid < finalTotal;

  const handleOpenConfirmPayment = () => {
    setPaymentError('');
    if (!selectedOrder) return;
    if (selectedOrder.items.length === 0) {
      setPaymentError('Order chưa có món ăn nào để lập hóa đơn.');
      return;
    }
    if (paymentMethod === 'cash' && customerPaid < finalTotal) {
      setPaymentError('Số tiền khách đưa chưa đủ để thanh toán!');
      return;
    }
    if (unservedItems.length > 0) {
      notify(
        `Cảnh báo: ${selectedOrder.tableName} vẫn còn ${unservedItems.length} món chưa lên đủ cho khách!`,
        'error'
      );
    }
    setShowConfirmPaymentModal(true);
  };

  const handleConfirmCheckout = () => {
    if (!selectedOrder) return;
    const res = checkoutOrder(
      selectedOrder.id,
      paymentMethod,
      discountType,
      activeDiscountVal,
      customerPaid,
      currentUser?.fullName || 'Thu ngân'
    );
    if (res.success && res.invoice) {
      setShowConfirmPaymentModal(false);
      setSuccessInvoice(res.invoice);
    } else {
      setShowConfirmPaymentModal(false);
      setPaymentError(res.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Lập hóa đơn & Thanh toán đóng bàn</h1>
          <p className="text-stone-500 text-sm">
            Kiểm tra phiếu tạm tính (Pre-check bill), áp dụng chiết khấu, tính tiền thừa và giải phóng bàn
          </p>
        </div>
      </div>

      {successInvoice ? (
        <div className="bg-white border border-emerald-300 rounded-2xl p-8 shadow-lg max-w-xl mx-auto text-center space-y-6">
          <div className="inline-block px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-300 text-xs font-bold uppercase tracking-wider">
            Đã thanh toán (PAID) &bull; Bàn đã trống
          </div>
          <div>
            <h2 className="text-2xl font-bold text-stone-900">Thanh toán thành công!</h2>
            <p className="text-stone-500 text-sm mt-1">
              Hóa đơn <span className="font-mono font-bold text-stone-900">{successInvoice.id}</span> đã được lưu và Order{' '}
              <span className="font-mono">{successInvoice.orderId}</span> đã kết thúc.
            </p>
          </div>

          <div className="bg-stone-50 p-4 rounded-xl text-left space-y-2 text-sm border border-stone-200 font-mono">
            <div className="flex justify-between">
              <span className="text-stone-500">Bàn:</span>
              <span className="text-stone-900 font-bold">{successInvoice.tableName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Thu ngân:</span>
              <span className="text-stone-900">{successInvoice.staffName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Tạm tính:</span>
              <span className="text-stone-900">{successInvoice.subTotal.toLocaleString('vi-VN')} đ</span>
            </div>
            {successInvoice.discountAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-amber-700">Giảm giá:</span>
                <span className="text-amber-700">-{successInvoice.discountAmount.toLocaleString('vi-VN')} đ</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-stone-500">Thuế VAT (10%):</span>
              <span className="text-stone-900">+{successInvoice.tax.toLocaleString('vi-VN')} đ</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Phương thức:</span>
              <span className="text-amber-700 font-semibold uppercase">
                {successInvoice.paymentMethod === 'cash' ? 'Tiền mặt' : 'Chuyển khoản QR (MB Bank)'}
              </span>
            </div>
            <div className="border-t border-stone-200 pt-2 flex justify-between text-base font-bold">
              <span className="text-stone-900">Tổng thanh toán:</span>
              <span className="text-emerald-700">{successInvoice.totalAmount.toLocaleString('vi-VN')} đ</span>
            </div>
            <div className="flex justify-between text-xs text-stone-600">
              <span>Tiền khách đưa:</span>
              <span>{successInvoice.customerPaid.toLocaleString('vi-VN')} đ</span>
            </div>
            <div className="flex justify-between text-xs text-emerald-700 font-bold">
              <span>Tiền thừa trả lại:</span>
              <span>{successInvoice.changeAmount.toLocaleString('vi-VN')} đ</span>
            </div>
          </div>

          <div className="flex gap-3 justify-center">
            <button
              onClick={() => window.print()}
              className="bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 px-5 py-2.5 rounded-xl font-medium text-sm transition"
            >
              In hóa đơn chính thức
            </button>
            <button
              onClick={() => {
                setSuccessInvoice(null);
                onBackToTables();
              }}
              className="bg-red-700 hover:bg-red-600 text-white px-5 py-2.5 rounded-xl font-medium text-sm transition shadow-sm"
            >
              Quay lại sơ đồ bàn
            </button>
          </div>
        </div>
      ) : activeOrders.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center space-y-4 shadow-sm">
          <h2 className="text-xl font-bold text-stone-900">Không có bàn nào đang chờ thanh toán</h2>
          <p className="text-stone-500 text-sm">Tất cả các bàn hiện đang trống hoặc đã hoàn tất thanh toán.</p>
          <button
            onClick={onBackToTables}
            className="bg-red-700 hover:bg-red-600 text-white px-6 py-2.5 rounded-xl font-medium text-sm transition shadow-sm"
          >
            Về sơ đồ bàn ăn
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Active Orders List */}
          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-4 lg:col-span-1">
            <h2 className="font-bold text-stone-900 text-base">Chọn bàn cần thanh toán</h2>
            <div className="space-y-2">
              {activeOrders.map((ord) => (
                <div
                  key={ord.id}
                  onClick={() => setSelectedOrderId(ord.id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition ${
                    selectedOrderId === ord.id
                      ? 'bg-red-50 border-red-400 text-stone-900 shadow-sm'
                      : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold mb-1">
                    <span>
                      {ord.tableName} ({ord.id})
                    </span>
                    <span className="text-red-700">{ord.totalAmount.toLocaleString('vi-VN')} đ</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-stone-500">
                    <span>
                      {ord.staffName} &bull; {ord.guestCount} khách
                    </span>
                    <span>{ord.items.length} món</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Checkout Panel */}
          {selectedOrder && (
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm lg:col-span-2 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-stone-900">
                    Lập hóa đơn: {selectedOrder.tableName} ({selectedOrder.id})
                  </h2>
                  <p className="text-xs text-stone-500">
                    Phục vụ: {selectedOrder.staffName} &bull; Số khách: {selectedOrder.guestCount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPreCheckModal(true)}
                  className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-semibold transition"
                >
                  In phiếu tạm tính (Pre-check bill)
                </button>
              </div>

              {paymentError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  {paymentError}
                </div>
              )}

              {unservedItems.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-1">
                  <div className="font-bold">
                    Thông báo: Bàn này hiện còn {unservedItems.length} món chưa lên đủ cho khách!
                  </div>
                  <div className="text-amber-800">
                    Món chưa lên:{' '}
                    {unservedItems
                      .map((it) => `${it.menuItemName} x${it.quantity} (${getItemServingLabel(it.status).text})`)
                      .join(', ')}
                    .
                  </div>
                </div>
              )}

              {/* Items summary */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-stone-500 uppercase tracking-wider">Danh sách món đã dùng:</p>
                {selectedOrder.items.length === 0 ? (
                  <div className="p-4 rounded-xl bg-stone-50 text-xs text-stone-500 border border-stone-200">
                    Chưa có món ăn nào trong order này.
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {selectedOrder.items.map((i) => {
                      const st = getItemServingLabel(i.status);
                      return (
                        <div key={i.id} className="flex items-center justify-between gap-2 bg-stone-50 border border-stone-200 p-2.5 rounded-xl text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-stone-900">{i.menuItemName}</span>
                            <span className="text-stone-500">
                              ({i.price.toLocaleString('vi-VN')} đ x {i.quantity})
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${st.cls}`}>
                              {st.text}
                            </span>
                          </div>
                          <span className="font-bold text-stone-900 whitespace-nowrap">
                            {(i.price * i.quantity).toLocaleString('vi-VN')} đ
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Promotion / Discount (Diagram 2.5.5) */}
              <div className="pt-3 border-t border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm font-medium text-stone-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasDiscount}
                      onChange={(e) => {
                        setHasDiscount(e.target.checked);
                        if (!e.target.checked) setDiscountValue(0);
                      }}
                      className="rounded border-stone-300"
                    />
                    Áp dụng chương trình khuyến mãi / chiết khấu
                  </label>
                </div>

                {hasDiscount && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-stone-50 p-3 rounded-xl border border-stone-200">
                    <div>
                      <label className="block text-xs text-stone-600 mb-1">Hình thức giảm</label>
                      <select
                        value={discountType}
                        onChange={(e) => {
                          setDiscountType(e.target.value as 'percent' | 'amount');
                          setDiscountValue(0);
                        }}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-2 text-xs text-stone-900"
                      >
                        <option value="percent">Theo phần trăm (%)</option>
                        <option value="amount">Theo số tiền cố định (VNĐ)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-stone-600 mb-1">
                        {discountType === 'percent' ? 'Nhập % chiết khấu' : 'Nhập số tiền giảm (VNĐ)'}
                      </label>
                      <input
                        type="number"
                        value={discountValue}
                        onChange={(e) => setDiscountValue(Math.max(0, Number(e.target.value)))}
                        min={0}
                        max={discountType === 'percent' ? 100 : subTotal}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-2 text-xs text-stone-900 font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Total Calculation breakdown */}
              <div className="bg-stone-50 p-4 rounded-xl space-y-2 text-sm border border-stone-200">
                <div className="flex justify-between text-stone-600">
                  <span>Tiền món (Tạm tính):</span>
                  <span className="font-semibold text-stone-900">{subTotal.toLocaleString('vi-VN')} đ</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-amber-700 font-medium">
                    <span>
                      Giảm giá ({discountType === 'percent' ? `${activeDiscountVal}%` : 'Trực tiếp'}):
                    </span>
                    <span>-{discountAmount.toLocaleString('vi-VN')} đ</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-600">
                  <span>Thuế VAT (10%):</span>
                  <span>+{tax.toLocaleString('vi-VN')} đ</span>
                </div>
                <div className="border-t border-stone-200 pt-2 flex justify-between text-lg font-extrabold text-stone-900">
                  <span>Số tiền thực thu cuối cùng:</span>
                  <span className="text-red-700">{finalTotal.toLocaleString('vi-VN')} đ</span>
                </div>
              </div>

              {/* Payment Method & Customer Cash Input (Diagram 2.5.6) */}
              <div className="space-y-4 pt-2 border-t border-stone-200">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-2">
                    Lựa chọn hình thức thanh toán
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash')}
                      className={`py-2.5 rounded-xl text-xs font-semibold border transition ${
                        paymentMethod === 'cash'
                          ? 'bg-red-700 border-red-700 text-white shadow-sm'
                          : 'bg-stone-50 border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      Tiền mặt
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('transfer')}
                      className={`py-2.5 rounded-xl text-xs font-semibold border transition ${
                        paymentMethod === 'transfer'
                          ? 'bg-red-700 border-red-700 text-white shadow-sm'
                          : 'bg-stone-50 border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      Chuyển khoản QR (MB Bank)
                    </button>
                  </div>
                </div>

                {paymentMethod === 'cash' && (
                  <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                      <div>
                        <label className="block text-xs font-medium text-stone-700 mb-1">
                          Nhập số tiền khách đưa (VNĐ)
                        </label>
                        <input
                          type="number"
                          value={customerPaid}
                          onChange={(e) => setCustomerPaid(Math.max(0, Number(e.target.value)))}
                          step={1000}
                          min={0}
                          className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-base font-bold text-stone-900 focus:outline-none focus:border-emerald-600"
                        />
                      </div>
                      <div className="bg-white p-3 rounded-xl border border-stone-200">
                        <div className="text-xs text-stone-500">Tiền thừa trả lại khách:</div>
                        <div className={`text-xl font-extrabold ${cashShortage ? 'text-red-700' : 'text-emerald-700'}`}>
                          {cashShortage
                            ? `Còn thiếu ${(finalTotal - customerPaid).toLocaleString('vi-VN')} đ`
                            : `${changeAmount.toLocaleString('vi-VN')} đ`}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setCustomerPaid(finalTotal)}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 text-xs text-stone-700 border border-stone-300"
                      >
                        Vừa đủ ({finalTotal.toLocaleString('vi-VN')} đ)
                      </button>
                      {[500000, 1000000, 1500000, 2000000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setCustomerPaid(amt)}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 text-xs text-stone-700 border border-stone-300"
                        >
                          {amt.toLocaleString('vi-VN')} đ
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {paymentMethod === 'transfer' && (
                  <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 flex flex-col sm:flex-row items-center gap-5">
                    <div className="bg-white p-2 rounded-xl shrink-0 shadow-sm border border-stone-200">
                      <img
                        src={`https://img.vietqr.io/image/MB-0379303848-compact2.png?amount=${finalTotal}&addInfo=${encodeURIComponent(
                          selectedOrder.id
                        )}&accountName=${encodeURIComponent('TRAN DUC LUONG')}`}
                        alt="QR Chuyển khoản MB Bank - TRAN DUC LUONG"
                        className="w-48 h-auto rounded-lg object-contain"
                      />
                    </div>
                    <div className="text-xs text-stone-700 space-y-2 w-full">
                      <div className="font-bold text-sm text-stone-900">Mã QR Chuyển khoản VietQR - MB Bank</div>
                      <div className="space-y-1 bg-white p-3 rounded-xl border border-stone-200 font-mono">
                        <div className="flex justify-between gap-2">
                          <span className="text-stone-500">Ngân hàng:</span>
                          <span className="text-stone-900 font-bold">MB Bank (Quân Đội)</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-stone-500">Số tài khoản:</span>
                          <span className="text-red-700 font-bold">0379303848</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-stone-500">Chủ tài khoản:</span>
                          <span className="text-stone-900 font-bold">TRAN DUC LUONG</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-stone-500">Số tiền:</span>
                          <span className="text-emerald-700 font-bold">{finalTotal.toLocaleString('vi-VN')} đ</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-stone-500">Nội dung CK:</span>
                          <span className="text-amber-700 font-bold">{selectedOrder.id}</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-stone-500">
                        Khách hàng quét mã QR bằng ứng dụng ngân hàng để tự động điền đúng số tài khoản, số tiền và nội dung chuyển khoản.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={handleOpenConfirmPayment}
                className="w-full bg-gradient-to-r from-red-700 to-amber-600 hover:from-red-600 hover:to-amber-500 text-white font-semibold py-3 rounded-xl shadow-sm transition text-base"
              >
                Thanh toán & Đóng bàn &rarr;
              </button>
            </div>
          )}
        </div>
      )}

      {/* Pre-check Bill Modal (Diagram 2.5.5) */}
      {showPreCheckModal && selectedOrder && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="text-center border-b border-stone-200 pb-3">
              <div className="text-xs uppercase tracking-widest text-red-700 font-bold">LauRestaurant</div>
              <h2 className="text-xl font-bold text-stone-900 mt-1">PHIẾU TẠM TÍNH (PRE-CHECK BILL)</h2>
              <p className="text-xs text-stone-500">
                {selectedOrder.tableName} &bull; Order {selectedOrder.id} &bull; {new Date().toLocaleString('vi-VN')}
              </p>
            </div>

            <div className="space-y-1.5 text-xs max-h-60 overflow-y-auto">
              {selectedOrder.items.map((item) => (
                <div key={item.id} className="flex justify-between py-1 border-b border-stone-100">
                  <span className="text-stone-700">
                    {item.menuItemName} x{item.quantity}
                  </span>
                  <span className="text-stone-900 font-semibold">
                    {(item.price * item.quantity).toLocaleString('vi-VN')} đ
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 text-xs pt-2 border-t border-stone-200">
              <div className="flex justify-between text-stone-600">
                <span>Tiền món:</span>
                <span>{subTotal.toLocaleString('vi-VN')} đ</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-amber-700 font-medium">
                  <span>Giảm giá:</span>
                  <span>-{discountAmount.toLocaleString('vi-VN')} đ</span>
                </div>
              )}
              <div className="flex justify-between text-stone-600">
                <span>Thuế VAT (10%):</span>
                <span>+{tax.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="flex justify-between text-base font-bold text-stone-900 pt-1">
                <span>Tổng cần thanh toán:</span>
                <span className="text-red-700">{finalTotal.toLocaleString('vi-VN')} đ</span>
              </div>
            </div>

            <p className="text-[11px] text-center text-stone-500 italic">
              Quý khách vui lòng kiểm tra lại các món đã dùng trước khi thu ngân tiến hành thanh toán.
            </p>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setShowPreCheckModal(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium"
              >
                Đóng
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold"
              >
                In phiếu tạm tính
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Payment Modal (Diagram 2.5.6: Xác nhận thanh toán?) */}
      {showConfirmPaymentModal && selectedOrder && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h2 className="text-xl font-bold text-stone-900">
              {unservedItems.length > 0 ? 'Cảnh báo: Bàn chưa lên đủ món!' : 'Xác nhận thanh toán?'}
            </h2>
            <p className="text-sm text-stone-600">
              Hoàn tất thanh toán cho <span className="font-bold text-stone-900">{selectedOrder.tableName}</span> và giải phóng bàn về trạng thái Trống.
            </p>
            {unservedItems.length > 0 && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs space-y-2">
                <div className="font-bold text-red-800">
                  Bàn vẫn còn {unservedItems.length} món chưa lên đủ cho khách:
                </div>
                <ul className="space-y-1 text-red-900">
                  {unservedItems.map((it) => (
                    <li key={it.id} className="flex items-center justify-between gap-2">
                      <span>
                        &bull; {it.menuItemName} x{it.quantity}
                      </span>
                      <span className="font-semibold text-[11px]">{getItemServingLabel(it.status).text}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-red-700">
                  Bạn có chắc chắn muốn thanh toán và đóng bàn ngay bây giờ không?
                </p>
              </div>
            )}
            <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-stone-500">Hình thức:</span>
                <span className="text-stone-900 font-semibold">
                  {paymentMethod === 'cash' ? 'Tiền mặt' : 'Chuyển khoản QR (MB Bank)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Tổng thanh toán:</span>
                <span className="text-red-700 font-bold">{finalTotal.toLocaleString('vi-VN')} đ</span>
              </div>
              {paymentMethod === 'cash' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Tiền khách đưa:</span>
                    <span className="text-stone-900">{customerPaid.toLocaleString('vi-VN')} đ</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Tiền thừa trả lại:</span>
                    <span className="text-emerald-700 font-bold">{changeAmount.toLocaleString('vi-VN')} đ</span>
                  </div>
                </>
              )}
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setShowConfirmPaymentModal(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-xs sm:text-sm font-medium"
              >
                {unservedItems.length > 0 ? 'Quay lại kiểm tra món' : 'Hủy / Quay lại chọn hình thức'}
              </button>
              <button
                onClick={handleConfirmCheckout}
                className={`px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-semibold shadow-sm ${
                  unservedItems.length > 0
                    ? 'bg-red-700 hover:bg-red-600'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {unservedItems.length > 0 ? 'Xác nhận vẫn thanh toán' : 'Xác nhận thanh toán'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
