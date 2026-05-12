// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./.sst/platform/config.d.ts" />

/**
 * SST Ion v3 configuration for npo-template.
 *
 * SETUP: Install SST and initialize the platform types once:
 *   npx sst@3 install
 *
 * SET SECRETS before deploying (per stage):
 *   npx sst secret set <Name> <value> [--stage <stage>]
 *
 * First-time deploy sequence:
 *   1. Set all required secrets listed below (except ProdClientHostname)
 *   2. npx sst deploy --stage production
 *   3. Copy the "ClientUrl" output value
 *   4. npx sst secret set ProdClientHostname <ClientUrl> --stage production
 *   5. npx sst deploy --stage production  (updates server CORS + rebuilds client)
 */
export default $config({
  app(input) {
    return {
      name: "npo-template",
      // Retain resources in production on removal to prevent accidental data loss
      removal: input?.stage === "production" ? "retain" : "remove",
      protect: ["production"].includes(input?.stage ?? ""),
      home: "aws",
    };
  },

  async run() {
    // ─── Firebase client-side SDK ──────────────────────────────────────────────
    // Firebase Console → Project settings → Your apps → Web app → SDK setup
    const firebaseApiKey = new sst.Secret("FirebaseApiKey");
    const firebaseAuthDomain = new sst.Secret("FirebaseAuthDomain");
    const firebaseProjectId = new sst.Secret("FirebaseProjectId");
    const firebaseStorageBucket = new sst.Secret("FirebaseStorageBucket");
    const firebaseMessagingSenderId = new sst.Secret("FirebaseMessagingSenderId");
    const firebaseAppId = new sst.Secret("FirebaseAppId");
    const firebaseMeasurementId = new sst.Secret("FirebaseMeasurementId");

    // Firebase Admin SDK — full service account JSON as a single string:
    //   npx sst secret set FirebaseAdminSdk "$(cat server/config/firebase-adminsdk.json)"
    const firebaseAdminSdk = new sst.Secret("FirebaseAdminSdk");

    // ─── Database ──────────────────────────────────────────────────────────────
    // Defaults assume PostgreSQL (db-pgp.ts). Replace or extend for MySQL/MongoDB.
    const dbHostname = new sst.Secret("DbHostname");
    const dbUsername = new sst.Secret("DbUsername");
    const dbPassword = new sst.Secret("DbPassword");
    const dbName = new sst.Secret("DbName");
    const dbPort = new sst.Secret("DbPort");

    // ─── CORS / client origin ──────────────────────────────────────────────────
    // Set to the deployed CloudFront URL (or a custom domain) so the server
    // accepts requests from the frontend. Update after the first deploy.
    //   npx sst secret set ProdClientHostname https://xxxx.cloudfront.net
    const prodClientHostname = new sst.Secret("ProdClientHostname");

    // ─── Additional secrets ────────────────────────────────────────────────────
    // Add project-specific secrets here, e.g.:
    //   const sendgridApiKey = new sst.Secret("SendgridApiKey");
    //   const stripeSecretKey = new sst.Secret("StripeSecretKey");

    // ─── API: Express server on Lambda ────────────────────────────────────────
    const api = new sst.aws.Function("Api", {
      handler: "server/src/lambda.handler",
      runtime: "nodejs20.x",
      timeout: "29 seconds",
      memory: "512 MB",
      url: true,
      environment: {
        NODE_ENV: "production",
        // Firebase Admin SDK (serialized JSON string)
        FIREBASE_ADMIN_SDK: firebaseAdminSdk.value,
        // CORS: frontend origin the server will accept requests from
        PROD_CLIENT_HOSTNAME: prodClientHostname.value,
        // PostgreSQL connection (PROD_ prefix matches db-pgp.ts convention)
        PROD_DB_HOSTNAME: dbHostname.value,
        PROD_DB_USERNAME: dbUsername.value,
        PROD_DB_PASSWORD: dbPassword.value,
        PROD_DB_NAME: dbName.value,
        PROD_DB_PORT: dbPort.value,
        // Add additional environment variables for extra secrets here
      },
    });

    // ─── Frontend: Vite/React static site ─────────────────────────────────────
    const site = new sst.aws.StaticSite("Client", {
      path: "client",
      build: {
        command: "yarn build",
        output: "dist",
      },
      environment: {
        // Firebase client SDK config
        VITE_FIREBASE_APIKEY: firebaseApiKey.value,
        VITE_FIREBASE_AUTHDOMAIN: firebaseAuthDomain.value,
        VITE_FIREBASE_PROJECTID: firebaseProjectId.value,
        VITE_FIREBASE_STORAGEBUCKET: firebaseStorageBucket.value,
        VITE_FIREBASE_MESSAGINGSENDERID: firebaseMessagingSenderId.value,
        VITE_FIREBASE_APPID: firebaseAppId.value,
        VITE_FIREBASE_MEASUREMENTID: firebaseMeasurementId.value,
        // Backend connection — automatically wired to the deployed Lambda URL
        VITE_BACKEND_HOSTNAME: api.url,
        // Add project-specific VITE_ variables here
      },
    });

    // ─── Outputs ──────────────────────────────────────────────────────────────
    return {
      ClientUrl: site.url,
      ApiUrl: api.url,
    };
  },
});
