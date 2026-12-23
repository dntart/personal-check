-- ============================================================================
-- Nota de organización: un bloque de texto corto por organización ("reglamento"
-- / avisos), visible para todos los que entran a esa organización (Admin y
-- Supervisores), editable solo por el Admin de organización.
--
-- Una fila por organización (organizacion_id es PK) — no es una lista de
-- avisos con fecha, es "el texto vigente ahora", que se reemplaza al editar.
-- ============================================================================

create table personalcheck.notas_organizacion (
  organizacion_id uuid primary key references personalcheck.organizaciones(id),
  texto           text not null default '',
  actualizada_por uuid references personalcheck.admins(id),
  updated_at      timestamptz not null default now()
);

alter table personalcheck.notas_organizacion enable row level security;

create policy "notas_organizacion_lectura" on personalcheck.notas_organizacion
  for select
  using (
    organizacion_id = personalcheck.org_actual()
    or personalcheck.es_super_admin()
  );

create policy "notas_organizacion_escritura" on personalcheck.notas_organizacion
  for insert
  with check (
    (organizacion_id = personalcheck.org_actual() and personalcheck.rol_actual() = 'admin')
    or personalcheck.es_super_admin()
  );

create policy "notas_organizacion_actualizacion" on personalcheck.notas_organizacion
  for update
  using (
    (organizacion_id = personalcheck.org_actual() and personalcheck.rol_actual() = 'admin')
    or personalcheck.es_super_admin()
  )
  with check (
    (organizacion_id = personalcheck.org_actual() and personalcheck.rol_actual() = 'admin')
    or personalcheck.es_super_admin()
  );
