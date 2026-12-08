package com.dronelab.customizer.controller;

import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.entity.DroneConfiguration;
import com.dronelab.customizer.repository.DroneConfigurationRepository;
import com.dronelab.customizer.service.BuildService;
import com.dronelab.identity.security.UserPrincipal;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/configurations")
@RequiredArgsConstructor
public class ConfigurationController {
    private final DroneConfigurationRepository configs;
    private final BuildService builds;
    private final ObjectMapper json;

    @PostMapping("/preview")
    public Map<String,Object> preview(@RequestBody BuildService.Request request, Locale locale) {
        var q = builds.quote(request,"en".equals(locale.getLanguage()));
        return Map.of("calculatedPrice",q.price(),"calculatedSpecs",q.specs());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> save(@AuthenticationPrincipal UserPrincipal user,
                                   @RequestBody BuildService.Request request, Locale locale) {
        var q = builds.quote(request,"en".equals(locale.getLanguage()));
        return dto(builds.save(user.getId(),request.title(),"USER_CUSTOM",q));
    }

    @GetMapping("/my")
    public List<Map<String,Object>> mine(@AuthenticationPrincipal UserPrincipal user) {
        return configs.findAllByUserIdOrderByUpdatedAtDesc(user.getId()).stream().map(this::dto).toList();
    }

    @GetMapping("/{id}")
    public Map<String,Object> detail(@AuthenticationPrincipal UserPrincipal user,@PathVariable UUID id) {
        return dto(builds.owned(user.getId(),id));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UserPrincipal user,@PathVariable UUID id) {
        try {
            configs.delete(builds.owned(user.getId(),id));
        } catch (DataIntegrityViolationException ex) {
            throw new AppException(HttpStatus.CONFLICT,"CONFIG_IN_USE","Configuration is in a cart or order");
        }
    }

    private Map<String,Object> dto(DroneConfiguration c) {
        try {
            return Map.of("id",c.getId(),"baseDroneId",c.getBaseDroneId(),"sourceType",c.getSourceType(),
                    "title",c.getTitle(),"updatedAt",c.getUpdatedAt(),"calculatedPrice",c.getCalculatedPrice(),
                    "colorScheme",json.readTree(c.getColorSchemeJson()),
                    "selectedComponents",json.readTree(c.getSelectedComponentsJson()),
                    "calculatedSpecs",json.readTree(c.getCalculatedSpecsJson()));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Invalid stored configuration",ex);
        }
    }
}
