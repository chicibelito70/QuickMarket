-- Datos de ejemplo para desarrollo local (`supabase db reset` lo aplica después de las migraciones).
-- Es idempotente: se puede ejecutar varias veces sin duplicar filas.

INSERT INTO public.categories (name)
SELECT v.name
FROM (VALUES ('Lácteos'), ('Panadería'), ('Granos'), ('Abarrotes'), ('Limpieza'), ('Bebidas')) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM public.categories c WHERE lower(trim(c.name)) = lower(v.name));

INSERT INTO public.products (name, sku, category_id, price, stock, min_stock, tax_rate)
SELECT v.name, v.sku, c.id, v.price, v.stock, v.min_stock, v.tax_rate
FROM (VALUES
  ('Leche Entera 1L',      '750100', 'Lácteos',   1.50,  45, 10, 0.18),
  ('Pan de Caja 500g',     '750200', 'Panadería', 2.10,   8, 12, 0.18),
  ('Arroz Blanco 1kg',     '750300', 'Granos',    0.95, 120, 20, 0.00),
  ('Aceite de Girasol 1L', '750400', 'Abarrotes', 3.20,  15, 10, 0.16),
  ('Detergente Líquido',   '750500', 'Limpieza',  5.40,   5,  8, 0.18),
  ('Agua 500ml',           '750600', 'Bebidas',   0.60, 200, 24, 0.18)
) AS v(name, sku, category, price, stock, min_stock, tax_rate)
JOIN public.categories c ON lower(trim(c.name)) = lower(v.category)
-- El SKU es único solo entre productos activos (índice parcial products_sku_active_key).
ON CONFLICT (sku) WHERE is_deleted = false DO NOTHING;
