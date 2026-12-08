package com.dronelab.identity.controller;

import com.dronelab.admin.TeacherCredentials;
import com.dronelab.common.exception.AppException;
import com.dronelab.identity.entity.User;
import com.dronelab.identity.repository.RefreshTokenRepository;
import com.dronelab.identity.repository.UserRepository;
import com.dronelab.identity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class PasswordController {
    private final UserRepository users;
    private final RefreshTokenRepository tokens;
    private final PasswordEncoder encoder;
    private final JdbcTemplate db;
    private final TeacherCredentials credentials;

    public record Change(String currentPassword,String newPassword,String confirmPassword) {
        @Override public String toString() { return "Password change [redacted]"; }
    }

    private User actor(UserPrincipal principal) {
        return users.findLockedById(principal.getId())
                .filter(u -> u.isActive() && u.getSessionVersion()==principal.getSessionVersion())
                .orElseThrow(() -> new AppException(UNAUTHORIZED,"LOGIN_REQUIRED","Sign in again"));
    }

    @PutMapping("/users/me/password")
    @ResponseStatus(NO_CONTENT)
    @Transactional
    public void change(@AuthenticationPrincipal UserPrincipal principal,@RequestBody Change request) {
        User user=actor(principal);
        String current=request.currentPassword();
        if (current==null || current.getBytes(StandardCharsets.UTF_8).length>72 || !encoder.matches(current,user.getPasswordHash()))
            throw new AppException(BAD_REQUEST,"WRONG_PASSWORD","Check your current password");
        update(user,user,request,"PASSWORD_CHANGED");
    }

    @PutMapping("/admin/students/{id}/password")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(NO_CONTENT)
    @Transactional
    public void reset(@AuthenticationPrincipal UserPrincipal principal,@PathVariable UUID id,@RequestBody Change request) {
        User teacher=actor(principal);
        if (teacher.getRole()!=User.Role.ADMIN) throw new AppException(FORBIDDEN,"FORBIDDEN","Teacher required");
        User student=users.findLockedByIdAndRole(id,User.Role.CLIENT)
                .orElseThrow(() -> new AppException(NOT_FOUND,"STUDENT_NOT_FOUND","Student not found"));
        update(teacher,student,request,"STUDENT_PASSWORD_RESET");
    }

    private void update(User actor,User target,Change request,String action) {
        String next=request.newPassword();
        boolean teacher=target.getRole()==User.Role.ADMIN;
        if (next==null || next.isBlank() || next.codePointCount(0,next.length())<(teacher?12:8)
                || next.getBytes(StandardCharsets.UTF_8).length>72 || next.codePoints().anyMatch(Character::isISOControl)
                || !next.equals(request.confirmPassword()))
            throw new AppException(BAD_REQUEST,"INVALID_PASSWORD","Check password length and confirmation");
        if (encoder.matches(next,target.getPasswordHash()))
            throw new AppException(BAD_REQUEST,"REUSED_PASSWORD","Choose a different password");
        target.setPasswordHash(encoder.encode(next));
        target.setSessionVersion(target.getSessionVersion()+1);
        users.saveAndFlush(target);
        tokens.revokeUser(target.getId(),Instant.now());
        db.update("insert into audit_logs(actor_user_id,action,entity_type,entity_id) values (?,?,'USER',?)",
                actor.getId(),action,target.getId());
        if (teacher) credentials.stage(target.getEmail(),next);
    }
}
