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

    Optional<Drone> findBySlugAndActiveTrue(String slug);

    @Query("""
    SELECT d FROM Drone d
    JOIN FETCH d.category c
    WHERE d.active = true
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
