package io.github.h0lzh0lz.clippy;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lets the interface show the character on top of other apps, see
 * OverlayService. Used by mobile/overlay.ts.
 */
@CapacitorPlugin(name = "Overlay")
public class OverlayPlugin extends Plugin {

    @Override
    public void load() {
        OverlayService.setAppVisible(true);
    }

    @PluginMethod
    public void getState(PluginCall call) {
        JSObject result = new JSObject();

        result.put("allowed", Settings.canDrawOverlays(getContext()));
        result.put("running", OverlayService.isRunning());
        // Only reported once
        result.put("stoppedByUser", OverlayService.takeStoppedByUser());
        call.resolve(result);
    }

    /**
     * Android only grants this on a page of its own settings
     */
    @PluginMethod
    public void requestPermission(PluginCall call) {
        Context context = getContext();
        Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + context.getPackageName()));

        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

        try {
            context.startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("The settings of Android could not be opened.", error);
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        Context context = getContext();

        if (!Settings.canDrawOverlays(context)) {
            call.reject("Showing on top of other apps is not allowed.");
            return;
        }

        Intent intent = new Intent(context, OverlayService.class);

        intent.putExtra(OverlayService.EXTRA_ZOOM, call.getFloat("zoom", 1f));
        intent.putExtra(OverlayService.EXTRA_PAUSE, call.getInt("pause", 60));

        try {
            ContextCompat.startForegroundService(context, intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("The character could not be shown.", error);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Context context = getContext();

        context.stopService(new Intent(context, OverlayService.class));
        call.resolve();
    }

    // While the app itself is on screen it shows the character

    @Override
    protected void handleOnStart() {
        OverlayService.setAppVisible(true);
    }

    @Override
    protected void handleOnStop() {
        OverlayService.setAppVisible(false);
    }
}
