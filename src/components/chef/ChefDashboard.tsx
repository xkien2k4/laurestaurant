import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MenuItem, OrderItem } from '../../types';
import { getComboComponents } from '../../utils/comboUtils';

interface ChefDashboardProps {
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
}

export const ChefDashboard: React.FC<ChefDashboardProps> = ({ activeTab, setActiveTab }) => {
  const { orders, updateOrderItemStatus, menuItems, categories, toggleItemAvailability, ingredients } = useRestaurant();

  const mapPropToSubTab = (tab?: string): 'kds' | 'menu_status' | 'inventory_lookup' => {
    if (tab === 'chef_menu') return 'menu_status';
    if (tab === 'chef_inventory') return 'inventory_lookup';
    return 'kds';
  };

  const [activeTabChef, setActiveTabChef] = useState<'kds' | 'menu_status' | 'inventory_lookup'>(() =>
    mapPropToSubTab(activeTab)
  );
  const [kdsViewMode, setKdsViewMode] = useState<'queue' | 'by_order'>('queue');
  const [searchTerm, setSearchTerm] = useState('');
  const [ingSearchTerm, setIngSearchTerm] = useState('');
  const [comboModalData, setComboModalData] = useState<{
    menuItem: MenuItem;
    orderId?: string;
    tableName?: string;
    orderItem?: OrderItem;
    orderNote?: string;
  } | null>(null);
  const [checkedComboParts, setCheckedComboParts] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (activeTab) {
      setActiveTabChef(mapPropToSubTab(activeTab));
    }
  }, [activeTab]);

  const handleSwitchTab = (sub: 'kds' | 'menu_status' | 'inventory_lookup') => {
    setActiveTabChef(sub);
    if (setActiveTab) {
      setActiveTab(sub === 'kds' ? 'chef_dashboard' : sub === 'menu_status' ? 'chef_menu' : 'chef_inventory');
    }
  };

  const activeOrders = orders
    .filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
    .sort((a, b) => {
      const timeDiff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (timeDiff !== 0) return timeDiff;
      return a.tableName.localeCompare(b.tableName, 'vi', { numeric: true });
    });

  // Flattened dish queue sorted by time & table number (Diagram 2.5.4)
  const dishQueue = activeOrders
    .flatMap((ord) =>
      ord.items
        .filter((it) => it.status !== 'served')
        .map((it) => ({
          orderId: ord.id,
          tableName: ord.tableName,
          staffName: ord.staffName,
          orderNote: ord.note,
          item: it,
        }))
    )
    .sort((a, b) => {
      const tA = new Date(a.item.createdAt).getTime();
      const tB = new Date(b.item.createdAt).getTime();
      if (tA !== tB) return tA - tB;
      return a.tableName.localeCompare(b.tableName, 'vi', { numeric: true });
    });

  const filteredMenuItems = menuItems.filter((m) => m.name.toLowerCase().includes(searchTerm.toLowerCase()));
  const filteredIngredients = ingredients.filter((i) =>
    i.name.toLowerCase().includes(ingSearchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Điều phối bếp (KDS) & Chế biến</h1>
          <p className="text-stone-500 text-sm">
            Xem danh sách món cần nấu theo thời gian & số bàn, cập nhật tiến độ và trạng thái tạm hết món
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleSwitchTab('kds')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabChef === 'kds' ? 'bg-orange-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Màn hình Bếp ({dishQueue.length})
          </button>
          <button
            onClick={() => handleSwitchTab('menu_status')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabChef === 'menu_status'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Trạng thái &ldquo;Tạm hết món&rdquo;
          </button>
          <button
            onClick={() => handleSwitchTab('inventory_lookup')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabChef === 'inventory_lookup'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Tra cứu kho
          </button>
        </div>
      </div>

      {activeTabChef === 'kds' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-stone-200 p-4 rounded-2xl shadow-sm">
            <div className="text-xs text-stone-600">
              Sắp xếp ưu tiên: <span className="text-orange-700 font-semibold">Theo thời gian gọi trước &rarr; Số bàn</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setKdsViewMode('queue')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  kdsViewMode === 'queue' ? 'bg-orange-600 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                Hàng đợi từng món ({dishQueue.length})
              </button>
              <button
                onClick={() => setKdsViewMode('by_order')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  kdsViewMode === 'by_order' ? 'bg-orange-600 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                Theo từng bàn ({activeOrders.length})
              </button>
            </div>
          </div>

          {kdsViewMode === 'queue' ? (
            dishQueue.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center text-stone-500 shadow-sm">
                <p className="font-semibold text-stone-900">Không có món nào đang chờ chế biến</p>
                <p className="text-xs text-stone-500 mt-1">
                  Các món ăn mới khi nhân viên bấm &ldquo;Gửi bếp&rdquo; sẽ xuất hiện ngay tại đây.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto shadow-sm">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
                      <th className="p-4">Thời gian gọi</th>
                      <th className="p-4">Bàn / Mã Order</th>
                      <th className="p-4">Tên món ăn</th>
                      <th className="p-4">Số lượng</th>
                      <th className="p-4">Yêu cầu / Ghi chú</th>
                      <th className="p-4">Trạng thái</th>
                      <th className="p-4 text-right">Cập nhật tiến độ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {dishQueue.map(({ orderId, tableName, orderNote, item }) => {
                      const matchedMenu = menuItems.find((m) => m.id === item.menuItemId);
                      const isCombo = Boolean(matchedMenu?.isCombo || item.menuItemName.toLowerCase().includes('combo'));
                      const comboParts = isCombo && matchedMenu ? getComboComponents(matchedMenu) : [];
                      return (
                      <tr key={item.id} className="hover:bg-stone-50 transition">
                        <td className="p-4 text-xs text-stone-600 whitespace-nowrap">
                          {new Date(item.createdAt).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="p-4">
                          <div className="font-bold text-stone-900">{tableName}</div>
                          <div className="text-[11px] font-mono text-stone-500">{orderId}</div>
                        </td>
                        <td className="p-4">
                          {isCombo && matchedMenu ? (
                            <div className="space-y-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setComboModalData({
                                    menuItem: matchedMenu,
                                    orderId,
                                    tableName,
                                    orderItem: item,
                                    orderNote,
                                  })
                                }
                                className="text-left font-semibold text-stone-900 hover:text-orange-700 transition flex flex-wrap items-center gap-1.5"
                              >
                                <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold">
                                  COMBO
                                </span>
                                <span className="underline decoration-amber-400 underline-offset-2">
                                  {item.menuItemName}
                                </span>
                              </button>
                              <div className="bg-orange-50/70 border border-orange-200 rounded-lg px-2.5 py-1.5 space-y-0.5">
                                <div className="text-[10px] font-bold text-orange-900 uppercase">
                                  Gồm {comboParts.length} món cần ra:
                                </div>
                                <ul className="text-[11px] text-stone-700 space-y-0.5">
                                  {comboParts.map((part, idx) => (
                                    <li key={idx}>
                                      &bull; <span className="font-semibold text-orange-800">{part.quantity}</span>{' '}
                                      {part.name}
                                      {item.quantity > 1 ? ` (x${item.quantity} combo)` : ''}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          ) : (
                            <span className="font-semibold text-stone-900">{item.menuItemName}</span>
                          )}
                        </td>
                        <td className="p-4 font-bold text-orange-700">x{item.quantity}</td>
                        <td className="p-4 text-xs text-stone-600">
                          {item.note || orderNote || <span className="text-stone-400">Bình thường</span>}
                        </td>
                        <td className="p-4">
                          {item.status === 'pending' && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              Chờ chế biến
                            </span>
                          )}
                          {item.status === 'cooking' && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200">
                              Đang chế biến
                            </span>
                          )}
                          {item.status === 'ready' && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Hoàn tất (Chờ bưng ra)
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-right whitespace-nowrap">
                          {item.status === 'pending' && (
                            <button
                              onClick={() => updateOrderItemStatus(orderId, item.id, 'cooking')}
                              className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold transition"
                            >
                              Bắt đầu chế biến
                            </button>
                          )}
                          {item.status === 'cooking' && (
                            <button
                              onClick={() => updateOrderItemStatus(orderId, item.id, 'ready')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                            >
                              Hoàn tất (Báo phục vụ)
                            </button>
                          )}
                          {item.status === 'ready' && (
                            <span className="text-xs text-emerald-700 font-medium">Đã báo phục vụ</span>
                          )}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activeOrders.length === 0 ? (
                <div className="col-span-full bg-white border border-stone-200 rounded-2xl p-12 text-center text-stone-500">
                  <p className="font-semibold text-stone-900">Không có order nào đang chờ chế biến</p>
                </div>
              ) : (
                activeOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3 border-b border-stone-200 pb-3">
                        <div>
                          <span className="font-bold text-lg text-stone-900">{ord.tableName}</span>
                          <div className="text-[11px] text-stone-500">
                            {ord.id} &bull; {new Date(ord.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200">
                          {ord.guestCount} khách
                        </span>
                      </div>

                      {ord.note && (
                        <div className="mb-3 p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs italic">
                          Ghi chú: {ord.note}
                        </div>
                      )}

                      <div className="space-y-2.5 mb-2">
                        {ord.items.map((oi) => {
                          const matchedMenu = menuItems.find((m) => m.id === oi.menuItemId);
                          const isCombo = Boolean(matchedMenu?.isCombo || oi.menuItemName.toLowerCase().includes('combo'));
                          const comboParts = isCombo && matchedMenu ? getComboComponents(matchedMenu) : [];
                          return (
                          <div
                            key={oi.id}
                            className="flex items-center justify-between bg-stone-50 p-3 rounded-xl border border-stone-200 gap-2"
                          >
                            <div className="space-y-1">
                              {isCombo && matchedMenu ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setComboModalData({
                                        menuItem: matchedMenu,
                                        orderId: ord.id,
                                        tableName: ord.tableName,
                                        orderItem: oi,
                                        orderNote: ord.note,
                                      })
                                    }
                                    className="text-left font-semibold text-stone-900 hover:text-orange-700 text-sm flex flex-wrap items-center gap-1.5"
                                  >
                                    <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold">
                                      COMBO
                                    </span>
                                    <span className="underline decoration-amber-400 underline-offset-2">
                                      {oi.menuItemName}
                                    </span>
                                    <span className="text-orange-700 font-bold">x{oi.quantity}</span>
                                  </button>
                                  <div className="bg-white border border-orange-200 rounded-lg px-2.5 py-1.5 space-y-0.5">
                                    <div className="text-[10px] font-bold text-orange-900 uppercase">
                                      Món trong combo ({comboParts.length}):
                                    </div>
                                    <ul className="text-[11px] text-stone-700 space-y-0.5">
                                      {comboParts.map((part, idx) => (
                                        <li key={idx}>
                                          &bull; <span className="font-semibold text-orange-800">{part.quantity}</span>{' '}
                                          {part.name}
                                          {oi.quantity > 1 ? ` (x${oi.quantity} combo)` : ''}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                </>
                              ) : (
                                <div className="font-semibold text-stone-900 text-sm">
                                  {oi.menuItemName} <span className="text-orange-700 font-bold">x{oi.quantity}</span>
                                </div>
                              )}
                              {oi.note && <div className="text-[11px] text-stone-500">Yêu cầu: {oi.note}</div>}
                            </div>
                            <div className="shrink-0">
                              {oi.status === 'pending' && (
                                <button
                                  onClick={() => updateOrderItemStatus(ord.id, oi.id, 'cooking')}
                                  className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold transition"
                                >
                                  Nhận làm
                                </button>
                              )}
                              {oi.status === 'cooking' && (
                                <button
                                  onClick={() => updateOrderItemStatus(ord.id, oi.id, 'ready')}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                                >
                                  Hoàn tất
                                </button>
                              )}
                              {oi.status === 'ready' && (
                                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
                                  Chờ phục vụ
                                </span>
                              )}
                              {oi.status === 'served' && (
                                <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold border border-blue-200">
                                  Đã lên món
                                </span>
                              )}
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      ) : activeTabChef === 'menu_status' ? (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm món lẩu..."
              className="w-full sm:w-80 bg-stone-50 border border-stone-300 rounded-xl px-4 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-orange-600 focus:bg-white"
            />
            <p className="text-xs text-stone-500">
              Đánh dấu &ldquo;Tạm hết món&rdquo; khi nguyên liệu chế biến không đủ, mở bán lại khi đã bổ sung
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMenuItems.map((item) => {
              const cat = categories.find((c) => c.id === item.categoryId);
              return (
                <div
                  key={item.id}
                  className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-stone-500">{cat?.name}</span>
                      {item.isCombo && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold">
                          COMBO
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-stone-900 text-base mt-0.5">{item.name}</h3>
                    {item.isCombo && (
                      <ul className="mt-1.5 space-y-0.5 text-[11px] text-stone-600 pl-2 border-l-2 border-orange-300">
                        {getComboComponents(item).map((part, idx) => (
                          <li key={idx}>
                            &bull; <span className="font-semibold text-stone-800">{part.quantity}</span> {part.name}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          item.isAvailable
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {item.isAvailable ? 'Đang bán bình thường' : 'Tạm hết món'}
                      </span>
                      {item.isCombo && (
                        <button
                          type="button"
                          onClick={() => setComboModalData({ menuItem: item })}
                          className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition"
                        >
                          Xem món combo
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleItemAvailability(item.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition shadow-sm shrink-0 ${
                      item.isAvailable
                        ? 'bg-red-700 hover:bg-red-600 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {item.isAvailable ? 'Tạm hết món' : 'Mở bán lại'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-semibold text-stone-900">Tra cứu tình trạng kho nguyên vật liệu</h2>
            <input
              type="text"
              value={ingSearchTerm}
              onChange={(e) => setIngSearchTerm(e.target.value)}
              placeholder="Tìm tên nguyên liệu..."
              className="w-full sm:w-72 bg-stone-50 border border-stone-300 rounded-xl px-4 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-orange-600 focus:bg-white"
            />
          </div>
          <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
                  <th className="p-4">Tên nguyên liệu</th>
                  <th className="p-4">Số lượng tồn kho</th>
                  <th className="p-4">Mức tối thiểu</th>
                  <th className="p-4">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-sm">
                {filteredIngredients.map((ing) => {
                  const isOut = ing.stockQuantity <= 0;
                  const isLow = ing.stockQuantity <= ing.minStockQuantity;
                  return (
                    <tr key={ing.id} className="hover:bg-stone-50 transition">
                      <td className="p-4 font-semibold text-stone-900">{ing.name}</td>
                      <td className="p-4 font-bold text-stone-900">
                        {ing.stockQuantity} {ing.unit}
                      </td>
                      <td className="p-4 text-stone-500">
                        {ing.minStockQuantity} {ing.unit}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                            isOut
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : !isLow
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {isOut ? 'Hết hàng' : !isLow ? 'Đủ hàng chế biến' : 'Sắp hết / Cần bổ sung'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Combo Breakdown Modal for Chef */}
      {comboModalData && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold">
                    COMBO BẾP
                  </span>
                  {comboModalData.tableName && (
                    <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200 text-xs font-bold">
                      {comboModalData.tableName} ({comboModalData.orderId})
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-stone-900">{comboModalData.menuItem.name}</h2>
                {comboModalData.orderItem && (
                  <p className="text-xs text-orange-700 font-semibold mt-0.5">
                    Số lượng khách gọi: x{comboModalData.orderItem.quantity} Combo
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setComboModalData(null)}
                className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 text-xs font-semibold"
              >
                Đóng
              </button>
            </div>

            {(comboModalData.orderItem?.note || comboModalData.orderNote) && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <strong>Ghi chú yêu cầu:</strong>{' '}
                {comboModalData.orderItem?.note || comboModalData.orderNote}
              </div>
            )}

            <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-orange-900 uppercase tracking-wider">
                  Các món cần chuẩn bị trong Combo
                </h3>
                <span className="text-[11px] font-semibold text-orange-800">
                  {getComboComponents(comboModalData.menuItem).length} món
                </span>
              </div>

              <div className="space-y-2">
                {getComboComponents(comboModalData.menuItem).map((part, idx) => {
                  const checkKey = comboModalData.orderItem
                    ? `${comboModalData.orderItem.id}_${idx}`
                    : `${comboModalData.menuItem.id}_${idx}`;
                  const isChecked = !!checkedComboParts[checkKey];
                  const orderQty = comboModalData.orderItem?.quantity || 1;
                  return (
                    <label
                      key={idx}
                      className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 border text-sm cursor-pointer transition ${
                        isChecked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-white border-orange-200/80 text-stone-900 hover:bg-orange-50/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {comboModalData.orderItem ? (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              setCheckedComboParts((prev) => ({
                                ...prev,
                                [checkKey]: !prev[checkKey],
                              }))
                            }
                            className="rounded border-stone-300"
                          />
                        ) : (
                          <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-800 text-[11px] font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                        )}
                        <div>
                          <div className={`font-semibold ${isChecked ? 'line-through opacity-75' : ''}`}>
                            {part.name}
                          </div>
                          {part.note && <div className="text-[11px] text-stone-500">{part.note}</div>}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-800 text-xs font-bold whitespace-nowrap">
                          {part.quantity}
                          {orderQty > 1 ? ` x${orderQty} combo` : ''}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-200">
              <button
                type="button"
                onClick={() => setComboModalData(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-medium transition"
              >
                Đóng
              </button>
              {comboModalData.orderId && comboModalData.orderItem?.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => {
                    updateOrderItemStatus(comboModalData.orderId!, comboModalData.orderItem!.id, 'cooking');
                    setComboModalData((prev) =>
                      prev && prev.orderItem
                        ? { ...prev, orderItem: { ...prev.orderItem, status: 'cooking' } }
                        : prev
                    );
                  }}
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold transition"
                >
                  Bắt đầu chế biến Combo
                </button>
              )}
              {comboModalData.orderId && comboModalData.orderItem?.status === 'cooking' && (
                <button
                  type="button"
                  onClick={() => {
                    updateOrderItemStatus(comboModalData.orderId!, comboModalData.orderItem!.id, 'ready');
                    setComboModalData(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition"
                >
                  Hoàn tất Combo (Báo phục vụ)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
