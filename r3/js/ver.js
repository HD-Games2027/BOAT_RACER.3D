// 3D版だけで開いたときのバージョン（139回目）。表記は、統合版の表紙と同じ「Ver. 月/日 時:分」。更新のたびに日時を書き換える（報告にも同じものを書く）
// 統合版（R3L がある）では、表紙のほうに出るので何もしない
(function () {
  var VER = '12/30 11:31'; addEventListener('load', function () { if (typeof R3L !== 'undefined') return; ['stGo', 'panel'].forEach(function (id) { var e = document.createElement('div'); e.className = 'ver'; e.textContent = 'Ver. ' + VER; document.getElementById(id).appendChild(e); }); });
})();
