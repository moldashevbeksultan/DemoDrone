package com.dronelab.config;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.qrcode.QRCodeWriter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.util.*;
import javax.imageio.ImageIO;

@Controller
public class ClassroomController {
    @GetMapping({"/","/catalog","/categories","/drones/{slug}","/login","/register","/profile",
        "/orders","/configurations","/favorites","/cart","/checkout","/customizer","/ai-generator","/components",
        "/arena","/join","/admin","/admin/**"})
    public String page(){ return "forward:/index.html"; }

    @GetMapping("/api/v1/admin/classroom")
    @ResponseBody
    public Map<String,String> invitation(@Value("${LESSON_URL:}") String origin) throws Exception {
        if(origin.isBlank()) return Map.of();
        URI uri=URI.create(origin);
        if(!Set.of("http","https").contains(uri.getScheme()) || uri.getHost()==null || uri.getUserInfo()!=null)
            throw new IllegalStateException("Invalid LESSON_URL");
        String url=uri.resolve("/register").toString();
        var bits=new QRCodeWriter().encode(url, BarcodeFormat.QR_CODE,360,360);
        var image=new BufferedImage(bits.getWidth(),bits.getHeight(),BufferedImage.TYPE_BYTE_BINARY);
        for(int y=0;y<bits.getHeight();y++) for(int x=0;x<bits.getWidth();x++)
            image.setRGB(x,y,bits.get(x,y)?0:0xffffff);
        var out=new ByteArrayOutputStream();
        ImageIO.write(image,"png",out);
        return Map.of("url",url,"qr","data:image/png;base64,"+Base64.getEncoder().encodeToString(out.toByteArray()));
    }
}
