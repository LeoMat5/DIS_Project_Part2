const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const DATA_DIR = path.resolve(__dirname, "../../data");
const DATABASES = {
    login: "mongodb://127.0.0.1:27017/loginDB",
    medical: "mongodb://localhost:27025/medicalDB"
};

function readCsv(filename) {
    const { parse } = require("csv-parse/sync");
    return parse(fs.readFileSync(path.join(DATA_DIR, filename), "utf8"), {
        columns: true,
        delimiter: ";",
        skip_empty_lines: true,
        bom: true,
        trim: true
    });
}

function positiveId(value, field) {
    const text = String(value ?? "").trim();
    const id = Number(text);
    if (!/^\d+$/.test(text) || !Number.isSafeInteger(id) || id < 1) {
        throw new Error("Missing or invalid " + field);
    }
    return id;
}

function required(row, field) {
    if (typeof row[field] !== "string" || !row[field].trim()) {
        throw new Error("Missing required CSV field: " + field);
    }
    return row[field].trim();
}

// Parse the CSV format d.m.yyyy as a date in UTC.
function csvDate(value, field) {
    const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value ?? "");
    if (!match) throw new Error("Invalid date format in " + field);
    const [, d, m, y] = match.map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
        throw new Error("Invalid calendar date in " + field);
    }
    return date;
}

function updatedDate(value, seedTime) {
    if (!value) return seedTime;
    if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(value)) {
        return csvDate(value, "UpdatedAt");
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error("Invalid UpdatedAt");
    return date;
}

function mapCustomer(row, seedTime) {
    const role = required(row, "accessRole").toLowerCase();
    if (role !== "customer") throw new Error("Unexpected role in customers CSV");
    return {
        userID: positiveId(row.userID, "userID"),
        fullName: required(row, "fullName"),
        address: required(row, "address"),
        dateOfBirth: csvDate(row.dateOfBirth, "dateOfBirth"),
        bankNumber: required(row, "bankNumber"),
        // Hash this before any database operation.
        password: required(row, "password"),
        accessRole: role,
        createdAt: seedTime,
        updatedAt: seedTime
    };
}

function mapMedicalRecord(row, careArea, seedTime) {
    return {
        recordId: positiveId(row.RecordID, "RecordID"),
        customerId: positiveId(row.CustomerID, "CustomerID"),
        date: csvDate(row.Date, "Date"),
        record: required(row, "Record"),
        recordedBy: required(row, "RecordedBy"),
        municipality: required(row, "Municipality"),
        careArea,
        details: required(row, "Details"),
        notes: row.Notes || "",
        createdAt: seedTime,
        updatedAt: updatedDate(row.UpdatedAt, seedTime)
    };
}

function mapPrescription(row, careArea, seedTime) {
    const data = {
        customerId: positiveId(row.CustomerID, "CustomerID"),
        date: csvDate(row.Date, "Date"),
        medicine: required(row, "Medicine"),
        recordedBy: required(row, "RecordedBy"),
        careArea,
        municipality: row.Municipality || "",
        details: required(row, "details")
    };

    const prescriptionId = crypto
        .createHash("sha256")
        .update(JSON.stringify(data))
        .digest("hex");

    return {
        prescriptionId,
        ...data,
        notes: row.Notes || "",
        createdAt: seedTime,
        updatedAt: seedTime
    };
}

async function seedPrescriptions(connection, documents) {
    if (!documents.length) return;
    const collection = connection.db.collection("prescriptions");
    const operations = documents.map(document => {
        const { notes, ...insert } = document;
        return {
            updateOne: {
                filter: { prescriptionId: document.prescriptionId },
                update: {
                    $setOnInsert: insert,
                    $set: { notes }
                },
                upsert: true
            }
        };
    });

    const result = await collection.bulkWrite(operations);
    console.log(
        connection.name + ".prescriptions: "
        + result.upsertedCount + " inserted, "
        + result.modifiedCount + " updated"
    );
}

function mapServiceHistory(row, careArea, seedTime) {
    return {
        ServiceID: positiveId(row.ServiceID, "ServiceID"),
        CustomerID: positiveId(row.CustomerID, "CustomerID"),
        Date: csvDate(row.Date, "Date"),
        Record: required(row, "Record"),
        RecordedBy: required(row, "RecordedBy"),
        Municipality: required(row, "Municipality"),
        CareArea: careArea,
        Details: row.Details || "",
        Notes: row.Notes || "",
        CreatedAt: seedTime,
        UpdatedAt: seedTime
    };
}

function mapServiceRequest(row, careArea, seedTime) {
    const status = required(row, "Status");
    if (!["Pending", "Approved", "Completed", "Rejected"].includes(status)) {
        throw new Error("Invalid service request status: " + status);
    }

    return {
        RequestID: positiveId(row.RequestID, "RequestID"),
        CustomerID: positiveId(row.CustomerID, "CustomerID"),
        Date: csvDate(row.Date, "Date"),
        Service: required(row, "Service"),
        Municipality: required(row, "Municipality"),
        Status: status,
        CareArea: careArea,
        Details: row.Details || "",
        CreatedAt: seedTime,
        UpdatedAt: seedTime
    };
}

function uniqueIds(rows, field, label) {
    const ids = new Set(rows.map(row => row[field]));
    if (ids.size !== rows.length) throw new Error("Duplicate " + field + " in " + label);
    return ids;
}

function buildSeedPlan(
    customerRows,
    ekarjalaRows,
    husRows,
    prescriptionRows = [],
    serviceHistoryRows = [],
    serviceRequestRows = []
) {
    const now = new Date();
    const customers = customerRows.map(row => mapCustomer(row, now));
    const ekarjala = ekarjalaRows.map(row => mapMedicalRecord(row, "eKarjala", now));
    const hus = husRows.map(row => mapMedicalRecord(row, "HUS", now));
    const customerIds = uniqueIds(customers, "userID", "customers");
    uniqueIds([...ekarjala, ...hus], "recordId", "medical records");

    for (const record of [...ekarjala, ...hus]) {
        if (!customerIds.has(record.customerId)) {
            throw new Error("Medical record refers to a missing customer: recordId " + record.recordId);
        }
    }

    // These are demo routing rules derived from the two regional CSVs,
    // not an official or exhaustive list of Finnish care areas.
    const ekarjalaCustomerIds = new Set(
        ekarjala.map(record => record.customerId)
    );

    const husCustomerIds = new Set(
        hus.map(record => record.customerId)
    );

    const prescriptions = {
        ekarjala: [],
        hus: []
    };

    const skipped = {
        unknownCustomer: 0,
        unknownArea: 0,
        ambiguousArea: 0
    };

    for (const row of prescriptionRows) {
        const id = positiveId(row.CustomerID, "CustomerID");

        if (!customerIds.has(id)) {
            skipped.unknownCustomer++;
            continue;
        }

        const explicitCareArea = row.CareArea?.trim();
        if (explicitCareArea === "eKarjala" || explicitCareArea === "HUS") {
            const target = explicitCareArea === "eKarjala"
                ? prescriptions.ekarjala
                : prescriptions.hus;
            target.push(mapPrescription(row, explicitCareArea, now));
            continue;
        }

        const inEKarjala = ekarjalaCustomerIds.has(id);
        const inHUS = husCustomerIds.has(id);

        if (inEKarjala && inHUS) {
            skipped.ambiguousArea++;
            continue;
        }

        if (inEKarjala) {
            prescriptions.ekarjala.push(
                mapPrescription(row, "eKarjala", now)
            );
        } else if (inHUS) {
            prescriptions.hus.push(
                mapPrescription(row, "HUS", now)
            );
        } else {
            skipped.unknownArea++;
        }
    }

    uniqueIds([...prescriptions.ekarjala, ...prescriptions.hus], "prescriptionId", "eligible prescriptions");

    const serviceHistory = {
        ekarjala: [],
        hus: []
    };
    for (const row of serviceHistoryRows) {
        const careArea = required(row, "CareArea");
        if (careArea === "eKarjala") {
            serviceHistory.ekarjala.push(mapServiceHistory(row, "eKarjala", now));
        } else if (careArea === "HUS") {
            serviceHistory.hus.push(mapServiceHistory(row, "HUS", now));
        } else {
            throw new Error("Invalid service history care area: " + careArea);
        }
    }

    const serviceRequests = {
        ekarjala: [],
        hus: []
    };
    for (const row of serviceRequestRows) {
        const careArea = required(row, "CareArea");
        if (careArea === "eKarjala") {
            serviceRequests.ekarjala.push(mapServiceRequest(row, "eKarjala", now));
        } else if (careArea === "HUS") {
            serviceRequests.hus.push(mapServiceRequest(row, "HUS", now));
        } else {
            throw new Error("Invalid service request care area: " + careArea);
        }
    }

    for (const record of [
        ...serviceHistory.ekarjala,
        ...serviceHistory.hus,
        ...serviceRequests.ekarjala,
        ...serviceRequests.hus
    ]) {
        if (!customerIds.has(record.CustomerID)) {
            throw new Error("Service data refers to a missing customer: " + record.CustomerID);
        }
    }

    uniqueIds([...serviceHistory.ekarjala, ...serviceHistory.hus], "ServiceID", "service history");
    uniqueIds([...serviceRequests.ekarjala, ...serviceRequests.hus], "RequestID", "service requests");

    return {
        customers,
        ekarjala,
        hus,
        prescriptions,
        serviceHistory,
        serviceRequests,
        skipped
    };
}

// Show the actual target partitions and counts without exposing patient information.
function printSummary(plan, partitions = buildMedicalPartitions(plan)) {
    console.table([
        { database: "loginDB", collection: "customers", eligible: plan.customers.length },
        {
            database: "medicalDB",
            collection: "prescriptions",
            eligible: plan.prescriptions.ekarjala.length + plan.prescriptions.hus.length,
            HUS: plan.prescriptions.hus.length,
            eKarjala: plan.prescriptions.ekarjala.length
        },
        {
            database: "medicalDB",
            collection: "husServiceHistory",
            eligible: plan.serviceHistory.hus.length
        },
        {
            database: "medicalDB",
            collection: "eKarjalaServiceHistory",
            eligible: plan.serviceHistory.ekarjala.length
        },
        {
            database: "medicalDB",
            collection: "husServiceRequests",
            eligible: plan.serviceRequests.hus.length
        },
        {
            database: "medicalDB",
            collection: "eKarjalaServiceRequests",
            eligible: plan.serviceRequests.ekarjala.length
        },
        ...[...partitions.entries()].sort(([a], [b]) => a.localeCompare(b))
            .map(([collection, records]) => ({
                database: "medicalDB",
                collection,
                eligible: records.length,
                HUS: records.filter(record => record.careArea === "HUS").length,
                eKarjala: records.filter(record => record.careArea === "eKarjala").length
            }))
    ]);
    console.log("Medical record partitions:", partitions.size);
    console.log("Medical records:", plan.ekarjala.length + plan.hus.length);
}

async function insertMissing(connection, collectionName, key, documents, prepare = async doc => doc) {
    if (!documents.length) return;
    const collection = connection.db.collection(collectionName);
    // Skip existing matching keys (including passwords/clinical edits).
    const existing = new Set((await collection.find(
        { [key]: { $in: documents.map(doc => doc[key]) } },
        { projection: { [key]: 1, _id: 0 } }
    ).toArray()).map(doc => doc[key]));

    const operations = [];
    for (const doc of documents) {
        if (existing.has(doc[key])) continue;
        const prepared = await prepare(doc);
        operations.push({
            updateOne: {
                filter: { [key]: doc[key] },
                update: { $setOnInsert: prepared },
                upsert: true
            }
        });
    }

    if (!operations.length) {
        console.log(connection.name + "." + collectionName + ": no new records");
        return;
    }

    const result = await collection.bulkWrite(operations);
    console.log(connection.name + "." + collectionName + ": " + result.upsertedCount + " inserted");
}

async function withDatabase(uri, callback) {
    const mongoose = require("mongoose");
    const connection = mongoose.createConnection(uri, { family: 4, serverSelectionTimeoutMS: 10000 });
    try {
        await connection.asPromise();
        await callback(connection);
    } finally {
        await connection.close();
    }
}

// Determine the patient's age group at the time of the record.
function getAgeGroup(dateOfBirth, recordDate) {
    let age = recordDate.getUTCFullYear()
        - dateOfBirth.getUTCFullYear();

    const monthDifference = recordDate.getUTCMonth()
        - dateOfBirth.getUTCMonth();

    if (
        monthDifference < 0 ||
        (
            monthDifference === 0 &&
            recordDate.getUTCDate() < dateOfBirth.getUTCDate()
        )
    ) {
        age--;
    }

    if (age < 0) {
        throw new Error("Medical record predates customer birth");
    }

    return age < 18 ? "minor" : "adult";
}

// Determine the year and month of the medical record.
function getRecordMonth(date) {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1)
        .padStart(2, "0");

    return `${year}_${month}`;
}

// Generate the target partition name.
function getPartitionName(dateOfBirth, recordDate) {
    const ageGroup = getAgeGroup(dateOfBirth, recordDate);
    const month = getRecordMonth(recordDate);

    return `medicalrecords_${ageGroup}_${month}`;
}

// Group medical records into their corresponding partitions.
function buildMedicalPartitions(plan) {
    const customers = new Map(
        plan.customers.map(customer => [
            customer.userID,
            customer
        ])
    );

    const partitions = new Map();

    for (const record of [...plan.ekarjala, ...plan.hus]) {
        const customer = customers.get(record.customerId);

        if (!customer) {
            throw new Error("Customer not found");
        }

        const name = getPartitionName(
            customer.dateOfBirth,
            record.date
        );

        if (!partitions.has(name)) {
            partitions.set(name, []);
        }

        partitions.get(name).push(record);
    }

    return partitions;
}

// Configure zone sharding for a medical record partition.
async function configurePartition(connection, collectionName) {
    const { MinKey, MaxKey } = require("mongoose").mongo;
    const admin = connection.db.admin();
    const namespace = `${connection.name}.${collectionName}`;

    const zones = [
        { careArea: "HUS", zone: "HUS" },
        { careArea: "eKarjala", zone: "EKARJALA" }
    ];

    for (const { careArea, zone } of zones) {
        await admin.command({
            updateZoneKeyRange: namespace,
            min: { careArea, recordId: new MinKey() },
            max: { careArea, recordId: new MaxKey() },
            zone
        });
    }

    await admin.command({
        shardCollection: namespace,
        key: { careArea: 1, recordId: 1 }
    });
}

// Configure a regional service collection for zone sharding.
async function configureRegionalCollection(
    connection,
    collectionName,
    careArea,
    shardKey
) {
    const { MinKey, MaxKey } = require("mongoose").mongo;
    const admin = connection.db.admin();
    const namespace = `${connection.name}.${collectionName}`;

    await connection.db.collection(collectionName).createIndex(
        { [shardKey]: 1 },
        { unique: true }
    );

    await admin.command({
        shardCollection: namespace,
        key: { [shardKey]: 1 }
    });

    await admin.command({
        updateZoneKeyRange: namespace,
        min: { [shardKey]: new MinKey() },
        max: { [shardKey]: new MaxKey() },
        zone: careArea === "HUS" ? "HUS" : "EKARJALA"
    });
}

// Make sure all healthcare writes go through the sharded cluster router.
async function assertMongos(connection) {
    const hello = await connection.db.admin().command({ hello: 1 });
    if (hello.msg !== "isdbgrid") {
        throw new Error("medicalDB must be accessed through mongos");
    }
}

// Configure each partition before writing and insert only missing records.
async function seedMedicalPartitions(connection, partitions) {
    for (const [collectionName, records] of [...partitions.entries()]
        .sort(([a], [b]) => a.localeCompare(b))) {
        await configurePartition(connection, collectionName);

        const operations = records.map(record => ({
            updateOne: {
                filter: {
                    careArea: record.careArea,
                    recordId: record.recordId
                },
                update: { $setOnInsert: record },
                upsert: true
            }
        }));

        const result = await connection.db.collection(collectionName).bulkWrite(operations);
        console.log(`${connection.name}.${collectionName}: ${result.upsertedCount} inserted`);
    }
}

async function main() {
    // Support both the actual uploaded name and the original project filename.
    const customerFile = fs.existsSync(path.join(DATA_DIR, "customers.csv"))
        ? "customers.csv" : "customers(1).csv";

    const plan = buildSeedPlan(
        readCsv(customerFile),
        readCsv("eKarjalaMedicalRecords.csv"),
        readCsv("husMedicalRecords.csv"),
        readCsv("prescriptions.csv"),
        readCsv("serviceHistory.csv"),
        readCsv("serviceRequests.csv")
    );
    const partitions = buildMedicalPartitions(plan);
    printSummary(plan, partitions);

    console.log("Scope: customers, medical records, prescriptions, service history and service requests.");

    if (process.argv.includes("--check")) {
        console.log("Check only: no database writes.");
        return;
    }

    // Verify the mongos connection before making any database writes.
    await withDatabase(DATABASES.medical, async medicalConnection => {
        await assertMongos(medicalConnection);

        const bcrypt = require("bcrypt");
        await withDatabase(DATABASES.login, async connection => {
            await insertMissing(connection, "customers", "userID", plan.customers, async customer => ({
                ...customer,
                password: await bcrypt.hash(customer.password, 12)
            }));
        });

        await seedPrescriptions(
            medicalConnection,
            [...plan.prescriptions.ekarjala, ...plan.prescriptions.hus]
        );
        await configureRegionalCollection(
            medicalConnection,
            "husServiceHistory",
            "HUS",
            "ServiceID"
        );
        await configureRegionalCollection(
            medicalConnection,
            "eKarjalaServiceHistory",
            "eKarjala",
            "ServiceID"
        );
        await configureRegionalCollection(
            medicalConnection,
            "husServiceRequests",
            "HUS",
            "RequestID"
        );
        await configureRegionalCollection(
            medicalConnection,
            "eKarjalaServiceRequests",
            "eKarjala",
            "RequestID"
        );
        await insertMissing(
            medicalConnection,
            "husServiceHistory",
            "ServiceID",
            plan.serviceHistory.hus
        );
        await insertMissing(
            medicalConnection,
            "eKarjalaServiceHistory",
            "ServiceID",
            plan.serviceHistory.ekarjala
        );
        await insertMissing(
            medicalConnection,
            "husServiceRequests",
            "RequestID",
            plan.serviceRequests.hus
        );
        await insertMissing(
            medicalConnection,
            "eKarjalaServiceRequests",
            "RequestID",
            plan.serviceRequests.ekarjala
        );

        await seedMedicalPartitions(medicalConnection, partitions);
    });

    console.log("Seeding complete. Regional placement and replication are handled by MongoDB.");
}

if (require.main === module) {
    main().catch(error => {
        // Avoid dumping full documents/passwords from database errors.
        console.error("Seeding failed:", error.name, error.code || error.message?.split("\n")[0]?.slice(0, 180));
        process.exitCode = 1;
    });
}

module.exports = {
    buildSeedPlan,
    printSummary,
    getAgeGroup,
    getRecordMonth,
    getPartitionName,
    buildMedicalPartitions,
    configurePartition,
    configureRegionalCollection,
    seedMedicalPartitions
};
