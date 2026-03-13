import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { wigsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const createWigSchema = z.object({
  style: z.string().min(1),
  color: z.string().min(1),
  size: z.string().min(1),
  costPrice: z.union([z.string(), z.number()]).transform(v => String(v)),
  sellingPrice: z.union([z.string(), z.number()]).transform(v => String(v)),
});

router.get("/", async (_req, res) => {
  try {
    const wigs = await db.select().from(wigsTable).orderBy(wigsTable.createdAt);
    const mapped = wigs.map(w => ({
      ...w,
      costPrice: parseFloat(w.costPrice),
      sellingPrice: parseFloat(w.sellingPrice),
      createdAt: w.createdAt.toISOString(),
    }));
    res.json(mapped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [wig] = await db.select().from(wigsTable).where(eq(wigsTable.id, id));
    if (!wig) return res.status(404).json({ error: "Wig not found" });
    res.json({ ...wig, costPrice: parseFloat(wig.costPrice), sellingPrice: parseFloat(wig.sellingPrice), createdAt: wig.createdAt.toISOString() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const parsed = createWigSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });
    const [wig] = await db.insert(wigsTable).values({
      style: parsed.data.style,
      color: parsed.data.color,
      size: parsed.data.size,
      costPrice: parsed.data.costPrice,
      sellingPrice: parsed.data.sellingPrice,
    }).returning();
    res.status(201).json({ ...wig, costPrice: parseFloat(wig.costPrice), sellingPrice: parseFloat(wig.sellingPrice), createdAt: wig.createdAt.toISOString() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(wigsTable).where(eq(wigsTable.id, id));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
