// Helper functions
import bcrypt from "bcrypt"
import {Admin, IAdmin} from "../../models/admin"
import { Staff, IStaff } from "../../models/staff";
import {Customer, ICustomer} from "../../models/customer"

export const getOrCreateAdmin = async () => {
    const existingAdmin = await Admin.findOne({
        username: "admin"
    });

    if (existingAdmin) {
        return existingAdmin;
    }

    return await Admin.create({
        fullName: "Test Admin",
        password: await bcrypt.hash("apass", 12),
        accessRole: "admin"
    });
};

export const getOrCreateStaff = async () => {
    const existingStaff = await Staff.findOne({
        username: "staff"
    });

    if (existingStaff) {
        return existingStaff;
    }

    return await Staff.create({
        fullName: "Test Doctor",
        role: "doctor",
        accessRole: "staff",
        speciality: "Eye surgery",
        password: await bcrypt.hash("pass", 12)
    });
};

export const getOrCreateCustomer = async () => {
    const existingCustomer = await Customer.findOne({
        fullName: "Test Customer"
    });

    if (existingCustomer) {
        return existingCustomer;
    }

    return await Customer.create({
        userID: 2,
        fullName: "Matti Mattila",
        address: "Yliopistonkatu 34, 53850 Lappeenranta",
        dateOfBirth: "14.3.1995",
        bankNumber: await bcrypt.hash("67128", 12),
        password: await bcrypt.hash("9273", 12),
        accessRole: "customer"
    });
};