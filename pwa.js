if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js').catch(error => {
    console.warn('无法启用离线访问', error);
  });

  const button = document.getElementById('install');
  const standalone = matchMedia('(display-mode: standalone)');
  let promptEvent;
  let installed = false;

  function updateButton() {
    button.hidden = installed || standalone.matches || !!navigator.standalone;
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = null;
    updateButton();
  });
  button.addEventListener('click', async () => {
    if (promptEvent) {
      const event = promptEvent;
      promptEvent = null;
      try {
        await event.prompt();
        return;
      } catch (error) {
        console.warn('无法打开安装提示', error);
      }
    }
    document.getElementById('install-help').showModal();
  });
  standalone.addEventListener('change', updateButton);
  updateButton();
}
