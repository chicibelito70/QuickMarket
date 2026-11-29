/**
 * Limpia el texto que escribe el usuario antes de meterlo en un filtro `.or()` de PostgREST.
 *
 * En `.or('name.ilike.%x%,sku.ilike.%x%')` la coma separa condiciones, los paréntesis
 * agrupan y las comillas o la barra invertida cambian cómo se interpreta el valor.
 * `%` y `*` son comodines de `ilike`. Si no se quitan, el usuario puede alterar el filtro.
 */
export const sanitizeSearchTerm = (term: string): string =>
  term
    .replace(/[,()%*\\"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
