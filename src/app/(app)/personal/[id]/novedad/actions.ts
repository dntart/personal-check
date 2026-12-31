"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { obtenerSesion } from "@/lib/supabase/sesion";
import { registrarAuditoria } from "@/lib/personal/auditoria";
import {
  obtenerSaldoOperario,
  obtenerMinutosExtraOperario,
  obtenerEmailsAdmins,
} from "@/lib/personal/data";
import {
  UMBRAL_SALDO_ALTO,
  UMBRAL_HORAS_EXTRA_ALTO,
  esBloque30,
  formatearMinutosComoHoras,
  puedeCompensarHoras,
  agruparFechasConsecutivas,
  CODIGO_HORAS_EXTRA_COMPENSADAS,
} from "@/lib/personal/reglas";
import { enviarEmail } from "@/lib/resend";
import { cargarNovedadSchema } from "@/lib/validations/personal";

export type EstadoNovedad = { error: string } | null;

/**
 * Cargar novedad (spec sección 6.5 y 5). El adjunto de imagen todavía no
 * está implementado (falta el bucket de Storage + políticas) — por ahora
 * queda como link opcional en vez de upload real.
 */
export async function cargarNovedad(
  operarioId: string,
  _estadoPrevio: EstadoNovedad,
  formData: FormData,
): Promise<EstadoNovedad> {
  const sesion = await obtenerSesion();
  if (!sesion || sesion.tipo !== "admin") {
    return { error: "No tenés permiso para hacer esto." };
  }

  if (sesion.rol === "supervisor" && sesion.operarioId === operarioId) {
    return {
      error:
        "No podés cargarte novedades a vos mismo — pedíselo al encargado general.",
    };
  }

  const parsed = cargarNovedadSchema.safeParse({
    operarioId,
    tipoMovimientoId: formData.get("tipoMovimientoId"),
    fechas: formData.getAll("fechas"),
    cantidad: formData.get("cantidad"),
    observaciones: formData.get("observaciones") || undefined,
    horasCompensarMinutos: formData.get("horasCompensarMinutos") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();

  const { data: tipo } = await supabase
    .from("tipos_movimiento")
    .select("id, codigo, nombre, unidad, requiere_adjunto")
    .eq("id", parsed.data.tipoMovimientoId)
    .maybeSingle();

  if (!tipo) return { error: "Tipo de novedad inválido." };

  // El formulario ya lo fuerza con un desplegable (un <input type=number>
  // con step no impide tipear cualquier valor a mano, sobre todo en
  // mobile), pero esto viene de un FormData crudo — puede llegar cualquier
  // cosa sin pasar por el select. Doble chequeo del lado del servidor.
  if (
    esBloque30(tipo.codigo) &&
    (parsed.data.cantidad <= 0 || parsed.data.cantidad % 30 !== 0)
  ) {
    return { error: `"${tipo.nombre}" se carga en bloques de 30 minutos.` };
  }

  // Compensar horas extra acumuladas con este día (AGREGADO 2026-12-22,
  // extendido a salidas anticipadas 2026-12-23): el formulario ya lo oculta
  // para cualquier otro tipo, esto es el respaldo del servidor.
  const horasCompensarMinutos = parsed.data.horasCompensarMinutos ?? 0;
  if (horasCompensarMinutos > 0 && !puedeCompensarHoras(tipo.codigo)) {
    return {
      error:
        'Descontar horas acumuladas solo está disponible al cargar "Día extra trabajado" o una salida anticipada.',
    };
  }
  if (horasCompensarMinutos % 30 !== 0) {
    return {
      error: "Las horas a descontar se cargan en bloques de 30 minutos.",
    };
  }

  // Uno o varios días sueltos (AGREGADO 2026-12-30, a pedido de Dante:
  // elegirlos a mano en un calendario propio) — "descontar horas
  // acumuladas" es inherentemente de un solo día, así que si viene con
  // varias fechas (manipulando el formulario) solo se toma la primera; el
  // formulario ya lo oculta para cualquier tipo con rango habilitado.
  const fechas =
    horasCompensarMinutos > 0
      ? [parsed.data.fechas[0]]
      : [...new Set(parsed.data.fechas)].sort();

  const MAX_DIAS_POR_CARGA = 62;
  if (fechas.length > MAX_DIAS_POR_CARGA) {
    return {
      error: `Elegiste demasiados días (máximo ${MAX_DIAS_POR_CARGA}).`,
    };
  }

  // "Cantidad" que llega del formulario es el TOTAL de toda la carga
  // (AGREGADO 2026-12-30, a pedido de Dante: al tildar 10 días, el campo
  // sugiere 10 en total, no 1 por día) — se reparte en partes iguales entre
  // los días elegidos. Con un solo día (el caso de siempre) es una división
  // por 1, no cambia nada.
  const cantidadPorDia = parsed.data.cantidad / fechas.length;

  // Los días consecutivos quedan en un único movimiento (AGREGADO
  // 2026-12-30, a pedido de Dante: una licencia larga, ej. 30 días
  // seguidos, no debería ensuciar Novedades con 30 filas idénticas) — solo
  // los días salteados (ej. lunes/martes/miércoles de varias semanas)
  // generan movimientos separados.
  const grupos = agruparFechasConsecutivas(fechas);

  const adjuntoUrl = String(formData.get("adjuntoUrl") ?? "").trim() || null;
  // TEMPORAL (2026-09-17, a pedido explícito de Dante): el bucket de
  // Supabase Storage para las fotos de justificativo todavía no existe, así
  // que exigir el adjunto acá bloqueaba cargar faltas/tardanzas justificadas
  // sin ninguna forma de cumplir el requisito. Se vuelve a exigir
  // (descomentando esto) en cuanto el upload de fotos esté implementado —
  // ver docs/PERSONALCHECK-SPEC.md sección 5, nota "TEMPORAL".
  //
  // if (tipo.requiere_adjunto && !adjuntoUrl) {
  //   return {
  //     error: `"${tipo.nombre}" requiere adjuntar el justificativo (por ahora, pegá el link de la foto ya subida — el upload directo todavía no está implementado).`,
  //   };
  // }

  const { data: movimientosCreados, error } = await supabase
    .from("movimientos")
    .insert(
      grupos.map((grupo) => ({
        organizacion_id: sesion.organizacionId,
        operario_id: operarioId,
        admin_id: sesion.id,
        tipo_movimiento_id: parsed.data.tipoMovimientoId,
        fecha: grupo[0],
        cantidad: cantidadPorDia * grupo.length,
        observaciones: parsed.data.observaciones ?? null,
        adjunto_url: adjuntoUrl,
      })),
    )
    .select("id, fecha, cantidad");

  if (error || !movimientosCreados || movimientosCreados.length === 0) {
    return { error: "No se pudo guardar la novedad." };
  }

  // No se audita con el "cantidad"/"fechas" del formulario: cada fila
  // guardó su propia fecha de inicio y la cantidad ya agrupada.
  const {
    fechas: _fechas,
    cantidad: _cantidadTotal,
    ...datosComunes
  } = parsed.data;
  await Promise.all(
    movimientosCreados.map((m) =>
      registrarAuditoria(supabase, {
        organizacionId: sesion.organizacionId,
        adminId: sesion.id,
        accion: "crear",
        entidad: "movimiento",
        entidadId: m.id,
        datosNuevos: {
          ...datosComunes,
          fecha: m.fecha,
          cantidad: m.cantidad,
        },
      }),
    ),
  );

  // Descontar horas acumuladas solo aplica a un único día (ver `fechas`
  // más arriba) — acá `movimientosCreados` siempre tiene exactamente un
  // elemento cuando se llega a este bloque.
  if (horasCompensarMinutos > 0) {
    const { data: tipoCompensacion } = await supabase
      .from("tipos_movimiento")
      .select("id")
      .eq("codigo", CODIGO_HORAS_EXTRA_COMPENSADAS)
      .maybeSingle();

    if (tipoCompensacion) {
      const { data: compensacion, error: errorCompensacion } = await supabase
        .from("movimientos")
        .insert({
          organizacion_id: sesion.organizacionId,
          operario_id: operarioId,
          admin_id: sesion.id,
          tipo_movimiento_id: tipoCompensacion.id,
          fecha: fechas[0],
          cantidad: horasCompensarMinutos,
          observaciones: `Compensa "${tipo.nombre}" del ${fechas[0]}`,
        })
        .select("id")
        .single();

      if (!errorCompensacion && compensacion) {
        await registrarAuditoria(supabase, {
          organizacionId: sesion.organizacionId,
          adminId: sesion.id,
          accion: "crear",
          entidad: "movimiento",
          entidadId: compensacion.id,
          datosNuevos: {
            tipoMovimientoId: tipoCompensacion.id,
            fecha: fechas[0],
            cantidad: horasCompensarMinutos,
            novedadCompensadaId: movimientosCreados[0].id,
          },
        });
      }
    }
  }

  await Promise.all([
    avisarSiSaldoFueraDeRango(operarioId, sesion.organizacionNombre),
    avisarSiHorasExtraAltas(operarioId, sesion.organizacionNombre),
  ]);

  redirect(`/personal/${operarioId}`);
}

export type EstadoMarcarNotificada =
  { error: string } | { notificadaEn: string };

/**
 * Marca una novedad como "ya avisada" (a pedido de Dante, 2026-12-28: botón
 * "Compartir" en la ficha que abre WhatsApp con el mensaje de la novedad).
 * A diferencia de Corregir/Eliminar, cualquier supervisor con acceso a esa
 * área puede notificarla aunque no la haya cargado él (2026-12-28, a pedido
 * explícito de Dante) — no cambia ningún dato real de la novedad, solo
 * avisa. Por eso llama a la función `marcar_novedad_notificada` (security
 * definer) en vez de un UPDATE directo: esa función valida el acceso al
 * área por su cuenta, sin aflojar la policy general de UPDATE de
 * `movimientos` (que sí debe seguir restringida a Admin/quien cargó, para
 * no dejar editar cantidad/fecha/tipo de novedades ajenas).
 */
export async function marcarNovedadNotificada(
  movimientoId: string,
): Promise<EstadoMarcarNotificada> {
  const sesion = await obtenerSesion();
  if (!sesion || sesion.tipo !== "admin") {
    return { error: "No tenés permiso para hacer esto." };
  }

  const supabase = await createClient();

  const { data: notificadaEn, error } = await supabase.rpc(
    "marcar_novedad_notificada",
    { p_movimiento_id: movimientoId },
  );

  if (error || !notificadaEn) {
    return { error: "No se pudo marcar como notificada." };
  }

  await registrarAuditoria(supabase, {
    organizacionId: sesion.organizacionId,
    adminId: sesion.id,
    accion: "editar",
    entidad: "movimiento",
    entidadId: movimientoId,
    datosNuevos: { notificada_en: notificadaEn },
  });

  return { notificadaEn };
}

/**
 * Alertas (spec sección 5 y roadmap Fase 2): si esta novedad dejó a la
 * persona con saldo negativo o ≥ umbral, avisa por email a los Admin de la
 * organización. No bloquea la carga de la novedad si el email falla.
 */
export async function avisarSiSaldoFueraDeRango(
  operarioId: string,
  organizacionNombre: string,
) {
  try {
    const supabase = await createClient();
    const [saldo, emails, { data: operario }] = await Promise.all([
      obtenerSaldoOperario(operarioId),
      obtenerEmailsAdmins(),
      supabase
        .from("operarios")
        .select("nombre")
        .eq("id", operarioId)
        .maybeSingle(),
    ]);

    if (saldo >= 0 && saldo < UMBRAL_SALDO_ALTO) return;

    const motivo =
      saldo < 0 ? "saldo negativo" : `saldo alto (≥ ${UMBRAL_SALDO_ALTO} días)`;

    await enviarEmail({
      to: emails,
      subject: `PersonalCheck — Alerta de ${motivo}: ${operario?.nombre ?? "una persona"}`,
      text: `${operario?.nombre ?? "Una persona"} tiene ${motivo} en ${organizacionNombre}.\n\nSaldo actual: ${saldo} días.\n\nRevisalo en la Nómina de PersonalCheck.`,
    });
  } catch (err) {
    console.error("No se pudo evaluar/enviar la alerta de saldo:", err);
  }
}

/**
 * A pedido de Dante (2026-09-24): "cuando un personal acumule más de 4
 * horas... podría cambiarse por un día completo a favor". Mismo mecanismo
 * que avisarSiSaldoFueraDeRango — no bloquea la carga si el email falla.
 */
export async function avisarSiHorasExtraAltas(
  operarioId: string,
  organizacionNombre: string,
) {
  try {
    const supabase = await createClient();
    const [minutos, emails, { data: operario }] = await Promise.all([
      obtenerMinutosExtraOperario(operarioId),
      obtenerEmailsAdmins(),
      supabase
        .from("operarios")
        .select("nombre")
        .eq("id", operarioId)
        .maybeSingle(),
    ]);

    if (minutos < UMBRAL_HORAS_EXTRA_ALTO) return;

    const acumulado = formatearMinutosComoHoras(minutos);

    await enviarEmail({
      to: emails,
      subject: `PersonalCheck — Horas extra acumuladas: ${operario?.nombre ?? "una persona"}`,
      text: `${operario?.nombre ?? "Una persona"} tiene ${acumulado} de horas extra acumuladas en ${organizacionNombre} — podrían cambiarse por un día completo a favor.\n\nRevisalo en la ficha de la persona en PersonalCheck.`,
    });
  } catch (err) {
    console.error("No se pudo evaluar/enviar la alerta de horas extra:", err);
  }
}
