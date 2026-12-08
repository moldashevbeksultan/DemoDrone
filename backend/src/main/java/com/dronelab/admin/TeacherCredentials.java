package com.dronelab.admin;

import com.dronelab.common.exception.AppException;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.IOException;
import java.nio.file.*;
import java.util.List;

/** Only the local Windows launcher supplies this path, inside its private data directory. */
@Component
public class TeacherCredentials {
    private final Path file;
    private final Path pending;

    public TeacherCredentials(Environment env) {
        String path=env.getProperty("DRONELAB_TEACHER_FILE","");
        file=path.isBlank()?null:Path.of(path).toAbsolutePath();
        pending=file==null?null:file.resolveSibling(file.getFileName()+".pending");
    }

    private List<String> read(Path path) throws IOException {
        if (!Files.isRegularFile(path,LinkOption.NOFOLLOW_LINKS))
            throw new IOException("Missing private teacher credential file");
        var lines=Files.readAllLines(path);
        if (lines.size()!=2) throw new IOException("Invalid private teacher credential file");
        return lines;
    }

    private void publish() throws IOException {
        Files.move(pending,file,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
    }

    public List<String> startup(JdbcTemplate db,PasswordEncoder encoder) throws IOException {
        if (file==null) return List.of();
        var current=read(file);
        if (Files.exists(pending,LinkOption.NOFOLLOW_LINKS)) {
            // Recover a process interruption on either side of the database commit.
            var staged=read(pending);
            var hashes=db.queryForList("select password_hash from users where lower(email)=lower(?) and role='ADMIN' for update",
                    String.class,current.get(0));
            if (hashes.size()!=1 || !staged.get(0).equalsIgnoreCase(current.get(0)))
                throw new IOException("Cannot reconcile private teacher login");
            if (encoder.matches(staged.get(1),hashes.get(0))) publish();
            else if (encoder.matches(current.get(1),hashes.get(0))) Files.delete(pending);
            else throw new IOException("Cannot reconcile private teacher login");
        }
        return read(file);
    }

    public void stage(String email,String newPassword) {
        if (file==null) return;
        try {
            if (!read(file).get(0).equalsIgnoreCase(email)) return;
            Path temp=Files.createTempFile(file.getParent(),"teacher-",".tmp");
            try {
                Files.write(temp,List.of(email,newPassword));
                Files.move(temp,pending); // Never overwrite an unresolved change.
            } finally {
                Files.deleteIfExists(temp);
            }
        } catch (IOException ex) {
            throw new AppException(HttpStatus.SERVICE_UNAVAILABLE,"TEACHER_FILE_UNAVAILABLE",
                    "Cannot update the private teacher login. Check the launcher data folder.");
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() {
                try { publish(); }
                catch (IOException ex) {
                    throw new AppException(HttpStatus.SERVICE_UNAVAILABLE,"TEACHER_FILE_PENDING",
                            "Password changed. Restart the lesson to finish updating the private login file.");
                }
            }
            @Override public void afterCompletion(int status) {
                if (status==STATUS_ROLLED_BACK) {
                    try { Files.deleteIfExists(pending); }
                    catch (IOException ignored) { /* startup reconciles the pending file */ }
                }
            }
        });
    }
}
