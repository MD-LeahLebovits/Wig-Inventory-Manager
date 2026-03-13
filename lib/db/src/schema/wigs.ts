import { pgTable, serial, text, numeric, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const wigStatusEnum = pgEnum("wig_status", ["available", "assigned", "sold", "returned"]);

export const wigsTable = pgTable("wigs", {
  id: serial("id").primaryKey(),
  style: text("style").notNull(),
  color: text("color").notNull(),
  size: text("size").notNull(),
  costPrice: numeric("cost_price", { precision: 10, scale: 2 }).notNull(),
  sellingPrice: numeric("selling_price", { precision: 10, scale: 2 }).notNull(),
  status: wigStatusEnum("status").notNull().default("available"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertWigSchema = createInsertSchema(wigsTable).omit({ id: true, status: true, createdAt: true }).extend({
  costPrice: z.union([z.string(), z.number()]).transform(v => String(v)),
  sellingPrice: z.union([z.string(), z.number()]).transform(v => String(v)),
});
export type InsertWig = z.infer<typeof insertWigSchema>;
export type Wig = typeof wigsTable.$inferSelect;
