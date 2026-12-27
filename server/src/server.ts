import express, { Express, Request, Response } from "express"
import loginRouter from "./routes/login"
import adminRouter from "./routes/admin"
import staffRouter from "./routes/staff"
import customerRouter from "./routes/customer"
import { authenticate_token } from "./middleware/validators/authenticate"
import { authorize_role } from "./middleware/validators/authorize"
import morgan from "morgan"
import path from "path"
import mongoose, { Connection } from "mongoose"
import cors, {CorsOptions} from 'cors'
import dotenv from "dotenv"

// Config and init
dotenv.config()
const app: Express = express()
const port: number = parseInt(process.env.PORT as string) || 1234

// Database connection
const mongoDatabase: string = "mongodb://localhost:27017/mongoDB"
mongoose.connect(mongoDatabase)
mongoose.Promise = Promise
const database: Connection = mongoose.connection
database.on("error", console.error.bind(console, "database connection error"))

// User account database
const loginDatabase = mongoose.createConnection(
    "mongodb://localhost:27017/loginDB"
)

// Sharded healthcare database via mongos
const medicalDatabase = mongoose.createConnection(
    "mongodb://localhost:27025/medicalDB",
    { family: 4 }
)


for (const connection of [
    loginDatabase,
    medicalDatabase
]) {
    connection.asPromise()
        .then(() => {
            console.log("Connected:", connection.name)
        })
        .catch(error => {
            console.error("Database connection failed:", error)
        })
}

// Middleware
app.use(express.json())
app.use(express.urlencoded({extended: false}))
app.use(morgan("dev"))
app.use(express.static(path.join(__dirname, "../client/build")))
checkDevProd()

// Login Route
app.use("/api/", loginRouter)

// Protected routes
app.use("/api/admin",
    authenticate_token,
    authorize_role("admin"),
    adminRouter
)

// Restricts customer routes to authenticated users with the customer role.
app.use("/api/customer",
    authenticate_token,
    authorize_role("customer"),
    customerRouter
)

// Restricts medical staff routes to authenticated users with the staff role.
app.use("/api/staff",
    authenticate_token,
    authorize_role("staff"),
    staffRouter
)

// Listeners
app.listen(port, () => {
    console.log(`Server is running on port: ${port}`)
})

function checkDevProd() {
    if (process.env.NODE_ENV === "development") {
    const corsOptions: CorsOptions = {
        origin: "http://localhost:3000",
        optionsSuccessStatus: 200
    }
    app.use(cors(corsOptions))
    } else if (process.env.NODE_ENV === "production") {
        app.use(express.static(path.resolve("../..", "client", "build")))
        app.get("*", (req: Request, res: Response) => {
            res.sendFile(path.resolve("../..", "client", "build", "index.html"))
        })
    }
}

// Exports
export const databases = {
    login: loginDatabase,
    medical: medicalDatabase
}

// Connections for replication monitoring only.
export const replicaMonitoring = {
    hus: mongoose.createConnection(
        "mongodb://localhost:27018,localhost:27022,localhost:27023/admin?replicaSet=husRS",
        { family: 4 }
    ),
    ekarjala: mongoose.createConnection(
        "mongodb://localhost:27019,localhost:27020,localhost:27021/admin?replicaSet=ekarjalaRS",
        { family: 4 }
    )
}