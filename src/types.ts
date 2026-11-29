export type UserRole = 'admin' | 'staff' | 'chef';

export interface User {
  id: string;
  username: string;
  password: string;
  fullName: string;
  role: UserRole;
  phone?: string;
  email?: string;
  status: 'active' | 'locked';
  createdAt: string;
}

export interface MenuCategory {
  id: string;
  name: string;
  description: string;
  isHidden: boolean;
}

export interface ComboItemDetail {
  name: string;
  quantity: string;
  note?: string;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  image?: string;
  description: string;
  isAvailable: boolean; // false means "Tạm hết món"
  unit: string;
  isCombo?: boolean;
  comboItems?: ComboItemDetail[];
  ingredientsNeeded?: { ingredientId: string; amount: number }[];
}

export interface RestaurantArea {
  id: string;
  name: string;
  description: string;
  isHidden: boolean;
}

export type TableStatus = 'empty' | 'occupied' | 'reserved';

export interface RestaurantTable {
  id: string;
  areaId: string;
  name: string;
  seats: number;
  status: TableStatus;
}

export type ReservationStatus = 'pending' | 'confirmed' | 'arrived' | 'completed' | 'cancelled';

export interface Reservation {
  id: string;
  customerName: string;
  phone: string;
  date: string;
  time: string;
  guestCount: number;
  tableId?: string;
  areaId?: string;
  status: ReservationStatus;
  note?: string;
  createdAt: string;
}

export type OrderStatus = 'pending' | 'cooking' | 'ready' | 'served' | 'completed' | 'cancelled';

export interface OrderItem {
  id: string;
  menuItemId: string;
  menuItemName: string;
  price: number;
  quantity: number;
  note?: string;
  status: OrderStatus;
  createdAt: string;
}

export interface Order {
  id: string;
  tableId: string;
  tableName: string;
  staffName: string;
  guestCount: number;
  items: OrderItem[];
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
  note?: string;
}

export type PaymentMethod = 'cash' | 'transfer';

export interface Invoice {
  id: string;
  orderId: string;
  tableId: string;
  tableName: string;
  staffName: string;
  subTotal: number;
  discountType: 'percent' | 'amount';
  discountValue: number;
  discountAmount: number;
  tax: number; // VAT 10%
  totalAmount: number;
  paymentMethod: PaymentMethod;
  customerPaid: number;
  changeAmount: number;
  status: 'paid' | 'cancelled';
  createdAt: string;
}

export interface IngredientCategory {
  id: string;
  name: string;
}

export interface Ingredient {
  id: string;
  categoryId: string;
  name: string;
  unit: string;
  stockQuantity: number;
  minStockQuantity: number;
  costPrice: number;
}

export type TransactionType = 'import' | 'export_waste' | 'export_kitchen';

export interface InventoryTransaction {
  id: string;
  ingredientId: string;
  ingredientName: string;
  type: TransactionType;
  quantity: number;
  unitPrice?: number;
  supplier?: string;
  reason?: string;
  staffName: string;
  createdAt: string;
}

export interface InventoryCheckItem {
  ingredientId: string;
  ingredientName: string;
  systemQuantity: number;
  actualQuantity: number;
  difference: number;
  note?: string;
}

export interface InventoryCheck {
  id: string;
  staffName: string;
  items: InventoryCheckItem[];
  note?: string;
  createdAt: string;
}

export type ShiftStatus = 'scheduled' | 'working' | 'completed' | 'off';

export interface StaffShift {
  id: string;
  userId: string;
  staffName: string;
  role: UserRole;
  date: string;
  shiftName: string;
  station: string;
  status: ShiftStatus;
  note?: string;
}

