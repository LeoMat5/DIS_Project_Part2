# Data-Intensive Systems Project

This repository contains a React/TypeScript frontend and an Express/TypeScript backend.

## Project structure

- `frontend/` - React application built with Vite
- `server/src/` - Express API and its routes, middleware, and models
- Root `package.json` - commands for running the frontend and backend together

Build output is generated in `frontend/dist/` and `server/dist/`; these folders are not source files and should not be committed.

## Prerequisites

- Node.js `^20.19.0` or `>=22.12.0` and npm
- MongoDB running locally

The backend connects to a local MongoDB database. Its connection string is currently configured in `server/src/server.ts`.

## Install dependencies

Install the dependencies from each package directory using the lockfiles:

```powershell
npm ci
npm ci --prefix frontend
npm ci --prefix server
```

This installs the root `concurrently` runner and the dependencies declared for the frontend and backend. No separate global package installation is needed.

## Configure the backend

The backend loads optional environment variables from `server/.env`. The `PORT` variable can be used to configure its listening port; otherwise, the default in `server/src/server.ts` is used. Keep local environment files private and do not commit them.

## Run the application

Start MongoDB, then from the repository root run:

```powershell
npm run dev
```

This starts the backend and Vite frontend concurrently. Vite prints the frontend URL in the terminal. Press `Ctrl+C` to stop both processes.

To run either application by itself:

```powershell
npm run server
npm run frontend
```

## Build and checks

Run these commands from the repository root:

```powershell
npm run build --prefix frontend
npm run lint --prefix frontend
npm run typecheck --prefix server
npm run build --prefix server
```

After building the backend, it can be started with:

```powershell
npm start --prefix server
```

To preview the production frontend build locally:

```powershell
npm run preview --prefix frontend
```
