const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const DATA_DIR = path.resolve(__dirname, "../../data");
const DATABASES = {
    login: "mongodb://127.0.0.1:27017/loginDB",
    ekarjala: "mongodb://localhost:27019,localhost:27020,localhost:27021/eKarjalaDB?replicaSet=ekarjalaRS",
    hus: "mongodb://127.0.0.1:27018/husDB"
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
        createdAt: seedTime,
        updatedAt: seedTime
    };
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
    prescriptionRows,
    serviceHistoryRows,
    serviceRequestRows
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
                mapPrescription(row, "EKarjala", now)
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

function printSummary(plan) {
    console.table([
        { database: "loginDB", collection: "customers", eligible: plan.customers.length },
        { database: "eKarjalaDB", collection: "medicalrecords", eligible: plan.ekarjala.length },
        { database: "husDB", collection: "medicalrecords", eligible: plan.hus.length },
        { database: "eKarjalaDB", collection: "prescriptions", eligible: plan.prescriptions.ekarjala.length },
        { database: "husDB", collection: "prescriptions", eligible: plan.prescriptions.hus.length },
        { database: "eKarjalaDB", collection: "eKarjalaServiceHistory", eligible: plan.serviceHistory.ekarjala.length },
        { database: "husDB", collection: "husServiceHistory", eligible: plan.serviceHistory.hus.length },
        { database: "eKarjalaDB", collection: "eKarjalaServiceRequests", eligible: plan.serviceRequests.ekarjala.length },
        { database: "husDB", collection: "husServiceRequests", eligible: plan.serviceRequests.hus.length }
    ]);
    console.log("Skipped prescriptions (still in source CSV):", plan.skipped);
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
    printSummary(plan);

    if (process.argv.includes("--check")) {
        console.log("Check only: no database writes.");
        return;
    }

    const bcrypt = require("bcrypt");
    await withDatabase(DATABASES.login, async connection => {
        await insertMissing(connection, "customers", "userID", plan.customers, async customer => ({
            ...customer,
            password: await bcrypt.hash(customer.password, 12)
        }));
    });

    await withDatabase(DATABASES.ekarjala, async connection => {
        await insertMissing(connection, "medicalrecords", "recordId", plan.ekarjala);
        await insertMissing(connection, "prescriptions", "prescriptionId", plan.prescriptions.ekarjala);
        await insertMissing(connection, "eKarjalaServiceHistory", "ServiceID", plan.serviceHistory.ekarjala);
        await insertMissing(connection, "eKarjalaServiceRequests", "RequestID", plan.serviceRequests.ekarjala);
    });

    await withDatabase(DATABASES.hus, async connection => {
        await insertMissing(connection, "medicalrecords", "recordId", plan.hus);
        await insertMissing(connection, "prescriptions", "prescriptionId", plan.prescriptions.hus);
        await insertMissing(connection, "husServiceHistory", "ServiceID", plan.serviceHistory.hus);
        await insertMissing(connection, "husServiceRequests", "RequestID", plan.serviceRequests.hus);
    });

    console.log("Seeding complete. Replica Set replication is handled by MongoDB.");
}

if (require.main === module) {
    main().catch(error => {
        // Avoid dumping full documents/passwords from database errors.
        console.error("Seeding failed:", error.name, error.code || error.message?.split("\n")[0]?.slice(0, 180));
        process.exitCode = 1;
    });
}

module.exports = { buildSeedPlan, printSummary };
