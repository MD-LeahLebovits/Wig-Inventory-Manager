import { Router, type IRouter } from "express";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();

const createWigSchema = z.object({
  style: z.string().min(1),
  color: z.string().min(1),
  size: z.string().min(1),
  barcode: z.string().optional().nullable(),
  costPrice: z.number().nullable().optional(),
  sellingPrice: z.number().positive(),
});

function mapWig(w: any, status = "available") {
  return {
    id: w.id,
    style: w.name,
    color: w.color,
    size: w.size,
    barcode: w.barcode ?? null,
    costPrice: w.cost !== undefined && w.cost !== null ? parseFloat(w.cost) : null,
    sellingPrice: w.price !== null ? parseFloat(w.price) : null,
    status,
    createdAt: w.created_at,
  };
}

async function getWigStatusMap() {
  const { data: assignments } = await supabase
    .from("assignments")
    .select("wig_id, status");
  const map: Record<string, string> = {};
  for (const a of assignments ?? []) {
    const existing = map[a.wig_id];
    const newStatus = a.status === "active" ? "assigned" : a.status;
    // Priority: assigned > sold > returned > available
    if (!existing || newStatus === "assigned" || (newStatus === "sold" && existing !== "assigned")) {
      map[a.wig_id] = newStatus;
    }
  }
  return map;
}

router.get("/", async (_req, res) => {
  const [{ data: wigs, error }, statusMap] = await Promise.all([
    supabase.from("wigs").select("*").order("created_at", { ascending: true }),
    getWigStatusMap(),
  ]);
  if (error) return res.status(500).json({ error: error.message });
  res.json((wigs ?? []).map((w: any) => mapWig(w, statusMap[w.id] ?? "available")));
});

router.get("/barcode/:barcode", async (req, res) => {
  const barcode = req.params.barcode;
  const [{ data: wigs, error }, statusMap] = await Promise.all([
    supabase.from("wigs").select("*").eq("barcode", barcode),
    getWigStatusMap(),
  ]);
  if (error) return res.status(500).json({ error: error.message });
  if (!wigs || wigs.length === 0) return res.status(404).json({ error: "No wig found with that barcode" });
  const wig = wigs[0];

  // Also fetch active assignment details if assigned
  let assignment = null;
  if (statusMap[wig.id] === "assigned") {
    const { data: asgn } = await supabase
      .from("assignments")
      .select("*")
      .eq("wig_id", wig.id)
      .eq("status", "active")
      .maybeSingle();
    if (asgn) {
      const { data: seller } = await supabase.from("sellers").select("*").eq("id", asgn.seller_id).single();
      const sellerName = seller ? [seller.first_name, seller.last_name].filter(Boolean).join(" ") : null;
      assignment = { id: asgn.id, sellerId: asgn.seller_id, sellerName, assignedAt: asgn.assigned_at };
    }
  }

  res.json({ ...mapWig(wig, statusMap[wig.id] ?? "available"), assignment });
});

router.get("/:id", async (req, res) => {
  const [{ data: wig, error }, statusMap] = await Promise.all([
    supabase.from("wigs").select("*").eq("id", req.params.id).single(),
    getWigStatusMap(),
  ]);
  if (error) return res.status(404).json({ error: "Wig not found" });
  res.json(mapWig(wig, statusMap[wig.id] ?? "available"));
});

router.post("/", async (req, res) => {
  const parsed = createWigSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const insertData: any = {
    name: parsed.data.style,
    color: parsed.data.color,
    size: parsed.data.size,
    price: parsed.data.sellingPrice,
    barcode: parsed.data.barcode ?? null,
    created_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("wigs")
    .insert(insertData)
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(mapWig(data, "available"));
});

router.delete("/:id", async (req, res) => {
  const { error } = await supabase.from("wigs").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).send();
});

export default router;
