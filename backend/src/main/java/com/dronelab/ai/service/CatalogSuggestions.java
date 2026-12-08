package com.dronelab.ai.service;

import com.dronelab.ai.dto.AiGenerateResponse.AlternativeComponentDto;
import com.dronelab.catalog.entity.*;
import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.service.BuildService.*;
import java.util.*;

/** Search optional upgrades in a bounded set of promising builds. Every suggestion
 * and every single-slot alternative passes the same quote as a manual build. */
record CatalogSuggestions(Catalog catalog, BuildPreferences prefs, boolean en) {
    static List<Selection> selections(List<DroneComponent> parts) {
        return parts.stream().map(p->new Selection(p.getSlot(),p.getId())).toList();
    }

    int score(Quote q) { return prefs.score(q.drone(),q.components(),q.price()); }

    Comparator<Quote> rank() {
        return Comparator.comparingInt(this::score).reversed().thenComparing(Quote::price)
                .thenComparing(q->q.drone().getSku());
    }

    List<Quote> required(Drone drone,ColorPalette hull) {
        List<Quote> current=List.of(catalog.quote(drone,Map.of("hull",hull.getCode(),"led",prefs.led()),List.of(),en));
        // Resolve named parts first so their required accessories constrain subsequent slots.
        for (var entry:prefs.required().entrySet().stream().sorted(Comparator.comparing(e->e.getValue().isEmpty())).toList()) {
            current=expand(current,entry.getKey(),entry.getValue(),true);
        }
        return current;
    }

    List<Quote> complete(List<Quote> required) {
        var current=required.stream().filter(q->prefs.fits(q.price())).sorted(rank()).limit(24).toList();
        for (String slot:prefs.optional()) current=expand(current,slot,"",false);
        return current;
    }

    private List<Quote> expand(List<Quote> current,String slot,String sku,boolean mandatory) {
        var options=catalog.parts().stream().filter(p->p.getStockQty()>0 && slot.equals(p.getSlot())
                && (sku.isEmpty() || sku.equals(p.getSku()))).sorted(Comparator.comparing(DroneComponent::getSku)).toList();
        var result=new ArrayList<Quote>();
        for (var q:current) {
            var installed=q.components().stream().filter(p->slot.equals(p.getSlot())).findFirst();
            if (installed.isPresent()) {
                if (sku.isEmpty() || installed.get().getSku().equals(sku)) result.add(q);
                continue;
            }
            if (!mandatory) result.add(q);
            for (var option:options) {
                var trial=new LinkedHashMap<UUID,Selection>();
                selections(q.components()).forEach(s->trial.put(s.componentId(),s));
                trial.put(option.getId(),new Selection(slot,option.getId()));
                // Close transitive REQUIRES rules, including cycles, before validation.
                boolean added;
                do {
                    added=false;
                    for (var rule:catalog.rules()) {
                        if ("REQUIRES".equals(rule.getRuleType()) && trial.containsKey(rule.getSourceComponentId())
                                && !trial.containsKey(rule.getTargetComponentId())) {
                            trial.put(rule.getTargetComponentId(),new Selection(null,rule.getTargetComponentId()));
                            added=true;
                        }
                    }
                } while (added);
                var next=checked(q,List.copyOf(trial.values()));
                if (next!=null && (mandatory || prefs.fits(next.price()))) result.add(next);
            }
        }
        if (mandatory) return result;
        return result.stream().sorted(rank()).limit(24).toList();
    }

    private Quote checked(Quote base,List<Selection> parts) {
        try {
            return catalog.quote(base.drone(),base.colorScheme(),parts,en);
        } catch (AppException ex) {
            if (!"INVALID_BUILD".equals(ex.getErrorCode())) throw ex;
            return null;
        }
    }

    List<AlternativeComponentDto> alternatives(Quote best) {
        var alternatives=new ArrayList<AlternativeComponentDto>();
        for (var installed:best.components()) {
            if (!prefs.required().getOrDefault(installed.getSlot(),"").isEmpty()) continue;
            var options=catalog.parts().stream().filter(p->p.getStockQty()>0 && p.getSlot().equals(installed.getSlot())
                    && !p.getId().equals(installed.getId())).sorted(Comparator.comparing(DroneComponent::getPriceDelta)).toList();
            for (var option:options) {
                var trial=best.components().stream().map(p->p==installed?option:p).toList();
                var replacement=checked(best,selections(trial));
                if (replacement==null || !prefs.fits(replacement.price())) continue;
                alternatives.add(new AlternativeComponentDto(option.getSlot(),option.getId(),option.getSku(),
                        en?option.getNameEn():option.getNameRu(),option.getPriceDelta()));
                break;
            }
        }
        return alternatives;
    }
}
