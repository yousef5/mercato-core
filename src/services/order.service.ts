import {
  userRepository,
  paymentMethodRepository,
  productRepository,
  orderRepository,
} from "../repositories";
import { stripeService } from "./stripe.service";
import { NotFoundError, ValidationError } from "../utils/errors";
import {
  OrderItemDto,
  OrderResponseDto,
  OrderWithItemsResponseDto,
} from "../dto";

export interface CreateOrderInput {
  userId: string;
  items: OrderItemDto[];
  paymentMethodId: string;
}

export const orderService = {
  async createOrder(input: CreateOrderInput): Promise<OrderResponseDto> {
    const { userId, items, paymentMethodId } = input;

    // Get user
    const user = await userRepository.findById(userId);
    if (!user?.stripeCustomerId) {
      throw new ValidationError("User has no Stripe customer ID");
    }

    // Verify payment method belongs to user
    const paymentMethod = await paymentMethodRepository.findByIdAndUserId(
      paymentMethodId,
      userId
    );
    if (!paymentMethod) {
      throw new NotFoundError("Payment method not found");
    }

    // Get products and calculate total
    let totalAmount = 0;
    const orderItemsData: {
      productId: string;
      quantity: number;
      priceAtPurchase: string;
      currentStock: number;
    }[] = [];

    for (const item of items) {
      const product = await productRepository.findById(item.productId);
      if (!product) {
        throw new NotFoundError(`Product ${item.productId} not found`);
      }

      if (product.stock < item.quantity) {
        throw new ValidationError(
          `Insufficient stock for product ${product.name}`
        );
      }

      const itemTotal = Number(product.price) * item.quantity;
      totalAmount += itemTotal;

      orderItemsData.push({
        productId: item.productId,
        quantity: item.quantity,
        priceAtPurchase: product.price,
        currentStock: product.stock,
      });
    }

    // Create payment intent
    const paymentIntent = await stripeService.createPaymentIntent(
      totalAmount,
      user.stripeCustomerId,
      paymentMethod.stripePaymentMethodId
    );

    if (paymentIntent.status !== "succeeded") {
      throw new ValidationError("Payment failed");
    }

    // Create order
    const order = await orderRepository.create({
      userId,
      totalAmount: totalAmount.toFixed(2),
      stripePaymentIntentId: paymentIntent.id,
      status: "completed",
    });

    // Create order items and update stock
    for (const item of orderItemsData) {
      await orderRepository.createOrderItem({
        orderId: order.id,
        productId: item.productId,
        quantity: item.quantity,
        priceAtPurchase: item.priceAtPurchase,
      });

      // Update product stock
      await productRepository.updateStock(
        item.productId,
        item.currentStock - item.quantity
      );
    }

    return {
      id: order.id,
      totalAmount: order.totalAmount,
      status: order.status,
      createdAt: order.createdAt,
    };
  },

  async getOrdersByUserId(userId: string): Promise<OrderWithItemsResponseDto[]> {
    const userOrders = await orderRepository.findByUserId(userId);

    return userOrders.map((order) => ({
      id: order.id,
      totalAmount: order.totalAmount,
      status: order.status,
      createdAt: order.createdAt,
      items: order.items.map((item) => ({
        productId: item.productId,
        productName: item.product.name,
        quantity: item.quantity,
        priceAtPurchase: item.priceAtPurchase,
      })),
    }));
  },
};
