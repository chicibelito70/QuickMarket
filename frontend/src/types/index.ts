export type Role = 'admin' | 'supervisor' | 'cashier';

export type PaymentMethod = 'cash' | 'card' | 'transfer';

/** Producto del catálogo (tabla `products`). Los montos ya vienen como número. */
export interface Product {
  id: string;
  name: string;
  sku: string;
  /** Nombre de la categoría (copia que mantiene la base de datos). Solo lectura. */
  category: string | null;
  category_id: string | null;
  price: number;
  /** ITBIS del producto como fracción (0.18 = 18 %). */
  tax_rate: number;
  stock: number;
  min_stock: number;
  image_url?: string | null;
  created_at?: string;
  updated_at?: string;
  /** Borrado lógico. Las consultas del catálogo ya excluyen los borrados. */
  is_deleted?: boolean;
}

/** Datos editables de un producto. */
export type ProductInput = Pick<Product, 'name' | 'sku' | 'category_id' | 'price' | 'stock' | 'min_stock' | 'tax_rate'>;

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
  invoice_type?: InvoiceType | null;
  ncf?: string | null;
  customer_rnc?: string | null;
}

export interface SaleItem {
  id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  products: { name: string; sku: string } | null;
}

/** Venta con su cajero y sus líneas, para el reporte detallado. */
export interface SaleDetail extends Sale {
  profiles: { full_name: string | null } | null;
  sale_items: SaleItem[];
}

/**
 * Cuerpo que espera `POST /api/sales`. Solo productos y cantidades:
 * el servidor lee los precios y calcula los totales.
 */
export interface CreateSalePayload {
  items: { product_id: string; quantity: number }[];
  payment_method: PaymentMethod;
  invoice_type?: InvoiceType;
  customer_name?: string;
  customer_rnc?: string;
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

/** Tipo de comprobante (DGII, República Dominicana). */
export type InvoiceType = 'normal' | 'consumidor' | 'fiscal';

export interface SaleCustomer {
  name?: string;
  rnc?: string;
}

export type CashMovementType = 'income' | 'expense' | 'withdrawal';

export interface CashMovement {
  id: string;
  type: CashMovementType;
  amount: number;
  description: string | null;
  created_at: string;
}

/** Estado de la caja del día (`GET /api/cash/status`). */
export interface CashStatus {
  id: string | null;
  opening_balance: number;
  petty_cash: number;
  total_cash_sales: number;
  expected_cash_total: number;
  status: 'open' | 'closed';
  movements: CashMovement[];
  net_movements: number;
  closed_at?: string | null;
  real_cash_total?: number | null;
  difference?: number | null;
}

export interface PurchaseItemInput {
  product_id: string;
  quantity: number;
  unit_cost: number;
  new_selling_price?: number;
}

export interface CreatePurchasePayload {
  supplier_name: string;
  total_cost: number;
  receipt_url?: string;
  items: PurchaseItemInput[];
}

/** Compra con sus líneas (`GET /api/purchases`). */
export interface Purchase {
  id: string;
  supplier_name: string;
  total_cost: number;
  receipt_url: string | null;
  created_at: string;
  purchase_items: {
    id: string;
    product_id: string;
    quantity: number;
    unit_cost: number;
    total_cost: number;
    products: { name: string; sku: string } | null;
  }[];
}

export interface PricePoint {
  date: string;
  price: number;
  supplier: string;
}

export interface UpdateEmployeeInput {
  full_name: string;
  username: string | null;
  role: Role;
  is_active: boolean;
}
