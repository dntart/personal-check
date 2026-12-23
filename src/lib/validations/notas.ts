import { z } from "zod";

export const actualizarNotaOrganizacionSchema = z.object({
  texto: z
    .string()
    .trim()
    .max(500, "El texto no puede superar los 500 caracteres."),
});
