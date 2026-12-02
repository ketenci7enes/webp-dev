import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../models/user-model.js";

const GECERSIZ_GIRIS = "Invalid email or password";

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

// POST /auth/register
export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body ?? {};
    if (!name || !email || !password) {
      return res.status(400)
        .json({ error: { message: "name, email and password are required" } });
    }
    if (typeof password !== "string" || password.length < 6) {
      return res.status(400)
        .json({ error: { message: "Password must be at least 6 characters" } });
    }
    const temizEmail = normalizeEmail(email);
    if (!temizEmail) {
      return res.status(400)
        .json({ error: { message: "name, email and password are required" } });
    }

    const mevcut = await User.findOne({ email: temizEmail });
    if (mevcut) {
      return res.status(409)
        .json({ error: { message: "Email already registered" } });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email: temizEmail, passwordHash });
    res.status(201).json(user);
  } catch (err) {
    if (err?.code === 11000) { // ayni e-posta es zamanli kayit
      return res.status(409)
        .json({ error: { message: "Email already registered" } });
    }
    if (err.name === "ValidationError") {
      return res.status(400)
        .json({ error: { message: err.message } });
    }
    next(err);
  }
}

// POST /auth/login
export async function login(req, res, next) {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" ||
      !email || !password) {
      return res.status(401).json({ error: { message: GECERSIZ_GIRIS } });
    }

    const user = await User.findOne({ email: normalizeEmail(email) });
    if (!user) {
      return res.status(401).json({ error: { message: GECERSIZ_GIRIS } });
    }

    const uyuyor = await bcrypt.compare(password, user.passwordHash);
    if (!uyuyor) {
      return res.status(401).json({ error: { message: GECERSIZ_GIRIS } });
    }

    const token = jwt.sign(
      { sub: user._id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN },
    );
    res.status(200).json({ token, user });
  } catch (err) {
    next(err);
  }
}

// GET /auth/me
export async function me(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.user.id)) {
      return res.status(401).json({ error: { message: "Unauthorized" } });
    }
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(401).json({ error: { message: "Unauthorized" } });
    }
    res.json(user);
  } catch (err) {
    next(err);
  }
}
