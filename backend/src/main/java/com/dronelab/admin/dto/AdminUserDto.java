package com.dronelab.admin.dto;

import java.time.Instant;
import java.util.UUID;

public record AdminUserDto(
        UUID id,
        String email,
        String fullName,
        String phone,
        String role,
        String preferredLocale,
        boolean active,
        Instant createdAt
) {
}
