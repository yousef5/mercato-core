import "dotenv/config";
import { db } from "./index";
import { users, products } from "./schema";
import bcrypt from "bcryptjs";

async function seed() {
  console.log("🌱 Seeding database...");

  // Create admin user
  const adminPassword = await bcrypt.hash("admin123", 12);
  const [admin] = await db
    .insert(users)
    .values({
      email: "admin@mercato.com",
      password: adminPassword,
      name: "Admin User",
      role: "admin",
      stripeCustomerId: null,
    })
    .onConflictDoNothing()
    .returning();

  if (admin) {
    console.log("✅ Admin user created:", admin.email);
  } else {
    console.log("ℹ️  Admin user already exists");
  }

  // Create test user
  const userPassword = await bcrypt.hash("user123", 12);
  const [testUser] = await db
    .insert(users)
    .values({
      email: "user@mercato.com",
      password: userPassword,
      name: "Test User",
      role: "user",
      stripeCustomerId: null,
    })
    .onConflictDoNothing()
    .returning();

  if (testUser) {
    console.log("✅ Test user created:", testUser.email);
  } else {
    console.log("ℹ️  Test user already exists");
  }

  // Create sample products
  const sampleProducts = [
    { name: "Laptop", description: "High-performance laptop", price: "999.99", stock: 50 },
    { name: "Smartphone", description: "Latest smartphone model", price: "699.99", stock: 100 },
    { name: "Headphones", description: "Wireless noise-canceling", price: "299.99", stock: 200 },
    { name: "Keyboard", description: "Mechanical gaming keyboard", price: "149.99", stock: 150 },
    { name: "Mouse", description: "Ergonomic wireless mouse", price: "79.99", stock: 300 },
  ];

  for (const product of sampleProducts) {
    const [created] = await db
      .insert(products)
      .values(product)
      .onConflictDoNothing()
      .returning();

    if (created) {
      console.log("✅ Product created:", created.name);
    }
  }

  console.log("\n🎉 Seeding completed!");
  console.log("\n📝 Test Credentials:");
  console.log("   Admin: admin@mercato.com / admin123");
  console.log("   User:  user@mercato.com / user123");

  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seeding failed:", err);
  process.exit(1);
});
