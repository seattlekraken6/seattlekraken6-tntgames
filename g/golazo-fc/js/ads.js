/* Golazo FC — ad hooks for tntgames.fun
   These are SAFE PLACEHOLDERS: the game always continues, even if ads are blocked or fail.
   To connect Google AdSense (H5 Games Ads), add the AdSense tag to index.html, e.g.:
     <script async data-ad-client="ca-pub-XXXXXXXXXXXXXXXX" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>
     <script>window.adsbygoogle = window.adsbygoogle || []; var adBreak = adConfig = function(o) {adsbygoogle.push(o);}</script>
   When window.adBreak exists, the functions below use it automatically. */
(function (GF) {
  const ADS = {};
  const TIMEOUT = 8000; // never wait longer than this for an ad
  function hasAdBreak() { return typeof window.adBreak === 'function'; }

  // Interstitial ad at a natural break (half-time, between career/tournament matches).
  // done() is ALWAYS called exactly once.
  ADS.adBreak = function (placement, done) {
    if (window.TNTBridge && window.TNTBridge.embedded) { window.TNTBridge.adBreak(placement, done); return; }
    let called = false;
    const finish = () => { if (called) return; called = true; try { GF.A && GF.A.mute(false); } catch (e) {} if (done) done(); };
    if (!hasAdBreak()) { finish(); return; }
    const timer = setTimeout(finish, TIMEOUT);
    try {
      window.adBreak({
        type: 'next',
        name: placement || 'break',
        beforeAd: () => { try { GF.A && GF.A.mute(true); } catch (e) {} },
        afterAd: () => {},
        adBreakDone: () => { clearTimeout(timer); finish(); },
      });
    } catch (e) { clearTimeout(timer); finish(); }
  };
  // Rewarded ad (e.g. bonus coins). onReward() only fires if the viewer finished the ad;
  // onDone() is always called afterwards.
  ADS.rewardedAd = function (onReward, onDone) {
    if (window.TNTBridge && window.TNTBridge.embedded) { window.TNTBridge.rewarded('reward', onReward, () => onDone && onDone()); return; }
    let called = false;
    const finish = () => { if (called) return; called = true; try { GF.A && GF.A.mute(false); } catch (e) {} if (onDone) onDone(); };
    if (!hasAdBreak()) {
      // placeholder: grant the reward so the feature is testable before ads are connected
      if (onReward) onReward();
      finish();
      return;
    }
    const timer = setTimeout(finish, 30000);
    try {
      window.adBreak({
        type: 'reward',
        name: 'reward',
        beforeAd: () => { try { GF.A && GF.A.mute(true); } catch (e) {} },
        afterAd: () => {},
        beforeReward: (showAdFn) => showAdFn(),
        adDismissed: () => {},
        adViewed: () => { if (onReward) onReward(); },
        adBreakDone: () => { clearTimeout(timer); finish(); },
      });
    } catch (e) { clearTimeout(timer); finish(); }
  };
  // also exposed globally so the site can call/override them: TNTAds.adBreak(), TNTAds.rewardedAd()
  window.TNTAds = ADS;
  GF.ADS = ADS;
})(window.GF);
