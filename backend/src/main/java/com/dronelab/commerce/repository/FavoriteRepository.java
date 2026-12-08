package com.dronelab.commerce.repository;

import com.dronelab.commerce.entity.Favorite;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface FavoriteRepository extends JpaRepository<Favorite, UUID> {
    List<Favorite> findAllByUserIdOrderByCreatedAtDesc(UUID userId);
}
