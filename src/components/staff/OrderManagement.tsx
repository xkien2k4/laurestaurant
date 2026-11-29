import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MenuItem } from '../../types';
import { getComboComponents } from '../../utils/comboUtils';
import { formatHoldStartTime, getEffectiveTableInfo } from '../../utils/tableAvailability';

interface OrderManagementProps {
  initialTableId?: string;
  onBackToTables: () => void;
  onGoToCheckout?: (tableId: string) => void;
}

export const OrderManagement: React.FC<OrderManagementProps> = ({
  initialTableId,
  onBackToTables,
  onGoToCheckout,
}) => {
  const {
    tables,
    categories,
    menuItems,
    orders,
    reservations,
    nowMs,
    createOrder,
    addItemsToOrder,
    updateOrderGuestCount,
    updateOrderItemStatus,
    updateOrderItemQuantity,
    removeOrderItem,
    cancelOrder,
    notify,
    currentUser,
  } = useRestaurant();

  const [selectedTableId, setSelectedTableId] = useState<string>(initialTableId || tables[0]?.id || '');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [guestCount, setGuestCount] = useState<number>(4);
  const [note, setNote] = useState('');
  const [orderError, setOrderError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState('');
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const [cartItems, setCartItems] = useState<{ [menuItemId: string]: { quantity: number; note: string } }>({});
  const [comboModalItem, setComboModalItem] = useState<MenuItem | null>(null);
  const [comboModalReadOnly, setComboModalReadOnly] = useState(false);
  const [comboModalQty, setComboModalQty] = useState(1);
  const [comboModalNote, setComboModalNote] = useState('');
  const [showUnservedCheckoutWarning, setShowUnservedCheckoutWarning] = useState(false);

  useEffect(() => {
    if (initialTableId) {
      setSelectedTableId(initialTableId);
    } else if (!tables.some((t) => t.id === selectedTableId) && tables.length > 0) {
      setSelectedTableId(tables[0].id);
    }
  }, [initialTableId, tables, selectedTableId]);

  const activeOrder = orders.find(
    (o) => o.tableId === selectedTableId && o.status !== 'completed' && o.status !== 'cancelled'
  );

  useEffect(() => {
    if (activeOrder) {
      setGuestCount(activeOrder.guestCount || 2);
    }
  }, [activeOrder?.id]);

  const visibleCategories = categories.filter((c) => !c.isHidden);
  const visibleCatIds = new Set(visibleCategories.map((c) => c.id));

  const filteredMenuItems = menuItems.filter((m) => {
    if (!visibleCatIds.has(m.categoryId)) return false;
    const matchesCat = selectedCategory === 'all' || m.categoryId === selectedCategory;
    const matchesSearch = m.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch && m.isAvailable;
  });

  const handleAddToCart = (itemId: string, qty: number = 1, customNote: string = '') => {
    setOrderError('');
    const current = cartItems[itemId]?.quantity || 0;
    const existingNote = cartItems[itemId]?.note || '';
    const mergedNote = customNote.trim()
      ? existingNote
        ? `${existingNote}; ${customNote.trim()}`
        : customNote.trim()
      : existingNote;
    setCartItems({
      ...cartItems,
      [itemId]: { quantity: current + qty, note: mergedNote },
    });
  };

  const handleOpenComboModal = (item: MenuItem, readOnly: boolean = false) => {
    setComboModalItem(item);
    setComboModalReadOnly(readOnly);
    setComboModalQty(1);
    setComboModalNote('');
  };

  const handleConfirmAddCombo = () => {
    if (!comboModalItem) return;
    handleAddToCart(comboModalItem.id, comboModalQty, comboModalNote);
    setComboModalItem(null);
  };

  const handleUpdateCartQty = (itemId: string, delta: number) => {
    const current = cartItems[itemId]?.quantity || 0;
    const newQty = current + delta;
    if (newQty <= 0) {
      const copy = { ...cartItems };
      delete copy[itemId];
      setCartItems(copy);
    } else {
      setCartItems({
        ...cartItems,
        [itemId]: { ...cartItems[itemId], quantity: newQty },
      });
    }
  };

  const handleUpdateCartNote = (itemId: string, itemNote: string) => {
    setCartItems({
      ...cartItems,
      [itemId]: { ...cartItems[itemId], note: itemNote },
    });
  };

  const handleSubmitOrder = () => {
    setOrderError('');
    setOrderSuccess('');
    const itemsData = Object.entries(cartItems).map(([menuItemId, data]) => ({
      menuItemId,
      quantity: data.quantity,
      note: data.note,
    }));

    // Validation per Diagram 2.5.3: Order hợp lệ? -> Không -> Báo lỗi, yêu cầu chọn lại món
    if (itemsData.length === 0) {
      setOrderError('Order không hợp lệ! Vui lòng chọn ít nhất một món ăn, đồ uống hoặc combo trước khi gửi bếp.');
      return;
    }

    if (activeOrder) {
      const res = addItemsToOrder(activeOrder.id, itemsData, note);
      if (res.success) {
        setOrderSuccess(`Đã gửi thêm món vào Order ${activeOrder.id} tới màn hình Bếp!`);
        setCartItems({});
        setNote('');
      } else {
        setOrderError(res.message);
      }
    } else {
      const res = createOrder(
        selectedTableId,
        currentUser?.fullName || 'Nhân viên',
        guestCount,
        itemsData,
        note
      );
      if (res.success && res.order) {
        setOrderSuccess(`Hệ thống đã tạo mã Order ${res.order.id} và gửi dữ liệu tới màn hình Bếp!`);
        setCartItems({});
        setNote('');
      } else {
        setOrderError(res.message);
      }
    }
  };

  const table = tables.find((t) => t.id === selectedTableId);
  const selectedTableInfo = table ? getEffectiveTableInfo(table, orders, reservations, nowMs) : undefined;

  const getItemStatusLabel = (status: string) => {
    switch (status) {
      case 'pending':
        return { text: 'Chờ chế biến', cls: 'text-stone-700 bg-stone-100 border border-stone-200' };
      case 'cooking':
        return { text: 'Đang chế biến', cls: 'text-orange-700 bg-orange-50 border border-orange-200' };
      case 'ready':
        return { text: 'Hoàn tất (Chờ bưng ra)', cls: 'text-emerald-700 bg-emerald-50 border border-emerald-300 font-bold' };
      case 'served':
        return { text: 'Đã lên món', cls: 'text-blue-700 bg-blue-50 border border-blue-200' };
      default:
        return { text: status, cls: 'text-stone-600 bg-stone-100' };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToTables}
            className="px-3 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold transition border border-stone-300 shadow-sm"
          >
            &larr; Sơ đồ bàn
          </button>
          <div>
            <h1 className="text-2xl font-bold text-stone-900">Lập &amp; Quản lý Order</h1>
            <p className="text-stone-500 text-sm">Chọn món, combo, gửi bếp và xác nhận lên món cho khách</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-stone-500">Chọn bàn:</span>
          <select
            value={selectedTableId}
            onChange={(e) => {
              setSelectedTableId(e.target.value);
              setOrderError('');
              setOrderSuccess('');
            }}
            className="bg-white border border-stone-300 rounded-xl px-4 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 font-semibold shadow-sm"
          >
            {tables.map((t) => {
              const tInfo = getEffectiveTableInfo(t, orders, reservations, nowMs);
              const label =
                tInfo.effectiveStatus === 'occupied'
                  ? 'Có khách'
                  : tInfo.effectiveStatus === 'reserved'
                  ? `Đang giữ chỗ (${tInfo.holdingReservation?.reservation.time || ''})`
                  : tInfo.nextUpcomingReservation
                  ? `Trống - Đặt lúc ${tInfo.nextUpcomingReservation.reservation.time}`
                  : 'Trống';
              return (
                <option key={t.id} value={t.id}>
                  {t.name} ({label})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Menu Items selection (2 columns) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-stone-200 p-4 rounded-2xl shadow-sm">
            <div className="w-full sm:w-64">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm món lẩu, combo..."
                className="w-full bg-stone-50 border border-stone-300 rounded-xl px-4 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  selectedCategory === 'all' ? 'bg-amber-600 text-white shadow-sm' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                Tất cả
              </button>
              {visibleCategories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                    selectedCategory === c.id ? 'bg-amber-600 text-white shadow-sm' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {filteredMenuItems.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center text-stone-500 text-sm">
              Không có món ăn phù hợp hoặc các món trong mục này đang tạm hết.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {filteredMenuItems.map((item) => {
                const inCartQty = cartItems[item.id]?.quantity || 0;
                const comboParts = item.isCombo ? getComboComponents(item) : [];
                return (
                  <div
                    key={item.id}
                    onClick={() => (item.isCombo ? handleOpenComboModal(item, false) : handleAddToCart(item.id))}
                    className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-col justify-between cursor-pointer hover:border-amber-500 hover:shadow-md transition group relative overflow-hidden"
                  >
                    {inCartQty > 0 && (
                      <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-amber-600 text-white font-bold text-xs shadow-md z-10">
                        +{inCartQty}
                      </div>
                    )}
                    <div>
                      <div className="h-28 w-full rounded-xl overflow-hidden bg-stone-100 mb-3 relative">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs">
                            Món ăn
                          </div>
                        )}
                        {item.isCombo && (
                          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold">
                            COMBO ({comboParts.length} món)
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-stone-900 text-sm mb-1.5 group-hover:text-amber-700 transition">
                        {item.name}
                      </h3>
                      {item.isCombo && comboParts.length > 0 ? (
                        <div className="mb-2 rounded-xl bg-amber-50/70 border border-amber-200/80 p-2.5 space-y-1">
                          <div className="text-[10px] font-bold text-amber-900 uppercase tracking-wide">
                            Combo gồm có:
                          </div>
                          <ul className="space-y-0.5 text-[11px] text-stone-700">
                            {comboParts.map((part, idx) => (
                              <li key={idx} className="flex items-start justify-between gap-2">
                                <span className="leading-snug">&bull; {part.name}</span>
                                <span className="text-[10px] font-bold text-amber-800 whitespace-nowrap shrink-0">
                                  {part.quantity}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <p className="text-stone-500 text-[11px] line-clamp-2 mb-2">{item.description}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-stone-200">
                      <span className="text-sm font-extrabold text-red-700">
                        {item.price.toLocaleString('vi-VN')} đ
                      </span>
                      <span className="text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded font-medium">
                        {item.isCombo ? 'Bấm xem món' : item.unit}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Current Order & Cart (1 column) */}
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h2 className="font-bold text-stone-900 text-base">
                  {activeOrder ? `Order ${activeOrder.id}` : 'Tạo Order mới'}
                </h2>
                <p className="text-xs text-amber-700 font-semibold">{table?.name || 'Bàn ăn'}</p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                {activeOrder ? 'Đang phục vụ' : 'Chưa gửi bếp'}
              </span>
            </div>

            {/* Guest Count Input (Diagram 2.5.3) */}
            <div className="flex items-center justify-between bg-stone-50 px-3 py-2 rounded-xl border border-stone-200">
              <span className="text-xs font-medium text-stone-700">Số lượng khách:</span>
              <input
                type="number"
                value={guestCount}
                min={1}
                max={30}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value));
                  setGuestCount(val);
                  if (activeOrder) updateOrderGuestCount(activeOrder.id, val);
                }}
                className="w-20 bg-white border border-stone-300 rounded-lg px-2 py-1 text-sm font-bold text-stone-900 text-center focus:outline-none focus:border-amber-600"
              />
            </div>

            {selectedTableInfo?.effectiveStatus === 'reserved' && selectedTableInfo.holdingReservation && (
              <div className="p-3 rounded-xl bg-yellow-50 border border-yellow-300 text-yellow-900 text-xs">
                <strong>Bàn đang giữ chỗ:</strong> Khách &ldquo;{selectedTableInfo.holdingReservation.reservation.customerName}&rdquo; đặt lúc{' '}
                <strong>{selectedTableInfo.holdingReservation.reservation.time}</strong>. Vui lòng bấm &ldquo;Nhận bàn&rdquo; ở Sơ đồ bàn hoặc chọn bàn trống khác.
              </div>
            )}

            {selectedTableInfo?.effectiveStatus !== 'reserved' && selectedTableInfo?.nextUpcomingReservation && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <strong>Lưu ý lịch đặt:</strong> Bàn có lịch đặt lúc{' '}
                <strong>{selectedTableInfo.nextUpcomingReservation.reservation.time}</strong> (giữ chỗ từ{' '}
                <strong>{formatHoldStartTime(selectedTableInfo.nextUpcomingReservation.holdStartMs)}</strong>). Trước giờ giữ chỗ vẫn phục vụ bình thường.
              </div>
            )}

            {orderError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {orderError}
              </div>
            )}

            {orderSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
                {orderSuccess}
              </div>
            )}

            {/* Existing Active Order Items */}
            {activeOrder && activeOrder.items.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-stone-500 uppercase tracking-wider">
                  Món đã gửi bếp ({activeOrder.items.length}):
                </p>
                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {activeOrder.items.map((oi) => {
                    const st = getItemStatusLabel(oi.status);
                    const matchedMenu = menuItems.find((m) => m.id === oi.menuItemId);
                    return (
                      <div
                        key={oi.id}
                        className="bg-stone-50 p-2.5 rounded-xl text-xs border border-stone-200 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-stone-900 flex flex-wrap items-center gap-1.5">
                              <span>{oi.menuItemName}</span>
                              {matchedMenu?.isCombo && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenComboModal(matchedMenu, true)}
                                  className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-800 text-[10px] font-bold transition"
                                >
                                  Chi tiết combo
                                </button>
                              )}
                            </div>
                            {matchedMenu?.isCombo && (
                              <ul className="mt-1 space-y-0.5 text-[10px] text-stone-600 pl-2 border-l-2 border-amber-300">
                                {getComboComponents(matchedMenu).map((part, idx) => (
                                  <li key={idx}>
                                    &bull; {part.quantity} {part.name}
                                  </li>
                                ))}
                              </ul>
                            )}
                            {oi.note && <div className="text-[10px] text-stone-500 italic mt-0.5">Ghi chú: {oi.note}</div>}
                          </div>
                          <span className="font-bold text-stone-900 whitespace-nowrap">
                            {(oi.price * oi.quantity).toLocaleString('vi-VN')} đ
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] ${st.cls}`}>{st.text}</span>
                          <div className="flex items-center gap-1.5">
                            {oi.status === 'ready' && (
                              <button
                                onClick={() => updateOrderItemStatus(activeOrder.id, oi.id, 'served')}
                                className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold transition"
                              >
                                Đã lên món
                              </button>
                            )}
                            {oi.status === 'pending' && (
                              <>
                                <button
                                  onClick={() => updateOrderItemQuantity(activeOrder.id, oi.id, oi.quantity - 1)}
                                  className="px-1.5 py-0.5 rounded bg-stone-200 hover:bg-stone-300 text-stone-800"
                                >
                                  -
                                </button>
                                <span className="font-bold text-stone-900 px-1">{oi.quantity}</span>
                                <button
                                  onClick={() => updateOrderItemQuantity(activeOrder.id, oi.id, oi.quantity + 1)}
                                  className="px-1.5 py-0.5 rounded bg-stone-200 hover:bg-stone-300 text-stone-800"
                                >
                                  +
                                </button>
                                <button
                                  onClick={() => removeOrderItem(activeOrder.id, oi.id)}
                                  className="px-2 py-0.5 rounded bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 border border-stone-200"
                                >
                                  Xóa
                                </button>
                              </>
                            )}
                            {oi.status !== 'pending' && (
                              <span className="text-stone-500 font-semibold">SL: {oi.quantity}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* New Cart Items */}
            {Object.keys(cartItems).length > 0 && (
              <div className="space-y-2 pt-2 border-t border-stone-200">
                <p className="text-xs font-medium text-amber-700 uppercase tracking-wider">Món mới chọn (Chưa gửi bếp):</p>
                <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                  {Object.entries(cartItems).map(([menuItemId, data]) => {
                    const mi = menuItems.find((m) => m.id === menuItemId);
                    if (!mi) return null;
                    return (
                      <div key={menuItemId} className="bg-amber-50/70 border border-amber-200 p-2.5 rounded-xl text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold text-stone-900 flex flex-wrap items-center gap-1.5">
                              <span>{mi.name}</span>
                              {mi.isCombo && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenComboModal(mi, true)}
                                  className="px-1.5 py-0.5 rounded bg-amber-200/80 hover:bg-amber-300 text-amber-900 text-[10px] font-bold transition"
                                >
                                  Chi tiết combo
                                </button>
                              )}
                            </div>
                            {mi.isCombo && (
                              <ul className="mt-1 space-y-0.5 text-[10px] text-stone-700 pl-2 border-l-2 border-amber-400">
                                {getComboComponents(mi).map((part, idx) => (
                                  <li key={idx}>
                                    &bull; {part.quantity} {part.name}
                                  </li>
                                ))}
                              </ul>
                            )}
                            <div className="text-[10px] text-amber-700 font-medium mt-0.5">
                              {(mi.price * data.quantity).toLocaleString('vi-VN')} đ
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleUpdateCartQty(menuItemId, -1)}
                              className="w-6 h-6 rounded bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold"
                            >
                              -
                            </button>
                            <span className="font-bold text-stone-900 w-5 text-center">{data.quantity}</span>
                            <button
                              onClick={() => handleUpdateCartQty(menuItemId, 1)}
                              className="w-6 h-6 rounded bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold"
                            >
                              +
                            </button>
                          </div>
                        </div>
                        <input
                          type="text"
                          value={data.note}
                          onChange={(e) => handleUpdateCartNote(menuItemId, e.target.value)}
                          placeholder="Ghi chú món (ít cay, không hành...)"
                          className="w-full bg-white border border-stone-300 rounded-lg px-2 py-1 text-[11px] text-stone-900 focus:outline-none focus:border-amber-600"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Ghi chú chung cho bếp / Order</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ví dụ: Nước lẩu đậm đà, ra món nhanh..."
                className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
              />
            </div>

            <div className="pt-3 border-t border-stone-200 flex items-center justify-between font-bold text-stone-900">
              <span>Tổng cộng tạm tính:</span>
              <span className="text-lg text-red-700">
                {(
                  (activeOrder ? activeOrder.totalAmount : 0) +
                  Object.entries(cartItems).reduce((sum, [id, data]) => {
                    const mi = menuItems.find((m) => m.id === id);
                    return sum + (mi ? mi.price * data.quantity : 0);
                  }, 0)
                ).toLocaleString('vi-VN')}{' '}
                đ
              </span>
            </div>

            <button
              onClick={handleSubmitOrder}
              className="w-full bg-gradient-to-r from-amber-600 to-red-700 hover:from-amber-500 hover:to-red-600 text-white font-semibold py-3 rounded-xl shadow-sm transition text-sm"
            >
              Gửi bếp
            </button>

            {activeOrder && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {onGoToCheckout && activeOrder.items.length > 0 && (
                  <button
                    onClick={() => {
                      const unserved = activeOrder.items.filter((it) => it.status !== 'served');
                      if (unserved.length > 0) {
                        notify(
                          `Cảnh báo: ${activeOrder.tableName} vẫn còn ${unserved.length} món chưa lên đủ cho khách!`,
                          'error'
                        );
                        setShowUnservedCheckoutWarning(true);
                        return;
                      }
                      onGoToCheckout(selectedTableId);
                    }}
                    className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                  >
                    Thanh toán bàn
                  </button>
                )}
                <button
                  onClick={() => setShowCancelConfirm(true)}
                  className={`py-2 rounded-xl bg-stone-100 hover:bg-red-50 text-stone-700 hover:text-red-700 text-xs font-semibold transition border border-stone-300 ${
                    !onGoToCheckout || activeOrder.items.length === 0 ? 'col-span-2' : ''
                  }`}
                >
                  Hủy Order
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Combo Detail Modal for Staff */}
      {comboModalItem && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            {comboModalItem.image && (
              <div className="h-40 w-full relative overflow-hidden bg-stone-100">
                <img
                  src={comboModalItem.image}
                  alt={comboModalItem.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-amber-600 text-white text-xs font-bold shadow">
                  COMBO LẨU
                </span>
              </div>
            )}
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-stone-900">{comboModalItem.name}</h2>
                  <p className="text-xs text-stone-500 mt-1">{comboModalItem.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-extrabold text-red-700">
                    {comboModalItem.price.toLocaleString('vi-VN')} đ
                  </div>
                  <div className="text-[11px] text-stone-500">/ {comboModalItem.unit}</div>
                </div>
              </div>

              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                    Danh sách các món trong Combo (Tư vấn cho khách)
                  </h3>
                  <span className="text-[11px] font-semibold text-amber-800">
                    {getComboComponents(comboModalItem).length} món
                  </span>
                </div>
                <div className="space-y-2">
                  {getComboComponents(comboModalItem).map((part, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 bg-white border border-amber-200/80 rounded-lg px-3 py-2 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-semibold text-stone-900">{part.name}</div>
                          {part.note && <div className="text-[11px] text-stone-500">{part.note}</div>}
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-800 text-xs font-bold whitespace-nowrap">
                        {part.quantity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {!comboModalReadOnly && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
                    <span className="text-xs font-medium text-stone-700">Số lượng Combo muốn gọi:</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setComboModalQty((q) => Math.max(1, q - 1))}
                        className="w-7 h-7 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-bold text-stone-900 text-sm">{comboModalQty}</span>
                      <button
                        type="button"
                        onClick={() => setComboModalQty((q) => q + 1)}
                        className="w-7 h-7 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Ghi chú riêng cho Combo (nếu khách yêu cầu)
                    </label>
                    <input
                      type="text"
                      value={comboModalNote}
                      onChange={(e) => setComboModalNote(e.target.value)}
                      placeholder="Ví dụ: Nước lẩu ít cay, không hành..."
                      className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setComboModalItem(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-medium transition"
                >
                  Đóng
                </button>
                {!comboModalReadOnly && (
                  <button
                    type="button"
                    onClick={handleConfirmAddCombo}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-red-700 hover:from-amber-500 hover:to-red-600 text-white text-sm font-semibold shadow-sm transition"
                  >
                    Thêm vào Order ({(comboModalItem.price * comboModalQty).toLocaleString('vi-VN')} đ)
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Order Confirmation Modal */}
      {showCancelConfirm && activeOrder && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-stone-900">Xác nhận hủy Order</h2>
            <p className="text-sm text-stone-600">
              Bạn có chắc chắn muốn hủy Order <span className="font-bold text-stone-900">{activeOrder.id}</span> của{' '}
              <span className="font-bold text-stone-900">{activeOrder.tableName}</span>? Bàn sẽ trở về trạng thái Trống.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setShowCancelConfirm(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium"
              >
                Không
              </button>
              <button
                onClick={() => {
                  cancelOrder(activeOrder.id);
                  setShowCancelConfirm(false);
                }}
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-sm font-semibold"
              >
                Xác nhận hủy
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Unserved Items Checkout Warning Modal */}
      {showUnservedCheckoutWarning && activeOrder && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-red-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold">
                Cảnh báo chưa lên đủ món
              </span>
              <h2 className="text-xl font-bold text-stone-900">
                {activeOrder.tableName} chưa lên đủ món!
              </h2>
              <p className="text-xs text-stone-600">
                Vẫn còn món đang chờ chế biến, đang nấu hoặc chờ phục vụ bưng ra bàn:
              </p>
            </div>
            <div className="max-h-52 overflow-y-auto space-y-2 bg-amber-50/70 border border-amber-200 rounded-xl p-3">
              {activeOrder.items
                .filter((it) => it.status !== 'served')
                .map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 text-xs bg-white p-2 rounded-lg border border-amber-200/80"
                  >
                    <span className="font-semibold text-stone-900">
                      {it.menuItemName} x{it.quantity}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold text-[11px] whitespace-nowrap">
                      {it.status === 'pending'
                        ? 'Chờ chế biến'
                        : it.status === 'cooking'
                        ? 'Đang chế biến'
                        : 'Chờ bưng ra'}
                    </span>
                  </div>
                ))}
            </div>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-200">
              <button
                type="button"
                onClick={() => setShowUnservedCheckoutWarning(false)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition"
              >
                Quay lại lên món
              </button>
              {onGoToCheckout && (
                <button
                  type="button"
                  onClick={() => {
                    setShowUnservedCheckoutWarning(false);
                    onGoToCheckout(selectedTableId);
                  }}
                  className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-xs font-semibold transition"
                >
                  Vẫn chuyển thanh toán
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
