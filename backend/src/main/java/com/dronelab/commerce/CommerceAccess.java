package com.dronelab.commerce;

import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.entity.DroneConfiguration;
import com.dronelab.identity.entity.User;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import java.util.UUID;
import static org.springframework.http.HttpStatus.*;

@Component
@RequiredArgsConstructor
public class CommerceAccess {
    private final EntityManager em;

    // Serialize cart mutations, including creation of the first cart and checkout retries.
    public void lock(UUID user) {
        if (em.find(User.class,user,LockModeType.PESSIMISTIC_WRITE)==null)
            throw new AppException(UNAUTHORIZED,"USER_NOT_FOUND","Sign in again");
    }
    public DroneConfiguration owned(UUID user, UUID id) {
        var cfg=em.find(DroneConfiguration.class,id);
        if (cfg==null || !user.equals(cfg.getUserId()))
            throw new AppException(NOT_FOUND,"CONFIG_NOT_FOUND","Configuration not found");
        return cfg;
    }
    public void validateTarget(UUID user, UUID drone, UUID config) {
        if ((drone==null)==(config==null))
            throw new AppException(BAD_REQUEST,"INVALID_TARGET","Select exactly one drone or build");
        if (config!=null) owned(user,config);
        else {
            var d=em.find(com.dronelab.catalog.entity.Drone.class,drone);
            if(d==null || !d.isActive()) throw new AppException(NOT_FOUND,"DRONE_NOT_FOUND","Drone not found");
        }
    }
}
