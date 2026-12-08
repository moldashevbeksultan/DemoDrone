package com.dronelab.catalog.repository;

import com.dronelab.catalog.entity.CompatibilityRule;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface CompatibilityRuleRepository extends JpaRepository<CompatibilityRule, UUID> {}
