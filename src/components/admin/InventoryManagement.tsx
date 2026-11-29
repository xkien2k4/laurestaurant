import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { Ingredient } from '../../types';

export const InventoryManagement: React.FC = () => {
  const {
    ingredients,
    ingredientCategories,
    transactions,
    inventoryChecks,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    createInventoryTransaction,
    saveInventoryCheck,
    currentUser,
  } = useRestaurant();

  const [activeTabSub, setActiveTabSub] = useState<'ingredients' | 'import_export' | 'checks'>('ingredients');
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  // Modal Ingredient (Add/Edit)
  const [showIngModal, setShowIngModal] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingredient | null>(null);
  const [ingName, setIngName] = useState('');
  const [ingCategoryId, setIngCategoryId] = useState(ingredientCategories[0]?.id || '');
  const [ingUnit, setIngUnit] = useState('kg');
  const [ingStock, setIngStock] = useState(10);
  const [ingMinStock, setIngMinStock] = useState(5);
  const [ingCost, setIngCost] = useState(50000);

  // Modal Import / Export Transaction
  const [showTxnModal, setShowTxnModal] = useState(false);
  const [txnType, setTxnType] = useState<'import' | 'export_waste' | 'export_kitchen'>('import');
  const [txnIngId, setTxnIngId] = useState(ingredients[0]?.id || '');
  const [txnQty, setTxnQty] = useState(10);
  const [txnUnitPrice, setTxnUnitPrice] = useState(100000);
  const [txnSupplier, setTxnSupplier] = useState('');
  const [txnReason, setTxnReason] = useState('');
  const [txnError, setTxnError] = useState('');

  // Modal Inventory Check
  const [showCheckModal, setShowCheckModal] = useState(false);
  const [checkNote, setCheckNote] = useState('');
  const [checkItemsInput, setCheckItemsInput] = useState<{ [ingId: string]: number }>({});

  // Confirm delete ingredient
  const [deleteTarget, setDeleteTarget] = useState<Ingredient | null>(null);

  const handleOpenIngModal = (ing?: Ingredient) => {
    if (ing) {
      setEditingIng(ing);
      setIngName(ing.name);
      setIngCategoryId(ing.categoryId);
      setIngUnit(ing.unit);
      setIngStock(ing.stockQuantity);
      setIngMinStock(ing.minStockQuantity);
      setIngCost(ing.costPrice);
    } else {
      setEditingIng(null);
      setIngName('');
      setIngCategoryId(ingredientCategories[0]?.id || '');
      setIngUnit('kg');
      setIngStock(10);
      setIngMinStock(5);
      setIngCost(50000);
    }
    setShowIngModal(true);
  };

  const handleSaveIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingName.trim()) return;
    if (editingIng) {
      updateIngredient({
        ...editingIng,
        name: ingName.trim(),
        categoryId: ingCategoryId,
        unit: ingUnit.trim(),
        stockQuantity: Number(ingStock),
        minStockQuantity: Number(ingMinStock),
        costPrice: Number(ingCost),
      });
    } else {
      addIngredient({
        name: ingName.trim(),
        categoryId: ingCategoryId,
        unit: ingUnit.trim(),
        stockQuantity: Number(ingStock),
        minStockQuantity: Number(ingMinStock),
        costPrice: Number(ingCost),
      });
    }
    setShowIngModal(false);
  };

  const handleSaveTxn = (e: React.FormEvent) => {
    e.preventDefault();
    setTxnError('');
    const res = createInventoryTransaction(
      txnIngId,
      txnType,
      Number(txnQty),
      txnType === 'import' ? Number(txnUnitPrice) : undefined,
      txnType === 'import' ? txnSupplier : undefined,
      txnType !== 'import' ? txnReason : undefined,
      currentUser?.fullName || 'Quản lý'
    );
    if (res.success) {
      setShowTxnModal(false);
      setTxnSupplier('');
      setTxnReason('');
    } else {
      setTxnError(res.message);
    }
  };

  const handleSaveCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const items = Object.entries(checkItemsInput).map(([ingId, actualQuantity]) => ({
      ingredientId: ingId,
      actualQuantity: Number(actualQuantity),
    }));
    saveInventoryCheck(currentUser?.fullName || 'Quản lý Admin', items, checkNote);
    setShowCheckModal(false);
    setCheckNote('');
  };

  const lowStockList = ingredients.filter((i) => i.stockQuantity <= i.minStockQuantity);
  const filteredIngredients = ingredients.filter((i) => {
    const matchesSearch = i.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = catFilter === 'all' || i.categoryId === catFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Quản lý kho nguyên vật liệu</h1>
          <p className="text-stone-500 text-sm">Theo dõi tồn kho lẩu, phiếu nhập kho, xuất kho và kiểm kê định kỳ</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTabSub('ingredients')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabSub === 'ingredients' ? 'bg-orange-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Tồn kho ({ingredients.length})
          </button>
          <button
            onClick={() => setActiveTabSub('import_export')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabSub === 'import_export' ? 'bg-orange-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Lịch sử nhập/xuất ({transactions.length})
          </button>
          <button
            onClick={() => setActiveTabSub('checks')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabSub === 'checks' ? 'bg-orange-600 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Kiểm kê kho ({inventoryChecks.length})
          </button>
        </div>
      </div>

      {lowStockList.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 shadow-sm">
          <h3 className="font-semibold text-amber-800 text-sm">Cảnh báo hết hàng / Tồn kho thấp ({lowStockList.length})</h3>
          <p className="text-xs text-amber-700 mt-1">
            Các nguyên liệu dưới mức tối thiểu: {lowStockList.map((i) => `${i.name} (${i.stockQuantity}/${i.minStockQuantity} ${i.unit})`).join(', ')}. Vui lòng tạo phiếu nhập kho bổ sung!
          </p>
        </div>
      )}

      {activeTabSub === 'ingredients' ? (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm nguyên liệu..."
                className="bg-stone-50 border border-stone-300 rounded-xl px-4 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-orange-600 focus:bg-white w-60"
              />
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
              >
                <option value="all">Tất cả nhóm NVL</option>
                {ingredientCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setTxnType('import');
                  setTxnError('');
                  setTxnIngId(ingredients[0]?.id || '');
                  setShowTxnModal(true);
                }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-2 rounded-xl font-medium text-xs transition"
              >
                + Phiếu nhập kho
              </button>
              <button
                onClick={() => {
                  setTxnType('export_waste');
                  setTxnError('');
                  setTxnIngId(ingredients[0]?.id || '');
                  setShowTxnModal(true);
                }}
                className="bg-stone-100 hover:bg-stone-200 text-stone-700 px-3 py-2 rounded-xl font-medium text-xs transition border border-stone-300"
              >
                - Phiếu xuất kho
              </button>
              <button
                onClick={() => {
                  const initial: { [id: string]: number } = {};
                  ingredients.forEach((i) => {
                    initial[i.id] = i.stockQuantity;
                  });
                  setCheckItemsInput(initial);
                  setShowCheckModal(true);
                }}
                className="bg-amber-600 hover:bg-amber-500 text-white px-3 py-2 rounded-xl font-medium text-xs transition"
              >
                Kiểm kê kho
              </button>
              <button
                onClick={() => handleOpenIngModal()}
                className="bg-orange-600 hover:bg-orange-500 text-white px-3 py-2 rounded-xl font-medium text-xs transition shadow-sm"
              >
                + Thêm nguyên liệu
              </button>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
                  <th className="p-4">Tên nguyên liệu</th>
                  <th className="p-4">Danh mục</th>
                  <th className="p-4">Tồn kho</th>
                  <th className="p-4">Mức tối thiểu</th>
                  <th className="p-4">Đơn giá vốn</th>
                  <th className="p-4">Trạng thái</th>
                  <th className="p-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-sm">
                {filteredIngredients.map((ing) => {
                  const cat = ingredientCategories.find((c) => c.id === ing.categoryId);
                  const isOut = ing.stockQuantity <= 0;
                  const isLow = ing.stockQuantity <= ing.minStockQuantity;
                  return (
                    <tr key={ing.id} className="hover:bg-stone-50 transition">
                      <td className="p-4 font-semibold text-stone-900">{ing.name}</td>
                      <td className="p-4 text-stone-600">{cat?.name || 'Chung'}</td>
                      <td className="p-4 font-bold text-stone-900">
                        {ing.stockQuantity} <span className="text-xs font-normal text-stone-500">{ing.unit}</span>
                      </td>
                      <td className="p-4 text-stone-500">
                        {ing.minStockQuantity} {ing.unit}
                      </td>
                      <td className="p-4 text-stone-700">{ing.costPrice.toLocaleString('vi-VN')} đ</td>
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
                          {isOut ? 'Hết hàng' : !isLow ? 'Đủ hàng' : 'Sắp hết'}
                        </span>
                      </td>
                      <td className="p-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => handleOpenIngModal(ing)}
                          className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition"
                        >
                          Sửa
                        </button>
                        <button
                          onClick={() => setDeleteTarget(ing)}
                          className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 text-xs font-medium transition"
                        >
                          Xóa
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTabSub === 'import_export' ? (
        <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto shadow-sm">
          <div className="p-4 border-b border-stone-200 flex justify-between items-center">
            <h2 className="font-semibold text-stone-900">Lịch sử giao dịch nhập kho & xuất kho</h2>
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
                <th className="p-4">Thời gian</th>
                <th className="p-4">Loại giao dịch</th>
                <th className="p-4">Nguyên liệu</th>
                <th className="p-4">Số lượng</th>
                <th className="p-4">Nhà cung cấp / Lý do</th>
                <th className="p-4">Nhân viên thực hiện</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 text-sm">
              {transactions.map((txn) => (
                <tr key={txn.id} className="hover:bg-stone-50 transition">
                  <td className="p-4 text-stone-500 text-xs">{new Date(txn.createdAt).toLocaleString('vi-VN')}</td>
                  <td className="p-4">
                    {txn.type === 'import' ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Nhập kho
                      </span>
                    ) : txn.type === 'export_waste' ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
                        Xuất hủy
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                        Xuất bếp
                      </span>
                    )}
                  </td>
                  <td className="p-4 font-semibold text-stone-900">{txn.ingredientName}</td>
                  <td className="p-4 font-bold text-stone-900">
                    {txn.type === 'import' ? '+' : '-'}
                    {txn.quantity}
                  </td>
                  <td className="p-4 text-stone-600 text-xs">{txn.supplier || txn.reason || '-'}</td>
                  <td className="p-4 text-stone-500 text-xs">{txn.staffName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex justify-between items-center">
            <h2 className="font-semibold text-stone-900">Lịch sử kiểm kê kho</h2>
            <button
              onClick={() => {
                const initial: { [id: string]: number } = {};
                ingredients.forEach((i) => {
                  initial[i.id] = i.stockQuantity;
                });
                setCheckItemsInput(initial);
                setShowCheckModal(true);
              }}
              className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition"
            >
              Thực hiện kiểm kê mới
            </button>
          </div>

          {inventoryChecks.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center text-stone-500 text-sm">
              Chưa có phiếu kiểm kê kho nào được ghi nhận.
            </div>
          ) : (
            <div className="space-y-4">
              {inventoryChecks.map((chk) => (
                <div key={chk.id} className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3 border-b border-stone-200 pb-3">
                    <div>
                      <span className="font-bold text-stone-900 text-base">Phiếu kiểm kê #{chk.id.slice(-6)}</span>
                      <span className="text-xs text-stone-500 ml-3">Người kiểm: {chk.staffName}</span>
                      {chk.note && <span className="text-xs text-amber-700 ml-3">({chk.note})</span>}
                    </div>
                    <span className="text-xs text-stone-500">{new Date(chk.createdAt).toLocaleString('vi-VN')}</span>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-stone-500 uppercase border-b border-stone-200 pb-2">
                        <th className="pb-2">Nguyên liệu</th>
                        <th className="pb-2">Hệ thống</th>
                        <th className="pb-2">Thực tế</th>
                        <th className="pb-2">Chênh lệch</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {chk.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 font-medium text-stone-900">{item.ingredientName}</td>
                          <td className="py-2 text-stone-600">{item.systemQuantity}</td>
                          <td className="py-2 text-stone-900 font-bold">{item.actualQuantity}</td>
                          <td className="py-2">
                            <span
                              className={
                                item.difference === 0
                                  ? 'text-stone-500'
                                  : item.difference > 0
                                  ? 'text-emerald-700 font-semibold'
                                  : 'text-red-700 font-semibold'
                              }
                            >
                              {item.difference > 0 ? `+${item.difference}` : item.difference}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal Add/Edit Ingredient */}
      {showIngModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-4">
              {editingIng ? 'Cập nhật nguyên liệu' : 'Thêm nguyên liệu mới'}
            </h2>
            <form onSubmit={handleSaveIngredient} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Tên nguyên liệu</label>
                <input
                  type="text"
                  value={ingName}
                  onChange={(e) => setIngName(e.target.value)}
                  placeholder="Ví dụ: Thịt bò Wagyu..."
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Danh mục</label>
                  <select
                    value={ingCategoryId}
                    onChange={(e) => setIngCategoryId(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                  >
                    {ingredientCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Đơn vị tính</label>
                  <input
                    type="text"
                    value={ingUnit}
                    onChange={(e) => setIngUnit(e.target.value)}
                    placeholder="kg / lít / gói..."
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Số lượng tồn</label>
                  <input
                    type="number"
                    value={ingStock}
                    onChange={(e) => setIngStock(Number(e.target.value))}
                    min={0}
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Tồn tối thiểu</label>
                  <input
                    type="number"
                    value={ingMinStock}
                    onChange={(e) => setIngMinStock(Number(e.target.value))}
                    min={0}
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Giá vốn (VNĐ)</label>
                  <input
                    type="number"
                    value={ingCost}
                    onChange={(e) => setIngCost(Number(e.target.value))}
                    step={1000}
                    min={0}
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowIngModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-medium transition shadow-sm"
                >
                  {editingIng ? 'Lưu thay đổi' : 'Thêm nguyên liệu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Transaction (Import / Export) */}
      {showTxnModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-4">
              {txnType === 'import' ? 'Tạo phiếu nhập kho' : 'Tạo phiếu xuất kho'}
            </h2>
            {txnError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs">
                {txnError}
              </div>
            )}
            <form onSubmit={handleSaveTxn} className="space-y-4">
              {txnType !== 'import' && (
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Loại phiếu xuất</label>
                  <select
                    value={txnType}
                    onChange={(e) => setTxnType(e.target.value as 'export_waste' | 'export_kitchen')}
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                  >
                    <option value="export_kitchen">Xuất chế biến bếp</option>
                    <option value="export_waste">Xuất hủy hàng hỏng / hết hạn</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Chọn nguyên liệu</label>
                <select
                  value={txnIngId}
                  onChange={(e) => setTxnIngId(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                >
                  {ingredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} (Tồn: {i.stockQuantity} {i.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Số lượng</label>
                <input
                  type="number"
                  value={txnQty}
                  onChange={(e) => setTxnQty(Number(e.target.value))}
                  min={1}
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                />
              </div>
              {txnType === 'import' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Đơn giá nhập (VNĐ)</label>
                    <input
                      type="number"
                      value={txnUnitPrice}
                      onChange={(e) => setTxnUnitPrice(Number(e.target.value))}
                      step={1000}
                      min={0}
                      required
                      className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">Nhà cung cấp / Ghi chú</label>
                    <input
                      type="text"
                      value={txnSupplier}
                      onChange={(e) => setTxnSupplier(e.target.value)}
                      placeholder="Công ty thực phẩm..."
                      className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Lý do xuất kho</label>
                  <input
                    type="text"
                    value={txnReason}
                    onChange={(e) => setTxnReason(e.target.value)}
                    placeholder="Xuất cho ca tối, hỏng do bảo quản..."
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-orange-600 focus:bg-white"
                  />
                </div>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTxnModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-medium transition shadow-sm"
                >
                  Xác nhận
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Inventory Check */}
      {showCheckModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] flex flex-col">
            <h2 className="text-xl font-bold text-stone-900 mb-4">Kiểm kê kho thực tế</h2>
            <form onSubmit={handleSaveCheck} className="flex-1 overflow-y-auto space-y-4 pr-1">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Ghi chú kiểm kê</label>
                <input
                  type="text"
                  value={checkNote}
                  onChange={(e) => setCheckNote(e.target.value)}
                  placeholder="Kiểm kê định kỳ cuối ngày..."
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-amber-600 focus:bg-white"
                />
              </div>
              <div className="space-y-2">
                {ingredients.map((ing) => {
                  const actual = checkItemsInput[ing.id] ?? ing.stockQuantity;
                  const diff = actual - ing.stockQuantity;
                  return (
                    <div
                      key={ing.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-stone-50 p-3 rounded-xl border border-stone-200"
                    >
                      <div>
                        <div className="font-semibold text-stone-900 text-sm">{ing.name}</div>
                        <div className="text-xs text-stone-500">
                          Hệ thống: {ing.stockQuantity} {ing.unit} | Chênh lệch:{' '}
                          <span className={diff === 0 ? 'text-stone-600' : diff > 0 ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'}>
                            {diff > 0 ? `+${diff}` : diff} {ing.unit}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-stone-500">Thực tế:</span>
                        <input
                          type="number"
                          value={actual}
                          onChange={(e) =>
                            setCheckItemsInput({ ...checkItemsInput, [ing.id]: Number(e.target.value) })
                          }
                          min={0}
                          required
                          className="w-24 bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-sm text-stone-900 font-bold text-center focus:outline-none focus:border-amber-600"
                        />
                        <span className="text-xs text-stone-500 w-10">{ing.unit}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-stone-200 sticky bottom-0 bg-white py-3">
                <button
                  type="button"
                  onClick={() => setShowCheckModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition shadow-sm"
                >
                  Xác nhận & Cập nhật tồn kho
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
            <h2 className="text-lg font-bold text-stone-900">Xác nhận xóa nguyên liệu</h2>
            <p className="text-sm text-stone-600">
              Bạn có chắc chắn muốn xóa nguyên liệu <span className="font-bold text-stone-900">&ldquo;{deleteTarget.name}&rdquo;</span>?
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
                onClick={() => {
                  deleteIngredient(deleteTarget.id);
                  setDeleteTarget(null);
                }}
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
