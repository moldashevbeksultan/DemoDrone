package com.dronelab.catalog.entity;

import jakarta.persistence.*;
import lombok.Getter;
import java.util.UUID;

@Entity
@Table(name="component_compatibility_rules")
@Getter
public class CompatibilityRule {
    @Id private UUID id;
    private UUID sourceComponentId;
    private UUID targetComponentId;
    private String ruleType;
    private String reasonRu;
    private String reasonEn;

    public record Constraint(UUID source, UUID target, boolean requires) {
        public boolean violated(java.util.Set<UUID> selected) {
            return selected.contains(source) && selected.contains(target) != requires;
        }
    }

    public Constraint constraint() {
        return new Constraint(sourceComponentId,targetComponentId,"REQUIRES".equals(ruleType));
    }

    public boolean violated(java.util.Set<UUID> selected) {
        return constraint().violated(selected);
    }
}
