package com.dronelab.ai.service;

import com.dronelab.common.exception.AppException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class CivilSafetyGuardrail {

    private static final List<String> BANNED_TERMS = List.of(
            "weapon", "gun", "rifle", "bomb", "explosive", "missile", "grenade",
            "combat", "military", "warfare", "attack", "kill", "strike", "ammunition",
            "оружие", "бомба", "взрывчат", "боеприпас", "ракета", "граната",
            "боевой", "военный", "атака", "ударный", "поражени"
    );

    public void validateCivilAndSportsPrompt(String prompt) {
        String lower = prompt.toLowerCase();
        for (String term : BANNED_TERMS) {
            if (lower.contains(term)) {
                throw new AppException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "POLICY_VIOLATION",
                        "DRONE LAB supports only civil, commercial, and sports drone configurations."
                );
            }
        }
    }
}
