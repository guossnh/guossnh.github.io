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
  `;
  document.head.append(styles);

  // The same title on both sides of navigation keeps the handoff stable.
  const titles = {
    '/': '卓的个人空间',
    '/junqi/': '军棋翻翻棋',
    '/tiaoqi/': '经典跳棋',
    '/saolei/': '扫雷',
    '/wuziqi/': '五子棋',
    '/sudoku/': '数独',
    '/tank-game/': '坦克大战',
    '/number-game/': '数字分分合合',
    '/hanzi-game/': '汉字小探险',
    '/child-app/': '小朋友学数数',
    '/rhythm/': '潮汐律动',
    '/diplay/': 'DiPlay',
    '/wine/': '酒量计量器',
  };
  const titleFor = (path) =>
    titles[path.replace(/index[.]html$/, '')] || document.title;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const host = document.createElement('div');
  host.id = 'space-navigation';
  host.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;touch-action:none;isolation:isolate';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      section {
        position:absolute;inset:0;display:grid;place-content:center;
        justify-items:center;color:#fff9e9;text-align:center;
        font:500 16px/1.5 system-ui,"PingFang SC",sans-serif;
        background:radial-gradient(circle at 50% 40%,#245c4c,transparent 65%),#10382f;
      }
      section::before {
        content:"";position:absolute;inset:0;pointer-events:none;
        background:radial-gradient(#e2ffe11c 1px, transparent 1.5px) center / 24px 24px;
        mask-image:radial-gradient(ellipse,transparent 14%,black 90%);
      }
      .mark {
        display:grid;place-items:center;width:clamp(54px,10vmin,82px);aspect-ratio:1;
        font-size:clamp(28px,5vmin,42px);font-weight:750;color:#214f42;
        background:#ffdf95;border-radius:28%;box-shadow:0 6px 26px #041e1838;
      }
      strong {font-size:clamp(23px,4vmin,32px);letter-spacing:.04em;margin:clamp(12px,3vmin,26px) 0}
      .track {width:min(72vw,390px);height:9px;border-radius:20px;background:#ffffff26;overflow:hidden}
      .bar {height:100%;border-radius:inherit;background:#f6cb74;transition:width .18s ease-out;overflow:hidden}
      .bar::after {content:"";display:block;width:100%;height:100%;
        background:linear-gradient(90deg,transparent,#fff8d8,transparent);
        animation:sweep 1.15s ease-in-out infinite}
      @keyframes sweep {from {transform:translateX(-100%)} to {transform:translateX(100%)}}
      span {margin-top:14px;color:#d4eade;letter-spacing:.06em}
      button {cursor:pointer;touch-action:manipulation;margin-top:16px;
        border:0;border-radius:12px;padding:10px 24px;background:#ffda8b;color:#173f35;font:inherit}
      @media(prefers-reduced-motion:reduce){.bar::after{animation:none}.bar{transition:none}}
      @media (prefers-color-scheme:dark) {
        section {background:radial-gradient(circle at 50% 40%,#193e34,transparent 65%),#0c1a17}
        .mark {background:#e9c47d}
        .bar {background:#deb769}
      }
    </style>
    <section>
      <div class="mark" aria-hidden="true">卓</div>
      <strong></strong>
      <div class="track"><div class="bar"></div></div>
      <span role="status" aria-live="polite"></span>
      <button hidden></button>
    </section>`;
  const bar = shadow.querySelector('.bar');
  const label = shadow.querySelector('span');
  const button = shadow.querySelector('button');
  let revealFrame,
    reveal,
    link,
    slowTimer,
    hideTimer,
    failed = false;

  function show(message, width, action) {
    if (!host.isConnected) root.append(host);
    shadow.querySelector('strong').textContent = titleFor(
      (link || location).pathname,
    );
    label.textContent = message;
    bar.style.width = width;
    button.hidden = !action;
    button.textContent = action || '';
  }

  function reset() {
    clearTimeout(slowTimer);
    clearTimeout(hideTimer);
    cancelAnimationFrame(revealFrame);
    if (reveal) reveal.onfinish = null;
    reveal = null;
    host.getAnimations?.().forEach((animation) => animation.cancel());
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
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const a = event.target.closest?.('a[href]');
    if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self'))
      return;
    const url = new URL(a.href, location.href);
    if (
      url.origin !== location.origin ||
      !/\/(index\.html)?$/.test(url.pathname)
    )
      return;
    if (url.pathname === location.pathname && url.search === location.search)
      return;
    return a;
  }

  window.addEventListener('click', (event) => {
    const next = destination(event);
    if (!next) return;
    if (link && link.href === next.href) {
      event.preventDefault();
      return;
    }
    reset();
    link = next;
    link.setAttribute('data-opening', '');

    show('正在打开', '22%');
    if (!reduced.matches)
      host.animate?.([{ opacity: 0 }, { opacity: 1 }], {
        duration: 125,
        easing: 'ease-out',
      });
    slowTimer = setTimeout(() => show('仍在等待响应', '22%', '取消'), 5000);
  });

  // Fade the cover, never the game canvas or its coordinate system.
  function finish() {
    if (link || failed) return;
    clearTimeout(slowTimer);
    show('已就绪', '100%');
    if (reduced.matches || !host.animate) return reset();
    // A busy first layout can delay the first paint past a fixed exit timer.
    // Wait for a frame, then remove the cover when the fade actually ends.
    revealFrame = requestAnimationFrame(() => {
      reveal = host.animate([{ opacity: 1 }, { opacity: 0 }], {
        delay: 90,
        duration: 320,
        easing: 'ease-in-out',
        fill: 'forwards',
      });
      reveal.onfinish = reset;
    });
    hideTimer = setTimeout(reset, 2200);
  }

  function resourceFailed(event) {
    if (
      link ||
      event.target.getAttribute?.('src') === '/pwa.js' ||
      event.target.dataset?.optional === 'true' ||
      !event.target.matches?.('script[src],link[rel=stylesheet]')
    )
      return;
    reset();
    failed = true;
    show('页面资源加载失败', '42%', '重试');
  }

  // This small cached script runs in the head, before the first board paint.
  show('正在加载页面', '42%');
  slowTimer = setTimeout(() => show('加载较慢，请稍候', '75%', '重试'), 6000);
  window.addEventListener('error', resourceFailed, true);
  document.addEventListener('readystatechange', () => {
    if (
      !link &&
      !failed &&
      button.hidden &&
      document.readyState === 'interactive'
    )
      show('正在准备应用', '70%');
  });
  window.addEventListener('load', finish, { once: true });
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    reset();
    if (failed) show('页面资源加载失败', '42%', '重试');
    else finish();
  });
})();
