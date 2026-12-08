package com.dronelab.catalog.repository;

import com.dronelab.catalog.entity.DroneComponent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DroneComponentRepository extends JpaRepository<DroneComponent, UUID> {
    List<DroneComponent> findAllByActiveTrue();
}
