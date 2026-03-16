import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { supabase } from "../lib/supabase";

const router: IRouter = Router();

async function buildInventoryContext(): Promise<string> {
  const { data: assignments } = await supabase
    .from("assignments")
    .select("*")
    .order("assigned_at", { ascending: false });

  const { data: wigs } = await supabase.from("wigs").select("*");
  const { data: sellers } = await supabase.from("sellers").select("*");

  const wigsMap = Object.fromEntries((wigs ?? []).map((w: any) => [w.id, w]));
  const sellersMap = Object.fromEntries(
    (sellers ?? []).map((s: any) => [
      s.id,
      [s.first_name, s.last_name].filter(Boolean).join(" "),
    ])
  );

  const all = (assignments ?? []).map((a: any) => ({
    status: a.status === "active" ? "assigned" : a.status,
    wig: wigsMap[a.wig_id],
    sellerName: sellersMap[a.seller_id] ?? "Unknown",
    dispatchedAt: a.dispatched_at,
    assignedAt: a.assigned_at,
  }));

  const byStatus: Record<string, typeof all> = {};
  for (const a of all) {
    (byStatus[a.status] ??= []).push(a);
  }

  function wigLine(a: (typeof all)[0]) {
    const w = a.wig;
    if (!w) return "Unknown wig";
    return `${w.name} (${w.color}, size ${w.size})`;
  }

  const sections: string[] = [];

  sections.push(`=== INVENTORY SNAPSHOT ===`);

  const statusCounts = Object.entries(byStatus)
    .map(([s, arr]) => `  ${s}: ${arr.length}`)
    .join("\n");
  sections.push(`Total assignments: ${all.length}\nBreakdown:\n${statusCounts}`);

  const totalWigs = (wigs ?? []).length;
  const availableWigs = (wigs ?? []).filter((w: any) => w.status === "available").length;
  sections.push(`Total wigs in inventory: ${totalWigs}\nAvailable (unassigned): ${availableWigs}`);

  if (byStatus["pending"]?.length) {
    sections.push(
      `=== PENDING SHIPMENTS (${byStatus["pending"].length}) ===\n` +
        byStatus["pending"]
          .map((a) => `  - ${wigLine(a)} → ${a.sellerName}`)
          .join("\n")
    );
  }

  if (byStatus["dispatched"]?.length) {
    sections.push(
      `=== IN TRANSIT / DISPATCHED (${byStatus["dispatched"].length}) ===\n` +
        byStatus["dispatched"]
          .map((a) => `  - ${wigLine(a)} → ${a.sellerName}${a.dispatchedAt ? ` (dispatched ${new Date(a.dispatchedAt).toLocaleDateString()})` : ""}`)
          .join("\n")
    );
  }

  if (byStatus["assigned"]?.length) {
    const bySeller: Record<string, string[]> = {};
    for (const a of byStatus["assigned"]) {
      (bySeller[a.sellerName] ??= []).push(wigLine(a));
    }
    sections.push(
      `=== ACTIVE ASSIGNMENTS (${byStatus["assigned"].length}) ===\n` +
        Object.entries(bySeller)
          .map(([sel, ws]) => `  ${sel}:\n${ws.map((w) => `    - ${w}`).join("\n")}`)
          .join("\n")
    );
  }

  if (byStatus["sold"]?.length) {
    sections.push(`=== SOLD: ${byStatus["sold"].length} wigs`);
  }
  if (byStatus["returned"]?.length) {
    sections.push(`=== RETURNED: ${byStatus["returned"].length} wigs`);
  }

  const totalSellers = (sellers ?? []).length;
  sections.push(`Total sellers: ${totalSellers}`);

  return sections.join("\n\n");
}

router.post("/message", async (req, res) => {
  const { messages } = req.body as {
    messages: { role: "user" | "assistant"; content: string }[];
  };

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages array required" });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const context = await buildInventoryContext();

    const systemPrompt = `You are a helpful inventory assistant for natureal Paris, a wig wholesale business. You have access to live inventory data shown below. Answer questions about wigs, sellers, assignments, pending shipments, and dispatched packages concisely and accurately. Use the data provided — do not guess or make up numbers.

When answering, be direct and use specific names and numbers from the data. Format lists clearly.

${context}`;

    const stream = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages,
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});

export default router;
