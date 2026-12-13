# Bibliotecas locais

Geradas com `npm run build:vendor`. A interface utiliza cópias locais para QR Code, leitura de Excel e cliente Supabase. O serviço remoto de autenticação e dados continua sendo o Supabase configurado.

- @supabase/auth-js 2.119.2 (MIT)
- @supabase/functions-js 2.119.2 (MIT)
- @supabase/phoenix 0.4.5 (MIT)
- @supabase/postgrest-js 2.119.2 (MIT)
- @supabase/realtime-js 2.119.2 (MIT)
- @supabase/storage-js 2.119.2 (MIT)
- @supabase/supabase-js 2.119.2 (MIT)
- dijkstrajs 1.0.3 (MIT)
- iceberg-js 0.8.1 (MIT)
- qrcode 1.5.4 (MIT)
- tslib 2.8.1 (0BSD)
- xlsx 0.18.5 (Apache-2.0)
- jsqr 1.4.0 (Apache-2.0), leitura local de etiquetas QR.

PDF.js 5.6.205 da Mozilla, distribuição pdfjs-dist legacy, licença Apache 2.0 em pdfjs/LICENSE. Os dois módulos são carregados no próprio site somente para ler PDFs da identidade.
