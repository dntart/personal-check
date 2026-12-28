-- ============================================================================
-- Compartir novedad por WhatsApp (a pedido de Dante, 2026-12-28):
-- 1. Teléfono de contacto por persona, para armar el link de wa.me.
-- 2. Marca de "ya se le avisó" en cada novedad, para no tener que acordarse
--    a mano quién ya fue notificado.
-- Ninguna política de RLS nueva: ambas columnas quedan cubiertas por las
-- políticas ya existentes de `operarios` y `movimientos`.
-- ============================================================================

alter table personalcheck.operarios
  add column telefono text;

alter table personalcheck.movimientos
  add column notificada_en timestamptz,
  add column notificada_por uuid references personalcheck.admins(id);
