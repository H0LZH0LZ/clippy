package io.github.h0lzh0lz.clippy;

import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(OverlayPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // The page paints its own background. Opened by a tap on the
        // character it leaves it out, and the app below shows through.
        getBridge().getWebView().setBackgroundColor(Color.TRANSPARENT);
    }
}
