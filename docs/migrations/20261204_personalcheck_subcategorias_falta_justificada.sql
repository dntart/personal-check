-- Reorganiza "Falta justificada" en 4 subcategorías (a pedido explícito de
-- Dante, tras detectar que supervisores cargaban un día compensado como
-- "Falta justificada" y el día nunca se restaba del saldo — ver el caso de
-- Sonia Jaljal y Dante Segovia, corregidos a mano por separado):
--
--   1. Día compensado        -> resta  (único que toca el saldo)
--   2. Certificado médico    -> neutro
--   3. Certificado de estudio -> neutro
--   4. Otras razones particulares -> neutro
--
-- "Día compensado" como categoría suelta desaparece del desplegable: se
-- absorbe dentro de "Falta justificada" reutilizando el mismo código
-- (`compensado_tomado`), sin tocar su impacto ni los movimientos ya
-- cargados con ese código.
--
-- "Falta justificada" (código `falta_justificada`) se renombra a "Otras
-- razones particulares" y pasa a ser una subcategoría más — las 114
-- novedades históricas ya cargadas con ese código quedan automáticamente
-- como "Otras razones particulares", sin necesitar ninguna migración de
-- datos.
--
-- El adjunto deja de ser obligatorio en el diseño para las 4 (a pedido de
-- Dante: "no tengo habilitado para subir imágenes") — reemplaza la nota
-- TEMPORAL 2026-09-17 del spec, que preveía reactivarlo a futuro.

alter table personalcheck.tipos_movimiento
  add column if not exists grupo text;

update personalcheck.tipos_movimiento
set grupo = 'Falta justificada'
where codigo in ('compensado_tomado', 'falta_justificada');

update personalcheck.tipos_movimiento
set nombre = 'Otras razones particulares',
    requiere_adjunto = false,
    updated_at = now()
where codigo = 'falta_justificada';

insert into personalcheck.tipos_movimiento
  (codigo, nombre, impacto, unidad, requiere_adjunto, grupo)
values
  ('certificado_medico', 'Certificado médico', 'neutro', 'dias', false, 'Falta justificada'),
  ('certificado_estudio', 'Certificado de estudio', 'neutro', 'dias', false, 'Falta justificada');
