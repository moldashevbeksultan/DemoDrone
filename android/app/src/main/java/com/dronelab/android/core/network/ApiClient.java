package com.dronelab.android.core.network;

import android.content.Context;

import com.dronelab.android.BuildConfig;
import com.dronelab.android.core.storage.TokenManager;
import com.dronelab.android.data.remote.AuthApi;
import com.dronelab.android.data.remote.dto.AuthResponse;
import com.dronelab.android.data.remote.dto.RefreshTokenRequest;

import java.io.IOException;
import java.util.Locale;

import okhttp3.Authenticator;
import okhttp3.Interceptor;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.Route;
import okhttp3.logging.HttpLoggingInterceptor;
import retrofit2.Retrofit;
import retrofit2.converter.gson.GsonConverterFactory;

public class ApiClient {

    private static volatile Retrofit retrofit;

    public static Retrofit getInstance(Context context) {
        if (retrofit == null) {
            synchronized (ApiClient.class) {
                if (retrofit == null) {
                    TokenManager tokenManager = new TokenManager(context);
                    HttpLoggingInterceptor logging = new HttpLoggingInterceptor();
                    logging.setLevel(HttpLoggingInterceptor.Level.BODY);

                    Interceptor authInterceptor = chain -> {
                        Request original = chain.request();
                        Request.Builder builder = original.newBuilder()
                                .header("Accept-Language", Locale.getDefault().getLanguage().equals("en") ? "en" : "ru")
                                .header("X-Platform", "ANDROID");

                        String token = tokenManager.getAccessToken();
                        if (token != null && !original.url().encodedPath().contains("/auth/")) {
                            builder.header("Authorization", "Bearer " + token);
                        }
                        return chain.proceed(builder.build());
                    };

                    Authenticator tokenAuthenticator = (Route route, Response response) -> {
                        if (response.request().header("Authorization") == null) {
                            return null;
                        }
                        String refresh = tokenManager.getRefreshToken();
                        if (refresh == null) {
                            return null;
                        }
                        AuthApi authApi = new Retrofit.Builder()
                                .baseUrl(BuildConfig.API_BASE_URL)
                                .addConverterFactory(GsonConverterFactory.create())
                                .build()
                                .create(AuthApi.class);

                        retrofit2.Response<AuthResponse> refreshResp = authApi.refresh(new RefreshTokenRequest(refresh)).execute();
                        if (refreshResp.isSuccessful() && refreshResp.body() != null) {
                            AuthResponse body = refreshResp.body();
                            tokenManager.saveSession(
                                    body.accessToken,
                                    body.refreshToken,
                                    body.user.email,
                                    body.user.fullName
                            );
                            return response.request().newBuilder()
                                    .header("Authorization", "Bearer " + body.accessToken)
                                    .build();
                        } else {
                            tokenManager.clear();
                            return null;
                        }
                    };

                    OkHttpClient client = new OkHttpClient.Builder()
                            .addInterceptor(authInterceptor)
                            .addInterceptor(logging)
                            .authenticator(tokenAuthenticator)
                            .build();

                    retrofit = new Retrofit.Builder()
                            .baseUrl(BuildConfig.API_BASE_URL)
                            .client(client)
                            .addConverterFactory(GsonConverterFactory.create())
                            .build();
                }
            }
        }
        return retrofit;
    }
}
