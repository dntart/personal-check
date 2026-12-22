-- Permite "cobrar" horas extra acumuladas como un día (a pedido explícito
-- de Dante): hasta ahora "Hora extra trabajada" (neutro, minutos) era un
-- contador informativo que nunca bajaba, y "Día extra trabajado" (suma,
-- días) no tenía ninguna relación con ese contador.
--
-- Tipo nuevo, interno — nunca aparece suelto en el desplegable de "Cargar
-- novedad" (NovedadForm lo filtra a propósito): solo se crea en conjunto
-- con un "Día extra trabajado", cuando el administrador decide a mano
-- cuántas horas acumuladas corresponden a ese día (no hay umbral fijo en
-- el sistema — 8, 6, lo que considere ese día). Resta del acumulado sin
-- tocar ni borrar las cargas históricas de "Hora extra trabajada" — mismo
-- criterio aditivo que el resto del sistema.

insert into personalcheck.tipos_movimiento
  (codigo, nombre, impacto, unidad, requiere_adjunto)
values
  ('horas_extra_compensadas', 'Horas extra compensadas', 'resta', 'minutos', false);
