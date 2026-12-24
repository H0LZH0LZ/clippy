package io.github.h0lzh0lz.clippy;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * What the launcher starts. It carries the white icon of the list of apps,
 * opens the app in a task of its own and ends. See AndroidManifest.xml.
 */
public class LauncherActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Intent intent = new Intent(this, MainActivity.class);

        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        startActivity(intent);
        finish();
    }
}
