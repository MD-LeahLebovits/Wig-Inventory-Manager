import { Router, type IRouter } from "express";
import { z } from "zod";
import pg from "pg";
import { supabase } from "../lib/supabase";

const router: IRouter = Router();
const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: false });

const PICKUP_NAME    = "natureal Paris";
const PICKUP_ADDRESS = "1234 Beauty Blvd, Los Angeles, CA 90001";
const PICKUP_PHONE   = "+15550000000";

function isConfigured() {
  return !!(process.env.UBER_CLIENT_ID && process.env.UBER_CLIENT_SECRET);
}

function getCustomerId() {
  // UBER_CUSTOMER_ID is optional — falls back to the Application ID
  return process.env.UBER_CUSTOMER_ID ?? process.env.UBER_CLIENT_ID!;
}

async function getToken(): Promise<string> {
  const id  = process.env.UBER_CLIENT_ID!;
  const sec = process.env.UBER_CLIENT_SECRET!;
  const b64 = Buffer.from(`${id}:${sec}`).toString("base64");
  const res = await fetch("https://login.uber.com/oauth/v2/token", {
    method: "POST",
    headers: { Authorization: `Basic ${b64}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials&scope=eats.deliveries",
  });
  if (!res.ok) throw new Error(`Uber auth failed: ${res.status}`);
  return ((await res.json()) as any).access_token;
}

router.get("/status", (_req, res) => {
  res.json({ configured: isConfigured() });
});

router.post("/quote", async (req, res) => {
  if (!isConfigured()) return res.status(400).json({ error: "not_configured" });
  const { dropoffAddress } = req.body;
  if (!dropoffAddress) return res.status(400).json({ error: "dropoffAddress required" });
  try {
    const token = await getToken();
    const cid   = getCustomerId();
    const r = await fetch(`https://api.uber.com/v1/customers/${cid}/delivery_quotes`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ pickup_address: PICKUP_ADDRESS, dropoff_address: dropoffAddress }),
    });
    if (!r.ok) return res.status(400).json({ error: (await r.json() as any).message ?? "Quote failed" });
    const q = (await r.json()) as any;
    res.json({ fee: q.fee, currency: q.currency_code ?? "USD", eta: q.duration, quoteId: q.id });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

const bookSchema = z.object({
  assignmentIds: z.array(z.string()),
  dropoffAddress: z.string(),
  dropoffName: z.string(),
  dropoffPhone: z.string().optional(),
  items: z.array(z.object({ name: z.string(), quantity: z.number() })),
  quoteId: z.string().optional(),
});

router.post("/book", async (req, res) => {
  if (!isConfigured()) return res.status(400).json({ error: "not_configured" });
  const parsed = bookSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });
  const { assignmentIds, dropoffAddress, dropoffName, dropoffPhone, items, quoteId } = parsed.data;
  try {
    const token = await getToken();
    const cid   = getCustomerId();
    const r = await fetch(`https://api.uber.com/v1/customers/${cid}/deliveries`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        pickup: { name: PICKUP_NAME, address: PICKUP_ADDRESS, phone: PICKUP_PHONE },
        dropoff: { name: dropoffName, address: dropoffAddress, ...(dropoffPhone ? { phone: dropoffPhone } : {}) },
        manifest_items: items.map(i => ({ name: i.name, quantity: i.quantity, size: "small" })),
        ...(quoteId ? { quote_id: quoteId } : {}),
      }),
    });
    if (!r.ok) return res.status(400).json({ error: (await r.json() as any).message ?? "Booking failed" });
    const d = (await r.json()) as any;

    for (const id of assignmentIds) {
      await pool.query(
        `INSERT INTO shipment_tracking (assignment_id, tracking_type, courier_name, tracking_url, notes)
         VALUES ($1,'courier','Uber',$2,$3)
         ON CONFLICT (assignment_id) DO UPDATE SET
           tracking_type='courier', courier_name='Uber', tracking_url=$2, notes=$3, updated_at=NOW()`,
        [id, d.tracking_url ?? null, `Uber delivery ${d.id}`]
      );
      await supabase.from("assignments").update({ status: "dispatched" }).eq("id", id).eq("status", "pending");
    }
    res.json({
      deliveryId: d.id,
      status: d.status,
      trackingUrl: d.tracking_url,
      pickupEta: d.pickup?.eta,
      dropoffEta: d.dropoff?.eta,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
