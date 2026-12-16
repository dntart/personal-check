-- Vincula cada supervisor con su propia ficha de personal (a pedido
-- explícito de Dante, tras detectar que Mercedes Tarifa — supervisora —
-- también tiene ficha propia en Personal, y no había forma de que el
-- sistema supiera que son la misma persona).
--
-- A partir de ahora, un Supervisor (rol = 'supervisor') no debería poder
-- cargarse novedades a sí mismo — eso queda exclusivamente para el
-- encargado general (rol = 'admin'). Para bloquearlo hace falta saber qué
-- ficha de `operarios` corresponde a cada supervisor: de acá en más, toda
-- invitación de supervisor va a pedir obligatoriamente esa ficha (ya
-- existente en Personal, nunca se crea una nueva en el flujo de invitación).
--
-- `unique`: una ficha de personal no puede estar vinculada a dos
-- supervisores distintos.

alter table personalcheck.admins
  add column if not exists operario_id uuid references personalcheck.operarios(id),
  add constraint admins_operario_id_unique unique (operario_id);

-- Backfill de los 7 supervisores actuales (confirmado uno por uno con
-- Dante — "Agustín Pacheco" se vincula a la ficha "Pacheco Agustín", no a
-- "Ailén Pacheco", que es otra persona sin cuenta de supervisora todavía).
update personalcheck.admins set operario_id = '61fe9712-e067-4916-ac9b-bc5cd6829058' where id = '9adc90b6-f6a3-47d6-ab8f-949ff36fe803'; -- Ada Ampuero
update personalcheck.admins set operario_id = '28d32ea5-d639-44bb-a380-748c7bb4c72f' where id = 'd7e727cb-8384-4384-bf68-77463d5c3eb0'; -- Agustín Pacheco -> Pacheco Agustín
update personalcheck.admins set operario_id = '2ef3b046-988b-4401-81d5-22b05f926512' where id = '4dfae590-0e37-45da-921b-1fb44c67eb0f'; -- Diego Rioja
update personalcheck.admins set operario_id = '2ea85f3f-1f2a-4b35-a3dc-65e6b0ba2784' where id = '972d0d11-73e7-4f1c-8bd9-072ed698ba1a'; -- Lilia Mercedes Tarifa
update personalcheck.admins set operario_id = 'd4ac3078-4fb6-446d-801a-251ac522bc3e' where id = 'd59235f7-6fd5-455b-9b67-d5d6562f446d'; -- Monasterio Nilda del Valle
update personalcheck.admins set operario_id = '165375ea-86c1-4731-b8a2-9ed1201d8fe6' where id = '54f3fd44-7cd4-4c82-b3f8-e7631f0bb29f'; -- Priscila Jaqueline Chaile
update personalcheck.admins set operario_id = 'b522369a-5702-4cf1-8519-3e716e61f61e' where id = '389000c6-6cb7-403f-84c6-3ed69dba498b'; -- Yamila Sosa
