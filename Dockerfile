# Лёгкий образ: приложение использует только стандартную библиотеку Node.js,
# поэтому npm install не нужен.
FROM node:22-alpine

# Рабочая директория внутри контейнера
WORKDIR /app

# Копируем только то, что нужно для работы (см. .dockerignore)
COPY package.json ./
COPY server.js ./
COPY public ./public

# Не запускаем от root — безопаснее
USER node

# Порт, который слушает сервер (можно переопределить переменной PORT)
ENV PORT=3000
EXPOSE 3000

CMD ["node", "server.js"]
