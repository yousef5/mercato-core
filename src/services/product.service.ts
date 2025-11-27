import { productRepository } from "../repositories";
import { NotFoundError } from "../utils/errors";
import { CreateProductDto, UpdateProductDto } from "../dto";

export interface ProductResult {
  id: string;
  name: string;
  description: string | null;
  price: string;
  stock: number;
  createdAt: Date;
  updatedAt: Date;
}

export const productService = {
  async listProducts(): Promise<ProductResult[]> {
    return productRepository.findAll();
  },

  async getProduct(id: string): Promise<ProductResult> {
    const product = await productRepository.findById(id);
    if (!product) {
      throw new NotFoundError("Product not found");
    }
    return product;
  },

  async createProduct(input: CreateProductDto): Promise<ProductResult> {
    return productRepository.create({
      name: input.name,
      description: input.description || null,
      price: input.price.toFixed(2),
      stock: input.stock,
    });
  },

  async updateProduct(
    id: string,
    input: UpdateProductDto
  ): Promise<ProductResult> {
    // Check if product exists
    const existingProduct = await productRepository.findById(id);
    if (!existingProduct) {
      throw new NotFoundError("Product not found");
    }

    const updateData: {
      name?: string;
      description?: string | null;
      price?: string;
      stock?: number;
    } = {};

    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined)
      updateData.description = input.description;
    if (input.price !== undefined) updateData.price = input.price.toFixed(2);
    if (input.stock !== undefined) updateData.stock = input.stock;

    return productRepository.update(id, updateData);
  },

  async deleteProduct(id: string): Promise<void> {
    // Check if product exists
    const existingProduct = await productRepository.findById(id);
    if (!existingProduct) {
      throw new NotFoundError("Product not found");
    }

    await productRepository.delete(id);
  },
};
