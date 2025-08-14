export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).send("Method Not Allowed");
  }

  try {
    // Vercel normalmente parsea JSON; por si llega string, intentamos convertir.
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});

    const eventType = body.event; // p.ej. "invitee.rescheduled"
    if (eventType && eventType !== "invitee.rescheduled") {
      return res.status(200).send("Ignored: not a reschedule");
    }

    const payload = body.payload || {};
    const invitee = payload.invitee || {};
    const event = payload.event || {};
    // Algunos payloads envían old_event; agregamos respaldos por si cambia el esquema
    const oldEvent = payload.old_event || payload.previous_event || {};

    const inviteeName = invitee.name || "Invitado";
    const newStart = event.start_time || payload.new_start_time || "";
    const oldStart = oldEvent.start_time || payload.old_start_time || "";
    const eventUri  = event.uri || payload.event_uri || payload.uri || "";

    const lines = [
      "📅 *Cita reprogramada*",
      `Cliente: ${inviteeName}`,
      oldStart ? `Anterior: ${oldStart}` : null,
      newStart ? `Nueva: ${newStart}` : null,
      eventUri  ? `<${eventUri}|Ver en Calendly>` : null,
    ].filter(Boolean);

    const slackPayload = { text: lines.join("\n") };

    const slackResp = await fetch(process.env.SLACK_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(slackPayload),
    });

    if (!slackResp.ok) {
      const detail = await slackResp.text();
      console.error("Slack error:", slackResp.status, detail);
      return res.status(500).json({ ok: false, error: "Slack webhook failed" });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Handler error", err);
    return res.status(500).json({ ok: false });
  }
}
