# Hero Stationary

Full-stack stationery business management system.

## Stack

- Frontend: React + Vite
- Backend: Node.js + Express
- Database: MySQL

## Structure

```text
Hero Stationary/
  backend/
  frontend/
```

## Features

- Inventory management
- Invoice generation
- Credit notes
- Automatic stock updates
- User-friendly dashboard

## Backend Setup

1. Create a MySQL database, for example `hero_stationary`.
2. Run [backend/database/schema.sql](C:/Users/gayas/OneDrive/Documents/Hero%20Stationary/backend/database/schema.sql).
3. Copy [backend/.env.example](C:/Users/gayas/OneDrive/Documents/Hero%20Stationary/backend/.env.example) to `backend/.env` and update credentials.
4. Install dependencies in `backend` with `npm install`.
5. Start the API with `npm run dev`.

## Frontend Setup

1. Copy [frontend/.env.example](C:/Users/gayas/OneDrive/Documents/Hero%20Stationary/frontend/.env.example) to `frontend/.env`.
2. Install dependencies in `frontend` with `npm install`.
3. Start the frontend with `npm run dev`.

## Online Deployment

Recommended setup:

- Frontend: Vercel
- Backend: Railway
- Database: Railway MySQL or another managed MySQL provider

### Backend

Deploy the `backend` folder as a Node service and set these environment variables:

- `PORT`
- `DB_HOST`
- `DB_PORT`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `DB_SSL`
- `DB_SSL_REJECT_UNAUTHORIZED`
- `CORS_ORIGINS`
- `AUTH_SECRET`
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `EMPLOYEE_USERNAME`
- `EMPLOYEE_PASSWORD`

Use:

- Start command: `npm start`

Set `CORS_ORIGINS` to your frontend domain, for example:

```env
CORS_ORIGINS=https://your-frontend-domain.vercel.app
```

If your MySQL provider requires SSL, set:

```env
DB_SSL=true
DB_SSL_REJECT_UNAUTHORIZED=false
```

### Database

Import [backend/database/schema.sql](C:/Users/gayas/OneDrive/Documents/Hero%20Stationary/backend/database/schema.sql) into your production MySQL database.

### Frontend

Deploy the `frontend` folder as a Vite app and set:

```env
VITE_API_BASE_URL=https://your-backend-domain.example.com/api
```

Then run the frontend build command:

```text
npm run build
```

## Notes

- Creating an invoice deducts stock in a database transaction.
- Issuing a credit note restores stock in a database transaction.
- The frontend expects the backend at `http://localhost:5000` by default.
- Default login accounts:
- `admin / admin123`
- `employee / employee123`
