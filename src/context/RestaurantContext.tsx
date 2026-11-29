import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  User,
  UserRole,
  MenuCategory,
  MenuItem,
  RestaurantArea,
  RestaurantTable,
  Reservation,
  Order,
  OrderStatus,
  Invoice,
  PaymentMethod,
  IngredientCategory,
  Ingredient,
  InventoryTransaction,
  TransactionType,
  InventoryCheck,
  StaffShift,
  ShiftStatus,
} from '../types';
import {
  INITIAL_USERS,
  INITIAL_CATEGORIES,
  INITIAL_MENU_ITEMS,
  INITIAL_AREAS,
  INITIAL_TABLES,
  INITIAL_RESERVATIONS,
  INITIAL_ORDERS,
  INITIAL_INVOICES,
  INITIAL_ING_CATEGORIES,
  INITIAL_INGREDIENTS,
  INITIAL_TRANSACTIONS,
  INITIAL_SHIFTS,
} from '../data/mockData';
import {
  checkReservationTableConflict,
  formatHoldStartTime,
  getEffectiveTableInfo,
  getReservationTimingInfo,
} from '../utils/tableAvailability';

export interface ActionResult {
  success: boolean;
  message: string;
}

export interface ToastNotice {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface RestaurantContextType {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  users: User[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  areas: RestaurantArea[];
  tables: RestaurantTable[];
  reservations: Reservation[];
  orders: Order[];
  invoices: Invoice[];
  ingredientCategories: IngredientCategory[];
  ingredients: Ingredient[];
  transactions: InventoryTransaction[];
  inventoryChecks: InventoryCheck[];
  shifts: StaffShift[];
  toasts: ToastNotice[];
  notify: (message: string, type?: ToastNotice['type']) => void;
  dismissToast: (id: string) => void;

  nowMs: number;

  // Auth
  login: (username: string, password: string) => ActionResult;
  register: (
    username: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string,
    email?: string,
    allowAdmin?: boolean
  ) => ActionResult;
  logout: () => void;
  updateUser: (user: User) => ActionResult;
  deleteUser: (userId: string) => ActionResult;
  toggleLockUser: (userId: string) => ActionResult;

  // Menu
  addCategory: (category: Omit<MenuCategory, 'id'>) => void;
  updateCategory: (category: MenuCategory) => void;
  toggleHideCategory: (categoryId: string) => void;
  deleteCategory: (categoryId: string) => ActionResult;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  updateMenuItem: (item: MenuItem) => void;
  toggleItemAvailability: (itemId: string) => void;
  deleteMenuItem: (itemId: string) => void;

  // Area & Table
  addArea: (area: Omit<RestaurantArea, 'id'>) => void;
  updateArea: (area: RestaurantArea) => void;
  toggleHideArea: (areaId: string) => void;
  deleteArea: (areaId: string) => ActionResult;
  addTable: (table: Omit<RestaurantTable, 'id'>) => void;
  updateTable: (table: RestaurantTable) => void;
  deleteTable: (tableId: string) => ActionResult;
  updateTableStatus: (tableId: string, status: RestaurantTable['status']) => void;

  // Reservation
  addReservation: (res: Omit<Reservation, 'id' | 'createdAt' | 'status'>) => ActionResult;
  updateReservationStatus: (resId: string, status: Reservation['status']) => void;
  assignReservationTable: (resId: string, tableId: string) => ActionResult;
  convertReservationToOrder: (
    reservationId: string,
    staffName: string
  ) => { success: boolean; message: string; order?: Order };

  // Order
  openEmptyTable: (
    tableId: string,
    guestCount: number,
    staffName: string
  ) => { success: boolean; message: string; order?: Order };
  createOrder: (
    tableId: string,
    staffName: string,
    guestCount: number,
    items: { menuItemId: string; quantity: number; note?: string }[],
    note?: string
  ) => { success: boolean; message: string; order?: Order };
  addItemsToOrder: (
    orderId: string,
    items: { menuItemId: string; quantity: number; note?: string }[],
    note?: string
  ) => ActionResult;
  updateOrderGuestCount: (orderId: string, guestCount: number) => void;
  updateOrderItemStatus: (orderId: string, itemId: string, status: OrderStatus) => void;
  updateOrderItemQuantity: (orderId: string, itemId: string, quantity: number) => void;
  removeOrderItem: (orderId: string, itemId: string) => void;
  cancelOrder: (orderId: string) => void;

  // Checkout & Invoice
  checkoutOrder: (
    orderId: string,
    paymentMethod: PaymentMethod,
    discountType: 'percent' | 'amount',
    discountValue: number,
    customerPaid: number,
    staffName: string
  ) => { success: boolean; message: string; invoice?: Invoice };

  // Inventory
  addIngredient: (ing: Omit<Ingredient, 'id'>) => void;
  updateIngredient: (ing: Ingredient) => void;
  deleteIngredient: (ingId: string) => void;
  createInventoryTransaction: (
    ingId: string,
    type: TransactionType,
    quantity: number,
    unitPrice?: number,
    supplier?: string,
    reason?: string,
    staffName?: string
  ) => ActionResult;
  saveInventoryCheck: (
    staffName: string,
    items: { ingredientId: string; actualQuantity: number; note?: string }[],
    note?: string
  ) => void;

  // Shifts
  addShift: (shift: Omit<StaffShift, 'id'>) => ActionResult;
  updateShiftStatus: (shiftId: string, status: ShiftStatus) => void;
  deleteShift: (shiftId: string) => void;
}

const RestaurantContext = createContext<RestaurantContextType | undefined>(undefined);

export const RestaurantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const notify = (message: string, type: ToastNotice['type'] = 'info') => {
    const id = 'toast_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('laur_current_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('laur_users');
    if (saved) {
      const parsed: User[] = JSON.parse(saved);
      return parsed.map((u) => ({ ...u, password: u.password || '123' }));
    }
    return INITIAL_USERS;
  });

  const [categories, setCategories] = useState<MenuCategory[]>(() => {
    const saved = localStorage.getItem('laur_categories');
    return saved ? JSON.parse(saved) : INITIAL_CATEGORIES;
  });

  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    const saved = localStorage.getItem('laur_menu_items');
    const seedVersion = localStorage.getItem('laur_menu_seed_version');
    if (saved) {
      const parsed: MenuItem[] = JSON.parse(saved);
      const hydrated = parsed.map((item) => {
        if (item.isCombo && (!item.comboItems || item.comboItems.length === 0)) {
          const fallback = INITIAL_MENU_ITEMS.find((m) => m.id === item.id);
          if (fallback?.comboItems) {
            return { ...item, comboItems: fallback.comboItems };
          }
        }
        return item;
      });

      if (seedVersion !== 'v2_70items') {
        const existingIds = new Set(hydrated.map((m) => m.id));
        const missingDefaults = INITIAL_MENU_ITEMS.filter((m) => !existingIds.has(m.id));
        localStorage.setItem('laur_menu_seed_version', 'v2_70items');
        return [...hydrated, ...missingDefaults];
      }
      return hydrated;
    }
    localStorage.setItem('laur_menu_seed_version', 'v2_70items');
    return INITIAL_MENU_ITEMS;
  });

  const [areas, setAreas] = useState<RestaurantArea[]>(() => {
    const saved = localStorage.getItem('laur_areas');
    return saved ? JSON.parse(saved) : INITIAL_AREAS;
  });

  const [tables, setTables] = useState<RestaurantTable[]>(() => {
    const saved = localStorage.getItem('laur_tables');
    return saved ? JSON.parse(saved) : INITIAL_TABLES;
  });

  const [reservations, setReservations] = useState<Reservation[]>(() => {
    const saved = localStorage.getItem('laur_reservations');
    return saved ? JSON.parse(saved) : INITIAL_RESERVATIONS;
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('laur_orders');
    if (saved) {
      const parsed: Order[] = JSON.parse(saved);
      return parsed.map((o) => ({
        ...o,
        guestCount: o.guestCount || 2,
        items: o.items.map((it) => ({ ...it, createdAt: it.createdAt || o.createdAt })),
      }));
    }
    return INITIAL_ORDERS;
  });

  const [invoices, setInvoices] = useState<Invoice[]>(() => {
    const saved = localStorage.getItem('laur_invoices');
    if (saved) {
      const parsed: Invoice[] = JSON.parse(saved);
      return parsed.map((inv) => ({
        ...inv,
        paymentMethod: (inv.paymentMethod as string) === 'card' ? 'transfer' : inv.paymentMethod,
        discountType: inv.discountType || 'percent',
        discountValue: inv.discountValue ?? 0,
        customerPaid: inv.customerPaid ?? inv.totalAmount,
        changeAmount: inv.changeAmount ?? 0,
      }));
    }
    return INITIAL_INVOICES;
  });

  const [ingredientCategories] = useState<IngredientCategory[]>(() => {
    const saved = localStorage.getItem('laur_ing_categories');
    return saved ? JSON.parse(saved) : INITIAL_ING_CATEGORIES;
  });

  const [ingredients, setIngredients] = useState<Ingredient[]>(() => {
    const saved = localStorage.getItem('laur_ingredients');
    return saved ? JSON.parse(saved) : INITIAL_INGREDIENTS;
  });

  const [transactions, setTransactions] = useState<InventoryTransaction[]>(() => {
    const saved = localStorage.getItem('laur_transactions');
    return saved ? JSON.parse(saved) : INITIAL_TRANSACTIONS;
  });

  const [inventoryChecks, setInventoryChecks] = useState<InventoryCheck[]>(() => {
    const saved = localStorage.getItem('laur_inventory_checks');
    return saved ? JSON.parse(saved) : [];
  });

  const [shifts, setShifts] = useState<StaffShift[]>(() => {
    const saved = localStorage.getItem('laur_shifts');
    return saved ? JSON.parse(saved) : INITIAL_SHIFTS;
  });

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const syncNow = () => setNowMs(Date.now());
    const timer = setInterval(syncNow, 10_000);
    window.addEventListener('focus', syncNow);
    document.addEventListener('visibilitychange', syncNow);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', syncNow);
      document.removeEventListener('visibilitychange', syncNow);
    };
  }, []);

  const generateUniqueOrderId = (existingOrders: Order[]) => {
    let candidate = '';
    do {
      candidate = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
    } while (existingOrders.some((o) => o.id === candidate));
    return candidate;
  };

  const generateUniqueInvoiceId = (existingInvoices: Invoice[]) => {
    let candidate = '';
    do {
      candidate = 'INV-' + Math.floor(1000 + Math.random() * 9000);
    } while (existingInvoices.some((inv) => inv.id === candidate));
    return candidate;
  };

  useEffect(() => {
    localStorage.setItem('laur_current_user', JSON.stringify(currentUser));
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('laur_users', JSON.stringify(users));
    localStorage.setItem('laur_categories', JSON.stringify(categories));
    localStorage.setItem('laur_menu_items', JSON.stringify(menuItems));
    localStorage.setItem('laur_areas', JSON.stringify(areas));
    localStorage.setItem('laur_tables', JSON.stringify(tables));
    localStorage.setItem('laur_reservations', JSON.stringify(reservations));
    localStorage.setItem('laur_orders', JSON.stringify(orders));
    localStorage.setItem('laur_invoices', JSON.stringify(invoices));
    localStorage.setItem('laur_ingredients', JSON.stringify(ingredients));
    localStorage.setItem('laur_transactions', JSON.stringify(transactions));
    localStorage.setItem('laur_inventory_checks', JSON.stringify(inventoryChecks));
    localStorage.setItem('laur_shifts', JSON.stringify(shifts));
  }, [users, categories, menuItems, areas, tables, reservations, orders, invoices, ingredients, transactions, inventoryChecks, shifts]);

  // Auth Methods
  const login = (username: string, password: string): ActionResult => {
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      return { success: false, message: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' };
    }
    const found = users.find((u) => u.username.toLowerCase() === trimmedUser.toLowerCase());
    if (!found) {
      return { success: false, message: 'Tài khoản không tồn tại trong hệ thống.' };
    }
    if (found.status === 'locked') {
      return { success: false, message: 'Tài khoản này đã bị khóa. Vui lòng liên hệ Quản lý.' };
    }
    if (found.password !== password) {
      return { success: false, message: 'Mật khẩu không chính xác.' };
    }
    setCurrentUser(found);
    notify(`Đăng nhập thành công. Xin chào ${found.fullName}!`, 'success');
    return { success: true, message: 'Đăng nhập thành công!' };
  };

  const register = (
    username: string,
    password: string,
    fullName: string,
    role: UserRole,
    phone?: string,
    email?: string,
    allowAdmin: boolean = false
  ): ActionResult => {
    const trimmedUser = username.trim();
    if (!trimmedUser || !fullName.trim()) {
      return { success: false, message: 'Vui lòng nhập đầy đủ tên đăng nhập và họ tên.' };
    }
    if (password.length < 3) {
      return { success: false, message: 'Mật khẩu phải có ít nhất 3 ký tự.' };
    }
    if (users.some((u) => u.username.toLowerCase() === trimmedUser.toLowerCase())) {
      return { success: false, message: 'Tên đăng nhập đã tồn tại trong hệ thống!' };
    }
    if (role === 'admin' && !allowAdmin) {
      return { success: false, message: 'Không cho phép tự đăng ký tài khoản Quản trị viên (Admin)!' };
    }
    const newUser: User = {
      id: 'u_' + Date.now(),
      username: trimmedUser,
      password,
      fullName: fullName.trim(),
      role,
      phone,
      email,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    setUsers([...users, newUser]);
    notify(`Đã tạo tài khoản "${trimmedUser}" thành công.`, 'success');
    return { success: true, message: 'Đăng ký tài khoản thành công!' };
  };

  const logout = () => {
    setCurrentUser(null);
  };

  const updateUser = (updated: User): ActionResult => {
    if (!updated.fullName.trim()) {
      return { success: false, message: 'Họ và tên không được để trống.' };
    }
    setUsers(users.map((u) => (u.id === updated.id ? updated : u)));
    if (currentUser?.id === updated.id) {
      setCurrentUser(updated);
    }
    notify(`Đã cập nhật thông tin tài khoản "${updated.fullName}".`, 'success');
    return { success: true, message: 'Cập nhật tài khoản thành công!' };
  };

  const deleteUser = (userId: string): ActionResult => {
    const target = users.find((u) => u.id === userId);
    if (!target) {
      return { success: false, message: 'Không tìm thấy tài khoản.' };
    }
    if (currentUser?.id === userId) {
      notify('Không thể xóa tài khoản đang đăng nhập!', 'error');
      return { success: false, message: 'Không thể xóa tài khoản đang đăng nhập!' };
    }
    if (target.role === 'admin' && users.filter((u) => u.role === 'admin').length <= 1) {
      notify('Không thể xóa tài khoản Admin cuối cùng của hệ thống!', 'error');
      return { success: false, message: 'Không thể xóa tài khoản Admin cuối cùng của hệ thống!' };
    }
    setUsers(users.filter((u) => u.id !== userId));
    notify(`Đã xóa tài khoản "${target.fullName}".`, 'success');
    return { success: true, message: 'Đã xóa tài khoản thành công.' };
  };

  const toggleLockUser = (userId: string): ActionResult => {
    if (userId === currentUser?.id) {
      notify('Không thể khóa tài khoản đang đăng nhập!', 'error');
      return { success: false, message: 'Không thể khóa tài khoản đang đăng nhập!' };
    }
    const target = users.find((u) => u.id === userId);
    if (!target) {
      return { success: false, message: 'Không tìm thấy tài khoản.' };
    }
    const nextStatus: 'active' | 'locked' = target.status === 'active' ? 'locked' : 'active';
    setUsers(users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)));
    notify(nextStatus === 'locked' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.', 'info');
    return { success: true, message: 'Cập nhật trạng thái thành công.' };
  };

  // Menu Methods
  const addCategory = (cat: Omit<MenuCategory, 'id'>) => {
    const newCat: MenuCategory = { id: 'cat_' + Date.now(), ...cat };
    setCategories([...categories, newCat]);
    notify(`Đã thêm danh mục "${cat.name}".`, 'success');
  };

  const updateCategory = (cat: MenuCategory) => {
    setCategories(categories.map((c) => (c.id === cat.id ? cat : c)));
    notify(`Đã cập nhật danh mục "${cat.name}".`, 'success');
  };

  const toggleHideCategory = (categoryId: string) => {
    const target = categories.find((c) => c.id === categoryId);
    setCategories(categories.map((c) => (c.id === categoryId ? { ...c, isHidden: !c.isHidden } : c)));
    if (target) {
      notify(target.isHidden ? `Đã hiển thị danh mục "${target.name}".` : `Đã ẩn danh mục "${target.name}".`, 'info');
    }
  };

  const deleteCategory = (categoryId: string): ActionResult => {
    if (menuItems.some((m) => m.categoryId === categoryId)) {
      const msg = 'Không thể xóa danh mục đang chứa món ăn! Vui lòng xóa hoặc chuyển món trước.';
      notify(msg, 'error');
      return { success: false, message: msg };
    }
    setCategories(categories.filter((c) => c.id !== categoryId));
    notify('Đã xóa danh mục thành công.', 'success');
    return { success: true, message: 'Đã xóa danh mục thành công.' };
  };

  const addMenuItem = (item: Omit<MenuItem, 'id'>) => {
    const newItem: MenuItem = { id: 'm_' + Date.now(), ...item };
    setMenuItems([...menuItems, newItem]);
    notify(`Đã thêm món "${item.name}" vào thực đơn.`, 'success');
  };

  const updateMenuItem = (item: MenuItem) => {
    setMenuItems(menuItems.map((m) => (m.id === item.id ? item : m)));
    notify(`Đã cập nhật món "${item.name}".`, 'success');
  };

  const toggleItemAvailability = (itemId: string) => {
    const target = menuItems.find((m) => m.id === itemId);
    setMenuItems(menuItems.map((m) => (m.id === itemId ? { ...m, isAvailable: !m.isAvailable } : m)));
    if (target) {
      notify(
        target.isAvailable ? `Đã đánh dấu "${target.name}" Tạm hết món.` : `Đã mở bán lại "${target.name}".`,
        'info'
      );
    }
  };

  const deleteMenuItem = (itemId: string) => {
    setMenuItems(menuItems.filter((m) => m.id !== itemId));
    notify('Đã xóa món ăn khỏi thực đơn.', 'success');
  };

  // Area & Table Methods
  const addArea = (area: Omit<RestaurantArea, 'id'>) => {
    const newArea: RestaurantArea = { id: 'area_' + Date.now(), ...area };
    setAreas([...areas, newArea]);
    notify(`Đã thêm khu vực "${area.name}".`, 'success');
  };

  const updateArea = (area: RestaurantArea) => {
    setAreas(areas.map((a) => (a.id === area.id ? area : a)));
    notify(`Đã cập nhật khu vực "${area.name}".`, 'success');
  };

  const toggleHideArea = (areaId: string) => {
    const target = areas.find((a) => a.id === areaId);
    setAreas(areas.map((a) => (a.id === areaId ? { ...a, isHidden: !a.isHidden } : a)));
    if (target) {
      notify(target.isHidden ? `Đã mở lại khu vực "${target.name}".` : `Đã ẩn khu vực "${target.name}".`, 'info');
    }
  };

  const deleteArea = (areaId: string): ActionResult => {
    if (tables.some((t) => t.areaId === areaId)) {
      const msg = 'Khu vực này vẫn còn bàn ăn. Vui lòng chuyển hoặc xóa bàn trước khi xóa khu vực!';
      notify(msg, 'error');
      return { success: false, message: msg };
    }
    setAreas(areas.filter((a) => a.id !== areaId));
    notify('Đã xóa khu vực thành công.', 'success');
    return { success: true, message: 'Đã xóa khu vực thành công.' };
  };

  const addTable = (table: Omit<RestaurantTable, 'id'>) => {
    const newTable: RestaurantTable = { id: 't_' + Date.now(), ...table };
    setTables([...tables, newTable]);
    notify(`Đã thêm "${table.name}".`, 'success');
  };

  const updateTable = (table: RestaurantTable) => {
    setTables(tables.map((t) => (t.id === table.id ? table : t)));
    notify(`Đã cập nhật "${table.name}".`, 'success');
  };

  const deleteTable = (tableId: string): ActionResult => {
    if (orders.some((o) => o.tableId === tableId && o.status !== 'completed' && o.status !== 'cancelled')) {
      const msg = 'Không thể xóa bàn đang có order chưa hoàn thành!';
      notify(msg, 'error');
      return { success: false, message: msg };
    }
    if (
      reservations.some(
        (r) =>
          r.tableId === tableId &&
          (r.status === 'pending' || r.status === 'confirmed' || r.status === 'arrived')
      )
    ) {
      const msg = 'Không thể xóa bàn đang có lịch đặt trước chưa hoàn tất!';
      notify(msg, 'error');
      return { success: false, message: msg };
    }
    setTables(tables.filter((t) => t.id !== tableId));
    notify('Đã xóa bàn ăn thành công.', 'success');
    return { success: true, message: 'Đã xóa bàn ăn thành công.' };
  };

  const updateTableStatus = (tableId: string, status: RestaurantTable['status']) => {
    setTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, status } : t)));
  };

  const recomputeTableStoredStatus = (
    tableId: string,
    nextOrders: Order[],
    nextReservations: Reservation[],
    refTimeMs: number = Date.now()
  ) => {
    const target = tables.find((t) => t.id === tableId);
    if (!target) return;
    const info = getEffectiveTableInfo({ ...target, status: 'empty' }, nextOrders, nextReservations, refTimeMs);
    updateTableStatus(tableId, info.effectiveStatus);
  };

  // Reservation Methods
  const addReservation = (resData: Omit<Reservation, 'id' | 'createdAt' | 'status'>): ActionResult => {
    if (!resData.customerName.trim() || !resData.phone.trim()) {
      return { success: false, message: 'Vui lòng nhập đầy đủ tên khách hàng và số điện thoại.' };
    }
    if (!resData.guestCount || resData.guestCount < 1) {
      return { success: false, message: 'Số lượng khách phải từ 1 người trở lên.' };
    }

    const currentNow = Date.now();
    if (resData.tableId) {
      const conflict = checkReservationTableConflict(
        resData.tableId,
        resData.date,
        resData.time,
        reservations,
        orders,
        currentNow
      );
      if (!conflict.valid) {
        notify(conflict.reason || 'Không thể đặt bàn này.', 'error');
        return { success: false, message: conflict.reason || 'Không thể đặt bàn này.' };
      }
    }

    const newRes: Reservation = {
      id: 'res_' + Date.now(),
      ...resData,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    const nextReservations = [newRes, ...reservations];
    setReservations(nextReservations);
    setNowMs(currentNow);

    const timing = getReservationTimingInfo(newRes, currentNow);
    if (resData.tableId) {
      recomputeTableStoredStatus(resData.tableId, orders, nextReservations, currentNow);
    }

    if (timing && timing.phase === 'upcoming_free') {
      const holdStart = formatHoldStartTime(timing.holdStartMs);
      notify(
        `Đã đặt bàn cho "${resData.customerName}" lúc ${resData.time}. Bàn sẽ giữ chỗ từ ${holdStart} (trước đó vẫn phục vụ khách vãng lai bình thường).`,
        'success'
      );
    } else {
      notify(`Đã tạo lịch đặt bàn cho khách "${resData.customerName}" lúc ${resData.time}.`, 'success');
    }
    return { success: true, message: 'Tạo đặt bàn thành công!' };
  };

  const updateReservationStatus = (resId: string, status: Reservation['status']) => {
    const currentNow = Date.now();
    const target = reservations.find((r) => r.id === resId);
    const nextReservations = reservations.map((r) => (r.id === resId ? { ...r, status } : r));
    setReservations(nextReservations);
    setNowMs(currentNow);

    if (target?.tableId) {
      recomputeTableStoredStatus(target.tableId, orders, nextReservations, currentNow);
    }
    notify('Đã cập nhật trạng thái đặt bàn.', 'info');
  };

  const assignReservationTable = (resId: string, newTableId: string): ActionResult => {
    const targetRes = reservations.find((r) => r.id === resId);
    if (!targetRes) {
      return { success: false, message: 'Không tìm thấy lịch đặt bàn.' };
    }
    const targetTable = tables.find((t) => t.id === newTableId);
    if (!targetTable) {
      return { success: false, message: 'Không tìm thấy bàn ăn cần gán.' };
    }

    const currentNow = Date.now();
    const conflict = checkReservationTableConflict(
      newTableId,
      targetRes.date,
      targetRes.time,
      reservations,
      orders,
      currentNow,
      resId
    );
    if (!conflict.valid) {
      notify(conflict.reason || 'Không thể chuyển sang bàn này.', 'error');
      return { success: false, message: conflict.reason || 'Không thể chuyển sang bàn này.' };
    }

    const oldTableId = targetRes.tableId;
    const nextReservations = reservations.map((r) =>
      r.id === resId ? { ...r, tableId: newTableId, areaId: targetTable.areaId } : r
    );
    setReservations(nextReservations);
    setNowMs(currentNow);

    if (oldTableId) {
      recomputeTableStoredStatus(oldTableId, orders, nextReservations, currentNow);
    }
    recomputeTableStoredStatus(newTableId, orders, nextReservations, currentNow);

    notify(`Đã xếp lịch đặt của "${targetRes.customerName}" sang ${targetTable.name}.`, 'success');
    return { success: true, message: `Đã chuyển sang ${targetTable.name}.` };
  };

  const convertReservationToOrder = (
    reservationId: string,
    staffName: string
  ): { success: boolean; message: string; order?: Order } => {
    const res = reservations.find((r) => r.id === reservationId);
    if (!res) {
      const msg = 'Không tìm thấy thông tin đặt bàn.';
      notify(msg, 'error');
      return { success: false, message: msg };
    }
    if (res.status === 'cancelled' || res.status === 'completed') {
      const msg = 'Lịch đặt bàn này đã bị hủy hoặc đã hoàn thành.';
      notify(msg, 'error');
      return { success: false, message: msg };
    }

    const currentNow = Date.now();
    if (res.status === 'arrived' && res.tableId) {
      const existingArrivedOrder = orders.find(
        (o) => o.tableId === res.tableId && o.status !== 'completed' && o.status !== 'cancelled'
      );
      if (existingArrivedOrder) {
        return { success: true, message: 'Khách đã nhận bàn trước đó.', order: existingArrivedOrder };
      }
    }

    let chosenTable: RestaurantTable | undefined;
    if (res.tableId) {
      chosenTable = tables.find((t) => t.id === res.tableId);
      if (!chosenTable) {
        const msg = 'Bàn được gán trong lịch đặt không còn tồn tại. Vui lòng chọn bàn khác.';
        notify(msg, 'error');
        return { success: false, message: msg };
      }
      const activeOnTable = orders.find(
        (o) => o.tableId === chosenTable!.id && o.status !== 'completed' && o.status !== 'cancelled'
      );
      if (activeOnTable) {
        const msg = `${chosenTable.name} hiện đang có khách (${activeOnTable.id}) chưa thanh toán! Vui lòng thanh toán bàn cũ hoặc đổi lịch đặt sang bàn trống khác.`;
        notify(msg, 'error');
        return { success: false, message: msg };
      }
    } else {
      const emptyInfos = tables
        .map((t) => getEffectiveTableInfo(t, orders, reservations, currentNow))
        .filter((info) => info.effectiveStatus === 'empty');

      chosenTable =
        emptyInfos.find((i) => i.table.areaId === res.areaId && i.table.seats >= res.guestCount)?.table ||
        emptyInfos.find((i) => i.table.areaId === res.areaId)?.table ||
        emptyInfos.find((i) => i.table.seats >= res.guestCount)?.table ||
        emptyInfos[0]?.table;

      if (!chosenTable) {
        const msg = 'Hiện không còn bàn trống phù hợp để xếp cho khách đặt. Vui lòng thanh toán hoặc giải phóng bàn trước.';
        notify(msg, 'error');
        return { success: false, message: msg };
      }
    }

    const nextReservations = reservations.map((r) =>
      r.id === reservationId ? { ...r, status: 'arrived' as const, tableId: chosenTable!.id, areaId: chosenTable!.areaId } : r
    );

    const newOrder: Order = {
      id: generateUniqueOrderId(orders),
      tableId: chosenTable.id,
      tableName: chosenTable.name,
      staffName,
      guestCount: res.guestCount || 2,
      status: 'pending',
      totalAmount: 0,
      createdAt: new Date().toISOString(),
      note: `Khách đặt bàn: ${res.customerName} (${res.phone}) - ${res.guestCount} khách`,
      items: [],
    };

    const nextOrders = [newOrder, ...orders];
    setReservations(nextReservations);
    setOrders(nextOrders);
    updateTableStatus(chosenTable.id, 'occupied');
    setNowMs(currentNow);
    notify(`Đã nhận ${chosenTable.name} cho khách "${res.customerName}" và mở Order ${newOrder.id}.`, 'success');
    return { success: true, message: 'Nhận bàn thành công!', order: newOrder };
  };

  // Order Methods
  const openEmptyTable = (
    tableId: string,
    guestCount: number,
    staffName: string
  ): { success: boolean; message: string; order?: Order } => {
    const table = tables.find((t) => t.id === tableId);
    if (!table) {
      const msg = 'Không tìm thấy bàn ăn.';
      notify(msg, 'error');
      return { success: false, message: msg };
    }

    const currentNow = Date.now();
    const existing = orders.find(
      (o) => o.tableId === tableId && o.status !== 'completed' && o.status !== 'cancelled'
    );
    if (existing) {
      return { success: true, message: 'Bàn đang phục vụ.', order: existing };
    }

    const info = getEffectiveTableInfo(table, orders, reservations, currentNow);
    if (info.effectiveStatus === 'reserved' && info.holdingReservation) {
      const resInfo = info.holdingReservation.reservation;
      const msg = `${table.name} đang trong thời gian giữ bàn (trước giờ hẹn 60 phút) cho khách "${resInfo.customerName}" lúc ${resInfo.time}. Không thể mở cho khách vãng lai.`;
      notify(msg, 'error');
      return { success: false, message: msg };
    }

    const newOrder: Order = {
      id: generateUniqueOrderId(orders),
      tableId,
      tableName: table.name,
      staffName,
      guestCount: Math.max(1, guestCount),
      items: [],
      status: 'pending',
      totalAmount: 0,
      createdAt: new Date().toISOString(),
    };
    setOrders((prev) => [newOrder, ...prev]);
    updateTableStatus(tableId, 'occupied');
    setNowMs(currentNow);

    if (info.nextUpcomingReservation) {
      const holdStart = formatHoldStartTime(info.nextUpcomingReservation.holdStartMs);
      notify(
        `Đã mở ${table.name} (${guestCount} khách). Lưu ý: Có lịch đặt lúc ${info.nextUpcomingReservation.reservation.time} (giữ bàn từ ${holdStart}).`,
        'info'
      );
    } else {
      notify(`Đã mở ${table.name} (${guestCount} khách) - Mã Order ${newOrder.id}.`, 'success');
    }
    return { success: true, message: 'Mở bàn thành công!', order: newOrder };
  };

  const createOrder = (
    tableId: string,
    staffName: string,
    guestCount: number,
    itemsData: { menuItemId: string; quantity: number; note?: string }[],
    note?: string
  ): { success: boolean; message: string; order?: Order } => {
    if (!itemsData || itemsData.length === 0 || itemsData.some((i) => i.quantity <= 0)) {
      const msg = 'Order không hợp lệ! Vui lòng chọn ít nhất một món ăn hoặc đồ uống hợp lệ trước khi gửi bếp.';
      notify(msg, 'error');
      return { success: false, message: msg };
    }

    const unavailableItem = itemsData
      .map((i) => menuItems.find((m) => m.id === i.menuItemId))
      .find((mi) => !mi || !mi.isAvailable);
    if (unavailableItem) {
      const msg = `Món "${unavailableItem.name}" hiện đang tạm hết món. Vui lòng bỏ khỏi đơn trước khi gửi bếp.`;
      notify(msg, 'error');
      return { success: false, message: msg };
    }

    const existingActive = orders.find((o) => o.tableId === tableId && o.status !== 'completed' && o.status !== 'cancelled');
    if (existingActive) {
      const res = addItemsToOrder(existingActive.id, itemsData, note);
      return { success: res.success, message: res.message, order: existingActive };
    }

    const table = tables.find((t) => t.id === tableId);
    if (!table) {
      const msg = 'Không tìm thấy bàn cần tạo order.';
      notify(msg, 'error');
      return { success: false, message: msg };
    }

    const currentNow = Date.now();
    const info = getEffectiveTableInfo(table, orders, reservations, currentNow);
    if (info.effectiveStatus === 'reserved' && info.holdingReservation) {
      const resInfo = info.holdingReservation.reservation;
      const msg = `${table.name} đang giữ chỗ cho khách đặt "${resInfo.customerName}" lúc ${resInfo.time}. Vui lòng bấm "Nhận bàn" hoặc chọn bàn trống khác.`;
      notify(msg, 'error');
      return { success: false, message: msg };
    }

    const nowIso = new Date().toISOString();
    const orderItems = itemsData.map((item, idx) => {
      const mi = menuItems.find((m) => m.id === item.menuItemId);
      return {
        id: 'oi_' + Date.now() + '_' + idx,
        menuItemId: item.menuItemId,
        menuItemName: mi ? mi.name : 'Món ăn',
        price: mi ? mi.price : 0,
        quantity: item.quantity,
        note: item.note,
        status: 'pending' as OrderStatus,
        createdAt: nowIso,
      };
    });

    const totalAmount = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

    const newOrder: Order = {
      id: generateUniqueOrderId(orders),
      tableId,
      tableName: table.name,
      staffName,
      guestCount: Math.max(1, guestCount),
      items: orderItems,
      status: 'pending',
      totalAmount,
      createdAt: nowIso,
      note,
    };

    setOrders((prev) => [newOrder, ...prev]);
    updateTableStatus(tableId, 'occupied');
    setNowMs(currentNow);
    notify(`Đã tạo mã Order ${newOrder.id} và gửi dữ liệu món ăn tới màn hình Bếp!`, 'success');
    return { success: true, message: `Đã gửi bếp thành công (Mã: ${newOrder.id})`, order: newOrder };
  };

  const addItemsToOrder = (
    orderId: string,
    itemsData: { menuItemId: string; quantity: number; note?: string }[],
    note?: string
  ): ActionResult => {
    if (!itemsData || itemsData.length === 0 || itemsData.some((i) => i.quantity <= 0)) {
      const msg = 'Order không hợp lệ! Vui lòng chọn món ăn trước khi gửi bếp.';
      notify(msg, 'error');
      return { success: false, message: msg };
    }
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder || targetOrder.status === 'completed' || targetOrder.status === 'cancelled') {
      const msg = 'Order này đã thanh toán hoặc đã bị hủy, không thể gọi thêm món.';
      notify(msg, 'error');
      return { success: false, message: msg };
    }
    const unavailableItem = itemsData
      .map((i) => menuItems.find((m) => m.id === i.menuItemId))
      .find((mi) => !mi || !mi.isAvailable);
    if (unavailableItem) {
      const msg = `Món "${unavailableItem.name}" hiện đang tạm hết món. Vui lòng cập nhật lại giỏ hàng.`;
      notify(msg, 'error');
      return { success: false, message: msg };
    }

    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId) {
          const newItems = itemsData.map((item, idx) => {
            const mi = menuItems.find((m) => m.id === item.menuItemId);
            return {
              id: 'oi_add_' + Date.now() + '_' + idx,
              menuItemId: item.menuItemId,
              menuItemName: mi ? mi.name : 'Món ăn',
              price: mi ? mi.price : 0,
              quantity: item.quantity,
              note: item.note,
              status: 'pending' as OrderStatus,
              createdAt: nowIso,
            };
          });
          const combinedItems = [...ord.items, ...newItems];
          const totalAmount = combinedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
          return {
            ...ord,
            items: combinedItems,
            totalAmount,
            note: note ? (ord.note ? `${ord.note}; ${note}` : note) : ord.note,
          };
        }
        return ord;
      })
    );
    notify(`Đã gửi thêm ${itemsData.length} món xuống bếp cho Order ${orderId}.`, 'success');
    return { success: true, message: 'Đã gửi thêm món xuống bếp!' };
  };

  const updateOrderGuestCount = (orderId: string, guestCount: number) => {
    setOrders((prev) =>
      prev.map((ord) => (ord.id === orderId ? { ...ord, guestCount: Math.max(1, guestCount) } : ord))
    );
  };

  const updateOrderItemStatus = (orderId: string, itemId: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId) {
          const updatedItems = ord.items.map((i) => (i.id === itemId ? { ...i, status } : i));
          let nextOrderStatus: OrderStatus = ord.status;
          if (updatedItems.length > 0 && updatedItems.every((i) => i.status === 'served')) {
            nextOrderStatus = 'served';
          } else if (updatedItems.some((i) => i.status === 'cooking' || i.status === 'ready')) {
            nextOrderStatus = 'cooking';
          }
          return { ...ord, items: updatedItems, status: nextOrderStatus };
        }
        return ord;
      })
    );
    if (status === 'ready') {
      notify('Bếp đã báo hoàn tất món! Phục vụ vui lòng bưng món ra bàn.', 'info');
    } else if (status === 'served') {
      notify('Đã xác nhận lên món cho khách.', 'success');
    }
  };

  const updateOrderItemQuantity = (orderId: string, itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeOrderItem(orderId, itemId);
      return;
    }
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId) {
          const updatedItems = ord.items.map((i) => (i.id === itemId ? { ...i, quantity } : i));
          const totalAmount = updatedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
          return { ...ord, items: updatedItems, totalAmount };
        }
        return ord;
      })
    );
  };

  const removeOrderItem = (orderId: string, itemId: string) => {
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId) {
          const filtered = ord.items.filter((i) => i.id !== itemId);
          const totalAmount = filtered.reduce((sum, i) => sum + i.price * i.quantity, 0);
          return { ...ord, items: filtered, totalAmount };
        }
        return ord;
      })
    );
    notify('Đã xóa món khỏi order.', 'info');
  };

  const cancelOrder = (orderId: string) => {
    const currentNow = Date.now();
    const ord = orders.find((o) => o.id === orderId);
    const nextOrders = orders.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' as const } : o));
    setOrders(nextOrders);
    setNowMs(currentNow);
    if (ord) {
      recomputeTableStoredStatus(ord.tableId, nextOrders, reservations, currentNow);
    }
    notify(`Đã hủy Order ${orderId} và cập nhật trạng thái bàn.`, 'info');
  };

  // Checkout & Invoice
  const checkoutOrder = (
    orderId: string,
    paymentMethod: PaymentMethod,
    discountType: 'percent' | 'amount',
    discountValue: number,
    customerPaid: number,
    staffName: string
  ): { success: boolean; message: string; invoice?: Invoice } => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) {
      return { success: false, message: 'Không tìm thấy order cần thanh toán.' };
    }
    if (invoices.some((inv) => inv.orderId === orderId && inv.status === 'paid')) {
      return { success: false, message: 'Order này đã được thanh toán hóa đơn trước đó!' };
    }
    if (ord.items.length === 0) {
      return { success: false, message: 'Order chưa có món ăn nào để thanh toán.' };
    }

    const subTotal = ord.totalAmount;
    const rawDiscount =
      discountType === 'percent'
        ? Math.round((subTotal * Math.min(100, Math.max(0, discountValue))) / 100)
        : Math.min(subTotal, Math.max(0, discountValue));

    const afterDiscount = Math.max(0, subTotal - rawDiscount);
    const tax = Math.round(afterDiscount * 0.1);
    const totalAmount = afterDiscount + tax;

    const effectivePaid = paymentMethod === 'cash' ? customerPaid : totalAmount;
    if (paymentMethod === 'cash' && effectivePaid < totalAmount) {
      return {
        success: false,
        message: `Số tiền khách đưa (${effectivePaid.toLocaleString('vi-VN')} đ) nhỏ hơn tổng cần thanh toán (${totalAmount.toLocaleString('vi-VN')} đ).`,
      };
    }

    const changeAmount = Math.max(0, effectivePaid - totalAmount);
    const currentNow = Date.now();

    const newInvoice: Invoice = {
      id: generateUniqueInvoiceId(invoices),
      orderId: ord.id,
      tableId: ord.tableId,
      tableName: ord.tableName,
      staffName,
      subTotal,
      discountType,
      discountValue,
      discountAmount: rawDiscount,
      tax,
      totalAmount,
      paymentMethod,
      customerPaid: effectivePaid,
      changeAmount,
      status: 'paid',
      createdAt: new Date().toISOString(),
    };

    const nextOrders = orders.map((o) => (o.id === orderId ? { ...o, status: 'completed' as const } : o));
    const nextReservations = reservations.map((r) =>
      r.tableId === ord.tableId && r.status === 'arrived' ? { ...r, status: 'completed' as const } : r
    );

    setInvoices((prev) => [newInvoice, ...prev]);
    setOrders(nextOrders);
    setReservations(nextReservations);
    setNowMs(currentNow);
    recomputeTableStoredStatus(ord.tableId, nextOrders, nextReservations, currentNow);

    const targetTable = tables.find((t) => t.id === ord.tableId);
    const afterInfo = targetTable
      ? getEffectiveTableInfo({ ...targetTable, status: 'empty' }, nextOrders, nextReservations, currentNow)
      : undefined;

    if (afterInfo?.effectiveStatus === 'reserved' && afterInfo.holdingReservation) {
      notify(
        `Thanh toán thành công hóa đơn ${newInvoice.id}! ${ord.tableName} tự động chuyển sang "Đã đặt" cho khách "${afterInfo.holdingReservation.reservation.customerName}" lúc ${afterInfo.holdingReservation.reservation.time}.`,
        'info'
      );
    } else {
      notify(`Thanh toán thành công hóa đơn ${newInvoice.id} và đóng bàn ${ord.tableName}!`, 'success');
    }
    return { success: true, message: 'Thanh toán thành công!', invoice: newInvoice };
  };

  // Inventory Methods
  const addIngredient = (ingData: Omit<Ingredient, 'id'>) => {
    const newIng: Ingredient = { id: 'ing_' + Date.now(), ...ingData };
    setIngredients([...ingredients, newIng]);
    notify(`Đã thêm nguyên liệu "${ingData.name}".`, 'success');
  };

  const updateIngredient = (ing: Ingredient) => {
    setIngredients(ingredients.map((i) => (i.id === ing.id ? ing : i)));
    notify(`Đã cập nhật nguyên liệu "${ing.name}".`, 'success');
  };

  const deleteIngredient = (ingId: string) => {
    setIngredients(ingredients.filter((i) => i.id !== ingId));
    notify('Đã xóa nguyên liệu khỏi kho.', 'info');
  };

  const createInventoryTransaction = (
    ingId: string,
    type: TransactionType,
    quantity: number,
    unitPrice?: number,
    supplier?: string,
    reason?: string,
    staffName: string = currentUser?.fullName || 'Admin'
  ): ActionResult => {
    const ing = ingredients.find((i) => i.id === ingId);
    if (!ing) return { success: false, message: 'Không tìm thấy nguyên liệu.' };
    if (quantity <= 0) return { success: false, message: 'Số lượng phải lớn hơn 0.' };

    if ((type === 'export_waste' || type === 'export_kitchen') && ing.stockQuantity < quantity) {
      const msg = `Số lượng tồn kho (${ing.stockQuantity} ${ing.unit}) không đủ để xuất ${quantity} ${ing.unit}!`;
      notify(msg, 'error');
      return { success: false, message: msg };
    }

    const newStock = type === 'import' ? ing.stockQuantity + quantity : ing.stockQuantity - quantity;
    setIngredients(ingredients.map((i) => (i.id === ingId ? { ...i, stockQuantity: newStock } : i)));

    const newTxn: InventoryTransaction = {
      id: 'txn_' + Date.now(),
      ingredientId: ingId,
      ingredientName: ing.name,
      type,
      quantity,
      unitPrice,
      supplier,
      reason,
      staffName,
      createdAt: new Date().toISOString(),
    };

    setTransactions([newTxn, ...transactions]);
    notify(type === 'import' ? `Đã nhập kho ${quantity} ${ing.unit} ${ing.name}.` : `Đã xuất kho ${quantity} ${ing.unit} ${ing.name}.`, 'success');
    return { success: true, message: 'Giao dịch kho thành công!' };
  };

  const saveInventoryCheck = (
    staffName: string,
    itemsData: { ingredientId: string; actualQuantity: number; note?: string }[],
    note?: string
  ) => {
    const checkItems = itemsData.map((item) => {
      const ing = ingredients.find((i) => i.id === item.ingredientId);
      const systemQty = ing ? ing.stockQuantity : 0;
      const difference = item.actualQuantity - systemQty;
      return {
        ingredientId: item.ingredientId,
        ingredientName: ing ? ing.name : 'Nguyên liệu',
        systemQuantity: systemQty,
        actualQuantity: item.actualQuantity,
        difference,
        note: item.note,
      };
    });

    const updatedIngredients = ingredients.map((ing) => {
      const checked = itemsData.find((c) => c.ingredientId === ing.id);
      if (checked) {
        return { ...ing, stockQuantity: checked.actualQuantity };
      }
      return ing;
    });

    setIngredients(updatedIngredients);

    const newCheck: InventoryCheck = {
      id: 'chk_' + Date.now(),
      staffName,
      items: checkItems,
      note,
      createdAt: new Date().toISOString(),
    };

    setInventoryChecks([newCheck, ...inventoryChecks]);
    notify('Đã lưu kết quả kiểm kê và cập nhật số lượng tồn kho.', 'success');
  };

  // Shift Methods
  const addShift = (shiftData: Omit<StaffShift, 'id'>): ActionResult => {
    if (!shiftData.userId || !shiftData.date || !shiftData.shiftName.trim()) {
      return { success: false, message: 'Vui lòng chọn nhân viên, ngày trực và ca làm việc.' };
    }
    const newShift: StaffShift = {
      id: 'sh_' + Date.now(),
      ...shiftData,
    };
    setShifts((prev) => [newShift, ...prev]);
    notify(`Đã xếp lịch "${shiftData.shiftName}" cho ${shiftData.staffName}.`, 'success');
    return { success: true, message: 'Đã thêm ca làm việc!' };
  };

  const updateShiftStatus = (shiftId: string, status: ShiftStatus) => {
    setShifts((prev) => prev.map((s) => (s.id === shiftId ? { ...s, status } : s)));
    notify('Đã cập nhật trạng thái ca trực.', 'info');
  };

  const deleteShift = (shiftId: string) => {
    setShifts((prev) => prev.filter((s) => s.id !== shiftId));
    notify('Đã xóa ca làm việc khỏi lịch trực.', 'info');
  };

  return (
    <RestaurantContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        users,
        categories,
        menuItems,
        areas,
        tables,
        reservations,
        orders,
        invoices,
        ingredientCategories,
        ingredients,
        transactions,
        inventoryChecks,
        shifts,
        nowMs,
        toasts,
        notify,
        dismissToast,
        login,
        register,
        logout,
        updateUser,
        deleteUser,
        toggleLockUser,
        addCategory,
        updateCategory,
        toggleHideCategory,
        deleteCategory,
        addMenuItem,
        updateMenuItem,
        toggleItemAvailability,
        deleteMenuItem,
        addArea,
        updateArea,
        toggleHideArea,
        deleteArea,
        addTable,
        updateTable,
        deleteTable,
        updateTableStatus,
        addReservation,
        updateReservationStatus,
        assignReservationTable,
        convertReservationToOrder,
        openEmptyTable,
        createOrder,
        addItemsToOrder,
        updateOrderGuestCount,
        updateOrderItemStatus,
        updateOrderItemQuantity,
        removeOrderItem,
        cancelOrder,
        checkoutOrder,
        addIngredient,
        updateIngredient,
        deleteIngredient,
        createInventoryTransaction,
        saveInventoryCheck,
        addShift,
        updateShiftStatus,
        deleteShift,
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
};

export const useRestaurant = () => {
  const context = useContext(RestaurantContext);
  if (!context) throw new Error('useRestaurant must be used within RestaurantProvider');
  return context;
};
