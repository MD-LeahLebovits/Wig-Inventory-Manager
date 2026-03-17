import { Router, type IRouter } from "express";
import { Pool } from "pg";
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
