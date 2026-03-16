import { Router, type IRouter } from "express";
import pg from "pg";
import { z } from "zod";
import { supabase } from "../lib/supabase";

const router: IRouter = Router();

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false,
});

pool.query(`
  CREATE TABLE IF NOT EXISTS shipment_tracking (
    id SERIAL PRIMARY KEY,
    assignment_id TEXT NOT NULL UNIQUE,
    tracking_type TEXT CHECK (tracking_type IN ('ups', 'courier')),
    tracking_number TEXT,
    courier_name TEXT,
    courier_contact TEXT,
    tracking_url TEXT,
    notes TEXT,
    last_status TEXT,
    last_checked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`).catch(console.error);

const trackingSchema = z.object({
  trackingType: z.enum(["ups", "courier"]).optional(),
  trackingNumber: z.string().optional(),
  courierName: z.string().optional(),
  courierContact: z.string().optional(),
  trackingUrl: z.string().optional(),
  notes: z.string().optional(),
});

function mapRow(row: any) {
  return {
    id: row.id,
    assignmentId: row.assignment_id,
    trackingType: row.tracking_type,
    trackingNumber: row.tracking_number,
    courierName: row.courier_name,
    courierContact: row.courier_contact,
    trackingUrl: row.tracking_url,
    notes: row.notes,
    lastStatus: row.last_status,
    lastCheckedAt: row.last_checked_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getUpsToken(): Promise<string | null> {
  const clientId = process.env.UPS_CLIENT_ID;
  const clientSecret = process.env.UPS_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const body = new URLSearchParams({ grant_type: "client_credentials" });
  const creds = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const res = await fetch("https://onlinetools.ups.com/security/v1/oauth/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${creds}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!res.ok) return null;
  const data = await res.json() as any;
  return data.access_token ?? null;
}

async function checkUpsTracking(trackingNumber: string): Promise<{ status: string; delivered: boolean; raw?: any }> {
  const token = await getUpsToken();
  if (!token) {
    return { status: "UPS_CREDENTIALS_NOT_CONFIGURED", delivered: false };
  }

  const res = await fetch(
    `https://onlinetools.ups.com/api/track/v1/details/${trackingNumber}?locale=en_US&returnSignature=false`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        transId: `track-${Date.now()}`,
        transactionSrc: "NaturealParis",
      },
    }
  );

  if (!res.ok) {
    return { status: "UPS_API_ERROR", delivered: false };
  }

  const data = await res.json() as any;
  const activity = data?.trackResponse?.shipment?.[0]?.package?.[0]?.activity?.[0];
  const statusCode = activity?.status?.type ?? "";
  const statusDesc = activity?.status?.description ?? "Unknown";
  const delivered = statusCode === "D";

  return { status: `${statusCode}: ${statusDesc}`, delivered, raw: data };
}

router.get("/", async (_req, res) => {
  try {
    const result = await pool.query("SELECT * FROM shipment_tracking ORDER BY updated_at DESC");
    res.json(result.rows.map(mapRow));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/:assignmentId", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM shipment_tracking WHERE assignment_id = $1",
      [req.params.assignmentId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Not found" });
    res.json(mapRow(result.rows[0]));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/:assignmentId", async (req, res) => {
  const parsed = trackingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

  const { trackingType, trackingNumber, courierName, courierContact, trackingUrl, notes } = parsed.data;

  try {
    const result = await pool.query(
      `INSERT INTO shipment_tracking
        (assignment_id, tracking_type, tracking_number, courier_name, courier_contact, tracking_url, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (assignment_id) DO UPDATE SET
         tracking_type    = COALESCE($2, shipment_tracking.tracking_type),
         tracking_number  = COALESCE($3, shipment_tracking.tracking_number),
         courier_name     = COALESCE($4, shipment_tracking.courier_name),
         courier_contact  = COALESCE($5, shipment_tracking.courier_contact),
         tracking_url     = COALESCE($6, shipment_tracking.tracking_url),
         notes            = COALESCE($7, shipment_tracking.notes),
         updated_at       = NOW()
       RETURNING *`,
      [req.params.assignmentId, trackingType ?? null, trackingNumber ?? null,
       courierName ?? null, courierContact ?? null, trackingUrl ?? null, notes ?? null]
    );
    res.json(mapRow(result.rows[0]));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/:assignmentId/check", async (req, res) => {
  const { assignmentId } = req.params;

  try {
    const trackResult = await pool.query(
      "SELECT * FROM shipment_tracking WHERE assignment_id = $1",
      [assignmentId]
    );

    if (trackResult.rows.length === 0) {
      return res.status(404).json({ error: "No tracking info found for this assignment" });
    }

    const tracking = trackResult.rows[0];

    if (tracking.tracking_type === "ups" && tracking.tracking_number) {
      const upsResult = await checkUpsTracking(tracking.tracking_number);

      await pool.query(
        "UPDATE shipment_tracking SET last_status = $1, last_checked_at = NOW() WHERE assignment_id = $2",
        [upsResult.status, assignmentId]
      );

      if (upsResult.delivered) {
        await supabase
          .from("assignments")
          .update({ status: "active" })
          .eq("id", assignmentId)
          .eq("status", "dispatched");
      }

      return res.json({
        trackingType: "ups",
        status: upsResult.status,
        delivered: upsResult.delivered,
        autoMarkedReceived: upsResult.delivered,
      });
    }

    res.json({
      trackingType: tracking.tracking_type ?? "unknown",
      status: tracking.last_status ?? "No status available",
      delivered: false,
      autoMarkedReceived: false,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
