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
import com.dronelab.android.data.remote.dto.LoginRequest;
import com.google.android.material.button.MaterialButton;
import com.google.android.material.textfield.TextInputEditText;

import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

public class LoginFragment extends Fragment {

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle savedInstanceState) {
        return inflater.inflate(R.layout.fragment_login, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle savedInstanceState) {
        super.onViewCreated(view, savedInstanceState);

        TextInputEditText etEmail = view.findViewById(R.id.etEmail);
        TextInputEditText etPassword = view.findViewById(R.id.etPassword);
        TextView tvError = view.findViewById(R.id.tvError);
        MaterialButton btnLogin = view.findViewById(R.id.btnLogin);
        ProgressBar progressBar = view.findViewById(R.id.progressBar);
        TextView tvGoRegister = view.findViewById(R.id.tvGoRegister);

        tvGoRegister.setOnClickListener(v ->
                Navigation.findNavController(view).navigate(R.id.action_login_to_register));

        btnLogin.setOnClickListener(v -> {
            String email = etEmail.getText() != null ? etEmail.getText().toString().trim() : "";
            String password = etPassword.getText() != null ? etPassword.getText().toString() : "";

            if (email.isEmpty() || password.isEmpty()) {
                tvError.setText("Email and password are required");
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
            btnLogin.setEnabled(false);

            AuthApi authApi = ApiClient.getInstance(requireContext()).create(AuthApi.class);
            LoginRequest request = new LoginRequest(email, password, Build.MANUFACTURER + " " + Build.MODEL);
            authApi.login(request).enqueue(new Callback<AuthResponse>() {
                @Override
                public void onResponse(@NonNull Call<AuthResponse> call, @NonNull Response<AuthResponse> response) {
                    if (!isAdded()) return;
                    progressBar.setVisibility(View.GONE);
                    btnLogin.setEnabled(true);

                    if (response.isSuccessful() && response.body() != null) {
                        AuthResponse body = response.body();
                        new TokenManager(requireContext()).saveSession(
                                body.accessToken,
                                body.refreshToken,
                                body.user.email,
                                body.user.fullName
                        );
                        Navigation.findNavController(view).navigate(R.id.action_login_to_home);
                    } else {
                        tvError.setText("Invalid credentials (" + response.code() + ")");
                        tvError.setVisibility(View.VISIBLE);
                    }
                }

                @Override
                public void onFailure(@NonNull Call<AuthResponse> call, @NonNull Throwable t) {
                    if (!isAdded()) return;
                    progressBar.setVisibility(View.GONE);
                    btnLogin.setEnabled(true);
                    tvError.setText(t.getMessage());
                    tvError.setVisibility(View.VISIBLE);
                }
            });
        });
    }
}
