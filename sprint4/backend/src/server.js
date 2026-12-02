import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";

if (!process.env.JWT_SECRET) {
  console.error(
    "JWT_SECRET tanımlı değil. .env dosyasına JWT_SECRET ekleyip sunucuyu yeniden başlatın.",
  );
  process.exit(1);
}

if (!process.env.JWT_EXPIRES_IN) {
  console.error(
    "JWT_EXPIRES_IN tanımlı değil. .env dosyasına JWT_EXPIRES_IN (örn. 1h) ekleyin.",
  );
  process.exit(1);
}

const PORT = process.env.PORT || 3000;

try {
  await connectDatabase();
  app.listen(PORT, () =>
    console.log(`API: http://localhost:${PORT}`));
} catch (err) {
  console.error(`Bağlanılamadı: ${err.message}`);
  process.exit(1);
}
