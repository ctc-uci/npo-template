import serverless from "serverless-http";

import { app } from "./app";

// Wraps the Express app for AWS Lambda (used by SST in production).
// Local development still runs via server.ts (tsx watch).
export const handler = serverless(app);
