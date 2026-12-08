package com.dronelab.admin.controller;

import com.dronelab.admin.dto.AdminOverviewDto;
import com.dronelab.admin.dto.AdminUserDto;
import com.dronelab.common.exception.AppException;
import com.dronelab.identity.entity.User;
import com.dronelab.identity.repository.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin Console", description = "Protected administrative operations (ADMIN role required)")
public class AdminController {

    private final UserRepository userRepository;

    @GetMapping("/analytics/overview")
    @Operation(summary = "Get platform KPI overview")
    public ResponseEntity<AdminOverviewDto> getOverview() {
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.findAll().stream().filter(User::isActive).count();
        return ResponseEntity.ok(new AdminOverviewDto(totalUsers, activeUsers, 0L, BigDecimal.ZERO));
    }

    @GetMapping("/users")
    @Operation(summary = "List and search registered users without exposing secrets")
    public ResponseEntity<Page<AdminUserDto>> listUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Page<AdminUserDto> users = userRepository
                .findAll(PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "createdAt")))
                .map(u -> new AdminUserDto(
                        u.getId(),
                        u.getEmail(),
                        u.getFullName(),
                        u.getPhone(),
                        u.getRole().name(),
                        u.getPreferredLocale(),
                        u.isActive(),
                        u.getCreatedAt()
                ));
        return ResponseEntity.ok(users);
    }

    @PatchMapping("/users/{id}/status")
    @Operation(summary = "Enable or disable a user account")
    public ResponseEntity<Map<String, Object>> toggleUserStatus(
            @PathVariable UUID id,
            @RequestParam boolean active
    ) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        user.setActive(active);
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("id", user.getId(), "active", user.isActive()));
    }
}
