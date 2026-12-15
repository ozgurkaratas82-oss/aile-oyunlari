# Geri alma: internetsiz sürüm (089) öncesine dönüş

Özgür "geri al" derse bu yapılır. Bu klasör oyunu değiştirmez, sadece saklanır. SİLMEYİN.

Önceki tam sürüm: commit 646fa503ee81f6e74afd1941453e1a94251a5550
("tombala.js yeniden derlendi", 088 sonrası). Git geçmişinde kalıcı durur.

## Durum 1: 089'dan sonra başka güncelleme YAPILMADIYSA
İki yama sırayla `yamalar/` klasörüne konur (önce a, derlenince b):
1. `geri089a.patch` → `yamalar/090a-geri-al.patch`
   Sayfalar, sunucu ve `scripts/build.sh` 088 hâline döner. Telefonlara kaydedilen
   sürümü silen küçük bir `/sw.js` eklenir.
2. `geri089b.patch` → `yamalar/090b-geri-al.patch` — 089 ile gelen yeni dosyaları siler.
Not: `scripts/build.sh` yamayla değişse de otomatik derleme onu depoya kaydetmez;
geri alınca `scripts/build.sh` ayrıca 646fa50'deki hâline elle (GitHub API) yazılmalı.

## Durum 2: 089'dan sonra başka güncellemeler YAPILDIYSA
Yamalar artık birebir uymayabilir. O zaman:
1. 089'un değiştirdiği dosyaları 646fa50'deki hâline getir:
   src/batak.html, src/batakserver.js, src/cagepreview.html, src/fs.js, src/fs.txt,
   src/index.html, src/okey.html, src/okey3d.js, src/server.js, src/t3dpreview.html,
   src/tavla.html, scripts/build.sh
   (Sonraki güncellemelerin bu dosyalardaki işe yarar değişiklikleri varsa elle yeniden eklenir.)
2. 089 ile gelen dosyaları sil: src/batakyerel.js, src/tavlayerel.js, src/derle.cjs, src/sw.txt,
   src/yerel-bos.js, src/yerel-crypto.js, src/yerel-ranks.js
3. ZORUNLU: server.js'ye telefon kaydını silen `/sw.js` adresi eklenir (geri089a.patch içindeki
   "GERİ ALMA" satırının aynısı). Eklenmezse telefonlar kayıtlı yeni sürümü göstermeye devam eder.
   Bu adres en az birkaç ay kalmalı ki herkesin telefonu temizlensin.

Geri alma 15 Aralık 2026'da denendi: telefon kaydı silindi, eski oyun açıldı.
