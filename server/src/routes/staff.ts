import { Request, Response, Router } from "express"
import { Staff, IStaff } from "../models/staff"
import { CustomRequest } from "../middleware/validators/authenticate";
import { Customer } from "../models/customer";
import { databases } from "../server";
import { configurePartition, getMedicalRecordPartitions, getPartitionName } from "../utility/partitioning";
import { getMedicalRecordModel } from "../models/medicalRecord";
import { Types } from "mongoose";
import { isMedicalRecordPartition } from "../utility/partitioning";
import { updateMedicalRecordNotes } from "../services/medicalRecordService";

const staffRouter: Router = Router()

// Retrieves the authenticated staff member's profile.
staffRouter.get("/", async (req: CustomRequest, res: Response) => {
    try {
        const staff = await Staff.findById(req.user!.userId).select("_id fullName role speciality municipality careArea");

        if (!staff) {
            return res.status(404).json({ message: "Staff member not found." });
        }
        return res.json({ staff });

    } catch (error) {
        console.error("Error fetching staff profile:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
});

// Retrieves basic patient information from the customer registry.
staffRouter.get("/patients", async (req: CustomRequest, res: Response) => {
    try {
        const patients = await Customer.find().select("_id userID fullName address");

        return res.json({ patients });

    } catch (error) {
        console.error("Error fetching patients:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
});

// Retrieves a patient's medical history across partitions within the selected healthcare region.
staffRouter.get("/patients/:customerId/medicalHistory", async (req: CustomRequest, res: Response) => {
    try {
        const customerId = Number(req.params.customerId);
        const careArea = req.query.careArea;

        if (!Number.isSafeInteger(customerId) || customerId < 1) {
            return res.status(400).json({ message: "Invalid customer ID." });
        }

        if (careArea !== "hus" && careArea !== "eKarjala") {
            return res.status(400).json({ message: "Invalid care area." });
        }

        const customer = await Customer.findOne({ userID: customerId });
        if (!customer) {
            return res.status(404).json({ message: "Patient not found." });
        }

        const connection = databases.medical;
        const db = connection.db;

        if (connection.readyState !== 1 || !db) {
            return res.status(503).json({ message: "Medical database unavailable." });
        }

        // Maps the requested healthcare region to its database representation.
        const databaseCareArea = careArea === "hus" ? "HUS" : "eKarjala";

        // Identifies all age-based and monthly medical record partitions.
        const partitions = await db.listCollections(
            {
                name: /^medicalrecords_(adult|minor)_\d{4}_(0[1-9]|1[0-2])$/,
                type: "collection",
            },
            { nameOnly: true },
        ).toArray();

        // Retrieves the patient's regional medical records from all partitions concurrently.
        const results = await Promise.all(
            partitions.map(async (partition) => ({
                partition: partition.name,
                records: await db.collection(partition.name).find({
                    customerId,
                    careArea: databaseCareArea,
                }).toArray(),
            })),   
        );

        // Combines partition results and formats them for the frontend.
        const medicalHistory = results.flatMap(({partition, records}) =>
            records.map((record) => ({
                _id: String(record._id),
                RecordID: record.recordId,
                Partition: partition,
                Date: record.date,
                Record: record.record,
                RecordedBy: record.recordedBy,
                Municipality: record.municipality,
                careArea: databaseCareArea === "HUS" ? "hus" : "eKarjala",
                Details: record.details,
                Notes: record.notes,
                UpdatedAt: record.updatedAt,
            })),
        );

        return res.json({ medicalHistory });
    } catch (error) {
        console.error("Error fetching patient medical history:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
});

// Retrieves a patient's prescriptions regardless of healthcare region.
staffRouter.get("/patients/:customerId/prescriptions", async (req: CustomRequest, res: Response) => {
    try {
        const customerId = Number(req.params.customerId);

        if (!Number.isSafeInteger(customerId) || customerId < 1) {
            return res.status(400).json({ message: "Invalid customer ID." });
        }

        const customer = await Customer.findOne({ userID: customerId });
        if (!customer) {
            return res.status(404).json({ message: "Patient not found." });
        }

        const connection = databases.medical;
        const db = connection.db;

        if (connection.readyState !== 1 || !db) {
            return res.status(503).json({ message: "Medical database unavailable." });
        }

        const prescriptions = await db.collection("prescriptions").find({
            customerId,
        }).toArray();

        return res.json({
            prescriptions: prescriptions.map((prescription) => ({
                _id: String(prescription._id),
                Date: prescription.date,
                Medicine: prescription.medicine,
                RecordedBy: prescription.recordedBy,
                Municipality: prescription.municipality,
                careArea: prescription.careArea,
                Details: prescription.details,
                Notes: prescription.notes,
            })),
        });
    } catch (error) {
        console.error("Error fetching patient prescriptions:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
});

// Creates a medical record in the appropriate age-based and monthly partition.
staffRouter.post("/patients/:customerId/medicalHistory", async (req: CustomRequest, res: Response) => {
        try {
            const customerId = Number(req.params.customerId);
            if (!Number.isSafeInteger(customerId) || customerId < 1) {
                return res.status(400).json({ message: "Invalid customer ID." });
            }

            // Retrieves the staff member's healthcare region and professional details.
            const staff = await Staff.findById(req.user!.userId).select("fullName municipality careArea assignedPatientIds");
            if (!staff) return;
            if (staff.careArea !== "hus" && staff.careArea !== "eKarjala") {
                return res.status(403).json({ message: "Staff care area is not configured." });
            }

            // Retrieves the patient's date of birth for age-based partitioning.
            const customer = await Customer.findOne({ userID: customerId }).select("dateOfBirth");
            if (!customer) return;
            if (!customer.dateOfBirth) return;

            const body = req.body as {
                Date?: unknown;
                Record?: unknown;
                Municipality?: unknown;
                Details?: unknown;
                Notes?: unknown;
            };

            const date = new Date(`${body.Date}T00:00:00.000Z`);
            if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== body.Date
            ) {
                return res.status(400).json({ message: "Invalid record date." });
            }

            if (typeof body.Record !== "string" || !body.Record.trim()) {
                return res.status(400).json({ message: "Record text is required." });
            }

            const connection = databases.medical;
            if (connection.readyState !== 1 || !connection.db) {
                return res.status(503).json({ message: "Medical database unavailable." });
            }

            // Determines the correct partition based on the patient's age at the record date and the record month.
            const partitionName = getPartitionName(customer.dateOfBirth, date);
            // Creates and configures the sharded partition if it does not exist.
            const partitions = await getMedicalRecordPartitions(connection);
            if (!partitions.includes(partitionName)) {
                await configurePartition(connection, partitionName);
            }

            // Selects the regional shard key and partition-specific model.
            const databaseCareArea = staff.careArea === "hus" ? "HUS" : "eKarjala";
            const MedicalRecord = getMedicalRecordModel(connection, partitionName);

            // Stores the medical record in the selected partition through mongos.
            const created = await MedicalRecord.create({
                recordId: Date.now(),
                customerId,
                date,
                record: body.Record.trim(),
                recordedBy: staff.fullName,
                municipality: staff.municipality,
                careArea: databaseCareArea,
                details: typeof body.Details === "string" ? body.Details.trim() : "",
                notes: typeof body.Notes === "string" ? body.Notes.trim() : "",
            });

            return res.status(201).json({
                medicalRecord: {
                    _id: String(created._id),
                    RecordID: created.recordId,
                    CustomerID: created.customerId,
                    Date: created.date,
                    Record: created.record,
                    RecordedBy: created.recordedBy,
                    Municipality: created.municipality,
                    careArea: staff.careArea,
                    Details: created.details,
                    Notes: created.notes,
                    UpdatedAt: created.updatedAt,
                },
            });
        } catch (error) {
            console.error("Error creating medical record:", error);
            return res.status(500).json({ message: "Internal server error." });
        }
    },
);

// Updates medical record notes using the Last Write Wins mechanism.
staffRouter.patch("/patients/:customerId/medicalHistory/:partition/:recordId/:mongoId", async (req: CustomRequest, res: Response) => {
    try {
        const {
            customerId: customerIdParam,
            partition,
            recordId: recordIdParam,
        } = req.params;

        if (
            typeof customerIdParam !== "string" ||
            typeof partition !== "string" ||
            typeof recordIdParam !== "string") {
            return res.status(400).json({ message: "Invalid record reference." });
        }

        const customerId = Number(customerIdParam);
        const recordId = Number(recordIdParam);

        if (
            !Number.isSafeInteger(customerId) ||
            customerId < 1 ||
            !Number.isSafeInteger(recordId) ||
            recordId < 1 ||
            !isMedicalRecordPartition(partition)) {
            return res.status(400).json({ message: "Invalid record reference." });
        }

        // Determines the healthcare region from the authenticated staff member.
        const staff = await Staff.findById(req.user!.userId).select("careArea");
        if (!staff || (staff.careArea !== "hus" && staff.careArea !== "eKarjala")) {
            return res.status(403).json({ message: "Staff care area is not configured." });
        }

        const body = req.body as { Notes?: unknown };
        if (typeof body.Notes !== "string") {
            return res.status(400).json({ message: "Notes must be text." });
        }

        const careArea = staff.careArea === "hus" ? "HUS" : "eKarjala";
        // Applies a timestamp-based conditional update using the Last Write Wins mechanism.
        const updated = await updateMedicalRecordNotes(
            databases.medical,
            partition,
            recordId,
            careArea,
            body.Notes.trim(),
            new Date(),
        );

        // Returns a conflict response if the conditional update does not match a record.
        if (!updated) {
            return res.status(409).json({ message: "Record was not updated." });
        }

        return res.json({ message: "Notes updated." });
        } catch (error) {
            console.error("Error updating medical record notes:", error);
            return res.status(500).json({ message: "Internal server error." });
        }
    },
);

// Validates and parses medical record identifiers used by reporting endpoints.
function parseReportTarget(
    customerIdParam: unknown,
    partition: unknown,
    recordIdParam: unknown,
    mongoId: unknown,
    ) {
    if (typeof customerIdParam !== "string" ||
        typeof partition !== "string" ||
        typeof recordIdParam !== "string" ||
        typeof mongoId !== "string") {
        return null;
    }

    const customerId = Number(customerIdParam);
    const recordId = Number(recordIdParam);

    if (!Number.isSafeInteger(customerId) ||
        customerId < 1 ||
        !Number.isSafeInteger(recordId) ||
        recordId < 1 ||
        !isMedicalRecordPartition(partition) ||
        !Types.ObjectId.isValid(mongoId)) {
        return null;
    }

    return { customerId, partition, recordId, mongoId };
}

// Retrieves reports associated with a specific medical record.
staffRouter.get("/patients/:customerId/medicalHistory/:partition/:recordId/:mongoId/reports", async (req: CustomRequest, res: Response) => {
        try {
        const target = parseReportTarget(
            req.params.customerId,
            req.params.partition,
            req.params.recordId,
            req.params.mongoId,
        );

        if (!target) {
            return res.status(400).json({ message: "Invalid record reference." });
        }

        const db = databases.medical.db;
        if (databases.medical.readyState !== 1 || !db) {
            return res.status(503).json({ message: "Medical database unavailable." });
        }

        // Retrieves reports linked to the specified medical record, newest first.
        const reports = await db.collection("medicalRecordReports")
            .find({
            customerId: target.customerId,
            partition: target.partition,
            recordId: target.recordId,
            recordMongoId: target.mongoId,
            })
            .sort({ createdAt: -1 })
            .toArray();

        return res.json({
            reports: reports.map((report) => ({
            _id: String(report._id),
            reason: report.reason,
            reportedBy: report.reportedBy,
            createdAt: report.createdAt,
            })),
        });
        } catch (error) {
        console.error("Error loading record reports:", error);
        return res.status(500).json({ message: "Internal server error." });
        }
    },
);

// Allows staff to report a medical record belonging to another healthcare region.
staffRouter.post("/patients/:customerId/medicalHistory/:partition/:recordId/:mongoId/reports", async (req: CustomRequest, res: Response) => {
  try {
    const target = parseReportTarget(
        req.params.customerId,
        req.params.partition,
        req.params.recordId,
        req.params.mongoId,
    );

    if (!target) return;

    const body = req.body as { reason?: unknown };
    if (typeof body.reason !== "string" || !body.reason.trim()) {
        return res.status(400).json({ message: "A reason is required." });
    }
  
    const staff = await Staff.findById(req.user!.userId).select("fullName careArea");

    if (!staff || (staff.careArea !== "hus" && staff.careArea !== "eKarjala")) {
        return res.status(403).json({ message: "Staff care area is not configured." });
    }

    const db = databases.medical.db;
    if (databases.medical.readyState !== 1 || !db) {
        return res.status(503).json({ message: "Medical database unavailable." });
    }

    const staffCareArea = staff.careArea === "hus" ? "HUS" : "eKarjala";
    const MedicalRecord = getMedicalRecordModel(databases.medical, target.partition);
    
    // Verifies that the reported medical record belongs to another healthcare region.
    const record = await MedicalRecord.findOne({
        _id: new Types.ObjectId(target.mongoId),
        customerId: target.customerId,
        recordId: target.recordId,
        careArea: { $ne: staffCareArea },
    });
    if (!record) return;

    // Builds a report linked to the original medical record and reporting staff member.
    const report = {
        customerId: target.customerId,
        partition: target.partition,
        recordId: target.recordId,
        recordMongoId: target.mongoId,
        reason: body.reason.trim(),
        reportedBy: staff.fullName,
        createdAt: new Date(),
    };

    // Stores the report without modifying the original medical record.
    const result = await db.collection("medicalRecordReports").insertOne(report);

    return res.status(201).json({
        report: {
            _id: String(result.insertedId),
            reason: report.reason,
            reportedBy: report.reportedBy,
            createdAt: report.createdAt,
        },
    });
    } catch (error) {
        console.error("Error submitting record report:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
});

// Creates a prescription for the selected patient in the staff member's care area.
staffRouter.post("/patients/:customerId/prescriptions", async (req: CustomRequest, res: Response) => {
    try {
        const customerId = Number(req.params.customerId);
        if (!Number.isSafeInteger(customerId) || customerId < 1) {
            return res.status(400).json({ message: "Invalid customer ID." });
        }

        const body = req.body as {
            Date?: unknown;
            Medicine?: unknown;
            Details?: unknown;
            Notes?: unknown;
        };

        if (typeof body.Date !== "string") {
            return res.status(400).json({ message: "A valid date is required." });
        }

        const date = new Date(`${body.Date}T00:00:00.000Z`);
        if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== body.Date) {
            return res.status(400).json({ message: "Invalid prescription date." });
        }

        if (typeof body.Medicine !== "string" || !body.Medicine.trim()) {
            return res.status(400).json({ message: "Medicine is required." });
        }

        if (body.Details !== undefined && typeof body.Details !== "string") {
            return res.status(400).json({ message: "Details must be text." });
        }

        const [customer, staff] = await Promise.all([
            Customer.findOne({ userID: customerId }).select("_id"),
            Staff.findById(req.user!.userId).select("fullName municipality careArea"),
        ]);

        if (!customer) {
            return res.status(404).json({ message: "Patient not found." });
        }

        if (!staff || (staff.careArea !== "hus" && staff.careArea !== "eKarjala")) {
            return res.status(403).json({ message: "Staff care area is not configured." });
        }

        const connection = databases.medical;
        if (connection.readyState !== 1 || !connection.db) {
            return res.status(503).json({ message: "Medical database unavailable." });
        }

        const now = new Date();
        const prescription = {
            prescriptionId: new Types.ObjectId().toHexString(),
            customerId,
            date,
            medicine: body.Medicine.trim(),
            details: typeof body.Details === "string" ? body.Details.trim() : "",
            recordedBy: staff.fullName,
            municipality: staff.municipality,
            careArea: staff.careArea === "hus" ? "HUS" : "eKarjala",
            notes: typeof body.Notes === "string" ? body.Notes.trim() : "",
            createdAt: now,
            updatedAt: now,
        };

        const result = await connection.db.collection("prescriptions").insertOne(prescription);

        return res.status(201).json({
            prescription: {
            _id: String(result.insertedId),
            Date: prescription.date,
            Medicine: prescription.medicine,
            RecordedBy: prescription.recordedBy,
            Municipality: prescription.municipality,
            Details: prescription.details,
            careArea: prescription.careArea,
            Notes: prescription.notes,
            },
        });
    } catch (error) {
        console.error("Error creating prescription:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
},);

// Updates the details field only, and only for prescriptions from the staff member's care area.
staffRouter.patch("/patients/:customerId/prescriptions/:mongoId", async (req: CustomRequest, res: Response) => {
    try {
        const customerId = Number(req.params.customerId);
        const mongoId = req.params.mongoId;

        if (
            !Number.isSafeInteger(customerId) ||
            customerId < 1 ||
            typeof mongoId !== "string" ||
            !Types.ObjectId.isValid(mongoId)
        ) {
            return res.status(400).json({ message: "Invalid prescription reference." });
        }

        const staff = await Staff.findById(req.user!.userId).select("careArea");
        if (!staff || (staff.careArea !== "hus" && staff.careArea !== "eKarjala")) {
            return res.status(403).json({ message: "Staff care area is not configured." });
        }

        const connection = databases.medical;
        if (connection.readyState !== 1 || !connection.db) {
            return res.status(503).json({ message: "Medical database unavailable." });
        }

        const result = await connection.db.collection("prescriptions").updateOne(
            {
            _id: new Types.ObjectId(mongoId),
            customerId,
            careArea: staff.careArea === "hus" ? "HUS" : "eKarjala",
            },
            {
            $set: {
                medicine: typeof req.body.Medicine === "string" ? req.body.Medicine.trim() : "",
                notes: typeof req.body.Notes === "string" ? req.body.Notes.trim() : "",
                updatedAt: new Date(),
            },
            },
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({ message: "Prescription not found in your care area." });
        }

        return res.json({ message: "Prescription details updated." });
    } catch (error) {
        console.error("Error updating prescription:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
},);

// Retrieves reports for a prescription.
staffRouter.get("/patients/:customerId/prescriptions/:mongoId/reports", async (req: CustomRequest, res: Response) => {
    try {
        const customerId = Number(req.params.customerId);
        const mongoId = req.params.mongoId;

        if (
            !Number.isSafeInteger(customerId) ||
            customerId < 1 ||
            typeof mongoId !== "string" ||
            !Types.ObjectId.isValid(mongoId)
        ) {
            return res.status(400).json({ message: "Invalid prescription reference." });
        }

        const db = databases.medical.db;
        if (databases.medical.readyState !== 1 || !db) {
            return res.status(503).json({ message: "Medical database unavailable." });
        }

        const reports = await db.collection("prescriptionReports")
            .find({ customerId, prescriptionMongoId: mongoId })
            .sort({ createdAt: -1 })
            .toArray();

        return res.json({
            reports: reports.map((report) => ({
            _id: String(report._id),
            reason: report.reason,
            reportedBy: report.reportedBy,
            createdAt: report.createdAt,
            })),
        });
    } catch (error) {
        console.error("Error loading prescription reports:", error);
        return res.status(500).json({ message: "Internal server error." });
    }    
},);

// Reports a prescription belonging to another care area.
staffRouter.post("/patients/:customerId/prescriptions/:mongoId/reports", async (req: CustomRequest, res: Response) => {
        try {
            const customerId = Number(req.params.customerId);
            const mongoId = req.params.mongoId;

            if (
                !Number.isSafeInteger(customerId) ||
                customerId < 1 ||
                typeof mongoId !== "string" ||
                !Types.ObjectId.isValid(mongoId)
            ) {
                return res.status(400).json({ message: "Invalid prescription reference." });
            }

            const body = req.body as { reason?: unknown };
            if (typeof body.reason !== "string" || !body.reason.trim()) {
                return res.status(400).json({ message: "A reason is required." });
            }

            const staff = await Staff.findById(req.user!.userId)
                .select("fullName careArea");

            if (!staff || (staff.careArea !== "hus" && staff.careArea !== "eKarjala")) {
                return res.status(403).json({ message: "Staff care area is not configured." });
            }

            const db = databases.medical.db;
            if (databases.medical.readyState !== 1 || !db) {
                return res.status(503).json({ message: "Medical database unavailable." });
            }

            const staffCareArea = staff.careArea === "hus" ? "HUS" : "eKarjala";
            const prescription = await db.collection("prescriptions").findOne({
                _id: new Types.ObjectId(mongoId),
                customerId,
                careArea: { $ne: staffCareArea },
            });

            if (!prescription) {
                return res.status(404).json({
                message: "Prescription not found in another care area.",
                });
            }

            const report = {
                customerId,
                prescriptionMongoId: mongoId,
                reason: body.reason.trim(),
                reportedBy: staff.fullName,
                createdAt: new Date(),
            };

            const result = await db.collection("prescriptionReports").insertOne(report);

            return res.status(201).json({
                report: {
                _id: String(result.insertedId),
                reason: report.reason,
                reportedBy: report.reportedBy,
                createdAt: report.createdAt,
                },
            });
    } catch (error) {
        console.error("Error submitting prescription report:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
},);

export default staffRouter