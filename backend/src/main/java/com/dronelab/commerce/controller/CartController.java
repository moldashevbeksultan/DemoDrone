package com.dronelab.commerce.controller;

import com.dronelab.catalog.repository.DroneRepository;
import com.dronelab.commerce.entity.Cart;
import com.dronelab.commerce.entity.CartItem;
import com.dronelab.commerce.repository.CartRepository;
import com.dronelab.common.exception.AppException;
import com.dronelab.commerce.CommerceAccess;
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

    private final CommerceAccess access;
    private final CartRepository cartRepository;
    private final DroneRepository droneRepository;
    private final com.dronelab.customizer.service.BuildService builds;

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
                var c = access.owned(principal.getId(),item.getConfigurationId());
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
            @jakarta.validation.Valid @RequestBody AddItem body
    ) {
        access.lock(principal.getId());
        UUID droneId=body.droneId(), configId=body.configurationId();
        access.validateTarget(principal.getId(),droneId,configId);
        int qty=body.quantity()==null?1:body.quantity();
        Cart cart=cartRepository.findByUserId(principal.getId())
                .orElseGet(()->cartRepository.save(Cart.builder().userId(principal.getId()).build()));
        BigDecimal price;
        if (droneId != null) {
            var d = droneRepository.findById(droneId)
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "DRONE_NOT_FOUND", "Drone not found"));
            price = d.getBasePrice();
        } else if (configId != null) {
            price=builds.revalidate(principal.getId(),configId).price();
        } else {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_CART_ITEM", "droneId or configurationId is required");
        }

        CartItem item = CartItem.builder()
                .cart(cart)
                .droneId(droneId)
                .configurationId(configId)
                .quantity(qty)
                .unitPriceSnapshot(price)
                .build();
        cart.getItems().add(item);
        cartRepository.save(cart);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("added", true));
    }

    public record AddItem(UUID droneId, UUID configurationId,
        @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(99) Integer quantity) {}
    public record ChangeQuantity(@jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(99) int quantity) {}

    @PatchMapping("/items/{itemId}")
    @Transactional
    public ResponseEntity<Void> changeQuantity(@AuthenticationPrincipal UserPrincipal user, @PathVariable UUID itemId,
            @jakarta.validation.Valid @RequestBody ChangeQuantity body) {
        access.lock(user.getId());
        var item=cartRepository.findByUserId(user.getId()).stream().flatMap(c->c.getItems().stream())
                .filter(i->i.getId().equals(itemId)).findFirst()
                .orElseThrow(()->new AppException(HttpStatus.NOT_FOUND,"ITEM_NOT_FOUND","Cart item not found"));
        item.setQuantity(body.quantity());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/items/{itemId}")
    @Transactional
    @Operation(summary = "Remove item from cart")
    public ResponseEntity<Void> removeItem(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID itemId
    ) {
        access.lock(principal.getId());
        Cart cart = cartRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "CART_NOT_FOUND", "Cart not found"));
        cart.getItems().removeIf(i -> i.getId().equals(itemId));
        cartRepository.save(cart);
        return ResponseEntity.noContent().build();
    }
}
