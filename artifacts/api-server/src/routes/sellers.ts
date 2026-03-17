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

router.get("/:id/assignments", async (req, res) => {
  const sellerId = req.params.id;
  const statusParam = req.query.status as string | undefined;

  let query = supabase
    .from("assignments")
    .select("*")
    .eq("seller_id", sellerId)
    .order("assigned_at", { ascending: false });

  if (statusParam) {
    const statuses = statusParam.split(",").map((s) => (s === "assigned" ? "active" : s));
    query = (query as any).in("status", statuses);
  }

  const { data: assignments, error } = await query;
  if (error) return res.status(500).json({ error: error.message });

  const wigIds = [...new Set((assignments ?? []).map((a: any) => a.wig_id).filter(Boolean))];
  const [{ data: wigsData }, { data: sellerRow }] = await Promise.all([
    wigIds.length ? supabase.from("wigs").select("*").in("id", wigIds) : Promise.resolve({ data: [] }),
    supabase.from("sellers").select("*").eq("id", sellerId).single(),
  ]);

  const wigsMap = Object.fromEntries((wigsData ?? []).map((w: any) => [w.id, w]));

  function mapWig(w: any, status = "assigned") {
    return w ? {
      id: w.id, name: w.name, style: w.name, color: w.color, size: w.size,
      barcode: w.barcode ?? null,
      costPrice: w.cost != null ? parseFloat(w.cost) : null,
      sellingPrice: w.price != null ? parseFloat(w.price) : null,
      status, createdAt: w.created_at,
    } : undefined;
  }
  function mapSeller(s: any) {
    if (!s) return undefined;
    return { id: s.id, name: [s.first_name, s.last_name].filter(Boolean).join(" "), contactInfo: [s.phone_1, s.phone_2, s.email].filter(Boolean).join(" | "), createdAt: s.created_at };
  }
  function mapAssignment(a: any) {
    const status = a.status === "active" ? "assigned" : a.status;
    return { id: a.id, wigId: a.wig_id, sellerId: a.seller_id, status, assignedAt: a.assigned_at, updatedAt: a.dispatched_at ?? a.sold_at ?? a.returned_at ?? a.assigned_at, wig: mapWig(a.wigs, status), seller: mapSeller(a.sellers) };
  }

  const result = (assignments ?? []).map((a: any) =>
    mapAssignment({ ...a, wigs: wigsMap[a.wig_id] ?? null, sellers: sellerRow })
  );
  res.json(result);
});

router.delete("/:id", async (req, res) => {
  const { error } = await supabase.from("sellers").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).send();
});

export default router;
