package com.dronelab.android.ui.home;

import android.os.Bundle;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;

import com.dronelab.android.R;
import com.dronelab.android.core.storage.TokenManager;

public class HomeFragment extends Fragment {

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle savedInstanceState) {
        TextView tv = new TextView(requireContext());
        TokenManager tm = new TokenManager(requireContext());
        String name = tm.getUserName() != null ? tm.getUserName() : "Pilot";
        tv.setText("DRONE LAB — Welcome, " + name);
        tv.setTextColor(ContextCompat.getColor(requireContext(), R.color.neon_cyan));
        tv.setTextSize(20f);
        tv.setGravity(Gravity.CENTER);
        return tv;
    }
}
