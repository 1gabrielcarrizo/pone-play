import { z } from "zod";

export const roomPinSchema = z.object({
  pinCode: z
    .string()
    .trim()
    .regex(/^[0-9]{4,6}$/, "Ingresa un PIN numérico de 4 a 6 dígitos."),
});

export type RoomPinInput = z.infer<typeof roomPinSchema>;
