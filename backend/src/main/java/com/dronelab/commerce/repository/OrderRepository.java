package com.dronelab.commerce.repository;

import com.dronelab.commerce.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrderRepository extends JpaRepository<Order, UUID> {
    List<Order> findAllByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<Order> findByOrderNumber(String orderNumber);
    Optional<Order> findByUserIdAndIdempotencyKey(UUID userId, String idempotencyKey);
}
