import mongoose from "mongoose";
import { env } from "./env.js";

const READY_STATE_LABELS = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

export async function connectDB(uri = env.MONGODB_URI) {
  mongoose.set("strictQuery", true);

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    autoIndex: env.NODE_ENV !== "production",
  });

  if (env.NODE_ENV !== "test") {
    const { host, name } = mongoose.connection;
    console.info(`[db] Connected to MongoDB (${host}/${name})`);
  }

  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    if (env.NODE_ENV !== "test") {
      console.info("[db] Disconnected from MongoDB");
    }
  }
}

export function getDbStatus() {
  const state = mongoose.connection.readyState;
  return {
    connected: state === 1,
    state: READY_STATE_LABELS[state] || "unknown",
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
  };
}
