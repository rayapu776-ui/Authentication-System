import app from "./src/app.js";
import config from "./src/config/config.js";
import connectDb from "./src/config/database.js";

async function startServer() {
    await connectDb();

    const server = app.listen(config.PORT, (err) => {
        if (err) {
            console.error("Server error:", err.message);
            return;
        }

        console.log(`Server is running on port ${config.PORT}`);
        server.on("error", (serverErr) => {
            console.error("Server error:", serverErr.message);
        });
    });
}

startServer().catch((err) => {
    console.error("Failed to start server:", err.message);
});



