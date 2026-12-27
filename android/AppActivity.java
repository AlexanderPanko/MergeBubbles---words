package com.cocos.game;

import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.window.OnBackInvokedDispatcher;
import com.cocos.lib.CocosActivity;
import com.cocos.lib.CocosHelper;
import com.cocos.lib.CocosJavascriptJavaBridge;

/** The offline build omits the optional ads module. */
public final class AppActivity extends CocosActivity {
    public interface Ads {
        void prepareBreak();
        void show(int token, boolean rewarded);
        void destroy();
    }
    private static volatile Ads ads;
    private static volatile android.content.SharedPreferences rewards;
    public static String pendingReward() { return rewards.getString("pending",""); }
    public static synchronized void ackReward(String id) {
        if (id.equals(pendingReward())) rewards.edit().remove("pending").apply();
    }
    static synchronized void recordReward() {
        rewards.edit().putString("pending",java.util.UUID.randomUUID().toString()).apply();
    }
    private Ads owner;
    public static boolean adsEnabled() { return ads != null; }
    public static void prepareBreak() {
        Ads current=ads;
        if(current!=null)current.prepareBreak();
    }
    public static void showAd(int token, boolean reward) {
        Ads current = ads;
        if (current == null) completeAd(token, -1);
        else current.show(token, reward);
    }
    static void completeAd(int token, int status) {
        CocosHelper.runOnGameThreadAtForeground(() -> CocosJavascriptJavaBridge.evalString(
            "if(globalThis.oceanAd)globalThis.oceanAd(" + token + "," + status + ")"));
    }
    @Override protected void onDestroy() {
        if (owner != null) owner.destroy();
        if (ads == owner) ads = null;
        super.onDestroy();
    }
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        rewards=getSharedPreferences("adRewards",MODE_PRIVATE);
        try {
            owner = (Ads)Class.forName("com.cocos.game.OceanAds")
                .getConstructor(AppActivity.class).newInstance(this);
            ads = owner;
        } catch (ClassNotFoundException offline) {
            // Offline APK.
        } catch (ReflectiveOperationException | LinkageError error) {
            android.util.Log.w("OceanAds","Ads unavailable",error);
        }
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
