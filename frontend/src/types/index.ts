export type Role = 'admin' | 'supervisor' | 'cashier';

export type PaymentMethod = 'cash' | 'card' | 'transfer';

/** Producto del catálogo (tabla `products`). Los montos ya vienen como número. */
export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string | null;
  price: number;
  stock: number;
  min_stock: number;
  image_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

/** Datos editables de un producto. */
export type ProductInput = Pick<Product, 'name' | 'sku' | 'category' | 'price' | 'stock' | 'min_stock'>;

export interface Category {
  id: string;
  name: string;
}

/** Cabecera de venta (tabla `sales`). */
export interface Sale {
  id: string;
  user_id: string | null;
  customer_name: string | null;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  payment_method: PaymentMethod;
  created_at: string;
}

/** Cuerpo que espera `POST /api/sales` en el backend. */
export interface CreateSalePayload {
  items: { product_id: string; quantity: number; price: number }[];
  subtotal: number;
  tax: number;
  total: number;
  payment_method: PaymentMethod;
}

/** Empleado (tabla `profiles`). */
export interface Employee {
  id: string;
  email: string;
  full_name: string | null;
  username: string | null;
  role: Role;
  is_active: boolean;
}

export interface CreateEmployeeInput {
  email: string;
  password: string;
  full_name: string;
  username: string | null;
  role: Role;
}

export interface UpdateEmployeeInput {
  full_name: string;
  username: string | null;
  role: Role;
  is_active: boolean;
}
