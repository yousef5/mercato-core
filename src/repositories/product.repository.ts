import { db } from "../db";
import { products } from "../db/schema";
import { eq } from "drizzle-orm";

export interface CreateProductData {
  name: string;
  description?: string | null;
  price: string;
  stock: number;
}

export interface UpdateProductData {
  name?: string;
  description?: string | null;
  price?: string;
  stock?: number;
}

export interface ProductResult {
  id: string;
  name: string;
  description: string | null;
  price: string;
  stock: number;
  createdAt: Date;
  updatedAt: Date;
}

export const productRepository = {
  async findAll(): Promise<ProductResult[]> {
    return db.query.products.findMany({
      orderBy: (products, { desc }) => [desc(products.createdAt)],
    });
  },

  async findById(id: string): Promise<ProductResult | undefined> {
    return db.query.products.findFirst({
      where: eq(products.id, id),
    });
  },

  async findByIds(ids: string[]): Promise<ProductResult[]> {
    const results: ProductResult[] = [];
    for (const id of ids) {
      const product = await db.query.products.findFirst({
        where: eq(products.id, id),
      });
      if (product) results.push(product);
    }
    return results;
  },

  async create(data: CreateProductData): Promise<ProductResult> {
    const [product] = await db
      .insert(products)
      .values({
        name: data.name,
        description: data.description || null,
        price: data.price,
        stock: data.stock,
      })
      .returning();
    return product;
  },

  async update(id: string, data: UpdateProductData): Promise<ProductResult> {
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.price !== undefined) updateData.price = data.price;
    if (data.stock !== undefined) updateData.stock = data.stock;

    const [updatedProduct] = await db
      .update(products)
      .set(updateData)
      .where(eq(products.id, id))
      .returning();
    return updatedProduct;
  },

  async updateStock(id: string, newStock: number): Promise<void> {
    await db
      .update(products)
      .set({ stock: newStock, updatedAt: new Date() })
      .where(eq(products.id, id));
  },

  async delete(id: string): Promise<void> {
    await db.delete(products).where(eq(products.id, id));
  },
};
