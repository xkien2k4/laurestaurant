import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { Reservation } from '../../types';
import {
  formatHoldStartTime,
  getEffectiveTableInfo,
  getReservationTimingInfo,
} from '../../utils/tableAvailability';

interface ReservationManagementProps {
  onOpenOrderForTable: (tableId: string) => void;
}

export const ReservationManagement: React.FC<ReservationManagementProps> = ({ onOpenOrderForTable }) => {
  const {
    reservations,
    tables,
    areas,
    orders,
    nowMs,
    addReservation,
    updateReservationStatus,
    assignReservationTable,
    convertReservationToOrder,
    currentUser,
  } = useRestaurant();

  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [actionError, setActionError] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('18:30');
  const [guestCount, setGuestCount] = useState(4);
  const [tableId, setTableId] = useState(() => tables[0]?.id || '');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const handleOpenModal = () => {
    setFormError('');
    setDate(new Date().toISOString().split('T')[0]);
    if (!tables.some((t) => t.id === tableId)) {
      setTableId(tables[0]?.id || '');
    }
    setShowModal(true);
  };

  const handleSaveReservation = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!customerName.trim() || !phone.trim()) {
      setFormError('Vui lòng nhập đầy đủ tên khách hàng và số điện thoại.');
      return;
    }
    const table = tables.find((t) => t.id === tableId);
    const res = addReservation({
      customerName: customerName.trim(),
      phone: phone.trim(),
      date,
      time,
      guestCount: Number(guestCount),
      tableId: tableId || undefined,
      areaId: table ? table.areaId : undefined,
      note: note.trim(),
    });
    if (res.success) {
      setShowModal(false);
      setCustomerName('');
      setPhone('');
      setNote('');
    } else {
      setFormError(res.message);
    }
  };

  const handleConvertReservation = (resId: string) => {
    setActionError('');
    const result = convertReservationToOrder(resId, currentUser?.fullName || 'Nhân viên');
    if (result.success && result.order) {
      onOpenOrderForTable(result.order.tableId);
    } else if (!result.success) {
      setActionError(result.message);
    }
  };

  const getStatusBadge = (status: Reservation['status']) => {
    switch (status) {
      case 'pending':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-50 text-yellow-800 border border-yellow-300">
            Chờ xác nhận
          </span>
        );
      case 'confirmed':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            Đã xác nhận
          </span>
        );
      case 'arrived':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Khách đã đến
          </span>
        );
      case 'completed':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-stone-100 text-stone-600 border border-stone-200">
            Đã hoàn thành
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
            Đã hủy
          </span>
        );
    }
  };

  const filteredReservations = reservations.filter((r) => {
    const matchesSearch =
      r.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.phone.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Quản lý Đặt bàn trước</h1>
          <p className="text-stone-500 text-sm">
            Hệ thống tự động giữ bàn trước giờ hẹn 60 phút. Trước mốc giữ chỗ, bàn vẫn phục vụ khách không đặt trước bình thường.
          </p>
        </div>
        <button
          onClick={handleOpenModal}
          className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-xl font-medium text-sm shadow-sm transition shrink-0"
        >
          + Tạo lịch đặt bàn mới
        </button>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            onClick={() => setActionError('')}
            className="px-2 py-0.5 rounded bg-red-100 hover:bg-red-200 font-semibold"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Tìm theo tên khách hàng hoặc SĐT..."
          className="w-full sm:w-80 bg-stone-50 border border-stone-300 rounded-xl px-4 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-amber-600 focus:bg-white"
        />
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-stone-500">Trạng thái:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
          >
            <option value="all">Tất cả</option>
            <option value="pending">Chờ xác nhận</option>
            <option value="confirmed">Đã xác nhận</option>
            <option value="arrived">Khách đã đến</option>
            <option value="completed">Đã hoàn thành</option>
            <option value="cancelled">Đã hủy</option>
          </select>
        </div>
      </div>

      {filteredReservations.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center text-stone-500 text-sm">
          Không tìm thấy thông tin đặt bàn nào.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredReservations.map((res) => {
            const table = tables.find((t) => t.id === res.tableId);
            const area = areas.find((a) => a.id === res.areaId || a.id === table?.areaId);
            const timing = getReservationTimingInfo(res, nowMs);
            const tableOccupiedNow = table
              ? getEffectiveTableInfo(table, orders, reservations, nowMs).activeOrder
              : undefined;

            return (
              <div key={res.id} className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-lg text-stone-900">{res.customerName}</span>
                    {getStatusBadge(res.status)}
                  </div>
                  <div className="space-y-1.5 text-xs text-stone-600 mb-4">
                    <div className="text-stone-500">
                      SĐT: <span className="text-stone-900 font-medium">{res.phone}</span>
                    </div>
                    <div className="text-stone-500">
                      Thời gian: <span className="text-amber-700 font-semibold">{res.date} lúc {res.time}</span>
                    </div>
                    <div className="text-stone-500">
                      Số khách &amp; Bàn:{' '}
                      <span className="text-stone-900">
                        {res.guestCount} khách ({table?.name || 'Chưa gán bàn'} - {area?.name || 'Tùy chọn'})
                      </span>
                    </div>

                    {timing && (
                      <div
                        className={`p-2 rounded-xl border text-[11px] font-medium mt-2 ${
                          timing.phase === 'holding'
                            ? 'bg-yellow-50 border-yellow-300 text-yellow-900'
                            : timing.phase === 'upcoming_free'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-800'
                        }`}
                      >
                        {timing.phase === 'upcoming_free' && (
                          <>
                            Giữ bàn từ {formatHoldStartTime(timing.holdStartMs)} (còn {timing.minutesUntilHold} phút) &bull; Hiện bàn vẫn nhận khách vãng lai bình thường.
                          </>
                        )}
                        {timing.phase === 'holding' && (
                          <>Đang trong khung giữ bàn (từ {formatHoldStartTime(timing.holdStartMs)}).</>
                        )}
                        {timing.phase === 'overdue' && (
                          <>Đã quá giờ hẹn hơn 45 phút (bàn tự mở lại cho khách khác).</>
                        )}
                      </div>
                    )}

                    {tableOccupiedNow && (res.status === 'pending' || res.status === 'confirmed') && (
                      <div className="p-2 rounded-xl bg-red-50 border border-red-200 text-red-800 text-[11px] font-semibold">
                        Lưu ý: {table?.name} đang có khách ({tableOccupiedNow.id}). Có thể đổi sang bàn trống khác bên dưới nếu cần.
                      </div>
                    )}

                    {(res.status === 'pending' || res.status === 'confirmed') && (
                      <div className="pt-1">
                        <label className="block text-[11px] text-stone-500 mb-1">Gán / Đổi bàn:</label>
                        <select
                          value={res.tableId || ''}
                          onChange={(e) => {
                            if (e.target.value) {
                              setActionError('');
                              const r = assignReservationTable(res.id, e.target.value);
                              if (!r.success) setActionError(r.message);
                            }
                          }}
                          className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs text-stone-900"
                        >
                          <option value="">-- Chọn bàn để gán --</option>
                          {tables.map((t) => {
                            const tInfo = getEffectiveTableInfo(t, orders, reservations, nowMs);
                            return (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.seats} ghế -{' '}
                                {tInfo.effectiveStatus === 'occupied'
                                  ? 'Đang có khách'
                                  : tInfo.effectiveStatus === 'reserved'
                                  ? 'Đang giữ chỗ'
                                  : 'Trống'}
                                )
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    )}

                    {res.note && (
                      <div className="p-2.5 rounded-xl bg-stone-50 text-stone-600 text-[11px] italic mt-2 border border-stone-200">
                        &ldquo;{res.note}&rdquo;
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
                  {res.status === 'pending' && (
                    <>
                      <button
                        onClick={() => updateReservationStatus(res.id, 'confirmed')}
                        className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-xl text-xs font-semibold transition"
                      >
                        Xác nhận đặt
                      </button>
                      <button
                        onClick={() => handleConvertReservation(res.id)}
                        className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition"
                      >
                        Nhận bàn
                      </button>
                      <button
                        onClick={() => updateReservationStatus(res.id, 'cancelled')}
                        className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-red-50 text-stone-700 hover:text-red-700 text-xs font-semibold transition border border-stone-200"
                      >
                        Hủy
                      </button>
                    </>
                  )}
                  {res.status === 'confirmed' && (
                    <>
                      <button
                        onClick={() => handleConvertReservation(res.id)}
                        className="flex-1 bg-amber-600 hover:bg-amber-500 text-white py-2 rounded-xl text-xs font-semibold transition shadow-sm"
                      >
                        Khách đã đến &amp; Mở Order &rarr;
                      </button>
                      <button
                        onClick={() => updateReservationStatus(res.id, 'cancelled')}
                        className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-red-50 text-stone-700 hover:text-red-700 text-xs font-semibold transition border border-stone-200"
                      >
                        Hủy
                      </button>
                    </>
                  )}
                  {res.status === 'arrived' && (
                    <button
                      onClick={() => {
                        if (res.tableId) onOpenOrderForTable(res.tableId);
                      }}
                      className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 py-2 rounded-xl text-xs font-semibold transition"
                    >
                      Xem Order bàn &rarr;
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Add Reservation */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-2">Tạo lịch đặt bàn trước</h2>
            <p className="text-xs text-stone-500 mb-4">
              Bàn sẽ tự động được giữ chỗ trước giờ đặt 60 phút. Trước khoảng thời gian đó khách khác vẫn dùng bàn bình thường.
            </p>
            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {formError}
              </div>
            )}
            <form onSubmit={handleSaveReservation} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Tên khách hàng</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Anh Hoàng Minh..."
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Số điện thoại</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0988..."
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Số lượng khách</label>
                  <input
                    type="number"
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    min={1}
                    max={30}
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Ngày đặt</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Giờ đặt</label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Chọn bàn ăn</label>
                <select
                  value={tableId}
                  onChange={(e) => setTableId(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                >
                  <option value="">-- Xếp bàn khi khách đến --</option>
                  {tables.map((t) => {
                    const tInfo = getEffectiveTableInfo(t, orders, reservations, nowMs);
                    return (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.seats} ghế -{' '}
                        {tInfo.effectiveStatus === 'empty'
                          ? 'Hiện trống'
                          : tInfo.effectiveStatus === 'occupied'
                          ? 'Hiện có khách'
                          : 'Đang giữ chỗ'}
                        )
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Ghi chú yêu cầu</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Yêu cầu đặc biệt của khách..."
                  rows={2}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                ></textarea>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition shadow-sm"
                >
                  Tạo đặt bàn
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
