package com.dronelab.admin.controller;

import com.dronelab.admin.TeacherService;
import com.dronelab.admin.TeacherService.View;
import com.dronelab.identity.security.UserPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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

import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin Console", description = "Protected administrative operations (ADMIN role required)")
public class AdminController {

    private final UserRepository userRepository;

    private final TeacherService teacher;

    @GetMapping("/analytics/overview")
    public Map<String,Object> overview() {
        return teacher.overview();
    }

    @GetMapping("/{section:students|builds|orders|inventory}")
    public Map<String,Object> list(@PathVariable String section, @RequestParam(defaultValue="") String q,
            @RequestParam(required=false) UUID userId, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        return teacher.list(View.valueOf(section.toUpperCase(Locale.ROOT)),q,userId,page,size);
    }

    @GetMapping("/{section:students|builds|orders}/{id}")
    public Map<String,Object> detail(@PathVariable String section,@PathVariable UUID id) {
        return teacher.detail(View.valueOf(section.toUpperCase(Locale.ROOT)),id);
    }

    @PatchMapping("/orders/{id}/status")
    public Map<String,Object> changeStatus(@PathVariable UUID id,@RequestBody TeacherService.Change change,
            @AuthenticationPrincipal UserPrincipal actor) {
        return teacher.change(id,change,actor.getId());
    }

    @PostMapping("/inventory/{kind}/{id}/replenish")
    public Map<String,Integer> replenish(@PathVariable String kind,@PathVariable UUID id,
            @RequestBody TeacherService.Restock request,@AuthenticationPrincipal UserPrincipal actor) {
        return teacher.replenish(kind,id,request,actor.getId());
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
    @org.springframework.transaction.annotation.Transactional
    @Operation(summary = "Enable or disable a user account")
    public ResponseEntity<Map<String, Object>> toggleUserStatus(
            @PathVariable UUID id,
            @RequestParam boolean active
    ) {
        User user = userRepository.findLockedById(id)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        user.setActive(active);
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("id", user.getId(), "active", user.isActive()));
    }
}
