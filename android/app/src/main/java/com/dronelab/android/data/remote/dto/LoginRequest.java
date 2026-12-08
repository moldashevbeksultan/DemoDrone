package com.dronelab.android.data.remote.dto;

public class LoginRequest {
    public String email;
    public String password;
    public String platform = "ANDROID";
    public String deviceInfo;

    public LoginRequest(String email, String password, String deviceInfo) {
        this.email = email;
        this.password = password;
        this.deviceInfo = deviceInfo;
    }
}
