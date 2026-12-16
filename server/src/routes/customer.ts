// Muokatkaa oman tarpeen mukaan
import { Request, Response, Router } from "express"
import { Customer, ICustomer} from "../models/customer"
import jwt, { JwtPayload } from 'jsonwebtoken'
import { authenticate_token } from "../middleware/validators/authenticate";

// for user  validation
interface CustomRequest extends Request {
	user?: JwtPayload;
}

const customerRouter: Router = Router()

// Gets all the files the user owns or can edit
// User has to be logged in
customerRouter.post("/api/customer/:id", authenticate_token, async (req: CustomRequest, res: Response) => {
	try {
		if (!req.user) {
			return res.status(403).json({ message: "Token not found." })
		}

		const userID = req.user._id

		// file.userID is unique
		const File_list: ICustomer[] = await Customer.find({
			$or: [
				{ userID }
			]
		})

		if (File_list.length === 0) {
			return res.status(200).json({ msg: "Files not found" })
		}

		return res.json(File_list)

	} catch (error: any) {
		return res.json({ message: "Internal server error" })
	}
})


export default customerRouter