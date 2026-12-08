package com.dronelab.android.ui.auth;

import android.os.Build;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;

import com.dronelab.android.R;
import com.dronelab.android.core.network.ApiClient;
import com.dronelab.android.core.network.NetworkUtils;
import com.dronelab.android.core.storage.TokenManager;
import com.dronelab.android.data.remote.AuthApi;
import com.dronelab.android.data.remote.dto.AuthResponse;
import com.dronelab.android.data.remote.dto.RegisterRequest;
import com.google.android.material.button.MaterialButton;
import com.google.android.material.textfield.TextInputEditText;

import java.util.Locale;

import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

public class RegisterFragment extends Fragment {

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle savedInstanceState) {
        return inflater.inflate(R.layout.fragment_register, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle savedInstanceState) {
        super.onViewCreated(view, savedInstanceState);

        TextInputEditText etFullName = view.findViewById(R.id.etFullName);
        TextInputEditText etEmail = view.findViewById(R.id.etEmail);
        TextInputEditText etPhone = view.findViewById(R.id.etPhone);
        TextInputEditText etPassword = view.findViewById(R.id.etPassword);
        TextView tvError = view.findViewById(R.id.tvError);
        MaterialButton btnRegister = view.findViewById(R.id.btnRegister);
        ProgressBar progressBar = view.findViewById(R.id.progressBar);

        btnRegister.setOnClickListener(v -> {
            String fullName = etFullName.getText() != null ? etFullName.getText().toString().trim() : "";
            String email = etEmail.getText() != null ? etEmail.getText().toString().trim() : "";
            String phone = etPhone.getText() != null ? etPhone.getText().toString().trim() : "";
            String password = etPassword.getText() != null ? etPassword.getText().toString() : "";

            if (fullName.isEmpty() || email.isEmpty() || password.length() < 8) {
                tvError.setText("Fill all required fields (password min 8 chars)");
                tvError.setVisibility(View.VISIBLE);
                return;
            }

            if (!NetworkUtils.isOnline(requireContext())) {
                tvError.setText(getString(R.string.no_internet));
                tvError.setVisibility(View.VISIBLE);
                return;
            }

            tvError.setVisibility(View.GONE);
            progressBar.setVisibility(View.VISIBLE);
            btnRegister.setEnabled(false);

            String locale = Locale.getDefault().getLanguage().equals("en") ? "en" : "ru";
            AuthApi authApi = ApiClient.getInstance(requireContext()).create(AuthApi.class);
            RegisterRequest request = new RegisterRequest(
                    email, password, fullName, phone.isEmpty() ? null : phone,
                    locale, Build.MANUFACTURER + " " + Build.MODEL
            );

            authApi.register(request).enqueue(new Callback<AuthResponse>() {
                @Override
                public void onResponse(@NonNull Call<AuthResponse> call, @NonNull Response<AuthResponse> response) {
                    if (!isAdded()) return;
                    progressBar.setVisibility(View.GONE);
                    btnRegister.setEnabled(true);

                    if (response.isSuccessful() && response.body() != null) {
                        AuthResponse body = response.body();
                        new TokenManager(requireContext()).saveSession(
                                body.accessToken,
                                body.refreshToken,
                                body.user.email,
                                body.user.fullName
                        );
                        Navigation.findNavController(view).navigate(R.id.action_register_to_home);
                    } else {
                        tvError.setText("Registration failed (" + response.code() + ")");
                        tvError.setVisibility(View.VISIBLE);
                    }
                }

                @Override
                public void onFailure(@NonNull Call<AuthResponse> call, @NonNull Throwable t) {
                    if (!isAdded()) return;
                    progressBar.setVisibility(View.GONE);
                    btnRegister.setEnabled(true);
                    tvError.setText(t.getMessage());
                    tvError.setVisibility(View.VISIBLE);
                }
            });
        });
    }
}
