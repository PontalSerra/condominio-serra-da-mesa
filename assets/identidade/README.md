# Arquivos da identidade visual

As três artes já estão incluídas, preparadas a partir dos anexos de 30/11/2026, sem a margem clara externa. Não é necessário salvá-las de novo para usar esta versão.

| Salvar nesta pasta como | Origem enviada | Uso |
| --- | --- | --- |
| `pontal-icone.png` | `externa oficial.jpeg` — Tucunaré no azul-petróleo | Arte-mestre do ícone oficial |
| `pontal-lago.png` | `interior.jpeg` — Tucunaré sobre o lago | Arte-mestre da abertura, entrada e cabeçalho |
| `pontal-canoa.png` | `canoa.jpeg` — pescador na canoa | Arte-mestre do convite e primeiro acesso |

Pasta: `assets/identidade/`. Use os PNGs quadrados de aplicação, já sem a margem externa; apenas trocar a extensão de um JPEG não converte seu formato.

## Atualização automática

Depois de substituir uma arte-mestre por uma versão já enquadrada, execute `npm run build`. O processo gera os tamanhos e formatos, o instalador e a prévia. Requer Python 3 com Pillow, além das dependências Node do projeto. Somente imagens: `npm run build:identity`.

Arquivos gerados automaticamente:

| Arquivo | Destino |
| --- | --- |
| `assets/favicon-16.png` e `assets/favicon-32.png` | Abas do navegador |
| `assets/apple-touch-icon.png` (180×180) | Tela inicial do iPhone/iPad |
| `assets/icon-192.png` e `assets/icon-512.png` | Aplicativo instalado / PWA |
| `assets/icon-maskable-512.png` | Máscaras de ícone do Android, com espaço seguro |
| `assets/Pontal_da_Serra.ico` | Atalho do Windows, múltiplos tamanhos |
| `assets/icon.svg` | Compatibilidade com referências antigas ao ícone |
| `assets/identidade/pontal-lago.webp` | Abertura, entrada e banner |
| `assets/identidade/pontal-canoa.webp` | Convite e primeiro acesso |
| `assets/identidade/pontal-canoa.jpg` | Prévia de compartilhamento do convite |

A página pública é `convite.html`. O convite individual continua com código separado, entregue em particular. A página não contém nomes, CPF, lotes ou códigos privados.

As imagens de aplicação foram preparadas com a ferramenta de edição de imagem integrada. Orientação usada: extrair o quadro central, remover margem clara e sombra externa, completar os cantos com o fundo existente e preservar os elementos da identidade, sem texto adicional. Os tamanhos técnicos são conversões dessas artes. Os anexos originais permanecem preservados.

Ao publicar substituições, atualize também a versão/cache do service worker. Em aparelhos com ícone antigo fixado pelo sistema, pode ser necessário recriar o atalho para refletir a nova arte.

Na versão 0.3.14, o manifesto e o apple-touch-icon usam cópias com o sufixo `-v0314` (por exemplo, `assets/icon-512-v0314.png` e `assets/apple-touch-icon-v0314.png`). Os nomes antigos continuam disponíveis. Isso renova a referência do ícone sem mudar a identidade/endereço do aplicativo instalado. A atualização de um ícone já instalado depende do navegador; consulte o guia em `instalar.html`.
