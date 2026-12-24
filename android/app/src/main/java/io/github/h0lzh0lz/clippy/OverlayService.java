package io.github.h0lzh0lz.clippy;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.webkit.WebViewAssetLoader;

/**
 * Shows the character on top of other apps while the app itself is not on
 * screen. It can be dragged anywhere. A tap opens the speech bubble over what
 * is on screen. While it is dragged a cross appears at the bottom of the
 * screen, dropping it there hides the character.
 *
 * The picture is the page mobile/overlay.html in a small web view of its own,
 * so the animations are the same as in the app.
 */
public class OverlayService extends Service {

    static final String EXTRA_ZOOM = "zoom";
    static final String EXTRA_PAUSE = "pause";

    private static final String ACTION_HIDE = "io.github.h0lzh0lz.clippy.HIDE_OVERLAY";
    private static final String PAGE = "https://appassets.androidplatform.net/assets/public/overlay.html";
    private static final String CHANNEL = "overlay";
    private static final String PREFERENCES = "overlay";
    private static final int NOTIFICATION = 1;
    // The size of the character at 100 %, as in the app
    private static final int WIDTH = 124;
    private static final int HEIGHT = 93;
    // From the corner of the screen, above the buttons of Android
    private static final int MARGIN_X = 8;
    private static final int MARGIN_Y = 96;
    // The place at the bottom of the screen that hides the character when it
    // is dropped there, and how close its middle has to come
    private static final int CLOSE_SIZE = 56;
    private static final int CLOSE_MARGIN = 40;
    private static final int CLOSE_DISTANCE = 72;

    private static OverlayService instance;
    private static boolean isAppVisible = true;
    private static boolean wasStoppedByUser = false;
    // Set by a tap on the character: the app opens as a speech bubble over
    // what is on screen, with the character at this place
    private static float[] compactPlace;
    private static long compactPlaceSetAt;
    // If the app does not come up in this time, Android has not let it. A
    // later start from the list of apps is then the whole app.
    private static final long COMPACT_PLACE_TIME = 5000;

    private WindowManager windowManager;
    private WindowManager.LayoutParams params;
    private FrameLayout view;
    private WebView webView;
    // Only on screen while the character is dragged
    private TextView closeTarget;
    private GradientDrawable closeCircle;
    private boolean isOverCloseTarget;
    private float zoom = 0;
    private int pause = 0;

    static boolean isRunning() {
        return instance != null;
    }

    static boolean takeStoppedByUser() {
        boolean result = wasStoppedByUser;

        wasStoppedByUser = false;

        return result;
    }

    /**
     * Where the character was tapped, or null if the app was opened another
     * way. Only told once.
     */
    static float[] takeCompactPlace() {
        float[] result = compactPlace;
        boolean isFresh = SystemClock.elapsedRealtime() - compactPlaceSetAt < COMPACT_PLACE_TIME;

        compactPlace = null;

        return isFresh ? result : null;
    }

    static void setAppVisible(boolean isVisible) {
        isAppVisible = isVisible;

        if (instance != null) {
            instance.updateVisibility();
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_HIDE.equals(intent.getAction())) {
            wasStoppedByUser = true;
            stopSelf();

            return START_NOT_STICKY;
        }

        ServiceCompat.startForeground(
            this,
            NOTIFICATION,
            createNotification(),
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0
        );

        if (!Settings.canDrawOverlays(this)) {
            stopSelf();

            return START_NOT_STICKY;
        }

        SharedPreferences preferences = getSharedPreferences(PREFERENCES, MODE_PRIVATE);
        // Android starts the service again without the values if it had to stop it
        float newZoom = intent != null ? intent.getFloatExtra(EXTRA_ZOOM, 1f) : preferences.getFloat(EXTRA_ZOOM, 1f);
        int newPause = intent != null ? intent.getIntExtra(EXTRA_PAUSE, 60) : preferences.getInt(EXTRA_PAUSE, 60);

        newZoom = Math.max(0.5f, Math.min(1.5f, newZoom));
        preferences.edit().putFloat(EXTRA_ZOOM, newZoom).putInt(EXTRA_PAUSE, newPause).apply();
        instance = this;

        try {
            show(newZoom, newPause);
        } catch (Exception error) {
            // Without the web view of the system there is nothing to show
            stopSelf();

            return START_NOT_STICKY;
        }

        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        hideCloseTarget();

        if (view != null) {
            try {
                windowManager.removeView(view);
            } catch (Exception error) {
                // It was never added
            }

            webView.destroy();
            view = null;
            webView = null;
        }

        if (instance == this) {
            instance = null;
        }

        super.onDestroy();
    }

    private int toPixels(float size) {
        return Math.round(size * getResources().getDisplayMetrics().density);
    }

    private void show(float newZoom, int newPause) {
        boolean isNew = view == null;

        if (isNew) {
            createView();
        }

        if (isNew || newZoom != zoom || newPause != pause) {
            zoom = newZoom;
            pause = newPause;
            params.width = toPixels(WIDTH * zoom);
            params.height = toPixels(HEIGHT * zoom);
            keepOnScreen();
            webView.loadUrl(PAGE + "?pause=" + pause);

            if (isNew) {
                windowManager.addView(view, params);
            } else {
                windowManager.updateViewLayout(view, params);
            }
        }

        updateVisibility();
    }

    @SuppressLint({ "SetJavaScriptEnabled", "ClickableViewAccessibility" })
    private void createView() {
        SharedPreferences preferences = getSharedPreferences(PREFERENCES, MODE_PRIVATE);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.TRANSPARENT);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.getSettings().setJavaScriptEnabled(true);
        // Only the files of the app itself are loaded
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.setWebViewClient(
            new WebViewClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView webView, WebResourceRequest request) {
                    return loader.shouldInterceptRequest(request.getUrl());
                }
            }
        );

        // Lies over the picture and takes the touches
        View handle = new View(this);

        handle.setOnTouchListener(new DragListener());

        view = new FrameLayout(this);
        view.addView(webView, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        view.addView(handle, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        );
        // Counted from the bottom right corner, where the character also is in the app
        params.gravity = Gravity.BOTTOM | Gravity.END;
        params.x = preferences.getInt("x", toPixels(MARGIN_X));
        params.y = preferences.getInt("y", toPixels(MARGIN_Y));
    }

    /**
     * The screen may have been turned since the character was placed
     */
    private void keepOnScreen() {
        DisplayMetrics screen = getResources().getDisplayMetrics();

        params.x = Math.max(0, Math.min(params.x, screen.widthPixels - params.width));
        params.y = Math.max(0, Math.min(params.y, screen.heightPixels - params.height));
    }

    private void updateVisibility() {
        if (view == null) {
            return;
        }

        if (isAppVisible) {
            hideCloseTarget();
            view.setVisibility(View.GONE);
            webView.onPause();
        } else {
            keepOnScreen();
            windowManager.updateViewLayout(view, params);
            webView.onResume();
            view.setVisibility(View.VISIBLE);
        }
    }

    private void showCloseTarget() {
        if (closeTarget != null) {
            return;
        }

        closeCircle = new GradientDrawable();
        closeCircle.setShape(GradientDrawable.OVAL);
        closeTarget = new TextView(this);
        closeTarget.setText("\u2715");
        closeTarget.setTextColor(Color.WHITE);
        closeTarget.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 22);
        closeTarget.setGravity(Gravity.CENTER);
        closeTarget.setBackground(closeCircle);
        isOverCloseTarget = true;
        setOverCloseTarget(false);

        WindowManager.LayoutParams target = new WindowManager.LayoutParams(
            toPixels(CLOSE_SIZE),
            toPixels(CLOSE_SIZE),
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
            PixelFormat.TRANSLUCENT
        );

        target.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        target.y = toPixels(CLOSE_MARGIN);

        try {
            windowManager.addView(closeTarget, target);
        } catch (Exception error) {
            closeTarget = null;
        }
    }

    private void hideCloseTarget() {
        if (closeTarget != null) {
            try {
                windowManager.removeView(closeTarget);
            } catch (Exception error) {
                // It was never added
            }

            closeTarget = null;
        }

        isOverCloseTarget = false;
    }

    /**
     * Red with a bold cross while letting go would hide the character
     */
    private void setOverCloseTarget(boolean isOver) {
        if (closeTarget == null || isOver == isOverCloseTarget) {
            return;
        }

        isOverCloseTarget = isOver;
        // Same size and shape: its small window would cut off a larger circle
        closeCircle.setColor(isOver ? 0xF2C5221F : 0xCC202124);
        closeTarget.setTypeface(null, isOver ? Typeface.BOLD : Typeface.NORMAL);
    }

    /**
     * Whether the middle of the character is at the place that hides it
     */
    private boolean isAtCloseTarget() {
        DisplayMetrics screen = getResources().getDisplayMetrics();
        // Both count from the bottom, the character also from the right
        float x = screen.widthPixels - params.x - params.width / 2f - screen.widthPixels / 2f;
        float y = params.y + params.height / 2f - toPixels(CLOSE_MARGIN + CLOSE_SIZE / 2f);

        return Math.hypot(x, y) < toPixels(CLOSE_DISTANCE);
    }

    /**
     * As a speech bubble over what is on screen, with the character where it is now
     */
    private void openApp() {
        float density = getResources().getDisplayMetrics().density;
        Intent intent = new Intent(this, MainActivity.class);

        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        compactPlace = new float[] { params.x / density, params.y / density };
        compactPlaceSetAt = SystemClock.elapsedRealtime();

        try {
            startActivity(intent);
        } catch (Exception error) {
            // Android did not allow it. The notification opens the app as well.
            compactPlace = null;
        }
    }

    private Notification createNotification() {
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);

        manager.createNotificationChannel(
            new NotificationChannel(CHANNEL, getString(R.string.overlay_channel), NotificationManager.IMPORTANCE_MIN)
        );

        PendingIntent open = PendingIntent.getActivity(
            this,
            0,
            new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT),
            PendingIntent.FLAG_IMMUTABLE
        );
        PendingIntent hide = PendingIntent.getService(
            this,
            1,
            new Intent(this, OverlayService.class).setAction(ACTION_HIDE),
            PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_bubble)
            .setContentTitle(getString(R.string.overlay_title))
            .setContentText(getString(R.string.overlay_text))
            .setContentIntent(open)
            .addAction(0, getString(R.string.overlay_hide), hide)
            .setOngoing(true)
            .setShowWhen(false)
            .build();
    }

    /**
     * Moves the character with the finger. A touch that does not move is a tap.
     */
    private class DragListener implements View.OnTouchListener {

        private final int slop = ViewConfiguration.get(OverlayService.this).getScaledTouchSlop();
        private float startX;
        private float startY;
        private int startParamX;
        private int startParamY;
        private boolean isDragging;

        @Override
        public boolean onTouch(View handle, MotionEvent event) {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    startX = event.getRawX();
                    startY = event.getRawY();
                    startParamX = params.x;
                    startParamY = params.y;
                    isDragging = false;

                    return true;
                case MotionEvent.ACTION_MOVE:
                    // The position counts from the right and from the bottom
                    float x = startX - event.getRawX();
                    float y = startY - event.getRawY();

                    if (!isDragging && Math.hypot(x, y) > slop) {
                        isDragging = true;
                        showCloseTarget();
                    }

                    if (isDragging) {
                        params.x = startParamX + Math.round(x);
                        params.y = startParamY + Math.round(y);
                        keepOnScreen();
                        windowManager.updateViewLayout(view, params);
                        setOverCloseTarget(isAtCloseTarget());
                    }

                    return true;
                case MotionEvent.ACTION_UP:
                    if (isDragging && isAtCloseTarget()) {
                        // Dropped on the cross: back to where it was, for the next time
                        params.x = startParamX;
                        params.y = startParamY;
                        hideCloseTarget();
                        wasStoppedByUser = true;
                        stopSelf();
                    } else if (isDragging) {
                        hideCloseTarget();
                        getSharedPreferences(PREFERENCES, MODE_PRIVATE).edit().putInt("x", params.x).putInt("y", params.y).apply();
                    } else {
                        openApp();
                    }

                    return true;
                case MotionEvent.ACTION_CANCEL:
                    hideCloseTarget();

                    return true;
                default:
                    return false;
            }
        }
    }
}
