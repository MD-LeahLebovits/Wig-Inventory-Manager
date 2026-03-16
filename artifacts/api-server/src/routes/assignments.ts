import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();

const createAssignmentSchema = z.object({
  wigId: z.string(),
  sellerId: z.string(),
});

const updateStatusSchema = z.object({
  status: z.enum(["pending", "dispatched", "assigned", "sold", "returned"]),
});

function mapWig(w: any, status = "assigned") {
  return w ? {
    id: w.id,
    name: w.name,
    style: w.name,
    color: w.color,
    size: w.size,
    barcode: w.barcode ?? null,
    costPrice: w.cost !== undefined && w.cost !== null ? parseFloat(w.cost) : null,
    sellingPrice: w.price !== null ? parseFloat(w.price) : null,
    status,
    createdAt: w.created_at,
  } : undefined;
}

function mapSeller(s: any) {
  if (!s) return undefined;
  const name = [s.first_name, s.last_name].filter(Boolean).join(" ");
  const contactInfo = [s.phone_1, s.phone_2, s.email].filter(Boolean).join(" | ");
  return {
    id: s.id,
    name,
    contactInfo,
    phone: s.phone_1 ?? s.phone_2 ?? null,
    email: s.email ?? null,
    workAddress: s.work_address ?? null,
    homeAddress: s.home_address ?? null,
    createdAt: s.created_at,
  };
}

function mapAssignment(a: any) {
  const status = a.status === "active" ? "assigned" : a.status;
  return {
    id: a.id,
    wigId: a.wig_id,
    sellerId: a.seller_id,
    status,
    assignedAt: a.assigned_at,
    updatedAt: a.dispatched_at ?? a.sold_at ?? a.returned_at ?? a.assigned_at,
    wig: mapWig(a.wigs, status),
    seller: mapSeller(a.sellers),
  };
}

router.get("/", async (_req, res) => {
  const { data: assignments, error } = await supabase
    .from("assignments")
    .select("*")
    .order("assigned_at", { ascending: false });
  if (error) return res.status(500).json({ error: error.message });

  const wigIds = [...new Set((assignments ?? []).map((a: any) => a.wig_id).filter(Boolean))];
  const sellerIds = [...new Set((assignments ?? []).map((a: any) => a.seller_id).filter(Boolean))];

  const [{ data: wigsData }, { data: sellersData }] = await Promise.all([
    wigIds.length ? supabase.from("wigs").select("*").in("id", wigIds) : Promise.resolve({ data: [] }),
    sellerIds.length ? supabase.from("sellers").select("*").in("id", sellerIds) : Promise.resolve({ data: [] }),
  ]);

  const wigsMap = Object.fromEntries((wigsData ?? []).map((w: any) => [w.id, w]));
  const sellersMap = Object.fromEntries((sellersData ?? []).map((s: any) => [s.id, s]));

  const result = (assignments ?? []).map((a: any) => mapAssignment({
    ...a,
    wigs: wigsMap[a.wig_id] ?? null,
    sellers: sellersMap[a.seller_id] ?? null,
  }));

  res.json(result);
});

router.post("/", async (req, res) => {
  const parsed = createAssignmentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  // Check wig exists
  const { data: wig, error: wigError } = await supabase
    .from("wigs").select("*").eq("id", parsed.data.wigId).single();
  if (wigError || !wig) return res.status(404).json({ error: "Wig not found" });

  // Check if wig already has an active assignment
  const { data: existingAssignment } = await supabase
    .from("assignments")
    .select("id")
    .eq("wig_id", parsed.data.wigId)
    .in("status", ["active", "pending", "dispatched"])
    .maybeSingle();
  if (existingAssignment) return res.status(400).json({ error: "Wig is already assigned to a seller" });

  const { data: newAssignment, error } = await supabase
    .from("assignments")
    .insert({ wig_id: parsed.data.wigId, seller_id: parsed.data.sellerId, status: "pending" })
    .select("*")
    .single();

  if (error) return res.status(500).json({ error: error.message });

  const [{ data: wigRow }, { data: sellerRow }] = await Promise.all([
    supabase.from("wigs").select("*").eq("id", parsed.data.wigId).single(),
    supabase.from("sellers").select("*").eq("id", parsed.data.sellerId).single(),
  ]);

  res.status(201).json(mapAssignment({ ...newAssignment, wigs: wigRow, sellers: sellerRow }));
});

router.patch("/:id/status", async (req, res) => {
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const now = new Date().toISOString();
  const dbStatus = parsed.data.status === "assigned" ? "active" : parsed.data.status;
  const updateFields: any = { status: dbStatus };
  if (parsed.data.status === "dispatched") updateFields.dispatched_at = now;
  if (parsed.data.status === "sold") updateFields.sold_at = now;
  if (parsed.data.status === "returned") updateFields.returned_at = now;

  const { data: updated, error } = await supabase
    .from("assignments")
    .update(updateFields)
    .eq("id", req.params.id)
    .select("*")
    .single();

  if (error) return res.status(500).json({ error: error.message });

  const [{ data: wigRow }, { data: sellerRow }] = await Promise.all([
    supabase.from("wigs").select("*").eq("id", updated.wig_id).single(),
    supabase.from("sellers").select("*").eq("id", updated.seller_id).single(),
  ]);

  res.json(mapAssignment({ ...updated, wigs: wigRow, sellers: sellerRow }));
});

router.get("/:id/deliver", async (req, res) => {
  const id = req.params.id;

  const { data: updated } = await supabase
    .from("assignments")
    .update({ status: "active" })
    .eq("id", id)
    .eq("status", "dispatched")
    .select("*")
    .single();

  const alreadyDelivered = !updated;

  const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${alreadyDelivered ? "Already Received" : "Delivery Confirmed"} — natureal Paris</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0d0a1a; color: #fff; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
  .card { background: #1a1530; border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 40px 32px; max-width: 420px; width: 100%; text-align: center; box-shadow: 0 20px 60px rgba(0,0,0,0.5); }
  .icon { width: 72px; height: 72px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 24px; font-size: 36px; }
  .icon-success { background: rgba(52,211,153,0.15); border: 2px solid rgba(52,211,153,0.4); }
  .icon-info { background: rgba(196,181,253,0.15); border: 2px solid rgba(196,181,253,0.4); }
  h1 { font-size: 22px; font-weight: 800; margin-bottom: 10px; }
  p { font-size: 14px; color: rgba(255,255,255,0.55); line-height: 1.6; }
  .brand { margin-top: 32px; padding-top: 24px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 12px; color: rgba(255,255,255,0.3); letter-spacing: 0.5px; }
  .tracking { margin-top: 18px; background: rgba(255,255,255,0.05); border-radius: 10px; padding: 12px 16px; font-size: 12px; color: rgba(255,255,255,0.4); }
  .tracking code { font-family: monospace; color: rgba(196,181,253,0.8); letter-spacing: 1px; }
</style>
</head>
<body>
  <div class="card">
    <div class="icon ${alreadyDelivered ? "icon-info" : "icon-success"}">${alreadyDelivered ? "📦" : "✅"}</div>
    <h1>${alreadyDelivered ? "Already Received" : "Delivery Confirmed!"}</h1>
    <p>${alreadyDelivered
      ? "This package has already been marked as received. No further action needed."
      : "Thank you! Your package has been marked as received. The sender has been notified."}</p>
    <div class="tracking">
      Reference: <code>${id.slice(0, 8).toUpperCase()}</code>
    </div>
    <div class="brand">natureal Paris · It's All About Hair</div>
  </div>
</body>
</html>`;

  res.type("html").send(page);
});

router.delete("/:id", async (req, res) => {
  const { error } = await supabase.from("assignments").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).send();
});

export default router;
