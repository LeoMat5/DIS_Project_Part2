// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IStaff extends Document {
    fullName: string
    username: string
    role: "doctor" | "nurse"
    accessRole: string
    speciality: string
    municipality: string
    careArea: "hus" | "eKarjala"
    password: string
}

let staffSchema = new Schema({
    fullName: {type: String, required: true, unique: true},
    username: {type: String, required: true, unique: true},
    role: {type: String, enum: ["doctor", "nurse"], required: true},
    accessRole: {type: String, enum: ["staff"], default: "staff", required: true, immutable: true},
    speciality: {type: String, required: true , unique: true},
    municipality: {type: String, required: true},
    careArea: {type: String, enum: ["hus", "eKarjala"], required: true},
    password: {type: String, required: true},
})                                                

const Staff: mongoose.Model<IStaff> = mongoose.model<IStaff>(
    "Staff", staffSchema)

export { Staff }
export type { IStaff }