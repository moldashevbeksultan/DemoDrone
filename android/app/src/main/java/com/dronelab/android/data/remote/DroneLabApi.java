package com.dronelab.android.data.remote;

import java.util.List;
import java.util.Map;

import retrofit2.Call;
import retrofit2.http.Body;
import retrofit2.http.DELETE;
import retrofit2.http.GET;
import retrofit2.http.POST;
import retrofit2.http.Path;
import retrofit2.http.Query;

public interface DroneLabApi {

    @GET("categories")
    Call<List<Map<String, Object>>> getCategories();

    @GET("drones")
    Call<Map<String, Object>> getDrones(
            @Query("category") String category,
            @Query("q") String query,
            @Query("page") int page,
            @Query("size") int size
    );

    @GET("drones/{slugOrId}")
    Call<Map<String, Object>> getDroneDetails(@Path("slugOrId") String slugOrId);

    @GET("cart")
    Call<Map<String, Object>> getCart();

    @POST("cart/items")
    Call<Map<String, Object>> addToCart(@Body Map<String, Object> body);

    @DELETE("cart/items/{itemId}")
    Call<Void> removeFromCart(@Path("itemId") String itemId);

    @POST("orders")
    Call<Map<String, Object>> createOrder(@Body Map<String, Object> body);

    @GET("orders")
    Call<List<Map<String, Object>>> getMyOrders();

    @GET("favorites")
    Call<List<Map<String, Object>>> getFavorites();

    @POST("favorites")
    Call<Map<String, Object>> addFavorite(@Body Map<String, Object> body);

    @GET("configurations/my")
    Call<List<Map<String, Object>>> getMyConfigurations();

    @POST("ai/generate")
    Call<Map<String, Object>> generateAiDrone(@Body Map<String, Object> body);
}
