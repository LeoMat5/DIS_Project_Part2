// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IAdmin extends Document {
    fullName: string
    accessRole: string
    username: string
    password: string
}

let adminSchema = new Schema({
    fullName: {type: String, required: true}, 
    accessRole: {type: String, enum: ["admin"], default: "admin", required: true, immutable: true},
    username: {type: String, required: true}, 
    password: {type: String, required: true}
})                                                


const loginConnection = mongoose.connection.useDb("loginDB", { useCache: true })
const Admin: mongoose.Model<IAdmin> = loginConnection.model<IAdmin>("Admin", adminSchema)

export { Admin }
export type { IAdmin}