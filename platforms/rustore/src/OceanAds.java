package com.cocos.game;

import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import com.cocos.lib.BuildConfig;
import com.yandex.mobile.ads.common.*;
import com.yandex.mobile.ads.interstitial.*;
import com.yandex.mobile.ads.rewarded.*;

/** UI-thread only, except for show(), called by Cocos on its game thread. */
public final class OceanAds implements AppActivity.Ads {
    private final AppActivity activity;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private InterstitialAdLoader breaks;
    private RewardedAdLoader hints;
    private InterstitialAd interstitial;
    private RewardedAd rewarded;
    private boolean destroyed, loadingBreak, loadingHint;
    private Session active;
    private int breakFailures, hintFailures;
    private long nextBreakRequest;
    private final Runnable retryBreak=()->load(false);
    private final Runnable retryHint=()->load(true);

    public OceanAds(AppActivity activity) {
        this.activity = activity;
        MobileAds.setLocationConsent(false);
        MobileAds.setUserConsent(false);
        MobileAds.setAppAdAnalyticsReporting(false);
        MobileAds.initialize(activity, () -> ui.post(this::init));
    }
    private void init() {
        if (destroyed) return;
        breaks = new InterstitialAdLoader(activity);
        hints = new RewardedAdLoader(activity);
        breaks.setAdLoadListener(new InterstitialAdLoadListener() {
            public void onAdLoaded(InterstitialAd ad) {
                loadingBreak=false; interstitial=ad; breakFailures=0;
                Log.i("OceanAds","Interstitial ready");
            }
            public void onAdFailedToLoad(AdRequestError error) { failed(false,error.getCode()); }
        });
        hints.setAdLoadListener(new RewardedAdLoadListener() {
            public void onAdLoaded(RewardedAd ad) {
                loadingHint=false; rewarded=ad; hintFailures=0;
                Log.i("OceanAds","Rewarded ready");
            }
            public void onAdFailedToLoad(AdRequestError error) { failed(true,error.getCode()); }
        });
        load(false); load(true);
    }
    private void failed(boolean hint,int code) {
        if (destroyed) return;
        if (hint) loadingHint=false; else loadingBreak=false;
        int failures=hint ? ++hintFailures : ++breakFailures;
        long delay=failures==1?15000:60000;
        if(!hint)nextBreakRequest=SystemClock.elapsedRealtime()+delay;
        String id=hint?BuildConfig.REWARDED:BuildConfig.INTERSTITIAL;
        Log.w("OceanAds",id+" load error "+code+(code==4?" NO_FILL":""));
        if (failures<=2) ui.postDelayed(hint?retryHint:retryBreak,delay);
    }
    public void prepareBreak() {
        ui.post(()->{
            if (destroyed || loadingBreak || interstitial!=null || active!=null) return;
            long wait=Math.max(0,nextBreakRequest-SystemClock.elapsedRealtime());
            ui.removeCallbacks(retryBreak);
            ui.postDelayed(retryBreak,wait);
        });
    }
    private void load(boolean hint) {
        if (destroyed || breaks==null) return;
        ui.removeCallbacks(hint?retryHint:retryBreak);
        if (!hint && !loadingBreak && interstitial==null) {
            loadingBreak=true;
            Log.i("OceanAds","Preloading "+BuildConfig.INTERSTITIAL);
            try { breaks.loadAd(new AdRequestConfiguration.Builder(BuildConfig.INTERSTITIAL).build()); }
            catch (RuntimeException e) { failed(false,-1); }
        }
        if (hint && !loadingHint && rewarded==null) {
            loadingHint=true;
            try { hints.loadAd(new AdRequestConfiguration.Builder(BuildConfig.REWARDED).build()); }
            catch (RuntimeException e) { failed(true,-1); }
        }
    }
    public void show(int token, boolean hint) {
        ui.post(() -> tryShow(token,hint,true));
    }
    private void tryShow(int token,boolean hint,boolean allowWait) {
            if (destroyed) return;
            if (active==null && allowWait && hint && rewarded==null) {
                load(true);
                ui.postDelayed(()->tryShow(token,true,false),1800);
                return;
            }
            if (destroyed || active!=null || activity.isFinishing() || !activity.hasWindowFocus()
                    || (hint ? rewarded==null : interstitial==null)) {
                AppActivity.completeAd(token,-1);
                Log.i("OceanAds",(hint?"Rewarded":"Interstitial")+" skipped: unavailable");
                return;
            }
            Session session=new Session(token,hint);
            active=session;
            ui.postDelayed(session.timeout,8000);
            try {
                if (hint) {
                    rewarded.setAdEventListener(session);
                    rewarded.show(activity);
                } else {
                    interstitial.setAdEventListener(session);
                    interstitial.show(activity);
                }
            } catch (RuntimeException error) { session.finish(-1); }
    }
    private final class Session implements RewardedAdEventListener, InterstitialAdEventListener {
        final int token;
        final boolean hint;
        boolean earned;
        final Runnable timeout=()->finish(-1);
        Session(int token,boolean hint) { this.token=token; this.hint=hint; }
        public void onAdShown() {
            Log.i("OceanAds",(hint?"Rewarded":"Interstitial")+" shown");
            ui.removeCallbacks(timeout);
        }
        public void onRewarded(Reward reward) {
            if (active!=this || !hint || earned) return;
            AppActivity.recordReward();
            Log.i("OceanAds","Reward confirmed");
            earned=true;
        }
        public void onAdFailedToShow(AdError error) { finish(-1); }
        public void onAdDismissed() {
            ui.removeCallbacks(timeout);
            if(hint && !earned) ui.postDelayed(()->finish(earned?1:0),450);
            else finish(earned ? 1 : 0);
        }
        public void onAdClicked() {}
        public void onAdImpression(ImpressionData data) {}
        void finish(int status) {
            if (active!=this) return;
            active=null;
            ui.removeCallbacks(timeout);
            if (hint) { rewarded.setAdEventListener(null); rewarded=null; }
            else { interstitial.setAdEventListener(null); interstitial=null; }
            AppActivity.completeAd(token,status);
            load(hint);
        }
    }
    public void destroy() {
        destroyed=true;
        ui.removeCallbacksAndMessages(null);
        if (active!=null) active.finish(-1);
        if (breaks!=null) { breaks.setAdLoadListener(null); breaks.cancelLoading(); }
        if (hints!=null) { hints.setAdLoadListener(null); hints.cancelLoading(); }
    }
}
