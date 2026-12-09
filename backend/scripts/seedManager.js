require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/user");
const connectDB = require("../config/db");

const seedManager = async () => {
    try {
        const name = process.env.MANAGER_NAME?.trim();
        const email = process.env.MANAGER_EMAIL
            ?.trim().toLowerCase();
        const password = process.env.MANAGER_PASSWORD;

        if (!name || !email || !password) {
            throw new Error(
                "Manager credentials are not configured"
            );
        }

        if (name.length < 2 || name.length > 100) {
            throw new Error("Invalid manager name");
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(email) || email.length > 254) {
            throw new Error("Invalid manager email");
        }

        if (
            password.length < 8 ||
            password.length > 32 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            throw new Error("Invalid manager password length");
        }

        await connectDB();
        await User.init();
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            if (existingUser.role !== "MANAGER") {
                throw new Error(
                    "Email is already associated with a staff account"
                );
            }

            console.log("Manager account already exists");
            return;
        }
        const passwordHash = await bcrypt.hash(password, 12);

        const manager = await User.create({
            name,
            email,
            passwordHash,
            role: "MANAGER"
        });

        console.log("Manager account created successfully");
        console.log({
            id: manager._id.toString(),
            name: manager.name,
            email: manager.email,
            role: manager.role
        });

    } catch (error) {
        console.error("Manager initialization failed:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

seedManager();