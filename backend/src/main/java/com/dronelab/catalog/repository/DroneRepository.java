package com.dronelab.catalog.repository;

import com.dronelab.catalog.entity.Drone;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface DroneRepository extends JpaRepository<Drone, UUID> {

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "category")
    Optional<Drone> findBySlugAndActiveTrueAndCategoryActiveTrue(String slug);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "category")
    Optional<Drone> findByIdAndActiveTrueAndCategoryActiveTrue(UUID id);

    @Query("select d from Drone d join fetch d.category c where c.active=true and d.active=true and d.customizable=true and d.stockQty>0 and (:slug is null or c.slug=:slug) order by d.basePrice, d.id")
    java.util.List<Drone> candidates(@Param("slug") String slug);

    @Query("""
    SELECT d FROM Drone d
    JOIN FETCH d.category c
    WHERE d.active = true AND c.active = true
      AND (:categorySlug IS NULL OR c.slug = :categorySlug)
      AND (:featured IS NULL OR d.featured = :featured)
      AND (:customizable IS NULL OR d.customizable = :customizable)
      AND (
          COALESCE(:q, '') = ''
          OR LOWER(d.nameRu) LIKE LOWER(CONCAT('%', COALESCE(:q, ''), '%'))
          OR LOWER(d.nameEn) LIKE LOWER(CONCAT('%', COALESCE(:q, ''), '%'))
      )
    """)
    Page<Drone> searchDrones(
            @Param("categorySlug") String categorySlug,
            @Param("featured") Boolean featured,
            @Param("customizable") Boolean customizable,
            @Param("q") String q,
            Pageable pageable
    );
}
