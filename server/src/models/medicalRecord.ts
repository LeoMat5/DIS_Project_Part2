// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IMedicalRecord extends Document {
	CustomerID: mongoose.Types.ObjectId
	Date: string
	Record: string
	RecordedBy: string
	Municipality: string
	details: string
}

let MedicalRecordSchema = new Schema({
	CustomerID: {type: Schema.Types.ObjectId, required: true},
	Date: {type: String, required: true},
	Record: {type: String, required: true},
	RecordedBy: {type: String, required: true},
	Municipality: {type: String, required: true},
	details: {type: String, required: false}
})                                                


const MedicalRecord: mongoose.Model<IMedicalRecord> = mongoose.model<IMedicalRecord>(
	"MedicalRecord", MedicalRecordSchema)

export { MedicalRecord }
export type { IMedicalRecord }