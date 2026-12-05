(async function () {
  'use strict';
  const $ = id => document.getElementById(id);
  function explain(text) { $('connectionStatus').textContent = text; }
  if (location.protocol === 'file:') { explain('先在电脑的项目文件夹运行 npm run play:phone，再打开终端显示的手机扫码页。'); return; }
  try {
    const response = await fetch('/__preview/info');
    if (!response.ok) throw new Error('服务不可用');
    const info = await response.json();
    if (!info.lan) { explain('当前是电脑本机预览。先停止原服务，再运行 npm run play:phone，打开终端显示的手机扫码页。'); return; }
    if (!info.links.length) { explain('还没有找到可用网络。让电脑连接 Wi-Fi 后刷新本页。'); return; }
    explain('扫一扫，开始手机试玩。');
    for (const [index, entry] of info.links.entries()) { const option = document.createElement('option'); option.value = index; option.textContent = entry.interface + ' · ' + new URL(entry.url).hostname; $('networkSelect').append(option); }
    $('networkChoice').hidden = info.links.length < 2;
    function choose() {
      const index = Number($('networkSelect').value), url = info.links[index].url;
      $('phoneQr').src = '/__preview/qr.svg?index=' + index; $('phoneQr').hidden = false;
      $('phoneAddress').href = url; $('phoneAddress').textContent = url; $('phoneAddress').hidden = false;
      $('copyAddress').hidden = false; $('copyStatus').textContent = '';
    }
    $('networkSelect').addEventListener('change', choose); choose();
    $('copyAddress').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('phoneAddress').href); $('copyStatus').textContent = '地址已复制。'; }
      catch (error) { const range = document.createRange(); range.selectNodeContents($('phoneAddress')); const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range); $('copyStatus').textContent = '地址已选中，可长按或按 Ctrl+C 复制。'; }
    });
    $('phoneQr').addEventListener('error', () => { $('phoneQr').hidden = true; explain('二维码暂时没显示，请直接复制下方地址到手机打开。'); });
  } catch (error) { explain('请在项目文件夹运行 npm run play:phone，再打开终端显示的手机扫码页。'); }
}());
