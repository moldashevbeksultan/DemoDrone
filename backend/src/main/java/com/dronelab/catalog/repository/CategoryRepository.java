package com.dronelab.catalog.repository;

import com.dronelab.catalog.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CategoryRepository extends JpaRepository<Category, UUID> {
    List<Category> findAllByActiveTrueOrderBySortOrderAsc();
    Optional<Category> findBySlug(String slug);
}
