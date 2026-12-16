import { Request, Response, NextFunction } from "express"
import jwt, { JwtPayload } from "jsonwebtoken"
import dotenv from "dotenv"

dotenv.config()

// Roles added to the payload for frontend use
export interface AuthPayload extends JwtPayload {
    userId: string
    role: "admin" | "staff" | "customer"
}

export interface CustomRequest extends Request {
    user?: AuthPayload
}

export const authenticate_token = (
    req: CustomRequest,
    res: Response,
    next: NextFunction
) => {
    const authorization = req.header("authorization")

    if (!authorization?.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Token not found."
        })
    }

    const token = authorization.slice(7)

    try {
        const verified = jwt.verify(
            token,
            JWT_SECRET,
            { algorithms: ["HS256"] }
        ) as AuthPayload

        req.user = verified
        next()

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token."
        })
    }
}

// Hardcoded for school project. Real one would be in .env.
export const JWT_SECRET = "school-project-demo-secret"