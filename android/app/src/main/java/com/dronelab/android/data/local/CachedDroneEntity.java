package com.dronelab.android.data.local;

import androidx.annotation.NonNull;
import androidx.room.Entity;
import androidx.room.PrimaryKey;

@Entity(tableName = "cached_drones")
public class CachedDroneEntity {

    @PrimaryKey
    @NonNull
    public String id;
    public String slug;
    public String name;
    public String categoryName;
    public double basePrice;
    public String shortDesc;
}
