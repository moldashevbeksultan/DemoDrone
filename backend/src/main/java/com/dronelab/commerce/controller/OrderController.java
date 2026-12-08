package com.dronelab.commerce.controller;

import com.dronelab.catalog.repository.DroneRepository;
import com.dronelab.commerce.entity.Cart;
import com.dronelab.commerce.entity.CartItem;
import com.dronelab.commerce.entity.Order;
import com.dronelab.commerce.entity.OrderItem;
import com.dronelab.commerce.repository.CartRepository;
import com.dronelab.commerce.repository.OrderRepository;
import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.repository.DroneConfigurationRepository;
import com.dronelab.identity.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
@Tag(name = "Orders", description = "Order creation with server-side pricing & immutable snapshots")
public class OrderController {

    private final OrderRepository orderRepository;
    private final CartRepository cartRepository;
    private final DroneRepository droneRepository;
    private final DroneConfigurationRepository configRepository;
    private final ObjectMapper objectMapper;

    @PostMapping
    @Transactional
    @Operation(summary = "Place order from current cart")
    public ResponseEntity<Map<String, Object>> createOrder(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestBody Map<String, Object> body
    ) throws Exception {
        if (idempotencyKey != null) {
            var existing = orderRepository.findByIdempotencyKey(idempotencyKey);
            if (existing.isPresent()) {
                Order o = existing.get();
                return ResponseEntity.ok(Map.of(
                        "id", o.getId(),
                        "orderNumber", o.getOrderNumber(),
                        "status", o.getStatus(),
                        "totalAmount", o.getTotalAmount()
                ));
            }
        }

        Cart cart = cartRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new AppException(HttpStatus.BAD_REQUEST, "EMPTY_CART", "Cart is empty"));
        if (cart.getItems().isEmpty()) {
            throw new AppException(HttpStatus.BAD_REQUEST, "EMPTY_CART", "Cart is empty");
        }

        Order order = Order.builder()
                .orderNumber("DL-" + System.currentTimeMillis())
                .userId(principal.getId())
                .status("PENDING")
                .currency("USD")
                .shippingAddressJson(objectMapper.writeValueAsString(body.getOrDefault("shippingAddress", Map.of())))
                .paymentMethod(String.valueOf(body.getOrDefault("paymentMethod", "CARD_ONLINE")))
                .paymentStatus("UNPAID")
                .customerNote(body.get("customerNote") != null ? String.valueOf(body.get("customerNote")) : null)
                .idempotencyKey(idempotencyKey)
                .totalAmount(BigDecimal.ZERO)
                .build();

        BigDecimal total = BigDecimal.ZERO;
        for (CartItem ci : cart.getItems()) {
            String title = "Custom Drone";
            BigDecimal serverPrice = ci.getUnitPriceSnapshot();
            if (ci.getDroneId() != null) {
                var d = droneRepository.findById(ci.getDroneId())
                        .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Drone not found"));
                if (d.getStockQty() < ci.getQuantity()) {
                    throw new AppException(HttpStatus.CONFLICT, "OUT_OF_STOCK", "Insufficient stock for " + d.getSku());
                }
                d.setStockQty(d.getStockQty() - ci.getQuantity());
                droneRepository.save(d);
                title = d.getNameEn();
                serverPrice = d.getBasePrice();
            } else if (ci.getConfigurationId() != null) {
                var c = configRepository.findById(ci.getConfigurationId())
                        .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "CONFIG_NOT_FOUND", "Config not found"));
                title = c.getTitle();
                serverPrice = c.getCalculatedPrice();
            }

            BigDecimal lineTotal = serverPrice.multiply(BigDecimal.valueOf(ci.getQuantity()));
            total = total.add(lineTotal);

            order.getItems().add(OrderItem.builder()
                    .order(order)
                    .droneId(ci.getDroneId())
                    .configurationId(ci.getConfigurationId())
                    .itemTitleSnapshot(title)
                    .configSnapshotJson("{}")
                    .quantity(ci.getQuantity())
                    .unitPrice(serverPrice)
                    .lineTotal(lineTotal)
                    .build());
        }

        order.setTotalAmount(total);
        Order saved = orderRepository.save(order);
        cart.getItems().clear();
        cartRepository.save(cart);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", saved.getId(),
                "orderNumber", saved.getOrderNumber(),
                "status", saved.getStatus(),
                "totalAmount", saved.getTotalAmount(),
                "paymentStatus", saved.getPaymentStatus(),
                "createdAt", saved.getCreatedAt()
        ));
    }

    @GetMapping
    @Operation(summary = "List orders for current user")
    public ResponseEntity<List<Map<String, Object>>> listMyOrders(@AuthenticationPrincipal UserPrincipal principal) {
        List<Map<String, Object>> list = orderRepository.findAllByUserIdOrderByCreatedAtDesc(principal.getId()).stream()
                .map(o -> Map.<String, Object>of(
                        "id", o.getId(),
                        "orderNumber", o.getOrderNumber(),
                        "status", o.getStatus(),
                        "totalAmount", o.getTotalAmount(),
                        "currency", o.getCurrency(),
                        "paymentStatus", o.getPaymentStatus(),
                        "createdAt", o.getCreatedAt()
                ))
                .toList();
        return ResponseEntity.ok(list);
    }
}
