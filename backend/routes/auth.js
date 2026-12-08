import dotenv from "dotenv";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { findUserByEmail, insertinto } from "../modals/dbmodal.js";

dotenv.config({ path: new URL("../.env", import.meta.url) });

const jwt_secret = process.env.jwt_secret;

if (!jwt_secret) {
  console.error("WARNING: jwt_secret is undefined! Check your .env path and variable name.");
}

const loginroute = async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: "email and password are required" });
  }

  try {
    const user = await findUserByEmail(email.trim());

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const payload = {
      sub: user.id,
      username: user.email,
      role: user.role || "student",
    };

    const token = jwt.sign(payload, jwt_secret, { expiresIn: "1m" });
    return res.status(200).json({ token });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(503).json({ message: "Login failed (check database connection)" });
  }
};

const register = async (req, res) => {
  const { username, email, password } = req.body || {};

  if (!username || !email || !password) {
    return res.status(400).json({ message: "username, email, and password are required" });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const newuser = await insertinto({
      Username: username.trim(),
      Email: email.trim(),
      Password: passwordHash,
    });

    return res.status(201).json({
      user: newuser,
      message: "registered",
    });
  } catch (err) {
    if (err?.code === "23505") {
      return res.status(409).json({ message: "Username or email already exists" });
    }
    console.error("Register error:", err);
    return res.status(503).json({ message: "Registration failed (check database connection)" });
  }
};

export { loginroute, register };
