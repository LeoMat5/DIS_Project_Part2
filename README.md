# Data-Intensive Systems Project

This repository contains a React/TypeScript frontend and an Express/TypeScript backend.

## Project structure

- `frontend/` - React application built with Vite
- `server/src/` - Express API and its routes, middleware, and models
- Root `package.json` - commands for running the frontend and backend together

Build output is generated in `frontend/dist/` and `server/dist/`; these folders are not source files and should not be committed.

## Prerequisites

- Node.js `^20.19.0` or `>=22.12.0` and npm
- MongoDB installed locally, with `mongod` available on `PATH`

The backend connects to local MongoDB instances on ports `27017`–`27021`. The connection strings are configured in `server/src/server.ts`.

## Install dependencies

The project has three npm packages: the root runner, the frontend, and the backend. Install each package's locked dependencies from the repository root:

```sh
npm ci
npm ci --prefix frontend
npm ci --prefix server
```

This installs the root `concurrently` runner and the dependencies declared for the frontend and backend. No separate global package installation is needed.

## Frontend

The frontend is built with React, TypeScript, and Vite. Its development server supports hot module replacement, and ESLint is configured for linting.

Run the frontend by itself from the repository root:

```sh
npm run frontend
```

Build and lint the frontend:

```sh
npm run build --prefix frontend
npm run lint --prefix frontend
```

Preview a production build locally:

```sh
npm run preview --prefix frontend
```

## Backend

The backend is an Express API written in TypeScript. It uses Mongoose to connect to MongoDB.

The backend loads optional environment variables from `server/.env`. The `PORT` variable can be used to configure its listening port; otherwise, the default in `server/src/server.ts` is used. Keep local environment files private and do not commit them.

Run the backend by itself from the repository root:

```sh
npm run server
```

The MongoDB instances must be running first. To start the databases independently, open a terminal at the repository root and run:

```sh
npm run db:start
```

Before starting, `npm run db:start` automatically creates the required `mongodb/` data directories using its `predb:start` lifecycle script. You do not need to create these directories manually. If you want to set them up in advance, run:

```sh
npm run db:setup
```

Keep the database terminal open, then start the backend in another terminal with `npm run server`. To run the frontend separately as well, use `npm run frontend` in a third terminal.

Type-check and build the backend:

```sh
npm run typecheck --prefix server
npm run build --prefix server
```

After building, start the backend with:

```sh
npm start --prefix server
```

## Run both applications

To start the databases, backend, and frontend together from the repository root, run:

```sh
npm run dev
```

This starts the MongoDB instances, backend, and Vite frontend concurrently. Do not also run `npm run db:start` when using this command. Vite prints the frontend URL in the terminal. Press `Ctrl+C` to stop all processes.

## Prototyping hardcoded account and password for Medical staff
Work account: staff
Password: pass

## Prototyping hardcoded account and password for Admin
Work account: admin
Password: apass

## Prototyping hardcoded account and password for Admin
Bank Number: 123
Password: 321
