package com.dronelab.identity.dto;

import com.dronelab.identity.entity.RefreshToken;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        String email,

        @NotBlank(message = "Password is required")
        String password,

        RefreshToken.Platform platform,

        String deviceInfo
) {
}
