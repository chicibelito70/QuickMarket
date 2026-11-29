-- =====================================================================
-- QuickMarket · Migración base
--
-- Recoge el esquema que la aplicación ya usa (antes repartido en
-- database/schema.sql, purchases_schema.sql y secure_policies.sql, más las
-- tablas de caja y categorías que existían solo en la base de producción).
--
-- Es idempotente y NO borra datos: se puede aplicar sobre una base nueva o
-- sobre la base actual (CREATE ... IF NOT EXISTS, ADD COLUMN IF NOT EXISTS,
-- DROP POLICY IF EXISTS antes de cada CREATE POLICY).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Perfiles
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  role TEXT CHECK (role IN ('admin', 'supervisor', 'cashier')) DEFAULT 'cashier',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username TEXT;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_username_key') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_username_key UNIQUE (username);
  END IF;
END $$;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------
-- 2. Categorías y productos
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  category TEXT,
  price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  stock INTEGER NOT NULL DEFAULT 0,
  min_stock INTEGER NOT NULL DEFAULT 10,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------
-- 3. Ventas
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sales (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id),
  customer_name TEXT DEFAULT 'Venta Mostrador',
  subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  tax_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(10,2) NOT NULL,
  payment_method TEXT CHECK (payment_method IN ('cash', 'card', 'transfer')) DEFAULT 'cash',
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.sales ADD COLUMN IF NOT EXISTS customer_rnc TEXT;
ALTER TABLE public.sales ADD COLUMN IF NOT EXISTS ncf TEXT;
ALTER TABLE public.sales ADD COLUMN IF NOT EXISTS invoice_type TEXT DEFAULT 'normal';
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.sale_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sale_id UUID REFERENCES public.sales(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  total_price DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------
-- 4. Compras
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.purchases (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  supplier_name TEXT NOT NULL,
  total_cost DECIMAL(10,2) NOT NULL,
  receipt_url TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.purchase_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  purchase_id UUID REFERENCES public.purchases(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) NOT NULL,
  quantity INTEGER NOT NULL,
  unit_cost DECIMAL(10,2) NOT NULL,
  total_cost DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------
-- 5. Caja (antes no estaba en ningún script)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cash_control (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  opening_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  petty_cash DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  closed_at TIMESTAMPTZ,
  real_cash_total DECIMAL(10,2),
  difference DECIMAL(10,2),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.cash_control ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.cash_movements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  cash_control_id UUID REFERENCES public.cash_control(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'withdrawal')),
  amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------
-- 6. Funciones de venta y compra (transacción única)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_sale(
  p_user_id uuid,
  p_items jsonb,
  p_subtotal numeric,
  p_tax_amount numeric,
  p_total_amount numeric,
  p_payment_method text,
  p_ncf text,
  p_invoice_type text,
  p_customer_name text,
  p_customer_rnc text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sale_id uuid;
  item record;
  current_stock integer;
BEGIN
  INSERT INTO public.sales (
    user_id, subtotal, tax_amount, total_amount, payment_method,
    ncf, invoice_type, customer_name, customer_rnc
  ) VALUES (
    p_user_id, p_subtotal, p_tax_amount, p_total_amount, p_payment_method,
    p_ncf, p_invoice_type, p_customer_name, p_customer_rnc
  ) RETURNING id INTO v_sale_id;

  FOR item IN SELECT * FROM jsonb_to_recordset(p_items) AS t(
    product_id uuid, quantity integer, unit_price numeric, total_price numeric
  )
  LOOP
    SELECT stock INTO current_stock FROM public.products WHERE id = item.product_id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no encontrado: %', item.product_id;
    END IF;

    IF current_stock < item.quantity THEN
      RAISE EXCEPTION 'Stock insuficiente para %', item.product_id;
    END IF;

    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, total_price)
    VALUES (v_sale_id, item.product_id, item.quantity, item.unit_price, item.total_price);

    UPDATE public.products SET stock = stock - item.quantity WHERE id = item.product_id;
  END LOOP;

  RETURN v_sale_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_purchase(
  p_user_id uuid,
  p_supplier_name text,
  p_items jsonb,
  p_total_cost numeric,
  p_receipt_url text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purchase_id uuid;
  item record;
BEGIN
  INSERT INTO public.purchases (user_id, supplier_name, total_cost, receipt_url)
  VALUES (p_user_id, p_supplier_name, p_total_cost, p_receipt_url)
  RETURNING id INTO v_purchase_id;

  FOR item IN SELECT * FROM jsonb_to_recordset(p_items) AS t(
    product_id uuid, quantity integer, unit_cost numeric, total_cost numeric, new_selling_price numeric
  )
  LOOP
    PERFORM 1 FROM public.products WHERE id = item.product_id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no encontrado: %', item.product_id;
    END IF;

    INSERT INTO public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost)
    VALUES (v_purchase_id, item.product_id, item.quantity, item.unit_cost, item.total_cost);

    UPDATE public.products
    SET stock = stock + item.quantity,
        price = COALESCE(item.new_selling_price, price)
    WHERE id = item.product_id;
  END LOOP;

  RETURN v_purchase_id;
END;
$$;

-- ---------------------------------------------------------------------
-- 7. Triggers: perfil al registrarse y updated_at
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (new.id, new.email, new.raw_user_meta_data->>'full_name', 'cashier');
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_products_updated_at ON public.products;
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

-- ---------------------------------------------------------------------
-- 8. Políticas RLS (versión de database/secure_policies.sql)
--    Se endurecen en la tarea 10.
-- ---------------------------------------------------------------------
-- Se eliminan las políticas antiguas de schema.sql y purchases_schema.sql
DROP POLICY IF EXISTS "Public profiles are viewable by authenticated" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Products readable by authenticated" ON public.products;
DROP POLICY IF EXISTS "Admin/Supervisor can manage products" ON public.products;
DROP POLICY IF EXISTS "Sales readable by authenticated" ON public.sales;
DROP POLICY IF EXISTS "Authenticated users can insert sales" ON public.sales;
DROP POLICY IF EXISTS "Sale items readable by authenticated" ON public.sale_items;
DROP POLICY IF EXISTS "Authenticated users can insert sale items" ON public.sale_items;
DROP POLICY IF EXISTS "Allow all access to authenticated" ON public.purchases;
DROP POLICY IF EXISTS "Allow all access to authenticated" ON public.purchase_items;

DROP POLICY IF EXISTS "Profiles are viewable by all authenticated" ON public.profiles;
CREATE POLICY "Profiles are viewable by all authenticated" ON public.profiles
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can update their own non-role fields" ON public.profiles;
CREATE POLICY "Users can update their own non-role fields" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Products are viewable by all" ON public.products;
CREATE POLICY "Products are viewable by all" ON public.products
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admin and Supervisor manage products" ON public.products;
CREATE POLICY "Admin and Supervisor manage products" ON public.products
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

DROP POLICY IF EXISTS "Only admin/supervisor can view sales list" ON public.sales;
CREATE POLICY "Only admin/supervisor can view sales list" ON public.sales
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

DROP POLICY IF EXISTS "Authenticated users can create sales" ON public.sales;
CREATE POLICY "Authenticated users can create sales" ON public.sales
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = true));

DROP POLICY IF EXISTS "Only admin/supervisor can view sale items" ON public.sale_items;
CREATE POLICY "Only admin/supervisor can view sale items" ON public.sale_items
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

DROP POLICY IF EXISTS "Authenticated users can insert sale items" ON public.sale_items;
CREATE POLICY "Authenticated users can insert sale items" ON public.sale_items
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = true));

DROP POLICY IF EXISTS "Only admin/supervisor can access purchases" ON public.purchases;
CREATE POLICY "Only admin/supervisor can access purchases" ON public.purchases
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

DROP POLICY IF EXISTS "Only admin/supervisor can access purchase items" ON public.purchase_items;
CREATE POLICY "Only admin/supervisor can access purchase items" ON public.purchase_items
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

DROP POLICY IF EXISTS "All authed can view cash status" ON public.cash_control;
CREATE POLICY "All authed can view cash status" ON public.cash_control
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Only admin/supervisor manage cash settings" ON public.cash_control;
CREATE POLICY "Only admin/supervisor manage cash settings" ON public.cash_control
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

DROP POLICY IF EXISTS "All authed can view cash movements" ON public.cash_movements;
CREATE POLICY "All authed can view cash movements" ON public.cash_movements
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Only admin/supervisor manage movements" ON public.cash_movements;
CREATE POLICY "Only admin/supervisor manage movements" ON public.cash_movements
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

-- ---------------------------------------------------------------------
-- 9. Realtime (dashboard)
-- ---------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH t IN ARRAY ARRAY['products', 'sales'] LOOP
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
      END IF;
    END LOOP;
  END IF;
END $$;
