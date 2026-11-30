// Night alerts are held until opening time (PRD §5).
// Chat IDs are never put on items: the Telegram node resolves them by recipient name.
// Runs on every poll: if the café is open now, release every held alert to the batch
// sub-workflow (kind = 'send'), which handles dry run, Telegram, fallback and logging.
// Recipients follow the day of sending (Mon + Tue: Jordi AND Laura).
const cfg = $('Config').first().json;
const now = DateTime.now().setZone('Europe/Madrid');

function isOpen(dt) {
  const h = dt.hour + dt.minute / 60;
  if (dt.weekday === 7) return h >= 9 && h < 15;
  return h >= 8 && h < 20;
}
if (!isOpen(now)) return [];

const recipients = [{ name: 'Jordi' }];
if (now.weekday === 1 || now.weekday === 2) recipients.push({ name: 'Laura' });
const names = recipients.map((r) => r.name).join(', ');

const out = [];
$input.all().forEach((item, i) => {
  if (!item.json.review_id || item.json.status !== 'held') return;
  for (const r of recipients) {
    out.push({
      json: {
        kind: 'send',
        dry_run: cfg.dry_run === true,
        review_id: item.json.review_id,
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
