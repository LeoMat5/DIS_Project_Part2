import { CustomRequest } from "../middleware/validators/authenticate"
import { Customer } from "../models/customer"
import { getRegionalMedicalRecordModel } from "../models/medicalRecord"
import { Prescription } from "../models/prescription"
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

		const customer = await Customer.findById(req.user.userId).select("userID")
		if (!customer) {
			return res.status(404).json({ message: "Customer not found." })
		}

		const prescriptions = await Prescription.find({
			CustomerID: customer.userID
		}).select("Date Medicine RecordedBy Municipality Details")

		return res.json({ prescriptions })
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

		const customer = await Customer.findById(req.user.userId).select("userID")
		if (!customer) {
			return res.status(404).json({ message: "Customer not found." })
		}

		const connection = careArea === "hus" ? databases.hus : databases.ekarjala
		if (connection.readyState !== 1) {
			return res.status(503).json({ message: "Care area database unavailable." })
		}

		const MedicalRecord = getRegionalMedicalRecordModel(connection, careArea)
		const medicalHistory = await MedicalRecord.find({
			CustomerID: customer.userID
		}).select("RecordID Date Record RecordedBy Municipality Details Notes UpdatedAt")

		return res.json({ medicalHistory })
	} catch (error) {
		console.error("Error fetching customer medical history:", error)
		return res.status(500).json({ message: "Internal server error." })
	}
})

export default customerRouter