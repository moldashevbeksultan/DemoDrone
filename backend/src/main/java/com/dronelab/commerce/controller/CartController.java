package com.dronelab.commerce.controller;

import com.dronelab.catalog.repository.DroneRepository;
import com.dronelab.commerce.entity.Cart;
import com.dronelab.commerce.entity.CartItem;
import com.dronelab.commerce.repository.CartRepository;
import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.repository.DroneConfigurationRepository;
import com.dronelab.identity.security.UserPrincipal;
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
@RequestMapping("/api/v1/cart")
@RequiredArgsConstructor
@Tag(name = "Cart", description = "Server-synced shopping cart")
public class CartController {

    private final CartRepository cartRepository;
    private final DroneRepository droneRepository;
    private final DroneConfigurationRepository configRepository;

    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "Get current user cart")
    public ResponseEntity<Map<String, Object>> getCart(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "Accept-Language", defaultValue = "ru") String locale
    ) {
        boolean isEn = "en".equalsIgnoreCase(locale);
        Cart cart = cartRepository.findByUserId(principal.getId())
                .orElseGet(() -> Cart.builder().userId(principal.getId()).build());

        List<Map<String, Object>> items = cart.getItems().stream().map(item -> {
            String title = "Item";
            if (item.getDroneId() != null) {
                var d = droneRepository.findById(item.getDroneId()).orElse(null);
                if (d != null) title = isEn ? d.getNameEn() : d.getNameRu();
            } else if (item.getConfigurationId() != null) {
                var c = configRepository.findById(item.getConfigurationId()).orElse(null);
                if (c != null) title = c.getTitle();
            }
            BigDecimal lineTotal = item.getUnitPriceSnapshot().multiply(BigDecimal.valueOf(item.getQuantity()));
            return Map.<String, Object>of(
                    "id", item.getId(),
                    "droneId", item.getDroneId() != null ? item.getDroneId() : "",
                    "configurationId", item.getConfigurationId() != null ? item.getConfigurationId() : "",
                    "title", title,
                    "quantity", item.getQuantity(),
                    "unitPrice", item.getUnitPriceSnapshot(),
                    "lineTotal", lineTotal
            );
        }).toList();

        BigDecimal total = cart.getItems().stream()
                .map(i -> i.getUnitPriceSnapshot().multiply(BigDecimal.valueOf(i.getQuantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return ResponseEntity.ok(Map.of(
                "id", cart.getId() != null ? cart.getId() : "",
                "items", items,
                "totalAmount", total
        ));
    }

    @PostMapping("/items")
    @Transactional
    @Operation(summary = "Add drone or configuration to cart")
    public ResponseEntity<Map<String, Object>> addItem(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        Cart cart = cartRepository.findByUserId(principal.getId())
                .orElseGet(() -> cartRepository.save(Cart.builder().userId(principal.getId()).build()));

        UUID droneId = body.get("droneId") != null ? UUID.fromString(String.valueOf(body.get("droneId"))) : null;
        UUID configId = body.get("configurationId") != null ? UUID.fromString(String.valueOf(body.get("configurationId"))) : null;
        int qty = body.get("quantity") != null ? Integer.parseInt(String.valueOf(body.get("quantity"))) : 1;

        BigDecimal price;
        if (droneId != null) {
            var d = droneRepository.findById(droneId)
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Drone not found"));
            price = d.getBasePrice();
        } else if (configId != null) {
            var c = configRepository.findById(configId)
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "CONFIG_NOT_FOUND", "Configuration not found"));
            price = c.getCalculatedPrice();
        } else {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_CART_ITEM", "droneId or configurationId is required");
        }

        CartItem item = CartItem.builder()
                .cart(cart)
                .droneId(droneId)
                .configurationId(configId)
                .quantity(Math.max(1, qty))
                .unitPriceSnapshot(price)
                .build();
        cart.getItems().add(item);
        cartRepository.save(cart);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("added", true));
    }

    @DeleteMapping("/items/{itemId}")
    @Transactional
    @Operation(summary = "Remove item from cart")
    public ResponseEntity<Void> removeItem(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID itemId
    ) {
        Cart cart = cartRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "CART_NOT_FOUND", "Cart not found"));
        cart.getItems().removeIf(i -> i.getId().equals(itemId));
        cartRepository.save(cart);
        return ResponseEntity.noContent().build();
    }
}
