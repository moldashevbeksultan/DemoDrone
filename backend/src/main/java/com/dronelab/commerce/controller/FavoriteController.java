package com.dronelab.commerce.controller;

import com.dronelab.catalog.repository.DroneRepository;
import com.dronelab.commerce.entity.Favorite;
import com.dronelab.commerce.repository.FavoriteRepository;
import com.dronelab.common.exception.AppException;
import com.dronelab.commerce.CommerceAccess;
import com.dronelab.identity.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/favorites")
@RequiredArgsConstructor
@Tag(name = "Favorites", description = "User favorites synced across Web & Android")
public class FavoriteController {

    private final CommerceAccess access;
    private final FavoriteRepository favoriteRepository;
    private final DroneRepository droneRepository;


    @GetMapping
    @Operation(summary = "List user favorites")
    public ResponseEntity<List<Map<String, Object>>> listFavorites(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "Accept-Language", defaultValue = "ru") String locale
    ) {
        boolean isEn = "en".equalsIgnoreCase(locale);
        List<Map<String, Object>> result = favoriteRepository.findAllByUserIdOrderByCreatedAtDesc(principal.getId()).stream()
                .map(fav -> {
                    String title = "Drone Item";
                    BigDecimal price = BigDecimal.ZERO;
                    if (fav.getDroneId() != null) {
                        var d = droneRepository.findById(fav.getDroneId()).orElse(null);
                        if (d != null) {
                            title = isEn ? d.getNameEn() : d.getNameRu();
                            price = d.getBasePrice();
                        }
                    } else if (fav.getConfigurationId() != null) {
                        var c = access.owned(principal.getId(),fav.getConfigurationId());
                        if (c != null) {
                            title = c.getTitle();
                            price = c.getCalculatedPrice();
                        }
                    }
                    return Map.<String, Object>of("id", fav.getId(), "title", title, "price", price);
                })
                .toList();
        return ResponseEntity.ok(result);
    }

    @org.springframework.transaction.annotation.Transactional
    @PostMapping
    @Operation(summary = "Add drone or configuration to favorites")
    public ResponseEntity<Map<String, Object>> addFavorite(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, UUID> body
    ) {
        access.lock(principal.getId());
        access.validateTarget(principal.getId(),body.get("droneId"),body.get("configurationId"));
        for(var existing:favoriteRepository.findAllByUserIdOrderByCreatedAtDesc(principal.getId())){
            if(java.util.Objects.equals(existing.getDroneId(),body.get("droneId")) &&
               java.util.Objects.equals(existing.getConfigurationId(),body.get("configurationId")))
                return ResponseEntity.ok(Map.of("id",existing.getId()));
        }
        Favorite fav = favoriteRepository.save(Favorite.builder()
                .userId(principal.getId())
                .droneId(body.get("droneId"))
                .configurationId(body.get("configurationId"))
                .build());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("id", fav.getId()));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Remove from favorites")
    public ResponseEntity<Void> removeFavorite(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        Favorite fav = favoriteRepository.findById(id)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "FAVORITE_NOT_FOUND", "Favorite not found"));
        if (!fav.getUserId().equals(principal.getId())) {
            throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Access denied");
        }
        favoriteRepository.delete(fav);
        return ResponseEntity.noContent().build();
    }
}
