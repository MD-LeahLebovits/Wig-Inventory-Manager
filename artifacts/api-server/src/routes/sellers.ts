import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();

const createSellerSchema = z.object({
  name: z.string().min(1),
  contactInfo: z.string().min(1),
});

router.get("/", async (_req, res) => {
  const { data, error } = await supabase
    .from("sellers")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  const mapped = (data ?? []).map((s: any) => ({
    id: s.id,
    name: s.name,
    contactInfo: s.contact_info,
    createdAt: s.created_at,
  }));
  res.json(mapped);
});

router.post("/", async (req, res) => {
  const parsed = createSellerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const { data, error } = await supabase
    .from("sellers")
    .insert({ name: parsed.data.name, contact_info: parsed.data.contactInfo })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json({
    id: data.id,
    name: data.name,
    contactInfo: data.contact_info,
    createdAt: data.created_at,
  });
});

router.delete("/:id", async (req, res) => {
  const { error } = await supabase.from("sellers").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).send();
});

export default router;
