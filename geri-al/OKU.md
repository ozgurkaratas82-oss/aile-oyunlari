# Geri alma (089 öncesi sürüme dönüş)

Bu klasördeki dosyalar oyunu değiştirmez, sadece saklanır.
Geri almak için iki yama sırayla `yamalar/` klasörüne konur (önce a, derlenince b):

1. `geri089a.patch` → `yamalar/090a-geri-al.patch`
   Sayfalar, sunucu ve derleme betiği 088 sürümüne döner. Telefonlara kaydedilen
   sürümü silen küçük bir `/sw.js` eklenir: telefonlar kendiliğinden eski sürüme döner.
2. `geri089b.patch` → `yamalar/090b-geri-al.patch`
   089 ile gelen yeni dosyaları siler.

Önceki tam sürüm git geçmişinde de durur: commit 646fa50 ("tombala.js yeniden derlendi").
