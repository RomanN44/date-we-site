'use strict';

/**
 * Мини-сервер без зависимостей (только стандартная библиотека Node.js).
 * - Отдаёт статические файлы из папки public/
 * - Принимает POST /api/submit с анкетой и отправляет её тебе в Telegram
 *
 * Секреты берутся из переменных окружения (см. .env.example):
 *   BOT_TOKEN  — токен бота из @BotFather
 *   CHAT_ID    — твой numeric chat id (узнать через @userinfobot)
 *   PORT       — порт (по умолчанию 3000)
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

// --- Загрузка .env (простой парсер, чтобы не тянуть зависимости) ---
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadEnv();

const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN || '';
const CHAT_ID = process.env.CHAT_ID || '';

const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

// --- Отправка сообщения в Telegram ---
function sendToTelegram(text) {
  return new Promise((resolve, reject) => {
    if (!BOT_TOKEN || !CHAT_ID) {
      return reject(new Error('BOT_TOKEN или CHAT_ID не заданы в .env'));
    }
    const payload = JSON.stringify({
      chat_id: CHAT_ID,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });
    const options = {
      hostname: 'api.telegram.org',
      path: `/bot${BOT_TOKEN}/sendMessage`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
    };
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(body);
        else reject(new Error(`Telegram API ${res.statusCode}: ${body}`));
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

// --- Экранирование для HTML parse_mode ---
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const DIRECTION_LABELS = {
  romantic: '💕 Романтическое',
  active: '⚡ Активное / спортивное',
  food: '🍽️ Вкусно поесть',
  culture: '🎭 Культурное (кино/театр/музей)',
  nature: '🌲 Природа / приключение',
  cozy: '🏠 Уютно дома',
  party: '🎉 Тусовка / ночная жизнь',
  surprise: '✨ Сюрприз (доверяю тебе)',
};

const TIME_LABELS = {
  morning: 'Утро',
  day: 'День',
  evening: 'Вечер',
  night: 'Ночь',
  any: 'Не важно',
};

function buildMessage(data) {
  const lines = [];
  lines.push('💌 <b>Новая анкета идеального свидания!</b>');
  lines.push('');

  if (data.name) lines.push(`👤 <b>От кого:</b> ${esc(data.name)}`);
  if (data.date) lines.push(`📅 <b>Дата:</b> ${esc(data.date)}`);
  if (data.time && TIME_LABELS[data.time]) {
    lines.push(`🕐 <b>Время:</b> ${esc(TIME_LABELS[data.time])}`);
  }

  const dirs = Array.isArray(data.directions) ? data.directions : [];
  if (dirs.length) {
    const labels = dirs.map((d) => DIRECTION_LABELS[d] || d);
    lines.push('');
    lines.push('🧭 <b>Направление:</b>');
    for (const l of labels) lines.push(`   • ${esc(l)}`);
  }

  if (data.mood) {
    lines.push('');
    lines.push(`💫 <b>Настроение:</b> ${esc(data.mood)}`);
  }

  if (data.idea && data.idea.trim()) {
    lines.push('');
    lines.push('💭 <b>Особые пожелания / идея:</b>');
    lines.push(esc(data.idea.trim()));
  }

  if (data.avoid && data.avoid.trim()) {
    lines.push('');
    lines.push('🚫 <b>Чего точно не хочется:</b>');
    lines.push(esc(data.avoid.trim()));
  }

  lines.push('');
  lines.push(`<i>Отправлено: ${new Date().toLocaleString('ru-RU')}</i>`);
  return lines.join('\n');
}

// --- Раздача статических файлов ---
function serveStatic(req, res) {
  let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (urlPath === '/') urlPath = '/index.html';
  // защита от выхода за пределы public
  const filePath = path.normalize(path.join(PUBLIC_DIR, urlPath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Страница не найдена');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/submit') {
    let body = '';
    let tooBig = false;
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e5) {
        tooBig = true;
        req.destroy();
      }
    });
    req.on('end', async () => {
      if (tooBig) return;
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ ok: false, error: 'Неверный формат' }));
      }

      // минимальная валидация
      if (!data.date && !(Array.isArray(data.directions) && data.directions.length) && !data.idea) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ ok: false, error: 'Заполни хотя бы дату или направление' }));
      }

      try {
        await sendToTelegram(buildMessage(data));
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        console.error('Ошибка отправки в Telegram:', e.message);
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Не удалось отправить. Попробуй ещё раз.' }));
      }
    });
    return;
  }

  if (req.method === 'GET') {
    return serveStatic(req, res);
  }

  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Method Not Allowed');
});

server.listen(PORT, () => {
  console.log(`\n💕 Сайт запущен: http://localhost:${PORT}`);
  if (!BOT_TOKEN || !CHAT_ID) {
    console.warn('⚠️  BOT_TOKEN/CHAT_ID не заданы — отправка в Telegram работать не будет.');
    console.warn('   Скопируй .env.example в .env и заполни значения.');
  }
});
