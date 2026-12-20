import type { Connection } from "mongoose"

export type AgeGroup = "adult" | "minor"

const MEDICAL_PARTITION_PATTERN = /^medicalrecords_(adult|minor)_\d{4}_(0[1-9]|1[0-2])$/

// Zone names and careArea values must match the existing MongoDB cluster.
const MEDICAL_ZONES = [
    { careArea: "HUS", zone: "HUS" },
    { careArea: "eKarjala", zone: "EKARJALA" }
] as const

// Prevent concurrent initialization of the same partition on one connection.
const pendingConfigurations = new WeakMap<Connection, Map<string, Promise<void>>>()

function assertValidDate(date: Date, field: string): void {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        throw new Error(`Invalid ${field}`)
    }
}

// Determine the patient's age group at the time of the medical record (UTC).
export function getAgeGroup(dateOfBirth: Date, recordDate: Date): AgeGroup {
    assertValidDate(dateOfBirth, "dateOfBirth")
    assertValidDate(recordDate, "recordDate")

    let age = recordDate.getUTCFullYear() - dateOfBirth.getUTCFullYear()
    const monthDifference = recordDate.getUTCMonth() - dateOfBirth.getUTCMonth()

    if (
        monthDifference < 0 ||
        (monthDifference === 0 && recordDate.getUTCDate() < dateOfBirth.getUTCDate())
    ) {
        age--
    }

    if (age < 0) {
        throw new Error("Medical record predates customer birth")
    }

    return age < 18 ? "minor" : "adult"
}

// Generate the year and month identifier used by the seed script.
export function getRecordMonth(recordDate: Date): string {
    assertValidDate(recordDate, "recordDate")
    const year = recordDate.getUTCFullYear()
    const month = String(recordDate.getUTCMonth() + 1).padStart(2, "0")

    if (year < 1000 || year > 9999) {
        throw new Error("Medical record year must contain four digits")
    }

    return `${year}_${month}`
}

// Generate the medical record collection name from age group and record month.
export function getPartitionName(dateOfBirth: Date, recordDate: Date): string {
    return `medicalrecords_${getAgeGroup(dateOfBirth, recordDate)}_${getRecordMonth(recordDate)}`
}

// Validate collection names before using them in database operations.
export function isMedicalRecordPartition(collectionName: string): boolean {
    return MEDICAL_PARTITION_PATTERN.test(collectionName)
}

function getMedicalDatabase(connection: Connection): NonNullable<Connection["db"]> {
    if (!connection.db || connection.readyState !== 1) {
        throw new Error("Medical database unavailable")
    }

    if (connection.db.databaseName !== "medicalDB") {
        throw new Error("Partitioning requires the medicalDB connection")
    }

    return connection.db
}

// Discover existing medical record partitions without creating new collections.
export async function getMedicalRecordPartitions(connection: Connection): Promise<string[]> {
    const db = getMedicalDatabase(connection)
    const collections = await db.listCollections(
        { name: MEDICAL_PARTITION_PATTERN, type: "collection" },
        { nameOnly: true }
    ).toArray()

    return collections.map(collection => collection.name).sort()
}

// Set the regional zones before sharding a new collection through mongos.
async function applyPartitionConfiguration(
    db: NonNullable<Connection["db"]>,
    collectionName: string
): Promise<void> {
    const admin = db.admin()
    const hello = await admin.command({ hello: 1 })

    if (hello.msg !== "isdbgrid") {
        throw new Error("Partition configuration requires a mongos connection")
    }

    // Use the BSON types from the MongoDB driver bundled with Mongoose.
    const { default: mongoose } = await import("mongoose")
    const { MinKey, MaxKey } = mongoose.mongo
    const namespace = `${db.databaseName}.${collectionName}`

    for (const { careArea, zone } of MEDICAL_ZONES) {
        await admin.command({
            updateZoneKeyRange: namespace,
            min: { careArea, recordId: new MinKey() },
            max: { careArea, recordId: new MaxKey() },
            zone
        })
    }

    // Use the same non-hashed compound shard key as the seed script.
    await admin.command({
        shardCollection: namespace,
        key: { careArea: 1, recordId: 1 }
    })
}

// Ensure a partition is configured before the first insert. Concurrent calls for
// the same partition share one operation; failures are not cached.
export async function configurePartition(
    connection: Connection,
    collectionName: string
): Promise<void> {
    if (!isMedicalRecordPartition(collectionName)) {
        throw new Error("Invalid medical record partition")
    }

    const db = getMedicalDatabase(connection)
    const namespace = `${db.databaseName}.${collectionName}`
    let pending = pendingConfigurations.get(connection)

    if (!pending) {
        pending = new Map<string, Promise<void>>()
        pendingConfigurations.set(connection, pending)
    }

    const existing = pending.get(namespace)
    if (existing) return existing

    const configuration = applyPartitionConfiguration(db, collectionName)
    pending.set(namespace, configuration)

    try {
        await configuration
    } finally {
        pending.delete(namespace)
    }
}
