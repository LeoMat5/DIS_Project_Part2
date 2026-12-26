// Muokatkaa oman tarpeen mukaan
import { Request, Response, Router } from "express"
import { Staff, IStaff } from "../models/staff"
import { CustomRequest } from "../middleware/validators/authenticate";
import { Customer } from "../models/customer";
import { databases } from "../server";

const staffRouter: Router = Router()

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

staffRouter.get("/patients", async (req: CustomRequest, res: Response) => {
    try {
        const patients = await Customer.find().select("_id userID fullName dateOfBirth");

        return res.json({ patients });

    } catch (error) {
        console.error("Error fetching patients:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
});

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

        const databaseCareArea = careArea === "hus" ? "HUS" : "eKarjala";
        const partitions = await db.listCollections(
            {
                name: /^medicalrecords_(adult|minor)_\d{4}_(0[1-9]|1[0-2])$/,
                type: "collection",
            },
            { nameOnly: true },
        ).toArray();

        const results = await Promise.all(
            partitions.map((partition) =>
                db.collection(partition.name).find({
                    customerId,
                    careArea: databaseCareArea,
                }).toArray(),
            ),
        );

        const medicalHistory = results.flat().map((record) => ({
            _id: String(record._id),
            RecordID: record.recordId,
            Date: record.date,
            Record: record.record,
            RecordedBy: record.recordedBy,
            Municipality: record.municipality,
            careArea: databaseCareArea === "HUS" ? "hus" : "eKarjala",
            Details: record.details,
            Notes: record.notes,
            UpdatedAt: record.updatedAt,
        }));

        return res.json({ medicalHistory });
    } catch (error) {
        console.error("Error fetching patient medical history:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
});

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
                Details: prescription.details,
            })),
        });
    } catch (error) {
        console.error("Error fetching patient prescriptions:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
});

export default staffRouter