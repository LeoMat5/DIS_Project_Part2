import { Request, Response, Router } from "express"
import mongoose, { Connection } from "mongoose"
import { databases, replicaMonitoring } from "../server"

const adminRouter: Router = Router()

type DatabaseKind = "customers" | "medicalRecords"
type DatabaseSpec = {
    name: string
    careArea: string
    connection: Connection
    kind: DatabaseKind
}
type DatabaseAnalysis = {
    recordCount: number
    duplicateIdGroups: number
    duplicateExtraDocuments: number
    missingRequiredFields: number
    invalidRecords: number
    recordIds: unknown[]
    customerRecordCounts: Array<{ customerId: unknown; count: number }>
}
type FieldExpression = { $ifNull: string[] }

// type DuplicateRecordAnalysis = {
//     duplicateIdGroups: number
//     duplicateExtraDocuments: number
//     recordIds: unknown[]
// }

type RegionalIntegrity = {
    duplicateMedicalRecordIdsWithinDatabase: Array<{
        database: string
        duplicateIdGroups: number | null
        duplicateExtraDocuments: number | null
    }>
    duplicateMedicalRecordIdsAcrossDatabases: number | null
    duplicateMedicalRecordDocumentsWithinDatabases: number | null
    medicalRecordsMissingRequiredFields: number | null
    invalidMedicalRecords: number | null
    totalUniqueMedicalRecords: number | null
    totalMedicalRecordDocuments: number | null
}
type CustomerIntegrity = {
    medicalRecordsReferencingNonexistentCustomers: number | null
    customersWithRecordsInMultipleCareAreas: number | null
    registeredCustomersWithoutMedicalRecords: number | null
    totalUniqueCustomersWithMedicalRecords: number | null
}
type DatabaseAvailability = {
    loginDB: boolean
    husDB: boolean
    eKarjalaDB: boolean
}
type IntegrityResponse = RegionalIntegrity & CustomerIntegrity & {
    databaseAvailability: DatabaseAvailability
    notes: {
        replicaSetMembersCountedOnce: boolean
        duplicateDefinition: string
        multiCareAreaDefinition: string
        missingAndInvalidMayOverlap: boolean
    }
}
type ConnectionStatus = "available" | "unavailable"
type DistributionCount = { municipality?: string; careArea?: string; count: number }
type GeneralStatistics = {
    connectionStatus: ConnectionStatus
    collectionCount: number | null
    documentCount: number | null
    dataSizeBytes: number | null
    storageSizeBytes: number | null
    indexSizeBytes: number | null
    mostRecentDocumentModification: string | null
    responseTimeMs: number | null
    unavailableMetrics: string[]
}
type CustomerStatistics = {
    registeredCustomerCount: number | null
    uniqueCustomerCount: number | null
    userCountByRole: Array<{ role: string; count: number | null }> | null
    unavailableMetrics: string[]
}
type MedicalRecordStatistics = {
    medicalRecordCount: number | null
    uniqueCustomerCount: number | null
    municipalityDistribution: DistributionCount[] | null
    careAreaDistribution: DistributionCount[] | null
    unavailableMetrics: string[]
}
type DatabaseStatistics = {
    name: string
    careArea: string
    connectionStatus: ConnectionStatus
    collectionCount: number | null
    documentCount: number | null
    medicalRecordCount: number | null
    uniqueCustomerCount: number | null
    registeredCustomerCount: number | null
    dataSizeBytes: number | null
    storageSizeBytes: number | null
    indexSizeBytes: number | null
    municipalityDistribution: DistributionCount[] | null
    careAreaDistribution: DistributionCount[] | null
    userCountByRole: Array<{ role: string; count: number | null }> | null
    mostRecentDocumentModification: string | null
    responseTimeMs: number | null
    unavailableMetrics: string[]
    notApplicableMetrics: string[]
}

interface ReplicaSetMember {
    name: string
    state?: number
    stateStr?: string
    health: number
    uptime?: number
    optimeDate?: Date | string
    optime?: { ts?: { getHighBits?: () => number } }
}


interface ReplicaSetStatus {
    set?: string
    members?: ReplicaSetMember[]
}

// Defines the logical databases, their connections, associated care areas
// and data types used for admin monitoring.
function getDatabaseSpecs(): DatabaseSpec[] {
    return [
        {
            name: "loginDB",
            careArea: "Customer registry",
            connection: databases.login,
            kind: "customers"
        },
        {
            name: "medicalDB",
            careArea: "All healthcare regions",
            connection: databases.medical,
            kind: "medicalRecords"
        }
    ]
}

// Extracts the count from an aggregation result,
// returning zero if no matching documents exist.
function countFrom(result: Array<{ count?: number }>): number {
    return result[0]?.count ?? 0
}

// Counts documents matching the specified user-role filter
// and returns null if the database or query is unavailable.
async function countRoleDocuments(
    db: NonNullable<Connection["db"]> | null,
    collectionName: string,
    filter: Record<string, unknown>
): Promise<number | null> {
    if (!db) {
        console.error(`Admin user-role count unavailable for ${collectionName}: database connection unavailable`)
        return null
    }

    try {
        return await db.collection(collectionName).countDocuments(filter)
    } catch (error) {
        console.error(`Admin user-role count failed for ${collectionName}:`, error)
        return null
    }
}

// Converts valid Date objects and date strings to ISO format,
// returning null if the value is invalid.
function toIsoDate(value: unknown): string | null {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return value.toISOString()
    }
    if (typeof value === "string" && !Number.isNaN(Date.parse(value))) {
        return new Date(value).toISOString()
    }
    return null
}

// Retrieves the replica member's last operation timestamp in ISO format,
// falling back to the BSON timestamp if optimeDate is unavailable.
function operationDate(member: {
    optimeDate?: Date | string
    optime?: { ts?: { getHighBits?: () => number } }
}): string | null {
    const date = toIsoDate(member.optimeDate)
    if (date) return date
    const seconds = member.optime?.ts?.getHighBits?.()
    return typeof seconds === "number" ? new Date(seconds * 1000).toISOString() : null
}

// Returns the replica member's current state,
// converting numeric MongoDB state codes into readable labels when necessary.
function replicaMemberState(member: { state?: number; stateStr?: string }): string {
    if (member.stateStr) return member.stateStr
    const states: Record<number, string> = {
        0: "STARTUP",
        1: "PRIMARY",
        2: "SECONDARY",
        3: "RECOVERING",
        5: "STARTUP2",
        6: "UNKNOWN",
        7: "ARBITER",
        8: "DOWN",
        9: "ROLLBACK",
        10: "REMOVED"
    }
    return member.state === undefined ? "UNKNOWN" : states[member.state] ?? "UNKNOWN"
}

// Retrieves the most recent document modification timestamp across collections
// using concurrent aggregation queries and handles unavailable timestamps.
async function latestModificationForCollections(
    db: NonNullable<Connection["db"]>,
    collections: Array<{ name: string }>
): Promise<{ date: string | null; unavailable: boolean }> {
    const results = await Promise.allSettled(collections.map(collection => (
        db.collection(collection.name).aggregate<{ latest: unknown }>([
            {
                $group: {
                    _id: null,
                    latest: {
                        $max: {
                            $convert: {
                                // Supports both lowercase and uppercase naming conventions for updatedAt.
                                input: { $ifNull: ["$updatedAt", "$UpdatedAt"] },
                                to: "date",
                                onError: null,
                                onNull: null
                            }
                        }
                    }
                }
            }
        ]).toArray()
    )))
    const dates = results.flatMap(result => (
        result.status === "fulfilled" ? [toIsoDate(result.value[0]?.latest)] : []
    )).filter((date): date is string => date !== null)
    results.forEach(result => {
        if (result.status === "rejected") {
            console.error("A collection timestamp aggregate failed:", result.reason)
        }
    })

    // Returns an unavailable status if any aggregation fails
    // or no valid modification timestamps are found.
    return {
        date: results.some(result => result.status === "rejected")
            ? null
            : dates.sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null,
        unavailable: results.some(result => result.status === "rejected") || dates.length === 0
    }
}

// Returns the list of unavailable metrics based on the database type,
// including common database statistics and data-specific metrics.
function unavailableMetrics(kind: DatabaseKind): string[] {
    const common = [
        "collectionCount",
        "documentCount",
        "dataSizeBytes",
        "storageSizeBytes",
        "indexSizeBytes",
        "mostRecentDocumentModification",
        "responseTimeMs"
    ]

    return kind === "customers"
        ? [...common, "registeredCustomerCount", "uniqueCustomerCount", "userCountByRole"]
        : [...common, "medicalRecordCount", "uniqueCustomerCount", "municipalityDistribution", "careAreaDistribution"]
}

// Generates the reusable API response used when a database cannot be reached.
function unavailableDatabaseStatistics(spec: DatabaseSpec): DatabaseStatistics {
    return {
        name: spec.name,
        careArea: spec.careArea,
        connectionStatus: "unavailable",
        collectionCount: null,
        documentCount: null,
        medicalRecordCount: null,
        uniqueCustomerCount: null,
        registeredCustomerCount: null,
        dataSizeBytes: null,
        storageSizeBytes: null,
        indexSizeBytes: null,
        municipalityDistribution: null,
        careAreaDistribution: null,
        userCountByRole: null,
        mostRecentDocumentModification: null,
        responseTimeMs: null,
        unavailableMetrics: unavailableMetrics(spec.kind),
        notApplicableMetrics: spec.kind === "customers"
            ? ["medicalRecordCount", "municipalityDistribution", "careAreaDistribution"]
            : ["registeredCustomerCount", "userCountByRole"]
    }
}

// Retrieves connection, storage, collection, document, and timestamp statistics.
async function getGeneralStatistics(db: NonNullable<Connection["db"]>, databaseName: string): Promise<GeneralStatistics> {
    const startedAt = Date.now()
    try {
        await db.command({ ping: 1 })
    } catch (error) {
        console.error(`Admin ping failed for ${databaseName}:`, error)
        return {
            connectionStatus: "unavailable",
            collectionCount: null,
            documentCount: null,
            dataSizeBytes: null,
            storageSizeBytes: null,
            indexSizeBytes: null,
            mostRecentDocumentModification: null,
            responseTimeMs: null,
            unavailableMetrics: [
                "collectionCount",
                "documentCount",
                "dataSizeBytes",
                "storageSizeBytes",
                "indexSizeBytes",
                "mostRecentDocumentModification",
                "responseTimeMs"
            ]
        }
    }

    const responseTimeMs = Date.now() - startedAt
    const [statsResult, collectionsResult] = await Promise.allSettled([
        db.stats(),
        db.listCollections({}, { nameOnly: true }).toArray()
    ])
    const unavailableMetricsList: string[] = []
    const stats = statsResult.status === "fulfilled" ? statsResult.value : null
    if (statsResult.status === "rejected") {
        console.error(`Admin database stats failed for ${databaseName}:`, statsResult.reason)
        unavailableMetricsList.push("documentCount", "dataSizeBytes", "storageSizeBytes", "indexSizeBytes")
    }

    const collections = collectionsResult.status === "fulfilled" ? collectionsResult.value : null
    if (collectionsResult.status === "rejected") {
        console.error(`Admin collection list failed for ${databaseName}:`, collectionsResult.reason)
        unavailableMetricsList.push("collectionCount")
    }

    const latestModification = collections
        ? await latestModificationForCollections(db, collections)
        : { date: null, unavailable: true }
    if (latestModification.unavailable) unavailableMetricsList.push("mostRecentDocumentModification")

    return {
        connectionStatus: "available",
        collectionCount: collections?.length ?? null,
        documentCount: stats?.objects ?? null,
        dataSizeBytes: stats?.dataSize ?? null,
        storageSizeBytes: stats?.storageSize ?? null,
        indexSizeBytes: stats?.indexSize ?? null,
        mostRecentDocumentModification: latestModification.date,
        responseTimeMs,
        unavailableMetrics: unavailableMetricsList
    }
}

// Retrieves registered and unique customer counts and the existing user-role statistics.
async function getCustomerStatistics(db: NonNullable<Connection["db"]>): Promise<CustomerStatistics> {
    const customers = db.collection("customers")
    const staffDb = mongoose.connection.readyState === 1
        ? mongoose.connection.db ?? null
        : null
    const [registeredResult, uniqueResult, adminResult, doctorResult, nurseResult] = await Promise.allSettled([
        customers.countDocuments(),
        customers.aggregate<{ count: number }>([
            { $match: { userID: { $exists: true, $ne: null } } },
            { $group: { _id: "$userID" } },
            { $count: "count" }
        ]).toArray(),
        countRoleDocuments(db, "admins", { accessRole: "admin" }),
        countRoleDocuments(staffDb, "staffs", { role: "doctor" }),
        countRoleDocuments(staffDb, "staffs", { role: "nurse" })
    ])

    const registeredCustomerCount = registeredResult.status === "fulfilled" ? registeredResult.value : null
    const uniqueCustomerCount = uniqueResult.status === "fulfilled" ? countFrom(uniqueResult.value) : null
    if (registeredResult.status === "rejected") console.error("Admin registered customer count failed:", registeredResult.reason)
    if (uniqueResult.status === "rejected") console.error("Admin unique customer count failed:", uniqueResult.reason)
    const adminCount = adminResult.status === "fulfilled" ? adminResult.value : null
    const doctorCount = doctorResult.status === "fulfilled" ? doctorResult.value : null
    const nurseCount = nurseResult.status === "fulfilled" ? nurseResult.value : null
    if (adminResult.status === "rejected") console.error("Admin admin-role count failed:", adminResult.reason)
    if (doctorResult.status === "rejected") console.error("Admin doctor-role count failed:", doctorResult.reason)
    if (nurseResult.status === "rejected") console.error("Admin nurse-role count failed:", nurseResult.reason)

    const staffTotal = adminCount === null || doctorCount === null || nurseCount === null
        ? null
        : adminCount + doctorCount + nurseCount
    const userCountByRole = [
        { role: "Customers", count: registeredCustomerCount },
        { role: "Staff", count: staffTotal },
        { role: "Admins", count: adminCount },
        { role: "Doctors", count: doctorCount },
        { role: "Nurses", count: nurseCount }
    ]
    const unavailableMetricsList: string[] = []
    if (registeredCustomerCount === null) unavailableMetricsList.push("registeredCustomerCount")
    if (uniqueCustomerCount === null) unavailableMetricsList.push("uniqueCustomerCount")
    if (userCountByRole.some(({ count }) => count === null)) unavailableMetricsList.push("userCountByRole")

    return {
        registeredCustomerCount,
        uniqueCustomerCount,
        userCountByRole,
        unavailableMetrics: unavailableMetricsList
    }
}

// Retrieves medical record counts, unique customers, and regional distributions.
async function getMedicalRecordStatistics(
    db: NonNullable<Connection["db"]>,
    careArea: string
): Promise<MedicalRecordStatistics> {
    const records = db.collection("medicalrecords")
    const customerId = { $ifNull: ["$customerId", "$CustomerID"] }
    const municipality = { $ifNull: ["$municipality", "$Municipality"] }
    const [recordResult, uniqueResult, municipalityResult] = await Promise.allSettled([
        records.countDocuments(),
        records.aggregate<{ count: number }>([
            { $match: { $expr: { $ne: [customerId, null] } } },
            { $group: { _id: customerId } },
            { $count: "count" }
        ]).toArray(),
        records.aggregate<{ _id: unknown; count: number }>([
            { $group: { _id: municipality, count: { $sum: 1 } } },
            { $sort: { _id: 1 } }
        ]).toArray()
    ])

    const medicalRecordCount = recordResult.status === "fulfilled" ? recordResult.value : null
    const uniqueCustomerCount = uniqueResult.status === "fulfilled" ? countFrom(uniqueResult.value) : null
    const municipalityDistribution = municipalityResult.status === "fulfilled"
        ? municipalityResult.value.map(({ _id, count }) => ({
            municipality: typeof _id === "string" ? _id : "Unknown",
            count
        }))
        : null
    const careAreaDistribution = medicalRecordCount === null
        ? null
        : [{ careArea, count: medicalRecordCount }]
    if (recordResult.status === "rejected") console.error("Admin medical record count failed:", recordResult.reason)
    if (uniqueResult.status === "rejected") console.error("Admin unique medical customer count failed:", uniqueResult.reason)
    if (municipalityResult.status === "rejected") console.error("Admin municipality distribution failed:", municipalityResult.reason)

    const unavailableMetricsList: string[] = []
    if (medicalRecordCount === null) unavailableMetricsList.push("medicalRecordCount")
    if (uniqueCustomerCount === null) unavailableMetricsList.push("uniqueCustomerCount")
    if (municipalityDistribution === null) unavailableMetricsList.push("municipalityDistribution")

    return {
        medicalRecordCount,
        uniqueCustomerCount,
        municipalityDistribution,
        careAreaDistribution,
        unavailableMetrics: unavailableMetricsList
    }
}

// Coordinates general and database-specific statistics for the existing API response.
async function getDatabaseStatistics(spec: DatabaseSpec): Promise<DatabaseStatistics> {
    const db = spec.connection.db
    if (!db || spec.connection.readyState !== 1) return unavailableDatabaseStatistics(spec)

    const general = await getGeneralStatistics(db, spec.name)
    if (general.connectionStatus === "unavailable") return unavailableDatabaseStatistics(spec)

    const specific = spec.kind === "customers"
        ? await getCustomerStatistics(db)
        : await getMedicalRecordStatistics(db, spec.careArea)
    const unavailableMetricsList = [
        ...general.unavailableMetrics,
        ...specific.unavailableMetrics
    ]
    const notApplicableMetrics = spec.kind === "customers"
        ? ["medicalRecordCount", "municipalityDistribution", "careAreaDistribution"]
        : ["registeredCustomerCount", "userCountByRole"]

    if (spec.kind === "customers") {
        const customerStatistics = specific as CustomerStatistics
        return {
            name: spec.name,
            careArea: spec.careArea,
            connectionStatus: "available",
            collectionCount: general.collectionCount,
            documentCount: general.documentCount,
            medicalRecordCount: null,
            uniqueCustomerCount: customerStatistics.uniqueCustomerCount,
            registeredCustomerCount: customerStatistics.registeredCustomerCount,
            dataSizeBytes: general.dataSizeBytes,
            storageSizeBytes: general.storageSizeBytes,
            indexSizeBytes: general.indexSizeBytes,
            municipalityDistribution: null,
            careAreaDistribution: null,
            userCountByRole: customerStatistics.userCountByRole,
            mostRecentDocumentModification: general.mostRecentDocumentModification,
            responseTimeMs: general.responseTimeMs,
            unavailableMetrics: unavailableMetricsList,
            notApplicableMetrics
        }
    }

    const medicalStatistics = specific as MedicalRecordStatistics
    return {
        name: spec.name,
        careArea: spec.careArea,
        connectionStatus: "available",
        collectionCount: general.collectionCount,
        documentCount: general.documentCount,
        medicalRecordCount: medicalStatistics.medicalRecordCount,
        uniqueCustomerCount: medicalStatistics.uniqueCustomerCount,
        registeredCustomerCount: null,
        dataSizeBytes: general.dataSizeBytes,
        storageSizeBytes: general.storageSizeBytes,
        indexSizeBytes: general.indexSizeBytes,
        municipalityDistribution: medicalStatistics.municipalityDistribution,
        careAreaDistribution: medicalStatistics.careAreaDistribution,
        userCountByRole: null,
        mostRecentDocumentModification: general.mostRecentDocumentModification,
        responseTimeMs: general.responseTimeMs,
        unavailableMetrics: unavailableMetricsList,
        notApplicableMetrics
    }
}

// Resolves a field using its lowercase and uppercase/PascalCase names.
function resolveFieldExpression(camelCase: string, pascalCase: string): FieldExpression {
    return { $ifNull: [`$${camelCase}`, `$${pascalCase}`] }
}

const dateType = (expression: unknown): Record<string, unknown> => ({
    $eq: [{ $type: expression }, "date"]
})

// Builds required-field and data-type validation expressions for medical records.
function getMedicalRecordValidationExpressions(fields: {
    recordId: unknown
    customerId: unknown
    date: unknown
    record: unknown
    recordedBy: unknown
    municipality: unknown
    details: unknown
    notes: unknown
}): { missingRequiredExpression: Record<string, unknown>; invalidExpression: Record<string, unknown> } {
    const numericType = (expression: unknown): Record<string, unknown> => ({
        $in: [{ $type: expression }, ["int", "long", "double", "decimal"]]
    })
    const stringType = (expression: unknown): Record<string, unknown> => ({
        $eq: [{ $type: expression }, "string"]
    })
    const isMissing = (expression: unknown): Record<string, unknown> => ({
        $in: [{ $type: expression }, ["missing", "null"]]
    })
    const isPresent = (expression: unknown): Record<string, unknown> => ({
        $not: [isMissing(expression)]
    })
    const emptyString = (expression: unknown): Record<string, unknown> => ({
        $and: [stringType(expression), { $eq: [expression, ""] }]
    })

    const missingRequiredExpression = {
        $or: [
            isMissing(fields.customerId),
            isMissing(fields.date),
            isMissing(fields.record),
            isMissing(fields.recordedBy),
            isMissing(fields.municipality),
            isMissing(fields.recordId),
            emptyString(fields.date),
            emptyString(fields.record),
            emptyString(fields.recordedBy),
            emptyString(fields.municipality)
        ]
    }
    const invalidExpression = {
        $or: [
            { $not: [numericType(fields.customerId)] },
            { $not: [numericType(fields.recordId)] },
            { $not: [dateType(fields.date)] },
            { $not: [stringType(fields.record)] },
            { $not: [stringType(fields.recordedBy)] },
            { $not: [stringType(fields.municipality)] },
            { $and: [isPresent(fields.details), { $not: [stringType(fields.details)] }] },
            { $and: [isPresent(fields.notes), { $not: [stringType(fields.notes)] }] }
        ]
    }

    return { missingRequiredExpression, invalidExpression }
}

// // Analyzes duplicate RecordID values with one aggregation and preserves the duplicate distinction.
// async function getDuplicateRecordAnalysis(
//     db: NonNullable<Connection["db"]>,
//     recordId: unknown
// ): Promise<DuplicateRecordAnalysis> {
//     const groupedIds = await db.collection("medicalrecords").aggregate<{ _id: unknown; count: number }>([
//         { $match: { $expr: { $ne: [recordId, null] } } },
//         { $group: { _id: recordId, count: { $sum: 1 } } }
//     ]).toArray()

//     const duplicateGroups = groupedIds.filter(({ count }) => count > 1)
//     return {
//         duplicateIdGroups: duplicateGroups.length,
//         duplicateExtraDocuments: duplicateGroups.reduce(
//             (extraDocuments, { count }) => extraDocuments + count - 1,
//             0
//         ),
//         recordIds: groupedIds.map(({ _id }) => _id)
//     }
// }

// Coordinates medical record integrity analysis using concurrent aggregation
// queries to identify duplicate records, missing fields, invalid data nand customer-record relationships.
async function analyzeMedicalRecords(
    connection: Connection,
    careArea: "HUS" | "eKarjala"
): Promise<DatabaseAnalysis> {
    const db = connection.db

    if (!db || connection.readyState !== 1) {
        throw new Error("Database unavailable")
    }

    // Retrieves existing medical record partitions.
    const partitions = await db.listCollections(
        {
            name: /^medicalrecords_(adult|minor)_\d{4}_(0[1-9]|1[0-2])$/,
            type: "collection"
        },
        { nameOnly: true }
    ).toArray()

    // Resolves field names across different naming conventions.
    const recordId = resolveFieldExpression("recordId", "RecordID")
    const customerId = resolveFieldExpression("customerId", "CustomerID")
    const date = resolveFieldExpression("date", "Date")
    const record = resolveFieldExpression("record", "Record")
    const recordedBy = resolveFieldExpression("recordedBy", "RecordedBy")
    const municipality = resolveFieldExpression("municipality", "Municipality")
    const details = resolveFieldExpression("details", "Details")
    const notes = resolveFieldExpression("notes", "Notes")

    // Builds validation expressions for missing and invalid data.
    const { missingRequiredExpression, invalidExpression } =
        getMedicalRecordValidationExpressions({
            recordId,
            customerId,
            date,
            record,
            recordedBy,
            municipality,
            details,
            notes
        })

    type PartitionAnalysis = {
        recordCount: Array<{ count: number }>
        missingRequired: Array<{ count: number }>
        invalid: Array<{ count: number }>
        recordIdGroups: Array<{ _id: unknown; count: number }>
        customerRecordCounts: Array<{ _id: unknown; count: number }>
    }

    // Analyzes each partition using the selected care area.
    const results = await Promise.all(
        partitions.map(async partition => {
            const records = db.collection(partition.name)

            const [result] = await records.aggregate<PartitionAnalysis>([
                { $match: { careArea } },
                {
                    $facet: {
                        recordCount: [
                            { $count: "count" }
                        ],
                        missingRequired: [
                            { $match: { $expr: missingRequiredExpression } },
                            { $count: "count" }
                        ],
                        invalid: [
                            { $match: { $expr: invalidExpression } },
                            { $count: "count" }
                        ],
                        recordIdGroups: [
                            { $match: { $expr: { $ne: [recordId, null] } } },
                            {
                                $group: {
                                    _id: recordId,
                                    count: { $sum: 1 }
                                }
                            }
                        ],
                        customerRecordCounts: [
                            { $match: { $expr: { $ne: [customerId, null] } } },
                            {
                                $group: {
                                    _id: customerId,
                                    count: { $sum: 1 }
                                }
                            }
                        ]
                    }
                }
            ]).toArray()

            return result
        })
    )

    // Combines integrity metrics across all partitions.
    let recordCount = 0
    let missingRequiredFields = 0
    let invalidRecords = 0

    const recordIdCounts = new Map<unknown, number>()
    const customerRecordCounts = new Map<unknown, number>()

    for (const result of results) {
        if (!result) continue

        recordCount += countFrom(result.recordCount)
        missingRequiredFields += countFrom(result.missingRequired)
        invalidRecords += countFrom(result.invalid)

        for (const { _id, count } of result.recordIdGroups) {
            recordIdCounts.set(
                _id,
                (recordIdCounts.get(_id) ?? 0) + count
            )
        }

        for (const { _id, count } of result.customerRecordCounts) {
            customerRecordCounts.set(
                _id,
                (customerRecordCounts.get(_id) ?? 0) + count
            )
        }
    }

    // Detects duplicate record IDs within and across partitions.
    const duplicateGroups = [...recordIdCounts.values()]
        .filter(count => count > 1)

    const duplicateExtraDocuments = duplicateGroups.reduce(
        (total, count) => total + count - 1,
        0
    )

    // Returns the combined regional integrity analysis.
    return {
        recordCount,
        duplicateIdGroups: duplicateGroups.length,
        duplicateExtraDocuments,
        missingRequiredFields,
        invalidRecords,
        recordIds: [...recordIdCounts.keys()],
        customerRecordCounts: [...customerRecordCounts.entries()]
            .map(([customerId, count]) => ({
                customerId,
                count
            }))
    }
}

// Retrieves unique registered customer IDs for cross-database
// integrity checks, excluding missing and null identifiers.
async function registeredCustomerIds(connection: Connection): Promise<unknown[]> {
    const db = connection.db
    if (!db || connection.readyState !== 1) throw new Error("Database unavailable")
    const rows = await db.collection("customers").aggregate<{ _id: unknown }>([
        { $match: { userID: { $exists: true, $ne: null } } },
        { $group: { _id: "$userID" } }
    ]).toArray()
    return rows.map(({ _id }) => _id)
}

// Type guard that identifies successfully fulfilled promises
// and enables type-safe access to their resolved values.
function isSuccess<T>(result: PromiseSettledResult<T>): result is PromiseFulfilledResult<T> {
    return result.status === "fulfilled"
}

// Fetches the database statistics (MongoDB Compass has a lot available)
adminRouter.get("/statistics", async (_req: Request, res: Response) => {
    const results = await Promise.all(getDatabaseSpecs().map(getDatabaseStatistics))
    return res.json({
        generatedAt: new Date().toISOString(),
        databases: results
    })
})

// Helper function for adminRouter.get("/replication")
// Generates a fallback response when replication status is unavailable.
function unavailableReplicationStatus() {
    return {
        availability: "unavailable",
        primaryAvailable: null,
        configuredMembers: null,
        healthyMembers: null,
        members: []
    }
}

// Helper function for adminRouter.get("/replication")
// Analyzes Replica Set status, calculates replication lag,
// maps member information and determines overall replication health.
function analyzeReplicationStatus(status: ReplicaSetStatus) {
    const members = status.members ?? []

    // Identify the current primary and its operation timestamp.
    const primary = members.find(
        member => replicaMemberState(member) === "PRIMARY"
    )

    const primaryOptime = primary ? operationDate(primary) : null
    const primaryTimestamp = primaryOptime
        ? Date.parse(primaryOptime)
        : null

    // Map replica members and calculate replication lag.
    const mappedMembers = members.map(member => {
        const splitIndex = member.name.lastIndexOf(":")
        const lastApplied = operationDate(member)
        const memberTimestamp = lastApplied
            ? Date.parse(lastApplied)
            : null

        return {
            hostname: splitIndex >= 0
                ? member.name.slice(0, splitIndex)
                : member.name,
            port: splitIndex >= 0
                ? Number(member.name.slice(splitIndex + 1)) || null
                : null,
            state: replicaMemberState(member),
            health: member.health,
            uptimeSeconds: member.uptime ?? null,
            lastAppliedOperation: lastApplied,
            replicationLagSeconds:
                primaryTimestamp !== null && memberTimestamp !== null
                    ? Math.max(0, (primaryTimestamp - memberTimestamp) / 1000)
                    : null
        }
    })

    // Determine overall Replica Set health.
    const healthyMembers = members.filter(
        member => member.health === 1
    ).length

    const primaryAvailable = primary !== undefined

    const allMembersOperational = members.every(member =>
        ["PRIMARY", "SECONDARY", "ARBITER"].includes(
            replicaMemberState(member)
        )
    )

    const availability = !primaryAvailable
        ? "unavailable"
        : healthyMembers === members.length && allMembersOperational
            ? "healthy"
            : "degraded"

    return {
        replicaSet: status.set ?? "unknown",
        configuredMembers: members.length,
        healthyMembers,
        primaryAvailable,
        availability,
        members: mappedMembers
    }
}

// aggregated replication health and member statistics.
adminRouter.get("/replication", async (_req: Request, res: Response) => {
    const connection = replicaMonitoring.ekarjala
    const db = connection.db

    if (!db || connection.readyState !== 1) {
        return res.status(503).json(unavailableReplicationStatus())
    }

    try {
        const status = await db.admin().command({
            replSetGetStatus: 1
        }) as ReplicaSetStatus

        return res.json(analyzeReplicationStatus(status))

    } catch (error) {
        console.error("Admin replication status failed:", error)

        return res.status(503).json(unavailableReplicationStatus())
    }
})

// Aggregates duplicate, count, missing-field, and invalid-record metrics across regions.
function analyzeRegionalIntegrity(
    hus: DatabaseAnalysis | null,
    ekarjala: DatabaseAnalysis | null
): RegionalIntegrity {
    const regionsAvailable = hus !== null && ekarjala !== null

    const duplicateAcrossCount = regionsAvailable
        ? [...new Set(hus.recordIds)].filter(id => new Set(ekarjala.recordIds).has(id)).length
        : null

    return {
        duplicateMedicalRecordIdsWithinDatabase: [
            {
                database: "husDB",
                duplicateIdGroups: hus?.duplicateIdGroups ?? null,
                duplicateExtraDocuments: hus?.duplicateExtraDocuments ?? null
            },
            {
                database: "eKarjalaDB",
                duplicateIdGroups: ekarjala?.duplicateIdGroups ?? null,
                duplicateExtraDocuments: ekarjala?.duplicateExtraDocuments ?? null
            }
        ],
        duplicateMedicalRecordIdsAcrossDatabases: regionsAvailable
            ? duplicateAcrossCount
            : null,
        duplicateMedicalRecordDocumentsWithinDatabases: regionsAvailable
            ? hus.duplicateExtraDocuments + ekarjala.duplicateExtraDocuments
            : null,
        medicalRecordsMissingRequiredFields: regionsAvailable
            ? hus.missingRequiredFields + ekarjala.missingRequiredFields
            : null,
        invalidMedicalRecords: regionsAvailable
            ? hus.invalidRecords + ekarjala.invalidRecords
            : null,
        totalUniqueMedicalRecords: regionsAvailable
            ? new Set([...hus.recordIds, ...ekarjala.recordIds]).size
            : null,
        totalMedicalRecordDocuments: regionsAvailable
            ? hus.recordCount + ekarjala.recordCount
            : null
    }
}

// Compares registered and regional customer identifiers and care-area relationships.
function analyzeCustomerIntegrity(
    registeredIds: unknown[] | null,
    hus: DatabaseAnalysis | null,
    ekarjala: DatabaseAnalysis | null
): CustomerIntegrity {
    const regionsAvailable = hus !== null && ekarjala !== null
    if (!regionsAvailable) {
        return {
            medicalRecordsReferencingNonexistentCustomers: null,
            customersWithRecordsInMultipleCareAreas: null,
            registeredCustomersWithoutMedicalRecords: null,
            totalUniqueCustomersWithMedicalRecords: null
        }
    }

    const customerCareAreas = new Map<unknown, Set<string>>()
    for (const [area, analysis] of [
        ["HUS", hus],
        ["EKarjala", ekarjala]
    ] as const) {
        for (const { customerId } of analysis.customerRecordCounts) {
            const areas = customerCareAreas.get(customerId) ?? new Set<string>()
            areas.add(area)
            customerCareAreas.set(customerId, areas)
        }
    }

    const allCustomerIds = new Set(customerCareAreas.keys())
    const registeredSet = registeredIds !== null ? new Set(registeredIds) : null
    const orphanCount = registeredSet
        ? [...hus.customerRecordCounts, ...ekarjala.customerRecordCounts].reduce(
            (total, { customerId, count }) =>
                total + (registeredSet.has(customerId) ? 0 : count),
            0
        )
        : null
    const registeredWithoutRecords = registeredIds !== null
        ? registeredIds.filter(customerId => !allCustomerIds.has(customerId)).length
        : null

    return {
        medicalRecordsReferencingNonexistentCustomers: orphanCount,
        customersWithRecordsInMultipleCareAreas:
            [...customerCareAreas.values()].filter(areas => areas.size > 1).length,
        registeredCustomersWithoutMedicalRecords: registeredWithoutRecords,
        totalUniqueCustomersWithMedicalRecords: allCustomerIds.size
    }
}

// Combines regional and customer integrity metrics with availability and explanatory notes.
function buildIntegrityResponse(
    regionalIntegrity: RegionalIntegrity,
    customerIntegrity: CustomerIntegrity,
    databaseAvailability: DatabaseAvailability
): IntegrityResponse {
    return {
        databaseAvailability,
        ...regionalIntegrity,
        ...customerIntegrity,
        notes: {
            replicaSetMembersCountedOnce: true,
            duplicateDefinition: "Duplicate IDs are repeated recordId values, not MongoDB replica copies.",
            multiCareAreaDefinition: "Reported as a count; receiving care in both regions is not treated as an integrity error.",
            missingAndInvalidMayOverlap: true
        }
    }
}

// Runs the integrity analyses concurrently and combines partial or unavailable results.
adminRouter.get("/integrity", async (_req: Request, res: Response) => {
    try {
        const [loginResult, husResult, eKarjalaResult] =
            await Promise.allSettled([
                registeredCustomerIds(databases.login),
                analyzeMedicalRecords(databases.medical, "HUS"),
                analyzeMedicalRecords(databases.medical, "eKarjala")
            ])

        const registeredIds = isSuccess(loginResult) ? loginResult.value : null
        const hus = isSuccess(husResult) ? husResult.value : null
        const ekarjala = isSuccess(eKarjalaResult) ? eKarjalaResult.value : null

        const regionalIntegrity = analyzeRegionalIntegrity(hus, ekarjala)
        const customerIntegrity = analyzeCustomerIntegrity(registeredIds, hus, ekarjala)

        return res.json(buildIntegrityResponse(
            regionalIntegrity,
            customerIntegrity,
            {
                loginDB: isSuccess(loginResult),
                husDB: isSuccess(husResult),
                eKarjalaDB: isSuccess(eKarjalaResult)
            }
        ))
    } catch (error) {
        console.error("Unexpected admin integrity analysis failure:", error)
        return res.status(500).json({
            message: "Unexpected error while calculating data integrity"
        })
    }
})

export default adminRouter
