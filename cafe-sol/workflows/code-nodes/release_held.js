// Night alerts are held until opening time (PRD §5).
// Runs on every poll: if the café is open now, release every held alert.
// Recipients follow the day of sending (Mon + Tue: Jordi AND Laura).
const cfg = $('Config').first().json;
const now = DateTime.now().setZone('Europe/Madrid');

function isOpen(dt) {
  const h = dt.hour + dt.minute / 60;
  if (dt.weekday === 7) return h >= 9 && h < 15;
  return h >= 8 && h < 20;
}
if (!isOpen(now)) return [];

const recipients = [{ name: 'Jordi', chat_id: String(cfg.jordi_chat_id) }];
if (now.weekday === 1 || now.weekday === 2) recipients.push({ name: 'Laura', chat_id: String(cfg.laura_chat_id) });
const names = recipients.map((r) => r.name).join(', ');

const out = [];
$input.all().forEach((item, i) => {
  if (!item.json.review_id || item.json.status !== 'held') return;
  for (const r of recipients) {
    out.push({
      json: {
        review_id: item.json.review_id,
        chat_id: r.chat_id,
        recipient_name: r.name,
        recipients: names,
        source: 'held',
        text: 'For: <b>' + r.name + '</b>\n⏰ Arrived outside opening hours, held until now.\n\n' + item.json.alert_body,
      },
      pairedItem: { item: i },
    });
  }
});
return out;
