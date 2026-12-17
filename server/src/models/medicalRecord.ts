// Muokatkaa oman tarpeen mukaan
import mongoose, { Connection, Document, Schema } from "mongoose"

interface IMedicalRecord extends Document {
	RecordID?: number
	CustomerID: number
	Date: string
	Record: string
	RecordedBy: string
	Municipality: string
	Details?: string
	details?: string
	Notes?: string
	UpdatedAt?: string
}

const MedicalRecordSchema = new Schema({
	RecordID: {type: Number, required: false},
	CustomerID: {type: Number, required: true},
	Date: {type: String, required: true},
	Record: {type: String, required: true},
	RecordedBy: {type: String, required: true},
	Municipality: {type: String, required: true},
	Details: {type: String, required: false},
	details: {type: String, required: false},
	Notes: {type: String, required: false},
	UpdatedAt: {type: String, required: false}
}, {
	collection: "Medicalrecords"
})


const MedicalRecord: mongoose.Model<IMedicalRecord> = mongoose.model<IMedicalRecord>(
	"MedicalRecord", MedicalRecordSchema)

export type RegionalCareArea = "hus" | "eKarjala"

export const getRegionalMedicalRecordModel = (
	connection: Connection,
	careArea: RegionalCareArea
): mongoose.Model<IMedicalRecord> => {
	const modelName = careArea === "hus" ? "HusMedicalRecord" : "EKarjalaMedicalRecord"
	const collectionName = careArea === "hus" ? "husMedicalRecords" : "eKarjalaMedicalRecords"

	if (connection.models[modelName]) {
		return connection.model<IMedicalRecord>(modelName)
	}

	return connection.model<IMedicalRecord>(modelName, MedicalRecordSchema, collectionName)
}

export { MedicalRecord }
export type { IMedicalRecord }