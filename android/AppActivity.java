package com.cocos.game;

import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.window.OnBackInvokedDispatcher;
import com.cocos.lib.CocosActivity;
import com.cocos.lib.CocosHelper;
import com.cocos.lib.CocosJavascriptJavaBridge;

/** Native activity, no sign-in, advertising SDK, web view or network permission. */
public final class AppActivity extends CocosActivity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::sendBack);
        }
    }

    private void sendBack() {
        CocosHelper.runOnGameThreadAtForeground(() ->
            CocosJavascriptJavaBridge.evalString("if (globalThis.oceanBack) globalThis.oceanBack()"));
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(event);
        if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) sendBack();
        return true;
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        sendBack();
    }
}
