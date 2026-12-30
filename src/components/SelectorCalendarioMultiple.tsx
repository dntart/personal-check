"use client";

import { useState } from "react";
import { DIAS_SEMANA, NOMBRE_MES } from "@/lib/personal/reglas";

// DIAS_SEMANA está ordenado lunes(1)..domingo(7) (ISO) — acá se necesita
// domingo primero para calzar con getUTCDay() (0 = domingo) y con el mismo
// orden que usa el date picker nativo del navegador.
const DIAS_SEMANA_DOMINGO_PRIMERO = [
  DIAS_SEMANA[6],
  ...DIAS_SEMANA.slice(0, 6),
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function fechaISO(anio: number, mes: number, dia: number) {
  return `${anio}-${pad(mes)}-${pad(dia)}`;
}

/**
 * Calendario propio con selección múltiple de días sueltos (AGREGADO
 * 2026-12-30, a pedido de Dante: "necesito... seleccionar... lunes a
 * miércoles... así desde/hasta en dos calendarios... no me parece
 * práctico"). Cada día es un botón que suma/saca esa fecha del conjunto
 * elegido — a diferencia de un rango desde/hasta, permite combinaciones
 * salteadas (ej. solo los días que la persona realmente trabaja).
 */
export function SelectorCalendarioMultiple({
  fechasElegidas,
  onToggle,
}: {
  fechasElegidas: Set<string>;
  onToggle: (fecha: string) => void;
}) {
  const hoy = new Date();
  const [mesVisible, setMesVisible] = useState({
    anio: hoy.getFullYear(),
    mes: hoy.getMonth() + 1, // 1-indexado
  });

  function cambiarMes(delta: number) {
    setMesVisible(({ anio, mes }) => {
      const fecha = new Date(Date.UTC(anio, mes - 1 + delta, 1));
      return { anio: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() + 1 };
    });
  }

  const primerDiaSemana = new Date(
    Date.UTC(mesVisible.anio, mesVisible.mes - 1, 1),
  ).getUTCDay(); // 0 = domingo
  const diasEnMes = new Date(
    Date.UTC(mesVisible.anio, mesVisible.mes, 0),
  ).getUTCDate();

  const celdas: (number | null)[] = [
    ...Array(primerDiaSemana).fill(null),
    ...Array.from({ length: diasEnMes }, (_, i) => i + 1),
  ];

  return (
    <div className="rounded-sm border border-borde bg-superficie p-3">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => cambiarMes(-1)}
          className="rounded-sm px-2 py-1 text-sm hover:bg-papel"
          aria-label="Mes anterior"
        >
          ←
        </button>
        <p className="text-sm font-medium">
          {NOMBRE_MES[mesVisible.mes - 1]} {mesVisible.anio}
        </p>
        <button
          type="button"
          onClick={() => cambiarMes(1)}
          className="rounded-sm px-2 py-1 text-sm hover:bg-papel"
          aria-label="Mes siguiente"
        >
          →
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs opacity-60">
        {DIAS_SEMANA_DOMINGO_PRIMERO.map((d) => (
          <div key={d.valor}>{d.corto}</div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {celdas.map((dia, i) => {
          if (dia === null) return <div key={`vacio-${i}`} />;
          const fecha = fechaISO(mesVisible.anio, mesVisible.mes, dia);
          const elegido = fechasElegidas.has(fecha);
          return (
            <button
              key={fecha}
              type="button"
              onClick={() => onToggle(fecha)}
              className={`rounded-sm py-1.5 text-sm font-mono transition-colors ${
                elegido
                  ? "bg-acento font-semibold text-white"
                  : "hover:bg-papel"
              }`}
            >
              {dia}
            </button>
          );
        })}
      </div>
    </div>
  );
}
