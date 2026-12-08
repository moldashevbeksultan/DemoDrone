package com.dronelab.android.ui.catalog;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;

import com.dronelab.android.R;
import com.dronelab.android.core.network.ApiClient;
import com.dronelab.android.data.remote.DroneLabApi;

import java.util.List;
import java.util.Map;

import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

public class CatalogFragment extends Fragment {

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle savedInstanceState) {
        LinearLayout root = new LinearLayout(requireContext());
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(32, 32, 32, 32);
        root.setBackgroundColor(ContextCompat.getColor(requireContext(), R.color.bg_primary));

        TextView title = new TextView(requireContext());
        title.setText(R.string.nav_catalog);
        title.setTextColor(ContextCompat.getColor(requireContext(), R.color.neon_cyan));
        title.setTextSize(22f);
        root.addView(title);

        TextView status = new TextView(requireContext());
        status.setText("Loading drones from PostgreSQL...");
        status.setTextColor(ContextCompat.getColor(requireContext(), R.color.text_secondary));
        status.setPadding(0, 16, 0, 16);
        root.addView(status);

        DroneLabApi api = ApiClient.getInstance(requireContext()).create(DroneLabApi.class);
        api.getDrones(null, null, 0, 20).enqueue(new Callback<Map<String, Object>>() {
            @Override
            public void onResponse(@NonNull Call<Map<String, Object>> call, @NonNull Response<Map<String, Object>> response) {
                if (!isAdded()) return;
                if (response.isSuccessful() && response.body() != null) {
                    @SuppressWarnings("unchecked")
                    List<Map<String, Object>> content = (List<Map<String, Object>>) response.body().get("content");
                    status.setText("Loaded " + (content != null ? content.size() : 0) + " drones");
                    if (content != null) {
                        for (Map<String, Object> d : content) {
                            TextView item = new TextView(requireContext());
                            item.setText("• " + d.get("name") + " — $" + d.get("basePrice"));
                            item.setTextColor(ContextCompat.getColor(requireContext(), R.color.text_primary));
                            item.setPadding(0, 12, 0, 12);
                            root.addView(item);
                        }
                    }
                } else {
                    status.setText("Error: " + response.code());
                }
            }

            @Override
            public void onFailure(@NonNull Call<Map<String, Object>> call, @NonNull Throwable t) {
                if (!isAdded()) return;
                status.setText("Network error: " + t.getMessage());
            }
        });

        return root;
    }
}
