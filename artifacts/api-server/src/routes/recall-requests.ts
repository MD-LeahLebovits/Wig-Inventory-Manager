import { Router, type IRouter } from "express";
import { Pool } from "pg";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const router: IRouter = Router();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool.query(`
  CREATE TABLE IF NOT EXISTS recall_requests (
    id SERIAL PRIMARY KEY,
    wig_request_id INTEGER,
    assignment_id TEXT NOT NULL,
    seller_id TEXT NOT NULL,
    seller_name TEXT,
    wig_id TEXT NOT NULL,
    wig_style TEXT,
    wig_color TEXT,
    wig_size TEXT,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )
`).catch(console.error);

function mapRecall(r: any) {
  return {
    id: r.id,
    wigRequestId: r.wig_request_id,
    assignmentId: r.assignment_id,
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    wigId: r.wig_id,
    wigStyle: r.wig_style,
    wigColor: r.wig_color,
    wigSize: r.wig_size,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

router.get("/", async (_req, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM recall_requests ORDER BY created_at DESC"
  );
  res.json(rows.map(mapRecall));
});

router.get("/seller/:sellerId", async (req, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM recall_requests WHERE seller_id = $1 AND status = 'pending' ORDER BY created_at DESC",
    [req.params.sellerId]
  );
  res.json(rows.map(mapRecall));
});

const createSchema = z.object({
  wigRequestId: z.number().optional(),
  assignmentId: z.string(),
  sellerId: z.string(),
  sellerName: z.string().optional(),
  wigId: z.string(),
  wigStyle: z.string().optional(),
  wigColor: z.string().optional(),
  wigSize: z.string().optional(),
});

router.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const d = parsed.data;

  const existing = await pool.query(
    "SELECT id FROM recall_requests WHERE assignment_id = $1 AND status = 'pending'",
    [d.assignmentId]
  );
  if (existing.rows.length > 0) {
    return res.status(409).json({ error: "A recall request already exists for this wig." });
  }

  const { rows } = await pool.query(
    `INSERT INTO recall_requests
       (wig_request_id, assignment_id, seller_id, seller_name, wig_id, wig_style, wig_color, wig_size)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [d.wigRequestId ?? null, d.assignmentId, d.sellerId, d.sellerName ?? null,
     d.wigId, d.wigStyle ?? null, d.wigColor ?? null, d.wigSize ?? null]
  );
  res.status(201).json(mapRecall(rows[0]));
});

router.patch("/:id/status", async (req, res) => {
  const { status } = req.body;
  if (!["pending", "accepted", "declined"].includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  const { rows } = await pool.query(
    "UPDATE recall_requests SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *",
    [status, req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: "Not found" });

  if (status === "accepted") {
    const recall = rows[0];
    await supabase
      .from("assignments")
      .update({ status: "returned", returned_at: new Date().toISOString() })
      .eq("id", recall.assignment_id);
  }

  res.json(mapRecall(rows[0]));
});

export default router;
