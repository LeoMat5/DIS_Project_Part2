// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface ICustomer extends Document {
    fullName: string
    address: string
    dateOfBirth: Date
    password: string
    accessRole: string
}

let customerSchema = new Schema({
    username: {type: String, required: true, unique: true},
    email: {type: String, required: true , unique: true},
    password: {type: String, required: true},
    accessRole: {type: String, enum: ["customer"], default: "customer", required: true, immutable: true}
})                                                


const Customer: mongoose.Model<ICustomer> = mongoose.model<ICustomer>(
    "Customer", customerSchema)

export { Customer }
export type { ICustomer }