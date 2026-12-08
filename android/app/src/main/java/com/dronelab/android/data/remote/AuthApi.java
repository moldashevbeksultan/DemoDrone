package com.dronelab.android.data.remote;

import com.dronelab.android.data.remote.dto.AuthResponse;
import com.dronelab.android.data.remote.dto.LoginRequest;
import com.dronelab.android.data.remote.dto.RefreshTokenRequest;
import com.dronelab.android.data.remote.dto.RegisterRequest;

import retrofit2.Call;
import retrofit2.http.Body;
import retrofit2.http.POST;

public interface AuthApi {

    @POST("auth/login")
    Call<AuthResponse> login(@Body LoginRequest request);

    @POST("auth/register")
    Call<AuthResponse> register(@Body RegisterRequest request);

    @POST("auth/refresh")
    Call<AuthResponse> refresh(@Body RefreshTokenRequest request);
}
