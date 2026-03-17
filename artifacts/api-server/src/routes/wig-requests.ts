import { Router, type IRouter } from "express";
import { Pool } from "pg";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool.query(`
  CREATE TABLE IF NOT EXISTS wig_requests (
    id SERIAL PRIMARY KEY,
    seller_id TEXT NOT NULL,
    seller_name TEXT NOT NULL,
    wig_type TEXT,
    color TEXT,
    size TEXT,
    quantity INT DEFAULT 1,
    notes TEXT,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
  )
`).catch(console.error);

const createSchema = z.object({
  sellerId: z.string(),
  sellerName: z.string(),
  wigType: z.string().optional(),
  color: z.string().optional(),
  size: z.string().optional(),
  quantity: z.number().int().min(1).default(1),
  notes: z.string().optional(),
});

router.get("/", async (_req, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM wig_requests ORDER BY created_at DESC"
  );
  res.json(rows.map(r => ({
    id: r.id,
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    wigType: r.wig_type,
    color: r.color,
    size: r.size,
    quantity: r.quantity,
    notes: r.notes,
    status: r.status,
    createdAt: r.created_at,
  })));
});

router.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const { sellerId, sellerName, wigType, color, size, quantity, notes } = parsed.data;

  const { rows } = await pool.query(
    `INSERT INTO wig_requests (seller_id, seller_name, wig_type, color, size, quantity, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [sellerId, sellerName, wigType ?? null, color ?? null, size ?? null, quantity, notes ?? null]
  );
  const r = rows[0];
  res.status(201).json({
    id: r.id,
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    wigType: r.wig_type,
    color: r.color,
    size: r.size,
    quantity: r.quantity,
    notes: r.notes,
    status: r.status,
    createdAt: r.created_at,
  });
});

router.get("/:id/check-stock", async (req, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM wig_requests WHERE id=$1",
    [req.params.id]
  );
  const request = rows[0];
  if (!request) return res.status(404).json({ error: "Not found" });

  const { wig_type, color, size } = request;

  let wigsQuery = supabase
    .from("wigs")
    .select("id, name, color, size, barcode");

  if (wig_type) wigsQuery = wigsQuery.ilike("name", `%${wig_type}%`);
  if (color) wigsQuery = wigsQuery.ilike("color", `%${color}%`);
  if (size) wigsQuery = wigsQuery.eq("size", size);

  const { data: wigs, error: wigsError } = await wigsQuery.limit(20);
  if (wigsError) return res.status(500).json({ error: wigsError.message });
  if (!wigs || wigs.length === 0) return res.json({ available: [], assigned: [] });

  const wigIds = wigs.map((w) => w.id);

  const { data: assignments, error: assignError } = await supabase
    .from("assignments")
    .select("id, wig_id, seller_id, status")
    .in("wig_id", wigIds)
    .eq("status", "active");

  if (assignError) return res.status(500).json({ error: assignError.message });

  const sellerIds = [...new Set((assignments ?? []).map((a) => a.seller_id))];
  let sellerMap: Record<string, string> = {};

  if (sellerIds.length > 0) {
    const { data: sellers } = await supabase
      .from("sellers")
      .select("id, first_name, last_name")
      .in("id", sellerIds);

    for (const s of sellers ?? []) {
      sellerMap[s.id] = [s.first_name, s.last_name].filter(Boolean).join(" ");
    }
  }

  const assignedWigIds = new Set((assignments ?? []).map((a) => a.wig_id));
  const assignmentByWigId: Record<string, any> = {};
  for (const a of assignments ?? []) {
    assignmentByWigId[a.wig_id] = a;
  }

  const available: any[] = [];
  const assigned: any[] = [];

  for (const wig of wigs) {
    if (assignedWigIds.has(wig.id)) {
      const a = assignmentByWigId[wig.id];
      assigned.push({
        wigId: wig.id,
        style: wig.name,
        color: wig.color,
        size: wig.size,
        barcode: wig.barcode,
        assignmentId: a.id,
        sellerId: a.seller_id,
        sellerName: sellerMap[a.seller_id] ?? "Unknown Seller",
      });
    } else {
      available.push({
        wigId: wig.id,
        style: wig.name,
        color: wig.color,
        size: wig.size,
        barcode: wig.barcode,
      });
    }
  }

  res.json({ available, assigned });
});

router.patch("/:id/status", async (req, res) => {
  const { status } = req.body;
  if (!["pending", "fulfilled", "declined"].includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }
  const { rows } = await pool.query(
    "UPDATE wig_requests SET status=$1 WHERE id=$2 RETURNING *",
    [status, req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: "Not found" });
  res.json({ id: rows[0].id, status: rows[0].status });
});

export default router;
