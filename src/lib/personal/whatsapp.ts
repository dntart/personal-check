// Compartir novedad por WhatsApp (a pedido de Dante, 2026-12-28): arma el
// link de wa.me y el texto del mensaje. Puro, sin acceso a datos — mismo
// criterio que reglas.ts, separado en su propio archivo porque es un
// concern distinto (contacto/mensajería) de las reglas de negocio.

/**
 * wa.me necesita el número completo con código de país, sin "+" ni
 * espacios/guiones. Si lo que cargaron ya trae el 54 adelante se respeta tal
 * cual; si no, se asume un celular argentino y se le antepone "549" (el "9"
 * es el prefijo que exige WhatsApp para celulares de Argentina).
 */
export function construirLinkWhatsapp(
  telefono: string,
  mensaje: string,
): string {
  const soloDigitos = telefono.replace(/\D/g, "");
  const numero = soloDigitos.startsWith("54")
    ? soloDigitos
    : `549${soloDigitos}`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

/** "3" -> "3 días a favor", "-2" -> "2 días en contra", "0" -> "0 días". */
function formatearSaldoDias(saldo: number): string {
  if (saldo > 0) return `${saldo} días a favor`;
  if (saldo < 0) return `${Math.abs(saldo)} días en contra`;
  return "0 días";
}

export function mensajeNovedadWhatsapp({
  nombreOperario,
  tipoNombre,
  fecha,
  detalle,
  observaciones,
  cargadoPor,
  saldoResultante,
}: {
  nombreOperario: string;
  tipoNombre: string;
  fecha: string;
  detalle: string;
  observaciones?: string | null;
  cargadoPor?: string | null;
  /**
   * Saldo en días de la persona DESPUÉS de esta novedad (AGREGADO
   * 2026-12-29, a pedido de Dante: "si la persona se tomó un día -1 también
   * arroje el resultado de los días que le quedan"). Pasar solo para
   * novedades que afectan el saldo en días (unidad "dias", impacto distinto
   * de "neutro") — para minutos o novedades neutras no aplica.
   */
  saldoResultante?: number;
}): string {
  let texto = `Hola ${nombreOperario}, te informamos la siguiente novedad:\n*${tipoNombre}* — ${fecha}\n${detalle}`;
  if (observaciones) texto += `\n${observaciones}`;
  if (saldoResultante !== undefined) {
    texto += `\nTe quedan: ${formatearSaldoDias(saldoResultante)}`;
  }
  // AGREGADO 2026-12-28, a pedido de Dante: que quede claro quién la cargó.
  if (cargadoPor) texto += `\nCargado por: ${cargadoPor}`;
  return texto;
}
