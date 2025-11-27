import { Request, Response } from "express";
import {
  createProductDto,
  updateProductDto,
  salesReportQueryDto,
} from "../dto";
import { productService, salesService } from "../services";

export async function createProduct(
  req: Request,
  res: Response
): Promise<void> {
  const input = createProductDto.parse(req.body);
  const product = await productService.createProduct(input);

  res.status(201).json({
    status: "success",
    data: { product },
  });
}

export async function updateProduct(
  req: Request,
  res: Response
): Promise<void> {
  const { id } = req.params;
  const input = updateProductDto.parse(req.body);

  const product = await productService.updateProduct(id, input);

  res.json({
    status: "success",
    data: { product },
  });
}

export async function deleteProduct(
  req: Request,
  res: Response
): Promise<void> {
  const { id } = req.params;

  await productService.deleteProduct(id);

  res.json({
    status: "success",
    message: "Product deleted",
  });
}

export async function getSalesReport(
  req: Request,
  res: Response
): Promise<void> {
  const query = salesReportQueryDto.parse(req.query);

  const report = await salesService.getSalesReport({
    from: query.from,
    to: query.to,
    userName: query.user_name,
  });

  res.json({
    status: "success",
    data: report,
  });
}
