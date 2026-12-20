import { Connection } from "mongoose"
import {
    getMedicalRecordModel,
    RegionalCareArea
} from "../models/medicalRecord"

// Updates a medical record only if the incoming data is newer.
export async function updateMedicalRecordNotes(
    connection: Connection,
    partitionName: string,
    recordId: number,
    careArea: RegionalCareArea,
    notes: string,
    timestamp: Date
): Promise<boolean> {

    const MedicalRecord = getMedicalRecordModel(
        connection,
        partitionName
    )

    const result = await MedicalRecord.updateOne(
        {
            recordId,
            careArea,
            updatedAt: { $lt: timestamp }
        },
        {
            $set: {
                notes,
                updatedAt: timestamp
            }
        },
        {
            timestamps: false,
            runValidators: true
        }
    )

    return result.matchedCount === 1
}