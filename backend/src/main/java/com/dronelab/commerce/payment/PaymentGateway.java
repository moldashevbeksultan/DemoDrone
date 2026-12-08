package com.dronelab.commerce.payment;

import java.math.BigDecimal;

/**
 * Extensible payment provider abstraction.
 * Online payment is intentionally deferred until a real gateway (Stripe/YooKassa) is connected.
 */
public interface PaymentGateway {
    String initiatePayment(String orderNumber, BigDecimal amount, String currency);
}
