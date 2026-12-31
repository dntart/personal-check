"use client";

import { useActionState, useState } from "react";
import { cargarNovedad, type EstadoNovedad } from "./actions";
import {
  OPCIONES_BLOQUE_30,
  OPCIONES_BLOQUE_30_ACUMULADO,
  formatearMinutosComoHoras,
  formatearFecha,
  formatearFechaLarga,
  puedeCompensarHoras,
  agruparFechasConsecutivas,
  CODIGO_COMPENSADO_TOMADO,
} from "@/lib/personal/reglas";
import { SelectorCalendarioMultiple } from "@/components/SelectorCalendarioMultiple";

function hoyISO(): string {
  return new Date().toISOString().slice(0, 10);
}

type Tipo = {
  id: string;
  codigo: string;
  nombre: string;
  unidad: string;
  requiere_adjunto: boolean;
  grupo: string | null;
};

export function NovedadForm({
  operarioId,
  tipos,
  minutosExtraAcumulados,
  saldoActual,
}: {
  operarioId: string;
  tipos: Tipo[];
  minutosExtraAcumulados: number;
  saldoActual: number;
}) {
  const accionConId = cargarNovedad.bind(null, operarioId);
  const [estado, formAction, enviando] = useActionState<
    EstadoNovedad,
    FormData
  >(accionConId, null);

  // "Horas extra compensadas" es interno (AGREGADO 2026-12-22, extendido a
  // salidas anticipadas 2026-12-23): solo se crea junto a otra novedad,
  // nunca aparece suelto acá.
  const tiposSeleccionables = tipos.filter(
    (t) => t.codigo !== "horas_extra_compensadas",
  );

  const [tipoId, setTipoId] = useState(tiposSeleccionables[0]?.id ?? "");
  const tipoSeleccionado = tiposSeleccionables.find((t) => t.id === tipoId);
  // Cuánto saldo queda disponible para tomarse (AGREGADO 2026-12-30, a
  // pedido de Dante: avisar si se le está por dar más días compensados de
  // los que tiene a favor) — solo aplica a este tipo puntual, es el único
  // en días con impacto "resta" del catálogo hoy.
  const esCompensadoTomado =
    tipoSeleccionado?.codigo === CODIGO_COMPENSADO_TOMADO;
  // "Cantidad" es el TOTAL de toda la carga (AGREGADO 2026-12-30, a pedido
  // de Dante: al tildar 10 días en el calendario, el campo debería sugerir
  // 10 — no 1 por día). Se reparte en partes iguales entre los días
  // elegidos al guardar (ver actions.ts). Se auto-completa con la cantidad
  // de días tildados mientras el admin no lo haya tocado a mano — si lo
  // edita, `cantidadTocada` evita que el autocompletado se lo pise.
  const [cantidad, setCantidad] = useState(1);
  const [cantidadTocada, setCantidadTocada] = useState(false);
  // Todo tipo en minutos, sin excepción, se carga en horas por desplegable
  // (2026-09-30, a pedido de Dante) — no hay ningún tipo del catálogo en
  // minutos que se cargue distinto, así que alcanza con mirar la unidad.
  const esMinutos = tipoSeleccionado?.unidad === "minutos";
  const puedeCompensar = puedeCompensarHoras(tipoSeleccionado?.codigo);
  const [horasCompensar, setHorasCompensar] = useState(0);

  // Selección múltiple de días (AGREGADO 2026-12-30, a pedido de Dante:
  // "necesito seleccionar... lunes a miércoles... salteado" — un rango
  // desde/hasta no alcanza porque no es necesariamente consecutivo). Solo
  // tiene sentido para tipos en días, y nunca junto con "descontar horas
  // acumuladas" (que es de un solo día) — mismo criterio que el respaldo
  // del servidor en actions.ts.
  const permiteRango = !esMinutos && !puedeCompensar;

  const [fechaUnica, setFechaUnica] = useState(hoyISO());
  const [fechasElegidas, setFechasElegidas] = useState<Set<string>>(
    () => new Set([hoyISO()]),
  );
  const [confirmaFutura, setConfirmaFutura] = useState(false);

  function toggleFecha(fecha: string) {
    setFechasElegidas((prev) => {
      const next = new Set(prev);
      if (next.has(fecha)) {
        // Siempre tiene que quedar al menos un día elegido.
        if (next.size > 1) next.delete(fecha);
      } else {
        next.add(fecha);
      }
      if (!cantidadTocada) setCantidad(next.size);
      return next;
    });
    setConfirmaFutura(false);
  }

  function cambiarTipo(nuevoId: string) {
    const nuevoTipo = tiposSeleccionables.find((t) => t.id === nuevoId);
    const nuevoPermiteRango =
      nuevoTipo?.unidad !== "minutos" &&
      !puedeCompensarHoras(nuevoTipo?.codigo);
    // Al cambiar de modo (único <-> múltiple), que no se "pierda" la fecha
    // que ya había elegido.
    if (nuevoPermiteRango && !permiteRango) {
      setFechasElegidas(new Set([fechaUnica]));
    } else if (!nuevoPermiteRango && permiteRango) {
      setFechaUnica([...fechasElegidas].sort()[0] ?? hoyISO());
    }
    setTipoId(nuevoId);
    setCantidad(1);
    setCantidadTocada(false);
  }

  const fechas = permiteRango ? [...fechasElegidas].sort() : [fechaUnica];
  const esFutura = fechas.some((f) => f > hoyISO());
  // "Cantidad" ya es el total (ver más arriba) — se reparte en partes
  // iguales al guardar, por eso acá alcanza con redondear para mostrar.
  const cantidadPorDia = Math.round((cantidad / fechas.length) * 100) / 100;
  // Los días consecutivos se agrupan en un solo movimiento al guardar (ver
  // actions.ts) — esta es la cantidad real de novedades que se van a crear,
  // no necesariamente igual a la cantidad de días elegidos.
  const grupos = agruparFechasConsecutivas(fechas);

  // Subcategorías (ej. "Falta justificada" con Día compensado / Certificado
  // médico / Certificado de estudio / Otras razones particulares, agregado
  // 2026-12-04) se agrupan en el desplegable con <optgroup> — el resto sigue
  // suelto, igual que siempre.
  const sinGrupo = tiposSeleccionables.filter((t) => !t.grupo);
  const gruposTipo = [
    ...new Set(tiposSeleccionables.map((t) => t.grupo).filter(Boolean)),
  ] as string[];

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="tipoMovimientoId" className="text-sm font-medium">
          Tipo de novedad
        </label>
        <select
          id="tipoMovimientoId"
          name="tipoMovimientoId"
          value={tipoId}
          onChange={(e) => cambiarTipo(e.target.value)}
          className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-acento"
        >
          {sinGrupo.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre}
            </option>
          ))}
          {gruposTipo.map((grupo) => (
            <optgroup key={grupo} label={grupo}>
              {tiposSeleccionables
                .filter((t) => t.grupo === grupo)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </div>

      {permiteRango ? (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Días</label>
          <SelectorCalendarioMultiple
            fechasElegidas={fechasElegidas}
            onToggle={toggleFecha}
          />
          <p className="text-xs opacity-60">
            Tocá cada día para sumarlo o sacarlo — no hace falta que sean
            consecutivos. Se crea una novedad por cada día elegido.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fecha" className="text-sm font-medium">
            Fecha
          </label>
          <input
            id="fecha"
            type="date"
            required
            value={fechaUnica}
            onChange={(e) => {
              setFechaUnica(e.target.value);
              setConfirmaFutura(false);
            }}
            className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm font-mono outline-none focus:border-acento"
          />
        </div>
      )}

      {/* El server action recibe siempre la lista completa de fechas acá,
          sin importar el modo (único o múltiple) — un solo input hidden
          por día elegido. */}
      {fechas.map((f) => (
        <input key={f} type="hidden" name="fechas" value={f} />
      ))}

      <div className="flex flex-col gap-1.5">
        <p className="rounded-sm border border-borde bg-superficie px-3 py-2 text-base font-semibold">
          {fechas.length > 1
            ? `📅 Vas a cargar ${fechas.length} días: ${fechas.map(formatearFecha).join(", ")}`
            : `📅 Vas a cargar: ${formatearFechaLarga(fechas[0])}`}
        </p>
        {esFutura && (
          <div className="flex flex-col gap-2 rounded-sm border border-negativo bg-negativo/10 px-3 py-2">
            <p className="text-sm font-semibold text-negativo">
              ⚠️ Hay una fecha a FUTURO. Si cargabas algo atrasado y te
              confundiste de mes, corregila antes de seguir.
            </p>
            <label className="flex items-center gap-2 text-sm text-negativo">
              <input
                type="checkbox"
                checked={confirmaFutura}
                onChange={(e) => setConfirmaFutura(e.target.checked)}
              />
              Confirmo que esta novedad es a futuro, no un error de fecha.
            </label>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="cantidad" className="text-sm font-medium">
          {esMinutos
            ? `Horas de ${tipoSeleccionado?.nombre.toLowerCase()}`
            : fechas.length > 1
              ? "Cantidad total (± días)"
              : "Cantidad (± días)"}
        </label>
        {esMinutos ? (
          <select
            key={tipoId}
            id="cantidad"
            name="cantidad"
            required
            defaultValue={30}
            className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm font-mono outline-none focus:border-acento"
          >
            {OPCIONES_BLOQUE_30.map((min) => (
              <option key={min} value={min}>
                {formatearMinutosComoHoras(min)}
              </option>
            ))}
          </select>
        ) : (
          <input
            id="cantidad"
            name="cantidad"
            type="number"
            step={0.5}
            required
            value={cantidad}
            onChange={(e) => {
              setCantidad(Number(e.target.value));
              setCantidadTocada(true);
            }}
            className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm font-mono outline-none focus:border-acento"
          />
        )}
        {!esMinutos && tipoSeleccionado?.nombre === "Ajuste manual" && (
          <p className="text-xs opacity-60">
            Podés cargar un número negativo para que reste del saldo.
          </p>
        )}
        {esCompensadoTomado && (
          <p
            className={`rounded-sm border px-3 py-2 text-sm font-medium ${
              cantidad > saldoActual
                ? "border-negativo bg-negativo/10 text-negativo"
                : "border-borde bg-superficie"
            }`}
          >
            {cantidad > saldoActual ? "⚠️ " : ""}
            Tiene disponibles: {saldoActual} días a favor
            {cantidad > saldoActual &&
              ` — esto le va a dejar un saldo de ${saldoActual - cantidad} días`}
          </p>
        )}
        {fechas.length > 1 && (
          <p className="text-xs opacity-60">
            Es el total de esta carga — se reparte en partes iguales entre los{" "}
            {fechas.length} días elegidos ({cantidadPorDia} por día). Se van a
            crear {grupos.length}{" "}
            {grupos.length === 1 ? "novedad" : "novedades"}
            {grupos.length !== fechas.length
              ? " (los días consecutivos quedan agrupados en una sola)."
              : "."}
          </p>
        )}
      </div>

      {puedeCompensar && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="horasCompensarMinutos"
            className="text-sm font-medium"
          >
            ¿Descontar horas acumuladas por esta novedad?
          </label>
          <p className="text-sm font-semibold text-acento">
            Tiene acumuladas:{" "}
            {formatearMinutosComoHoras(minutosExtraAcumulados)}
          </p>
          {minutosExtraAcumulados > 0 ? (
            <>
              <select
                id="horasCompensarMinutos"
                name="horasCompensarMinutos"
                value={horasCompensar}
                onChange={(e) => setHorasCompensar(Number(e.target.value))}
                className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm font-mono outline-none focus:border-acento"
              >
                <option value={0}>No descontar</option>
                {OPCIONES_BLOQUE_30_ACUMULADO.filter(
                  (min) => min <= minutosExtraAcumulados,
                ).map((min) => (
                  <option key={min} value={min}>
                    {formatearMinutosComoHoras(min)}
                  </option>
                ))}
              </select>
              {horasCompensar > 0 && (
                <p className="text-sm font-medium">
                  Quedarían acumuladas:{" "}
                  {formatearMinutosComoHoras(
                    minutosExtraAcumulados - horasCompensar,
                  )}
                </p>
              )}
            </>
          ) : (
            <input type="hidden" name="horasCompensarMinutos" value={0} />
          )}
          <p className="text-xs opacity-60">
            Opcional — si esta persona ya tenía horas extra acumuladas y esta
            novedad se cubre con esas horas, elegí cuántas descontarle. No hay
            un número fijo: lo decidís vos en cada caso.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="observaciones" className="text-sm font-medium">
          Observaciones
        </label>
        <textarea
          id="observaciones"
          name="observaciones"
          rows={4}
          className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-acento"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="adjuntoUrl" className="text-sm font-medium">
          Adjunto (link a la foto)
        </label>
        <input
          id="adjuntoUrl"
          name="adjuntoUrl"
          type="url"
          placeholder="https://..."
          className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-acento"
        />
        <p className="text-xs opacity-60">
          {tipoSeleccionado?.requiere_adjunto
            ? "Por ahora es opcional (todavía no hay dónde guardar fotos) — se va a pedir de vuelta cuando esté disponible."
            : "El upload directo de la foto todavía no está implementado — por ahora,"}{" "}
          {!tipoSeleccionado?.requiere_adjunto &&
            "subila a otro lado (Drive, WhatsApp Web, etc.) y pegá el link acá."}
        </p>
      </div>

      {estado?.error && (
        <p
          role="alert"
          className="rounded-sm border border-negativo bg-negativo/10 px-3 py-2 text-sm text-negativo"
        >
          {estado.error}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando || (esFutura && !confirmaFutura)}
        className="mt-2 rounded-sm bg-acento px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {enviando
          ? "Guardando…"
          : grupos.length > 1
            ? `Cargar ${grupos.length} novedades`
            : "Cargar novedad"}
      </button>
    </form>
  );
}
