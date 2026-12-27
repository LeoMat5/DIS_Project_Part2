import { CustomRequest } from "../middleware/validators/authenticate"
import { Customer } from "../models/customer"
import { getRegionalServiceHistoryModel } from "../models/serviceHistory"
import { getRegionalServiceRequestModel } from "../models/serviceRequest"
import { databases } from "../server"

import { Response, Router } from "express"

const customerRouter: Router = Router()

customerRouter.get("/", async (req: CustomRequest, res: Response) => {
	try {
		if (!req.user) {
			return res.status(401).json({ message: "Token not found." })
		}

		const customer = await Customer.findById(req.user.userId)
			.select("_id fullName address dateOfBirth")

		if (!customer) {
			return res.status(404).json({ message: "Customer not found." })
		}
		return res.json({ customer })

	} catch (error) {
		console.error("Error fetching customer profile:", error)
		return res.status(500).json({ message: "Internal server error." })
	}
})

customerRouter.get("/prescriptions", async (req: CustomRequest, res: Response) => {
	try {
		if (!req.user) {
			return res.status(401).json({ message: "Token not found." })
		}

		const careArea = req.query.careArea
		if (careArea !== "hus" && careArea !== "eKarjala") {
			return res.status(400).json({ message: "Invalid care area." })
		}

		const customer = await Customer.findById(req.user.userId).select("userID")
		if (!customer) {
			return res.status(404).json({ message: "Customer not found." })
		}

		const connection = databases.medical
		if (connection.readyState !== 1 || !connection.db) {
			return res.status(503).json({ message: "Care area database unavailable." })
		}

		const databaseCareArea = careArea === "hus" ? "HUS" : "eKarjala"
		const prescriptions = await connection.db.collection("prescriptions").find({
			customerId: customer.userID,
			careArea: databaseCareArea
		}).toArray()

		return res.json({
			prescriptions: prescriptions.map(prescription => ({
				PrescriptionID: prescription.prescriptionId,
				Date: prescription.date,
				Medicine: prescription.medicine,
				RecordedBy: prescription.recordedBy,
				Municipality: prescription.municipality,
				details: prescription.details,
				Notes: prescription.notes
			}))
		})
	} catch (error) {
		console.error("Error fetching customer prescriptions:", error)
		return res.status(500).json({ message: "Internal server error." })
	}
})

customerRouter.get("/medicalHistory", async (req: CustomRequest, res: Response) => {
    try {
        if (!req.user) {
            return res.status(401).json({ message: "Token not found." })
        }

        const careArea = req.query.careArea

        if (careArea !== "hus" && careArea !== "eKarjala") {
            return res.status(400).json({ message: "Invalid care area." })
        }

        const customer = await Customer.findById(req.user.userId)
            .select("userID")

        if (!customer) {
            return res.status(404).json({ message: "Customer not found." })
        }

        const connection = databases.medical
        const db = connection.db

        if (connection.readyState !== 1 || !db) {
            return res.status(503).json({
                message: "Medical database unavailable."
            })
        }

        const databaseCareArea = careArea === "hus" ? "HUS" : "eKarjala"

        // Retrieve existing medical record partitions.
        const partitions = await db.listCollections(
            {
                name: /^medicalrecords_(adult|minor)_\d{4}_(0[1-9]|1[0-2])$/,
                type: "collection"
            },
            { nameOnly: true }
        ).toArray()

        // Retrieve the customer's records from all medical partitions.
        const results = await Promise.all(
            partitions.map(partition =>
                db.collection(partition.name).find({
                    customerId: customer.userID,
                    careArea: databaseCareArea
                }).toArray()
            )
        )

        // Combine records from all partitions.
        const medicalHistory = results.flat()

        return res.json({
            medicalHistory: medicalHistory.map(record => ({
                RecordID: record.recordId,
                Date: record.date,
                Record: record.record,
                RecordedBy: record.recordedBy,
                Municipality: record.municipality,
                Details: record.details,
                Notes: record.notes,
                UpdatedAt: record.updatedAt
            }))
        })

    } catch (error) {
        console.error("Error fetching customer medical history:", error)
        return res.status(500).json({
            message: "Internal server error."
        })
    }
})

customerRouter.get("/serviceHistory", async (req: CustomRequest, res: Response) => {
	try {
		if (!req.user) {
			return res.status(401).json({ message: "Token not found." })
		}

		const careArea = req.query.careArea
		if (careArea !== "hus" && careArea !== "eKarjala") {
			return res.status(400).json({ message: "Invalid care area." })
		}

		const customer = await Customer.findById(req.user.userId).select("userID")
		if (!customer) {
			return res.status(404).json({ message: "Customer not found." })
		}

		const connection = databases.medical
		if (connection.readyState !== 1) {
			return res.status(503).json({ message: "Care area database unavailable." })
		}

		const ServiceHistory = getRegionalServiceHistoryModel(connection, careArea)
		const serviceHistory = await ServiceHistory.find({
			CustomerID: customer.userID
		}).select("ServiceID Date Record RecordedBy Municipality Details Notes")

		return res.json({ serviceHistory })
	} catch (error) {
		console.error("Error fetching customer service history:", error)
		return res.status(500).json({ message: "Internal server error." })
	}
})

customerRouter.get("/serviceRequests", async (req: CustomRequest, res: Response) => {
	try {
		if (!req.user) {
			return res.status(401).json({ message: "Token not found." })
		}

		const careArea = req.query.careArea
		if (careArea !== "hus" && careArea !== "eKarjala") {
			return res.status(400).json({ message: "Invalid care area." })
		}

		const customer = await Customer.findById(req.user.userId).select("userID")
		if (!customer) {
			return res.status(404).json({ message: "Customer not found." })
		}

		const connection = databases.medical
		if (connection.readyState !== 1) {
			return res.status(503).json({ message: "Care area database unavailable." })
		}

		const ServiceRequest = getRegionalServiceRequestModel(connection, careArea)
		const serviceRequests = await ServiceRequest.find({
			CustomerID: customer.userID
		}).select("RequestID Date Service Municipality Status Details")

		return res.json({ serviceRequests })
	} catch (error) {
		console.error("Error fetching customer service requests:", error)
		return res.status(500).json({ message: "Internal server error." })
	}
})

customerRouter.post("/serviceRequests", async (req: CustomRequest, res: Response) => {
	try {
		if (!req.user) {
			return res.status(401).json({ message: "Token not found." })
		}

		const careArea = req.query.careArea
		if (careArea !== "hus" && careArea !== "eKarjala") {
			return res.status(400).json({ message: "Invalid care area." })
		}

		const body = req.body as {
			requestId?: unknown
			service?: unknown
			municipality?: unknown
			details?: unknown
		}
		if (typeof body.requestId !== "number" || !Number.isSafeInteger(body.requestId)
			|| body.requestId < 1) {
			return res.status(400).json({ message: "A positive numeric request ID is required." })
		}
		if (typeof body.service !== "string" || !body.service.trim()
			|| typeof body.municipality !== "string" || !body.municipality.trim()) {
			return res.status(400).json({ message: "Service and municipality are required." })
		}
		if (body.details !== undefined && typeof body.details !== "string") {
			return res.status(400).json({ message: "Details must be a string." })
		}

		const customer = await Customer.findById(req.user.userId).select("userID")
		if (!customer) {
			return res.status(404).json({ message: "Customer not found." })
		}

		const connection = databases.medical
		if (connection.readyState !== 1) {
			return res.status(503).json({ message: "Care area database unavailable." })
		}

		const ServiceRequest = getRegionalServiceRequestModel(connection, careArea)
		const serviceRequest = await ServiceRequest.create({
			RequestID: body.requestId,
			CustomerID: customer.userID,
			Date: new Date().toISOString(),
			Service: body.service.trim(),
			Municipality: body.municipality.trim(),
			Status: "Pending",
			Details: body.details?.trim() || ""
		})

		return res.status(201).json({ serviceRequest })
	} catch (error) {
		console.error("Error creating customer service request:", error)
		return res.status(500).json({ message: "Internal server error." })
	}
})

export default customerRouter