package com.dronelab.android.data.remote.dto;

public class AuthResponse {
    public String accessToken;
    public String refreshToken;
    public String tokenType;
    public long expiresInSeconds;
    public UserDto user;

    public static class UserDto {
        public String id;
        public String email;
        public String fullName;
        public String phone;
        public String role;
        public String preferredLocale;
        public boolean active;
    }
}
