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
- MongoSH installed locally, with `mongosh` available on `PATH` (optional but recommended)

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

## First-time database initialization

The following steps are required when setting up the MongoDB cluster for the first time. They do not need to be repeated during normal application startup.

### 1. Start MongoDB instances

Open a terminal in the project root and run:

```sh
npm run db:start
```

The required database directories are created automatically. Keep the terminal running throughout the initialization process.

### 2. Initialize the HUS replica set

Open a separate terminal and connect to the first HUS instance:

```sh
mongosh --port 27018
```

Initialize the replica set:

```javascript
rs.initiate({
    _id: "husRS",
    members: [
        { _id: 0, host: "localhost:27018" },
        { _id: 1, host: "localhost:27022" },
        { _id: 2, host: "localhost:27023" }
    ]
})
```

Verify the replica set status:

```javascript
rs.status()
```

Wait until one member is PRIMARY and the remaining two are SECONDARY.

### 3. Initialize the eKarjala replica set

Connect to the first eKarjala instance:

```sh
mongosh --port 27019
```

Initialize the replica set:

```javascript
rs.initiate({
    _id: "ekarjalaRS",
    members: [
        { _id: 0, host: "localhost:27019" },
        { _id: 1, host: "localhost:27020" },
        { _id: 2, host: "localhost:27021" }
    ]
})
```

Verify the replica set status:

```javascript
rs.status()
```

Wait until one member is PRIMARY and the remaining two are SECONDARY.

### 4. Initialize the config server replica set

Connect to the config server:

```sh
mongosh --port 27024
```

Initialize the config server replica set:

```javascript
rs.initiate({
    _id: "configRS",
    configsvr: true,
    members: [
        { _id: 0, host: "localhost:27024" }
    ]
})
```

Verify the config server status:

```javascript
rs.status()
```

Wait until the config server becomes PRIMARY.

### 5. Verify the mongos connection

Connect to the MongoDB router:

```sh
mongosh --port 27025
```

If mongos failed to start before the config server was initialized, start it manually in a separate terminal:

```sh
npm run db:mongos
```

Verify the router connection in MongoDB Shell:

```javascript
db.adminCommand({ hello: 1 })
```

The response should contain:

```javascript
msg: "isdbgrid"
```

This confirms that the connection is established through the MongoDB router.

### 6. Register shards

While connected to mongos on port 27025, register both regional replica sets as shards:

```javascript
sh.addShard(
    "husRS/localhost:27018,localhost:27022,localhost:27023"
)

sh.addShard(
    "ekarjalaRS/localhost:27019,localhost:27020,localhost:27021"
)
```

Verify the registered shards:

```javascript
db.adminCommand({ listShards: 1 })
```

Both husRS and ekarjalaRS should appear in the response.

### 7. Configure sharding zones

Associate the regional replica sets with their corresponding healthcare region zones:

```javascript
sh.addShardToZone("husRS", "HUS")
sh.addShardToZone("ekarjalaRS", "EKARJALA")
```

Verify the configuration:

```javascript
sh.status()
```

Medical record collections use the following compound shard key:

```javascript
{ careArea: 1, recordId: 1 }
```

Collection-specific zone ranges and sharding configurations are created automatically during seeding.

### 8. Seed MongoDB from CSV files

Open a regular terminal in the project root and run:

```sh
npm run db:seed
```

The seed script imports the data, creates the required medical record partitions, and configures their sharding.

### 9. Verify database configuration

Connect through mongos:

```sh
mongosh --port 27025
```

Verify that the medical record partitions exist:

```javascript
use medicalDB
show collections
```

Verify the physical distribution of documents between shards:

```javascript
sh.getShardedDataDistribution()
```

Verify the overall sharding configuration:

```javascript
sh.status()
```

The database cluster is now ready for use.

All initialization settings are stored in the local MongoDB data directories. These initialization steps do not need to be repeated unless the database environment is recreated.

### Standalone instruction for MongoDB seeding from CSV files

With the MongoDB instances running, seed the databases from the CSV files in `data/`:

```sh
npm run db:seed
```

The seed script reads `customers.csv`, `eKarjalaMedicalRecords.csv`, `husMedicalRecords.csv`, `prescriptions.csv`, `serviceHistory.csv`, and `serviceRequests.csv`. It writes customers to `loginDB`, and regional medical records, prescriptions, service history, and service requests to `eKarjalaDB` and `husDB`. The `ekarjalaRS` replica set must be initialized and available before seeding.

To validate the CSV files and preview eligible and skipped record counts without writing to MongoDB, run:

```sh
npm run db:seed -- --check
```

Seeding is additive: records with existing matching IDs are skipped, not updated or deleted. Prescription rows are assigned to a region based on the medical-record CSVs; rows with an unknown customer or ambiguous/no matching region are reported as skipped and remain unchanged in the source CSVs.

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

## Backend potentially crashing

If the backend crashes during the run, it might be because the running PC can't manage the almost ten different databases within the same terminal. For example, laptops might have a problem with this. To get more stable backend, run each individually (see scripts in root level package.json) or few per terminal.

## Databases

The system consists of two logical databases:
- loginDB – Stores user accounts and authentication-related information.
- medicalDB – Stores distributed medical records and is accessed through a MongoDB router (mongos).

## Replication

Medical data is distributed between two regional MongoDB replica sets:
1. husRS – HUS healthcare region.
2. ekarjalaRS – Etelä-Karjala healthcare region.

Each replica set consists of three MongoDB instances. One member acts as the primary, while the remaining members asynchronously replicate data as secondaries using MongoDB's operation log (oplog).

If the primary becomes unavailable, an eligible secondary can be elected as the new primary, provided that a voting majority remains available.

## Sharding

The system implements native MongoDB zone-based sharding to distribute medical records between healthcare regions.

Medical record partitions use a compound shard key consisting of careArea and recordId.
MongoDB zones associate healthcare regions with their corresponding shards:
HUS records are assigned to husRS.
Etelä-Karjala records are assigned to ekarjalaRS.

The backend accesses medical data through mongos, which routes database operations to the relevant shards.

## Partitioning

Medical records are partitioned at the collection level according to two criteria:
Age group: Minor or adult, determined by the patient's age at the record date.
Month: Determined by the date of the medical record.

The following collection naming conventions are used:
medicalrecords_adult_YYYY_MM
medicalrecords_minor_YYYY_MM

Each medical record partition is independently sharded according to the healthcare region.

## Newest and valid credentials

Can be found from either data file (server) or from server/middleware/utility/dummyCredentials.ts

## Prototyping hardcoded account and password for Medical staff

Work account: staff
Password: pass

## Prototyping hardcoded account and password for Admin

Work account: admin
Password: apass

## Prototyping hardcoded account and password for Customer

Bank Number: 67128
Password: 9273



## ------------------------------------------------------------------------

## CREDITS
## The project uses existing libraries, database features, and official
## documentation. MongoDB's native replication and sharding mechanisms
## are used instead of implementing custom distributed database protocols.

### MongoDB
- [MongoDB Replication](https://www.mongodb.com/docs/manual/replication/)
- [MongoDB Sharding](https://www.mongodb.com/docs/manual/sharding/)
- [Deploy a Sharded Cluster](https://www.mongodb.com/docs/manual/tutorial/deploy-shard-cluster/)
- [Zone-Based Sharding](https://www.mongodb.com/docs/manual/core/zone-sharding/)
- [Sharded Data Distribution](https://www.mongodb.com/docs/manual/reference/operator/aggregation/shardeddatadistribution/)
- [Atomicity and Transactions](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/)

### Libraries and frameworks
- [Mongoose](https://mongoosejs.com/docs/)
- [Express](https://expressjs.com/)
- [React](https://react.dev/)
- [Material UI](https://mui.com/)
- [Vite](https://vite.dev/)
- [Concurrently](https://github.com/open-cli-tools/concurrently)

## ------------------------------------------------------------------------