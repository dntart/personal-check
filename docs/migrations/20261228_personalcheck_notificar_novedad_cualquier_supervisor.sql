-- ============================================================================
-- Compartir/notificar una novedad por WhatsApp (a pedido de Dante,
-- 2026-12-28): "cualquiera debería poder compartir una novedad
-- independientemente de que no la haya cargado".
--
-- La policy "movimientos_actualizacion" (20261008_..._rls_por_operacion.sql)
-- solo deja hacer UPDATE al Admin de organización o a quien cargó ese
-- movimiento puntual — a propósito, para Corregir/Eliminar (cambian datos
-- reales de la novedad). Compartir/notificar es otra cosa: no cambia nada
-- de la novedad en sí, solo avisa, así que cualquier supervisor con acceso
-- a esa área debería poder hacerlo aunque no la haya cargado él.
--
-- En vez de aflojar la policy de UPDATE general (eso sí dejaría a cualquier
-- supervisor editar cantidad/fecha/tipo de novedades ajenas), se agrega una
-- función aparte, security definer, que SOLO toca notificada_en/
-- notificada_por y valida el acceso al área por su cuenta.
-- ============================================================================

create or replace function personalcheck.marcar_novedad_notificada(p_movimiento_id uuid)
returns timestamptz
language plpgsql
security definer
as $$
declare
  v_area_id uuid;
  v_organizacion_id uuid;
  v_ahora timestamptz := now();
begin
  select o.area_id, m.organizacion_id
    into v_area_id, v_organizacion_id
  from personalcheck.movimientos m
  join personalcheck.operarios o on o.id = m.operario_id
  where m.id = p_movimiento_id
    and m.deleted_at is null;

  if v_area_id is null then
    raise exception 'Novedad no encontrada';
  end if;

  if not (
    (v_organizacion_id = personalcheck.org_actual() and personalcheck.puede_ver_area(v_area_id))
    or personalcheck.es_super_admin()
  ) then
    raise exception 'No tenés permiso para hacer esto';
  end if;

  update personalcheck.movimientos
    set notificada_en = v_ahora, notificada_por = auth.uid()
    where id = p_movimiento_id;

  return v_ahora;
end;
$$;
