import { pgTable, serial, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { wigsTable } from "./wigs";
import { sellersTable } from "./sellers";

export const assignmentStatusEnum = pgEnum("assignment_status", ["assigned", "sold", "returned"]);

export const assignmentsTable = pgTable("assignments", {
  id: serial("id").primaryKey(),
  wigId: integer("wig_id").notNull().references(() => wigsTable.id),
  sellerId: integer("seller_id").notNull().references(() => sellersTable.id),
  status: assignmentStatusEnum("status").notNull().default("assigned"),
  assignedAt: timestamp("assigned_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertAssignmentSchema = createInsertSchema(assignmentsTable).omit({ id: true, status: true, assignedAt: true, updatedAt: true });
export type InsertAssignment = z.infer<typeof insertAssignmentSchema>;
export type Assignment = typeof assignmentsTable.$inferSelect;
