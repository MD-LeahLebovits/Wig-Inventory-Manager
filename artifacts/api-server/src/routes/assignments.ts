import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();

const createAssignmentSchema = z.object({
  wigId: z.string(),
  sellerId: z.string(),
});

const updateStatusSchema = z.object({
  status: z.enum(["sold", "returned"]),
});

function mapWig(w: any, status = "assigned") {
  return w ? {
    id: w.id,
    style: w.name,
    color: w.color,
    size: w.size,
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
  return { id: s.id, name, contactInfo, createdAt: s.created_at };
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
  const { data, error } = await supabase
    .from("assignments")
    .select("*, wigs(*), sellers(*)")
    .order("assigned_at", { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json((data ?? []).map(mapAssignment));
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
    .eq("status", "active")
    .maybeSingle();
  if (existingAssignment) return res.status(400).json({ error: "Wig is already assigned to a seller" });

  const { data, error } = await supabase
    .from("assignments")
    .insert({ wig_id: parsed.data.wigId, seller_id: parsed.data.sellerId, status: "active" })
    .select("*, wigs(*), sellers(*)")
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(mapAssignment(data));
});

router.patch("/:id/status", async (req, res) => {
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const now = new Date().toISOString();
  const updateFields: any = { status: parsed.data.status };
  if (parsed.data.status === "sold") updateFields.sold_at = now;
  if (parsed.data.status === "returned") updateFields.returned_at = now;

  const { data, error } = await supabase
    .from("assignments")
    .update(updateFields)
    .eq("id", req.params.id)
    .select("*, wigs(*), sellers(*)")
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json(mapAssignment(data));
});

router.delete("/:id", async (req, res) => {
  const { error } = await supabase.from("assignments").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).send();
});

export default router;
