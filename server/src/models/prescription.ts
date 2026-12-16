// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IPrescription extends Document {
	Date: string
	Medicine: string
	RecordedBy: string
	Municipality: string
	details: string
}

let serviceSchema = new Schema({
	Date: {type: String, required: true},
	Medicine: {type: String, required: true},
	RecordedBy: {type: String, required: true},
	Municipality: {type: String, required: true},
	details: {type: String, required: false}
})                                                


const Prescription: mongoose.Model<IPrescription> = mongoose.model<IPrescription>(
	"Prescription", serviceSchema)

export { Prescription }
export type { IPrescription }