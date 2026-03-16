import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";

const router: IRouter = Router();

router.get("/stats", async (_req, res) => {
  const [wigsResult, sellersResult, assignmentsResult] = await Promise.all([
    supabase.from("wigs").select("id, price, cost"),
    supabase.from("sellers").select("id"),
    supabase.from("assignments").select("wig_id, status, sold_at"),
  ]);

  if (wigsResult.error)
    return res.status(500).json({ error: wigsResult.error.message });
  if (sellersResult.error)
    return res.status(500).json({ error: sellersResult.error.message });
  if (assignmentsResult.error)
    return res.status(500).json({ error: assignmentsResult.error.message });

  const wigs = wigsResult.data ?? [];
  const assignments = assignmentsResult.data ?? [];

  // Build wig status map from assignments
  const wigStatusMap: Record<string, string> = {};
  for (const a of assignments) {
    const st = a.status === "active" ? "assigned" : a.status;
    const existing = wigStatusMap[a.wig_id];
    if (
      !existing ||
      st === "assigned" ||
      (st === "sold" && existing !== "assigned")
    ) {
      wigStatusMap[a.wig_id] = st;
    }
  }

  // Build wig price AND cost map
  const wigPriceMap: Record<string, number> = {};
  const wigCostMap: Record<string, number> = {};
  for (const w of wigs) {
    wigPriceMap[w.id] = w.price ? parseFloat(w.price) : 0;
    wigCostMap[w.id] = w.cost ? parseFloat(w.cost) : 0;
  }

  const soldAssignments = assignments.filter((a: any) => a.status === "sold");
  const totalRevenue = soldAssignments.reduce(
    (acc: number, a: any) => acc + (wigPriceMap[a.wig_id] ?? 0),
    0,
  );
  const totalCost = soldAssignments.reduce(
    (acc: number, a: any) => acc + (wigCostMap[a.wig_id] ?? 0),
    0,
  );
  const totalProfit = totalRevenue - totalCost;

  const statusCounts = { available: 0, assigned: 0, sold: 0, returned: 0 };
  for (const w of wigs) {
    const st = (wigStatusMap[w.id] ?? "available") as keyof typeof statusCounts;
    if (st in statusCounts) statusCounts[st]++;
    else statusCounts.available++;
  }

  res.json({
    totalWigs: wigs.length,
    availableWigs: statusCounts.available,
    assignedWigs: statusCounts.assigned,
    soldWigs: statusCounts.sold,
    returnedWigs: statusCounts.returned,
    totalSellers: (sellersResult.data ?? []).length,
    totalRevenue,
    totalCost,
    totalProfit,
  });
});

export default router;
