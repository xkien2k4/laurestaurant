import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { RestaurantTable } from '../../types';
import { formatHoldStartTime, getEffectiveTableInfo } from '../../utils/tableAvailability';

interface TableLayoutProps {
  onOpenOrder: (tableId: string) => void;
  onOpenCheckout: (tableId: string) => void;
}

export const TableLayout: React.FC<TableLayoutProps> = ({ onOpenOrder, onOpenCheckout }) => {
  const {
    areas,
    tables,
    orders,
    reservations,
    nowMs,
    convertReservationToOrder,
    openEmptyTable,
    updateOrderItemStatus,
    notify,
    currentUser,
  } = useRestaurant();

  const visibleAreas = areas.filter((a) => !a.isHidden);
  const [selectedAreaId, setSelectedAreaId] = useState<string>('all');

  // Open Table Modal (Diagram 2.5.3: Nhập số lượng khách -> Chọn bàn trống -> Mở bàn)
  const [openTableModal, setOpenTableModal] = useState<RestaurantTable | null>(null);
  const [guestCountInput, setGuestCountInput] = useState<number>(4);

  // Reserved Table Info Modal
  const [reservedModalTableId, setReservedModalTableId] = useState<string | null>(null);

  // Unserved items checkout warning modal
  const [unservedWarningTableId, setUnservedWarningTableId] = useState<string | null>(null);

  const visibleAreaIds = new Set(visibleAreas.map((a) => a.id));
  const filteredTables = tables.filter(
    (t) => visibleAreaIds.has(t.areaId) && (selectedAreaId === 'all' || t.areaId === selectedAreaId)
  );

  // Ready dishes waiting for Staff to serve (Diagram 2.5.4)
  const readyDishes = orders
    .filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
    .flatMap((o) =>
      o.items
        .filter((it) => it.status === 'ready')
        .map((it) => ({
          orderId: o.id,
          tableName: o.tableName,
          item: it,
        }))
    );

  const handleConfirmOpenTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!openTableModal) return;
    const res = openEmptyTable(openTableModal.id, guestCountInput, currentUser?.fullName || 'Nhân viên');
    const targetId = openTableModal.id;
    setOpenTableModal(null);
    if (res.success) {
      onOpenOrder(targetId);
    }
  };

  const handleReceiveReservation = (reservationId: string) => {
    const res = convertReservationToOrder(reservationId, currentUser?.fullName || 'Nhân viên');
    if (res.success && res.order) {
      setReservedModalTableId(null);
      onOpenOrder(res.order.tableId);
    }
  };

  const handleAttemptCheckout = (tableId: string) => {
    const tableOrder = orders.find(
      (o) => o.tableId === tableId && o.status !== 'completed' && o.status !== 'cancelled'
    );
    if (tableOrder) {
      const unserved = tableOrder.items.filter((it) => it.status !== 'served');
      if (unserved.length > 0) {
        notify(
          `Cảnh báo: ${tableOrder.tableName} vẫn còn ${unserved.length} món chưa lên đủ cho khách!`,
          'error'
        );
        setUnservedWarningTableId(tableId);
        return;
      }
    }
    onOpenCheckout(tableId);
  };

  const warningTableOrder = unservedWarningTableId
    ? orders.find(
        (o) => o.tableId === unservedWarningTableId && o.status !== 'completed' && o.status !== 'cancelled'
      )
    : undefined;
  const warningUnservedItems = warningTableOrder
    ? warningTableOrder.items.filter((it) => it.status !== 'served')
    : [];

  const modalTableInfo = reservedModalTableId
    ? (() => {
        const t = tables.find((tbl) => tbl.id === reservedModalTableId);
        return t ? getEffectiveTableInfo(t, orders, reservations, nowMs) : null;
      })()
    : null;

  const openTableUpcoming = openTableModal
    ? getEffectiveTableInfo(openTableModal, orders, reservations, nowMs).nextUpcomingReservation
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Sơ đồ bàn trực quan nhà hàng</h1>
          <p className="text-stone-500 text-sm">
            Theo dõi trạng thái bàn theo thời gian thực. Bàn có lịch đặt trước sẽ giữ chỗ trước giờ hẹn 60 phút; trước đó vẫn nhận khách bình thường.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedAreaId('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
              selectedAreaId === 'all' ? 'bg-amber-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Tất cả khu vực
          </button>
          {visibleAreas.map((a) => (
            <button
              key={a.id}
              onClick={() => setSelectedAreaId(a.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
                selectedAreaId === a.id ? 'bg-amber-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
              }`}
            >
              {a.name}
            </button>
          ))}
        </div>
      </div>

      {/* Staff Kitchen Ready Notification Banner (Diagram 2.5.4) */}
      {readyDishes.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-emerald-800">
              Thông báo từ Bếp: Có {readyDishes.length} món đã nấu xong — Chờ phục vụ bưng ra bàn
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {readyDishes.map(({ orderId, tableName, item }) => (
              <div
                key={item.id}
                className="flex items-center justify-between bg-white border border-emerald-200 rounded-xl p-3 shadow-sm"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-700">{tableName} ({orderId})</div>
                  <div className="text-sm font-semibold text-stone-900">
                    {item.menuItemName} x{item.quantity}
                  </div>
                </div>
                <button
                  onClick={() => updateOrderItemStatus(orderId, item.id, 'served')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition shrink-0"
                >
                  Đã lên món
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Legend (Diagram 2.5.1) */}
      <div className="flex flex-wrap items-center gap-6 bg-white border border-stone-200 p-4 rounded-2xl shadow-sm">
        <div className="flex items-center gap-2 text-xs text-stone-700">
          <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 inline-block"></span>
          <span>Xanh: Bàn trống (Có thể mở bàn &amp; lập order, kể cả khi chưa tới mốc giữ chỗ 60 phút)</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-stone-700">
          <span className="w-3.5 h-3.5 rounded-full bg-red-500 inline-block"></span>
          <span>Đỏ: Đang có khách (Xem order / Thanh toán)</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-stone-700">
          <span className="w-3.5 h-3.5 rounded-full bg-yellow-400 inline-block"></span>
          <span>Vàng: Đang giữ bàn (Trong vòng 60 phút trước giờ khách đặt)</span>
        </div>
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {filteredTables.map((table) => {
          const area = areas.find((a) => a.id === table.areaId);
          const info = getEffectiveTableInfo(table, orders, reservations, nowMs);
          const { effectiveStatus, activeOrder, holdingReservation, nextUpcomingReservation, hasWalkInConflict } = info;
          const displayReservation = holdingReservation || nextUpcomingReservation;

          return (
            <div
              key={table.id}
              className={`bg-white border-2 rounded-2xl p-5 shadow-sm flex flex-col justify-between transition ${
                effectiveStatus === 'empty'
                  ? 'border-emerald-400 hover:border-emerald-500'
                  : effectiveStatus === 'occupied'
                  ? 'border-red-400 hover:border-red-500'
                  : 'border-yellow-400 hover:border-yellow-500'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-bold text-lg text-stone-900">{table.name}</span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      effectiveStatus === 'empty'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                        : effectiveStatus === 'occupied'
                        ? 'bg-red-50 text-red-700 border border-red-300'
                        : 'bg-yellow-50 text-yellow-800 border border-yellow-300'
                    }`}
                  >
                    {effectiveStatus === 'empty' ? 'Trống' : effectiveStatus === 'occupied' ? 'Có khách' : 'Đã đặt'}
                  </span>
                </div>
                <div className="space-y-1.5 text-xs text-stone-500 mb-4">
                  <div>Khu vực: {area?.name || 'Chung'}</div>
                  <div>Sức chứa: {table.seats} ghế</div>

                  {activeOrder && (
                    <div className="pt-1 space-y-0.5">
                      <div className="text-stone-700">
                        Mã Order: <span className="font-mono font-bold text-stone-900">{activeOrder.id}</span> ({activeOrder.guestCount} khách)
                      </div>
                      <div className="text-amber-700 font-semibold">
                        Tạm tính: {activeOrder.totalAmount.toLocaleString('vi-VN')} đ
                      </div>
                    </div>
                  )}

                  {effectiveStatus === 'empty' && nextUpcomingReservation && (
                    <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-0.5">
                      <div className="font-semibold">
                        Có lịch đặt lúc {nextUpcomingReservation.reservation.time} ({nextUpcomingReservation.reservation.date})
                      </div>
                      <div>
                        Khách: {nextUpcomingReservation.reservation.customerName} &bull; Giữ bàn từ{' '}
                        <span className="font-bold">{formatHoldStartTime(nextUpcomingReservation.holdStartMs)}</span>
                      </div>
                      <div className="text-emerald-700 font-medium">
                        Hiện vẫn đón khách vãng lai bình thường.
                      </div>
                    </div>
                  )}

                  {effectiveStatus === 'reserved' && holdingReservation && (
                    <div className="mt-2 p-2.5 rounded-xl bg-yellow-50 border border-yellow-300 text-yellow-900 text-[11px] space-y-0.5">
                      <div className="font-bold">
                        Đang giữ chỗ cho {holdingReservation.reservation.customerName}
                      </div>
                      <div>
                        Giờ hẹn: {holdingReservation.reservation.time} ({holdingReservation.reservation.guestCount} khách)
                      </div>
                    </div>
                  )}

                  {effectiveStatus === 'occupied' && displayReservation && (
                    <div
                      className={`mt-2 p-2 rounded-xl border text-[11px] font-medium ${
                        hasWalkInConflict
                          ? 'bg-red-50 border-red-300 text-red-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {hasWalkInConflict ? 'Chú ý: ' : 'Lịch sau: '}
                      Khách đặt {displayReservation.reservation.customerName} lúc {displayReservation.reservation.time} (giữ chỗ từ{' '}
                      {formatHoldStartTime(displayReservation.holdStartMs)})
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
                {effectiveStatus === 'empty' && (
                  <>
                    <button
                      onClick={() => {
                        setGuestCountInput(Math.min(4, table.seats));
                        setOpenTableModal(table);
                      }}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2 px-3 rounded-xl text-xs font-semibold transition shadow-sm"
                    >
                      Mở bàn &amp; Tạo Order
                    </button>
                    {nextUpcomingReservation && (
                      <button
                        onClick={() => setReservedModalTableId(table.id)}
                        className="px-2.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition"
                      >
                        Lịch đặt
                      </button>
                    )}
                  </>
                )}
                {effectiveStatus === 'occupied' && (
                  <>
                    <button
                      onClick={() => onOpenOrder(table.id)}
                      className="flex-1 bg-stone-100 hover:bg-stone-200 text-stone-800 py-2 rounded-xl text-xs font-semibold transition"
                    >
                      Xem / Gọi món
                    </button>
                    <button
                      onClick={() => handleAttemptCheckout(table.id)}
                      className="flex-1 bg-red-700 hover:bg-red-600 text-white py-2 rounded-xl text-xs font-semibold transition shadow-sm"
                    >
                      Thanh toán
                    </button>
                  </>
                )}
                {effectiveStatus === 'reserved' && (
                  <>
                    <button
                      onClick={() => setReservedModalTableId(table.id)}
                      className="flex-1 bg-stone-100 hover:bg-stone-200 text-amber-800 py-2 rounded-xl text-xs font-semibold transition"
                    >
                      Thông tin đặt
                    </button>
                    {holdingReservation && (
                      <button
                        onClick={() => handleReceiveReservation(holdingReservation.reservation.id)}
                        className="flex-1 bg-yellow-500 hover:bg-yellow-400 text-stone-950 py-2 rounded-xl text-xs font-bold transition"
                      >
                        Nhận bàn
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Mở bàn & Nhập số lượng khách (Diagram 2.5.3) */}
      {openTableModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-sm p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-1">Mở bàn: {openTableModal.name}</h2>
            <p className="text-xs text-stone-500 mb-4">
              Sức chứa tối đa: {openTableModal.seats} ghế. Bàn sẽ chuyển sang trạng thái &ldquo;Đang có khách&rdquo;.
            </p>
            {openTableUpcoming && (
              <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>Lưu ý lịch đặt:</strong> Bàn có khách &ldquo;{openTableUpcoming.reservation.customerName}&rdquo; đặt lúc{' '}
                <strong>{openTableUpcoming.reservation.time}</strong> (giữ bàn từ{' '}
                <strong>{formatHoldStartTime(openTableUpcoming.holdStartMs)}</strong>). Vui lòng thông báo khách vãng lai khung giờ này.
              </div>
            )}
            <form onSubmit={handleConfirmOpenTable} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Nhập số lượng khách</label>
                <input
                  type="number"
                  value={guestCountInput}
                  onChange={(e) => setGuestCountInput(Number(e.target.value))}
                  min={1}
                  max={30}
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-4 py-2.5 text-base font-bold text-stone-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setOpenTableModal(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition shadow-sm"
                >
                  Mở bàn &amp; Chọn món
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Thông tin bàn đã đặt trước */}
      {reservedModalTableId && modalTableInfo && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h2 className="text-xl font-bold text-stone-900">Thông tin đặt bàn: {modalTableInfo.table.name}</h2>
            {(() => {
              const timing = modalTableInfo.holdingReservation || modalTableInfo.nextUpcomingReservation;
              if (!timing) {
                return <p className="text-sm text-stone-500">Không tìm thấy chi tiết lịch đặt bàn.</p>;
              }
              const res = timing.reservation;
              return (
                <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-stone-500">Khách hàng:</span>
                    <span className="text-stone-900 font-semibold">{res.customerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Số điện thoại:</span>
                    <span className="text-stone-900">{res.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Ngày / Giờ:</span>
                    <span className="text-amber-700 font-semibold">{res.date} lúc {res.time}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Mốc giữ bàn (trước 60p):</span>
                    <span className="text-stone-900 font-semibold">{formatHoldStartTime(timing.holdStartMs)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Số lượng khách:</span>
                    <span className="text-stone-900">{res.guestCount} khách</span>
                  </div>
                  {res.note && (
                    <div className="pt-2 border-t border-stone-200 text-xs text-stone-600 italic">
                      Ghi chú: {res.note}
                    </div>
                  )}
                </div>
              );
            })()}
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setReservedModalTableId(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium"
              >
                Đóng
              </button>
              {(() => {
                const timing = modalTableInfo.holdingReservation || modalTableInfo.nextUpcomingReservation;
                if (!timing) return null;
                return (
                  <button
                    onClick={() => handleReceiveReservation(timing.reservation.id)}
                    className="px-4 py-2 rounded-xl bg-yellow-500 hover:bg-yellow-400 text-stone-950 text-sm font-bold"
                  >
                    Khách đã đến &amp; Mở Order
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      {/* Modal Cảnh báo thanh toán khi chưa lên đủ món */}
      {unservedWarningTableId && warningTableOrder && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-red-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold">
                Cảnh báo chưa lên đủ món
              </span>
              <h2 className="text-xl font-bold text-stone-900">
                {warningTableOrder.tableName} còn {warningUnservedItems.length} món chưa lên!
              </h2>
              <p className="text-xs text-stone-600">
                Các món sau vẫn chưa được đánh dấu &ldquo;Đã lên món&rdquo;. Vui lòng kiểm tra trước khi thanh toán.
              </p>
            </div>
            <div className="max-h-52 overflow-y-auto space-y-2 bg-amber-50/70 border border-amber-200 rounded-xl p-3">
              {warningUnservedItems.map((it) => (
                <div key={it.id} className="flex items-center justify-between gap-2 text-xs bg-white p-2 rounded-lg border border-amber-200/80">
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
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-stone-200">
              <button
                type="button"
                onClick={() => setUnservedWarningTableId(null)}
                className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = unservedWarningTableId;
                  setUnservedWarningTableId(null);
                  onOpenOrder(targetId);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition"
              >
                Kiểm tra &amp; Lên món
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = unservedWarningTableId;
                  setUnservedWarningTableId(null);
                  onOpenCheckout(targetId);
                }}
                className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-xs font-semibold transition"
              >
                Vẫn chuyển thanh toán
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
