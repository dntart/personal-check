-- Falta injustificada ya implica descuento de sueldo (fuera de este
-- sistema) — que además restara del saldo de días a favor era un doble
-- descuento (plata + días). Pasa a ser "neutro", igual que falta_justificada:
-- queda registrada (timeline, informes) pero no mueve el saldo en días.
update personalcheck.tipos_movimiento
set impacto = 'neutro'
where codigo = 'falta_injustificada';
