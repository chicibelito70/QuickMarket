-- QuickMarket Updated Database Schema
-- Run this in the Supabase SQL Editor

-- 0. CLEAN SLATE (Recommended: Wipe existing data to avoid column errors)
DROP TABLE IF EXISTS public.sale_items CASCADE;
DROP TABLE IF EXISTS public.sales CASCADE;
DROP TABLE IF EXISTS public.products CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- 1. Profiles (User data & roles)
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE,
  full_name TEXT,
  role TEXT CHECK (role IN ('admin', 'supervisor', 'cashier')) DEFAULT 'cashier',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 2. Products (Inventory)
CREATE TABLE public.products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  sku TEXT UNIQUE NOT NULL, -- Barcode or Internal Code
  category TEXT,
  price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  stock INTEGER NOT NULL DEFAULT 0,
  min_stock INTEGER NOT NULL DEFAULT 10, -- Notification threshold
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- 3. Sales Headers
CREATE TABLE public.sales (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id),
  customer_name TEXT DEFAULT 'Venta Mostrador',
  customer_rnc TEXT,
  ncf TEXT,
  invoice_type TEXT DEFAULT 'normal',
  subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  tax_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(10,2) NOT NULL,
  payment_method TEXT CHECK (payment_method IN ('cash', 'card', 'transfer')) DEFAULT 'cash',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.sale_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sale_id UUID REFERENCES public.sales(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  total_price DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;

-- FUNCTION: Atomic sale creation with stock validation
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
) RETURNS uuid AS $$
DECLARE
  sale_id uuid;
  item record;
  current_stock integer;
BEGIN
  INSERT INTO public.sales (
    user_id,
    subtotal,
    tax_amount,
    total_amount,
    payment_method,
    ncf,
    invoice_type,
    customer_name,
    customer_rnc
  ) VALUES (
    p_user_id,
    p_subtotal,
    p_tax_amount,
    p_total_amount,
    p_payment_method,
    p_ncf,
    p_invoice_type,
    p_customer_name,
    p_customer_rnc
  ) RETURNING id INTO sale_id;

  FOR item IN SELECT * FROM jsonb_to_recordset(p_items) AS t(
    product_id uuid,
    quantity integer,
    unit_price numeric,
    total_price numeric
  )
  LOOP
    SELECT stock INTO current_stock
    FROM public.products
    WHERE id = item.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no encontrado: %', item.product_id;
    END IF;

    IF current_stock < item.quantity THEN
      RAISE EXCEPTION 'Stock insuficiente para %', item.product_id;
    END IF;

    INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, total_price)
    VALUES (sale_id, item.product_id, item.quantity, item.unit_price, item.total_price);

    UPDATE public.products
    SET stock = stock - item.quantity
    WHERE id = item.product_id;
  END LOOP;

  RETURN sale_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- FUNCTION: Atomic purchase creation with stock update
CREATE OR REPLACE FUNCTION public.create_purchase(
  p_user_id uuid,
  p_supplier_name text,
  p_items jsonb,
  p_total_cost numeric,
  p_receipt_url text
) RETURNS uuid AS $$
DECLARE
  purchase_id uuid;
  item record;
  current_stock integer;
BEGIN
  INSERT INTO public.purchases (
    user_id,
    supplier_name,
    total_cost,
    receipt_url
  ) VALUES (
    p_user_id,
    p_supplier_name,
    p_total_cost,
    p_receipt_url
  ) RETURNING id INTO purchase_id;

  FOR item IN SELECT * FROM jsonb_to_recordset(p_items) AS t(
    product_id uuid,
    quantity integer,
    unit_cost numeric,
    total_cost numeric,
    new_selling_price numeric
  )
  LOOP
    SELECT stock INTO current_stock
    FROM public.products
    WHERE id = item.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no encontrado: %', item.product_id;
    END IF;

    INSERT INTO public.purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost)
    VALUES (purchase_id, item.product_id, item.quantity, item.unit_cost, item.total_cost);

    UPDATE public.products
    SET stock = stock + item.quantity,
        price = COALESCE(item.new_selling_price, price)
    WHERE id = item.product_id;
  END LOOP;

  RETURN purchase_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. TRIGGER: Automatically create profile on signup
-- This function runs every time a new user is created in Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (new.id, new.email, new.raw_user_meta_data->>'full_name', 'cashier');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to call the function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- TRIGGER: Update updated_at column
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Profiles Trigger
DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Products Trigger
DROP TRIGGER IF EXISTS update_products_updated_at ON public.products;
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- 7. RLS POLICIES
-- NOTE: In production, refine these policies for better security.

-- Profiles Policies
DROP POLICY IF EXISTS "Public profiles are viewable by authenticated" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Public profiles are viewable by authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

-- Products Policies
DROP POLICY IF EXISTS "Products readable by authenticated" ON public.products;
DROP POLICY IF EXISTS "Admin/Supervisor can manage products" ON public.products;
CREATE POLICY "Products readable by authenticated" ON public.products FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin/Supervisor can manage products" ON public.products 
  FOR ALL TO authenticated 
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor')));

-- Sales Policies
DROP POLICY IF EXISTS "Sales readable by authenticated" ON public.sales;
DROP POLICY IF EXISTS "Authenticated users can insert sales" ON public.sales;
CREATE POLICY "Sales readable by authenticated" ON public.sales FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert sales" ON public.sales FOR INSERT TO authenticated WITH CHECK (true);

-- Sale Items Policies
DROP POLICY IF EXISTS "Sale items readable by authenticated" ON public.sale_items;
DROP POLICY IF EXISTS "Authenticated users can insert sale items" ON public.sale_items;
CREATE POLICY "Sale items readable by authenticated" ON public.sale_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert sale items" ON public.sale_items FOR INSERT TO authenticated WITH CHECK (true);

-- 8. Realtime (Dashboard updates)
-- We use a DO block to safely add tables to the publication without errors if they already exist
DO $$
BEGIN
  -- Attempt to add tables to the publication, ignoring "already exists" errors
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  EXCEPTION WHEN duplicate_object THEN
    RAISE NOTICE 'Table products already in publication';
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.sales;
  EXCEPTION WHEN duplicate_object THEN
    RAISE NOTICE 'Table sales already in publication';
  END;
END $$;

-- 9. INITIAL TEST DATA (Seeding)
INSERT INTO public.products (name, sku, category, price, stock, min_stock)
VALUES 
  ('Leche Entera 1L', '750100', 'Lácteos', 1.50, 45, 10),
  ('Pan de Caja 500g', '750200', 'Panadería', 2.10, 8, 12),
  ('Arroz Blanco 1kg', '750300', 'Granos', 0.95, 120, 20),
  ('Aceite de Girasol 1L', '750400', 'Abarrotes', 3.20, 15, 10),
  ('Detergente Líquido', '750500', 'Limpieza', 5.40, 5, 8)
ON CONFLICT (sku) DO NOTHING;
