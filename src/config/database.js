import dns from "node:dns";
import mongoose from "mongoose";
import config from "./config.js";

async function connectDb() {
    if (!config.MONGO_URL) {
        throw new Error("MONGO_URL is not defined in environment variables");
    }

    try {
        await mongoose.connect(config.MONGO_URL);
    } catch (err) {
        if (err?.syscall === "querySrv" && err?.code === "ECONNREFUSED") {
            dns.setServers(["8.8.8.8", "1.1.1.1"]);
            await mongoose.connect(config.MONGO_URL);
        } else {
            throw err;
        }
    }

    if (mongoose.connection.listenerCount("error") === 0) {
        mongoose.connection.on("error", (err) => {
            console.error("MongoDB connection error:", err.message);
        });
    }

    console.log("Connected to Db");
}

export default connectDb;

