-- =====================================================================
-- QuickMarket · Tarea 8: índices de búsqueda y borrado lógico de productos
--
--   1. Borrado lógico: products.is_deleted / deleted_at / deleted_by.
--      Eliminar un producto lo oculta del catálogo y del POS, pero las ventas y
--      compras pasadas lo siguen mostrando. Antes, borrar un producto vendido fallaba
--      por la FK de sale_items (o se perdía el historial si no tenía ventas).
--   2. El SKU es único solo entre productos activos: se puede reutilizar el de uno borrado.
--   3. Índices pg_trgm para la búsqueda por nombre o SKU (ILIKE '%texto%').
--
-- No borra datos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Borrado lógico
-- ---------------------------------------------------------------------
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- Completa deleted_at / deleted_by al marcar (y los limpia al restaurar).
CREATE OR REPLACE FUNCTION public.stamp_product_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.is_deleted AND NOT OLD.is_deleted THEN
    NEW.deleted_at := now();
    NEW.deleted_by := auth.uid();
  ELSIF NOT NEW.is_deleted AND OLD.is_deleted THEN
    NEW.deleted_at := NULL;
    NEW.deleted_by := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stamp_product_deletion ON public.products;
CREATE TRIGGER stamp_product_deletion
  BEFORE UPDATE OF is_deleted ON public.products
  FOR EACH ROW EXECUTE PROCEDURE public.stamp_product_deletion();

-- Desde la API ya no se puede borrar físicamente un producto: se marca como borrado.
-- (El backend con service_role conserva el permiso, por ejemplo para limpiar datos de prueba.)
REVOKE DELETE ON public.products FROM anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. SKU único solo entre productos activos
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_sku_key' AND conrelid = 'public.products'::regclass) THEN
    ALTER TABLE public.products DROP CONSTRAINT products_sku_key;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS products_sku_active_key
  ON public.products (sku)
  WHERE is_deleted = false;

-- ---------------------------------------------------------------------
-- 3. Índices de búsqueda
--    En Supabase las extensiones van en el esquema `extensions`.
-- ---------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- Parciales: la app siempre busca con `is_deleted = false`.
CREATE INDEX IF NOT EXISTS products_name_trgm_idx
  ON public.products USING gin (name extensions.gin_trgm_ops)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS products_sku_trgm_idx
  ON public.products USING gin (sku extensions.gin_trgm_ops)
  WHERE is_deleted = false;

-- Historial de ventas por producto y caja del día (ventas en efectivo por fecha).
CREATE INDEX IF NOT EXISTS sale_items_product_id_idx ON public.sale_items (product_id);
CREATE INDEX IF NOT EXISTS sales_payment_method_created_at_idx ON public.sales (payment_method, created_at);

-- ---------------------------------------------------------------------
-- 4. No se puede vender ni comprar un producto borrado
--    (misma firma que en la tarea 7: CREATE OR REPLACE conserva los permisos).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_sale(
  p_user_id uuid,
  p_items jsonb,
  p_subtotal numeric,
  p_tax_amount numeric,
  p_total_amount numeric,
  p_payment_method text,
  p_invoice_type text,
  p_customer_name text,
  p_customer_rnc text
) RETURNS TABLE (sale_id uuid, ncf text, sequence_number bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sale_id uuid;
  v_seq public.invoice_sequences%ROWTYPE;
  v_number bigint;
  v_ncf text;
  item record;
  v_stock integer;
  v_deleted boolean;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'La venta no tiene productos';
  END IF;

  -- 1. Stock. Productos bloqueados ordenados por id (sin deadlocks entre ventas).
  FOR item IN
    SELECT t.product_id, sum(t.quantity)::integer AS quantity
    FROM jsonb_to_recordset(p_items) AS t(product_id uuid, quantity integer)
    GROUP BY t.product_id
    ORDER BY t.product_id
  LOOP
    IF item.quantity IS NULL OR item.quantity <= 0 THEN
      RAISE EXCEPTION 'Cantidad inválida para %', item.product_id;
    END IF;

    SELECT stock, is_deleted INTO v_stock, v_deleted FROM public.products WHERE id = item.product_id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no encontrado: %', item.product_id;
    END IF;
    IF v_deleted THEN
      RAISE EXCEPTION 'Producto dado de baja: %', item.product_id;
    END IF;
    IF v_stock < item.quantity THEN
      RAISE EXCEPTION 'Stock insuficiente para %', item.product_id;
    END IF;
  END LOOP;

  -- 2. Siguiente número del comprobante.
  SELECT * INTO v_seq FROM public.invoice_sequences
  WHERE invoice_type = coalesce(p_invoice_type, 'normal')
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No hay secuencia de comprobantes para el tipo %', p_invoice_type;
  END IF;
  IF NOT v_seq.is_active THEN
    RAISE EXCEPTION 'La secuencia de comprobantes % está desactivada', v_seq.code;
  END IF;
  IF v_seq.valid_until IS NOT NULL AND v_seq.valid_until < current_date THEN
    RAISE EXCEPTION 'La secuencia de comprobantes % venció el %', v_seq.code, v_seq.valid_until;
  END IF;
  IF v_seq.max_number IS NOT NULL AND v_seq.next_number > v_seq.max_number THEN
    RAISE EXCEPTION 'Se agotaron los comprobantes autorizados para %', v_seq.code;
  END IF;

  v_number := v_seq.next_number;
  v_ncf := v_seq.prefix || lpad(v_number::text, v_seq.digits, '0');
  UPDATE public.invoice_sequences SET next_number = next_number + 1 WHERE code = v_seq.code;

  -- 3. Venta, líneas y descuento de stock.
  INSERT INTO public.sales (
    user_id, subtotal, tax_amount, total_amount, payment_method,
    ncf, invoice_type, customer_name, customer_rnc, sequence_code, sequence_number
  ) VALUES (
    p_user_id, p_subtotal, p_tax_amount, p_total_amount, p_payment_method,
    v_ncf, coalesce(p_invoice_type, 'normal'), p_customer_name, p_customer_rnc, v_seq.code, v_number
  ) RETURNING id INTO v_sale_id;

  INSERT INTO public.sale_items (sale_id, product_id, quantity, unit_price, total_price)
  SELECT v_sale_id, t.product_id, t.quantity, t.unit_price, t.total_price
  FROM jsonb_to_recordset(p_items) AS t(product_id uuid, quantity integer, unit_price numeric, total_price numeric);

  UPDATE public.products p
  SET stock = p.stock - s.quantity
  FROM (
    SELECT t.product_id, sum(t.quantity)::integer AS quantity
    FROM jsonb_to_recordset(p_items) AS t(product_id uuid, quantity integer)
    GROUP BY t.product_id
  ) s
  WHERE p.id = s.product_id;

  RETURN QUERY SELECT v_sale_id, v_ncf, v_number;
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
  v_deleted boolean;
BEGIN
  INSERT INTO public.purchases (user_id, supplier_name, total_cost, receipt_url)
  VALUES (p_user_id, p_supplier_name, p_total_cost, p_receipt_url)
  RETURNING id INTO v_purchase_id;

  FOR item IN SELECT * FROM jsonb_to_recordset(p_items) AS t(
    product_id uuid, quantity integer, unit_cost numeric, total_cost numeric, new_selling_price numeric
  )
  LOOP
    SELECT is_deleted INTO v_deleted FROM public.products WHERE id = item.product_id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no encontrado: %', item.product_id;
    END IF;
    IF v_deleted THEN
      RAISE EXCEPTION 'Producto dado de baja: %', item.product_id;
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
