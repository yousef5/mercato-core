import { db } from "../db";
import { refreshTokens } from "../db/schema";
import { eq, and, isNull, lt } from "drizzle-orm";

export interface CreateRefreshTokenData {
  userId: string;
  token: string;
  expiresAt: Date;
}

export interface RefreshTokenResult {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  createdAt: Date;
  revokedAt: Date | null;
}

export const refreshTokenRepository = {
  async create(data: CreateRefreshTokenData): Promise<RefreshTokenResult> {
    const [token] = await db
      .insert(refreshTokens)
      .values(data)
      .returning();
    return token;
  },

  async findByToken(token: string): Promise<RefreshTokenResult | undefined> {
    return db.query.refreshTokens.findFirst({
      where: and(
        eq(refreshTokens.token, token),
        isNull(refreshTokens.revokedAt)
      ),
    });
  },

  async findValidByToken(token: string): Promise<RefreshTokenResult | undefined> {
    const result = await db.query.refreshTokens.findFirst({
      where: and(
        eq(refreshTokens.token, token),
        isNull(refreshTokens.revokedAt)
      ),
    });

    // Check if token is expired
    if (result && result.expiresAt < new Date()) {
      return undefined;
    }

    return result;
  },

  async revokeByToken(token: string): Promise<void> {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.token, token));
  },

  async revokeAllByUserId(userId: string): Promise<void> {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.userId, userId),
          isNull(refreshTokens.revokedAt)
        )
      );
  },

  async deleteExpired(): Promise<void> {
    await db
      .delete(refreshTokens)
      .where(lt(refreshTokens.expiresAt, new Date()));
  },
};
