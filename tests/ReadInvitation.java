import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
import javax.imageio.ImageIO;
import java.io.File;

// Decode the actual invitation PNG and compare it with the URL shown to students.
class ReadInvitation {
    public static void main(String[] args) throws Exception {
        var image = ImageIO.read(new File(args[0]));
        int width = image.getWidth(), height = image.getHeight();
        var source = new RGBLuminanceSource(width,height,image.getRGB(0,0,width,height,null,0,width));
        String decoded = new MultiFormatReader().decode(new BinaryBitmap(new HybridBinarizer(source))).getText();
        if (!decoded.equals(args[1])) throw new AssertionError("QR URL mismatch");
        System.out.println("Decoded invitation: " + decoded);
    }
}
