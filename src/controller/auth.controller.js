import userModel from "../models/user.model.js";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import config from "../config/config.js";

export async function register(req, res) {
    try {
        const { username, email, password } = req.body || {};

        if (!username || !email || !password) {
            return res.status(400).json({
                message: "Username, email, and password are required"
            });
        }

        const isAlreadyRegistered = await userModel.findOne({
            $or: [
                { username },
                { email }
            ]
        });

        if (isAlreadyRegistered) {
            return res.status(409).json({
                message: "User or email already exists"
            });
        }

        const hashedPassword = crypto.createHash("sha256").update(password).digest("hex");

        const user = await userModel.create({
            username,
            email,
            password: hashedPassword
        });

        const token = jwt.sign(
            {
                id: user._id
            },
            config.JWT_SECRET,
            {
                expiresIn: "3h"
            }
        );

        return res.status(201).json({
            message: "User registered successfully",
            user: {
                username: user.username,
                email: user.email
            },
            token
        });
    } catch (err) {
        if (err?.code === 11000) {
            return res.status(409).json({
                message: "User or email already exists"
            });
        }
        if (err?.name === "ValidationError") {
            return res.status(400).json({
                message: err.message
            });
        }
        console.error("Register error:", err.message);
        return res.status(500).json({
            message: "Internal server error"
        });
    }
}
