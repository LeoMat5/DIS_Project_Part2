// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface ICustomer extends Document {
    userID: number
    fullName: string
    address: string
    dateOfBirth?: Date
    password: string
    accessRole: string
}

let customerSchema = new Schema({
    userID: { type: Number, required: true, unique: true },
    fullName: {type: String, required: true},
    address: {type: String, required: true},
    dateOfBirth: {type: Date, required: false},
    password: {type: String, required: true},
    accessRole: {type: String, enum: ["customer"], default: "customer", required: true, immutable: true}
}, {
    collection: "Customers"
})


const Customer: mongoose.Model<ICustomer> = mongoose.model<ICustomer>(
    "Customer", customerSchema)

export { Customer }
export type { ICustomer }