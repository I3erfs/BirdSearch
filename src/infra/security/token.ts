import { createHmac, timingSafeEqual } from "node:crypto";

export interface AuthTokenPayload {
  readonly userId: string;
  readonly tenantId: string;
  readonly role: string;
  readonly exp: number;
}

export function signAuthToken(
  payload: Omit<AuthTokenPayload, "exp">,
  secret: string,
  ttlSeconds: number = 60 * 60 * 24
): string {
  const fullPayload: AuthTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };

  const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString(
    "base64url"
  );
  const signature = createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");

  return `${encodedPayload}.${signature}`;
}

export function verifyAuthToken(
  token: string,
  secret: string
): AuthTokenPayload | null {
  const parts = token.split(".");
  const encodedPayload = parts[0];
  const signature = parts[1];

  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");

  const sigBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (
    sigBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(sigBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf-8")
    ) as AuthTokenPayload;

    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.tenantId !== "string" ||
      typeof parsed.role !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}