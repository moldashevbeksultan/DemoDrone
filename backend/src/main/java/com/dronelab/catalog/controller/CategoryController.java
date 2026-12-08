package com.dronelab.catalog.controller;

import com.dronelab.catalog.repository.CategoryRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/categories")
@RequiredArgsConstructor
@Tag(name = "Categories", description = "Civil & sports drone categories")
public class CategoryController {

    private final CategoryRepository categoryRepository;

    @GetMapping
    @Operation(summary = "List all active drone categories")
    public ResponseEntity<List<Map<String, Object>>> listCategories(
            @RequestHeader(value = "Accept-Language", defaultValue = "ru") String locale
    ) {
        boolean isEn = "en".equalsIgnoreCase(locale);
        List<Map<String, Object>> result = categoryRepository.findAllByActiveTrueOrderBySortOrderAsc().stream()
                .map(c -> Map.<String, Object>of(
                        "id", c.getId(),
                        "slug", c.getSlug(),
                        "name", isEn ? c.getNameEn() : c.getNameRu(),
                        "description", isEn ? (c.getDescriptionEn() != null ? c.getDescriptionEn() : "") : (c.getDescriptionRu() != null ? c.getDescriptionRu() : ""),
                        "iconKey", c.getIconKey()
                ))
                .toList();
        return ResponseEntity.ok(result);
    }
}
