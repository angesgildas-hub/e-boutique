export interface Product {
  id: string;
  matricule?: string;
  ownerId: string;
  name: string;
  description?: string;
  price: number;
  costPrice?: number;
  stockQuantity: number;
  alertThreshold: number;
  imageUrl?: string;
  category?: string;
  createdAt: any;
  updatedAt: any;
}

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

export type OrderStatus = 'pending' | 'completed' | 'cancelled';

export interface Order {
  id: string;
  matricule?: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  items: OrderItem[];
  totalAmount: number;
  discount?: number;
  status: OrderStatus;
  createdAt: any;
  updatedAt: any;
}

export interface Customer {
  id: string;
  matricule?: string;
  ownerId: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  totalSpent: number;
  createdAt: any;
}

export type ShopStatus = 'pending' | 'approved' | 'rejected';

export interface ShopSettings {
  name: string;
  logoUrl?: string;
  phone: string;
  email: string;
  address: string;
  settingsPassword?: string;
  biometricsEnabled?: boolean;
  isActivated?: boolean;
  status?: ShopStatus;
  licenseExpiry?: any;
  isDeactivated?: boolean;
  createdAt?: any;
  ownerEmail?: string;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  isActivated?: boolean;
  isAdmin?: boolean;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  entity: string;
  entityId: string;
  details: string;
  timestamp: any;
}

export interface CashClosure {
  id: string;
  ownerId: string;
  totalSales: number;
  orderCount: number;
  closedAt: any;
  startDate: any;
  endDate: any;
}

export interface Expense {
  id: string;
  ownerId: string;
  amount: number;
  category: string;
  description?: string;
  date: any;
  createdAt: any;
}

export interface MobileTransaction {
  id: string;
  ownerId: string;
  country: string;
  operator: string;
  type: 'deposit' | 'withdrawal';
  amount: number;
  customerPhone: string;
  customerName?: string;
  merchantNumber: string;
  reference?: string;
  status: 'completed' | 'pending' | 'failed';
  createdAt: any;
  updatedAt: any;
}

