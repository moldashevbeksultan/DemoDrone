package com.dronelab.admin;

import com.dronelab.common.exception.AppException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly=true)
public class TeacherService {
    private final JdbcTemplate db;
    private final ObjectMapper mapper;

    // Only these fixed projections enter the SQL. Search, owner, IDs and pagination are bound parameters.
    public enum View {
        INVENTORY("""
                i.id,i.kind,i.sku,i.name_ru as "nameRu",i.name_en as "nameEn",
                i.stock_qty as stock,i.is_active as active
                """, """
                (select id,'DRONE' as kind,sku,name_ru,name_en,stock_qty,is_active from drones
                 union all
                 select id,'COMPONENT',sku,name_ru,name_en,stock_qty,is_active from components) i
                ""","true","i","i.sku,i.name_ru,i.name_en,i.kind"),
        STUDENTS("""
                u.id,u.full_name as "fullName",u.email,u.is_active as active,u.created_at as "createdAt",
                (select count(*) from drone_configurations where user_id=u.id) as "buildCount",
                (select count(*) from orders where user_id=u.id) as "orderCount"
                """, "users u", "u.role='CLIENT'", "u", "u.full_name,u.email"),
        BUILDS("""
                b.id,b.user_id as "userId",u.full_name as "fullName",u.email,b.title,
                b.calculated_price as "calculatedPrice",b.created_at as "createdAt",
                d.name_ru as "nameRu",d.name_en as "nameEn"
                """, "drone_configurations b left join users u on u.id=b.user_id join drones d on d.id=b.base_drone_id",
                "true", "b", "u.full_name,u.email,b.title,d.name_ru,d.name_en"),
        ORDERS("""
                o.id,o.user_id as "userId",u.full_name as "fullName",u.email,o.order_number as "orderNumber",
                o.total_amount as "totalAmount",o.currency,o.status,o.payment_status as "paymentStatus",
                o.payment_method as "paymentMethod",o.created_at as "createdAt"
                """, "orders o join users u on u.id=o.user_id", "true", "o", "u.full_name,u.email,o.order_number,o.status");

        final String columns, from, filter, alias, search;
        View(String columns,String from,String filter,String alias,String search) {
            this.columns=columns;
            this.from=from;
            this.filter=filter;
            this.alias=alias;
            this.search=search;
        }
    }

    public Map<String,Object> overview() {
        var result = db.queryForMap("""
                select count(*) as "totalClients", count(*) filter(where is_active) as "activeClients",
                  (select count(*) from drone_configurations) as "totalBuilds",
                  (select count(*) from orders) as "totalOrders",
                  (select coalesce(sum(total_amount),0) from orders where payment_status='PAID' and currency='USD') as "totalRevenue"
                from users where role='CLIENT'
                """);
        result.put("amounts", db.queryForList("""
                select currency,coalesce(sum(total_amount) filter(where payment_method='DEMO'),0) as "demoAmount",
                       coalesce(sum(total_amount) filter(where payment_status='PAID'),0) as "paidAmount"
                from orders group by currency order by currency
                """));
        return result;
    }

    public Map<String,Object> list(View v,String q,UUID userId,int page,int size) {
        if (page<0 || size<1 || size>100 || q.length()>255)
            throw new AppException(BAD_REQUEST,"INVALID_PAGE","Invalid page, size or query");
        List<Object> args = new ArrayList<>();
        String where = " from "+v.from+" where "+v.filter;
        if (!q.isBlank()) {
            // PostgreSQL clusters initialized with LC_CTYPE=C only lowercase ASCII.
            where += " and strpos(translate(lower(concat_ws(' ',"+v.search+")),"
                    + "'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ','абвгдеёжзийклмнопрстуфхцчшщъыьэюя'),?)>0";
            args.add(q.strip().toLowerCase(Locale.ROOT));
        }
        if (userId!=null && v!=View.INVENTORY) {
            where += " and u.id=?";
            args.add(userId);
        }
        long count = db.queryForObject("select count(*)"+where,Long.class,args.toArray());
        args.add(size);
        args.add((long)page*size);
        String sort = v==View.INVENTORY ? "i.stock_qty,i.kind,i.sku,i.id" : v.alias+".created_at desc,"+v.alias+".id desc";
        var rows = db.queryForList("select "+v.columns+where+" order by "+sort+" limit ? offset ?",args.toArray());
        return Map.of("content",rows,"number",page,"size",size,"totalElements",count,"totalPages",(count+size-1)/size);
    }

    private AppException missing() {
        return new AppException(NOT_FOUND,"RECORD_NOT_FOUND","Record not found");
    }

    // Older installations may contain JSON strings inside JSONB. Never replace missing order facts with live catalog values.
    private JsonNode json(Object value) {
        try {
            JsonNode node = mapper.readTree(value.toString());
            if (node.isTextual() && (node.asText().stripLeading().startsWith("{") || node.asText().stripLeading().startsWith("[")))
                return mapper.readTree(node.asText());
            return node;
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Unreadable stored JSON",e);
        }
    }

    public Map<String,Object> detail(View v,UUID id) {
        var row = db.queryForList("select "+v.columns+" from "+v.from+" where "+v.filter+" and "+v.alias+".id=?",id)
                .stream().findFirst().orElseThrow(this::missing);
        if (v==View.STUDENTS) {
            row.put("flightCount",db.queryForObject("select count(*) from arena_sessions where user_id=?",Long.class,id));
            row.put("flights",db.queryForList("""
                    select id,track_slug as "trackSlug",game_mode as "gameMode",score,lap_time_ms as "lapTimeMs",
                           recorded_at as "recordedAt" from arena_sessions where user_id=?
                    order by recorded_at desc,id desc limit 20
                    """,id));
            row.put("cartCount",db.queryForObject("""
                    select count(*) from cart_items i join carts c on c.id=i.cart_id where c.user_id=?
                    """,Long.class,id));
            row.put("cart",db.queryForList("""
                    select i.id,b.id as "configurationId",b.title,d.name_ru as "nameRu",d.name_en as "nameEn",
                           i.quantity,i.unit_price_snapshot as "unitPrice",i.quantity*i.unit_price_snapshot as "lineTotal"
                    from cart_items i join carts c on c.id=i.cart_id
                    left join drone_configurations b on b.id=i.configuration_id and b.user_id=c.user_id
                    left join drones d on d.id=i.drone_id
                    where c.user_id=? order by i.created_at desc,i.id desc limit 20
                    """,id));
        }
        if (v==View.BUILDS) {
            var fields=db.queryForMap("""
                    select base_drone_id as "baseDroneId", color_scheme_json::text as "colorScheme",
                           selected_components_json::text as "selectedComponents", calculated_specs_json::text as "calculatedSpecs"
                    from drone_configurations where id=?
                    """,id);
            for (String key:List.of("colorScheme","selectedComponents","calculatedSpecs"))
                fields.put(key,json(fields.get(key)));
            row.putAll(fields);
        }
        if (v==View.ORDERS) {
            row.put("customerNote",db.queryForObject("select customer_note from orders where id=?",String.class,id));
            var items=db.queryForList("""
                    select id,drone_id as "droneId",configuration_id as "configurationId",
                           item_title_snapshot as title,quantity,unit_price as "unitPrice",
                           line_total as "lineTotal",config_snapshot_json::text as snapshot
                    from order_items where order_id=? order by id
                    """,id);
            items.forEach(item -> item.put("snapshot",json(item.get("snapshot"))));
            row.put("items",items);
            row.put("history",db.queryForList("""
                    select a.created_at as "createdAt",a.actor_user_id as "actorId",u.email,
                           a.payload_diff_json->>'fromStatus' as "fromStatus",a.payload_diff_json->>'toStatus' as "toStatus"
                    from audit_logs a left join users u on a.actor_user_id=u.id
                    where a.entity_type='ORDER' and a.action='ORDER_STATUS_CHANGED' and a.entity_id=?
                    order by a.created_at desc,a.id desc
                    """,id));
        }
        return row;
    }

    public record Change(String status,String expectedStatus) {}

    // JsonNode rejects fractional input instead of silently truncating it during Jackson integer binding.
    public record Restock(JsonNode amount,JsonNode expectedStock) {}

    @Transactional
    public Map<String,Integer> replenish(String kind,UUID id,Restock request,UUID actor) {
        String table=switch(kind) {
            case "DRONE" -> "drones";
            case "COMPONENT" -> "components";
            default -> throw missing();
        };
        if (request.amount()==null || !request.amount().isIntegralNumber() || !request.amount().canConvertToInt()
                || request.amount().intValue()<1 || request.amount().intValue()>10000
                || request.expectedStock()==null || !request.expectedStock().isIntegralNumber()
                || !request.expectedStock().canConvertToInt() || request.expectedStock().intValue()<0)
            throw new AppException(BAD_REQUEST,"INVALID_STOCK","Enter a whole number from 1 to 10000 and the current stock");
        int amount=request.amount().intValue();
        int before=db.queryForList("select stock_qty from "+table+" where id=? for update",Integer.class,id)
                .stream().findFirst().orElseThrow(this::missing);
        if (before!=request.expectedStock().intValue() || before>Integer.MAX_VALUE-amount)
            throw new AppException(CONFLICT,"STALE_STOCK","Check current stock before replenishing");
        int after=before+amount;
        db.update("update "+table+" set stock_qty=? where id=?",after,id);
        db.update("""
                insert into audit_logs(actor_user_id,action,entity_type,entity_id,payload_diff_json,created_at)
                values (?,'STOCK_REPLENISHED',?,?,jsonb_build_object('before',?::int,'amount',?::int,'stock',?::int),clock_timestamp())
                """,actor,kind,id,before,amount,after);
        return Map.of("before",before,"amount",amount,"stock",after);
    }

    @Transactional
    public Map<String,Object> change(UUID id,Change change,UUID actor) {
        if (change.status()==null || !Set.of("PENDING","CONFIRMED","ASSEMBLING","QUALITY_CHECK","SHIPPED","DELIVERED","CANCELLED").contains(change.status()))
            throw new AppException(BAD_REQUEST,"INVALID_STATUS","Unknown order status");
        String old = db.queryForList("select status from orders where id=? for update",String.class,id)
                .stream().findFirst().orElseThrow(this::missing);
        if (change.expectedStatus()!=null && !old.equals(change.expectedStatus()))
            throw new AppException(CONFLICT,"STALE_STATUS","Order changed. Reload before editing.");
        if (!old.equals(change.status())) {
            db.update("update orders set status=?,updated_at=now() where id=?",change.status(),id);
            db.update("""
                    insert into audit_logs(actor_user_id,action,entity_type,entity_id,payload_diff_json,created_at)
                    values (?,'ORDER_STATUS_CHANGED','ORDER',?,jsonb_build_object('fromStatus',?::text,'toStatus',?::text),clock_timestamp())
                    """,actor,id,old,change.status());
        }
        return detail(View.ORDERS,id);
    }
}

