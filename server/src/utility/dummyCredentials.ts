// Helper functions
import bcrypt from "bcrypt"
import {Admin, IAdmin} from "../models/admin"
import { Staff, IStaff } from "../models/staff";
import {Customer, ICustomer} from "../models/customer"

export const getOrCreateAdmin = async () => {
    const existingAdmin = await Admin.findOne({
        username: "admin"
    });

    if (existingAdmin) {
        return existingAdmin;
    }

    return await Admin.create({
        fullName: "Admin Adminson, the mighty Admin",
        username: "admin",
        password: await bcrypt.hash("apass", 12),
        accessRole: "admin"
    });
};

export const getOrCreateStaff = async () => {
    const existingStaff = await Staff.findOne({
        username: "staff"
    });

    if (existingStaff) {
        existingStaff.careArea = "eKarjala";
        await existingStaff.save();
        return existingStaff;
    }

    return await Staff.create({
        fullName: "Dr. Matti Mattila",
        username: "staff",
        role: "doctor",
        accessRole: "staff",
        speciality: "Super Doctor (Can do anything, for money)",
        municipality: "Lappeenranta",
        careArea: "eKarjala",
        password: await bcrypt.hash("pass", 12)
    });
};

export const getOrCreateCustomer = async (bankNumber: string) => {
    const existingCustomer = await Customer.findOne({
        bankNumber
    });

    if (existingCustomer) {
        if (bankNumber === "67128" && existingCustomer.userID !== 1000000) {
            existingCustomer.userID = 1000000;
            await existingCustomer.save();
        }
        return existingCustomer;
    }

    if (bankNumber !== "67128") {
        return null;
    }

    return await Customer.create({
        userID: 1000000,
        fullName: "Matti Virtanen",
        address: "Keskuskatu 12, 54100 Lappeenranta",
        dateOfBirth: new Date("1995-03-14T00:00:00.000Z"),
        bankNumber,
        password: await bcrypt.hash("9273", 12),
        accessRole: "customer"
    });
};