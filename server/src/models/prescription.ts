// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IPrescription extends Document {
	CustomerID: mongoose.Types.ObjectId
	Date: string
	Medicine: string
	RecordedBy: string
	Municipality: string
	Details: string
}

let serviceSchema = new Schema({
	CustomerID: { type: Schema.Types.ObjectId, required: true },
	Date: {type: String, required: true},
	Medicine: {type: String, required: true},
	RecordedBy: {type: String, required: true},
	Municipality: {type: String, required: true},
	Details: {type: String, required: false}
})                                                


const Prescription: mongoose.Model<IPrescription> = mongoose.model<IPrescription>(
	"Prescription", serviceSchema)

export { Prescription }
export type { IPrescription }