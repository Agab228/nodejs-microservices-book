# Запуск

Требуются Node.js 24 и Docker с Linux-контейнерами. Запустите Docker и выполните в папке проекта:

```bash
node scripts/init-env.cjs
docker compose up --build -d
```

Swagger: [Account](http://127.0.0.1:9000/api/account/docs), [Auth](http://127.0.0.1:9001/api/auth/docs), [Transaction](http://127.0.0.1:9002/api/transaction/docs).

Остановка: `docker compose down`.
