package com.dronelab.reviews;

import com.dronelab.identity.entity.User;
import com.dronelab.identity.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@EnabledIfEnvironmentVariable(named="DB_URL", matches="jdbc:postgresql:.*")
class ReviewsPostgresTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;

    private RequestPostProcessor account(String role) {
        UUID id=UUID.randomUUID();
        String email=id+"@example.org";
        db.update("insert into users(id,email,password_hash,full_name,role) values (?,?,'!','Private Person',?)",id,email,role);
        return user(new UserPrincipal(User.builder().id(id).email(email).role(User.Role.valueOf(role)).active(true).build()));
    }

    @Test void profileValidatesPartialUpdatesAndCannotChangeRole() throws Exception {
        var a=account("CLIENT");
        String path="/api/v1/users/me";
        for (String invalid : new String[]{"{\"fullName\":null}","{\"fullName\":\"  \"}","{\"role\":\"ADMIN\"}",
                "{\"phone\":\"bad\"}","{\"preferredLocale\":\"xx\"}"})
            mvc.perform(patch(path).with(a).contentType("application/json").content(invalid)).andExpect(status().isBadRequest());
        mvc.perform(patch(path).with(a).contentType("application/json")
                .content("{\"fullName\":\"  New Name  \",\"preferredLocale\":\"en\",\"phone\":\"+7 1234567890\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.fullName").value("New Name"));
        mvc.perform(patch(path).with(a).contentType("application/json").content("{\"phone\":null}")).andExpect(status().isOk());
        mvc.perform(get(path).with(a)).andExpect(jsonPath("$.phone").doesNotExist())
                .andExpect(jsonPath("$.preferredLocale").value("en")).andExpect(jsonPath("$.role").value("CLIENT"));
    }

    @Test void oneReviewPerPilotAndModerationProtectsPrivateDrafts() throws Exception {
        var a=account("CLIENT"); var b=account("CLIENT"); var teacher=account("ADMIN");
        UUID drone=db.queryForObject("select id from drones where is_active limit 1",UUID.class);
        String path="/api/v1/reviews/"+drone;
        mvc.perform(get(path)).andExpect(status().is4xxClientError());
        for (String invalid : new String[]{"0","6","2.4","null","\"4\""})
            mvc.perform(put(path).with(a).contentType("application/json").content("{\"rating\":"+invalid+",\"comment\":\"ok\"}"))
                    .andExpect(status().isBadRequest());
        mvc.perform(put(path).with(a).contentType("application/json").content("{\"rating\":4,\"comment\":\"me@example.org\"}"))
                .andExpect(status().isBadRequest());
        String body="{\"rating\":4,\"comment\":\"Smooth flight\"}";
        mvc.perform(put(path).with(a).contentType("application/json").content(body)).andExpect(status().isOk());
        String id=json.readTree(mvc.perform(get(path).with(a)).andReturn().getResponse().getContentAsString()).at("/own/id").asText();
        String moderation="/api/v1/reviews/"+id+"/approval";
        String approve="{\"approved\":true,"+body.substring(1);
        String hidden=mvc.perform(get(path).with(b)).andExpect(jsonPath("$.own").doesNotExist()).andReturn().getResponse().getContentAsString();
        assertFalse(hidden.contains("Smooth flight"));
        mvc.perform(get(path).with(teacher)).andExpect(jsonPath("$.pending[?(@.id == '"+id+"')]").isNotEmpty());
        mvc.perform(patch(moderation).with(b).contentType("application/json").content(approve)).andExpect(status().isForbidden());
        mvc.perform(patch(moderation).with(teacher).contentType("application/json").content(approve)).andExpect(status().isOk());
        String visible=mvc.perform(get(path).with(b)).andExpect(jsonPath("$.published[?(@.id == '"+id+"')]").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        assertFalse(visible.contains("@") || visible.contains("Private Person") || visible.contains("userId"));
        mvc.perform(put(path).with(a).contentType("application/json").content(body.replace("Smooth","New"))).andExpect(status().isOk());
        mvc.perform(patch(moderation).with(teacher).contentType("application/json").content(approve)).andExpect(status().isConflict());
        assertFalse(mvc.perform(get(path).with(b)).andReturn().getResponse().getContentAsString().contains("New flight"));
        assertEquals(1,db.queryForObject("select count(*) from reviews where user_id=(select user_id from reviews where id=?) and drone_id=?",Integer.class,UUID.fromString(id),drone));
    }
}
