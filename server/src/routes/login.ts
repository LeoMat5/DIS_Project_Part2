import { Request, Response, Router } from "express"
import bcrypt from "bcrypt"
import { getOrCreateAdmin, getOrCreateStaff, getOrCreateCustomer } from "../middleware/utility/dummyCredentials"
import { JWT_SECRET } from "../middleware/validators/authenticate"
import jwt from "jsonwebtoken"

const loginRouter: Router = Router()

// Login 
loginRouter.post("/login", async (req: Request, res: Response) => {
    try {
        const { role, username, bankNumber, password } = req.body;

        if (typeof role !== "string" || typeof password !== "string") {
            return res.status(400).json({
                message: "Invalid credentials"
            });
        }

        let existingUser;

        switch (role) {
            case "admin":
                if (username !== "admin") {
                    return res.status(401).json({ message: "Login failed" });
                }
                existingUser = await getOrCreateAdmin();
                break;

            case "staff":
                if (username !== "staff") {
                    return res.status(401).json({ message: "Login failed" });
                }
                existingUser = await getOrCreateStaff();
                break;

            case "customer":
                if (typeof bankNumber !== "string" || !/^\d{5}$/.test(bankNumber)) {
                    return res.status(400).json({ message: "Invalid credentials" });
                }
                existingUser = await getOrCreateCustomer(bankNumber);
                if (!existingUser) {
                    return res.status(401).json({ message: "Login failed" });
                }
                break;

            default:
                return res.status(401).json({
                    message: "Login failed"
                });
        }

        if (!(await bcrypt.compare(password, existingUser.password))) {
            return res.status(401).json({
                message: "Login failed"
            });
        }

        const token = jwt.sign(
            {
                userId: existingUser._id.toString(),
                role: existingUser.accessRole
            },
            JWT_SECRET,
            {
                expiresIn: "1h",
                algorithm: "HS256"
            }
        )

        return res.status(200).json({
            success: true,
            userId: existingUser._id,
            role: existingUser.accessRole,
            token: token
        });

    } catch (error) {
        console.error("Error in login function:", error);

        return res.status(500).json({
            message: "Internal server error"
        });
    }
});


export default loginRouter