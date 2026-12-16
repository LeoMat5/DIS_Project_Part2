import { CustomRequest } from "../middleware/validators/authenticate"
import { Customer } from "../models/customer"

import { Response, Router } from "express"

const customerRouter: Router = Router()

customerRouter.get("/", async (req: CustomRequest, res: Response) => {
	try {
		if (!req.user) {
			return res.status(401).json({ message: "Token not found." })
		}

		if (req.user.role !== "customer") {
			return res.status(403).json({ message: "Customer access required." })
		}

		const customer = await Customer.findById(req.user.userId)
			.select("_id, fullName, address, dateOfBirth, medicalHistory, prescriptions")

		if (!customer) {
			return res.status(404).json({ message: "Customer not found." })
		}

		return res.json({ customer })

	} catch (error) {
		console.error("Error fetching customer profile:", error)
		return res.status(500).json({ message: "Internal server error." })
	}
})


export default customerRouter