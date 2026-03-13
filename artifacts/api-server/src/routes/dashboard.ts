import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { wigsTable, sellersTable, assignmentsTable } from "@workspace/db/schema";
import { count, eq, sum } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stats", async (_req, res) => {
  try {
    const [totalWigsResult] = await db.select({ count: count() }).from(wigsTable);
    const [availableResult] = await db.select({ count: count() }).from(wigsTable).where(eq(wigsTable.status, "available"));
    const [assignedResult] = await db.select({ count: count() }).from(wigsTable).where(eq(wigsTable.status, "assigned"));
    const [soldResult] = await db.select({ count: count() }).from(wigsTable).where(eq(wigsTable.status, "sold"));
    const [returnedResult] = await db.select({ count: count() }).from(wigsTable).where(eq(wigsTable.status, "returned"));
    const [totalSellersResult] = await db.select({ count: count() }).from(sellersTable);

    const soldWigs = await db.select({ sellingPrice: wigsTable.sellingPrice, costPrice: wigsTable.costPrice })
      .from(wigsTable)
      .where(eq(wigsTable.status, "sold"));

    const totalRevenue = soldWigs.reduce((acc, w) => acc + parseFloat(w.sellingPrice), 0);
    const totalCost = soldWigs.reduce((acc, w) => acc + parseFloat(w.costPrice), 0);
    const totalProfit = totalRevenue - totalCost;

    res.json({
      totalWigs: totalWigsResult.count,
      availableWigs: availableResult.count,
      assignedWigs: assignedResult.count,
      soldWigs: soldResult.count,
      returnedWigs: returnedResult.count,
      totalSellers: totalSellersResult.count,
      totalRevenue,
      totalCost,
      totalProfit,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
