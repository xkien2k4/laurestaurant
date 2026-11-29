import React, { useRef, useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MenuCategory, MenuItem } from '../../types';
import { formatComboComponentsText, getComboComponents, parseComboText } from '../../utils/comboUtils';

export const MenuManagement: React.FC = () => {
  const {
    categories,
    menuItems,
    addCategory,
    updateCategory,
    toggleHideCategory,
    deleteCategory,
    addMenuItem,
    updateMenuItem,
    toggleItemAvailability,
    deleteMenuItem,
  } = useRestaurant();

  const [activeTabCat, setActiveTabCat] = useState<'categories' | 'items'>('items');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal Category state
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<MenuCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Modal Item state
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemCategoryId, setItemCategoryId] = useState(categories[0]?.id || '');
  const [itemPrice, setItemPrice] = useState(100000);
  const [itemUnit, setItemUnit] = useState('Nồi');
  const [itemDesc, setItemDesc] = useState('');
  const [itemImage, setItemImage] = useState('');
  const [itemIsCombo, setItemIsCombo] = useState(false);
  const [itemComboText, setItemComboText] = useState('');
  const [imageError, setImageError] = useState('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Confirm delete modal
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'cat' | 'item'; id: string; name: string } | null>(null);

  const handleOpenCatModal = (cat?: MenuCategory) => {
    if (cat) {
      setEditingCat(cat);
      setCatName(cat.name);
      setCatDesc(cat.description);
    } else {
      setEditingCat(null);
      setCatName('');
      setCatDesc('');
    }
    setShowCatModal(true);
  };

  const handleSaveCat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    if (editingCat) {
      updateCategory({ ...editingCat, name: catName.trim(), description: catDesc.trim() });
    } else {
      addCategory({ name: catName.trim(), description: catDesc.trim(), isHidden: false });
    }
    setShowCatModal(false);
  };

  const handleOpenItemModal = (item?: MenuItem) => {
    if (item) {
      setEditingItem(item);
      setItemName(item.name);
      setItemCategoryId(item.categoryId);
      setItemPrice(item.price);
      setItemUnit(item.unit || 'Nồi');
      setItemDesc(item.description);
      setItemImage(item.image || '');
      setItemIsCombo(!!item.isCombo);
      setItemComboText(formatComboComponentsText(item.comboItems));
    } else {
      setEditingItem(null);
      setItemName('');
      setItemCategoryId(selectedCategoryId !== 'all' ? selectedCategoryId : categories[0]?.id || '');
      setItemPrice(120000);
      setItemUnit('Nồi');
      setItemDesc('');
      setItemImage('');
      setItemIsCombo(false);
      setItemComboText('');
    }
    setImageError('');
    setIsProcessingImage(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setShowItemModal(true);
  };

  const handleSelectImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageError('Vui lòng chọn đúng định dạng tệp hình ảnh (JPG, PNG, WEBP...).');
      return;
    }

    setImageError('');
    setIsProcessingImage(true);

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setImageError('Không thể đọc tệp ảnh đã chọn.');
        setIsProcessingImage(false);
        return;
      }

      const img = new Image();
      img.onload = () => {
        const MAX_SIZE = 720;
        let width = img.width;
        let height = img.height;

        if (width > MAX_SIZE || height > MAX_SIZE) {
          if (width >= height) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          } else {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setItemImage(result);
          setIsProcessingImage(false);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        setItemImage(compressed);
        setIsProcessingImage(false);
      };
      img.onerror = () => {
        setImageError('Tệp ảnh bị lỗi hoặc không được trình duyệt hỗ trợ.');
        setIsProcessingImage(false);
      };
      img.src = result;
    };
    reader.onerror = () => {
      setImageError('Đã xảy ra lỗi khi tải ảnh từ thư viện.');
      setIsProcessingImage(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    const parsedComboItems = itemIsCombo
      ? parseComboText(itemComboText.trim() ? itemComboText : itemDesc)
      : undefined;
    if (editingItem) {
      updateMenuItem({
        ...editingItem,
        name: itemName.trim(),
        categoryId: itemCategoryId,
        price: Number(itemPrice),
        unit: itemUnit.trim(),
        description: itemDesc.trim(),
        image: itemImage.trim(),
        isCombo: itemIsCombo,
        comboItems: parsedComboItems,
      });
    } else {
      addMenuItem({
        name: itemName.trim(),
        categoryId: itemCategoryId,
        price: Number(itemPrice),
        unit: itemUnit.trim(),
        description: itemDesc.trim(),
        image: itemImage.trim(),
        isCombo: itemIsCombo,
        comboItems: parsedComboItems,
        isAvailable: true,
      });
    }
    setShowItemModal(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'cat') {
      deleteCategory(deleteTarget.id);
    } else {
      deleteMenuItem(deleteTarget.id);
    }
    setDeleteTarget(null);
  };

  const filteredItems = menuItems.filter((m) => {
    const matchesCat = selectedCategoryId === 'all' || m.categoryId === selectedCategoryId;
    const matchesSearch = m.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Quản lý danh mục & Món ăn</h1>
          <p className="text-stone-500 text-sm">Thêm sửa xóa danh mục lẩu, combo, giá món và trạng thái phục vụ</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTabCat('items')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabCat === 'items' ? 'bg-red-700 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Món ăn lẩu ({menuItems.length})
          </button>
          <button
            onClick={() => setActiveTabCat('categories')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTabCat === 'categories' ? 'bg-red-700 text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Danh mục ({categories.length})
          </button>
        </div>
      </div>

      {activeTabCat === 'items' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm món lẩu..."
                className="bg-stone-50 border border-stone-300 rounded-xl px-4 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-red-600 focus:bg-white w-64"
              />
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600 focus:bg-white"
              >
                <option value="all">Tất cả danh mục</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => handleOpenItemModal()}
              className="bg-red-700 hover:bg-red-600 text-white px-4 py-2 rounded-xl font-medium text-sm shadow-sm transition"
            >
              + Thêm món ăn mới
            </button>
          </div>

          {filteredItems.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center text-stone-500 text-sm">
              Không tìm thấy món ăn phù hợp với bộ lọc.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredItems.map((item) => {
                const cat = categories.find((c) => c.id === item.categoryId);
                return (
                  <div
                    key={item.id}
                    className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm flex flex-col justify-between group hover:border-red-300 hover:shadow-md transition"
                  >
                    <div>
                      <div className="h-40 w-full relative overflow-hidden bg-stone-100">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs uppercase tracking-wider">
                            Chưa có ảnh món
                          </div>
                        )}
                        <div className="absolute top-3 right-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md ${
                              item.isAvailable
                                ? 'bg-emerald-50/95 text-emerald-700 border border-emerald-300'
                                : 'bg-red-50/95 text-red-700 border border-red-300'
                            }`}
                          >
                            {item.isAvailable ? 'Đang bán' : 'Tạm hết món'}
                          </span>
                        </div>
                        <div className="absolute top-3 left-3 flex gap-1">
                          <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-white/90 text-stone-700 backdrop-blur-md border border-stone-200">
                            {cat?.name || 'Danh mục'}
                          </span>
                          {item.isCombo && (
                            <span className="px-2 py-1 rounded-full text-xs font-bold bg-amber-600 text-white shadow-sm">
                              Combo
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="p-4">
                        <h3 className="font-bold text-stone-900 text-base mb-1.5">{item.name}</h3>
                        {item.isCombo ? (
                          <div className="mb-3 rounded-xl bg-amber-50/70 border border-amber-200/80 p-2.5 space-y-1">
                            <div className="text-[10px] font-bold text-amber-900 uppercase tracking-wide">
                              Combo gồm có ({getComboComponents(item).length} món):
                            </div>
                            <ul className="space-y-0.5 text-xs text-stone-700">
                              {getComboComponents(item).map((part, idx) => (
                                <li key={idx} className="flex items-start justify-between gap-2">
                                  <span>&bull; {part.name}</span>
                                  <span className="text-[11px] font-bold text-amber-800 whitespace-nowrap shrink-0">
                                    {part.quantity}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <p className="text-stone-500 text-xs line-clamp-2 mb-3">{item.description}</p>
                        )}
                        <div className="flex items-center justify-between">
                          <span className="text-lg font-extrabold text-red-700">{item.price.toLocaleString('vi-VN')} đ</span>
                          <span className="text-xs text-stone-500">Đơn vị: {item.unit}</span>
                        </div>
                      </div>
                    </div>
                    <div className="px-4 py-3 bg-stone-50 border-t border-stone-200 flex items-center justify-between gap-2">
                      <button
                        onClick={() => toggleItemAvailability(item.id)}
                        className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition ${
                          item.isAvailable
                            ? 'bg-white text-amber-700 border-amber-300 hover:bg-amber-50'
                            : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                        }`}
                      >
                        {item.isAvailable ? 'Đánh dấu hết' : 'Mở bán lại'}
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenItemModal(item)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium transition"
                        >
                          Sửa
                        </button>
                        <button
                          onClick={() => setDeleteTarget({ type: 'item', id: item.id, name: item.name })}
                          className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 hover:bg-red-50 text-stone-600 hover:text-red-700 hover:border-red-200 text-xs font-medium transition"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
            <h2 className="font-semibold text-stone-900">Danh sách danh mục thực đơn</h2>
            <button
              onClick={() => handleOpenCatModal()}
              className="bg-red-700 hover:bg-red-600 text-white px-4 py-2 rounded-xl font-medium text-sm shadow-sm transition"
            >
              + Thêm danh mục
            </button>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
                  <th className="p-4">Tên danh mục</th>
                  <th className="p-4">Mô tả</th>
                  <th className="p-4">Số lượng món</th>
                  <th className="p-4">Trạng thái</th>
                  <th className="p-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-sm">
                {categories.map((cat) => {
                  const count = menuItems.filter((m) => m.categoryId === cat.id).length;
                  return (
                    <tr key={cat.id} className="hover:bg-stone-50 transition">
                      <td className="p-4 font-semibold text-stone-900">{cat.name}</td>
                      <td className="p-4 text-stone-600">{cat.description}</td>
                      <td className="p-4 text-stone-500">{count} món</td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                            !cat.isHidden
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-stone-100 text-stone-500 border border-stone-200'
                          }`}
                        >
                          {!cat.isHidden ? 'Hiển thị' : 'Đang ẩn'}
                        </span>
                      </td>
                      <td className="p-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => toggleHideCategory(cat.id)}
                          className={`px-3 py-1 rounded-lg border text-xs font-medium transition ${
                            !cat.isHidden
                              ? 'bg-white text-amber-700 border-amber-300 hover:bg-amber-50'
                              : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                          }`}
                        >
                          {!cat.isHidden ? 'Ẩn' : 'Hiện'}
                        </button>
                        <button
                          onClick={() => handleOpenCatModal(cat)}
                          className="px-3 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition"
                        >
                          Sửa
                        </button>
                        <button
                          onClick={() => setDeleteTarget({ type: 'cat', id: cat.id, name: cat.name })}
                          className="px-3 py-1 rounded-lg bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 text-xs font-medium transition"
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
      )}

      {/* Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-4">
              {editingCat ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
            </h2>
            <form onSubmit={handleSaveCat} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Tên danh mục</label>
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Ví dụ: Lẩu đặc biệt..."
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Mô tả</label>
                <textarea
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Mô tả ngắn về danh mục..."
                  rows={3}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600 focus:bg-white"
                ></textarea>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-sm font-medium transition shadow-sm"
                >
                  {editingCat ? 'Lưu thay đổi' : 'Thêm danh mục'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-4">
              {editingItem ? 'Chỉnh sửa món ăn' : 'Thêm món ăn mới'}
            </h2>
            <form onSubmit={handleSaveItem} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Tên món ăn / Combo</label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Ví dụ: Lẩu Thái Tom Yum..."
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600 focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Danh mục</label>
                  <select
                    value={itemCategoryId}
                    onChange={(e) => setItemCategoryId(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600 focus:bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Giá bán (VNĐ)</label>
                  <input
                    type="number"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(Number(e.target.value))}
                    step={5000}
                    min={0}
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600 focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Đơn vị tính</label>
                <input
                  type="text"
                  value={itemUnit}
                  onChange={(e) => setItemUnit(e.target.value)}
                  placeholder="Nồi / Đĩa / Chai / Combo..."
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Hình ảnh món ăn</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelectImageFile}
                  className="hidden"
                />
                <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 flex items-center gap-4">
                  <div className="w-24 h-20 rounded-lg overflow-hidden bg-stone-200 border border-stone-300 shrink-0 flex items-center justify-center">
                    {itemImage ? (
                      <img src={itemImage} alt="Xem trước ảnh món" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[11px] text-stone-500 text-center px-2">Chưa có ảnh</span>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isProcessingImage}
                        className="px-3.5 py-2 rounded-lg bg-white hover:bg-red-50 text-red-700 border border-red-300 text-xs font-semibold transition disabled:opacity-60"
                      >
                        {isProcessingImage
                          ? 'Đang xử lý ảnh...'
                          : itemImage
                          ? 'Chọn ảnh khác từ thư viện'
                          : 'Chọn ảnh từ thư viện'}
                      </button>
                      {itemImage && (
                        <button
                          type="button"
                          onClick={() => {
                            setItemImage('');
                            setImageError('');
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          className="px-3 py-2 rounded-lg bg-white hover:bg-stone-100 text-stone-600 border border-stone-300 text-xs font-medium transition"
                        >
                          Xóa ảnh
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Hỗ trợ ảnh JPG, PNG, WEBP từ thư viện ảnh trên máy tính hoặc điện thoại.
                    </p>
                    {imageError && <p className="text-[11px] text-red-600 font-medium">{imageError}</p>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="isCombo"
                  type="checkbox"
                  checked={itemIsCombo}
                  onChange={(e) => setItemIsCombo(e.target.checked)}
                  className="rounded border-stone-300"
                />
                <label htmlFor="isCombo" className="text-xs text-stone-700">
                  Đánh dấu là Combo / Set lẩu ưu đãi
                </label>
              </div>
              {itemIsCombo && (
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Thành phần món trong Combo (mỗi dòng 1 món)
                  </label>
                  <textarea
                    value={itemComboText}
                    onChange={(e) => setItemComboText(e.target.value)}
                    placeholder={'1 nồi Lẩu Thái Tom Yum\n2 đĩa Ba chỉ bò Mỹ\n1 đĩa Tôm sú tươi\n1 rổ Rau & nấm'}
                    rows={3}
                    className="w-full bg-amber-50/50 border border-amber-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-red-600 focus:bg-white"
                  ></textarea>
                  <p className="text-[11px] text-stone-500 mt-1">
                    Nhân viên phục vụ và Bếp sẽ bấm vào Combo để xem danh sách món chi tiết này.
                  </p>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Mô tả món ăn</label>
                <textarea
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  placeholder="Mô tả hương vị, nguyên liệu..."
                  rows={2}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600 focus:bg-white"
                ></textarea>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-sm font-medium transition shadow-sm"
                >
                  {editingItem ? 'Lưu thay đổi' : 'Thêm món ăn'}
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
              Bạn có chắc chắn muốn xóa {deleteTarget.type === 'cat' ? 'danh mục' : 'món ăn'}{' '}
              <span className="font-bold text-stone-900">&ldquo;{deleteTarget.name}&rdquo;</span>? Thao tác này không làm mất dữ liệu lịch sử hóa đơn.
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
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
