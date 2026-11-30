// One Telegram message per recipient.
// Mon + Tue: Jordi AND Laura (decision D2). Other days: Jordi only.
const cfg = $('Config').first().json;
const now = DateTime.now().setZone('Europe/Madrid');

const recipients = [{ name: 'Jordi', chat_id: String(cfg.jordi_chat_id) }];
if (now.weekday === 1 || now.weekday === 2) recipients.push({ name: 'Laura', chat_id: String(cfg.laura_chat_id) });
const names = recipients.map((r) => r.name).join(', ');

const out = [];
$input.all().forEach((item, i) => {
  for (const r of recipients) {
    out.push({
      json: {
        review_id: item.json.review_id,
        chat_id: r.chat_id,
        recipient_name: r.name,
        recipients: names,
        source: 'new',
        text: 'For: <b>' + r.name + '</b>\n\n' + item.json.alert_body,
      },
      pairedItem: { item: i },
    });
  }
});
return out;
