package com.dronelab.android.data.remote.dto;

public class RegisterRequest {
    public String email;
    public String password;
    public String fullName;
    public String phone;
    public String preferredLocale;
    public String platform = "ANDROID";
    public String deviceInfo;

    public RegisterRequest(String email, String password, String fullName, String phone, String preferredLocale, String deviceInfo) {
        this.email = email;
        this.password = password;
        this.fullName = fullName;
        this.phone = phone;
        this.preferredLocale = preferredLocale;
        this.deviceInfo = deviceInfo;
    }
}
