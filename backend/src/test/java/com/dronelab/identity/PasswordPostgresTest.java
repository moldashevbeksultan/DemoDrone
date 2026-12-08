package com.dronelab.identity;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="DB_URL",matches="jdbc:postgresql:.*")
@EnabledIfEnvironmentVariable(named="QA_DISPOSABLE",matches="yes")
class PasswordPostgresTest {
    @TempDir static Path folder;
    static final String teacher=UUID.randomUUID()+"@example.org", original=UUID.randomUUID().toString();
    @DynamicPropertySource static void settings(DynamicPropertyRegistry properties) throws IOException {
        Path file=folder.resolve("teacher.txt");
        Files.write(file,List.of(teacher,original));
        properties.add("DRONELAB_TEACHER_FILE",file::toString);
    }
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    @Autowired com.dronelab.admin.AdminBootstrap bootstrap;

    ResultActions postBody(String path,Object body) throws Exception {
        return mvc.perform(post("/api/v1/"+path).contentType("application/json").content(json.writeValueAsString(body)));
    }
    JsonNode login(String email,String password) throws Exception {
        return json.readTree(postBody("auth/login",Map.of("email",email,"password",password)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray());
    }
    ResultActions change(JsonNode tokens,String path,String old,String next,String confirm) throws Exception {
        return mvc.perform(put("/api/v1/"+path+"/password").header("Authorization","Bearer "+tokens.get("accessToken").asText())
                .contentType("application/json").content(json.writeValueAsString(Map.of(
                        "currentPassword",old,"newPassword",next,"confirmPassword",confirm))));
    }
    void invalidated(JsonNode tokens) throws Exception {
        mvc.perform(get("/api/v1/users/me").header("Authorization","Bearer "+tokens.get("accessToken").asText()))
                .andExpect(status().isUnauthorized());
        postBody("auth/refresh",Map.of("refreshToken",tokens.get("refreshToken").asText())).andExpect(status().isUnauthorized());
    }
    @Test void selfChangeAndTeacherResetRevokeSessionsAndOnlySyncTeacherCredential() throws Exception {
        String email=UUID.randomUUID()+"@example.org", first=UUID.randomUUID().toString(), second=UUID.randomUUID().toString();
        String reset=UUID.randomUUID().toString(), next="Учебный-"+UUID.randomUUID();
        var admin=login(teacher,original);
        postBody("auth/register",Map.of("email",email,"password",first,"fullName","Student")).andExpect(status().isCreated());
        var student=login(email,first);
        String target="admin/students/"+student.at("/user/id").asText();
        change(student,target,"",reset,reset).andExpect(status().isForbidden());
        change(admin,"admin/students/"+admin.at("/user/id").asText(),"",reset,reset).andExpect(status().isNotFound());
        change(student,"users/me","wrong",second,second).andExpect(status().isBadRequest());
        change(student,"users/me",first,second,"mismatch").andExpect(status().isBadRequest());
        change(student,"users/me",first,"я".repeat(37),"я".repeat(37)).andExpect(status().isBadRequest());
        change(student,"users/me",first,second,second).andExpect(status().isNoContent());
        invalidated(student);
        postBody("auth/login",Map.of("email",email,"password",first)).andExpect(status().isUnauthorized());
        var current=login(email,second);
        change(admin,target,"",reset,reset).andExpect(status().isNoContent());
        invalidated(current);
        login(email,reset);
        Path file=folder.resolve("teacher.txt");
        assertTrue(Files.readAllLines(file).equals(List.of(teacher,original)));
        Files.move(file,folder.resolve("saved"));
        change(admin,"users/me",original,next,next).andExpect(status().is5xxServerError());
        login(teacher,original);
        Files.move(folder.resolve("saved"),file);
        change(admin,"users/me",original,next,next).andExpect(status().isNoContent());
        invalidated(admin);
        login(teacher,next);
        assertTrue(Files.readAllLines(file).equals(List.of(teacher,next)));
        // Simulate interruption between database commit and atomic file replacement.
        Path pending=folder.resolve("teacher.txt.pending");
        Files.move(file,pending);
        Files.write(file,List.of(teacher,original));
        bootstrap.run(null);
        assertTrue(Files.readAllLines(file).equals(List.of(teacher,next)));
        assertFalse(Files.exists(pending));
        Files.write(pending,List.of(teacher,original));
        bootstrap.run(null);
        assertFalse(Files.exists(pending));
        login(teacher,next);
        assertEquals(3,db.queryForObject("""
                select count(*) from audit_logs where entity_id in (?,?) and action in ('PASSWORD_CHANGED','STUDENT_PASSWORD_RESET')
                  and payload_diff_json is null
                """,Integer.class,UUID.fromString(student.at("/user/id").asText()),UUID.fromString(admin.at("/user/id").asText())));
    }
}
