package com.dronelab.commerce.controller;

import com.dronelab.commerce.CommerceAccess;
import com.dronelab.commerce.entity.*;
import com.dronelab.commerce.repository.*;
import com.dronelab.catalog.entity.Drone;
import com.dronelab.catalog.repository.DroneRepository;
import com.dronelab.common.exception.AppException;
import com.dronelab.customizer.service.BuildService;
import com.dronelab.identity.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.util.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
public class OrderController {
    private final OrderRepository orders;
    private final CartRepository carts;
    private final DroneRepository drones;
    private final BuildService builds;
    private final CommerceAccess access;
    private final ObjectMapper json;
    private final JdbcTemplate db;

    public record Checkout(@Size(max=500) String customerNote, BigDecimal expectedTotal,
                           Map<UUID,Integer> expectedItems, String paymentMethod, Map<String,String> shippingAddress) {}

    @PostMapping
    @Transactional(rollbackFor=Exception.class)
    public ResponseEntity<?> create(@AuthenticationPrincipal UserPrincipal user,
            @RequestHeader(value="Idempotency-Key",required=false) String key,
            @Valid @RequestBody Checkout request) throws Exception {
        UUID uid=user.getId();
        if(key!=null && (key.isBlank() || key.length()>64))
            throw new AppException(BAD_REQUEST,"INVALID_KEY","Invalid retry key");
        access.lock(uid);
        if(key!=null) {
            var previous=orders.findByUserIdAndIdempotencyKey(uid,key);
            if(previous.isPresent()) return ResponseEntity.ok(view(previous.get()));
        }
        Cart cart=carts.findByUserId(uid).orElseThrow(OrderController::empty);
        if(cart.getItems().isEmpty()) throw empty();
        var quantities=new HashMap<UUID,Integer>();
        cart.getItems().forEach(i->quantities.put(i.getId(),i.getQuantity()));
        if(request.expectedItems()!=null && !request.expectedItems().equals(quantities)) throw changed();

        // No payment is collected in class. Preserve legacy delivery information only for explicit non-demo orders.
        boolean demo=request.paymentMethod()==null || "DEMO".equals(request.paymentMethod());
        var order=Order.builder().userId(uid).orderNumber("DL-"+UUID.randomUUID().toString().replace("-","").substring(0,24))
                .status("PENDING").currency("USD").paymentStatus("UNPAID").paymentMethod(demo?"DEMO":"CARD_ONLINE")
                .shippingAddressJson(demo || request.shippingAddress()==null?"{}":json.writeValueAsString(request.shippingAddress()))
                .customerNote(request.customerNote()).idempotencyKey(key).build();
        var bases=new TreeMap<UUID,Integer>();
        var parts=new TreeMap<UUID,Integer>();
        BigDecimal total=BigDecimal.ZERO;
        for(var i:cart.getItems()){
            var snapshot=new LinkedHashMap<String,Object>();
            Drone drone;
            String title;
            BigDecimal price;
            int qty=i.getQuantity();
            if(i.getConfigurationId()!=null){
                var cfg=access.owned(uid,i.getConfigurationId());
                var quote=builds.revalidate(uid,cfg.getId());
                drone=quote.drone();
                title=cfg.getTitle();
                price=quote.price();
                snapshot.put("hullHex",quote.hull().getHexColor());
                snapshot.put("hullName",quote.hull().getNameRu());
                snapshot.put("colorPrice",quote.hull().getPriceModifier());
                snapshot.put("colorScheme",quote.colorScheme());
                snapshot.put("calculatedSpecs",quote.specs());
                snapshot.put("sourceType",cfg.getSourceType());
                snapshot.put("selectedComponents",quote.components().stream().map(c->{
                    parts.merge(c.getId(),qty,Math::addExact);
                    return Map.of("componentId",c.getId(),"slotKey",c.getSlot(),"name",c.getNameRu(),
                            "nameEn",c.getNameEn(),"sku",c.getSku(),"priceDelta",c.getPriceDelta());
                }).toList());
            } else {
                drone=drones.findById(i.getDroneId()).orElseThrow(OrderController::changed);
                title=drone.getNameRu();
                price=drone.getBasePrice();
                snapshot.put("selectedComponents",List.of());
            }
            if(!drone.isActive() || price.compareTo(i.getUnitPriceSnapshot())!=0) throw changed();
            bases.merge(drone.getId(),qty,Math::addExact);
            snapshot.put("baseDroneId",drone.getId());
            snapshot.put("baseDroneName",drone.getNameRu());
            snapshot.put("baseDroneNameEn",drone.getNameEn());
            snapshot.put("basePrice",drone.getBasePrice());
            snapshot.put("title",title);
            snapshot.put("calculatedPrice",price);
            BigDecimal line=price.multiply(BigDecimal.valueOf(qty));
            total=total.add(line);
            order.getItems().add(OrderItem.builder().order(order).droneId(i.getDroneId()).configurationId(i.getConfigurationId())
                    .itemTitleSnapshot(title).configSnapshotJson(json.writeValueAsString(snapshot))
                    .quantity(qty).unitPrice(price).lineTotal(line).build());
        }
        if(request.expectedTotal()!=null && total.compareTo(request.expectedTotal())!=0) throw changed();
        // Conditional updates serialize the last unit. Consistent lock order prevents opposite-cart deadlocks.
        bases.forEach((id,n)->reserve("UPDATE drones SET stock_qty=stock_qty-? WHERE id=? AND is_active AND stock_qty>=?",id,n));
        parts.forEach((id,n)->reserve("UPDATE components SET stock_qty=stock_qty-? WHERE id=? AND is_active AND stock_qty>=?",id,n));
        order.setTotalAmount(total);
        cart.getItems().clear();
        return ResponseEntity.status(CREATED).body(view(orders.saveAndFlush(order)));
    }

    private void reserve(String sql,UUID id,int quantity){
        if(db.update(sql,quantity,id,quantity)!=1)
            throw new AppException(CONFLICT,"OUT_OF_STOCK","Insufficient stock. Reduce quantity or select another build.");
    }
    private static AppException empty(){return new AppException(BAD_REQUEST,"EMPTY_CART","Cart is empty");}
    private static AppException changed(){return new AppException(CONFLICT,"CART_CHANGED","Cart or price changed. Review the cart and add changed items again.");}

    @GetMapping
    @Transactional(readOnly=true)
    public List<Map<String,Object>> history(@AuthenticationPrincipal UserPrincipal user){
        return orders.findAllByUserIdOrderByCreatedAtDesc(user.getId()).stream().map(this::view).toList();
    }

    private Map<String,Object> view(Order o){
        var lines=o.getItems().stream().map(i->{
            try {
                return Map.of("id",i.getId(),"title",i.getItemTitleSnapshot(),"quantity",i.getQuantity(),
                        "unitPrice",i.getUnitPrice(),"lineTotal",i.getLineTotal(),"snapshot",json.readTree(i.getConfigSnapshotJson()));
            } catch(java.io.IOException e){throw new IllegalStateException("Invalid stored order snapshot",e);}
        }).toList();
        return Map.of("id",o.getId(),"orderNumber",o.getOrderNumber(),"status",o.getStatus(),"currency",o.getCurrency(),
                "paymentStatus",o.getPaymentStatus(),"paymentMethod",o.getPaymentMethod(),"totalAmount",o.getTotalAmount(),
                "createdAt",o.getCreatedAt(),"items",lines);
    }
}
