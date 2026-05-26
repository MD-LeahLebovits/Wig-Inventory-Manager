import { Router, type IRouter } from "express";
import { Pool } from "pg";
import { supabase } from "../lib/supabase";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const router: IRouter = Router();

function generateBarcode(): string {
  const digits = Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)).join("");
  return digits;
}

async function uniqueBarcode(): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bc = generateBarcode();
    const { rows } = await pool.query(
      "SELECT 1 FROM shipment_items WHERE barcode = $1",
      [bc]
    );
    if (rows.length === 0) {
      const { data } = await supabase.from("wigs").select("id").eq("barcode", bc).maybeSingle();
      if (!data) return bc;
    }
  }
  return `${Date.now()}${Math.floor(Math.random() * 1000)}`.slice(-10);
}

router.get("/", async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT
      s.*,
      COUNT(si.id)::int AS total_items,
      COUNT(si.received_at)::int AS received_items
    FROM shipments s
    LEFT JOIN shipment_items si ON si.shipment_id = s.id
    GROUP BY s.id
    ORDER BY s.created_at DESC
  `);
  res.json(rows);
});

router.get("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const { rows: sRows } = await pool.query("SELECT * FROM shipments WHERE id = $1", [id]);
  if (sRows.length === 0) return res.status(404).json({ error: "Shipment not found" });

  const { rows: items } = await pool.query(
    "SELECT * FROM shipment_items WHERE shipment_id = $1 ORDER BY id ASC",
    [id]
  );
  res.json({ ...sRows[0], items });
});

router.post("/", async (req, res) => {
  const { style, color, size, quantity, sellingPrice, costPrice, notes } = req.body;

  if (!style || !color || !size || !quantity || quantity < 1) {
    return res.status(400).json({ error: "style, color, size, and quantity are required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: sRows } = await client.query(
      `INSERT INTO shipments (style, color, size, quantity, selling_price, cost_price, notes, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
       RETURNING *`,
      [style, color, size, quantity, sellingPrice ?? null, costPrice ?? null, notes ?? null]
    );
    const shipment = sRows[0];

    const barcodes: string[] = [];
    for (let i = 0; i < quantity; i++) {
      barcodes.push(await uniqueBarcode());
    }

    for (const barcode of barcodes) {
      await client.query(
        "INSERT INTO shipment_items (shipment_id, barcode) VALUES ($1, $2)",
        [shipment.id, barcode]
      );
    }

    await client.query("COMMIT");

    const { rows: items } = await pool.query(
      "SELECT * FROM shipment_items WHERE shipment_id = $1 ORDER BY id ASC",
      [shipment.id]
    );
    res.status(201).json({ ...shipment, items });
  } catch (err: any) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.post("/:id/receive/:itemId", async (req, res) => {
  const shipmentId = parseInt(req.params.id);
  const itemId = parseInt(req.params.itemId);

  const { rows: itemRows } = await pool.query(
    "SELECT * FROM shipment_items WHERE id = $1 AND shipment_id = $2",
    [itemId, shipmentId]
  );
  if (itemRows.length === 0) return res.status(404).json({ error: "Item not found" });
  const item = itemRows[0];
  if (item.received_at) return res.status(400).json({ error: "Already received" });

  const { rows: sRows } = await pool.query("SELECT * FROM shipments WHERE id = $1", [shipmentId]);
  if (sRows.length === 0) return res.status(404).json({ error: "Shipment not found" });
  const shipment = sRows[0];

  const { sellingPrice } = req.body;
  const price = sellingPrice ?? (shipment.selling_price ? parseFloat(shipment.selling_price) : null);

  if (!price) return res.status(400).json({ error: "sellingPrice is required to receive a wig" });

  const { data: existingWig } = await supabase
    .from("wigs")
    .select("id")
    .eq("barcode", item.barcode)
    .maybeSingle();

  let wigId: string;
  if (existingWig) {
    wigId = existingWig.id;
  } else {
    const { data: newWig, error: wigError } = await supabase
      .from("wigs")
      .insert({
        name: shipment.style,
        color: shipment.color,
        size: shipment.size,
        price: price,
        barcode: item.barcode,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (wigError || !newWig) return res.status(500).json({ error: wigError?.message ?? "Failed to create wig" });
    wigId = newWig.id;
  }

  await pool.query(
    "UPDATE shipment_items SET received_at = NOW(), wig_id = $1 WHERE id = $2",
    [wigId, itemId]
  );

  const { rows: allItems } = await pool.query(
    "SELECT * FROM shipment_items WHERE shipment_id = $1",
    [shipmentId]
  );
  const allReceived = allItems.every((i: any) => i.received_at);
  if (allReceived) {
    await pool.query("UPDATE shipments SET status = 'received' WHERE id = $1", [shipmentId]);
  }

  res.json({ success: true, wigId, barcode: item.barcode });
});

router.get("/barcode/:barcode", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT si.*, s.style, s.color, s.size, s.selling_price, s.id AS shipment_id
     FROM shipment_items si
     JOIN shipments s ON s.id = si.shipment_id
     WHERE si.barcode = $1`,
    [req.params.barcode]
  );
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

export default router;
