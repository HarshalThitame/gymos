import { z } from "zod";
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[^<>\p{Cc}]*$/u);
const revision = z.int().positive();
export const fields = z.strictObject({
  theme: z.enum(["Performance", "Luxury"]),
  palette: z.enum(["Classic", "Ocean"]),
  name: text(100),
  headline: text(90),
  description: text(180),
  plans: text(500),
  offer: text(150),
  trainers: text(400),
  hours: text(150),
  address: text(300),
  phone: z.string().regex(/^(?:[+]?[1-9]\d{9,14})?$/),
  video: z.string().regex(/^(?:[\w-]{11})?$/),
});
export const slots = ["logo", "cover", "gallery"] as const;
const image = z
  .string()
  .max(400000)
  .regex(/^[A-Za-z0-9+/]*={0,2}$/);
export const content = fields.extend({
  logo: image,
  cover: image,
  gallery: image,
});
export type Site = z.infer<typeof content>;
export const websiteAction = z.strictObject({
  action: z.literal("website"),
  branch: z.uuid(),
  command: z.discriminatedUnion("op", [
    z.strictObject({ op: z.literal("read") }),
    z.strictObject({ op: z.literal("save"), revision, fields }),
    z.strictObject({
      op: z.literal("media"),
      revision,
      slot: z.enum(slots),
      image: z
        .string()
        .max(1350000)
        .regex(/^[A-Za-z0-9+/]*={0,2}$/),
    }),
    z.strictObject({ op: z.enum(["publish", "unpublish"]), revision }),
    z.strictObject({ op: z.literal("restore"), revision, version: revision }),
  ]),
});
export const enquiryAction = z.strictObject({
  action: z.literal("enquiry"),
  revision,
  phone: z.string().regex(/^[6-9]\d{9}$/),
  message: text(300).min(2),
  consent: z.literal(true),
});
