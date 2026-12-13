/* eslint-disable */
/* Orijinal public/js/tr-arama.js (olduğu gibi). */
(function(pencere){"use strict";var CIFTLER={İ:"i",I:"i",ı:"i",Ç:"c",ç:"c",Ğ:"g",ğ:"g",Ö:"o",ö:"o",Ş:"s",ş:"s",Ü:"u",ü:"u"};function trKatla(s){return String(s??"").replace(/[İIıÇçĞğÖöŞşÜü]/g,function(h){return CIFTLER[h]}).toLowerCase().replace(/̇/g,"")}function trIcerir(metin,aranan){return trKatla(metin).indexOf(trKatla(aranan))!==-1}pencere.trKatla=trKatla,pencere.trIcerir=trIcerir})(typeof window<"u"?window:globalThis);
