import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();

const createAssignmentSchema = z.object({
  wigId: z.string(),
  sellerId: z.string(),
});

const updateStatusSchema = z.object({
  status: z.enum(["pending", "assigned", "sold", "returned"]),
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
    updatedAt: a.sold_at ?? a.returned_at ?? a.assigned_at,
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
    .in("status", ["active", "pending"])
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

router.delete("/:id", async (req, res) => {
  const { error } = await supabase.from("assignments").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).send();
});

export default router;
