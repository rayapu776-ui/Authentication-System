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

        const accessToken = jwt.sign(
            {
                id: user._id
            },
            config.JWT_SECRET,
            {
                expiresIn: "15m"
            }
        );

        const refreshToken = jwt.sign(
            {
                id: user._id
            },
            config.JWT_SECRET,
            {
                expiresIn: "15d"
            }
        );

        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: true,
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        return res.status(201).json({
            message: "User registered successfully",
            user: {
                username: user.username,
                email: user.email
            },
            accessToken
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

export async function getMe(req, res) {
    try {
        const token = req.headers.authorization?.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                message: "Token not found"
            });
        }

        const decoded = jwt.verify(token, config.JWT_SECRET);

        const user = await userModel.findById(decoded.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            message: "User fetched successfully",
            user: {
                username: user.username,
                email: user.email
            }
        });
    } catch (err) {
        if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
            return res.status(401).json({
                message: "Invalid or expired token"
            });
        }
        console.error("GetMe error:", err.message);
        return res.status(500).json({
            message: "Internal server error"
        });
    }
}

export async function refreshToken(req, res) {
    try {
        const token = req.cookies?.refreshToken;

        if (!token) {
            return res.status(401).json({
                message: "Refresh token not found"
            });
        }

        const decoded = jwt.verify(token, config.JWT_SECRET);

        const accessToken = jwt.sign(
            {
                id: decoded.id
            },
            config.JWT_SECRET,
            {
                expiresIn: "15m"
            }
        );

        const newrefreshToken = jwt.sign({
             id: decoded.id
        },
         config.JWT_SECRET,
            {
                expiresIn: "15m"
            }
    )

        res.cookie("refreshToken" , newrefreshToken , {
            httpOnly : true ,
            secure : true ,
            sameSite : "strict",
            maxAge : 7 * 24 * 60 * 60 * 1000 // 7 days
        })

        return res.status(200).json({
            message: "Access token refreshed successfully",
            accessToken
        });
    } catch (err) {
        if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
            return res.status(401).json({
                message: "Invalid or expired refresh token"
            });
        }
        console.error("Refresh token error:", err.message);
        return res.status(500).json({
            message: "Internal server error"
        });
    }
}
