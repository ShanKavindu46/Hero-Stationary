import crypto from "crypto";

const iterations = 120000;
const keyLength = 64;
const digest = "sha512";

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = await derivePassword(password, salt);
  return `${iterations}:${salt}:${hash}`;
}

export async function verifyPassword(password, passwordHash) {
  if (typeof passwordHash !== "string") {
    return false;
  }

  const [storedIterations, salt, storedHash] = passwordHash.split(":");
  const parsedIterations = Number(storedIterations);

  if (!Number.isInteger(parsedIterations) || !salt || !storedHash) {
    return false;
  }

  const derivedHash = await derivePassword(password, salt, parsedIterations);
  const storedBuffer = Buffer.from(storedHash, "hex");
  const derivedBuffer = Buffer.from(derivedHash, "hex");

  if (storedBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(storedBuffer, derivedBuffer);
}

function derivePassword(password, salt, rounds = iterations) {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, rounds, keyLength, digest, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(derivedKey.toString("hex"));
    });
  });
}
