package com.dronelab.customizer.repository;

import com.dronelab.customizer.entity.DroneConfiguration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DroneConfigurationRepository extends JpaRepository<DroneConfiguration, UUID> {
    List<DroneConfiguration> findAllByUserIdOrderByUpdatedAtDesc(UUID userId);
}
