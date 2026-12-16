// Muokatkaa oman tarpeen mukaan
import mongoose, {Document, Schema} from "mongoose"

interface IServices extends Document {
	serviceName: string
	municipality: string
	location: string
}

let serviceSchema = new Schema({
	serviceName: {type: String, required: true},
	municipality: {type: String, required: true},
	location: {type: String, required: true},
})                                                


const Services: mongoose.Model<IServices> = mongoose.model<IServices>(
	"Services", serviceSchema)

export { Services }
export type { IServices }