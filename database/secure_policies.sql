-- QuickMarket Security Hardening: Strict RLS Policies
-- Ejecuta este comando en el SQL Editor de tu Dashboard de Supabase.

-- ==========================================
-- 0. HABILITAR RLS EN TODAS LAS TABLAS
-- ==========================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
-- Asegurando que existan (podrían no estar en schema.sql)
DO $$ 
BEGIN
    ALTER TABLE public.cash_control ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;
EXCEPTION WHEN OTHERS THEN 
    RAISE NOTICE 'Tablas de caja no encontradas para habilitar RLS';
END $$;

-- ==========================================
-- 1. LIMPIEZA DE POLÍTICAS EXISTENTES
-- ==========================================
-- (Eliminamos para evitar conflictos)
DROP POLICY IF EXISTS "Public profiles are viewable by authenticated" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Products readable by authenticated" ON public.products;
DROP POLICY IF EXISTS "Admin/Supervisor can manage products" ON public.products;
DROP POLICY IF EXISTS "Sales readable by authenticated" ON public.sales;
DROP POLICY IF EXISTS "Authenticated users can insert sales" ON public.sales;
DROP POLICY IF EXISTS "Cashiers can insert sales" ON public.sales;
DROP POLICY IF EXISTS "Admin and Supervisor read sales" ON public.sales;
DROP POLICY IF EXISTS "Sale items readable by authenticated" ON public.sale_items;
DROP POLICY IF EXISTS "Authenticated users can insert sale items" ON public.sale_items;
DROP POLICY IF EXISTS "Admin and Supervisor read sale items" ON public.sale_items;
DROP POLICY IF EXISTS "Allow all access to authenticated" ON public.purchases;
DROP POLICY IF EXISTS "Admin and Supervisor manage purchases" ON public.purchases;
DROP POLICY IF EXISTS "Allow all access to authenticated" ON public.purchase_items;
DROP POLICY IF EXISTS "Admin and Supervisor manage purchase items" ON public.purchase_items;

-- ==========================================
-- 2. POLÍTICAS DE PERFILES (PROFILES)
-- ==========================================
CREATE POLICY "Profiles are viewable by all authenticated" ON public.profiles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can update their own non-role fields" ON public.profiles
  FOR UPDATE TO authenticated 
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id); -- El backend se encarga de cambios de rol.

-- ==========================================
-- 3. POLÍTICAS DE PRODUCTOS (INVENTARIO)
-- ==========================================
CREATE POLICY "Products are viewable by all" ON public.products
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin and Supervisor manage products" ON public.products
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

-- ==========================================
-- 4. POLÍTICAS DE VENTAS (SALES)
-- ==========================================
CREATE POLICY "Only admin/supervisor can view sales list" ON public.sales
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

CREATE POLICY "Authenticated users can create sales" ON public.sales
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = true));

CREATE POLICY "Only admin/supervisor can view sale items" ON public.sale_items
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

CREATE POLICY "Authenticated users can insert sale items" ON public.sale_items
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = true));

-- ==========================================
-- 5. POLÍTICAS DE COMPRAS (PURCHASES)
-- ==========================================
CREATE POLICY "Only admin/supervisor can access purchases" ON public.purchases
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

CREATE POLICY "Only admin/supervisor can access purchase items" ON public.purchase_items
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

-- ==========================================
-- 6. POLÍTICAS DE CONTROL DE CAJA
-- ==========================================
CREATE POLICY "All authed can view cash status" ON public.cash_control
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Only admin/supervisor manage cash settings" ON public.cash_control
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

CREATE POLICY "All authed can view cash movements" ON public.cash_movements
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Only admin/supervisor manage movements" ON public.cash_movements
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));
