package com.dronelab.identity.controller;

import com.dronelab.common.exception.AppException;
import com.dronelab.identity.dto.UserResponse;
import com.dronelab.identity.entity.User;
import com.dronelab.identity.mapper.UserMapper;
import com.dronelab.identity.repository.UserRepository;
import com.dronelab.identity.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Tag(name = "Users", description = "Current user profile and preferences")
public class UserController {

    private final UserRepository userRepository;
    private final UserMapper userMapper;

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user profile")
    public ResponseEntity<UserResponse> getMe(@AuthenticationPrincipal UserPrincipal principal) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        return ResponseEntity.ok(userMapper.toResponse(user));
    }

    @PatchMapping("/me")
    @org.springframework.transaction.annotation.Transactional
    @Operation(summary = "Update current user profile")
    public ResponseEntity<UserResponse> updateMe(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody JsonNode updates
    ) {
        User user = userRepository.findLockedById(principal.getId())
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));

        if (!updates.isObject() || updates.isEmpty()) throw invalid();
        var fields = updates.fieldNames();
        while (fields.hasNext()) {
            String key = fields.next();
            JsonNode value = updates.get(key);
            if (!Set.of("fullName","phone","preferredLocale").contains(key)
                    || !(value.isTextual() || ("phone".equals(key) && value.isNull()))) throw invalid();
        }
        if (updates.has("fullName")) {
            String name = updates.get("fullName").asText().strip();
            if (name.length()<2 || name.length()>120 || name.chars().anyMatch(Character::isISOControl)) throw invalid();
            user.setFullName(name);
        }
        if (updates.has("phone")) {
            String phone = updates.get("phone").asText("").strip();
            if (!phone.isEmpty() && (!phone.matches("[+]?[0-9 ()-]{5,32}") || phone.length()>32
                    || phone.chars().filter(Character::isDigit).count()<5)) throw invalid();
            user.setPhone(phone.isEmpty() ? null : phone);
        }
        if (updates.has("preferredLocale")) {
            String locale = updates.get("preferredLocale").asText();
            if (!Set.of("ru","en").contains(locale)) throw invalid();
            user.setPreferredLocale(locale);
        }
        return ResponseEntity.ok(userMapper.toResponse(userRepository.save(user)));
    }

    private AppException invalid() {
        return new AppException(HttpStatus.BAD_REQUEST,"INVALID_PROFILE","Check name, phone and language");
    }
}
