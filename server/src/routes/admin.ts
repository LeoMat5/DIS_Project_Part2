// Muokatkaa oman tarpeen mukaan
import { Request, Response, Router } from "express"
import { Admin, IAdmin} from "../models/admin"
import { databases } from "../server"

const adminRouter: Router = Router()

interface ReplicaSetMember {
    name: string
    stateStr: string
    health: number
    uptime: number
    optimeDate?: Date
}

interface ReplicaSetStatus {
    set: string
    members: ReplicaSetMember[]
}

// Collect the database statistics for the AdminPage.tsx
adminRouter.get("/statistics", async (req, res) => {
    const statistics = await Promise.all(
        Object.entries(databases).map(async ([name, connection]) => {
            try {
                const db = connection.db

                if (!db || connection.readyState !== 1) {
                    throw new Error("Database unavailable")
                }

                const stats = await db.stats()

                return {
                    database: name,
                    connected: true,
                    collections: stats.collections,
                    documents: stats.objects,
                    dataSize: stats.dataSize,
                    storageSize: stats.storageSize
                }
            } catch {
                return {
                    database: name,
                    connected: false
                }
            }
        })
    )

    res.json(statistics)
})

adminRouter.get("/replication", async (req, res) => {
    try {
        const db = databases.ekarjala.db

        if (!db) {
            throw new Error("Database unavailable")
        }

        const status = await db.admin().command({
            replSetGetStatus: 1
        }) as ReplicaSetStatus

        res.json({
            replicaSet: status.set,
            members: status.members.map((member: ReplicaSetMember) => ({
                host: member.name,
                state: member.stateStr,
                health: member.health,
                uptime: member.uptime,
                lastOperation: member.optimeDate
            }))
        })
    } catch {
        res.status(503).json({
            error: "Replication status unavailable"
        })
    }
})

export default adminRouter
