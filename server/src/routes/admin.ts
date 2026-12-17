import { Request, Response, Router } from "express"
import mongoose, { Connection } from "mongoose"
import { databases } from "../server"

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

function getDatabaseSpecs(): DatabaseSpec[] {
    return [
        { name: "loginDB", careArea: "Customer registry", connection: databases.login, kind: "customers" },
        { name: "husDB", careArea: "HUS", connection: databases.hus, kind: "medicalRecords" },
        { name: "eKarjalaDB", careArea: "Etelä-Karjala", connection: databases.ekarjala, kind: "medicalRecords" }
    ]
}

function countFrom(result: Array<{ count?: number }>): number {
    return result[0]?.count ?? 0
}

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

function toIsoDate(value: unknown): string | null {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return value.toISOString()
    }
    if (typeof value === "string" && !Number.isNaN(Date.parse(value))) {
        return new Date(value).toISOString()
    }
    return null
}

function operationDate(member: {
    optimeDate?: Date | string
    optime?: { ts?: { getHighBits?: () => number } }
}): string | null {
    const date = toIsoDate(member.optimeDate)
    if (date) return date
    const seconds = member.optime?.ts?.getHighBits?.()
    return typeof seconds === "number" ? new Date(seconds * 1000).toISOString() : null
}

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

    return {
        date: results.some(result => result.status === "rejected")
            ? null
            : dates.sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null,
        unavailable: results.some(result => result.status === "rejected") || dates.length === 0
    }
}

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

async function getDatabaseStatistics(spec: DatabaseSpec) {
    const db = spec.connection.db
    if (!db || spec.connection.readyState !== 1) {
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

    try {
        const startedAt = Date.now()
        await db.command({ ping: 1 })
        const responseTimeMs = Date.now() - startedAt
        const [stats, collections] = await Promise.all([
            db.stats(),
            db.listCollections({}, { nameOnly: true }).toArray()
        ])

        const latestModification = await latestModificationForCollections(db, collections)
        let medicalRecordCount: number | null = null
        let uniqueCustomerCount: number | null = null
        let registeredCustomerCount: number | null = null
        let municipalityDistribution: Array<{ municipality: string; count: number }> | null = null
        let careAreaDistribution: Array<{ careArea: string; count: number }> | null = null
        let userCountByRole: Array<{ role: string; count: number | null }> | null = null
        let mostRecentDocumentModification: string | null = null
        if (spec.kind === "customers") {
            const customers = db.collection("customers")
            const staffDb = mongoose.connection.readyState === 1
                ? mongoose.connection.db ?? null
                : null
            const [registeredCount, userIds, adminCount, doctorCount, nurseCount] = await Promise.all([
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
            registeredCustomerCount = registeredCount
            uniqueCustomerCount = countFrom(userIds)
            const staffTotal = adminCount === null || doctorCount === null || nurseCount === null
                ? null
                : adminCount + doctorCount + nurseCount
            userCountByRole = [
                { role: "Customers", count: registeredCount },
                { role: "Staff", count: staffTotal },
                { role: "Admins", count: adminCount },
                { role: "Doctors", count: doctorCount },
                { role: "Nurses", count: nurseCount }
            ]
            mostRecentDocumentModification = latestModification.date
        } else {
            const records = db.collection("medicalrecords")
            const customerId = { $ifNull: ["$customerId", "$CustomerID"] }
            const municipality = { $ifNull: ["$municipality", "$Municipality"] }
            const [recordCount, uniqueCustomers, municipalities] = await Promise.all([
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
            medicalRecordCount = recordCount
            uniqueCustomerCount = countFrom(uniqueCustomers)
            municipalityDistribution = municipalities.map(({ _id, count }) => ({
                municipality: typeof _id === "string" ? _id : "Unknown",
                count
            }))
            careAreaDistribution = [{ careArea: spec.careArea, count: recordCount }]
            mostRecentDocumentModification = latestModification.date
        }

        return {
            name: spec.name,
            careArea: spec.careArea,
            connectionStatus: "available",
            collectionCount: collections.length,
            documentCount: stats.objects ?? null,
            medicalRecordCount,
            uniqueCustomerCount,
            registeredCustomerCount,
            dataSizeBytes: stats.dataSize ?? null,
            storageSizeBytes: stats.storageSize ?? null,
            indexSizeBytes: stats.indexSize ?? null,
            municipalityDistribution,
            careAreaDistribution,
            userCountByRole,
            mostRecentDocumentModification,
            responseTimeMs,
            unavailableMetrics: [
                ...(latestModification.unavailable ? ["mostRecentDocumentModification"] : []),
                ...(userCountByRole?.some(({ count }) => count === null) ? ["userCountByRole"] : [])
            ],
            notApplicableMetrics: spec.kind === "customers"
                ? ["medicalRecordCount", "municipalityDistribution", "careAreaDistribution"]
                : ["registeredCustomerCount", "userCountByRole"]
        }
    } catch (error) {
        console.error(`Admin statistics failed for ${spec.name}:`, error)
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
}

async function analyzeMedicalRecords(connection: Connection): Promise<DatabaseAnalysis> {
    const db = connection.db
    if (!db || connection.readyState !== 1) throw new Error("Database unavailable")
    const records = db.collection("medicalrecords")

    const value = (camelCase: string, pascalCase: string) => ({
        $ifNull: [`$${camelCase}`, `$${pascalCase}`]
    })
    const recordId = value("recordId", "RecordID")
    const customerId = value("customerId", "CustomerID")
    const date = value("date", "Date")
    const record = value("record", "Record")
    const recordedBy = value("recordedBy", "RecordedBy")
    const municipality = value("municipality", "Municipality")
    const details = value("details", "Details")
    const notes = value("notes", "Notes")
    const numericType = (expression: unknown) => ({
        $in: [{ $type: expression }, ["int", "long", "double", "decimal"]]
    })
    const stringType = (expression: unknown) => ({ $eq: [{ $type: expression }, "string"] })
    const isMissing = (expression: unknown) => ({
        $in: [{ $type: expression }, ["missing", "null"]]
    })
    const isPresent = (expression: unknown) => ({ $not: [isMissing(expression)] })
    const emptyString = (expression: unknown) => ({
        $and: [stringType(expression), { $eq: [expression, ""] }]
    })
    const missingRequiredExpression = {
        $or: [
            isMissing(customerId),
            isMissing(date),
            isMissing(record),
            isMissing(recordedBy),
            isMissing(municipality),
            emptyString(date),
            emptyString(record),
            emptyString(recordedBy),
            emptyString(municipality)
        ]
    }
    const invalidExpression = {
        $or: [
            { $not: [numericType(customerId)] },
            { $and: [isPresent(recordId), { $not: [numericType(recordId)] }] },
            { $not: [stringType(date)] },
            { $not: [stringType(record)] },
            { $not: [stringType(recordedBy)] },
            { $not: [stringType(municipality)] },
            { $and: [isPresent(details), { $not: [stringType(details)] }] },
            { $and: [isPresent(notes), { $not: [stringType(notes)] }] }
        ]
    }

    const [
        recordCount,
        duplicateGroups,
        duplicateExtras,
        missingRequired,
        invalid,
        recordIdGroups,
        customerRecordCounts
    ] = await Promise.all([
        records.countDocuments(),
        records.aggregate<{ _id: null; count: number }>([
            { $match: { $expr: { $ne: [recordId, null] } } },
            { $group: { _id: recordId, count: { $sum: 1 } } },
            { $match: { count: { $gt: 1 } } },
            { $count: "count" }
        ]).toArray(),
        records.aggregate<{ _id: null; count: number }>([
            { $match: { $expr: { $ne: [recordId, null] } } },
            { $group: { _id: recordId, count: { $sum: 1 } } },
            { $match: { count: { $gt: 1 } } },
            { $group: { _id: null, count: { $sum: { $subtract: ["$count", 1] } } } }
        ]).toArray(),
        records.aggregate<{ count: number }>([
            { $match: { $expr: missingRequiredExpression } },
            { $count: "count" }
        ]).toArray(),
        records.aggregate<{ count: number }>([
            { $match: { $expr: invalidExpression } },
            { $count: "count" }
        ]).toArray(),
        records.aggregate<{ _id: unknown }>([
            { $match: { $expr: { $ne: [recordId, null] } } },
            { $group: { _id: recordId } }
        ]).toArray(),
        records.aggregate<{ _id: unknown; count: number }>([
            { $match: { $expr: { $ne: [customerId, null] } } },
            { $group: { _id: customerId, count: { $sum: 1 } } }
        ]).toArray()
    ])

    return {
        recordCount,
        duplicateIdGroups: countFrom(duplicateGroups),
        duplicateExtraDocuments: countFrom(duplicateExtras),
        missingRequiredFields: countFrom(missingRequired),
        invalidRecords: countFrom(invalid),
        recordIds: recordIdGroups.map(({ _id }) => _id),
        customerRecordCounts: customerRecordCounts.map(({ _id, count }) => ({ customerId: _id, count }))
    }
}

async function registeredCustomerIds(connection: Connection): Promise<unknown[]> {
    const db = connection.db
    if (!db || connection.readyState !== 1) throw new Error("Database unavailable")
    const rows = await db.collection("customers").aggregate<{ _id: unknown }>([
        { $match: { userID: { $exists: true, $ne: null } } },
        { $group: { _id: "$userID" } }
    ]).toArray()
    return rows.map(({ _id }) => _id)
}

function isSuccess<T>(result: PromiseSettledResult<T>): result is PromiseFulfilledResult<T> {
    return result.status === "fulfilled"
}

adminRouter.get("/statistics", async (_req: Request, res: Response) => {
    const results = await Promise.all(getDatabaseSpecs().map(getDatabaseStatistics))
    return res.json({
        generatedAt: new Date().toISOString(),
        databases: results
    })
})

adminRouter.get("/replication", async (_req: Request, res: Response) => {
    const db = databases.ekarjala.db
    if (!db || databases.ekarjala.readyState !== 1) {
        return res.status(503).json({
            availability: "unavailable",
            primaryAvailable: false,
            configuredMembers: null,
            healthyMembers: null,
            members: []
        })
    }

    try {
        const status = await db.admin().command({ replSetGetStatus: 1 }) as {
            set?: string
            members?: Array<{
                name: string
                state?: number
                stateStr?: string
                health: number
                uptime?: number
                optimeDate?: Date | string
                optime?: { ts?: { getHighBits?: () => number } }
            }>
        }
        const members = status.members ?? []
        const primary = members.find(member => replicaMemberState(member) === "PRIMARY")
        const primaryOptime = primary ? operationDate(primary) : null
        const primaryTimestamp = primaryOptime ? Date.parse(primaryOptime) : null
        const mappedMembers = members.map(member => {
            const splitIndex = member.name.lastIndexOf(":")
            const lastApplied = operationDate(member)
            const memberTimestamp = lastApplied ? Date.parse(lastApplied) : null
            return {
                hostname: splitIndex >= 0 ? member.name.slice(0, splitIndex) : member.name,
                port: splitIndex >= 0 ? Number(member.name.slice(splitIndex + 1)) || null : null,
                state: replicaMemberState(member),
                health: member.health,
                uptimeSeconds: member.uptime ?? null,
                lastAppliedOperation: lastApplied,
                replicationLagSeconds: primaryTimestamp !== null && memberTimestamp !== null
                    ? Math.max(0, (primaryTimestamp - memberTimestamp) / 1000)
                    : null
            }
        })
        const healthyMembers = members.filter(member => member.health === 1).length
        const primaryAvailable = primary !== undefined
        const allMembersOperational = members.every(member => (
            ["PRIMARY", "SECONDARY", "ARBITER"].includes(replicaMemberState(member))
        ))

        return res.json({
            replicaSet: status.set ?? "unknown",
            configuredMembers: members.length,
            healthyMembers,
            primaryAvailable,
            availability: !primaryAvailable
                ? "unavailable"
                : healthyMembers === members.length && allMembersOperational
                    ? "healthy"
                    : "degraded",
            members: mappedMembers
        })
    } catch (error) {
        console.error("Admin replication status failed:", error)
        return res.status(503).json({
            availability: "unavailable",
            primaryAvailable: false,
            configuredMembers: null,
            healthyMembers: null,
            members: []
        })
    }
})

adminRouter.get("/integrity", async (_req: Request, res: Response) => {
    const [loginResult, husResult, eKarjalaResult] = await Promise.allSettled([
        registeredCustomerIds(databases.login),
        analyzeMedicalRecords(databases.hus),
        analyzeMedicalRecords(databases.ekarjala)
    ])
    const available = {
        loginDB: isSuccess(loginResult),
        husDB: isSuccess(husResult),
        eKarjalaDB: isSuccess(eKarjalaResult)
    }
    const registeredIds = isSuccess(loginResult) ? loginResult.value : null
    const bothRegionsAvailable = isSuccess(husResult) && isSuccess(eKarjalaResult)
    const allDatabasesAvailable = bothRegionsAvailable && isSuccess(loginResult)
    const crossDatabaseDuplicateIds = bothRegionsAvailable
        ? (() => {
            const husIds = new Set(husResult.value.recordIds)
            const eKarjalaIds = new Set(eKarjalaResult.value.recordIds)
            return [...husIds].filter(id => eKarjalaIds.has(id)).length
        })()
        : null
    const allRecordIds = new Set([
        ...(isSuccess(husResult) ? husResult.value.recordIds : []),
        ...(isSuccess(eKarjalaResult) ? eKarjalaResult.value.recordIds : [])
    ])
    const customerCareAreas = new Map<unknown, Set<string>>()
    const recordsByCustomer = new Map<unknown, number>()

    for (const [area, result] of [["HUS", husResult], ["EKarjala", eKarjalaResult]] as const) {
        if (!isSuccess(result)) continue
        for (const { customerId, count } of result.value.customerRecordCounts) {
            recordsByCustomer.set(customerId, (recordsByCustomer.get(customerId) ?? 0) + count)
            if (!customerCareAreas.has(customerId)) customerCareAreas.set(customerId, new Set())
            customerCareAreas.get(customerId)?.add(area)
        }
    }

    let orphanMedicalRecordCount: number | null = null
    let registeredCustomersWithoutMedicalRecords: number | null = null
    if (allDatabasesAvailable && registeredIds) {
        const registeredSet = new Set(registeredIds)
        orphanMedicalRecordCount = [husResult.value, eKarjalaResult.value].reduce((total, result) => (
            total + result.customerRecordCounts.reduce((orphanCount, entry) => (
                orphanCount + (registeredSet.has(entry.customerId) ? 0 : entry.count)
            ), 0)
        ), 0)
        registeredCustomersWithoutMedicalRecords = registeredSet.size
            - [...recordsByCustomer.keys()].filter(id => registeredSet.has(id)).length
    }

    const duplicateIdsWithinDatabase = [
        { database: "husDB", duplicateIdGroups: isSuccess(husResult) ? husResult.value.duplicateIdGroups : null, duplicateExtraDocuments: isSuccess(husResult) ? husResult.value.duplicateExtraDocuments : null },
        { database: "eKarjalaDB", duplicateIdGroups: isSuccess(eKarjalaResult) ? eKarjalaResult.value.duplicateIdGroups : null, duplicateExtraDocuments: isSuccess(eKarjalaResult) ? eKarjalaResult.value.duplicateExtraDocuments : null }
    ]

    const regional = [
        ...(isSuccess(husResult) ? [husResult.value] : []),
        ...(isSuccess(eKarjalaResult) ? [eKarjalaResult.value] : [])
    ]
    const totalRecordCount = regional.reduce((total, result) => total + result.recordCount, 0)
    const totalDuplicateExtras = regional.reduce((total, result) => total + result.duplicateExtraDocuments, 0)

    return res.json({
        databaseAvailability: available,
        duplicateMedicalRecordIdsWithinDatabase: duplicateIdsWithinDatabase,
        duplicateMedicalRecordIdsAcrossDatabases: crossDatabaseDuplicateIds,
        duplicateMedicalRecordDocumentsWithinDatabases: isSuccess(husResult) && isSuccess(eKarjalaResult)
            ? totalDuplicateExtras
            : null,
        medicalRecordsReferencingNonexistentCustomers: orphanMedicalRecordCount,
        customersWithRecordsInMultipleCareAreas: bothRegionsAvailable
            ? [...customerCareAreas.values()].filter(areas => areas.size > 1).length
            : null,
        registeredCustomersWithoutMedicalRecords,
        medicalRecordsMissingRequiredFields: bothRegionsAvailable
            ? regional.reduce((total, result) => total + result.missingRequiredFields, 0)
            : null,
        invalidMedicalRecords: bothRegionsAvailable
            ? regional.reduce((total, result) => total + result.invalidRecords, 0)
            : null,
        totalUniqueMedicalRecords: bothRegionsAvailable
            ? allRecordIds.size
            : null,
        totalUniqueCustomersWithMedicalRecords: bothRegionsAvailable
            ? new Set(regional.flatMap(result => result.customerRecordCounts.map(entry => entry.customerId))).size
            : null,
        totalMedicalRecordDocuments: bothRegionsAvailable ? totalRecordCount : null,
        notes: {
            replicaSetMembersCountedOnce: true,
            duplicateDefinition: "Duplicate IDs are repeated recordId values, not MongoDB replica copies.",
            multiCareAreaDefinition: "Reported as a count; receiving care in both regions is not treated as an integrity error.",
            missingAndInvalidMayOverlap: true
        }
    })
})

export default adminRouter
