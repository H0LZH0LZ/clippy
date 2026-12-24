package io.github.h0lzh0lz.clippy;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;

/**
 * Lets the interface show the character on top of other apps, see
 * OverlayService. Used by mobile/overlay.ts.
 */
@CapacitorPlugin(name = "Overlay")
public class OverlayPlugin extends Plugin {

    @Override
    public void load() {
        OverlayService.setAppVisible(true);
        announce(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        announce(intent);
    }

    /**
     * Tell the interface how it was opened: as the whole app, or by a tap on
     * the character as a speech bubble over another app
     */
    private void announce(Intent intent) {
        JSObject data = new JSObject();
        boolean isCompact = intent != null && intent.getBooleanExtra(OverlayService.EXTRA_COMPACT, false);

        data.put("compact", isCompact);

        if (isCompact) {
            data.put("x", intent.getFloatExtra(OverlayService.EXTRA_X, 0));
            data.put("y", intent.getFloatExtra(OverlayService.EXTRA_Y, 0));
            // Only once: the app may be created again with the same intent
            intent.removeExtra(OverlayService.EXTRA_COMPACT);
        }

        notifyListeners("open", data, true);
    }

    @PluginMethod
    public void getState(PluginCall call) {
        JSObject result = new JSObject();

        int night = getContext().getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;

        result.put("allowed", Settings.canDrawOverlays(getContext()));
        // The design of the system, for the bubble that follows it
        result.put("dark", night == Configuration.UI_MODE_NIGHT_YES);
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

    /**
     * Voice input of the phone: its own window listens and hands back the text
     */
    @PluginMethod
    public void listen(PluginCall call) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);

        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, call.getString("language", "de-DE"));

        try {
            startActivityForResult(call, intent, "listenResult");
        } catch (Exception error) {
            call.reject("This phone has no voice input.", error);
        }
    }

    @ActivityCallback
    private void listenResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }

        JSObject data = new JSObject();
        Intent intent = result.getData();
        String text = "";

        if (result.getResultCode() == Activity.RESULT_OK && intent != null) {
            ArrayList<String> heard = intent.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);

            if (heard != null && !heard.isEmpty()) {
                text = heard.get(0);
            }
        }

        data.put("text", text);
        call.resolve(data);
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

        // Opened from the list of apps it is the whole app again
        JSObject data = new JSObject();

        data.put("compact", false);
        notifyListeners("open", data, true);
    }
}
