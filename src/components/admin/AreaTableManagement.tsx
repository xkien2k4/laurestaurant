import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { RestaurantArea, RestaurantTable } from '../../types';
import { formatHoldStartTime, getEffectiveTableInfo } from '../../utils/tableAvailability';

export const AreaTableManagement: React.FC = () => {
  const {
    areas,
    tables,
    orders,
    reservations,
    nowMs,
    addArea,
    updateArea,
    toggleHideArea,
    deleteArea,
    addTable,
    updateTable,
    updateTableStatus,
    deleteTable,
  } = useRestaurant();

  const [activeTabSub, setActiveTabSub] = useState<'tables' | 'areas'>('tables');
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string>('all');

  // Area Modal
  const [showAreaModal, setShowAreaModal] = useState(false);
  const [editingArea, setEditingArea] = useState<RestaurantArea | null>(null);
  const [areaName, setAreaName] = useState('');
  const [areaDesc, setAreaDesc] = useState('');

  // Table Modal
  const [showTableModal, setShowTableModal] = useState(false);
  const [editingTable, setEditingTable] = useState<RestaurantTable | null>(null);
  const [tableName, setTableName] = useState('');
  const [tableAreaId, setTableAreaId] = useState(areas[0]?.id || '');
  const [tableSeats, setTableSeats] = useState(4);

  // Confirm Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'area' | 'table'; id: string; name: string } | null>(null);

  const handleOpenAreaModal = (area?: RestaurantArea) => {
    if (area) {
      setEditingArea(area);
      setAreaName(area.name);
      setAreaDesc(area.description);
    } else {
      setEditingArea(null);
      setAreaName('');
      setAreaDesc('');
    }
    setShowAreaModal(true);
  };

  const handleSaveArea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!areaName.trim()) return;
    if (editingArea) {
      updateArea({ ...editingArea, name: areaName.trim(), description: areaDesc.trim() });
    } else {
      addArea({ name: areaName.trim(), description: areaDesc.trim(), isHidden: false });
    }
    setShowAreaModal(false);
  };

  const handleOpenTableModal = (table?: RestaurantTable) => {
    if (table) {
      setEditingTable(table);
      setTableName(table.name);
      setTableAreaId(table.areaId);
      setTableSeats(table.seats);
    } else {
      setEditingTable(null);
      setTableName('');
      setTableAreaId(selectedAreaFilter !== 'all' ? selectedAreaFilter : areas[0]?.id || '');
      setTableSeats(4);
    }
    setShowTableModal(true);
  };

  const handleSaveTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableName.trim()) return;
    if (editingTable) {
      updateTable({
        ...editingTable,
        name: tableName.trim(),
        areaId: tableAreaId,
        seats: Number(tableSeats),
      });
    } else {
      addTable({
        name: tableName.trim(),
        areaId: tableAreaId,
        seats: Number(tableSeats),
        status: 'empty',
      });
    }
    setShowTableModal(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'area') {
      deleteArea(deleteTarget.id);
    } else {
      deleteTable(deleteTarget.id);
    }
    setDeleteTarget(null);
  };

  const filteredTables = tables.filter((t) => selectedAreaFilter === 'all' || t.areaId === selectedAreaFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Quản lý sơ đồ khu vực & Bàn ăn</h1>
          <p className="text-stone-500 text-sm">Thiết lập khu vực (Tầng 1, Tầng 2, Sân vườn, VIP) và cấu hình bàn ăn nhà hàng</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTabSub('tables')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabSub === 'tables' ? 'bg-amber-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Bàn ăn ({tables.length})
          </button>
          <button
            onClick={() => setActiveTabSub('areas')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabSub === 'areas' ? 'bg-amber-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Khu vực ({areas.length})
          </button>
        </div>
      </div>

      {activeTabSub === 'tables' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs text-stone-500">Lọc khu vực:</span>
              <select
                value={selectedAreaFilter}
                onChange={(e) => setSelectedAreaFilter(e.target.value)}
                className="bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
              >
                <option value="all">Tất cả khu vực</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => handleOpenTableModal()}
              className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-xl font-medium text-sm shadow-sm transition"
            >
              + Thêm bàn ăn mới
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredTables.map((table) => {
              const area = areas.find((a) => a.id === table.areaId);
              const tInfo = getEffectiveTableInfo(table, orders, reservations, nowMs);
              const getStatusBadge = (status: string) => {
                switch (status) {
                  case 'empty':
                    return (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-300">
                        Trống
                      </span>
                    );
                  case 'occupied':
                    return (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-300">
                        Đang có khách
                      </span>
                    );
                  case 'reserved':
                    return (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-yellow-50 text-yellow-800 border border-yellow-300">
                        Đã đặt
                      </span>
                    );
                }
              };

              return (
                <div
                  key={table.id}
                  className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-amber-400 transition"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-bold text-lg text-stone-900">{table.name}</span>
                      {getStatusBadge(tInfo.effectiveStatus)}
                    </div>
                    <div className="space-y-1.5 text-xs text-stone-500 mb-4">
                      <div>Khu vực: {area?.name || 'Chưa phân khu'}</div>
                      <div>Sức chứa: {table.seats} ghế</div>
                      {tInfo.nextUpcomingReservation && (
                        <div className="text-[11px] text-amber-700 font-medium">
                          Lịch đặt: {tInfo.nextUpcomingReservation.reservation.time} (giữ từ{' '}
                          {formatHoldStartTime(tInfo.nextUpcomingReservation.holdStartMs)})
                        </div>
                      )}
                      {tInfo.holdingReservation && (
                        <div className="text-[11px] text-yellow-800 font-semibold">
                          Đang giữ chỗ cho {tInfo.holdingReservation.reservation.customerName} ({tInfo.holdingReservation.reservation.time})
                        </div>
                      )}
                      <div className="pt-1">
                        <label className="block text-[11px] text-stone-500 mb-1">
                          {tInfo.activeOrder || tInfo.holdingReservation
                            ? 'Trạng thái tự động theo Order / Giữ bàn:'
                            : 'Cập nhật nhanh trạng thái:'}
                        </label>
                        <select
                          value={tInfo.effectiveStatus}
                          disabled={Boolean(tInfo.activeOrder || tInfo.holdingReservation)}
                          onChange={(e) => updateTableStatus(table.id, e.target.value as RestaurantTable['status'])}
                          className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2 py-1 text-xs text-stone-900 focus:outline-none disabled:opacity-60"
                        >
                          <option value="empty">Trống (Xanh)</option>
                          <option value="occupied">Đang có khách (Đỏ)</option>
                          <option value="reserved">Đã đặt (Vàng)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-stone-200 flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleOpenTableModal(table)}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => setDeleteTarget({ type: 'table', id: table.id, name: table.name })}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 text-xs font-medium transition"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
            <h2 className="font-semibold text-stone-900">Danh sách khu vực nhà hàng</h2>
            <button
              onClick={() => handleOpenAreaModal()}
              className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-xl font-medium text-sm shadow-sm transition"
            >
              + Thêm khu vực
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {areas.map((area) => {
              const tableCount = tables.filter((t) => t.areaId === area.id).length;
              return (
                <div key={area.id} className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-bold text-stone-900">{area.name}</h3>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            !area.isHidden
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-stone-100 text-stone-500 border border-stone-200'
                          }`}
                        >
                          {!area.isHidden ? 'Đang dùng' : 'Đã ẩn'}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-700 border border-stone-200">
                          {tableCount} bàn
                        </span>
                      </div>
                    </div>
                    <p className="text-stone-500 text-sm mb-4">{area.description || 'Không có mô tả'}</p>
                  </div>
                  <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-2">
                    <button
                      onClick={() => toggleHideArea(area.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                        !area.isHidden
                          ? 'bg-white text-amber-700 border-amber-300 hover:bg-amber-50'
                          : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                      }`}
                    >
                      {!area.isHidden ? 'Ẩn khu vực' : 'Mở lại'}
                    </button>
                    <button
                      onClick={() => handleOpenAreaModal(area)}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => setDeleteTarget({ type: 'area', id: area.id, name: area.name })}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 text-xs font-medium transition"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Area Modal */}
      {showAreaModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-4">
              {editingArea ? 'Chỉnh sửa khu vực' : 'Thêm khu vực mới'}
            </h2>
            <form onSubmit={handleSaveArea} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Tên khu vực</label>
                <input
                  type="text"
                  value={areaName}
                  onChange={(e) => setAreaName(e.target.value)}
                  placeholder="Ví dụ: Tầng 3, Phòng VIP..."
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Mô tả</label>
                <textarea
                  value={areaDesc}
                  onChange={(e) => setAreaDesc(e.target.value)}
                  placeholder="Mô tả không gian..."
                  rows={3}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                ></textarea>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAreaModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition shadow-sm"
                >
                  {editingArea ? 'Lưu thay đổi' : 'Thêm khu vực'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table Modal */}
      {showTableModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-4">
              {editingTable ? 'Chỉnh sửa bàn ăn' : 'Thêm bàn ăn mới'}
            </h2>
            <form onSubmit={handleSaveTable} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Tên / Số hiệu bàn</label>
                <input
                  type="text"
                  value={tableName}
                  onChange={(e) => setTableName(e.target.value)}
                  placeholder="Ví dụ: Bàn 09, VIP 03..."
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Thuộc khu vực</label>
                <select
                  value={tableAreaId}
                  onChange={(e) => setTableAreaId(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Số lượng ghế (Sức chứa)</label>
                <input
                  type="number"
                  value={tableSeats}
                  onChange={(e) => setTableSeats(Number(e.target.value))}
                  min={1}
                  max={30}
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTableModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition shadow-sm"
                >
                  {editingTable ? 'Lưu thay đổi' : 'Thêm bàn ăn'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-stone-900">Xác nhận xóa</h2>
            <p className="text-sm text-stone-600">
              Bạn có chắc chắn muốn xóa {deleteTarget.type === 'area' ? 'khu vực' : 'bàn ăn'}{' '}
              <span className="font-bold text-stone-900">&ldquo;{deleteTarget.name}&rdquo;</span>?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-sm font-medium transition"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
