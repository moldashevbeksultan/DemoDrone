package com.dronelab.customizer.service;

import com.dronelab.catalog.entity.*;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

/** Count equipment sets, once each regardless of paint. The immutable cache key
 * changes on stock exhaustion, rule edits or changes to relevant catalog values.
 * The cache never holds managed entities or student data. */
@Service
public class BuildCount {
    private record Part(UUID id,String slot,int grams,int payload,long hundredthMinutes,long cents) {}
    private record Key(int maxPayload,int grams,long hundredthMinutes,long cents,
                       Set<Part> parts,Set<CompatibilityRule.Constraint> rules) {}
    private final Map<Key,Long> cache=new LinkedHashMap<>(64,.75f,true) {
        @Override protected boolean removeEldestEntry(Map.Entry<Key,Long> eldest) {
            return size()>128;
        }
    };

    public long count(Drone drone,List<DroneComponent> components,List<ColorPalette> paints,List<CompatibilityRule> rules) {
        if (!drone.isCustomizable() || drone.getStockQty()<1 || paints.isEmpty()) return 0;
        // A combination counts if at least one finish yields a non-negative total.
        var finish=paints.stream().map(ColorPalette::getPriceModifier).max(BigDecimal::compareTo).orElseThrow();
        var parts=components.stream().filter(p->p.getStockQty()>0).map(p->new Part(
                p.getId(),p.getSlot(),p.getWeightG(),BuildService.payload(p),
                p.getFlightTimeDeltaMin().movePointRight(2).longValueExact(),
                p.getPriceDelta().movePointRight(2).longValueExact())).collect(Collectors.toUnmodifiableSet());
        var key=new Key(drone.getMaxPayloadG(),drone.getBaseWeightG(),100L*drone.getMaxFlightTimeMin(),
                drone.getBasePrice().add(finish).movePointRight(2).longValueExact(),parts,
                rules.stream().map(CompatibilityRule::constraint).collect(Collectors.toUnmodifiableSet()));
        synchronized (cache) {
            return cache.computeIfAbsent(key,k->{
                var groups=List.copyOf(k.parts.stream().collect(Collectors.groupingBy(Part::slot)).values());
                return visit(groups,0,new HashSet<>(),k.rules,k.maxPayload,k.grams,k.hundredthMinutes,k.cents);
            });
        }
    }

    private long visit(List<List<Part>> groups,int index,Set<UUID> ids,Set<CompatibilityRule.Constraint> rules,
                       long remaining,long grams,long minutes,long cents) {
        if (index==groups.size()) {
            if (remaining<0 || grams<=0 || minutes<=0 || cents<0) return 0;
            for (var rule:rules) if (rule.violated(ids)) return 0;
            return 1;
        }
        long count=visit(groups,index+1,ids,rules,remaining,grams,minutes,cents);
        for (var p:groups.get(index)) {
            ids.add(p.id);
            count+=visit(groups,index+1,ids,rules,remaining-p.payload,grams+p.grams,minutes+p.hundredthMinutes,cents+p.cents);
            ids.remove(p.id);
        }
        return count;
    }
}
