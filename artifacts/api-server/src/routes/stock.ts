import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";

const router: IRouter = Router();

function buildStatusMap(assignments: any[]) {
  const map: Record<string, string> = {};
  for (const a of assignments) {
    const existing = map[a.wig_id];
    const newStatus = a.status === "active" ? "assigned" : a.status;
    if (!existing || newStatus === "assigned" || (newStatus === "sold" && existing !== "assigned")) {
      map[a.wig_id] = newStatus;
    }
  }
  return map;
}

router.get("/", async (req, res) => {
  const threshold = Math.max(1, parseInt(req.query.threshold as string) || 3);

  const [{ data: wigs, error: wigsError }, { data: assignments, error: assignmentsError }] =
    await Promise.all([
      supabase.from("wigs").select("*"),
      supabase.from("assignments").select("wig_id, status"),
    ]);

  if (wigsError) return res.status(500).json({ error: wigsError.message });
  if (assignmentsError) return res.status(500).json({ error: assignmentsError.message });

  const statusMap = buildStatusMap(assignments ?? []);

  type WigGroup = {
    name: string;
    size: string;
    color: string;
    total: number;
    available: number;
    assigned: number;
    sold: number;
    returned: number;
    avgPrice: number | null;
    isLow: boolean;
    threshold: number;
  };

  const groups: Record<string, WigGroup> = {};

  for (const wig of wigs ?? []) {
    const key = `${wig.name}||${wig.size}||${wig.color}`;
    if (!groups[key]) {
      groups[key] = {
        name: wig.name,
        size: wig.size,
        color: wig.color,
        total: 0,
        available: 0,
        assigned: 0,
        sold: 0,
        returned: 0,
        avgPrice: null,
        isLow: false,
        threshold,
      };
    }
    const g = groups[key];
    g.total++;
    const st = statusMap[wig.id] ?? "available";
    if (st === "available") g.available++;
    else if (st === "assigned") g.assigned++;
    else if (st === "sold") g.sold++;
    else if (st === "returned") g.returned++;

    if (wig.price != null) {
      const price = parseFloat(wig.price);
      g.avgPrice = g.avgPrice === null ? price : (g.avgPrice + price) / 2;
    }
  }

  const result = Object.values(groups)
    .map((g) => ({ ...g, isLow: g.available <= threshold }))
    .sort((a, b) => a.available - b.available);

  res.json(result);
});

router.get("/assignments", async (req, res) => {
  const { name, size, color } = req.query as Record<string, string>;
  if (!name || !size || !color) {
    return res.status(400).json({ error: "name, size, and color are required" });
  }

  const { data: wigs, error: wigsError } = await supabase
    .from("wigs")
    .select("id, barcode")
    .eq("name", name)
    .eq("size", size)
    .eq("color", color);

  if (wigsError) return res.status(500).json({ error: wigsError.message });
  const wigIds = (wigs ?? []).map((w: any) => w.id);
  if (!wigIds.length) return res.json([]);

  const wigsById = Object.fromEntries((wigs ?? []).map((w: any) => [w.id, w]));

  const { data: assignments, error } = await supabase
    .from("assignments")
    .select("*")
    .in("wig_id", wigIds)
    .eq("status", "active")
    .order("assigned_at", { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  if (!assignments || assignments.length === 0) return res.json([]);

  const sellerIds = [...new Set(assignments.map((a: any) => a.seller_id))];
  const { data: sellers } = await supabase
    .from("sellers")
    .select("id, first_name, last_name, phone_1, phone_2, email")
    .in("id", sellerIds);

  const sellersMap = Object.fromEntries((sellers ?? []).map((s: any) => [s.id, s]));

  const result = assignments.map((a: any) => {
    const seller = sellersMap[a.seller_id];
    const wig = wigsById[a.wig_id];
    return {
      assignmentId: a.id,
      assignedAt: a.assigned_at,
      seller: seller
        ? {
            id: seller.id,
            name: [seller.first_name, seller.last_name].filter(Boolean).join(" "),
            phone: seller.phone_1 ?? seller.phone_2 ?? null,
            email: seller.email ?? null,
          }
        : null,
      barcode: wig?.barcode ?? null,
    };
  });

  res.json(result);
});

export default router;
