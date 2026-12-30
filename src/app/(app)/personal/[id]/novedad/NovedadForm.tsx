"use client";

import { useActionState, useState } from "react";
import { cargarNovedad, type EstadoNovedad } from "./actions";
import {
  OPCIONES_BLOQUE_30,
  OPCIONES_BLOQUE_30_ACUMULADO,
  formatearMinutosComoHoras,
  formatearFechaLarga,
  puedeCompensarHoras,
  rangoDeFechas,
  CODIGO_COMPENSADO_TOMADO,
} from "@/lib/personal/reglas";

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
  const [cantidad, setCantidad] = useState(1);
  // Todo tipo en minutos, sin excepción, se carga en horas por desplegable
  // (2026-09-30, a pedido de Dante) — no hay ningún tipo del catálogo en
  // minutos que se cargue distinto, así que alcanza con mirar la unidad.
  const esMinutos = tipoSeleccionado?.unidad === "minutos";
  const puedeCompensar = puedeCompensarHoras(tipoSeleccionado?.codigo);
  const [horasCompensar, setHorasCompensar] = useState(0);

  // Rango de fechas (AGREGADO 2026-12-30, a pedido de Dante: "cargar
  // varios días de una, como una reserva de hotel"). Solo tiene sentido
  // para tipos en días, y nunca junto con "descontar horas acumuladas"
  // (que es de un solo día) — mismo criterio que el respaldo del servidor
  // en actions.ts.
  const permiteRango = !esMinutos && !puedeCompensar;

  const [fechaDesde, setFechaDesde] = useState(hoyISO());
  const [fechaHasta, setFechaHasta] = useState(hoyISO());
  const [confirmaFutura, setConfirmaFutura] = useState(false);

  function cambiarFechaDesde(nueva: string) {
    setFechaDesde(nueva);
    if (fechaHasta < nueva) setFechaHasta(nueva);
    setConfirmaFutura(false);
  }

  function cambiarFechaHasta(nueva: string) {
    setFechaHasta(nueva);
    setConfirmaFutura(false);
  }

  const diasDelRango = permiteRango
    ? rangoDeFechas(fechaDesde, fechaHasta)
    : [fechaDesde];
  const esFutura = diasDelRango[diasDelRango.length - 1] > hoyISO();
  // Misma cantidad se aplica a cada día del rango (ver ayuda debajo de
  // "Cantidad"), así que el total pedido es cantidad × cantidad de días.
  const diasSolicitados = cantidad * diasDelRango.length;

  // Subcategorías (ej. "Falta justificada" con Día compensado / Certificado
  // médico / Certificado de estudio / Otras razones particulares, agregado
  // 2026-12-04) se agrupan en el desplegable con <optgroup> — el resto sigue
  // suelto, igual que siempre.
  const sinGrupo = tiposSeleccionables.filter((t) => !t.grupo);
  const grupos = [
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
          onChange={(e) => {
            setTipoId(e.target.value);
            setCantidad(1);
          }}
          className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-acento"
        >
          {sinGrupo.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre}
            </option>
          ))}
          {grupos.map((grupo) => (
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

      <div className="flex flex-col gap-1.5">
        <label htmlFor="fecha" className="text-sm font-medium">
          {permiteRango ? "Fecha desde" : "Fecha"}
        </label>
        <input
          id="fecha"
          name="fecha"
          type="date"
          required
          value={fechaDesde}
          onChange={(e) => cambiarFechaDesde(e.target.value)}
          className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm font-mono outline-none focus:border-acento"
        />
      </div>

      {permiteRango && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fechaHasta" className="text-sm font-medium">
            Fecha hasta
          </label>
          <input
            id="fechaHasta"
            name="fechaHasta"
            type="date"
            required
            min={fechaDesde}
            value={fechaHasta}
            onChange={(e) => cambiarFechaHasta(e.target.value)}
            className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm font-mono outline-none focus:border-acento"
          />
          <p className="text-xs opacity-60">
            Dejala igual a &quot;Fecha desde&quot; para un solo día, o elegí una
            fecha posterior para cargar varios días de una — se crea una novedad
            por cada día del rango, como al reservar varias noches.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <p className="rounded-sm border border-borde bg-superficie px-3 py-2 text-base font-semibold">
          {diasDelRango.length > 1
            ? `📅 Vas a cargar ${diasDelRango.length} días: del ${formatearFechaLarga(fechaDesde)} al ${formatearFechaLarga(fechaHasta)}`
            : `📅 Vas a cargar: ${formatearFechaLarga(fechaDesde)}`}
        </p>
        {esFutura && (
          <div className="flex flex-col gap-2 rounded-sm border border-negativo bg-negativo/10 px-3 py-2">
            <p className="text-sm font-semibold text-negativo">
              ⚠️ Esta fecha es a FUTURO. Si cargabas algo atrasado y te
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
            onChange={(e) => setCantidad(Number(e.target.value))}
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
              diasSolicitados > saldoActual
                ? "border-negativo bg-negativo/10 text-negativo"
                : "border-borde bg-superficie"
            }`}
          >
            {diasSolicitados > saldoActual ? "⚠️ " : ""}
            Tiene disponibles: {saldoActual} días a favor
            {diasSolicitados > saldoActual &&
              ` — esto le va a dejar un saldo de ${saldoActual - diasSolicitados} días`}
          </p>
        )}
        {diasDelRango.length > 1 && (
          <p className="text-xs opacity-60">
            Esta cantidad se aplica a cada uno de los {diasDelRango.length} días
            del rango — se crea una novedad por día.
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
          : diasDelRango.length > 1
            ? `Cargar ${diasDelRango.length} novedades`
            : "Cargar novedad"}
      </button>
    </form>
  );
}
