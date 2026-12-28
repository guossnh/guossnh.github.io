// Shared by standalone pages as well as the installed app. Keep native link
// navigation so history, modified clicks, downloads and fragments still work.
(() => {
  const root = document.documentElement;
  const styles = document.createElement('style');
  styles.textContent = `
    a[href]:active, a[href][data-opening], button.app-card:active {
      filter: brightness(.9);
      outline: 3px solid #d5983c;
      outline-offset: -2px;
    }
    a[href][data-opening] { cursor: progress }
    a.app-card[data-opening] { background: #e5efe4; border-color:#397260 }
    a.app-card[data-opening]::after {
      width: 14px; height: 14px; border: 2px solid #98b3a5;
      border-top-color: #214f42; border-radius: 50%;
      animation: space-turn .8s linear infinite;
    }
    @keyframes space-turn { to { transform:rotate(405deg) } }
    @media (prefers-reduced-motion: reduce) {
      a.app-card[data-opening]::after { animation:none }
    }`;
  document.head.append(styles);

  // Isolate the indicator from each game's button, typography and canvas rules.
  const host = document.createElement('div');
  host.id = 'space-navigation';
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  const shadow = host.attachShadow({mode:'open'});
  shadow.innerHTML = `
    <style>
      .track {position:absolute;inset:0 0 auto;height:4px;background:#a5c5b94d}
      .bar {height:100%;background:#31af85;transition:width .18s ease-out;overflow:hidden}
      .bar::after {content:"";display:block;width:100%;height:100%;
        background:linear-gradient(90deg,transparent,#ffdf94,transparent);
        animation:space-sweep 1.15s ease-in-out infinite}
      @keyframes space-sweep {from {transform:translateX(-100%)} to {transform:translateX(100%)}}
      section {position:absolute;left:50%;transform:translateX(-50%);
        bottom:calc(22px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;
        width:max-content;max-width:calc(100% - 48px);gap:10px;padding:10px 16px;
        border-radius:18px;background:#173f35;color:#fffef6;
        box-shadow:0 4px 20px #102e2730;font:600 15px/1.45 system-ui,sans-serif}
      i {width:14px;height:14px;flex:none;border-radius:50%;
        border:2px solid #ffffff50;border-top-color:#ffda8b;animation:turn .8s linear infinite}
      @keyframes turn {to {transform:rotate(1turn)}}
      button {pointer-events:auto;cursor:pointer;touch-action:manipulation;white-space:nowrap;
        border:0;border-radius:12px;padding:9px 14px;background:#ffda8b;color:#173f35;font:inherit}
      @media(prefers-reduced-motion:reduce){i,.bar::after{animation:none}.bar{transition:none}}
    </style>
    <div class="track"><div class="bar"></div></div>
    <section><i></i><span role="status" aria-live="polite"></span><button hidden></button></section>`;
  const bar = shadow.querySelector('.bar');
  const label = shadow.querySelector('span');
  const button = shadow.querySelector('button');
  let link, showTimer, slowTimer, hideTimer, failed = false;

  function show(message, width, action) {
    if (!host.isConnected) root.append(host);
    label.textContent = message;
    bar.style.width = width;
    button.hidden = !action;
    button.textContent = action || '';
    shadow.querySelector('i').hidden = failed && !link;
  }

  function reset() {
    clearTimeout(showTimer);
    clearTimeout(slowTimer);
    clearTimeout(hideTimer);
    link?.removeAttribute('data-opening');
    link = null;
    host.remove();
  }

  button.onclick = () => {
    if (link) {
      window.stop();
      reset();
    } else {
      location.reload();
    }
  };

  function destination(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;
    const a = event.target.closest?.('a[href]');
    if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/\/(index\.html)?$/.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    return a;
  }

  window.addEventListener('click', event => {
    const next = destination(event);
    if (!next) return;
    if (link && link.href === next.href) {
      event.preventDefault();
      return;
    }
    reset();
    link = next;
    link.setAttribute('data-opening', '');
    const name = link.pathname === '/' ? '首页' :
      (link.querySelector('h3') || link).textContent.trim();
    show('正在打开' + name, '22%');
    slowTimer = setTimeout(() => show('仍在等待响应', '22%', '取消'), 5000);
  });

  // Progress represents lifecycle milestones, never estimated download bytes.
  function progress() {
    if (link || failed || !button.hidden) return;
    if (document.readyState === 'loading') show('正在加载页面', '42%');
    else show('正在准备应用', '70%');
  }
  function finish() {
    if (link || failed) return;
    clearTimeout(showTimer);
    clearTimeout(slowTimer);
    if (host.isConnected) {
      show('已就绪', '100%');
      hideTimer = setTimeout(reset, 220);
    }
  }
  function resourceFailed() {
    if (link || !root.dataset.bootError) return;
    failed = true;
    clearTimeout(slowTimer);
    show('页面资源加载失败', '42%', '重试');
  }
  window.addEventListener('error', resourceFailed, true);
  if (root.dataset.bootError) resourceFailed();
  else if (document.readyState !== 'complete') {
    // Don't flash the indicator for an already cached, immediately usable page.
    showTimer = setTimeout(progress, 150);
    slowTimer = setTimeout(() => show('加载较慢，请稍候', '75%', '重试'), 6000);
    document.addEventListener('readystatechange', () => {
      if (host.isConnected && document.readyState === 'interactive') progress();
    });
    window.addEventListener('load', finish, {once:true});
  }
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', event => {
    if (event.persisted) reset();
  });
})();
