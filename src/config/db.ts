import mongoose from "mongoose";
import * as dns from "node:dns";

const isSrvLookupError = (error: unknown): boolean => {
    if (!error || typeof error !== "object") return false;
    const details = error as { syscall?: string; message?: string };
    return details.syscall === "querySrv" || Boolean(details.message?.includes("querySrv"));
};

const connectDB = async (): Promise<void> => {
    try {
        const uri = process.env.MONGODB_URI;
        if (!uri) throw new Error("MONGODB_URI is not configured");
        const configuredServers = process.env.MONGODB_DNS_SERVERS?.split(",").map(s => s.trim()).filter(Boolean);
        if (configuredServers?.length && uri.startsWith("mongodb+srv://")) {
            dns.setServers(configuredServers);
        }
        let conn;
        try {
            conn = await mongoose.connect(uri);
        } catch (error) {
            // Some Windows development DNS resolvers refuse SRV queries.
            // Production keeps the deployment's DNS configuration unless explicitly set.
            if (process.env.NODE_ENV === "production" || configuredServers?.length ||
                !uri.startsWith("mongodb+srv://") || !isSrvLookupError(error)) throw error;
            console.warn("MongoDB SRV lookup failed. Retrying with development DNS resolvers.");
            dns.setServers(["1.1.1.1", "8.8.8.8"]);
            conn = await mongoose.connect(uri);
        }
        console.log(`MongoDB connected successfully: ${conn.connection.host}/${conn.connection.name}`)
    } catch (error) {
        console.error('MongoDB connection failed', error);
        process.exit(1)
    }
}

export default connectDB;
