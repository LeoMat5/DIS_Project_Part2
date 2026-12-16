import { Request, Response, Router } from "express"
import bcrypt from "bcrypt"
import { getOrCreateAdmin, getOrCreateStaff, getOrCreateCustomer } from "../middleware/utility/dummyCredentials"
import { JWT_SECRET } from "../middleware/validators/authenticate"
import jwt from "jsonwebtoken"

const loginRouter: Router = Router()

// Login 
loginRouter.post("/login", async (req: Request, res: Response) => {
    try {
        const { username, password } = req.body;

        if (typeof username !== "string" || typeof password !== "string") {
            return res.status(400).json({
                message: "Invalid credentials"
            });
        }

        let existingUser;

        // Role print
        console.log(username)

        // Because of the same login for all three roles, switch case handles the "pathing".
        switch (username) {
            case "admin":
                existingUser = await getOrCreateAdmin();
                break;

            case "staff":
                existingUser = await getOrCreateStaff();
                break;

            case "123":
                existingUser = await getOrCreateCustomer();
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