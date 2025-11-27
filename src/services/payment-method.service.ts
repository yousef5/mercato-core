import { userRepository, paymentMethodRepository } from "../repositories";
import { stripeService } from "./stripe.service";
import { NotFoundError, ValidationError } from "../utils/errors";
import { PaymentMethodResponseDto } from "../dto";

export interface AddPaymentMethodInput {
  userId: string;
  paymentMethodId: string;
}

export const paymentMethodService = {
  async addPaymentMethod(
    input: AddPaymentMethodInput
  ): Promise<PaymentMethodResponseDto> {
    const { userId, paymentMethodId } = input;

    // Get user's Stripe customer ID
    const user = await userRepository.findById(userId);
    if (!user?.stripeCustomerId) {
      throw new ValidationError("User has no Stripe customer ID");
    }

    // Attach payment method to customer in Stripe
    const stripePaymentMethod = await stripeService.attachPaymentMethod(
      user.stripeCustomerId,
      paymentMethodId
    );

    const card = stripePaymentMethod.card!;

    // Check if this is the first payment method
    const existingCount = await paymentMethodRepository.countByUserId(userId);

    // Save payment method to database
    const newPaymentMethod = await paymentMethodRepository.create({
      userId,
      stripePaymentMethodId: stripePaymentMethod.id,
      last4: card.last4,
      brand: card.brand,
      expMonth: card.exp_month,
      expYear: card.exp_year,
      isDefault: existingCount === 0 ? 1 : 0,
    });

    return {
      id: newPaymentMethod.id,
      last4: newPaymentMethod.last4,
      brand: newPaymentMethod.brand,
      expMonth: newPaymentMethod.expMonth,
      expYear: newPaymentMethod.expYear,
      isDefault: newPaymentMethod.isDefault === 1,
    };
  },

  async deletePaymentMethod(
    userId: string,
    paymentMethodId: string
  ): Promise<void> {
    // Find payment method
    const paymentMethod = await paymentMethodRepository.findByIdAndUserId(
      paymentMethodId,
      userId
    );

    if (!paymentMethod) {
      throw new NotFoundError("Payment method not found");
    }

    // Detach from Stripe
    await stripeService.detachPaymentMethod(paymentMethod.stripePaymentMethodId);

    // Delete from database
    await paymentMethodRepository.delete(paymentMethodId);
  },

  async listPaymentMethods(userId: string): Promise<PaymentMethodResponseDto[]> {
    const methods = await paymentMethodRepository.findByUserId(userId);

    return methods.map((m) => ({
      id: m.id,
      last4: m.last4,
      brand: m.brand,
      expMonth: m.expMonth,
      expYear: m.expYear,
      isDefault: m.isDefault === 1,
    }));
  },
};
