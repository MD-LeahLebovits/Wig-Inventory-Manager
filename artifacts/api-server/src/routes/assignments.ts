import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();

const createAssignmentSchema = z.object({
  wigId: z.number().int(),
  sellerId: z.number().int(),
});

const updateStatusSchema = z.object({
  status: z.enum(["sold", "returned"]),
});

function formatAssignment(a: any) {
  return {
    id: a.id,
    wigId: a.wig_id,
    sellerId: a.seller_id,
    status: a.status,
    assignedAt: a.assigned_at,
    updatedAt: a.updated_at,
    wig: a.wigs ? {
      id: a.wigs.id,
      style: a.wigs.style,
      color: a.wigs.color,
      size: a.wigs.size,
      costPrice: parseFloat(a.wigs.cost_price),
      sellingPrice: parseFloat(a.wigs.selling_price),
      status: a.wigs.status,
      createdAt: a.wigs.created_at,
    } : undefined,
    seller: a.sellers ? {
      id: a.sellers.id,
      name: a.sellers.name,
      contactInfo: a.sellers.contact_info,
      createdAt: a.sellers.created_at,
    } : undefined,
  };
}

router.get("/", async (_req, res) => {
  const { data, error } = await supabase
    .from("assignments")
    .select("*, wigs(*), sellers(*)")
    .order("assigned_at", { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json((data ?? []).map(formatAssignment));
});

router.post("/", async (req, res) => {
  const parsed = createAssignmentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const { data: wig, error: wigError } = await supabase
    .from("wigs")
    .select("*")
    .eq("id", parsed.data.wigId)
    .single();

  if (wigError || !wig) return res.status(404).json({ error: "Wig not found" });
  if (wig.status !== "available") return res.status(400).json({ error: "Wig is not available for assignment" });

  await supabase.from("wigs").update({ status: "assigned" }).eq("id", parsed.data.wigId);

  const { data, error } = await supabase
    .from("assignments")
    .insert({ wig_id: parsed.data.wigId, seller_id: parsed.data.sellerId, status: "assigned" })
    .select("*, wigs(*), sellers(*)")
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(formatAssignment(data));
});

router.patch("/:id/status", async (req, res) => {
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const { data: existing, error: fetchError } = await supabase
    .from("assignments")
    .select("*")
    .eq("id", req.params.id)
    .single();

  if (fetchError || !existing) return res.status(404).json({ error: "Assignment not found" });

  const { data, error } = await supabase
    .from("assignments")
    .update({ status: parsed.data.status, updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select("*, wigs(*), sellers(*)")
    .single();

  if (error) return res.status(500).json({ error: error.message });

  await supabase.from("wigs").update({ status: parsed.data.status }).eq("id", existing.wig_id);

  res.json(formatAssignment(data));
});

router.delete("/:id", async (req, res) => {
  const { data: existing } = await supabase
    .from("assignments")
    .select("wig_id, status")
    .eq("id", req.params.id)
    .single();

  if (existing && existing.status === "assigned") {
    await supabase.from("wigs").update({ status: "available" }).eq("id", existing.wig_id);
  }

  const { error } = await supabase.from("assignments").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).send();
});

export default router;
