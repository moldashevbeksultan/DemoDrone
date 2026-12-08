package com.dronelab.identity.repository;

import com.dronelab.identity.entity.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<RefreshToken> findByTokenHash(String tokenHash);

    @Query("select r.user.id from RefreshToken r where r.tokenHash=:hash")
    Optional<UUID> ownerId(@Param("hash") String hash);

    @Modifying
    @Query("update RefreshToken r set r.revokedAt=:now where r.user.id=:user and r.revokedAt is null")
    int revokeUser(@Param("user") UUID user,@Param("now") Instant now);

    @Modifying
    @Query("UPDATE RefreshToken r SET r.revokedAt = :now WHERE r.tokenFamily = :family AND r.revokedAt IS NULL")
    int revokeAllByTokenFamily(@Param("family") UUID family, @Param("now") Instant now);
}
