import app from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { config } from "./config/env.js";

let server;

async function start() {
  try {
    await connectDatabase();
    console.log("Connected to MongoDB");
  } catch (error) {
    console.error(
      "MongoDB connection unavailable on startup; continuing in degraded mode:",
      error.message,
    );
  }

  server = app.listen(config.PORT, () => {
    console.log(`FeatureGate API listening on port ${config.PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`${signal} received; shutting down`);

  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  await disconnectDatabase();
  process.exit(0);
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

start().catch((error) => {
  console.error("Unable to start FeatureGate API:", error.message);
  process.exitCode = 1;
});
