import { db } from "../db";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";

export interface CreateUserData {
  email: string;
  password: string;
  name: string;
  stripeCustomerId: string;
}

export interface UserResult {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  password: string;
  stripeCustomerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const userRepository = {
  async findByEmail(email: string): Promise<UserResult | undefined> {
    return db.query.users.findFirst({
      where: eq(users.email, email),
    });
  },

  async findById(id: string): Promise<UserResult | undefined> {
    return db.query.users.findFirst({
      where: eq(users.id, id),
    });
  },

  async create(data: CreateUserData): Promise<{
    id: string;
    email: string;
    name: string;
    role: "user" | "admin";
  }> {
    const [newUser] = await db
      .insert(users)
      .values(data)
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
      });
    return newUser;
  },

  async updateStripeCustomerId(
    userId: string,
    stripeCustomerId: string
  ): Promise<void> {
    await db
      .update(users)
      .set({ stripeCustomerId, updatedAt: new Date() })
      .where(eq(users.id, userId));
  },
};
