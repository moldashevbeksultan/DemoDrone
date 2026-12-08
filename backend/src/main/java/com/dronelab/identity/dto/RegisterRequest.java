package com.dronelab.identity.dto;

import com.dronelab.identity.entity.RefreshToken;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        String email,

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 72, message = "Password must be between 8 and 72 characters")
        String password,

        @NotBlank(message = "Full name is required")
        @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters")
        String fullName,

        @Size(max = 32, message = "Phone number is too long")
        String phone,

        @Pattern(regexp = "ru|en", message = "Locale must be 'ru' or 'en'")
        String preferredLocale,

        RefreshToken.Platform platform,

        String deviceInfo
) {
}
