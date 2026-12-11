import { Request, Response, NextFunction } from "express";
import { body, validationResult, ContextRunner } from "express-validator"

export const authorize = (validations: ContextRunner[]) => {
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
