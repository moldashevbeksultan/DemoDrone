package com.dronelab.admin.dto;

import java.math.BigDecimal;

public record AdminOverviewDto(
        long totalClients,
        long activeClients,
        long totalOrders,
        BigDecimal totalRevenue
) {
}
