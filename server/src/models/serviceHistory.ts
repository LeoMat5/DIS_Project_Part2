// Muokatkaa oman tarpeen mukaan
import mongoose, { Connection, Document, Schema } from "mongoose"

interface IServiceHistory extends Document {
	ServiceID?: number
	CustomerID: number
	Date: string
	Record: string
	RecordedBy: string
	Municipality: string
	Details?: string
	Notes?: string
}

const ServiceHistorySchema = new Schema({
	ServiceID: {type: Number, required: false},
	CustomerID: {type: Number, required: true},
	Date: {type: String, required: true},
	Record: {type: String, required: true},
	RecordedBy: {type: String, required: true},
	Municipality: {type: String, required: true},
	Details: {type: String, required: false},
	Notes: {type: String, required: false}
}, {
	collection: "ServiceHistory"
})


const ServiceHistory: mongoose.Model<IServiceHistory> = mongoose.model<IServiceHistory>(
	"ServiceHistory", ServiceHistorySchema)

export type RegionalCareArea = "hus" | "eKarjala"

export const getRegionalServiceHistoryModel = (
	connection: Connection,
	careArea: RegionalCareArea
): mongoose.Model<IServiceHistory> => {
	const modelName = careArea === "hus" ? "HusServiceHistory" : "EKarjalaServiceHistory"
	const collectionName = careArea === "hus" ? "husServiceHistory" : "eKarjalaServiceHistory"

	if (connection.models[modelName]) {
		return connection.model<IServiceHistory>(modelName)
	}

	return connection.model<IServiceHistory>(modelName, ServiceHistorySchema, collectionName)
}

export { ServiceHistory }
export type { IServiceHistory }