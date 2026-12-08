package com.dronelab.identity.mapper;

import com.dronelab.identity.dto.UserResponse;
import com.dronelab.identity.entity.User;
import org.springframework.stereotype.Component;

@Component
public class UserMapper {

    public UserResponse toResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getPhone(),
                user.getRole().name(),
                user.getPreferredLocale(),
                user.isActive()
        );
    }
}
