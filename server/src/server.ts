import express, { Express, Request, Response } from "express"
import indexRouter from "./routes/index"
import adminRouter from "./routes/admin"
import staffRouter from "./routes/staff"
import customerRouter from "./routes/customer"
import morgan from "morgan"
import path from "path"
import mongoose, { Connection } from "mongoose"
import cors, {CorsOptions} from 'cors'
import dotenv from "dotenv"

// Config and init
dotenv.config()
const app: Express = express()
const port: number = parseInt(process.env.PORT as string) || 1234

// Database
const mongoDB: string = "mongodb://localhost:27017/ProjectDB"
mongoose.connect(mongoDB)
mongoose.Promise = Promise
const database: Connection = mongoose.connection
database.on("error", console.error.bind(console, "MongoDB connection error"))

// Middleware
app.use(express.json())
app.use(express.urlencoded({extended: false}))
app.use(morgan("dev"))
app.use(express.static(path.join(__dirname, "../client/build")))
checkDevProd()

// Routes
app.use("/api/index", indexRouter)
app.use("/api/staff", staffRouter)
app.use("/api/admin", adminRouter)
app.use("/api/customer", customerRouter)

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