import dotenv from "dotenv";
import app from "./app.js";
import { initializeCatalog } from "./services/catalogService.js";
import { initializeSalesSchema } from "./services/salesService.js";
import { initializeUsers } from "./services/userService.js";

dotenv.config();

const port = Number(process.env.PORT || 5000);

async function startServer() {
  await initializeCatalog();
  await initializeSalesSchema();
  await initializeUsers();

  app.listen(port, () => {
    console.log(`Hero Stationary API running on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start Hero Stationary API.", error);
  process.exit(1);
});
