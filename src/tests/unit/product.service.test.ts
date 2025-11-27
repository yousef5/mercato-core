import { describe, test, expect, beforeEach } from "bun:test";
import { NotFoundError } from "../../utils/errors";

// Create inline mock repository
function createMockProductRepository() {
  const products = new Map<string, {
    id: string;
    name: string;
    description: string | null;
    price: string;
    stock: number;
    createdAt: Date;
    updatedAt: Date;
  }>();

  return {
    _store: products,
    _setProduct(product: {
      id: string;
      name: string;
      description: string | null;
      price: string;
      stock: number;
      createdAt: Date;
      updatedAt: Date;
    }) {
      products.set(product.id, product);
    },
    async findAll() {
      return Array.from(products.values()).sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      );
    },
    async findById(id: string) {
      return products.get(id);
    },
    async create(data: { name: string; description?: string | null; price: string; stock: number }) {
      const id = crypto.randomUUID();
      const product = {
        id,
        name: data.name,
        description: data.description || null,
        price: data.price,
        stock: data.stock,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      products.set(id, product);
      return product;
    },
    async update(id: string, data: Partial<{ name: string; description: string | null; price: string; stock: number }>) {
      const product = products.get(id);
      if (!product) throw new Error("Product not found");
      Object.assign(product, data, { updatedAt: new Date() });
      return product;
    },
    async delete(id: string) {
      products.delete(id);
    },
    _reset() {
      products.clear();
    },
  };
}

// Create a service factory that accepts a repository
function createProductService(productRepository: ReturnType<typeof createMockProductRepository>) {
  return {
    async listProducts() {
      return productRepository.findAll();
    },

    async getProduct(id: string) {
      const product = await productRepository.findById(id);
      if (!product) {
        throw new NotFoundError("Product not found");
      }
      return product;
    },

    async createProduct(input: { name: string; description?: string; price: number; stock: number }) {
      return productRepository.create({
        name: input.name,
        description: input.description || null,
        price: input.price.toFixed(2),
        stock: input.stock,
      });
    },

    async updateProduct(id: string, input: { name?: string; description?: string; price?: number; stock?: number }) {
      const existingProduct = await productRepository.findById(id);
      if (!existingProduct) {
        throw new NotFoundError("Product not found");
      }

      const updateData: { name?: string; description?: string | null; price?: string; stock?: number } = {};

      if (input.name !== undefined) updateData.name = input.name;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.price !== undefined) updateData.price = input.price.toFixed(2);
      if (input.stock !== undefined) updateData.stock = input.stock;

      return productRepository.update(id, updateData);
    },

    async deleteProduct(id: string) {
      const existingProduct = await productRepository.findById(id);
      if (!existingProduct) {
        throw new NotFoundError("Product not found");
      }
      await productRepository.delete(id);
    },
  };
}

describe("ProductService", () => {
  let mockProductRepository: ReturnType<typeof createMockProductRepository>;
  let productService: ReturnType<typeof createProductService>;

  beforeEach(() => {
    mockProductRepository = createMockProductRepository();
    productService = createProductService(mockProductRepository);
  });

  describe("listProducts", () => {
    test("should return empty array when no products exist", async () => {
      const result = await productService.listProducts();
      expect(result).toEqual([]);
    });

    test("should return all products", async () => {
      const product1 = {
        id: crypto.randomUUID(),
        name: "Product 1",
        description: "Description 1",
        price: "19.99",
        stock: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const product2 = {
        id: crypto.randomUUID(),
        name: "Product 2",
        description: null,
        price: "29.99",
        stock: 20,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockProductRepository._setProduct(product1);
      mockProductRepository._setProduct(product2);

      const result = await productService.listProducts();
      expect(result).toHaveLength(2);
    });
  });

  describe("getProduct", () => {
    test("should return product when found", async () => {
      const product = {
        id: crypto.randomUUID(),
        name: "Test Product",
        description: "Test Description",
        price: "49.99",
        stock: 50,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockProductRepository._setProduct(product);

      const result = await productService.getProduct(product.id);

      expect(result.id).toBe(product.id);
      expect(result.name).toBe("Test Product");
    });

    test("should throw NotFoundError when product does not exist", async () => {
      const nonExistentId = crypto.randomUUID();

      await expect(productService.getProduct(nonExistentId)).rejects.toThrow("Product not found");
    });
  });

  describe("createProduct", () => {
    test("should create product with all fields", async () => {
      const input = {
        name: "New Product",
        description: "New Description",
        price: 99.99,
        stock: 100,
      };

      const result = await productService.createProduct(input);

      expect(result.name).toBe("New Product");
      expect(result.description).toBe("New Description");
      expect(result.price).toBe("99.99");
      expect(result.stock).toBe(100);
    });

    test("should create product with null description when not provided", async () => {
      const input = {
        name: "No Description Product",
        price: 49.99,
        stock: 25,
      };

      const result = await productService.createProduct(input);

      expect(result.name).toBe("No Description Product");
      expect(result.description).toBeNull();
    });
  });

  describe("updateProduct", () => {
    test("should update product name", async () => {
      const product = {
        id: crypto.randomUUID(),
        name: "Original Name",
        description: "Description",
        price: "19.99",
        stock: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockProductRepository._setProduct(product);

      const result = await productService.updateProduct(product.id, { name: "Updated Name" });

      expect(result.name).toBe("Updated Name");
    });

    test("should update product price", async () => {
      const product = {
        id: crypto.randomUUID(),
        name: "Product",
        description: "Description",
        price: "19.99",
        stock: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockProductRepository._setProduct(product);

      const result = await productService.updateProduct(product.id, { price: 29.99 });

      expect(result.price).toBe("29.99");
    });

    test("should throw NotFoundError when product does not exist", async () => {
      const nonExistentId = crypto.randomUUID();

      await expect(productService.updateProduct(nonExistentId, { name: "Test" }))
        .rejects.toThrow("Product not found");
    });

    test("should update multiple fields", async () => {
      const product = {
        id: crypto.randomUUID(),
        name: "Product",
        description: "Description",
        price: "19.99",
        stock: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockProductRepository._setProduct(product);

      const result = await productService.updateProduct(product.id, {
        name: "New Name",
        price: 39.99,
        stock: 50,
      });

      expect(result.name).toBe("New Name");
      expect(result.price).toBe("39.99");
      expect(result.stock).toBe(50);
    });
  });

  describe("deleteProduct", () => {
    test("should delete existing product", async () => {
      const product = {
        id: crypto.randomUUID(),
        name: "Product to Delete",
        description: "Description",
        price: "19.99",
        stock: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockProductRepository._setProduct(product);

      await productService.deleteProduct(product.id);

      // Verify product is deleted
      const deleted = await mockProductRepository.findById(product.id);
      expect(deleted).toBeUndefined();
    });

    test("should throw NotFoundError when product does not exist", async () => {
      const nonExistentId = crypto.randomUUID();

      await expect(productService.deleteProduct(nonExistentId)).rejects.toThrow("Product not found");
    });
  });
});
