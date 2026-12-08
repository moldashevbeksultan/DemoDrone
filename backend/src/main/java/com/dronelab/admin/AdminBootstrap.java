package com.dronelab.admin;

import jakarta.validation.Validator;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

@Component
@RequiredArgsConstructor
public class AdminBootstrap implements ApplicationRunner {
    private final Environment environment;
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final Validator validator;
    private final TeacherCredentials credentials;

    private record Address(@Email @NotBlank @Size(max=255) String value) {}

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws java.io.IOException {
        var local=credentials.startup(db,encoder);
        if (!local.isEmpty()) {
            provision(local.get(0),local.get(1));
            return;
        }
        provision(environment.getProperty("DRONELAB_ADMIN_EMAIL", ""),
                environment.getProperty("DRONELAB_ADMIN_PASSWORD", ""));
    }

    void provision(String rawEmail, String password) {
        String email = rawEmail.strip().toLowerCase(Locale.ROOT);
        if (email.isEmpty() && password.isEmpty()) return;
        if (!validator.validate(new Address(email)).isEmpty() || password.isBlank()
                || password.codePointCount(0, password.length()) < 12
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalStateException("Set DRONELAB_ADMIN_EMAIL and DRONELAB_ADMIN_PASSWORD together "
                    + "(valid email, at least 12 password characters and at most 72 UTF-8 bytes)");
        }
        var accounts = db.queryForList("select role,password_hash from users where lower(email)=? for update", email);
        if (accounts.isEmpty()) {
            db.update("insert into users(email,password_hash,full_name,role) values (?,?,'Teacher','ADMIN')",
                    email, encoder.encode(password));
            return;
        }
        if (accounts.size()!=1 || !"ADMIN".equals(accounts.get(0).get("role"))) {
            throw new IllegalStateException("Administrator email is already in use. Choose a separate teacher email.");
        }
        if ("!bootstrap-required".equals(accounts.get(0).get("password_hash"))) {
            db.update("update users set password_hash=?,is_active=true,updated_at=now() where email=?",
                    encoder.encode(password), email);
        }
    }
}
