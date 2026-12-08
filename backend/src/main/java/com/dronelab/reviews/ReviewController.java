package com.dronelab.reviews;

import com.dronelab.common.exception.AppException;
import com.dronelab.identity.entity.User;
import com.dronelab.identity.security.UserPrincipal;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reviews")
@RequiredArgsConstructor
public class ReviewController {
    private final JdbcTemplate db;

    public record Review(UUID id, int rating, String comment, boolean approved) {}
    public record Feed(List<Review> published, Review own, List<Review> pending) {}
    private record Entry(boolean mine, Review review) {}

    private void requireDrone(UUID drone) {
        if (!Boolean.TRUE.equals(db.queryForObject(
                "select exists(select 1 from drones where id=? and is_active)", Boolean.class, drone)))
            throw new AppException(HttpStatus.NOT_FOUND,"DRONE_NOT_FOUND","Drone not found");
    }

    @GetMapping("/{drone}")
    public Feed read(@AuthenticationPrincipal UserPrincipal viewer, @PathVariable UUID drone) {
        requireDrone(drone);
        boolean teacher = viewer.getRole() == User.Role.ADMIN;
        // Existing databases may contain duplicates. Keep the latest submission visible without deleting history.
        var rows = db.query("""
                select id, user_id=? as mine, rating, comment, is_approved from (
                    select distinct on (user_id) * from reviews where drone_id=?
                    order by user_id, created_at desc, id desc
                ) latest
                where is_approved or user_id=? or ?
                order by created_at desc, id desc
                """, (r,n) -> new Entry(r.getBoolean("mine"),new Review(r.getObject("id",UUID.class),
                r.getInt("rating"),r.getString("comment"),r.getBoolean("is_approved"))),
                viewer.getId(),drone,viewer.getId(),teacher);
        return new Feed(rows.stream().map(Entry::review).filter(Review::approved).toList(),
                rows.stream().filter(Entry::mine).map(Entry::review).findFirst().orElse(null),
                teacher ? rows.stream().map(Entry::review).filter(r -> !r.approved()).toList() : List.of());
    }

    @PutMapping("/{drone}")
    @PreAuthorize("hasRole('CLIENT')")
    @Transactional
    public Feed save(@AuthenticationPrincipal UserPrincipal viewer, @PathVariable UUID drone,
                     @RequestBody JsonNode body) {
        requireDrone(drone);
        var rating = body.path("rating");
        var comment = body.path("comment").asText("").strip();
        if (!body.isObject() || body.size()!=2 || !rating.isIntegralNumber() || !rating.canConvertToInt()
                || rating.intValue()<1 || rating.intValue()>5 || !body.path("comment").isTextual()
                || comment.isBlank() || comment.length()>1000 || comment.contains("@") || comment.indexOf(0)>=0)
            throw new AppException(HttpStatus.BAD_REQUEST,"INVALID_REVIEW","Use 1–5 and a comment without contact details");

        // Serialize this student's simultaneous submissions even when no review exists to lock yet.
        var student = viewer.getId();
        db.queryForObject("select id from users where id=? for update",UUID.class,student);
        var existing = db.queryForList("""
                select id from reviews where user_id=? and drone_id=? order by created_at desc,id desc limit 1
                """,UUID.class,student,drone);
        if (existing.isEmpty()) {
            db.update("insert into reviews(user_id,drone_id,rating,comment,is_approved) values(?,?,?,?,false)",
                    student,drone,rating.intValue(),comment);
        } else {
            db.update("""
                    update reviews set rating=?,comment=?,is_approved=false
                    where id=? and (rating<>? or comment<>?)
                    """,rating.intValue(),comment,existing.get(0),rating.intValue(),comment);
        }
        return read(viewer,drone);
    }

    @PatchMapping("/{id}/approval")
    @PreAuthorize("hasRole('ADMIN')")
    public Feed moderate(@AuthenticationPrincipal UserPrincipal viewer, @PathVariable UUID id,
                         @RequestBody JsonNode body) {
        var approved = body.path("approved");
        var rating = body.path("rating");
        var comment = body.path("comment");
        if (!approved.isBoolean() || !rating.isIntegralNumber() || !rating.canConvertToInt() || !comment.isTextual())
            throw new AppException(HttpStatus.BAD_REQUEST,"INVALID_DECISION","Invalid moderation decision");
        // Never approve an edit the teacher has not seen.
        var drones = db.queryForList("""
                update reviews set is_approved=? where id=? and rating=? and comment=? returning drone_id
                """,UUID.class,approved.booleanValue(),id,rating.intValue(),comment.textValue());
        if (drones.isEmpty())
            throw new AppException(HttpStatus.CONFLICT,"REVIEW_CHANGED","Review changed. Reload and check it again.");
        return read(viewer,drones.get(0));
    }
}
