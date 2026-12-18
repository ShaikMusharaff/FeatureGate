import mongoose from "mongoose";

export const DEFAULT_ENVIRONMENTS = Object.freeze([
  Object.freeze({ name: "Development", key: "development" }),
  Object.freeze({ name: "Staging", key: "staging" }),
  Object.freeze({ name: "Production", key: "production" }),
]);

export const DEFAULT_ENVIRONMENT_ORDER = Object.freeze(
  DEFAULT_ENVIRONMENTS.map((environment) => environment.key),
);

export function toPlain(document) {
  return document?.toObject ? document.toObject() : document;
}

export function sortEnvironments(environments) {
  return [...environments].sort(
    (a, b) =>
      DEFAULT_ENVIRONMENT_ORDER.indexOf(a.key) -
      DEFAULT_ENVIRONMENT_ORDER.indexOf(b.key),
  );
}

export function isValidObjectIdHex(id) {
  return mongoose.isObjectIdOrHexString(id);
}
