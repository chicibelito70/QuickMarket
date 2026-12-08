-- =====================================================================
-- QuickMarket · Tarea 10: RLS endurecido
--
-- Objetivo: que nadie pueda saltarse las reglas usando la anon key desde el navegador.
--
--   1. Funciones de apoyo: current_user_role(), is_active_user(), is_staff().
--   2. profiles: un usuario ya no puede cambiar su propio rol ni reactivarse
--      (antes un cajero podía hacerse admin con update({ role: 'admin' })).
--      Solo ve su perfil; admin y supervisor ven todos.
--   3. Login por nombre de usuario sin exponer la tabla: email_for_username().
--   4. Toda lectura exige una cuenta activa; las cuentas bloqueadas no ven nada.
--   5. Escrituras directas solo donde la app las necesita (productos y categorías,
--      admin/supervisor). Ventas, compras y caja se escriben solo desde el backend.
--
-- No borra datos. El backend usa service_role, que no pasa por RLS.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Funciones de apoyo
--    SECURITY DEFINER: leen profiles sin pasar por su propio RLS (evita recursión).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = true)
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(public.current_user_role() IN ('admin', 'supervisor'), false)
$$;

REVOKE ALL ON FUNCTION public.current_user_role(), public.is_active_user(), public.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_role(), public.is_active_user(), public.is_staff() TO authenticated, service_role;

-- ---------------------------------------------------------------------
-- 2. profiles
-- ---------------------------------------------------------------------
-- Desde la API solo se pueden cambiar full_name y username del propio perfil.
-- Rol, estado, correo e id solo los cambia el backend (service_role) o un superusuario.
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND (
       NEW.role IS DISTINCT FROM OLD.role
    OR NEW.is_active IS DISTINCT FROM OLD.is_active
    OR NEW.email IS DISTINCT FROM OLD.email
    OR NEW.id IS DISTINCT FROM OLD.id
  ) THEN
    RAISE EXCEPTION 'No tiene permisos para cambiar el rol, el estado o el correo de un perfil'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_columns ON public.profiles;
CREATE TRIGGER protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE PROCEDURE public.protect_profile_columns();

-- Los perfiles solo los crea el trigger de registro o el backend.
REVOKE INSERT, DELETE ON public.profiles FROM anon, authenticated;

DROP POLICY IF EXISTS "Profiles are viewable by all authenticated" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own non-role fields" ON public.profiles;

DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT TO authenticated USING (id = auth.uid());

DROP POLICY IF EXISTS "Staff read all profiles" ON public.profiles;
CREATE POLICY "Staff read all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "Active users update own profile" ON public.profiles;
CREATE POLICY "Active users update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND public.is_active_user())
  WITH CHECK (id = auth.uid());

-- ---------------------------------------------------------------------
-- 3. Login por nombre de usuario
--    El login busca el correo antes de iniciar sesión (como anon). Antes leía
--    profiles directamente, lo que exigía abrir la tabla. Esta función devuelve
--    solo el correo de un usuario activo, y nada más.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.email_for_username(p_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM public.profiles
  WHERE username = lower(trim(p_username)) AND is_active = true
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.email_for_username(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.email_for_username(text) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 4. Catálogo: lectura para cuentas activas; escritura para admin/supervisor
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Products are viewable by all" ON public.products;
DROP POLICY IF EXISTS "Admin and Supervisor manage products" ON public.products;

DROP POLICY IF EXISTS "Active users read products" ON public.products;
CREATE POLICY "Active users read products" ON public.products
  FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Staff insert products" ON public.products;
CREATE POLICY "Staff insert products" ON public.products
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Staff update products" ON public.products;
CREATE POLICY "Staff update products" ON public.products
  FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Categories are viewable by authenticated" ON public.categories;
DROP POLICY IF EXISTS "Admin and Supervisor manage categories" ON public.categories;

DROP POLICY IF EXISTS "Active users read categories" ON public.categories;
CREATE POLICY "Active users read categories" ON public.categories
  FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Staff manage categories" ON public.categories;
CREATE POLICY "Staff manage categories" ON public.categories
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ---------------------------------------------------------------------
-- 5. Ventas: solo lectura para admin/supervisor (se crean con create_sale)
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Only admin/supervisor can view sales list" ON public.sales;
DROP POLICY IF EXISTS "Staff read sales" ON public.sales;
CREATE POLICY "Staff read sales" ON public.sales
  FOR SELECT TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "Only admin/supervisor can view sale items" ON public.sale_items;
DROP POLICY IF EXISTS "Staff read sale items" ON public.sale_items;
CREATE POLICY "Staff read sale items" ON public.sale_items
  FOR SELECT TO authenticated USING (public.is_staff());

REVOKE INSERT, UPDATE, DELETE ON public.sales, public.sale_items FROM anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Compras y caja: solo lectura para admin/supervisor; se escriben desde el backend
--    (antes FOR ALL: un supervisor podía insertar compras sin sumar stock).
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Only admin/supervisor can access purchases" ON public.purchases;
DROP POLICY IF EXISTS "Staff read purchases" ON public.purchases;
CREATE POLICY "Staff read purchases" ON public.purchases
  FOR SELECT TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "Only admin/supervisor can access purchase items" ON public.purchase_items;
DROP POLICY IF EXISTS "Staff read purchase items" ON public.purchase_items;
CREATE POLICY "Staff read purchase items" ON public.purchase_items
  FOR SELECT TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "All authed can view cash status" ON public.cash_control;
DROP POLICY IF EXISTS "Only admin/supervisor manage cash settings" ON public.cash_control;
DROP POLICY IF EXISTS "Staff read cash control" ON public.cash_control;
CREATE POLICY "Staff read cash control" ON public.cash_control
  FOR SELECT TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "All authed can view cash movements" ON public.cash_movements;
DROP POLICY IF EXISTS "Only admin/supervisor manage movements" ON public.cash_movements;
DROP POLICY IF EXISTS "Staff read cash movements" ON public.cash_movements;
CREATE POLICY "Staff read cash movements" ON public.cash_movements
  FOR SELECT TO authenticated USING (public.is_staff());

REVOKE INSERT, UPDATE, DELETE ON
  public.purchases, public.purchase_items, public.cash_control, public.cash_movements
  FROM anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. Secuencias de comprobantes: cuentas activas leen, admin modifica
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Active users read invoice sequences" ON public.invoice_sequences;
CREATE POLICY "Active users read invoice sequences" ON public.invoice_sequences
  FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Admin manages invoice sequences" ON public.invoice_sequences;
CREATE POLICY "Admin manages invoice sequences" ON public.invoice_sequences
  FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

REVOKE INSERT, DELETE ON public.invoice_sequences FROM anon, authenticated;

-- ---------------------------------------------------------------------
-- 8. anon no lee nada de las tablas de negocio
-- ---------------------------------------------------------------------
REVOKE ALL ON
  public.profiles, public.categories, public.products, public.sales, public.sale_items,
  public.purchases, public.purchase_items, public.cash_control, public.cash_movements,
  public.invoice_sequences
  FROM anon;

-- ---------------------------------------------------------------------
-- 9. Storage: los comprobantes de compra solo los suben y ven admin/supervisor
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'storage' AND tablename = 'objects') THEN
    DROP POLICY IF EXISTS "Authed users can upload receipts" ON storage.objects;
    DROP POLICY IF EXISTS "Anyone can view receipts" ON storage.objects;

    DROP POLICY IF EXISTS "Staff upload receipts" ON storage.objects;
    CREATE POLICY "Staff upload receipts" ON storage.objects
      FOR INSERT TO authenticated WITH CHECK (bucket_id = 'receipts' AND public.is_staff());

    DROP POLICY IF EXISTS "Staff view receipts" ON storage.objects;
    CREATE POLICY "Staff view receipts" ON storage.objects
      FOR SELECT TO authenticated USING (bucket_id = 'receipts' AND public.is_staff());
  END IF;
END $$;
