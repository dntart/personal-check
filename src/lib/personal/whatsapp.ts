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

export function mensajeNovedadWhatsapp({
  nombreOperario,
  tipoNombre,
  fecha,
  detalle,
  observaciones,
  cargadoPor,
}: {
  nombreOperario: string;
  tipoNombre: string;
  fecha: string;
  detalle: string;
  observaciones?: string | null;
  cargadoPor?: string | null;
}): string {
  let texto = `Hola ${nombreOperario}, te informamos la siguiente novedad:\n*${tipoNombre}* — ${fecha}\n${detalle}`;
  if (observaciones) texto += `\n${observaciones}`;
  // AGREGADO 2026-12-28, a pedido de Dante: que quede claro quién la cargó.
  if (cargadoPor) texto += `\nCargado por: ${cargadoPor}`;
  return texto;
}
