// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IAdmin extends Document {
    fullName: string
    accessRole: string
    password: string
}

let adminSchema = new Schema({
    fullName: {type: String, required: true}, 
    accessRole: {type: String, enum: ["admin"], default: "admin", required: true, immutable: true},
    password: {type: String, required: true}
})                                                


const Admin: mongoose.Model<IAdmin> = mongoose.model<IAdmin>(
    "Admin", adminSchema)

export { Admin }
export type { IAdmin}