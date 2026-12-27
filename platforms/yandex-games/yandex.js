'use strict';
window.oceanPlatform = (() => {
    let sdk, game, paused = false, blurred = false, playing = false, showing = false;
    const notice = document.getElementById('notice');
    const key = 'ocean.reward.034';
    let receipt;
    try { receipt = localStorage.getItem(key); } catch {}
    function ack(id) {
        if (receipt !== id) return;
        receipt = null;
        try { localStorage.removeItem(key); } catch {}
    }
    function sync() {
        if (!game) return;
        const blocked = paused || blurred || document.hidden || showing;
        if (blocked) {
            if (!game.hidden) game.onHide();
        } else if (game.hidden) game.onShow();
        const active = !blocked && !!game.board && !game.dialogs.length && !game.saves.state.result;
        if (active !== playing) {
            playing = active;
            const api = sdk?.features.GameplayAPI;
            if (active) api?.start();
            else api?.stop();
        }
    }
    function ad(id, reward) {
        let closed = false, earned = false;
        showing = true;
        sync();
        function finish(status) {
            if (closed) return;
            closed = true;
            showing = false;
            window.oceanAd?.(id, status);
            sync();
        }
        const callbacks = {
            onClose: () => finish(earned ? 1 : 0),
            onError: () => finish(-1),
            onOffline: () => finish(-1)
        };
        try {
            if (reward) {
                callbacks.onRewarded = () => {
                    if (closed || earned) return;
                    earned = true;
                    receipt = Date.now()+'-'+Math.random();
                    try { localStorage.setItem(key,receipt); } catch {}
                };
                sdk.adv.showRewardedVideo({callbacks});
            } else sdk.adv.showFullscreenAdv({callbacks});
        } catch { finish(-1); }
    }
    function frame() {
        if (!game) {
            const component = window.cc?.director?.getScene()?.getChildByName('Canvas')?.getComponent('BubbleMatch');
            if (component?.ui && component.sceneAge >= component.enabledAt) {
                game = component;
                notice.remove();
                sdk?.features.LoadingAPI.ready();
            }
        }
        sync();
        requestAnimationFrame(frame);
    }
    async function init() {
        try {
            sdk = await YaGames.init();
            sdk.on('game_api_pause', () => { paused = true; sync(); });
            sdk.on('game_api_resume', () => { paused = false; sync(); });
        } catch (error) { console.warn('SDK unavailable',error); }
        document.addEventListener('visibilitychange',sync);
        window.addEventListener('blur', () => { blurred = true; sync(); });
        window.addEventListener('focus', () => { blurred = false; sync(); });
        for (const event of ['contextmenu','selectstart','dragstart'])
            document.addEventListener(event, e => e.preventDefault());
        try {
            await System.import('./index.js');
            requestAnimationFrame(frame);
        } catch (error) {
            notice.textContent = 'Ошибка загрузки. Обновите страницу.';
            console.error(error);
        }
    }
    init();
    return {get enabled() { return !!sdk?.adv; }, pending: () => receipt, ack, ad};
})();
