import mongoose, { Connection, Document, Schema } from "mongoose"

interface IServiceRequest extends Document {
	RequestID: string
	CustomerID: number
	Date: string
	Service: string
	Municipality: string
	Status: "Pending" | "Approved" | "Completed" | "Rejected"
	Details?: string
}

const ServiceRequestSchema = new Schema({
	RequestID: { type: String, required: true, unique: true },
	CustomerID: { type: Number, required: true },
	Date: { type: String, required: true },
	Service: { type: String, required: true },
	Municipality: { type: String, required: true },
	Status: {
		type: String,
		enum: ["Pending", "Approved", "Completed", "Rejected"],
		default: "Pending",
		required: true
	},
	Details: { type: String, required: false }
}, {
	collection: "ServiceRequests"
})

const ServiceRequest: mongoose.Model<IServiceRequest> = mongoose.model<IServiceRequest>(
	"ServiceRequest", ServiceRequestSchema)

export type RegionalCareArea = "hus" | "eKarjala"

export const getRegionalServiceRequestModel = (
	connection: Connection,
	careArea: RegionalCareArea
): mongoose.Model<IServiceRequest> => {
	const modelName = careArea === "hus" ? "HusServiceRequest" : "EKarjalaServiceRequest"
	const collectionName = careArea === "hus" ? "husServiceRequests" : "eKarjalaServiceRequests"

	if (connection.models[modelName]) {
		return connection.model<IServiceRequest>(modelName)
	}

	return connection.model<IServiceRequest>(modelName, ServiceRequestSchema, collectionName)
}

export { ServiceRequest }
export type { IServiceRequest }
