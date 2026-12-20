import { Connection, Document, Model, Schema } from "mongoose"

export type RegionalCareArea = "HUS" | "eKarjala"

interface IMedicalRecord extends Document {
    recordId: number
    customerId: number
    date: Date
    record: string
    recordedBy: string
    municipality: string
    careArea: RegionalCareArea
    details?: string
    notes?: string
    createdAt: Date
    updatedAt: Date
}

const MedicalRecordSchema = new Schema<IMedicalRecord>({
    recordId: { type: Number, required: true },
    customerId: { type: Number, required: true },
    date: { type: Date, required: true },
    record: { type: String, required: true },
    recordedBy: { type: String, required: true },
    municipality: { type: String, required: true },
    careArea: {
        type: String,
        enum: ["HUS", "eKarjala"],
        required: true
    },
    details: { type: String, required: false },
    notes: { type: String, required: false }
}, {
    timestamps: true,
    autoCreate: false,
    autoIndex: false
})

// Return the medical record model for the specified partition.
export const getMedicalRecordModel = (
    connection: Connection,
    collectionName: string
): Model<IMedicalRecord> => {
    if (!/^medicalrecords_(adult|minor)_\d{4}_(0[1-9]|1[0-2])$/.test(collectionName)) {
        throw new Error("Invalid medical record partition")
    }

    if (connection.models[collectionName]) {
        return connection.model<IMedicalRecord>(collectionName)
    }

    return connection.model<IMedicalRecord>(
        collectionName,
        MedicalRecordSchema,
        collectionName
    )
}

export type { IMedicalRecord }