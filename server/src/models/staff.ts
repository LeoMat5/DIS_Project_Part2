// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IStaff extends Document {
    fullName: string
    role: "doctor" | "nurse"
    accessRole: string
    speciality: string
    password: string
}

let staffSchema = new Schema({
    fullName: {type: String, required: true, unique: true},
    role: {type: String, enum: ["doctor", "nurse"], required: true},
    accessRole: {type: String, enum: ["staff"], default: "staff", required: true, immutable: true},
    speciality: {type: String, required: true , unique: true},
    password: {type: String, required: true},
})                                                

const Staff: mongoose.Model<IStaff> = mongoose.model<IStaff>(
    "Staff", staffSchema)

export { Staff }
export type { IStaff }