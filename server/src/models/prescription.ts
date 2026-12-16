// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IPrescription extends Document {
	serviceName: string
	municipality: string
	location: string
}

let serviceSchema = new Schema({
	serviceName: {type: String, required: true},
	municipality: {type: String, required: true},
	location: {type: String, required: true},
})                                                


const Prescription: mongoose.Model<IPrescription> = mongoose.model<IPrescription>(
	"Prescription", serviceSchema)

export { Prescription }
export type { IPrescription }