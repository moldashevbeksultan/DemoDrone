package com.dronelab.admin;

import com.dronelab.identity.entity.User;
import com.dronelab.identity.security.UserPrincipal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"DRONELAB_ADMIN_EMAIL=", "DRONELAB_ADMIN_PASSWORD="})
@AutoConfigureMockMvc
@Transactional
@EnabledIfEnvironmentVariable(named="DB_URL", matches="jdbc:postgresql:.*")
class AdminPostgresTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired PasswordEncoder encoder;
    @Autowired AdminBootstrap bootstrap;

    @Test void stockRequiresTeacherAndFreshCountAndAuditsBothKinds() throws Exception {
        UUID actor=UUID.randomUUID();
        db.update("insert into users(id,email,password_hash,full_name,role) values (?,?,'!','Teacher','ADMIN')",actor,actor+"@example.org");
        var admin=user(new UserPrincipal(User.builder().id(actor).email("teacher@example.org")
                .passwordHash("!").role(User.Role.ADMIN).build()));
        String inventory="/api/v1/admin/inventory";
        mvc.perform(get(inventory).with(user("student").roles("CLIENT"))).andExpect(status().isForbidden());
        for (String kind : java.util.List.of("DRONE","COMPONENT")) {
            String table=kind.equals("DRONE")?"drones":"components";
            var item=db.queryForMap("select id,sku,stock_qty from "+table+" limit 1");
            int old=(Integer)item.get("stock_qty");
            mvc.perform(get(inventory).param("q",item.get("sku").toString()).with(admin))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].stock").value(old));
            String path=inventory+"/"+kind+"/"+item.get("id")+"/replenish";
            String body="{\"amount\":7,\"expectedStock\":"+old+"}";
            mvc.perform(post(path).with(user("student").roles("CLIENT")).contentType("application/json").content(body))
                    .andExpect(status().isForbidden());
            for(String bad:java.util.List.of("0","-2","1.5","10001"))
                mvc.perform(post(path).with(admin).contentType("application/json").content("{\"amount\":"+bad+",\"expectedStock\":"+old+"}"))
                        .andExpect(status().isBadRequest());
            mvc.perform(post(path).with(admin).contentType("application/json").content(body))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.stock").value(old+7));
            mvc.perform(post(path).with(admin).contentType("application/json").content(body)).andExpect(status().isConflict());
            assertEquals(old+7,db.queryForObject("select stock_qty from "+table+" where id=?",Integer.class,item.get("id")));
            assertEquals(1,db.queryForObject("""
                    select count(*) from audit_logs where action='STOCK_REPLENISHED' and actor_user_id=?
                    and entity_type=? and entity_id=? and payload_diff_json->>'amount'='7'
                    """,Integer.class,actor,kind,item.get("id")));
        }
    }

    @Test void studentDetailBoundsFlightsAndCartAndExcludesOtherAccounts() throws Exception {
        UUID student=UUID.randomUUID(),other=UUID.randomUUID();
        for(UUID owner:java.util.List.of(student,other)) {
            db.update("insert into users(id,email,password_hash,full_name,role) values (?,?,'!','Student','CLIENT')",owner,owner+"@example.org");
            db.update("insert into arena_pilots(user_id) values (?)",owner);
            db.update("""
                    insert into arena_sessions(user_id,track_slug,game_mode,score,lap_time_ms,checkpoints_passed,client_platform)
                    select ?,?,'RACING',2000,12345,8,'WEB' from generate_series(1,21)
                    """,owner,owner.equals(student)?"lesson":"private");
            db.update("insert into carts(user_id) values (?)",owner);
            db.update("""
                    insert into cart_items(cart_id,drone_id,quantity,unit_price_snapshot)
                    select c.id,d.id,?,d.base_price from carts c cross join drones d where c.user_id=? limit 1
                    """,owner.equals(student)?2:9,owner);
        }
        String path="/api/v1/admin/students/"+student;
        mvc.perform(get(path).with(user("student").roles("CLIENT"))).andExpect(status().isForbidden());
        mvc.perform(get(path).with(user("teacher").roles("ADMIN"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.flightCount").value(21)).andExpect(jsonPath("$.flights.length()").value(20))
                .andExpect(jsonPath("$.flights[0].trackSlug").value("lesson"))
                .andExpect(jsonPath("$.flights[0].lapTimeMs").value(12345))
                .andExpect(jsonPath("$.cartCount").value(1)).andExpect(jsonPath("$.cart[0].quantity").value(2));
    }

    @Test void bootstrapActivatesRetiredCredentialOnlyOnce() {
        String email = UUID.randomUUID()+"@example.org";
        String secret = UUID.randomUUID().toString();
        db.update("insert into users(email,password_hash,full_name,role,is_active) values (?,'!bootstrap-required','Teacher','ADMIN',false)",email);
        assertThrows(IllegalStateException.class, () -> bootstrap.provision(email, "short"));
        bootstrap.provision(email,secret);
        assertTrue(encoder.matches(secret,db.queryForObject(
                "select password_hash from users where email=? and is_active",String.class,email)));
    }

    @Test void bootstrapNeverPromotesStudentsOrResetsAnExistingPassword() {
        String email = UUID.randomUUID()+"@example.org";
        String secret = UUID.randomUUID().toString();
        bootstrap.provision(email, secret);
        bootstrap.provision(email, UUID.randomUUID().toString());
        assertTrue(encoder.matches(secret, db.queryForObject(
                "select password_hash from users where email=? and role='ADMIN'", String.class, email)));
        db.update("update users set role='CLIENT' where email=?", email);
        assertThrows(IllegalStateException.class, () -> bootstrap.provision(email, secret));
    }

    @Test void teacherCanFindStudentReadHistoricalPricesAndAuditStatusChanges() throws Exception {
        UUID teacher = UUID.randomUUID(), student = UUID.randomUUID(), order = UUID.randomUUID();
        String email = student+"@example.org";
        db.update("insert into users(id,email,password_hash,full_name,role) values (?,?,'!','Tutor','ADMIN'),(?,?,'!','Алёна','CLIENT')",
                teacher,teacher+"@example.org",student,email);
        db.update("""
                insert into orders(id,user_id,order_number,status,total_amount,shipping_address_json,payment_method,payment_status)
                values (?,?,?,'PENDING',70,'{}','DEMO','UNPAID')
                """,order,student,order.toString().substring(0,20));
        db.update("""
                insert into order_items(order_id,item_title_snapshot,quantity,unit_price,line_total,config_snapshot_json)
                values (?,'Saved',2,35,70,'{"colorScheme":{"hull":"blue"},"selectedComponents":[{"name":"Original","priceDelta":3}]}')
                """,order);
        var admin = user(new UserPrincipal(User.builder().id(teacher).email("teacher@example.org")
                .passwordHash("!").role(User.Role.ADMIN).build()));
        UUID build = UUID.randomUUID();
        db.update("""
                insert into drone_configurations(id,user_id,base_drone_id,source_type,title,color_scheme_json,
                  selected_components_json,calculated_price,calculated_specs_json)
                select ?,?,id,'USER_CUSTOM','Lesson','{"hull":"blue"}','[]',35,'{}' from drones limit 1
                """,build,student);
        mvc.perform(get("/api/v1/admin/builds").param("q",email).with(admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].id").value(build.toString()));
        mvc.perform(get("/api/v1/admin/builds/"+build).with(admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.colorScheme.hull").value("blue"));
        mvc.perform(get("/api/v1/admin/students/"+student).with(admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.orderCount").value(1))
                .andExpect(jsonPath("$.buildCount").value(1));
        var totals = mvc.perform(get("/api/v1/admin/analytics/overview").with(admin))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var amounts = new com.fasterxml.jackson.databind.ObjectMapper().readTree(totals).get("amounts");
        boolean usd = false;
        for (var sum : amounts) if ("USD".equals(sum.get("currency").asText())) {
            usd = true;
            assertEquals(0, db.queryForObject("select sum(total_amount) from orders where payment_method='DEMO' and currency='USD'",
                    java.math.BigDecimal.class).compareTo(sum.get("demoAmount").decimalValue()));
            assertEquals(0, db.queryForObject("select coalesce(sum(total_amount),0) from orders where payment_status='PAID' and currency='USD'",
                    java.math.BigDecimal.class).compareTo(sum.get("paidAmount").decimalValue()));
        }
        assertTrue(usd);
        String path = "/api/v1/admin/orders/"+order;
        mvc.perform(get(path).with(user("student").roles("CLIENT"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/students").param("q",email.toUpperCase()).with(admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].id").value(student.toString()))
                .andExpect(jsonPath("$.content[0].passwordHash").doesNotExist());
        mvc.perform(get("/api/v1/admin/orders").param("q","АЛЁНА").param("userId",student.toString()).with(admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].id").value(order.toString()));
        mvc.perform(get("/api/v1/admin/orders").param("userId",student.toString()).param("page","1").param("size","1").with(admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.content").isEmpty());
        mvc.perform(get(path).with(admin)).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].snapshot.selectedComponents[0].priceDelta").value(3))
                .andExpect(jsonPath("$.items[0].snapshot.colorScheme.hull").value("blue"))
                .andExpect(jsonPath("$.items[0].lineTotal").value(70));
        var change = "{\"status\":\"CONFIRMED\",\"expectedStatus\":\"PENDING\"}";
        mvc.perform(patch(path+"/status").with(admin).contentType("application/json").content(change))
                .andExpect(status().isOk()).andExpect(jsonPath("$.history[0].fromStatus").value("PENDING"))
                .andExpect(jsonPath("$.history[0].actorId").value(teacher.toString()));
        mvc.perform(patch(path+"/status").with(admin).contentType("application/json").content(change))
                .andExpect(status().isConflict());
        assertEquals(1,db.queryForObject("select count(*) from audit_logs where entity_id=?",Integer.class,order));
    }
}
