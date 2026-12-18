import mongoose from "mongoose";

export function isTransactionUnsupported(error) {
  return (
    error?.code === 20 ||
    error?.codeName === "IllegalOperation" ||
    /transaction numbers are only allowed|does not support transactions/i.test(error?.message ?? "")
  );
}

export function isDuplicateKeyError(error) {
  return error?.code === 11000;
}

/**
 * Execute an operation inside a MongoDB transaction using a shared session,
 * translating unsupported standalone-topology errors into a 503 response.
 */
export async function runInTransaction(
  operation,
  { ErrorClass = Error, unsupportedMessage, onDuplicateKey } = {},
) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    return result;
  } catch (error) {
    if (isTransactionUnsupported(error)) {
      const mapped = new ErrorClass(
        unsupportedMessage || "This operation requires a MongoDB replica set or sharded cluster with transaction support",
      );
      mapped.status = 503;
      throw mapped;
    }
    if (onDuplicateKey && isDuplicateKeyError(error)) {
      throw onDuplicateKey(error);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
