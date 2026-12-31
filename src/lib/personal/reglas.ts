// Reglas de negocio centrales de PersonalCheck (spec secciones 5 y 6.3).
// Puras, sin acceso a datos — así se pueden testear y reusar tanto en
// Server Components como en el cálculo de informes más adelante.

export type Turno = "manana" | "tarde";

export const NOMBRE_MES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const DIAS_SEMANA: { valor: number; nombre: string; corto: string }[] = [
  { valor: 1, nombre: "Lunes", corto: "Lun" },
  { valor: 2, nombre: "Martes", corto: "Mar" },
  { valor: 3, nombre: "Miércoles", corto: "Mié" },
  { valor: 4, nombre: "Jueves", corto: "Jue" },
  { valor: 5, nombre: "Viernes", corto: "Vie" },
  { valor: 6, nombre: "Sábado", corto: "Sáb" },
  { valor: 7, nombre: "Domingo", corto: "Dom" },
];

/**
 * El turno NO es un campo en la base — se calcula por día a partir de la
 * hora de inicio de ese día. Antes de las 13:00 = mañana, si no, tarde.
 * (spec sección 4, tabla horarios_semanales, y sección 6.3)
 */
export function calcularTurno(horaInicio: string): Turno {
  // horaInicio viene de Postgres como "HH:MM:SS" — comparación lexicográfica
  // funciona porque el formato está siempre zero-padded.
  return horaInicio < "13:00:00" ? "manana" : "tarde";
}

export function formatearHora(hora: string): string {
  // "08:00:00" -> "08:00"
  return hora.slice(0, 5);
}

/**
 * "2026-09-18" -> "18/09/2026" (a pedido de Dante: día-mes-año, no
 * año-mes-día). A propósito NO pasa por `new Date(...)`: una fecha pura sin
 * hora, parseada como Date, se interpreta en UTC y al formatearla en la
 * zona horaria local puede mostrar el día anterior — manipulación de
 * string directa, sin ese riesgo.
 */
export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}

const NOMBRE_DIA_POR_GETUTCDAY = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];

/**
 * "2026-12-20" -> "viernes 20 de diciembre de 2026" (AGREGADO 2026-12-16, a
 * pedido de Dante: varios supervisores cargaron novedades en el mes
 * equivocado sin notarlo porque el <input type="date"> nativo solo muestra
 * numeritos chicos — esto se muestra como confirmación legible antes de
 * guardar). Mismo cuidado que `formatearFecha`: se arma la fecha con
 * `Date.UTC` y se lee con `getUTCDay()`, nunca con el local time del
 * browser, para no correrse de día según el huso horario.
 */
export function formatearFechaLarga(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const diaSemana =
    NOMBRE_DIA_POR_GETUTCDAY[
      new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay()
    ];
  return `${diaSemana} ${dia} de ${NOMBRE_MES[mes - 1].toLowerCase()} de ${anio}`;
}

/**
 * "2026-12-28" -> "28/12/2026 (lun)" (AGREGADO 2026-12-29, a pedido de
 * Dante: "sería práctico si en los días... diga si fue lunes martes etc"
 * en el resumen de las novedades). Mismo cuidado que formatearFechaLarga:
 * Date.UTC + getUTCDay(), nunca el local time del browser.
 */
export function formatearFechaConDia(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const diaSemanaISO = new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay() || 7; // domingo (0) -> 7
  const corto = DIAS_SEMANA.find((d) => d.valor === diaSemanaISO)?.corto ?? "";
  return `${formatearFecha(fecha)} (${corto})`;
}

/**
 * Agrupa fechas ISO en sub-listas de días consecutivos del calendario real
 * (AGREGADO 2026-12-30, a pedido de Dante: "si son días consecutivos...
 * debería estar en un solo movimiento" — una licencia larga, ej. 30 días
 * seguidos, no debería crear 30 filas idénticas en Novedades; pero días
 * salteados, ej. lunes/martes/miércoles de varias semanas, sí tienen que
 * quedar separados). Asume `fechas` ya viene ordenada ascendente y sin
 * duplicados. Mismo cuidado que el resto del archivo: Date.UTC, nunca el
 * local time del browser.
 */
export function agruparFechasConsecutivas(fechas: string[]): string[][] {
  if (fechas.length === 0) return [];

  const grupos: string[][] = [[fechas[0]]];
  for (let i = 1; i < fechas.length; i++) {
    const grupoActual = grupos[grupos.length - 1];
    const ultima = grupoActual[grupoActual.length - 1];
    const [anio, mes, dia] = ultima.split("-").map(Number);
    const siguienteEsperada = new Date(Date.UTC(anio, mes - 1, dia + 1))
      .toISOString()
      .slice(0, 10);
    if (fechas[i] === siguienteEsperada) {
      grupoActual.push(fechas[i]);
    } else {
      grupos.push([fechas[i]]);
    }
  }
  return grupos;
}

/**
 * Efecto de un movimiento sobre el saldo en días (spec sección 5).
 * - suma: se suma la cantidad tal cual (incluye ajuste_manual, donde el
 *   admin ya carga el signo en `cantidad`)
 * - resta: se resta la cantidad
 * - neutro: no toca el saldo (falta justificada, tardanza)
 */
export function calcularEfecto(
  impacto: "suma" | "resta" | "neutro",
  cantidad: number,
): number {
  if (impacto === "resta") return -cantidad;
  if (impacto === "neutro") return 0;
  return cantidad;
}

export const UMBRAL_SALDO_ALTO = 15;

/**
 * A partir de cuántos minutos acumulados de "Hora extra trabajada" avisar
 * (spec/pedido de Dante, 2026-09-24: "cuando un personal acumule más de 4
 * horas... podría cambiarse por un día completo a favor"). Mismo mecanismo
 * que UMBRAL_SALDO_ALTO: alimenta tanto la campanita de alertas como el
 * mail que se manda a los Admin al cargar/corregir una novedad.
 */
export const UMBRAL_HORAS_EXTRA_ALTO = 240; // 4 horas, en minutos

/**
 * Tardanza se separa en injustificada/justificada (decisión de negocio que
 * reemplaza a la de spec sección 5/9 — a veces la demora es por una causa
 * ajena a la persona, ej: no le entregaron la llave, y no debería anotarse
 * como una tardanza real). Solo la injustificada cuenta para el contador
 * informativo de minutos acumulados — mismo patrón que
 * falta_injustificada/falta_justificada. Ninguna de las dos toca el saldo
 * en días.
 */
export const CODIGO_TARDANZA_INJUSTIFICADA = "tardanza_injustificada";

/**
 * Contador informativo de horas extra acumuladas en la ficha de la persona
 * (a pedido de Dante: "no tengo como contabilizar el total... de las horas
 * extras trabajadas") — mismo patrón que minutosTardanza: se suma la
 * cantidad de todas las novedades de este tipo, nunca toca el saldo en
 * días (es neutro, ver catálogo).
 */
export const CODIGO_HORA_EXTRA_TRABAJADA = "hora_extra_trabajada";

/**
 * "Cobrar" horas acumuladas (AGREGADO 2026-12-22, a pedido de Dante; extendido
 * a salidas anticipadas 2026-12-23): al cargar "Día extra trabajado" o una
 * salida anticipada, el administrador puede, a su criterio, descontar del
 * acumulado de `CODIGO_HORA_EXTRA_TRABAJADA` la cantidad de horas que esa
 * novedad representa. Tipo interno — nunca aparece suelto en el desplegable
 * de "Cargar novedad" (ver NovedadForm), solo se crea junto a otra novedad.
 * El contador de la ficha pasa a ser neto: horas trabajadas menos horas ya
 * compensadas.
 */
export const CODIGO_HORAS_EXTRA_COMPENSADAS = "horas_extra_compensadas";
export const CODIGO_DIA_EXTRA_TRABAJADO = "dia_extra_trabajado";

/**
 * Contador informativo de días compensados tomados, acumulado histórico
 * (AGREGADO 2026-12-30, a pedido de Dante: ver de un vistazo cuántos días
 * compensados tomó cada persona y cuántos le quedan, para todo el personal
 * a la vez) — mismo patrón que minutosTardanza/minutosExtra: se suma la
 * cantidad de todas las novedades de este tipo, aparte del saldo neto.
 */
export const CODIGO_COMPENSADO_TOMADO = "compensado_tomado";

/**
 * Además de "Día extra trabajado", las salidas anticipadas (AGREGADO
 * 2026-12-23, a pedido de Dante) también pueden cubrirse con horas extra
 * acumuladas — ej.: se va media hora antes, pero ya tiene horas a favor, así
 * que esa salida no le resta nada.
 */
export function puedeCompensarHoras(codigo: string | undefined): boolean {
  return (
    codigo !== undefined &&
    (codigo === CODIGO_DIA_EXTRA_TRABAJADO ||
      codigo.startsWith("salida_anticipada"))
  );
}

/**
 * "90" -> "1 h 30 min". El acumulado de horas extra es histórico (nunca se
 * resetea, mismo criterio que el saldo en días) y en la práctica puede
 * juntar varias horas — mostrarlo en minutos crudos (ej. "600 min") es
 * mucho menos legible que "10 h".
 */
export function formatearMinutosComoHoras(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  if (resto === 0) return `${horas} h`;
  return `${horas} h ${resto} min`;
}

export function esAdministracion(nombreDeArea: string): boolean {
  return nombreDeArea.trim().toLowerCase() === "administración";
}

/**
 * Tipos de novedad que se cargan en bloques de 30 minutos (30, 60, 90…),
 * no minuto a minuto — Salida anticipada (a pedido de Dante, "podemos
 * hacerla cada 30 minutos"), Hora extra trabajada (mismo criterio, porque
 * en la práctica los permisos/horas extra se dan en medias horas), y
 * AGREGADO 2026-09-30: Tardanza (injustificada/justificada) y Cambio de
 * horario — a pedido explícito de Dante de que **todos** los tipos en
 * minutos se carguen y se muestren en horas, con un desplegable de
 * opciones en vez de un número libre. Son, sin excepción, TODOS los tipos
 * de `unidad = 'minutos'` del catálogo — no hay ningún otro tipo en
 * minutos que haya quedado afuera de esta lista.
 *
 * Un solo lugar para esta lista: la usan tanto los formularios (para
 * mostrar un <select> en vez de un número libre — un <input type=number>
 * con step no impide tipear cualquier valor a mano, sobre todo en mobile)
 * como las Server Actions (para no confiar solo en el <select> del
 * cliente).
 */
const CODIGOS_BLOQUE_30 = [
  "hora_extra_trabajada",
  "tardanza_injustificada",
  "tardanza_justificada",
  "cambio_horario",
];
export function esBloque30(codigo: string | undefined): boolean {
  return (
    codigo !== undefined &&
    (codigo.startsWith("salida_anticipada") ||
      CODIGOS_BLOQUE_30.includes(codigo))
  );
}
export const OPCIONES_BLOQUE_30 = Array.from(
  { length: 8 },
  (_, i) => (i + 1) * 30,
);

// Para descontar horas extra acumuladas al cargar un día extra: el
// acumulado puede superar las 4 horas que alcanzan para una novedad de un
// solo día, así que ofrece bloques de 30 min hasta 12 horas.
export const OPCIONES_BLOQUE_30_ACUMULADO = Array.from(
  { length: 24 },
  (_, i) => (i + 1) * 30,
);
