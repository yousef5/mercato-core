import { Request, Response } from "express";
import { productService } from "../services";
import { ProductResponseDto } from "../dto";

export async function listProducts(
  _req: Request,
  res: Response
): Promise<void> {
  const products = await productService.listProducts();

  const response: ProductResponseDto[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    stock: p.stock,
    createdAt: p.createdAt,
  }));

  res.json({
    status: "success",
    data: response,
  });
}

export async function getProduct(
  req: Request,
  res: Response
): Promise<void> {
  const product = await productService.getProduct(req.params.id);

  res.json({
    status: "success",
    data: {
      id: product.id,
      name: product.name,
      description: product.description,
      price: product.price,
      stock: product.stock,
      createdAt: product.createdAt,
    },
  });
}
