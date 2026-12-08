package com.dronelab.identity.service;

import com.dronelab.common.exception.AppException;
import com.dronelab.identity.dto.*;
import com.dronelab.identity.entity.RefreshToken;
import com.dronelab.identity.entity.User;
import com.dronelab.identity.mapper.UserMapper;
import com.dronelab.identity.repository.RefreshTokenRepository;
import com.dronelab.identity.repository.UserRepository;
import com.dronelab.identity.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserMapper userMapper;

    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${app.jwt.refresh-expiration-ms}")
    private long refreshExpirationMs;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (request.password().getBytes(StandardCharsets.UTF_8).length>72)
            throw new AppException(HttpStatus.BAD_REQUEST,"INVALID_PASSWORD","Password exceeds 72 UTF-8 bytes");
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new AppException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "User with this email already exists");
        }

        User user = User.builder()
                .email(normalizedEmail)
                .passwordHash(passwordEncoder.encode(request.password()))
                .fullName(request.fullName().trim())
                .phone(request.phone() != null ? request.phone().trim() : null)
                .role(User.Role.CLIENT)
                .preferredLocale(request.preferredLocale() != null ? request.preferredLocale() : "ru")
                .active(true)
                .build();

        User savedUser = userRepository.save(user);
        RefreshToken.Platform platform = request.platform() != null ? request.platform() : RefreshToken.Platform.WEB;
        return issueTokenPair(savedUser, platform, request.deviceInfo(), UUID.randomUUID());
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        // Serialize credential checks and token issuance with password changes.
        User user = userRepository.findLockedByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new AppException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid credentials"));
        if (user.getSessionVersion()>0 && request.password().getBytes(StandardCharsets.UTF_8).length>72)
            throw new AppException(HttpStatus.UNAUTHORIZED,"INVALID_CREDENTIALS","Invalid credentials");
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        if (!user.isActive()) {
            throw new AppException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "Account is disabled");
        }

        RefreshToken.Platform platform = request.platform() != null ? request.platform() : RefreshToken.Platform.WEB;
        return issueTokenPair(user, platform, request.deviceInfo(), UUID.randomUUID());
    }

    @Transactional(noRollbackFor=AppException.class)
    public AuthResponse refresh(RefreshTokenRequest request) {
        String tokenHash = sha256(request.refreshToken());
        // Lock user before token, in the same order as a password reset.
        User user = refreshTokenRepository.ownerId(tokenHash).flatMap(userRepository::findLockedById)
                .orElseThrow(() -> new AppException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Invalid refresh token"));
        RefreshToken stored = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new AppException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Invalid refresh token"));

        Instant now = Instant.now();
        if (stored.isRevoked()) {
            // Reuse detection: revoke entire token family
            refreshTokenRepository.revokeAllByTokenFamily(stored.getTokenFamily(), now);
            throw new AppException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_REUSED", "Refresh token was already used");
        }

        if (stored.isExpired()) {
            throw new AppException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_EXPIRED", "Refresh token expired");
        }

        if (!user.isActive()) {
            throw new AppException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "Account is disabled");
        }

        stored.setRevokedAt(now);
        refreshTokenRepository.save(stored);

        return issueTokenPair(user, stored.getPlatform(), stored.getDeviceInfo(), stored.getTokenFamily());
    }

    @Transactional
    public void logout(LogoutRequest request) {
        String tokenHash = sha256(request.refreshToken());
        refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(token -> {
            if (!token.isRevoked()) {
                token.setRevokedAt(Instant.now());
                refreshTokenRepository.save(token);
            }
        });
    }

    private AuthResponse issueTokenPair(
            User user,
            RefreshToken.Platform platform,
            String deviceInfo,
            UUID tokenFamily
    ) {
        String accessToken = jwtService.generateAccessToken(user);
        String rawRefreshToken = generateOpaqueToken();

        RefreshToken refreshToken = RefreshToken.builder()
                .user(user)
                .tokenHash(sha256(rawRefreshToken))
                .tokenFamily(tokenFamily)
                .platform(platform)
                .deviceInfo(deviceInfo)
                .expiresAt(Instant.now().plusMillis(refreshExpirationMs))
                .build();

        refreshTokenRepository.save(refreshToken);

        return new AuthResponse(
                accessToken,
                rawRefreshToken,
                "Bearer",
                jwtService.getAccessExpirationSeconds(),
                userMapper.toResponse(user)
        );
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[48];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", e);
        }
    }
}
