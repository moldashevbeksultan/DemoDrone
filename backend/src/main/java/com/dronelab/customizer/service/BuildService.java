package com.dronelab.customizer.service;

import com.dronelab.catalog.entity.*;
import com.dronelab.catalog.repository.*;
import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.entity.DroneConfiguration;
import com.dronelab.customizer.repository.DroneConfigurationRepository;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
@RequiredArgsConstructor
public class BuildService {
    private final DroneRepository drones;
    private final DroneComponentRepository parts;
    private final ColorPaletteRepository paints;
    private final CompatibilityRuleRepository rules;
    private final DroneConfigurationRepository configs;
    private final ObjectMapper json;

    @JsonIgnoreProperties(ignoreUnknown=true)
    public record Selection(String slotKey, UUID componentId) {}
    public record Request(UUID baseDroneId, String title, Map<String,String> colorScheme,
                          List<Selection> selectedComponents) {}
    public record Quote(Drone drone, List<DroneComponent> components, ColorPalette hull,
                        Map<String,String> colorScheme, Map<String,Object> specs, BigDecimal price) {}

    public DroneConfiguration owned(UUID user, UUID id) {
        return configs.findById(id).filter(c -> user != null && user.equals(c.getUserId()))
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND,"CONFIG_NOT_FOUND","Configuration not found"));
    }

    @Transactional(readOnly=true)
    public Quote revalidate(UUID userId, UUID configurationId) {
        var c = owned(userId, configurationId);
        try {
            return quote(new Request(c.getBaseDroneId(), c.getTitle(),
                    json.readValue(c.getColorSchemeJson(),new TypeReference<>() {}),
                    json.readValue(c.getSelectedComponentsJson(),new TypeReference<>() {})), true);
        } catch (JsonProcessingException ex) {
            throw new AppException(HttpStatus.CONFLICT,"INVALID_CONFIG","Reopen and correct the saved build");
        }
    }

    public Quote quote(Request request, boolean en) {
        if (request.baseDroneId()==null) throw invalid(en,"Choose a drone","Выберите дрон");
        var drone = drones.findByIdAndActiveTrueAndCategoryActiveTrue(request.baseDroneId())
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND,"DRONE_NOT_FOUND",en?"Drone unavailable":"Дрон недоступен"));
        return catalog().quote(drone,request.colorScheme(),request.selectedComponents(),en);
    }

    public Catalog catalog() {
        return new Catalog(parts.findAllByActiveTrue(),paints.findAllByActiveTrue(),rules.findAll());
    }

    private static final Set<String> PAYLOAD_SLOTS=Set.of("CAMERA_GIMBAL","LED_KIT","PROP_GUARD");
    static int payload(DroneComponent part) {
        return PAYLOAD_SLOTS.contains(part.getSlot()) ? part.getWeightG() : 0;
    }

    public record Catalog(List<DroneComponent> parts,List<ColorPalette> paints,List<CompatibilityRule> rules) {
        public Quote quote(Drone drone, Map<String,String> colors, List<Selection> selected, boolean en) {
            if (!drone.isCustomizable() || drone.getStockQty()<1)
                throw invalid(en,"Drone unavailable for customization","Дрон недоступен для сборки");
            var scheme = colors == null ? Map.<String,String>of() : colors;
            var led = scheme.getOrDefault("led","#00f0ff");
            if (!Set.of("hull","led").containsAll(scheme.keySet()) || led==null || !led.matches("#[a-fA-F0-9]{6}"))
                throw invalid(en,"Invalid color scheme","Проверьте цвета");
            var hull = paints.stream().filter(p -> p.getCode().equals(scheme.getOrDefault("hull","graphite_matte")))
                    .findFirst().orElseThrow(() -> invalid(en,"Hull color unavailable","Цвет корпуса недоступен"));
            var ids = new HashSet<UUID>();
            var slots = new HashSet<String>();
            var chosen = new ArrayList<DroneComponent>();
            BigDecimal price = drone.getBasePrice().add(hull.getPriceModifier());
            BigDecimal minutes = BigDecimal.valueOf(drone.getMaxFlightTimeMin());
            long grams = drone.getBaseWeightG(), payload = 0;
            for (Selection item : selected == null ? List.<Selection>of() : selected) {
                var part = parts.stream().filter(p -> item!=null && p.getId().equals(item.componentId()) && p.getStockQty()>0)
                        .findFirst().orElseThrow(() -> invalid(en,"Component unavailable","Компонент недоступен"));
                if ((item.slotKey()!=null && !part.getSlot().equals(item.slotKey())) ||
                        !ids.add(part.getId()) || !slots.add(part.getSlot()))
                    throw invalid(en,"Select one matching component per slot","Выберите один подходящий компонент для каждого разъёма");
                chosen.add(part);
                price = price.add(part.getPriceDelta());
                grams += part.getWeightG();
                minutes = minutes.add(part.getFlightTimeDeltaMin());
                payload += payload(part);
            }
            for (var rule : rules) if (rule.violated(ids))
                throw invalid(en,rule.getReasonEn(),rule.getReasonRu());
            if (payload>drone.getMaxPayloadG())
                throw invalid(en,"Camera, lights and guards exceed payload limit ("+drone.getMaxPayloadG()+" g)",
                        "Камера, подсветка и защита превышают предел нагрузки ("+drone.getMaxPayloadG()+" г)");
            if (minutes.signum()<=0 || price.signum()<0 || grams<=0)
                throw invalid(en,"Invalid catalog totals","Проверьте характеристики в каталоге");
            return new Quote(drone,List.copyOf(chosen),hull,Map.of("hull",hull.getCode(),"led",led),
                    Map.of("totalWeightG",grams,"estimatedFlightTimeMin",minutes,"payloadG",payload),price);
        }
    }

    private static AppException invalid(boolean en,String english,String russian) {
        return new AppException(HttpStatus.BAD_REQUEST,"INVALID_BUILD",en?english:russian);
    }

    @Transactional
    public DroneConfiguration save(UUID user, String title, String source, Quote quote) {
        String name = title==null ? quote.drone().getNameEn() : title.strip();
        if (name.isBlank() || name.length()>140) throw invalid(true,"Invalid build name","Проверьте название");
        var selected = quote.components().stream().map(p -> Map.of("slotKey",p.getSlot(),"componentId",p.getId(),
                "sku",p.getSku(),"nameRu",p.getNameRu(),"nameEn",p.getNameEn(),"priceDelta",p.getPriceDelta())).toList();
        try {
            return configs.saveAndFlush(DroneConfiguration.builder().userId(user).baseDroneId(quote.drone().getId())
                    .title(name).sourceType(source).calculatedPrice(quote.price())
                    .colorSchemeJson(json.writeValueAsString(quote.colorScheme()))
                    .selectedComponentsJson(json.writeValueAsString(selected))
                    .calculatedSpecsJson(json.writeValueAsString(quote.specs())).build());
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Cannot serialize build",ex);
        }
    }
}
