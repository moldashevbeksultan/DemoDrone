package com.dronelab.ai.service;

import com.dronelab.ai.dto.AiGenerateRequest;
import com.dronelab.catalog.entity.Drone;
import com.dronelab.catalog.entity.DroneComponent;
import com.dronelab.common.exception.AppException;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.*;
import java.util.regex.Pattern;

/** Hard constraints are separate from preferences that can be traded for price. */
record BuildPreferences(String text, String category, BigDecimal budget, String paint, String led,
                        Map<String,String> required, Set<String> optional,
                        boolean fast, boolean endurance, boolean light, boolean economical) {
    private static final Pattern MONEY = Pattern.compile(
            "(?:\\$\\s*|(?:budget|бюджет|under|up to|до|не дороже)\\s*[:=]?\\s*\\$?\\s*)" +
            "(\\d+(?:[ ,]\\d{3})*(?:[.,]\\d{1,2})?)(?!\\d|\\s*(?:мин|км|кг|minutes?|km|kg|mah|мач|ма|[кk]\\b))");
    private static final Pattern SKU = Pattern.compile("\\bcmp-[a-z0-9-]+\\b");

    static String normalize(String s) {
        return s.toLowerCase(Locale.ROOT).replace('ё','е');
    }

    private static boolean has(String text,String... words) {
        return Arrays.stream(words).anyMatch(text::contains);
    }

    static String paint(String text) {
        // A light color alone does not constrain the hull.
        String hull = text.replaceAll("(?:red|green|yellow|white|black|cyan|красн[а-я]*|зелен[а-я]*|желт[а-я]*|бел[а-я]*)\\s+(?:led|lights?|подсвет[а-я]*)","")
                .replaceAll("(?:led|lights?|подсвет[а-я]*)\\s+(?:red|green|yellow|white|black|cyan|красн[а-я]*|зелен[а-я]*|желт[а-я]*|бел[а-я]*)","");
        if (has(hull,"black","черн")) return "obsidian_black";
        if (has(hull,"white","белая","белый","белы","белую","белог","жемчуж")) return "pearl_white";
        if (has(hull,"silver","титан","серебр")) return "titanium_silver";
        if (has(hull,"cyan","циан","бирюз")) return "neon_cyan";
        if (has(hull,"red","красн","коралл")) return "coral_red";
        if (has(hull,"green","зелен")) return "forest_green";
        if (has(hull,"yellow","желт")) return "solar_yellow";
        if (has(hull,"graphite","графит")) return "graphite_matte";
        return null;
    }

    static BuildPreferences parse(AiGenerateRequest request, AiIntent intent, List<DroneComponent> parts, boolean en) {
        String text = normalize(request.prompt());
        String category = request.preferredCategorySlug();
        if (category==null || category.isBlank()) category=intent.categorySlug();
        BigDecimal budget=request.budgetLimit();
        var money=MONEY.matcher(text);
        while (money.find()) {
            var amount=new BigDecimal(money.group(1).replaceAll("[ ,](?=\\d{3}(?!\\d))","").replace(',','.'));
            budget=budget==null ? amount : budget.min(amount);
        }

        var required=new LinkedHashMap<String,String>();
        if (has(text,"frame","раму","рама","рамой","рамы","складн","folding")) {
            required.put("FRAME",has(text,"складн","fold")?"CMP-FRAME-FOLD":
                    has(text,"cargo frame","грузов")?"CMP-FRAME-CARGO":
                    has(text,"sport frame","спортивн")?"CMP-FRAME-SPORT":
                    has(text,"light","легк")?"CMP-FRAME-LITE":"");
        }
        if (has(text,"camera","камер","8k","4k","8к","4к","zoom","зум","360")) {
            required.put("CAMERA_GIMBAL",has(text,"8k","8к")?"CMP-CAM-8K":has(text,"4k","4к")?"CMP-CAM-4K":
                    has(text,"zoom","зум")?"CMP-CAM-ZOOM":has(text,"360","панорам","pano")?"CMP-CAM-PANO":
                    has(text," hd")?"CMP-CAM-HD":"");
        }
        if (has(text,"battery","аккум","батар")) {
            required.put("BATTERY",has(text,"4800")?"CMP-BAT-MAX":has(text,"3200")?"CMP-BAT-PLUS":
                    has(text,"2200","6s")?"CMP-BAT-6S":has(text,"1200")?"CMP-BAT-MINI":"");
        }
        if (has(text,"props","propeller","винт","лопаст")) {
            required.put("PROPELLER",has(text,"three-blade","tri-blade","трехлоп")?"CMP-PROP-TRI":
                    has(text,"two-blade","двухлоп")?"CMP-PROP-BI":has(text,"тихи","silent","quiet")?"CMP-PROP-SILENT":
                    has(text,"carbon","карбон")?"CMP-PROP-CARBON":"");
        }
        if (has(text,"motor","мотор","двигател")) required.put("MOTOR","");
        if (has(text,"led","lights","подсвет")) required.put("LED_KIT","");
        if (has(text,"guard","защит")) required.put("PROP_GUARD","");
        var exact=SKU.matcher(text);
        var named=new HashMap<String,String>();
        while (exact.find()) {
            String sku=exact.group().toUpperCase(Locale.ROOT);
            var part=parts.stream().filter(p->sku.equals(p.getSku())).findFirst()
                    .orElseThrow(()->noMatch(en));
            var old=named.put(part.getSlot(),sku);
            if (old!=null && !old.equals(sku)) throw noMatch(en);
            required.put(part.getSlot(),sku);
        }

        boolean fast=intent.prioritizeSpeed() || has(text,"скорост","быстр","fast","speed");
        boolean endurance=intent.prioritizeEndurance();
        var optional=new LinkedHashSet<String>();
        if (intent.needsCompactCamera()) optional.add("CAMERA_GIMBAL");
        if (endurance) optional.add("BATTERY");
        if (fast) optional.add("PROPELLER");
        switch (category==null?"":category) {
            case "cinematic","inspection","industrial","agricultural" -> optional.addAll(List.of("CAMERA_GIMBAL","BATTERY","FRAME"));
            case "racing","freestyle" -> optional.addAll(List.of("PROPELLER","FRAME","MOTOR"));
            case "delivery" -> optional.addAll(List.of("FRAME","BATTERY","MOTOR"));
            default -> optional.addAll(List.of("FRAME","PROPELLER","LED_KIT"));
        }
        if (has(text,"без камер","without a camera","without camera","no camera")) {
            required.remove("CAMERA_GIMBAL");
            optional.remove("CAMERA_GIMBAL");
        }
        if (has(text,"без подсвет","без led","without lights","no lights","no led")) {
            required.remove("LED_KIT");
            optional.remove("LED_KIT");
        }
        optional.removeAll(required.keySet());
        String led=intent.ledColor();
        var hex=Pattern.compile("#[0-9a-f]{6}\\b").matcher(text);
        if (hex.find()) led=hex.group();
        return new BuildPreferences(text,category,budget,paint(text),led,required,optional,fast,endurance,
                has(text,"легк","компакт","lightweight","compact","mini"),
                has(text,"дешев","недорог","эконом","cheapest","affordable","low cost"));
    }

    boolean fits(BigDecimal price) { return budget==null || price.compareTo(budget)<=0; }

    int score(Drone drone,List<DroneComponent> parts,BigDecimal price) {
        int score=parts.size()*20;
        if (fast) score+=drone.getMaxSpeedKmh()/4;
        if (endurance) score+=drone.getMaxFlightTimeMin();
        if (light) score-=drone.getBaseWeightG()/25;
        if (economical) score-=price.intValue()/4;
        for (var p:parts) {
            if (endurance) score+=p.getFlightTimeDeltaMin().intValue()*3;
            if (light) score-=p.getWeightG()/12;
            if (fast && Set.of("CMP-PROP-TRI","CMP-MOT-SPORT","CMP-FRAME-SPORT").contains(p.getSku())) score+=12;
            if ("inspection".equals(category) && p.getSku().equals("CMP-CAM-ZOOM")) score+=9;
            if ("agricultural".equals(category) && p.getSku().equals("CMP-CAM-PANO")) score+=9;
            if ("delivery".equals(category) && p.getSku().equals("CMP-FRAME-CARGO")) score+=9;
            if ("cinematic".equals(category) && Set.of("CMP-CAM-4K","CMP-CAM-8K").contains(p.getSku())) score+=9;
        }
        return score;
    }

    static AppException noMatch(boolean en) {
        return new AppException(HttpStatus.UNPROCESSABLE_ENTITY,"NO_MATCH",en?
                "No compatible in-stock build matches these parts, color and category. Change the requirements.":
                "Нет доступной сборки с таким сочетанием компонентов, цвета и категории. Измените условия.");
    }
}
