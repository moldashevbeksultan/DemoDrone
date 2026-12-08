package com.dronelab.customizer;

import com.dronelab.catalog.entity.*;
import com.dronelab.catalog.repository.*;
import com.dronelab.identity.entity.User;
import com.dronelab.identity.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.UUID;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"app.ai.api-key=", "spring.jpa.open-in-view=false"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BuildIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired CategoryRepository categories;
    @Autowired DroneRepository drones;
    @Autowired JdbcTemplate jdbc;

    UserPrincipal student() {
        return new UserPrincipal(User.builder().id(UUID.randomUUID()).role(User.Role.CLIENT).active(true).build());
    }

    @Test void detailPreviewSaveRestoreAndAssistantShareCatalog() throws Exception {
        var category = categories.save(Category.builder().slug("cinematic").nameEn("Film").nameRu("Кино")
                .iconKey("camera").active(true).build());
        var drone = drones.save(Drone.builder().category(category).sku("TEST").slug("test").nameRu("Тест").nameEn("Test")
                .shortDescEn("").shortDescRu("").descriptionEn("").descriptionRu("").basePrice(BigDecimal.TEN)
                .baseWeightG(500).maxPayloadG(200).maxRangeKm(BigDecimal.ONE).maxFlightTimeMin(15)
                .active(true).customizable(true).stockQty(5).build());
        var camera = UUID.randomUUID();
        jdbc.update("insert into color_palettes(id,code,name_ru,name_en,hex_color,price_modifier,is_active) values (?, 'graphite_matte','A','A','#000000',2,true)", UUID.randomUUID());
        jdbc.update("insert into components(id,sku,slot,name_ru,name_en,price_delta,weight_g,thrust_g,battery_mah,flight_time_delta_min,required_glb_name,is_active,stock_qty) values (?, 'C','CAMERA_GIMBAL','Cam','Cam',3,20,0,0,-1,'cam',true,5)", camera);
        String schema="/api/v1/drones/"+drone.getId()+"/customizer-schema";
        jdbc.update("update components set stock_qty=0 where id=?",camera);
        mvc.perform(get(schema)).andExpect(status().isOk()).andExpect(jsonPath("$.components").isEmpty()).andExpect(jsonPath("$.compatibleBuildCount").value(1));
        mvc.perform(get(schema).param("includeOutOfStock","true").header("Accept-Language","en"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.components[0].stockQty").value(0))
                .andExpect(jsonPath("$.components[0].priceDelta").value(3));
        jdbc.update("update components set stock_qty=5 where id=?",camera);
        mvc.perform(get(schema)).andExpect(jsonPath("$.compatibleBuildCount").value(2));
        var owner = user(student());
        for (String key : new String[]{"test", drone.getId().toString()}) {
            mvc.perform(get("/api/v1/drones/" + key)).andExpect(status().isOk()).andExpect(jsonPath("$.categorySlug").value("cinematic"));
        }
        String item = "{\"slotKey\":\"CAMERA_GIMBAL\",\"componentId\":\"" + camera + "\",\"priceDelta\":0}";
        String body = "{\"title\":\"Test\",\"baseDroneId\":\"" + drone.getId() + "\",\"selectedComponents\":[" + item + "]}";
        String path = "/api/v1/configurations";
        mvc.perform(post(path + "/preview").with(owner).contentType("application/json").content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.calculatedPrice").value(15))
                .andExpect(jsonPath("$.calculatedSpecs.estimatedFlightTimeMin").value(14));
        String response = mvc.perform(post(path).with(owner).contentType("application/json").content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.calculatedPrice").value(15))
                .andReturn().getResponse().getContentAsString();
        String detail = path + "/" + mapper.readTree(response).get("id").asText();
        mvc.perform(get(detail).with(owner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.selectedComponents[0].priceDelta").value(3))
                .andExpect(jsonPath("$.colorScheme.hull").value("graphite_matte"));
        mvc.perform(get(detail).with(user(student()))).andExpect(status().isNotFound());
        mvc.perform(delete(detail).with(user(student()))).andExpect(status().isNotFound());
        for (String invalid : new String[]{body.replace(item,item+","+item),body.replace("CAMERA_GIMBAL","MOTOR"),
                body.replace("Test\",","Test\",\"colorScheme\":{\"hull\":\"unknown\"},")}) {
            mvc.perform(post(path).with(owner).contentType("application/json").content(invalid)).andExpect(status().is4xxClientError());
        }
        UUID other = UUID.randomUUID();
        jdbc.update("insert into components(id,sku,slot,name_ru,name_en,price_delta,weight_g,thrust_g,battery_mah,flight_time_delta_min,required_glb_name,is_active,stock_qty) values (?, 'L','LED_KIT','LED','LED',1,10,0,0,0,'led',true,5)", other);
        String both = body.replace(item,item+",{\"slotKey\":\"LED_KIT\",\"componentId\":\""+other+"\"}");
        for (String kind : new String[]{"REQUIRES","INCOMPATIBLE"}) {
            UUID rule = UUID.randomUUID();
            jdbc.update("insert into component_compatibility_rules(id,source_component_id,target_component_id,rule_type,reason_ru,reason_en) values (?,?,?,?,'rule','rule')",rule,camera,other,kind);
            String rejected = kind.equals("REQUIRES") ? body : both;
            mvc.perform(post(path+"/preview").with(owner).contentType("application/json").content(rejected)).andExpect(status().isBadRequest());
            mvc.perform(post(path).with(owner).contentType("application/json").content(rejected)).andExpect(status().isBadRequest());
            jdbc.update("delete from component_compatibility_rules where id=?",rule);
        }
        String ai = "/api/v1/ai/generate";
        String prompt = "{\"prompt\":\"film camera\",\"budgetLimit\":20}";
        var result = mvc.perform(post(ai).with(owner).contentType("application/json").content(prompt))
                .andExpect(status().isOk()).andExpect(jsonPath("$.usedFallback").value(true))
                .andExpect(jsonPath("$.calculatedPrice").value(15)).andExpect(jsonPath("$.selectedComponents[0].componentId").value(camera.toString()))
                .andReturn().getResponse().getContentAsString();
        mvc.perform(get(path + "/" + mapper.readTree(result).get("configurationId").asText()).with(owner))
                .andExpect(status().isOk()).andExpect(jsonPath("$.baseDroneId").value(drone.getId().toString()));
        for (String impossible : new String[]{prompt.replace("20","1"),prompt.replace("film","delivery")}) {
            mvc.perform(post(ai).with(owner).contentType("application/json").content(impossible)).andExpect(status().isUnprocessableEntity());
        }
    }
}
