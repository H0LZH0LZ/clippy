package io.github.h0lzh0lz.clippy;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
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
        // Nothing here is a login or a payment form. Otherwise the keyboard
        // offers saved passwords for the message field, and its microphone
        // opened that list instead of voice typing.
        getBridge().getWebView().setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    }
}
