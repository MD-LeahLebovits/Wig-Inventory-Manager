import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();

const createWigSchema = z.object({
  style: z.string().min(1),
  color: z.string().min(1),
  size: z.string().min(1),
  costPrice: z.number().positive(),
  sellingPrice: z.number().positive(),
});

router.get("/", async (_req, res) => {
  const { data, error } = await supabase
    .from("wigs")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  const mapped = (data ?? []).map((w: any) => ({
    id: w.id,
    style: w.style,
    color: w.color,
    size: w.size,
    costPrice: parseFloat(w.cost_price),
    sellingPrice: parseFloat(w.selling_price),
    status: w.status,
    createdAt: w.created_at,
  }));
  res.json(mapped);
});

router.get("/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("wigs")
    .select("*")
    .eq("id", req.params.id)
    .single();
  if (error) return res.status(404).json({ error: "Wig not found" });
  res.json({
    id: data.id,
    style: data.style,
    color: data.color,
    size: data.size,
    costPrice: parseFloat(data.cost_price),
    sellingPrice: parseFloat(data.selling_price),
    status: data.status,
    createdAt: data.created_at,
  });
});

router.post("/", async (req, res) => {
  const parsed = createWigSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const { data, error } = await supabase
    .from("wigs")
    .insert({
      style: parsed.data.style,
      color: parsed.data.color,
      size: parsed.data.size,
      cost_price: parsed.data.costPrice,
      selling_price: parsed.data.sellingPrice,
      status: "available",
    })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json({
    id: data.id,
    style: data.style,
    color: data.color,
    size: data.size,
    costPrice: parseFloat(data.cost_price),
    sellingPrice: parseFloat(data.selling_price),
    status: data.status,
    createdAt: data.created_at,
  });
});

router.delete("/:id", async (req, res) => {
  const { error } = await supabase.from("wigs").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).send();
});

export default router;
