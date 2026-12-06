# Data-Intensive Systems Project

This project contains a React/Vite frontend and an Express/TypeScript backend.

## Prerequisites

- Node.js and npm
- MongoDB running locally

The backend expects MongoDB at `mongodb://localhost:27017/ProjectDB`.

## Installation

From the project root, install dependencies for the root runner, frontend, and backend:

```powershell
npm ci
npm ci --prefix frontend
npm ci --prefix server
```

The root package includes `concurrently`, which is used to start the frontend and backend together.

## Configuration

Backend settings can be overridden with environment variables in `server/.env`:

- `PORT` - backend port (defaults to `1234`)
- `NODE_ENV` - environment mode, such as `development` or `production`

Do not commit `server/.env`. The MongoDB connection is currently configured directly in `server/src/server.ts`.

## Run the application concurrently

Make sure MongoDB is running, then start both applications from the project root:

```powershell
npm run dev
```

This runs the following two npm scripts concurrently:

- `npm run server` - starts the Express backend with `tsx watch`
- `npm run frontend` - starts the Vite frontend

The backend uses port `1234` by default. Vite prints the frontend URL in the terminal, normally `http://localhost:5173`. Press `Ctrl+C` to stop both processes.

## Run applications individually

Backend only:

```powershell
npm run server
```

Frontend only:

```powershell
npm run frontend
```
