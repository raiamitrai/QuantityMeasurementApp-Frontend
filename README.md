# Quantity Measurement Frontend

React + Bootstrap frontend for the Spring Boot Quantity Measurement backend.

## Features

- Signup and login using JWT auth (`/auth/signup`, `/auth/login`)
- Compare quantities (`/api/v1/quantities/compare`)
- Add quantities (`/api/v1/quantities/add`)
- Convert quantities (`/api/v1/quantities/convert`)
- View operation history (`/api/v1/quantities/history`)

## Run Locally

1. Install dependencies:
   - `npm install`
2. Start development server:
   - `npm run dev`

By default backend URL is `http://localhost:8080`.

If your backend runs on a different URL, create `.env` in this folder:

`VITE_API_BASE_URL=http://localhost:8080`
