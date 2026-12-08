package com.dronelab.ai.service;

import com.dronelab.ai.dto.*;
import com.dronelab.catalog.entity.*;
import com.dronelab.catalog.repository.DroneRepository;
import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.repository.DroneConfigurationRepository;
import com.dronelab.customizer.service.BuildService;
import com.dronelab.customizer.service.BuildService.*;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.*;

@Service
@RequiredArgsConstructor
public class AiDroneGeneratorService {
    private final CivilSafetyGuardrail safety;
    private final AiIntentExtractor extractor;
    private final DroneRepository drones;
    private final BuildService builds;
    private final DroneConfigurationRepository configs;
    private final ObjectMapper json;

    public AiGenerateResponse generate(UUID userId, AiGenerateRequest request, String locale) {
        safety.validateCivilAndSportsPrompt(request.prompt());
        boolean en = locale.toLowerCase(Locale.ROOT).startsWith("en");
        var extraction = extractor.extract(request.prompt(), request.preferredCategorySlug());
        var catalog = builds.catalog();
        var prefs = BuildPreferences.parse(request, extraction.intent(), catalog.parts(), en);
        var models = drones.candidates(prefs.category());
        var named = models.stream().filter(d -> List.of(d.getSku(),d.getSlug(),d.getNameEn(),d.getNameRu())
                .stream().anyMatch(name -> prefs.text().contains(BuildPreferences.normalize(name)))).toList();
        if (!named.isEmpty()) models = named;
        var paints = catalog.paints().stream().filter(p -> prefs.paint()==null || prefs.paint().equals(p.getCode()))
                .sorted(Comparator.comparing(ColorPalette::getPriceModifier).thenComparing(ColorPalette::getCode)).toList();
        if (models.isEmpty() || paints.isEmpty()) throw BuildPreferences.noMatch(en);

        var solver = new CatalogSuggestions(catalog,prefs,en);
        var candidates = new ArrayList<Quote>();
        BigDecimal minimum = null;
        for (var drone : models) {
            var required = solver.required(drone,paints.get(0));
            for (var quote : required) {
                if (minimum==null || quote.price().compareTo(minimum)<0) minimum=quote.price();
            }
            candidates.addAll(solver.complete(required));
        }
        if (minimum==null) throw BuildPreferences.noMatch(en);
        if (candidates.isEmpty()) throw new AppException(HttpStatus.UNPROCESSABLE_ENTITY,"BUDGET_TOO_LOW",
                (en?"Budget too low. Matching builds start at $":"Недостаточно бюджета. Подходящие сборки стоят от $")+minimum);

        // Rotate close matches for this student only. A repeat can change the model or
        // parts, while the same hard constraints, stock checks and budget still apply.
        var history=configs.findTop12ByUserIdAndSourceTypeOrderByCreatedAtDesc(userId,"AI_GENERATED");
        var recentModels=new HashMap<UUID,Integer>();
        var recentBuilds=new HashMap<String,Integer>();
        for (int i=0;i<history.size();i++) {
            var saved=history.get(i);
            recentModels.putIfAbsent(saved.getBaseDroneId(),history.size()-i);
            try {
                var ids=new TreeSet<String>();
                json.readTree(saved.getSelectedComponentsJson()).forEach(c->ids.add(c.path("componentId").asText()));
                recentBuilds.putIfAbsent(saved.getBaseDroneId()+ids.toString(),history.size()-i);
            } catch (JsonProcessingException ex) {
                throw new IllegalStateException("Invalid saved component list",ex);
            }
        }
        candidates.sort(solver.rank());
        int threshold=solver.score(candidates.get(0))-(prefs.economical()?0:12);
        Quote choice=candidates.stream().filter(q->solver.score(q)>=threshold)
                .min(Comparator.comparingInt((Quote q)->recentBuilds.getOrDefault(signature(q),0))
                        .thenComparingInt(q->recentModels.getOrDefault(q.drone().getId(),0))
                        .thenComparing(solver.rank())).orElseThrow();
        var allowedPaints=paints.stream().filter(p->prefs.fits(choice.price()
                .subtract(choice.hull().getPriceModifier()).add(p.getPriceModifier()))).toList();
        var paint=allowedPaints.get(prefs.economical()?0:history.size()%allowedPaints.size());
        var best=catalog.quote(choice.drone(),Map.of("hull",paint.getCode(),"led",prefs.led()),
                CatalogSuggestions.selections(choice.components()),en);
        var drone=best.drone();
        String title=en?drone.getNameEn():drone.getNameRu();
        var saved=builds.save(userId,title.substring(0,Math.min(140,title.length())),"AI_GENERATED",best);
        String explanation=en?"Saved using catalog prices and classroom compatibility rules.":
                "Сборка сохранена по ценам каталога с учётом учебных правил совместимости.";
        if (prefs.endurance()) explanation+=en?" Longer estimated flight time was preferred.":"При подборе учитывалась длительность полёта.";
        if (prefs.fast()) explanation+=en?" Model speed was a priority.":"При подборе учитывалась скорость модели.";
        if (prefs.light()) explanation+=en?" Lower weight was preferred.":"При подборе учитывалась масса.";
        return new AiGenerateResponse(saved.getId(),drone.getId(),drone.getSku(),drone.getCategory().getSlug(),
                saved.getTitle(),explanation,best.price(),best.specs(),best.colorScheme(),best.hull().getHexColor(),
                best.components().stream().map(p->new AiGenerateResponse.SelectedComponentDto(p.getSlot(),p.getId(),
                        p.getSku(),en?p.getNameEn():p.getNameRu(),p.getPriceDelta())).toList(),
                solver.alternatives(best),extraction.usedFallback());
    }

    private static String signature(Quote quote) {
        var ids=new TreeSet<String>();
        quote.components().forEach(c->ids.add(c.getId().toString()));
        return quote.drone().getId()+ids.toString();
    }
}
