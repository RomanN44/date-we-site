# 💕 Анкета идеального свидания

Милый романтичный сайт, где девушка заполняет анкету идеального свидания:
выбирает дату, время, направление (романтично / спортивно / вкусно поесть и т.д.),
настроение и особые пожелания. Ответы **приходят тебе в Telegram**.

Токен бота хранится **только на сервере** (в `.env`) и никогда не попадает в браузер.
Никаких сторонних сервисов и зависимостей — только стандартная библиотека Node.js.

---

## Как это работает

```
Браузер (форма)  ──POST /api/submit──►  server.js  ──HTTPS──►  Telegram Bot API  ──►  твой чат
```

Формально используется бот (это единственный официальный способ Telegram),
но никакой логики/команд у него нет — он только отправляет тебе уведомление.

---

## Быстрый старт (локально)

1. Установи Node.js (версия 14+): https://nodejs.org
2. Создай бота и узнай chat id:
   - В Telegram напиши **@BotFather** → `/newbot` → получишь **BOT_TOKEN**.
   - Напиши своему новому боту `/start` (обязательно, иначе он не сможет тебе писать).
   - Напиши **@userinfobot** → он пришлёт твой **CHAT_ID** (число).
3. Скопируй конфиг и заполни значения:
   ```bash
   cp .env.example .env
   # открой .env и впиши BOT_TOKEN и CHAT_ID
   ```
4. Запусти:
   ```bash
   npm start
   ```
5. Открой http://localhost:3000 и проверь отправку.

---

## Деплой через Docker (рекомендую)

1. Скопируй проект на сервер, установи Docker.
2. Создай на сервере файл `.env` с реальными `BOT_TOKEN` и `CHAT_ID`
   (в образ он НЕ попадает, подставляется при запуске).
3. Запусти:
   ```bash
   docker compose up -d --build
   ```
   Сайт поднимется на порту 3000, будет сам перезапускаться после сбоев и ребута сервера.

Полезные команды:
```bash
docker compose logs -f        # смотреть логи
docker compose restart        # перезапустить
docker compose down           # остановить и удалить контейнер
docker compose up -d --build  # применить изменения кода
```

Без compose, вручную:
```bash
docker build -t date-web-site .
docker run -d --name date-web-site --restart unless-stopped \
  -p 3000:3000 --env-file .env date-web-site
```

Дальше поставь nginx + HTTPS (см. раздел ниже про сертификат).

---

## Деплой на свой VPS (без Docker)

1. Скопируй проект на сервер (git clone или scp).
2. Установи Node.js на сервере.
3. Создай `.env` с реальными `BOT_TOKEN` и `CHAT_ID`.
4. Запусти под менеджером процессов, чтобы работало постоянно:

   **Вариант с pm2:**
   ```bash
   npm install -g pm2
   pm2 start server.js --name date-site
   pm2 save && pm2 startup
   ```

   **Вариант с systemd** — создай `/etc/systemd/system/date-site.service`:
   ```ini
   [Unit]
   Description=Date web site
   After=network.target

   [Service]
   WorkingDirectory=/path/to/date-web-site
   ExecStart=/usr/bin/node server.js
   Restart=always
   Environment=PORT=3000

   [Install]
   WantedBy=multi-user.target
   ```
   ```bash
   sudo systemctl enable --now date-site
   ```

5. **HTTPS / домен.** Поставь перед приложением nginx как reverse proxy и выпусти
   бесплатный сертификат Let's Encrypt (certbot). Пример блока nginx:
   ```nginx
   server {
     server_name date.example.com;
     location / {
       proxy_pass http://127.0.0.1:3000;
       proxy_set_header Host $host;
     }
   }
   ```
   Затем: `sudo certbot --nginx -d date.example.com`

---

## Что можно поменять

- **Направления/эмодзи:** правь карточки в `public/index.html` и словарь
  `DIRECTION_LABELS` в `server.js` (значения должны совпадать по ключам).
- **Тексты и цвета:** `public/index.html` и `public/styles.css`
  (палитра в `:root` вверху файла стилей).
- **Формат сообщения в Telegram:** функция `buildMessage()` в `server.js`.

---

## Файлы

| Файл | Назначение |
|------|-----------|
| `server.js` | Сервер: раздаёт сайт + отправляет анкету в Telegram |
| `public/index.html` | Разметка формы |
| `public/styles.css` | Романтичное оформление |
| `public/script.js` | Логика выбора и отправки |
| `.env.example` | Шаблон секретов (скопируй в `.env`) |
