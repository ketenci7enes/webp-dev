import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { connectDatabase } from "./config/database.js";
import { Event } from "./models/event-model.js";
import { User } from "./models/user-model.js";
import { seedEvents } from "./data/seed-events.js";

await connectDatabase();

await Event.deleteMany({});
await User.deleteMany({});

// Parola repoda/loglarda görünmesin: varsayılan rastgele, gerekirse SEED_PASSWORD
const parola = process.env.SEED_PASSWORD || randomBytes(12).toString("hex");
const passwordHash = await bcrypt.hash(parola, 10);

const seedUser = await User.create({
  name: "Seed Kullanıcı",
  email: "seed@kampus.dev",
  passwordHash,
});

const created = await Event.insertMany(
  seedEvents.map((event) => ({ ...event, owner: seedUser._id })),
);
console.log(`${created.length} etkinlik eklendi`);
console.log(`Seed kullanıcı: ${seedUser.email}`);
if (!process.env.SEED_PASSWORD) {
  console.log("Seed parolası rastgele üretildi (SEED_PASSWORD ile belirleyebilirsiniz).");
}

await mongoose.disconnect();
