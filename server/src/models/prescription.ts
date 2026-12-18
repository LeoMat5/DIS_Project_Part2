// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IPrescription extends Document {
	CustomerID: number
	Date: string
	Medicine: string
	RecordedBy: string
	Municipality: string
	Details: string
}

let prescriptionSchema = new Schema({
	CustomerID: { type: Number, required: true },
	Date: {type: String, required: true},
	Medicine: {type: String, required: true},
	RecordedBy: {type: String, required: true},
	Municipality: {type: String, required: true},
	Details: {type: String, required: false}
}, {
	collection: "Prescriptions"
})


const Prescription: mongoose.Model<IPrescription> = mongoose.model<IPrescription>(
	"Prescription", prescriptionSchema)

export { Prescription }
export type { IPrescription }