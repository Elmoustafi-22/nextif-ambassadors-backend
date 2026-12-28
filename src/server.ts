import app from "./app";
import { config } from "dotenv";
import connectDB from "./config/db";
import { startTaskReminderCron, stopTaskReminderCron } from "./modules/reminder/taskReminderCron";

config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();
    } catch (error) {
        console.error("Database connection failed", error);
        // Continue to start server even if DB fails, for testing
    }

    startTaskReminderCron();
    const server = app.listen(PORT, () => {
        console.log(`Server is now running on http://localhost:${PORT}`);
    });
    const shutdown = () => {
        void stopTaskReminderCron().finally(() => server.close());
    };
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
}

startServer();
