import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { sellersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const createSellerSchema = z.object({
  name: z.string().min(1),
  contactInfo: z.string().min(1),
});

router.get("/", async (_req, res) => {
  try {
    const sellers = await db.select().from(sellersTable).orderBy(sellersTable.createdAt);
    res.json(sellers.map(s => ({ ...s, createdAt: s.createdAt.toISOString() })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const parsed = createSellerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });
    const [seller] = await db.insert(sellersTable).values({
      name: parsed.data.name,
      contactInfo: parsed.data.contactInfo,
    }).returning();
    res.status(201).json({ ...seller, createdAt: seller.createdAt.toISOString() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(sellersTable).where(eq(sellersTable.id, id));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
