import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import User from "../models/User.js";

const PASSWORD_ROUNDS = 12;

export function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function createToken(user) {
  return jwt.sign({}, config.JWT_SECRET, {
    subject: user._id.toString(),
    expiresIn: config.JWT_EXPIRES_IN,
    issuer: "featuregate",
    audience: "featuregate-management",
  });
}

export async function registerDeveloper({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, PASSWORD_ROUNDS);
  const user = await User.create({ name, email, passwordHash });

  return {
    user: toPublicUser(user),
    token: createToken(user),
  };
}

export async function loginDeveloper({ email, password }) {
  const user = await User.findOne({ email }).select("+passwordHash");

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return null;
  }

  return {
    user: toPublicUser(user),
    token: createToken(user),
  };
}

export async function findDeveloperById(id) {
  return User.findById(id);
}
