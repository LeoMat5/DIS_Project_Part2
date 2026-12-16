import { Request, Response, NextFunction } from "express"
import { body, validationResult, ContextRunner } from "express-validator"
import { AuthPayload, CustomRequest } from "./authenticate"

export const authorize_token = (validations: ContextRunner[]) => {
    return async (req: Request, res: Response, next: NextFunction) => {
    for (const validation of validations) {
        const errors = await validation.run(req)

        if (!errors.isEmpty()) {
            console.log(errors)
            return res.status(400).json({errors: errors.array()})
        }
    }

    next()

    }
}

export const authorize_role = (
    ...allowedRoles: AuthPayload["role"][]
) => {
    return (
        req: CustomRequest,
        res: Response,
        next: NextFunction
    ) => {
        if (!req.user) {
            return res.status(401).json({
                message: "Unauthorized"
            })
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied"
            })
        }

        next()
    }
}