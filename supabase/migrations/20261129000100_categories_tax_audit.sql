-- =====================================================================
-- QuickMarket · Tarea 6
--   1. Categorías como tabla referenciada (products.category_id)
--   2. ITBIS por producto (products.tax_rate)
--   3. Columnas de auditoría (created_by, updated_at)
--   4. Restricciones que el código ya asumía
--
-- No borra datos. Es idempotente: se puede volver a aplicar.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Categorías
-- ---------------------------------------------------------------------
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid();

-- Las categorías escritas como texto en productos pasan a la tabla (sin duplicar, sin
-- distinguir mayúsculas ni espacios).
INSERT INTO public.categories (name)
SELECT DISTINCT ON (lower(trim(p.category))) trim(p.category)
FROM public.products p
WHERE nullif(trim(p.category), '') IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.categories c WHERE lower(trim(c.name)) = lower(trim(p.category)))
ORDER BY lower(trim(p.category)), trim(p.category);

-- Nombre único sin distinguir mayúsculas. Si ya hay duplicados, se avisa y no se crea
-- el índice (hay que unificarlos a mano y volver a aplicar la migración).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.categories GROUP BY lower(trim(name)) HAVING count(*) > 1) THEN
    RAISE NOTICE 'Hay categorías duplicadas; no se creó categories_name_unique_idx';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS categories_name_unique_idx ON public.categories (lower(trim(name)));
  END IF;
END $$;

DROP POLICY IF EXISTS "Categories are viewable by authenticated" ON public.categories;
CREATE POLICY "Categories are viewable by authenticated" ON public.categories
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admin and Supervisor manage categories" ON public.categories;
CREATE POLICY "Admin and Supervisor manage categories" ON public.categories
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'supervisor') AND is_active = true));

-- ---------------------------------------------------------------------
-- 2. Productos: categoría por id, ITBIS y auditoría
-- ---------------------------------------------------------------------
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS tax_rate NUMERIC(5,4) NOT NULL DEFAULT 0.18;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_tax_rate_range') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_tax_rate_range CHECK (tax_rate >= 0 AND tax_rate <= 1);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_price_non_negative') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_price_non_negative CHECK (price >= 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_stock_non_negative') THEN
    ALTER TABLE public.products ADD CONSTRAINT products_stock_non_negative CHECK (stock >= 0) NOT VALID;
  END IF;
END $$;

-- Rellenar category_id a partir del texto existente
UPDATE public.products p
SET category_id = c.id
FROM public.categories c
WHERE p.category_id IS NULL
  AND nullif(trim(p.category), '') IS NOT NULL
  AND lower(trim(c.name)) = lower(trim(p.category));

CREATE INDEX IF NOT EXISTS products_category_id_idx ON public.products (category_id);

-- `products.category` se conserva como copia del nombre (solo lectura) para no romper
-- reportes ni lectores antiguos. La fuente de verdad es category_id.
COMMENT ON COLUMN public.products.category IS 'Obsoleta: copia del nombre de la categoría, la mantiene un trigger. Usar category_id.';

CREATE OR REPLACE FUNCTION public.sync_product_category_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.category_id IS NULL THEN
    NEW.category := NULL;
  ELSE
    SELECT name INTO NEW.category FROM public.categories WHERE id = NEW.category_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_product_category_name ON public.products;
CREATE TRIGGER sync_product_category_name
  BEFORE INSERT OR UPDATE OF category_id ON public.products
  FOR EACH ROW EXECUTE PROCEDURE public.sync_product_category_name();

-- Si se renombra una categoría, se actualiza la copia en sus productos.
CREATE OR REPLACE FUNCTION public.propagate_category_rename()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.products SET category = NEW.name WHERE category_id = NEW.id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS propagate_category_rename ON public.categories;
CREATE TRIGGER propagate_category_rename
  AFTER UPDATE OF name ON public.categories
  FOR EACH ROW WHEN (OLD.name IS DISTINCT FROM NEW.name)
  EXECUTE PROCEDURE public.propagate_category_rename();

DROP TRIGGER IF EXISTS update_categories_updated_at ON public.categories;
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

-- ---------------------------------------------------------------------
-- 3. Ventas y compras: auditoría y valores válidos
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_invoice_type_check') THEN
    ALTER TABLE public.sales ADD CONSTRAINT sales_invoice_type_check
      CHECK (invoice_type IN ('normal', 'consumidor', 'fiscal')) NOT VALID;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS sale_items_sale_id_idx ON public.sale_items (sale_id);
CREATE INDEX IF NOT EXISTS purchase_items_purchase_id_idx ON public.purchase_items (purchase_id);
CREATE INDEX IF NOT EXISTS purchase_items_product_id_idx ON public.purchase_items (product_id);

-- ---------------------------------------------------------------------
-- 4. Caja: un solo registro por día
--    El backend hace upsert por `date`; sin este índice cada "Abrir turno"
--    creaba una fila nueva y la consulta del día fallaba con varias filas.
-- ---------------------------------------------------------------------
ALTER TABLE public.cash_control ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL;
ALTER TABLE public.cash_control ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid();
ALTER TABLE public.cash_movements ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.cash_control GROUP BY date HAVING count(*) > 1) THEN
    RAISE NOTICE 'Hay varios registros de caja para un mismo día; no se creó cash_control_date_key';
  ELSIF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cash_control_date_key') THEN
    ALTER TABLE public.cash_control ADD CONSTRAINT cash_control_date_key UNIQUE (date);
  END IF;
END $$;

DROP TRIGGER IF EXISTS update_cash_control_updated_at ON public.cash_control;
CREATE TRIGGER update_cash_control_updated_at BEFORE UPDATE ON public.cash_control
  FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS cash_movements_cash_control_id_idx ON public.cash_movements (cash_control_id);

-- ---------------------------------------------------------------------
-- 5. Storage para comprobantes de compra (solo existe en Supabase)
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'storage')
     AND EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'storage' AND tablename = 'buckets') THEN
    INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', true)
    ON CONFLICT (id) DO NOTHING;

    DROP POLICY IF EXISTS "Authed users can upload receipts" ON storage.objects;
    CREATE POLICY "Authed users can upload receipts" ON storage.objects
      FOR INSERT TO authenticated WITH CHECK (bucket_id = 'receipts');

    DROP POLICY IF EXISTS "Anyone can view receipts" ON storage.objects;
    CREATE POLICY "Anyone can view receipts" ON storage.objects
      FOR SELECT TO authenticated USING (bucket_id = 'receipts');
  END IF;
END $$;
