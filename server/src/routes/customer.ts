import { CustomRequest } from "../middleware/validators/authenticate"
import { Customer } from "../models/customer"
import { MedicalRecord } from "../models/medicalRecord"
import { Prescription } from "../models/prescription"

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

		const customer = await Customer.findById(req.user.userId).select("userID")
		if (!customer) {
			return res.status(404).json({ message: "Customer not found." })
		}

		const medicalHistory = await MedicalRecord.find({
			CustomerID: customer.userID
		}).select("Date Record RecordedBy Municipality details")

		return res.json({ medicalHistory })
	} catch (error) {
		console.error("Error fetching customer medical history:", error)
		return res.status(500).json({ message: "Internal server error." })
	}
})

export default customerRouter