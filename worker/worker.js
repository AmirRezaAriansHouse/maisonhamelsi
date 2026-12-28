// Cloudflare Worker: receives contact-form JSON from the site and forwards it to Telegram.
//
// Secrets / variables (set in the Cloudflare dashboard or with wrangler):
//   TELEGRAM_BOT_TOKEN  – token from @BotFather              (secret)
//   TELEGRAM_CHAT_ID    – your chat/channel id                (secret)
//   ALLOWED_ORIGIN      – e.g. https://maisonhamelsi.ir    (variable)

const TYPE_FA = { commission: 'سفارش پرتره (کار جدید)', purchase: 'خرید اثر موجود', collab: 'همکاری یا نمایشگاه', other: 'سایر' };
const TECH_FA = { charcoal: 'زغال', pencil: 'مداد', 'hard-pencil': 'مداد سخت' };

const MAX_FIELD = 2000;   // characters per field
const MAX_TOTAL = 4000;   // Telegram message limit is 4096

function cors(env, origin) {
  const allowed = env.ALLOWED_ORIGIN || '';
  const ok = origin && origin === allowed;
  return {
    'Access-Control-Allow-Origin': ok ? origin : allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}

function clean(v) {
  return String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, MAX_FIELD).trim();
}

function buildMessage(d) {
  const lines = [
    '📩 درخواست جدید از سایت / New website request',
    '',
    `👤 نام / Name: ${clean(d.name)}`,
    `📞 راه ارتباطی / Contact: ${clean(d.contact)}`,
  ];
  if (d.type) lines.push(`🏷 نوع / Type: ${TYPE_FA[clean(d.type)] || clean(d.type)}`);
  if (d.work) lines.push(`🖼 اثر / Work: ${clean(d.work)}`);
  if (d.size) lines.push(`📐 ابعاد / Size: ${clean(d.size)}`);
  if (d.technique) lines.push(`🎨 تکنیک / Technique: ${TECH_FA[clean(d.technique)] || clean(d.technique)}`);
  if (d.budget) lines.push(`💰 بودجه / Budget: ${clean(d.budget)}`);
  if (d.deadline) lines.push(`📅 مهلت / Deadline: ${clean(d.deadline)}`);
  lines.push('', `💬 پیام / Message:\n${clean(d.message)}`);
  lines.push('', `🌐 صفحه / Page: ${clean(d.page)}`);
  lines.push(`🗣 زبان / Lang: ${clean(d.lang)}   ⏱ ${clean(d.sentAt)}`);
  return lines.join('\n').slice(0, MAX_TOTAL);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const headers = cors(env, origin);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, headers);
    if (!env.ALLOWED_ORIGIN || origin !== env.ALLOWED_ORIGIN) {
      return json({ ok: false, error: 'origin' }, 403, headers);
    }
    if (!(request.headers.get('Content-Type') || '').includes('application/json')) {
      return json({ ok: false, error: 'content-type' }, 415, headers);
    }

    let data;
    try { data = await request.json(); }
    catch { return json({ ok: false, error: 'json' }, 400, headers); }

    // honeypot: a filled hidden field means a bot
    if (data.website) return json({ ok: true }, 200, headers);

    if (!clean(data.name) || !clean(data.contact) || !clean(data.message)) {
      return json({ ok: false, error: 'missing' }, 400, headers);
    }
    if (data.type === 'commission' && !clean(data.size)) {
      return json({ ok: false, error: 'size' }, 400, headers);
    }

    const tg = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text: buildMessage(data),
        disable_web_page_preview: true,   // plain text, no parse_mode: user input cannot inject markup
      }),
    });

    if (!tg.ok) return json({ ok: false, error: 'telegram' }, 502, headers);
    return json({ ok: true }, 200, headers);
  },
};
