package com.dronelab.customizer;

import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.service.BuildService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {"DRONELAB_ADMIN_EMAIL=", "DRONELAB_ADMIN_PASSWORD=", "app.ai.api-key="})
@Transactional
@EnabledIfEnvironmentVariable(named="DB_URL", matches="jdbc:postgresql:.*")
class BuildPostgresTest {
    @Autowired BuildService builds;
    @Autowired com.dronelab.ai.service.AiDroneGeneratorService assistant;
    @Autowired JdbcTemplate db;
    @Autowired EntityManager entities;

    @Test void countsMatchIndependentEnumerationOfTheSeedCatalog() {
        // Restrict this assertion to the original fixture. Installations may add their own parts.
        var catalog=builds.catalog();
        org.junit.jupiter.api.Assumptions.assumeTrue(catalog.parts().size()==28 && catalog.rules().size()==7);
        var counter=new com.dronelab.customizer.service.BuildCount();
        var race=entities.createQuery("from Drone where sku='DL-RACE-V5'",com.dronelab.catalog.entity.Drone.class).getSingleResult();
        var film=entities.createQuery("from Drone where sku='DL-CINE-X1'",com.dronelab.catalog.entity.Drone.class).getSingleResult();
        race.setStockQty(1);
        film.setStockQty(1);
        catalog.parts().forEach(p->p.setStockQty(1));
        assertEquals(7182,counter.count(race,catalog.parts(),catalog.paints(),catalog.rules()));
        assertEquals(31680,counter.count(film,catalog.parts(),catalog.paints(),catalog.rules()));
    }

    @Test void expandedCatalogAndAssistantRespectRequestedPartsRulesAndBudget() {
        assertTrue(db.queryForObject("select min(n) from (select count(d.id) n from categories c left join drones d on d.category_id=c.id group by c.id) counts",Integer.class)>=3);
        UUID owner=db.queryForObject("insert into users(email,password_hash,full_name,role,is_active) values (?, '!', 'Test', 'CLIENT', true) returning id",UUID.class,UUID.randomUUID()+"@example.org");
        var film=assistant.generate(owner,new com.dronelab.ai.dto.AiGenerateRequest(
                "Белая складная рама, камера 8K для киносъёмки",null,new java.math.BigDecimal("3500")),"ru");
        var quote=builds.revalidate(owner,film.configurationId());
        assertEquals("cinematic",film.categorySlug());
        assertEquals("pearl_white",quote.hull().getCode());
        assertEquals(quote.hull().getHexColor(),film.hullHex());
        assertTrue(quote.price().intValue()<=3500);
        assertTrue(quote.components().stream().anyMatch(c->c.getSku().equals("CMP-CAM-8K")));
        assertTrue(quote.components().stream().anyMatch(c->c.getSku().equals("CMP-FRAME-FOLD")));
        var repeat=assistant.generate(owner,new com.dronelab.ai.dto.AiGenerateRequest(
                "Белая складная рама, камера 8K для киносъёмки",null,new java.math.BigDecimal("3500")),"ru");
        assertNotEquals(film.baseDroneId(),repeat.baseDroneId());
        assertFalse(film.alternatives().isEmpty());
        var race=assistant.generate(owner,new com.dronelab.ai.dto.AiGenerateRequest(
                "Fast racing drone with three-blade props and red lights",null,new java.math.BigDecimal("1500")),"en");
        assertEquals("racing",race.categorySlug());
        assertNotEquals(film.baseDroneId(),race.baseDroneId());
        assertEquals("#f43f5e",race.colorScheme().get("led"));
        var examples=Map.of(
                "Киносъёмка, панорамная камера и складная рама",List.of("CMP-CAM-PANO","CMP-FRAME-FOLD"),
                "Гонки, спортивная рама и трёхлопастные винты",List.of("CMP-FRAME-SPORT","CMP-PROP-TRI"),
                "Долгий полёт, тихие винты и зелёный корпус",List.of("CMP-PROP-SILENT","CMP-BAT-MAX"));
        examples.forEach((prompt,expected)->{
            var suggestion=assistant.generate(owner,new com.dronelab.ai.dto.AiGenerateRequest(prompt,null,null),"ru");
            assertTrue(suggestion.selectedComponents().stream().map(c->c.sku()).toList().containsAll(expected),prompt);
            if(prompt.contains("зелёный")) assertEquals("forest_green",suggestion.colorScheme().get("hull"));
        });
        assertTrue(builds.revalidate(owner,race.configurationId()).components().stream().anyMatch(c->c.getSku().equals("CMP-PROP-TRI")));
        assertThrows(AppException.class,()->assistant.generate(owner,new com.dronelab.ai.dto.AiGenerateRequest(
                "Cinema camera under $20",null,null),"en"));
        assertThrows(AppException.class,()->assistant.generate(owner,new com.dronelab.ai.dto.AiGenerateRequest(
                "CMP-FRAME-LITE and CMP-BAT-MAX", "custom",null),"en"));
    }

    @Test void jsonbRetainsStructureAndCheckoutRechecksCurrentCatalog() {
        UUID owner = db.queryForObject("""
                insert into users(email,password_hash,full_name,role,is_active)
                values (?, '!', 'Build test', 'CLIENT', true) returning id
                """, UUID.class, UUID.randomUUID()+"@example.org");
        UUID drone = db.queryForObject("select id from drones where sku='DL-CINE-X1'",UUID.class);
        UUID camera = db.queryForObject("select id from components where sku='CMP-CAM-4K'",UUID.class);
        db.update("update drones set stock_qty=1 where id=?",drone);
        db.update("update components set stock_qty=1 where id=?",camera);
        var request = new BuildService.Request(drone,"Round trip",Map.of("hull","obsidian_black","led","#123456"),
                List.of(new BuildService.Selection("CAMERA_GIMBAL",camera)));
        var quote = builds.quote(request,true);
        UUID id = builds.save(owner,request.title(),"USER_CUSTOM",quote).getId();
        entities.clear();
        assertEquals("object,array,object",db.queryForObject("""
                select concat_ws(',',jsonb_typeof(color_scheme_json),jsonb_typeof(selected_components_json),
                                   jsonb_typeof(calculated_specs_json))
                from drone_configurations where id=?
                """,String.class,id));
        assertEquals(quote.price(),builds.revalidate(owner,id).price());
        assertThrows(AppException.class,()->builds.revalidate(UUID.randomUUID(),id));
        db.update("update components set is_active=false where id=?",camera);
        entities.clear();
        assertThrows(AppException.class,()->builds.revalidate(owner,id));
    }
}
