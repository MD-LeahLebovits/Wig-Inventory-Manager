import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();

const createSellerSchema = z.object({
  name: z.string().min(1),
  contactInfo: z.string().min(1),
});

function mapSeller(s: any) {
  const name = [s.first_name, s.last_name].filter(Boolean).join(" ") || s.first_name || "";
  const contactInfo = [s.phone_1, s.phone_2, s.email].filter(Boolean).join(" | ") || "";
  return {
    id: s.id,
    name,
    contactInfo,
    phone1: s.phone_1 ?? null,
    phone2: s.phone_2 ?? null,
    email: s.email ?? null,
    createdAt: s.created_at,
  };
}

router.get("/", async (_req, res) => {
  const { data, error } = await supabase
    .from("sellers")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json((data ?? []).map(mapSeller));
});

router.post("/", async (req, res) => {
  const parsed = createSellerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  // Split name into first/last
  const parts = parsed.data.name.trim().split(" ");
  const first_name = parts[0] ?? "";
  const last_name = parts.slice(1).join(" ") || null;

  const { data, error } = await supabase
    .from("sellers")
    .insert({ first_name, last_name, phone_1: parsed.data.contactInfo })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(mapSeller(data));
});

router.delete("/:id", async (req, res) => {
  const { error } = await supabase.from("sellers").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).send();
});

export default router;
