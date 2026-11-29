# database/ (obsoleto)

Los scripts que había aquí (`schema.sql`, `purchases_schema.sql`, `secure_policies.sql`)
se reemplazaron por migraciones versionadas en [`supabase/migrations`](../supabase/migrations).

`schema.sql` empezaba con `DROP TABLE ... CASCADE`: ejecutarlo otra vez borraba todos los datos.
Las migraciones no borran nada y se pueden volver a aplicar.

Si necesitas consultar los scripts antiguos, están en el historial de git
(`git show 5fa1b0c:database/schema.sql`).
