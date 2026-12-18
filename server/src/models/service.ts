// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IService extends Document {
	service: string
	RecordedBy: string
	Municipality: string
	Details: string
}

let serviceSchema = new Schema({
	service: {type: String, required: true},
	RecordedBy: {type: String, required: true},
	Municipality: {type: String, required: true},
	Details: {type: String, required: false}
}, {
	collection: "Services"
})


const Service: mongoose.Model<IService> = mongoose.model<IService>(
	"Service", serviceSchema)

export { Service }
export type { IService }