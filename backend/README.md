# HRMS Backend

This backend starts with authentication first.

## Run

```bash
cd backend
npm install
npm run dev
```

## MongoDB Atlas

Set `MONGO_URI` to your Atlas connection string in `.env`.
If SRV DNS lookup fails in your network, add `MONGO_URI_FALLBACK` using the non-SRV connection string from Atlas.

Before starting the app the first time, bootstrap the initial super admin:

```bash
npm run bootstrap
```

Required bootstrap env vars:

- `INITIAL_ADMIN_EMAIL`
- `INITIAL_ADMIN_PASSWORD`
- `INITIAL_ADMIN_NAME` optional
- `INITIAL_ADMIN_ROLE` optional, defaults to `platform_admin`

## Endpoints

- `POST /auth/login`
- `GET /auth/me`
- `POST /auth/refresh`
- `POST /auth/logout`
- `POST /auth/change-password`
- `POST /auth/forgot-password`
- `POST /auth/reset-password`
- `GET /health`
