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

// Individual Databases
const loginDatabase = mongoose.createConnection("mongodb://localhost:27017/loginDB")
const husDatabase = mongoose.createConnection("mongodb://localhost:27018/husDB")

// https://www.mongodb.com/docs/manual/replication/
// "Replica sets provide redundancy and high availability"
// Database set
const eKarjalaDatabase = mongoose.createConnection(
    "mongodb://localhost:27019,localhost:27020,localhost:27021/eKarjalaDB?replicaSet=ekarjalaRS",
    { family: 4 }
)

for (const connection of [
    loginDatabase,
    husDatabase,
    eKarjalaDatabase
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

app.use("/api/customer",
    authenticate_token,
    authorize_role("customer"),
    customerRouter
)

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
    hus: husDatabase,
    ekarjala: eKarjalaDatabase
}