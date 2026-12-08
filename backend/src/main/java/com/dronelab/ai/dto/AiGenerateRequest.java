package com.dronelab.ai.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record AiGenerateRequest(
        @NotBlank(message = "Prompt is required")
        @Size(min = 5, max = 1000, message = "Prompt must be between 5 and 1000 characters")
        String prompt,

        String preferredCategorySlug,

        @Positive(message = "Budget must be positive")
        BigDecimal budgetLimit
) {
}
