import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { assignmentsTable, wigsTable, sellersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const createAssignmentSchema = z.object({
  wigId: z.number().int(),
  sellerId: z.number().int(),
});

const updateStatusSchema = z.object({
  status: z.enum(["sold", "returned"]),
});

function formatAssignment(a: typeof assignmentsTable.$inferSelect, wig?: typeof wigsTable.$inferSelect, seller?: typeof sellersTable.$inferSelect) {
  return {
    ...a,
    assignedAt: a.assignedAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    wig: wig ? {
      ...wig,
      costPrice: parseFloat(wig.costPrice),
      sellingPrice: parseFloat(wig.sellingPrice),
      createdAt: wig.createdAt.toISOString(),
    } : undefined,
    seller: seller ? { ...seller, createdAt: seller.createdAt.toISOString() } : undefined,
  };
}

router.get("/", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(assignmentsTable)
      .leftJoin(wigsTable, eq(assignmentsTable.wigId, wigsTable.id))
      .leftJoin(sellersTable, eq(assignmentsTable.sellerId, sellersTable.id))
      .orderBy(assignmentsTable.assignedAt);

    const assignments = rows.map(r => formatAssignment(r.assignments, r.wigs ?? undefined, r.sellers ?? undefined));
    res.json(assignments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const parsed = createAssignmentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

    const [wig] = await db.select().from(wigsTable).where(eq(wigsTable.id, parsed.data.wigId));
    if (!wig) return res.status(404).json({ error: "Wig not found" });
    if (wig.status !== "available") return res.status(400).json({ error: "Wig is not available for assignment" });

    const [seller] = await db.select().from(sellersTable).where(eq(sellersTable.id, parsed.data.sellerId));
    if (!seller) return res.status(404).json({ error: "Seller not found" });

    await db.update(wigsTable).set({ status: "assigned" }).where(eq(wigsTable.id, parsed.data.wigId));

    const [assignment] = await db.insert(assignmentsTable).values({
      wigId: parsed.data.wigId,
      sellerId: parsed.data.sellerId,
    }).returning();

    const [updatedWig] = await db.select().from(wigsTable).where(eq(wigsTable.id, parsed.data.wigId));
    res.status(201).json(formatAssignment(assignment, updatedWig, seller));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id/status", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

    const [assignment] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
    if (!assignment) return res.status(404).json({ error: "Assignment not found" });

    const [updated] = await db
      .update(assignmentsTable)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(assignmentsTable.id, id))
      .returning();

    await db.update(wigsTable).set({ status: parsed.data.status }).where(eq(wigsTable.id, assignment.wigId));

    const [wig] = await db.select().from(wigsTable).where(eq(wigsTable.id, assignment.wigId));
    const [seller] = await db.select().from(sellersTable).where(eq(sellersTable.id, assignment.sellerId));

    res.json(formatAssignment(updated, wig, seller));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [assignment] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
    if (assignment) {
      await db.update(wigsTable).set({ status: "available" }).where(eq(wigsTable.id, assignment.wigId));
    }
    await db.delete(assignmentsTable).where(eq(assignmentsTable.id, id));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
