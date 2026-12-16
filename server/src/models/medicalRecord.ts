// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IMedicalRecord extends Document {
	serviceName: string
	municipality: string
	location: string
}

let serviceSchema = new Schema({
	serviceName: {type: String, required: true},
	municipality: {type: String, required: true},
	location: {type: String, required: true},
})                                                


const MedicalRecord: mongoose.Model<IMedicalRecord> = mongoose.model<IMedicalRecord>(
	"MedicalRecord", serviceSchema)

export { MedicalRecord }
export type { IMedicalRecord }