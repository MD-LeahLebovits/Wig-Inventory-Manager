import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";

const router: IRouter = Router();

router.get("/stats", async (_req, res) => {
  const { data: wigs, error: wigsError } = await supabase.from("wigs").select("status, cost_price, selling_price");
  if (wigsError) return res.status(500).json({ error: wigsError.message });

  const { data: sellers, error: sellersError } = await supabase.from("sellers").select("id");
  if (sellersError) return res.status(500).json({ error: sellersError.message });

  const all = wigs ?? [];
  const soldWigs = all.filter((w: any) => w.status === "sold");

  res.json({
    totalWigs: all.length,
    availableWigs: all.filter((w: any) => w.status === "available").length,
    assignedWigs: all.filter((w: any) => w.status === "assigned").length,
    soldWigs: soldWigs.length,
    returnedWigs: all.filter((w: any) => w.status === "returned").length,
    totalSellers: (sellers ?? []).length,
    totalRevenue: soldWigs.reduce((acc: number, w: any) => acc + parseFloat(w.selling_price), 0),
    totalCost: soldWigs.reduce((acc: number, w: any) => acc + parseFloat(w.cost_price), 0),
    totalProfit: soldWigs.reduce((acc: number, w: any) => acc + parseFloat(w.selling_price) - parseFloat(w.cost_price), 0),
  });
});

export default router;
